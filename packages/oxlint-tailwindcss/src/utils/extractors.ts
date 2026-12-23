import type { ESTree } from '@oxlint/plugins'
import type { CalleeExtractorKind, PluginSettings } from '../types'
import { compileRegexList } from './allowlist'
import { settingsKey } from './context'
import { CSS_PROPERTY_NAMES } from './css-properties'
import { reportSettingsProblems } from './settings-check'

/**
 * Where a class string was extracted from. This is the single fact a
 * *relational* rule needs to know whether the string is the element's FINAL,
 * self-contained class list or merely an OVERRIDE FRAGMENT that gets merged at
 * runtime (via `cn`/`twMerge`/`cva`) with classes contributed elsewhere.
 *
 * Only `jsx-native` — a literal/template used directly as `class`/`className`
 * on a native (lowercase) host element — is guaranteed to be the final list.
 * Every other origin can be a fragment whose siblings live in another argument
 * or another module, so a rule whose verdict depends on the OTHER classes in
 * the string (`no-contradicting-variants`, `no-dark-without-light`) must not
 * fire there (issue #117).
 */
export type ClassOrigin =
  | 'jsx-native'
  | 'jsx-component'
  | 'callee'
  | 'template-tag'
  | 'variable'
  | 'jsx-object'

export interface ClassLocation {
  value: string
  node: ESTree.Node
  range: [number, number]
  /** Preserve a leading space (quasi preceded by template expression) */
  preserveLeadingSpace?: boolean
  /** Preserve a trailing space (quasi followed by template expression) */
  preserveTrailingSpace?: boolean
  /**
   * Line of the enclosing template literal's opening backtick, shared by EVERY
   * quasi of the same template. Lets a fixer derive ONE base indent for the
   * whole template instead of re-reading each quasi's own (possibly deeper,
   * post-wrap) source line — which staircases the indentation of multi-`${}`
   * templates. Optional and additive: only enforce-consistent-line-wrapping
   * reads it; every other rule ignores it.
   */
  templateLine?: number
  /**
   * Extraction site of this string (issue #117). Optional and purely additive:
   * per-class rules ignore it. Relational rules gate on `jsx-native`.
   */
  origin?: ClassOrigin
  /**
   * A string operand of a `+` concatenation whose last token is glued to the
   * next operand: the class it builds, written as a template —
   * `"p-4 bg-" + color + "-500"` → `bg-${color}-500`. Read by
   * `no-dynamic-classes`, which can't find the class in the source text the
   * way it does inside a template literal.
   */
  runtimeClass?: string
  /**
   * A piece of one class list assembled at runtime: a quasi or a `${}` string of
   * a template with expressions, an operand of a `+` concatenation, or anything
   * in Astro's `class:list`, which joins `class` too. The other pieces apply to
   * the same element, so it is never the final list on its own.
   */
  partial?: boolean
}

/**
 * Whether this string is the element's FINAL, self-contained class list — the
 * only position where a RELATIONAL rule (one whose verdict for a class depends
 * on the OTHER classes in the string) can decide safely. Everywhere else the
 * string may be an override FRAGMENT merged at runtime — by `cn`/`twMerge`/
 * `cva`, or inside a custom component — with classes contributed in another
 * argument or another module, where claims like "the base already applies
 * unconditionally" or "there is no light base" are undecidable without
 * emulating tailwind-merge (issue #117). The two relational rules
 * (`no-contradicting-variants`, `no-dark-without-light`) gate on this; it is
 * the single home for that decision so it can't drift between them.
 */
export function isFinalClassList(loc: ClassLocation): boolean {
  // A piece of a template or a concatenation shares the element with the other
  // pieces: `` `bg-white ${dark ? "dark:bg-black" : ""}` `` has its light base.
  return loc.origin === 'jsx-native' && loc.partial !== true
}

/**
 * Preserves leading/trailing spaces in fixed class strings for template literals.
 * Without this, `h-3 w-3 ${x}` fixed to `size-3${x}` would break classes.
 */
export function preserveSpaces(loc: ClassLocation, fixed: string): string {
  if (loc.preserveLeadingSpace && !fixed.startsWith(' ')) fixed = ` ${fixed}`
  if (loc.preserveTrailingSpace && !fixed.endsWith(' ')) fixed = `${fixed} `
  return fixed
}

export interface ExtractorConfig {
  attributes: string[]
  attributePatterns: RegExp[]
  callees: string[]
  tags: string[]
  variablePatterns: RegExp[]
  /** Variables whose object initializer is a lookup table: its values are read, not its keys. */
  lookupTablePatterns: RegExp[]
  /**
   * Maps a custom callee name to the structured extractor it should be routed
   * through (#155). Built once in `getExtractorConfig` (validated, with the
   * reserved builtins and `exclude`d names already removed) so the hot-path
   * dispatch is an O(1) `Map.get`. Empty by default.
   */
  calleeExtractors: Map<string, CalleeExtractorKind>
}

/** The structured extractor kinds `calleeExtractors` accepts (#155). */
const CALLEE_EXTRACTOR_KINDS: ReadonlySet<CalleeExtractorKind> = new Set([
  'tv',
  'cva',
  'classed',
  'flat',
])

const DEFAULT_VARIABLE_PATTERNS = [/^classNames?$/, /^classes$/, /^styles?$/]

export const DEFAULT_EXTRACTOR_CONFIG: ExtractorConfig = {
  attributes: ['className', 'class', 'class:list'],
  // No default attribute patterns — exact `attributes` matching is the default
  // (#134). Opt in via `settings.tailwindcss.attributePatterns` for props like
  // `*ClassName` (React Native / Uniwind).
  attributePatterns: [],
  callees: [
    'cn',
    'clsx',
    'cva',
    'twMerge',
    'tv',
    'cx',
    'classnames',
    'ctl',
    'twJoin',
    'cc',
    'clb',
    'cnb',
    'objstr',
    'classed',
  ],
  tags: ['tw'],
  variablePatterns: DEFAULT_VARIABLE_PATTERNS,
  // No defaults: a table's values are only classes by a project's convention.
  lookupTablePatterns: [],
  calleeExtractors: new Map(),
}

// --- Custom config resolution via settings.tailwindcss ---

/**
 * v1: per-context extractor config cache. Each oxlint rule context gets its
 * own cached config, keyed by reference identity in a WeakMap. This prevents
 * the cross-contamination bug where two test suites (or parallel rule
 * contexts) would race on a module-level global and the first one to read
 * settings would freeze the config for everyone else.
 *
 * WeakMap also lets us drop entries automatically when a context goes out of
 * scope — no manual cache eviction needed.
 */
// Per-file fast path (oxlint builds one settings object per file, read by
// every visitor call in it), then a bounded memo by content so every file of
// one config shares one compiled config.
let configBySettings = new WeakMap<object, ExtractorConfig>()
const configByContent = new Map<string, ExtractorConfig>()
const CONFIG_MEMO_SIZE = 32

function mergeUnique(defaults: string[], extras?: string[], exclusions?: string[]): string[] {
  let base = defaults
  if (exclusions && exclusions.length > 0) {
    const excludeSet = new Set(exclusions)
    base = base.filter((d) => !excludeSet.has(d))
  }
  if (!extras || extras.length === 0) return base
  const set = new Set(base)
  for (const e of extras) set.add(e)
  return [...set]
}

/**
 * Builds the validated `calleeExtractors` map from raw settings (#155).
 * Mirrors the graceful degradation of `compileRegexList`: a malformed shape or
 * an unrecognized kind is skipped rather than thrown, so a typo in the config
 * can never crash the lint from inside a visitor. Names present in
 * `excluded` (from `exclude.callees`) are dropped so exclusion still wins over
 * a callee that would otherwise be auto-registered.
 */
function compileCalleeExtractors(
  raw: PluginSettings['calleeExtractors'],
  excluded: Set<string>,
): Map<string, CalleeExtractorKind> {
  const map = new Map<string, CalleeExtractorKind>()
  if (!raw || typeof raw !== 'object') return map
  for (const [name, kind] of Object.entries(raw)) {
    if (!name || typeof kind !== 'string') continue
    if (!CALLEE_EXTRACTOR_KINDS.has(kind as CalleeExtractorKind)) continue
    if (excluded.has(name)) continue
    map.set(name, kind as CalleeExtractorKind)
  }
  return map
}

/**
 * Returns the extractor config for the file being linted, merging defaults with
 * user settings from `settings.tailwindcss`.
 *
 * Resolved per FILE: one rule context serves every file of a worker, and a
 * nested `.oxlintrc.json` gives some files their own settings. Equal settings
 * (every file of one config) share one compiled config, so the regexes and
 * merged lists are built once per distinct settings, not once per file.
 *
 * In `createOnce` the settings getter throws — we fall back to the defaults
 * without caching so the next visitor call (where settings ARE available)
 * still resolves the user's overrides.
 */
export function getExtractorConfig(context: {
  settings?: Readonly<Record<string, unknown>>
}): ExtractorConfig {
  let settings: Readonly<Record<string, unknown>> | undefined
  try {
    settings = context.settings ?? undefined
  } catch {
    // createOnce — settings not available yet. Return defaults without
    // caching so a later call from a visitor still gets a chance to read
    // the real settings.
    return DEFAULT_EXTRACTOR_CONFIG
  }
  if (!settings) return DEFAULT_EXTRACTOR_CONFIG

  const cached = configBySettings.get(settings)
  if (cached) return cached

  const key = settingsKey(settings)
  let resolved = configByContent.get(key)
  if (!resolved) {
    const raw = settings.tailwindcss
    resolved =
      raw && typeof raw === 'object'
        ? compileExtractorConfig(raw as PluginSettings)
        : DEFAULT_EXTRACTOR_CONFIG
    if (configByContent.size >= CONFIG_MEMO_SIZE) {
      configByContent.delete(configByContent.keys().next().value as string)
    }
    configByContent.set(key, resolved)
  }
  configBySettings.set(settings, resolved)
  return resolved
}

function compileExtractorConfig(tw: PluginSettings): ExtractorConfig {
  const exclude = tw.exclude

  // Variable patterns: exclude by regex source, then add new patterns
  const excludedPatternSources = new Set(exclude?.variablePatterns ?? [])
  const filteredPatterns =
    excludedPatternSources.size > 0
      ? DEFAULT_EXTRACTOR_CONFIG.variablePatterns.filter(
          (re) => !excludedPatternSources.has(re.source),
        )
      : DEFAULT_EXTRACTOR_CONFIG.variablePatterns

  // Structured extractor routing (#155): validate the map, then auto-register
  // its keys as callees so users need not list every name twice. `exclude` is
  // honoured up front (excluded names never enter the map), matching how the
  // rest of the extractor config lets `exclude` win.
  const excludedCallees = new Set(exclude?.callees ?? [])
  const calleeExtractors = compileCalleeExtractors(tw.calleeExtractors, excludedCallees)

  return {
    attributes: mergeUnique(
      DEFAULT_EXTRACTOR_CONFIG.attributes,
      tw.attributes,
      exclude?.attributes,
    ),
    // Regex matching for JSX attribute NAMES (#134), additive to the exact
    // `attributes` list. compileRegexList skips invalid sources instead of
    // throwing (same graceful degradation as variablePatterns). No defaults, so
    // nothing to exclude.
    attributePatterns: compileRegexList(tw.attributePatterns),
    callees: mergeUnique(
      DEFAULT_EXTRACTOR_CONFIG.callees,
      [...(tw.callees ?? []), ...calleeExtractors.keys()],
      exclude?.callees,
    ),
    tags: mergeUnique(DEFAULT_EXTRACTOR_CONFIG.tags, tw.tags, exclude?.tags),
    variablePatterns: [
      // compileRegexList skips invalid sources instead of throwing, so a typo
      // in a user `variablePatterns` entry degrades gracefully rather than
      // crashing the lint with a raw SyntaxError from inside a visitor (SEC-B1).
      ...filteredPatterns,
      ...compileRegexList(tw.variablePatterns),
    ],
    lookupTablePatterns: compileRegexList(tw.lookupTablePatterns),
    calleeExtractors,
  }
}

/** Drop every cached extractor config (tests). */
export function resetExtractorConfig(): void {
  configBySettings = new WeakMap()
  configByContent.clear()
}

const WHITESPACE = /\s/

/**
 * Cuts the static text glued to a template expression out of each location.
 *
 * In `` `bg-${c}-500 p-4` `` the class `bg-${c}-500` is built at runtime, so the
 * quasis' `bg-` and `-500` are FRAGMENTS of one class, not classes. Handed to a
 * rule they read as unknown classes, get sorted, deduplicated or rewritten, and
 * a fixer's `preserveSpaces` then inserted a space where the source had none —
 * splitting the dynamic class (`bg-${c} -500`). A quasi preceded by `${}` whose
 * text doesn't start with whitespace loses its first token; one followed by
 * `${}` that doesn't end with whitespace loses its last token. The whitespace
 * around the cut stays in `value`/`range`, so the rewritten span is exactly the
 * self-contained classes and the boundary is untouched. A quasi that is glued
 * on every side with no whitespace (`${a}-${b}`, `bg-${c}`) holds no complete
 * class and is dropped.
 *
 * `preserveLeadingSpace` / `preserveTrailingSpace` mark exactly the quasis
 * adjacent to an expression, so they are the glue test — no AST needed.
 */
export function narrowGluedFragments(locations: ClassLocation[]): ClassLocation[] {
  let out: ClassLocation[] | null = null
  for (let i = 0; i < locations.length; i++) {
    const loc = locations[i]
    let value = loc.value
    let start = loc.range[0]
    if (loc.preserveLeadingSpace && value.length > 0 && !WHITESPACE.test(value[0])) {
      const firstSpace = value.search(WHITESPACE)
      value = firstSpace === -1 ? '' : value.slice(firstSpace)
      start += firstSpace === -1 ? loc.value.length : firstSpace
    }
    if (
      loc.preserveTrailingSpace &&
      value.length > 0 &&
      !WHITESPACE.test(value[value.length - 1])
    ) {
      let lastSpace = value.length - 1
      while (lastSpace >= 0 && !WHITESPACE.test(value[lastSpace])) lastSpace--
      value = value.slice(0, lastSpace + 1)
    }
    const changed = value !== loc.value
    if (changed && out === null) out = locations.slice(0, i)
    if (!changed) {
      out?.push(loc)
    } else if (value.trim().length > 0) {
      out!.push({ ...loc, value, range: [start, start + value.length] })
    }
  }
  return out ?? locations
}

export interface ExtractorVisitorOptions {
  /**
   * Hand the rule every quasi as written, glued fragments included. Only for
   * rules that reason about the raw text itself — whitespace
   * (`no-unnecessary-whitespace`), layout (`enforce-consistent-line-wrapping`,
   * which has its own glued-boundary guards) and counting (`max-class-count`).
   */
  raw?: boolean
}

/**
 * Creates the 4 standard AST visitor callbacks that all rules use.
 * Resolves extractor config lazily from context.settings on first visitor call.
 * Template fragments glued to `${}` are cut out unless `options.raw` is set
 * (see `narrowGluedFragments`). `check` runs only when there is something to
 * check: it is never called with an empty list.
 */
export function createExtractorVisitors(
  context: Parameters<typeof reportSettingsProblems>[0],
  check: (locations: ClassLocation[]) => void,
  options: ExtractorVisitorOptions = {},
): {
  Program: (node: ESTree.Program) => void
  JSXAttribute: (node: ESTree.JSXAttribute) => void
  CallExpression: (node: ESTree.CallExpression) => void
  TaggedTemplateExpression: (node: ESTree.TaggedTemplateExpression) => void
  VariableDeclarator: (node: ESTree.VariableDeclarator) => void
} {
  // `check` never gets an empty list: most calls and variables hold no class, and
  // a rule may load the design system (seconds, on a cold cache) first thing (#265).
  const deliver = (extracted: ClassLocation[]) => {
    const locations = options.raw ? extracted : narrowGluedFragments(extracted)
    if (locations.length > 0) check(locations)
  }
  return {
    // Every rule builds on these visitors, so every rule checks the settings.
    Program(node) {
      reportSettingsProblems(context, node)
    },
    JSXAttribute(node) {
      deliver(extractFromJSXAttribute(node, getExtractorConfig(context)))
    },
    CallExpression(node) {
      deliver(extractFromCallExpression(node, getExtractorConfig(context)))
    },
    TaggedTemplateExpression(node) {
      deliver(extractFromTaggedTemplate(node, getExtractorConfig(context)))
    },
    VariableDeclarator(node) {
      deliver(extractFromVariableDeclarator(node, getExtractorConfig(context)))
    },
  }
}

/**
 * Stamps every location with its extraction origin and returns the array.
 * Origin is set once at each of the 4 entry points, so the recursive
 * `extractFromExpression` helpers stay origin-agnostic.
 */
function withOrigin(locations: ClassLocation[], origin: ClassOrigin): ClassLocation[] {
  for (const loc of locations) loc.origin = origin
  return locations
}

// A lowercase-initial JSX tag is an intrinsic/host element; capitalized (or
// member/namespaced) names are components. Compiled once — `jsxHostOrigin` runs
// on every JSXAttribute node (hot path).
const NATIVE_JSX_TAG = /^[a-z]/

/**
 * Classifies the JSX host element of an attribute as a native (lowercase) host
 * — where the `className` literal IS the element's final class list — or a
 * custom component, where the string is opaque (it may be re-merged inside the
 * component with `cva`/`twMerge`). Conservative: unknown parent shapes →
 * component, so a relational rule under-reports rather than emitting a false
 * positive.
 */
function jsxHostOrigin(node: ESTree.JSXAttribute): ClassOrigin {
  const parent = node.parent
  if (parent && parent.type === 'JSXOpeningElement') {
    const elementName = parent.name
    if (elementName.type === 'JSXIdentifier' && NATIVE_JSX_TAG.test(elementName.name)) {
      return 'jsx-native'
    }
  }
  return 'jsx-component'
}

/** Astro's `class:list`: a clsx-style value, joined with the element's `class`. */
const CLASS_LIST = 'class:list'

/**
 * Extracts class locations from a JSXAttribute node.
 * Handles: className="...", className={`...`}, className={cond ? "..." : "..."}
 */
export function extractFromJSXAttribute(
  node: ESTree.JSXAttribute,
  config: ExtractorConfig = DEFAULT_EXTRACTOR_CONFIG,
): ClassLocation[] {
  // Exact `attributes` match, or a regex `attributePatterns` match (#134) — the
  // latter lets `*ClassName` conventions (React Native / Uniwind) be caught
  // without listing every prop. Exact-match stays the default (patterns empty).
  // A namespaced name (`class:list`) only matches exactly: a loose pattern like
  // `class` must not reach Solid's `class:active={on}`.
  const plain = node.name.type === 'JSXIdentifier'
  const name =
    node.name.type === 'JSXIdentifier'
      ? node.name.name
      : `${node.name.namespace.name}:${node.name.name.name}`
  if (
    !config.attributes.includes(name) &&
    !(plain && config.attributePatterns.some((p) => p.test(name)))
  ) {
    return []
  }

  if (!node.value) return []

  const hostOrigin = jsxHostOrigin(node)

  if (name === CLASS_LIST) {
    const value = node.value.type === 'JSXExpressionContainer' ? node.value.expression : node.value
    // An object's KEYS are the classes here, as in `cn({ … })`.
    const locations = withOrigin(extractFromExpression(value), hostOrigin)
    for (const loc of locations) loc.partial = true
    return locations
  }

  // className="literal string"
  if (node.value.type === 'Literal' && typeof node.value.value === 'string') {
    return [
      {
        value: node.value.value,
        node: node.value,
        range: [node.value.range[0] + 1, node.value.range[1] - 1],
        origin: hostOrigin,
      },
    ]
  }

  // className={expression} or classNames={{ root: "flex" }}
  if (node.value.type === 'JSXExpressionContainer') {
    const expr = node.value.expression
    // classNames={{ root: "flex flex-col", label: "text-sm" }} — extract string values.
    // Object values are prop payloads, not the host's own final class list, so
    // they are never `jsx-native`.
    if (expr.type === 'ObjectExpression') {
      return withOrigin(extractObjectValues(expr as ESTree.ObjectExpression), 'jsx-object')
    }
    return withOrigin(extractFromExpression(expr), hostOrigin)
  }

  return []
}

/**
 * Extracts class locations from a CallExpression (cn, clsx, cva, tv, etc).
 * For cva() and tv(), uses dedicated extractors that understand their config structure.
 */
export function extractFromCallExpression(
  node: ESTree.CallExpression,
  config: ExtractorConfig = DEFAULT_EXTRACTOR_CONFIG,
): ClassLocation[] {
  const calleeName = getCalleeName(node.callee)
  if (!calleeName || !config.callees.includes(calleeName)) return []

  // Every callee (cn/twMerge/cva/tv/classed/…) produces override FRAGMENTS: each
  // argument is merged at runtime with the others (and with the host component's
  // own classes), so no argument is a final, self-contained class list.
  //
  // Built-in structured extractors take precedence over `calleeExtractors`
  // (#155): the reserved `cva`/`tv`/`classed` names can't be remapped. A custom
  // callee mapped to one of those is routed through the same extractor; `flat`
  // (and any unmapped callee) falls through to the generic argument walk below.
  const structured =
    calleeName === 'cva' || calleeName === 'tv' || calleeName === 'classed'
      ? calleeName
      : config.calleeExtractors.get(calleeName)
  if (structured === 'cva') return withOrigin(extractFromCvaCall(node), 'callee')
  if (structured === 'tv') return withOrigin(extractFromTvCall(node), 'callee')
  if (structured === 'classed') return withOrigin(extractFromClassedCall(node), 'callee')

  const results: ClassLocation[] = []
  for (const arg of node.arguments) {
    extractFromExpression(arg, results)
  }
  return withOrigin(results, 'callee')
}

/**
 * Extracts class locations from a TaggedTemplateExpression (tw`...`).
 */
export function extractFromTaggedTemplate(
  node: ESTree.TaggedTemplateExpression,
  config: ExtractorConfig = DEFAULT_EXTRACTOR_CONFIG,
): ClassLocation[] {
  const tagName = getCalleeName(node.tag)
  if (!tagName || !config.tags.includes(tagName)) return []

  return withOrigin(extractFromTemplateLiteral(node.quasi), 'template-tag')
}

/**
 * Extracts class string values from an ObjectExpression in a JSX attribute.
 * For: classNames={{ root: "flex flex-col", label: "text-sm" }}
 * Recurses into each property value via extractFromExpression.
 */
function extractObjectValues(node: ESTree.ObjectExpression): ClassLocation[] {
  const results: ClassLocation[] = []
  for (const prop of node.properties) {
    if (prop.type === 'Property') {
      extractFromExpression(prop.value, results)
    }
  }
  return results
}

/**
 * Extracts class locations from a classed() call (tw-classed).
 * First string argument is the element type (skipped), rest are class strings
 * or cva-like config objects.
 * classed("button", "flex items-center", { variants: { ... } })
 */
function extractFromClassedCall(node: ESTree.CallExpression): ClassLocation[] {
  const results: ClassLocation[] = []
  let skippedFirst = false

  for (const arg of node.arguments) {
    // Skip the first string argument (element type like "button", "div")
    if (!skippedFirst && arg.type === 'Literal' && typeof arg.value === 'string') {
      skippedFirst = true
      continue
    }
    // If first arg is a component reference (Identifier), also skip it
    if (!skippedFirst && arg.type === 'Identifier') {
      skippedFirst = true
      continue
    }
    // If first arg is a template literal (e.g. classed(`div`, ...)), also skip it
    if (!skippedFirst && arg.type === 'TemplateLiteral') {
      skippedFirst = true
      continue
    }
    skippedFirst = true

    if (arg.type === 'ObjectExpression') {
      results.push(...extractFromCvaConfig(arg as ESTree.ObjectExpression))
    } else {
      extractFromExpression(arg, results)
    }
  }
  return results
}

/**
 * Extracts class locations from a cva() call.
 * Handles: base string, variants config, compoundVariants.
 */
function extractFromCvaCall(node: ESTree.CallExpression): ClassLocation[] {
  const results: ClassLocation[] = []
  for (const arg of node.arguments) {
    if (arg.type === 'ObjectExpression') {
      results.push(...extractFromCvaConfig(arg as ESTree.ObjectExpression))
    } else {
      extractFromExpression(arg, results)
    }
  }
  return results
}

/**
 * Extracts class locations from a cva config object.
 * Properties: variants (nested category→value objects), compoundVariants (array with class/className).
 * Ignores: defaultVariants.
 */
function extractFromCvaConfig(node: ESTree.ObjectExpression): ClassLocation[] {
  const results: ClassLocation[] = []
  for (const prop of node.properties) {
    if (prop.type !== 'Property') continue
    const name = getPropertyName(prop.key)

    if (name === 'variants' && prop.value.type === 'ObjectExpression') {
      // variants: { size: { sm: "p-2", lg: "p-4" } }
      for (const category of (prop.value as ESTree.ObjectExpression).properties) {
        if (category.type !== 'Property' || category.value.type !== 'ObjectExpression') continue
        for (const variant of (category.value as ESTree.ObjectExpression).properties) {
          if (variant.type === 'Property') {
            extractFromExpression(variant.value, results)
          }
        }
      }
    } else if (name === 'compoundVariants' && prop.value.type === 'ArrayExpression') {
      // compoundVariants: [{ size: "sm", class: "p-2" }]
      results.push(...extractClassFromCompoundEntries(prop.value as ESTree.ArrayExpression))
    } else if (name === 'defaultVariants') {
      // Ignore — these are variant names, not class strings
    } else {
      // Other properties (e.g. unknown) — try extracting
      extractFromExpression(prop.value, results)
    }
  }
  return results
}

/**
 * Extracts class locations from a tv() call.
 * Handles: base, slots, variants (with slot objects), compoundVariants, compoundSlots.
 */
function extractFromTvCall(node: ESTree.CallExpression): ClassLocation[] {
  const results: ClassLocation[] = []
  for (const arg of node.arguments) {
    if (arg.type === 'ObjectExpression') {
      results.push(...extractFromTvConfig(arg as ESTree.ObjectExpression))
    } else {
      extractFromExpression(arg, results)
    }
  }
  return results
}

/**
 * Extracts class locations from a tv config object.
 * Properties: base, slots, variants (may have slot sub-objects), compoundVariants, compoundSlots.
 * Ignores: defaultVariants.
 */
function extractFromTvConfig(node: ESTree.ObjectExpression): ClassLocation[] {
  const results: ClassLocation[] = []
  for (const prop of node.properties) {
    if (prop.type !== 'Property') continue
    const name = getPropertyName(prop.key)

    if (name === 'base') {
      extractFromExpression(prop.value, results)
    } else if (name === 'slots' && prop.value.type === 'ObjectExpression') {
      // slots: { header: "p-2", body: "p-4" }
      for (const slot of (prop.value as ESTree.ObjectExpression).properties) {
        if (slot.type === 'Property') {
          extractFromExpression(slot.value, results)
        }
      }
    } else if (name === 'variants' && prop.value.type === 'ObjectExpression') {
      // variants: { size: { sm: "p-2" } } OR { size: { sm: { header: "p-2" } } }
      for (const category of (prop.value as ESTree.ObjectExpression).properties) {
        if (category.type !== 'Property' || category.value.type !== 'ObjectExpression') continue
        for (const variant of (category.value as ESTree.ObjectExpression).properties) {
          if (variant.type !== 'Property') continue
          if (variant.value.type === 'ObjectExpression') {
            // Slot-level: { header: "p-2", body: "p-4" }
            for (const slotProp of (variant.value as ESTree.ObjectExpression).properties) {
              if (slotProp.type === 'Property') {
                extractFromExpression(slotProp.value, results)
              }
            }
          } else {
            extractFromExpression(variant.value, results)
          }
        }
      }
    } else if (
      (name === 'compoundVariants' || name === 'compoundSlots') &&
      prop.value.type === 'ArrayExpression'
    ) {
      results.push(...extractClassFromCompoundEntries(prop.value as ESTree.ArrayExpression))
    } else if (name === 'defaultVariants') {
      // Ignore
    } else {
      extractFromExpression(prop.value, results)
    }
  }
  return results
}

/**
 * Extracts class/className values from an array of compound variant/slot entries.
 * Each entry is an ObjectExpression; we look for "class" or "className" properties.
 */
function extractClassFromCompoundEntries(node: ESTree.ArrayExpression): ClassLocation[] {
  const results: ClassLocation[] = []
  for (const element of node.elements) {
    if (!element || element.type !== 'ObjectExpression') continue
    for (const prop of (element as ESTree.ObjectExpression).properties) {
      if (prop.type !== 'Property') continue
      const name = getPropertyName(prop.key)
      if (name === 'class' || name === 'className') {
        extractFromExpression(prop.value, results)
      }
    }
  }
  return results
}

/**
 * Gets the property name from an object key node.
 */
function getPropertyName(key: ESTree.Node): string | undefined {
  if (key.type === 'Identifier') return (key as ESTree.IdentifierName).name
  if (key.type === 'Literal' && typeof (key as ESTree.StringLiteral).value === 'string')
    return (key as ESTree.StringLiteral).value as string
  return undefined
}

/**
 * Extracts class locations from a VariableDeclarator whose name matches variablePatterns.
 * e.g. const className = "flex items-center"
 *
 * A name matching lookupTablePatterns whose initializer is an object literal is
 * a lookup table instead: its values are read, not its keys.
 * e.g. const TONE_CLASSES = { warning: "text-amber-700" }
 */
export function extractFromVariableDeclarator(
  node: ESTree.VariableDeclarator,
  config: ExtractorConfig = DEFAULT_EXTRACTOR_CONFIG,
): ClassLocation[] {
  if (node.id.type !== 'Identifier') return []
  const name = (node.id as ESTree.BindingIdentifier).name
  if (node.init && config.lookupTablePatterns.some((p) => p.test(name))) {
    const table = withoutTypeAssertion(node.init)
    if (table.type === 'ObjectExpression') {
      return withOrigin(extractLookupTable(table as ESTree.ObjectExpression), 'variable')
    }
  }
  if (!config.variablePatterns.some((p) => p.test(name))) return []
  if (!node.init) return []
  // A `const className = "..."` can flow into a native attribute (final list) or
  // into a merge call (fragment) — we can't tell statically, so it is never
  // `jsx-native`.
  return withOrigin(extractFromExpression(node.init), 'variable')
}

/** `{…} as const` and `{…} satisfies T` are the same object literal. */
function withoutTypeAssertion(node: ESTree.Node): ESTree.Node {
  let inner = node
  while (inner.type === 'TSAsExpression' || inner.type === 'TSSatisfiesExpression') {
    inner = (inner as ESTree.TSAsExpression | ESTree.TSSatisfiesExpression).expression
  }
  return inner
}

/**
 * A lookup table's values, recursing into nested tables
 * (`{ sm: { root: "…", label: "…" } }`): there, too, the keys are names.
 */
function extractLookupTable(
  node: ESTree.ObjectExpression,
  out: ClassLocation[] = [],
): ClassLocation[] {
  for (const prop of node.properties) {
    if (prop.type !== 'Property') continue
    const value = withoutTypeAssertion(prop.value)
    if (value.type === 'ObjectExpression') {
      extractLookupTable(value as ESTree.ObjectExpression, out)
    } else {
      extractFromExpression(value, out)
    }
  }
  return out
}

/**
 * Walk an expression and append every class-bearing location to `out`.
 *
 * Internal helpers pass their accumulator down to avoid the
 * `extractFromExpression(x, results)` pattern, which allocates an
 * intermediate array per recursive call. Public callers may omit `out` to
 * receive a fresh array.
 */
function extractFromExpression(node: ESTree.Node, out: ClassLocation[] = []): ClassLocation[] {
  // `"…" as string`, `[…] satisfies string[]`, `x!`: the same value underneath.
  while (
    node.type === 'TSAsExpression' ||
    node.type === 'TSSatisfiesExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSTypeAssertion'
  ) {
    node = (node as ESTree.TSAsExpression).expression
  }

  if (node.type === 'Literal' && typeof node.value === 'string') {
    out.push({
      value: node.value,
      node,
      range: [node.range[0] + 1, node.range[1] - 1],
    })
    return out
  }

  if (node.type === 'TemplateLiteral') {
    return appendFromTemplateLiteral(node as ESTree.TemplateLiteral, out)
  }

  if (node.type === 'ConditionalExpression') {
    extractFromExpression((node as ESTree.ConditionalExpression).consequent, out)
    extractFromExpression((node as ESTree.ConditionalExpression).alternate, out)
    return out
  }

  // `cond && 'a'` is `'a'` or nothing, but `x || 'a'` and `x ?? 'a'` can be
  // either side: `{ … }[status] ?? 'bg-gray-500'`.
  if (node.type === 'LogicalExpression') {
    const { operator, left, right } = node as ESTree.LogicalExpression
    if (operator !== '&&') extractFromExpression(left, out)
    return extractFromExpression(right, out)
  }

  // A literal indexed where it's used, `{ ok: 'bg-green-500' }[status]` or
  // `['a', 'b'][i]`, evaluates to one of its values: the object's values are
  // the classes, never its keys (#239).
  if (node.type === 'MemberExpression' && (node as ESTree.MemberExpression).computed) {
    const object = withoutTypeAssertion((node as ESTree.MemberExpression).object)
    if (object.type === 'ObjectExpression') {
      for (const prop of (object as ESTree.ObjectExpression).properties) {
        if (prop.type === 'Property') extractFromExpression(prop.value, out)
      }
    } else if (object.type === 'ArrayExpression') {
      extractFromExpression(object, out)
    }
    return out
  }

  if (node.type === 'BinaryExpression' && (node as ESTree.BinaryExpression).operator === '+') {
    return appendFromConcatenation(node as ESTree.BinaryExpression, out)
  }

  // Arrays: cn(['flex', 'p-2']) and the idiomatic tv()/cva() multi-line form
  // `base: ['flex', cond && 'p-2']`. Recurse into each element so strings,
  // ternaries, and nested arrays are all reached. SpreadElement and holes
  // (`[, x]`) have nothing statically extractable, so they're skipped.
  if (node.type === 'ArrayExpression') {
    for (const element of (node as ESTree.ArrayExpression).elements) {
      if (element && element.type !== 'SpreadElement') {
        extractFromExpression(element, out)
      }
    }
    return out
  }

  // Objects: cn({ "bg-red-500": isError }) — extract the keys, except those of
  // a style declaration (see isStyleDeclaration).
  if (node.type === 'ObjectExpression') {
    for (const prop of (node as ESTree.ObjectExpression).properties) {
      if (
        prop.type === 'Property' &&
        prop.key.type === 'Literal' &&
        typeof prop.key.value === 'string' &&
        !isStyleDeclaration(prop.key.value, prop.value)
      ) {
        out.push({
          value: prop.key.value,
          node: prop.key,
          range: [prop.key.range[0] + 1, prop.key.range[1] - 1],
        })
      }
    }
    return out
  }

  return out
}

// A custom property is one `--` token; `'--x flex'` is still read as classes.
const CUSTOM_PROPERTY = /^--\S+$/
const VENDOR_PROPERTY = /^-(?:webkit|moz)-[a-z-]+$/

/**
 * Whether an object entry is a style declaration rather than a conditional
 * class. The default `^styles?$` variable pattern reaches style objects of
 * every framework: React's `CSSProperties` (custom properties are quoted),
 * Solid / Vue / Qwik / Lit's kebab-case keys, Angular's `'width.px': 100`.
 *
 * - The key is a custom property, a vendor-prefixed or a CSS property name.
 * - Or the value is a string, number or template literal: in a class map the
 *   value is a condition, and a constant one never is (`{ flex: '1 1 0%' }`).
 */
function isStyleDeclaration(key: string, value: ESTree.Node): boolean {
  if (CUSTOM_PROPERTY.test(key) || VENDOR_PROPERTY.test(key) || CSS_PROPERTY_NAMES.has(key)) {
    return true
  }
  return (
    value.type === 'TemplateLiteral' ||
    (value.type === 'Literal' &&
      (typeof value.value === 'string' || typeof value.value === 'number'))
  )
}

/**
 * Every quasi of a template, and the classes in each `${}` between them (#259):
 * `` `flex ${ok ? "bg-green-500" : "bg-brand"}` `` holds three. The strings in
 * an expression are read like the operands of a `+` concatenation: glued to a
 * neighbouring quasi that doesn't end (or start) with whitespace, or to an
 * adjacent expression, and a glued last token carries its `runtimeClass`
 * (`${big ? "p" : "m"}-${size}` → `p-${size}`). A template with an expression
 * is one class list assembled at runtime, so every piece of it is `partial`.
 */
function appendFromTemplateLiteral(
  node: ESTree.TemplateLiteral,
  out: ClassLocation[],
): ClassLocation[] {
  const { quasis, expressions } = node
  const partial = expressions.length > 0 ? true : undefined
  // The template as concatenation operands, for `runtimeClass`.
  let operands: ESTree.Node[] | null = null
  let strings: (string | undefined)[] | null = null
  for (let i = 0; i < quasis.length; i++) {
    const quasi = quasis[i]
    const value = quasi.value.raw
    if (value.trim().length > 0) {
      // +1 skips the opening delimiter (` or })
      // Use value length to compute end — avoids issues with non-tail quasis
      // whose range includes the closing `${` (2 chars, not 1)
      const start = quasi.range[0] + 1
      out.push({
        value,
        node: quasi,
        range: [start, start + value.length],
        preserveLeadingSpace: i > 0,
        preserveTrailingSpace: i < quasis.length - 1,
        templateLine: node.loc?.start.line,
        partial,
      })
    }
    if (i >= expressions.length) continue

    const inner = extractFromExpression(expressions[i], [])
    if (inner.length === 0) continue
    // An empty quasi puts the expression against its neighbouring expression
    // (`${a}${b}`), or against the template's edge (nothing to glue to).
    const before = value
    const after = quasis[i + 1].value.raw
    const glueBefore = before.length > 0 ? !/\s$/.test(before) : i > 0
    const glueAfter = after.length > 0 ? !/^\s/.test(after) : i + 1 < expressions.length
    for (const loc of inner) {
      loc.partial = true
      if (glueBefore) loc.preserveLeadingSpace = true
      if (glueAfter) {
        loc.preserveTrailingSpace = true
        if (!/\s$/.test(loc.value)) {
          if (!operands || !strings) {
            operands = []
            strings = []
            for (let j = 0; j < quasis.length; j++) {
              operands.push(quasis[j])
              strings.push(quasis[j].value.raw)
              if (j < expressions.length) {
                operands.push(expressions[j])
                strings.push(undefined)
              }
            }
          }
          loc.runtimeClass ??= runtimeClass(loc.value, operands, strings, 2 * i + 1)
        }
      }
      out.push(loc)
    }
  }
  return out
}

/** The operands of `a + b + c`, in order. */
function concatOperands(node: ESTree.Node, out: ESTree.Node[] = []): ESTree.Node[] {
  if (node.type === 'BinaryExpression' && (node as ESTree.BinaryExpression).operator === '+') {
    concatOperands((node as ESTree.BinaryExpression).left, out)
    concatOperands((node as ESTree.BinaryExpression).right, out)
  } else {
    out.push(node)
  }
  return out
}

function stringValue(node: ESTree.Node | undefined): string | undefined {
  return node?.type === 'Literal' && typeof node.value === 'string' ? node.value : undefined
}

/** An operand as it reads inside `${}`: `color`, `props.size`, `4`, or `…`. */
function operandText(node: ESTree.Node): string {
  if (node.type === 'Identifier') return (node as ESTree.IdentifierReference).name
  if (node.type === 'Literal') return String(node.value)
  if (node.type === 'MemberExpression' && !(node as ESTree.MemberExpression).computed) {
    const object = operandText((node as ESTree.StaticMemberExpression).object)
    const property = (node as ESTree.StaticMemberExpression).property.name
    return object === '…' ? '…' : `${object}.${property}`
  }
  return '…'
}

/**
 * `"flex " + extra`, `"bg-" + color + "-500"`: each string operand is read like
 * a template quasi. It's glued to a neighbour unless the source puts whitespace
 * between them — a neighbouring string that ends (or starts) with whitespace
 * doesn't glue; an expression, or a string that doesn't, does. Non-string
 * operands contribute their own strings (`(active ? "flex" : "")`), glued at
 * both ends the same way. Numeric `a + b` holds no string and yields nothing.
 */
function appendFromConcatenation(
  node: ESTree.BinaryExpression,
  out: ClassLocation[],
): ClassLocation[] {
  const operands = concatOperands(node)
  const strings = operands.map(stringValue)
  const endsWithSpace = (v: string | undefined) => v !== undefined && /\s$/.test(v)
  const startsWithSpace = (v: string | undefined) => v !== undefined && /^\s/.test(v)

  for (let i = 0; i < operands.length; i++) {
    const glueBefore = i > 0 && !endsWithSpace(strings[i - 1])
    const glueAfter = i < operands.length - 1 && !startsWithSpace(strings[i + 1])
    const value = strings[i]
    if (value === undefined) {
      const inner = extractFromExpression(operands[i], [])
      for (const loc of inner) {
        loc.partial = true
        if (glueBefore) loc.preserveLeadingSpace = true
        if (glueAfter) {
          loc.preserveTrailingSpace = true
          if (!/\s$/.test(loc.value))
            loc.runtimeClass ??= runtimeClass(loc.value, operands, strings, i)
        }
        out.push(loc)
      }
      continue
    }
    if (value.trim().length === 0) continue
    const operand = operands[i]
    const loc: ClassLocation = {
      value,
      node: operand,
      range: [operand.range[0] + 1, operand.range[1] - 1],
      preserveLeadingSpace: glueBefore,
      preserveTrailingSpace: glueAfter,
      partial: true,
    }
    if (glueAfter && !/\s$/.test(value))
      loc.runtimeClass = runtimeClass(value, operands, strings, i)
    out.push(loc)
  }
  return out
}

/**
 * The class the last token of `value` (a string at operand `i`) starts, through
 * the operands glued after it, written as a template: `from-${a}-${b}`.
 */
function runtimeClass(
  value: string,
  operands: ESTree.Node[],
  strings: (string | undefined)[],
  i: number,
): string {
  let text = /\S*$/.exec(value)![0]
  for (let j = i + 1; j < operands.length; j++) {
    const value = strings[j]
    if (value === undefined) {
      text += `\${${operandText(operands[j])}}`
      continue
    }
    const head = /^\S*/.exec(value)![0]
    text += head
    if (head.length < value.length) break
  }
  return text
}

function extractFromTemplateLiteral(node: ESTree.TemplateLiteral): ClassLocation[] {
  return appendFromTemplateLiteral(node, [])
}

function getCalleeName(node: ESTree.Node): string | undefined {
  if (node.type === 'Identifier') return (node as ESTree.IdentifierReference).name
  if (node.type === 'MemberExpression') {
    const prop = (node as ESTree.StaticMemberExpression).property
    if (prop.type === 'Identifier') return prop.name
  }
  return undefined
}
