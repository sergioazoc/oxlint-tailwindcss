# Changelog

## 1.18.0

One feature: Astro's `class:list` is read as a class attribute.

### Before you upgrade

- **Nothing to change in your config.** Reports change only in JSX that writes a `class:list`
  attribute; to leave it out, add it to `settings.tailwindcss.exclude.attributes`.

### Features

- **Astro's `class:list` is a class attribute.** Strings, nested arrays, conditionals and object
  keys are read, as in `cn()`. The extractor skipped every namespaced attribute, even one listed in
  `settings.tailwindcss.attributes`; those now match by exact name. oxlint doesn't pass `.astro`
  markup to plugins yet, so classes there are still not linted: this is ready for when it does.

## 1.17.4

One performance fix: six rules loaded the design system even for a file with no classes.

### Before you upgrade

- **Nothing to change in your config.** Every rule reports the same as in 1.17.3.

### Bug fixes

- **A file with no classes no longer loads the design system (#265).** `enforce-shorthand`,
  `enforce-logical`, `enforce-physical`, `no-contradicting-variants`, `no-dark-without-light` and
  `enforce-consistent-line-wrapping` (with `wrapLines: "all"`) loaded it on the first call or
  variable of any file, so linting a file with nothing but `fetch("/x")` on a cold cache took
  seconds. They now load it on the first class, as the other rules did. Reports don't change.

## 1.17.3

One extractor fix: classes inside a template literal's `${…}` were never checked.

### Before you upgrade

- **Nothing to change in your config.**
- **Reports that can appear with the same config:** any rule on the classes inside a template's
  `${…}` or behind a TypeScript `as` / `satisfies`, and `no-dynamic-classes` on a class glued across
  a `${…}` (`` `${big ? "p" : "m"}-${size}` ``).
- **Reports that go away:** `no-dark-without-light` and `no-contradicting-variants` on one piece of
  a template with expressions or of a `+` concatenation.

### Bug fixes

- **Classes inside a template literal's `${…}` are checked (#259).**
  ``className={`flex ${ok ? "bg-green-500" : "bg-brand"}`}`` holds three classes, but the extractor
  read only the template's static text, so no rule saw the two in the conditional, while the same
  conditional outside a template was checked. It reached every template the plugin reads: in a JSX
  attribute, a `cn()` argument, a `` tw`…` `` tag or a `className` variable. The strings in an
  expression are now read like the operands of a `+` concatenation: text glued to the `${}`
  (`` `bg-${ok ? "red" : "blue"}-500` ``) is a fragment no rule rewrites, and `no-dynamic-classes`
  reports a class built across one (`` `${big ? "p" : "m"}-${size}` ``).
- **TypeScript assertions no longer hide a class.** `"…" as string`, `satisfies` and `[…] as const`
  wrap the same value, and the extractor skipped them.
- **`no-dark-without-light` and `no-contradicting-variants` don't judge one piece of a class list
  built at runtime.** In `` `dark:bg-black ${light}` `` or
  `"bg-white " + (dark ? "dark:bg-black" : "")` the other pieces apply to the same element, so
  `dark:bg-black` has its light base and `` `flex md:flex ${extra}` `` may need `md:flex` (when
  `extra` is `hidden`). Both rules reported those pieces on their own.

## 1.17.2

Two bug fixes: a design-system worker that could fall one message out of step under heavy CPU load,
and `no-default-palette` reporting nothing in a project with a `prefix()`.

### Before you upgrade

- **Nothing to change in your config.** Every project computes its design system once more on the
  first run after upgrading.
- **Reports that can appear with the same config:** under `@import "tailwindcss" prefix(…)`,
  `no-default-palette` on the default palette's colors, and `no-dark-without-light` on a variant
  class whose only colour is a `var(--tw-color-*)` read.

### Bug fixes

- **A rare `TypeError: Cannot convert undefined or null to object` under heavy CPU load is gone
  (#251).** The host and the design-system worker each took "`Atomics.wait` returned" to mean "the
  flag is set". `store` and `notify` are separate steps, so a thread descheduled between them
  delivered its `notify` late, to the next wait; the host then read the shared buffer before the
  worker had answered and found its own request there, and the two stayed one message out of step
  for the next few files. Both sides now wait on the flag itself and ignore a wake-up that arrives
  without it.
- **`no-default-palette` reports under a project prefix (#253).** With
  `@import "tailwindcss" prefix(tw)`, Tailwind names the theme's colors `--tw-color-*`, and the
  precompute only looked for `--color-*`, so it found neither the palette nor the project's colors:
  `tw:bg-gray-500` passed. It reads both spellings now. The same gap made `no-hardcoded-colors` use
  the message that doesn't name your theme colors, and `no-dark-without-light` skip a class whose
  only colour is such a read (an `@utility` with `background: var(--tw-color-brand)`).

### Dependencies

- Tested against oxlint 1.93.0 and Tailwind CSS 4.3.5, which is the engine the plugin ships and the
  newest one the engine check accepts without a warning.

## 1.17.1

The design-system cache now follows what a local Tailwind plugin imports. Editing a module that an
`@plugin` or `@config` file imports, rather than that file itself, kept serving the old design
system, and with it stale `no-unknown-classes` and `enforce-canonical` reports, until the cache was
cleared.

### Before you upgrade

- **Nothing to change in your config.** A project whose local `@plugin` / `@config` files import
  other modules or packages computes its design system once more on the first run after upgrading;
  every other project keeps its cache.

### Bug fixes

- **Editing a module a local `@plugin` or `@config` imports invalidates the cached design system
  (#245).** The cache key read the `@plugin` file itself, not what it imports, so a plugin
  re-exported from an `index`, split across modules or written in TypeScript kept serving the old
  design system after an edit, and `enforce-canonical` its old answers, for as long as the entry was
  used. The key now follows its relative imports (`import`, `export … from`, `import()`,
  `require()`) the way Tailwind's watch mode does, TypeScript extensions and `index` files included,
  plus the version of every package it imports. A TypeScript plugin named without its extension
  (`@plugin "./plugin"` → `plugin.ts`) is now part of the key too.

### Dependencies

- Tested against oxlint 1.90.0 (#246).

## 1.17.0

Two opt-ins from a design system with its own px tokens: `prefer-scale-token`'s `sameUnit`, and the
`lookupTablePatterns` setting for class lookup tables. With the same config, classes in an object or
array indexed where it's used are now checked, and `prefer-scale-token` finds theme tokens whose
name has a dash.

### Before you upgrade

- **Reports that can appear with the same config:** any rule on the classes of a literal indexed in
  place (`{ ok: "…", error: "…" }[status]`, `["…", "…"][i]`) and on the left side of `??` / `||`;
  `prefer-scale-token` on values equal to a theme token whose name has a dash (`p-[16px]` →
  `p-brand-md`), and that token in place of the scale step it used to suggest.
- **Reports that go away:** `prefer-scale-token` no longer matches an `em` value against a `rem` or
  `px` token (`p-[1em]` → `p-4`).
- **Messages that change:** `no-arbitrary-value`'s "Closest in your theme" for a negative value
  names the negative utility. On shadcn/ui's `apps/v4` that is 8 messages; nothing else moves.

### Features

- **`prefer-scale-token` takes `sameUnit` (#238).** With `sameUnit: true`, a value only matches a
  token or scale step written in its own unit, so `w-[512px]` is no longer suggested as `w-lg`
  (`--container-lg: 32rem`): the two differ once the root font size changes. Off by default.
- **`lookupTablePatterns` setting: the class values of a lookup table (#237).** A variable whose
  name matches one of its regexes and whose initializer is an object literal has its values read as
  classes, nested tables included, through `as const` and `satisfies`:
  `const TONE_CLASSES = { warning: "text-amber-700" }`. `variablePatterns` reads an object's keys,
  so it can't check these. It is what eslint-plugin-better-tailwindcss's `variable` selector with an
  `objectValues` match does. Empty by default.

### Bug fixes

- **Classes in a literal indexed where it's used are checked (#239, #241).**
  `cn("size-2", { ok: "bg-green-500", error: "bg-red-50O" }[status])` and
  `className={{ … }[status]}` hid their classes from every rule; the object's values are read now,
  never its keys, through `as const`, and so are an indexed array's elements. The left side of `??`
  and `||` is read too (`{ … }[status] ?? "bg-gray-500"`); `&&` still reads only its right.
- **`prefer-scale-token` matches theme tokens whose name contains a dash (#236).** The precompute
  filed a token class under the class cut at its last dash, so `p-brand-md` (reading
  `--spacing-brand-md`) sat under `p-brand` and `p-[16px]` never matched it; it now sits under `p`.
  The scale steps that read the bare `--spacing` (`mt-1`) are no longer filed as named tokens
  either, so a project token of the same value wins over them, as the rule documents.
  `no-arbitrary-value`'s nearest-token message reads the same table and names these tokens too.
- **`prefer-scale-token` no longer equates `em` with `rem` or `px` (#238).** `p-[1em]` was reported
  as `p-4`, but an `em` follows the element's font size, so the two are equal only in 16px text. An
  `em` value now only matches an `em` token.
- **`no-arbitrary-value` names a negative utility for a negative value (#236).** `bottom-[-5px]`
  said "Closest in your theme: bottom-1 (4px)", a class that moves the other way; it now says
  `-bottom-1.5 (-6px) or -bottom-1 (-4px)`, and nothing for a prefix with no negative form.

### Dependencies

- Development only (#240): oxlint 1.89, oxfmt 0.74, vitest 5.0.5, pnpm 12.15.0; tsdown stays at
  0.23.1 (rolldown/tsdown#1106). The runtime dependencies are unchanged.

## 1.16.0

`enforce-consistent-line-wrapping` can now wrap every class string the way
eslint-plugin-better-tailwindcss does, JS strings included. The docs also gain a migration guide for
eslint-plugin-tailwindcss, the most-used Tailwind lint plugin. Nothing changes with the same config.

### Features

- **`enforce-consistent-line-wrapping` wraps JS strings too, with `wrapStrings: "all"` (#216,
  #232).** A class string that has to wrap in `cn("…")`, `className={"…"}`, an array, a `cva` / `tv`
  value, a ternary or `&&` branch, or a variable's value becomes a template literal with the block
  layout, as eslint-plugin-better-tailwindcss does, and a JSX attribute's own string is still
  wrapped in place. An object key, a `+` operand, and a string holding an escape sequence, a
  backtick or `${` keep reporting without a fix. It's opt-in because the string's value gains the
  newlines and the indentation; `"jsx"` and the default `"never"` are unchanged. If oxfmt sorts your
  classes, set its `preserveWhitespace: true`, or it puts the template back on one line.

### Documentation

- **Migrating from eslint-plugin-tailwindcss (#233).** A guide like the better-tailwindcss one:
  eslint-plugin-tailwindcss 4.4.0's 9 rules and its settings mapped to this plugin's, what differs,
  and the switch from an ESLint config to `.oxlintrc.json`. Every row's example is checked every
  week, against the pinned version and the latest one.

## 1.15.1

`enforce-canonical` rewrites a class only when its canonical form prints the same CSS, and it
compared the two with the class's own name blanked out only where that name opened the selector.
Several variants put it elsewhere, so their rewrites were never reported. Tailwind's next release
moves every `group-*` and `peer-*` class inside its `:is()`
([tailwindlabs/tailwindcss#20513](https://github.com/tailwindlabs/tailwindcss/pull/20513)), which
would have silenced the rule under those variants the day it shipped, before you upgrade this
plugin. This release finds the class wherever its selector puts it.

### Before you upgrade

- **Reports that can appear with the same config:** `enforce-canonical` on classes under `in-*`,
  `*:` and `**:`, and on `divide-*` with an arbitrary value: `in-focus:z-[10]` → `in-focus:z-10`,
  `*:z-[10]` → `*:z-10`, `divide-x-[2px]` → `divide-x-2`, with their autofix. On shadcn/ui's
  `apps/v4` nothing changes.

### Bug fixes

- **`enforce-canonical` finds a class wherever its selector puts it (#228).** `in-*` prints
  `:where(:focus) .x`, `*:` and `**:` print `:is(.x > *)`, `divide-*` prints
  `:where(.x > :not(:last-child))`, and after Tailwind 4.3.3 every `group-*` and `peer-*` prints
  `:is(:where(.group):hover .x)`. The rule now compares the two forms with the class's own name,
  escaped the way Tailwind escapes it, blanked out wherever it appears, and every other class in the
  selector as written, so a canonicalization that changes the selector (`has-[:checked]:` →
  `has-checked:`) is still not made.

## 1.15.0

This release follows Tailwind 4.2's logical utilities and makes the plugin easy to share.
`enforce-logical` now converts the block axis — `mt-4` → `mbs-4`, `top-0` → `inset-bs-0` — and, on
request, widths and heights; `enforce-physical` and `enforce-shorthand` follow it, and none of them
ever writes a class your Tailwind doesn't have. `enforce-consistent-line-wrapping` can wrap a JSX
`className="…"` in place, the layout eslint-plugin-better-tailwindcss writes. `enforce-canonical`
can report the canonical forms that also set a variable other utilities read. And
`oxlint-tailwindcss/config` brings the plugin to an `oxlint.config.ts` and to shared configs
published as packages.

### Before you upgrade

- **Reports that can appear with the same config:**
  - `enforce-logical` on top/bottom utilities (`mt-*`, `pt-*`, `top-*`, `border-b`, `scroll-mt-*`,
    …): its default `direction: 'both'` now has a block axis to cover. On shadcn/ui's `apps/v4` it
    goes from 600 to 1 160 reports. `direction: 'inline'` keeps the previous behaviour, and without
    an entry point the new ones are only suggested, never autofixed;
  - `enforce-physical` on the logical block-axis utilities (`mbs-*`, `inset-bs-*`, `border-be`, …);
  - `enforce-shorthand` on logical pairs (`mbs-2 mbe-2` → `my-2`, `inset-s-0 inset-e-0` →
    `inset-x-0`).
- **New fix output:** with an entry point on Tailwind 4.2+, `enforce-logical` writes `inset-s-*` /
  `inset-e-*` for `left-*` / `right-*`. It wrote `start-*` / `end-*`, which `enforce-canonical` then
  rewrote to the same.
- **New messages:** `enforce-logical`'s block-axis and size rewrites use `useLogicalWritingMode` ("…
  so it follows the writing mode"); `enforce-canonical` with `reportNonEquivalent` adds
  `nonEquivalentVariable`.
- **A relative `entryPoint` in a `.oxlintrc.jsonc`, `oxlint.config.ts` or `oxlint.config.mts`** now
  resolves against that config's directory, not an outer config's or the working directory.

### Features

- **`enforce-logical` converts the block axis, and sizes on request (#215).** Tailwind 4.2 shipped
  logical utilities for the block axis, and the rule now maps them: `mt`/`mb` → `mbs`/`mbe`,
  `pt`/`pb` → `pbs`/`pbe`, `scroll-mt`… → `scroll-mbs`…, `top`/`bottom` → `inset-bs`/`inset-be`,
  `border-t`/`border-b` → `border-bs`/`border-be`. They follow `direction`, whose default `'both'`
  always meant both axes; until 4.2 there was no block-axis pair to map (see Before you upgrade).
  The new `sizing: true` also converts widths and heights (`w-*` → `inline-*`, `h-*` → `block-*`,
  their `min-`/`max-` forms, `size-*` → `inline-* block-*`), off by default. These diagnostics read
  `… so it follows the writing mode` (new messageId `useLogicalWritingMode`), since top and bottom
  differ from their logical forms only in vertical text, not in RTL.
  - **On Tailwind 4.2+, `left`/`right` become `inset-s`/`inset-e`** — the spelling the design system
    calls canonical, so `enforce-canonical` no longer rewrites the rule's own output in a second
    pass. On 4.1, or without an entry point, it is still `start`/`end`.
  - **Never a dead class.** With a design system the rule probes that your Tailwind has each 4.2
    utility (an arbitrary value passes every validity check, so `mt-[3px]` used to be good enough to
    become `mbs-[3px]`, which emits nothing on 4.1); without one it only suggests the block axis and
    sizes. A size converts only when both classes declare the same value: `w-*` reads `--width-*`
    first and `inline-*` only `--container-*`, so `w-xs` stays when your theme defines `--width-xs`.
    Classes with no logical counterpart are left alone (`w-dvh`, `h-dvw`, `max-w-prose`,
    `max-w-screen-*`, `rounded-t-*`).
  - **`enforce-physical`** converts the block axis back, sizes with `sizing: true`, and never
    touches a display utility (`inline-flex` is not an inline size).
  - **`enforce-shorthand`** folds the logical pairs: `mbs-*`+`mbe-*` → `my-*`, `inset-s-*`+
    `inset-e-*` → `inset-x-*`, `border-bs-*`+`border-be-*` → `border-y-*`, and the four logical
    sides. Combined with `enforce-logical`, `mt-2 mb-2` ends as `my-2` whichever fix lands first.
- **`enforce-consistent-line-wrapping` can wrap a JSX attribute string in place (#216).** With the
  new `wrapStrings: "jsx"` (default `"never"`), `className="…"` — or any attribute the plugin reads
  — is wrapped into the same block as a template literal, the closing quote at the attribute line's
  indentation. That is valid JSX as written: in a class attribute the newlines are plain whitespace,
  so nothing is converted, and it's the layout `eslint-plugin-better-tailwindcss` writes, so a
  migrated codebase's multiline `className` strings get fixed again instead of only reported. Both
  `wrapLines` and `classesPerLine` apply; JS strings (`className={"…"}`, `cn("…")`, variables) still
  only report, since they can't hold a raw newline. A CRLF file gets CRLF breaks. If oxfmt formats
  with `sortTailwindcss`, set its `preserveWhitespace: true`, or it collapses the block back.
- **`enforce-canonical` can report a canonical form that also sets a variable other utilities read
  (#217).** Tailwind rewrites `[line-height:var(--x)]` to `leading-(--x)`, but `leading-(--x)` also
  sets `--tw-leading`, which every `text-*` size reads for its line height, so next to one the two
  can render differently. The rule left these as written and said nothing, so a CI lint never caught
  them. With `reportNonEquivalent: true` they are now reported with the variable named and a
  suggestion your editor can apply — never an autofix. 86 forms of the stock theme are of this kind:
  `[border-style:dashed]` → `border-dashed` (`--tw-border-style`, read by `border-2`),
  `[transition-duration:300ms]` → `duration-300` (`--tw-duration`, read by `transition`), and the
  `font-*`, `tracking-*`, `ease-*`, `outline-*` and `content-none` ones. A project variant that also
  adds such a variable is still reported as a variant. The option stays off by default, so nothing
  changes without it.
- **`oxlint-tailwindcss/config`: the plugin for `extends`, in an `oxlint.config.ts` or a shared
  config (#218).** `tailwindcss()` returns the plugin, registered by its absolute path, and the
  recommended rules at their severities (`tailwindcss({ recommended: false })`: the plugin alone):

  ```ts
  export default defineConfig({
    extends: [tailwindcss()],
    settings: { tailwindcss: { entryPoint: 'src/styles.css' } },
  })
  ```

  A preset published as a package can now bring the plugin as its own dependency: oxlint resolves a
  plugin's bare name from where it runs, not from the config that lists it, so whether the preset's
  dependency was found depended on the package manager and on how oxlint was started. The settings
  stay in the project's config — oxlint never reads them from an extended config, so `tailwindcss()`
  takes none and throws if given one. Needs oxlint 1.45.0+ on Node 22.18.0+, the floors of
  `oxlint.config.ts` with object `extends`; the plugin itself keeps its floors.

### Bug fixes

- **A relative `entryPoint` anchors to every config oxlint discovers.** It was resolved against the
  nearest `.oxlintrc.json` only, so a `.oxlintrc.jsonc`, `oxlint.config.ts` or `oxlint.config.mts`
  was skipped and the entry point resolved against an outer config or the working directory. The
  same goes for `no-borrowed-component-styles`' `components` paths.
- **Style objects are no longer read as classes.** An object's string keys are read as conditional
  classes (`cn({ "bg-red-500": isError })`), and the default `^styles?$` variable pattern reaches
  the style objects of every framework, so `const style = { '--pane-width': w }` reported
  `"--pane-width" is not a valid Tailwind class`. A key is now skipped when it is a style
  declaration: a custom property (React's `CSSProperties`), a CSS property name (the kebab-case keys
  of Solid, Vue, Qwik and Lit's `styleMap`), a `-webkit-` / `-moz-` / `-ms-` property, or a key
  whose value is a string, number or template literal (Angular's `'width.px': 240`), since a class
  map's value is a condition. Every other key is still a class.

### Documentation

- **`/monorepo`'s Vite+ warning is checked against `vp lint`** every week, with the pinned and the
  latest vite-plus: the plugin loads from `vite.config.ts`, a nested `.oxlintrc.json` is ignored,
  and the `entryPoint` mapping still gives each package its own CSS (#221).
- **`/setup` documents `oxlint.config.ts` and shared configs**, and every page that explains how a
  relative `entryPoint` resolves names all four config files.
- `/migration/from-better-tailwindcss` names better-tailwindcss 4.9.0, and the pages that describe
  what oxlint does were checked again on oxlint 1.87.

### Dependencies

- Development only: oxlint and `@oxlint/plugins` 1.87, oxfmt 0.72 (which now formats Markdown
  itself), vitest 5.0.3, pnpm 12.10.1 (#220). The runtime dependencies are unchanged.

## 1.14.0

This release checks classes against your design system as a whole. Two new rules report what no
class-by-class check could: `no-default-palette`, a Tailwind palette color in a project with colors
of its own, and `no-dynamic-classes`, a class built at runtime that Tailwind never generates. An
experimental third, `no-borrowed-component-styles`, reports a plain element that rebuilds one of
your components. Messages name the fix — the theme colors to use, the closest scale steps — and a
misspelt setting is reported instead of silently ignored. Rule options and settings apply per file,
as oxlint's `overrides` and nested configs intend. A Claude Code plugin and an agent skill bring all
of it to AI coding agents. The results are measured: the new
[Benchmark](https://oxlint-tailwindcss.pages.dev/benchmark) runs this plugin, @shadcn/lint and
eslint-plugin-better-tailwindcss over shadcn/ui's app and judges them with Tailwind itself.

### Before you upgrade

- **One cold start per entry point.** The design-system cache key changed, so the first run after
  upgrading precomputes each entry point again. That takes seconds, not minutes. Cache files unused
  for 30 days are now removed.
- **Tailwind CSS v4.1.15 or newer, and Node.js `^20.19.0 || >=22.12.0`.** Tailwind 4.1.0–4.1.14
  never worked: they crashed. They now get a clear `designSystemUnavailable`.
- **Your `.oxlintrc.json` runs only the rules it lists**, so the new rules are opt-in. The
  recommended config, if you copy it, now includes `no-dynamic-classes` as `error`.
- **Reports that can appear with the same config:**
  - a misspelt or mistyped setting (`invalidSetting`, once per file);
  - classes in strings joined with `+`;
  - `max-class-count` on long template literals;
  - rule options from `overrides` and nested configs, which now apply to their files;
  - `consistent-variant-order`, if you ran `--fix` with an entry point: it rewrites those chains
    back to outermost-first once.
- **Reports that go away:**
  - `no-dark-without-light` on dark-only classes that set no colour;
  - unknown-class reports of classes defined in nested stylesheets, up to four `@import`s deep, and
    of the static text glued to a `${}`;
  - wrong typo suggestions on short classes.
- **New message texts**, if you match them in scripts:
  - `no-hardcoded-colors` (`noHardcodedTokens`) names your theme's colors;
  - `no-arbitrary-value` (`noArbitraryOptions` / `noArbitraryTheme`) names the closest steps or the
    file to add a token to;
  - `no-dark-without-light` (`missingBaseProperty`) names the property.

  All three need an entry point; without one, the messages are unchanged.

### Features

- **A Claude Code plugin.** `/plugin marketplace add sergioazoc/oxlint-tailwindcss`, then
  `/plugin install oxlint-tailwindcss@oxlint-tailwindcss`. It starts the project's own
  `oxlint --lsp` as a language server, so Claude sees the diagnostics on the files it opens and
  edits. It also checks the files Claude edited before it finishes: when oxlint-tailwindcss reports
  errors in them, Claude is sent back once with the list. Warnings and files Claude didn't touch
  don't count. It bundles the agent skill, and runs the project's own oxlint and config. See
  [AI coding agents](https://oxlint-tailwindcss.pages.dev/ai-agents).

- **New rule, experimental: `no-borrowed-component-styles`.** A `<button>` that copies Button's
  classes — or rewrites them from memory — looks right today and drifts tomorrow: it doesn't follow
  Button's changes, and it never had its focus ring, disabled state or variants. Point the rule at
  your components (`"components": ["src/components/ui"]`) and it reports a native element whose
  classes rebuild one of them, naming the component and its file (`borrowedStyles`: "<button>
  rebuilds Button: 9 of its 9 style declarations match. Use Button from components/ui/button.tsx
  instead…"). It reads each component's `cva()` / `tv()` styles and root `className` without running
  them, and compares what the classes do, not how they're written: `px-4` and `pl-4 pr-4` are the
  same style, layout and variant classes don't count, a different color is a different style, and
  text styles alone never match. DS-dependent, no autofix, off in the recommended config.
  Experimental: its heuristics may change in a minor release. On shadcn/ui `apps/v4`: 1 report, a
  checkbox drawn by hand inside a command-menu item.

- **`no-hardcoded-colors` names your theme's colors.** With an entry point, and a theme that defines
  colors of its own, the message lists them —
  `"bg-[#ff6600]" uses a hardcoded color value. Use one of your theme colors instead: brand, brand-light.`
  — so the replacement is in the report. The design system is loaded only once there is a color to
  report; without an entry point, or on stock Tailwind, the message is unchanged. The rule becomes
  DS-optional and accepts a per-rule `entryPoint`; it never reports a missing design system. Same
  reports as before, only the text changes.

- **New rule: `no-default-palette`.** In a project whose theme defines its own colors, a color from
  Tailwind's default palette — `bg-red-500`, `text-gray-900`, `bg-white` — is usually a
  design-system leak: it doesn't follow the theme, and `bg-white` stays white in dark mode. The rule
  reports every class that reads a palette color (with variants, opacity modifiers, and arbitrary
  values that read a palette variable), and names the project's colors in the message. A palette
  color the theme redefines is the project's own; with no colors of its own, the rule reports
  nothing. `allow` takes names or `*` prefixes (`["white", "gray-*"]`). DS-dependent, no autofix,
  off in the recommended config. On shadcn/ui `apps/v4`: 144 reports, 18 of them `white` / `black`.

- **A misspelt or mistyped setting is reported.** oxlint doesn't check `settings`, and the plugin
  read each key it knew and nothing else, so `rootfontsize`, `atributes` or
  `"attributes": "className"` (read letter by letter) changed nothing — or the wrong thing —
  silently. Now the first rule to lint each file reports what's wrong with `settings.tailwindcss` on
  its first line, once per file: an unknown key (with the setting you likely meant), a value of the
  wrong type, a pattern that isn't a regular expression, or a `calleeExtractors` kind that doesn't
  exist (`invalidSetting`: "Check settings.tailwindcss: "rootfontsize" is not a setting (did you
  mean "rootFontSize"?)"). Valid settings report nothing new.

- **New rule: `no-dynamic-classes`.** Tailwind generates CSS only for class names written out in
  full, so a class built at runtime — `` `bg-${color}-500` ``, `` `w-[${width}px]` ``,
  `` `hover:${cls}` `` — gets no CSS and the element silently goes unstyled. The rule reports each
  such class once, when the text glued to the `${}` starts with a Tailwind utility or variant (your
  project's own ones too, with an entry point); `` `${base} p-4` `` and `` `icon-${name}` `` are
  fine. No autofix. In the recommended README config as `error`. On shadcn/ui `apps/v4`: 0 reports.

- **`enforce-canonical` can tell you when a canonical form means something else in your project:
  `reportNonEquivalent: true`** (off by default). shadcn/ui ships `data-disabled:`, `data-open:`… as
  custom variants built on `:where(…)`, so `data-[disabled]:opacity-50` — which stock Tailwind
  rewrites to `data-disabled:opacity-50` — matches different elements there. Since #78 the rule
  silently left such classes alone; with the option it reports them, naming both variants, without a
  fix. The check compares against stock Tailwind on the same engine, so a selector difference stock
  Tailwind has too (`has-[[data-slot=x]]:` vs `has-data-[slot=x]:`) is not reported. On shadcn/ui
  `apps/v4`: 23 reports, all `data-[disabled]:`.
- **`no-arbitrary-value` names the fix.** With an entry point, the report lists the closest steps
  and tokens of your theme with their values, and the file to add a token to: "Closest in your
  theme: w-50.5 (202px) or w-51 (204px). If none fits, add a token to src/styles.css." An exact
  match is offered alone (`h-[26px]` → `h-6.5`); a value that isn't a length gets the file. New
  messageIds `noArbitraryOptions` / `noArbitraryTheme`; without an entry point the message is
  unchanged. On shadcn/ui `apps/v4`, 292 of the 752 reports now name exact options.
- **`no-arbitrary-value` can allow runtime CSS variables:
  `allowVariables: 'none' | 'runtime' | 'all'`** (default `'none'`, so nothing changes unless you
  opt in). A value that is nothing but a variable — `w-(--sidebar-width)`,
  `h-[var(--radix-select-trigger-height)]` — often reads something JavaScript or an inline `style`
  sets, with no token to use instead. `'runtime'` allows the variables no CSS in your design system
  defines and still reports the ones it does (`--primary` has a named utility); `'all'` allows every
  pure variable reference. `w-[calc(var(--x)*2)]` is still an arbitrary value. The rule becomes
  DS-optional: only `'runtime'` reads the design system. On shadcn/ui `apps/v4`, 167 of the rule's
  752 reports are pure variable references.

### Bug fixes

- **Classes and variables from nested stylesheets are known.** The plugin read the classes and
  custom properties your own CSS defines only in the entry point and the files it imports directly,
  so a class in a stylesheet imported by an imported stylesheet — even in `@layer components` — was
  reported as unknown, and its variables as undefined. It now follows your local `@import`s up to
  four levels, the depth whose edits already invalidate the cache; a package's stylesheet is still
  read without its own imports, so Tailwind's theme stays the engine's.
- **Class strings built with `+` are linted.** The extractor skipped concatenations, so no rule
  checked the classes in `"flex p-4 " + extra` or `"flex " + (active ? "itms-center" : "")`, and
  `no-dynamic-classes` couldn't report `"bg-" + color`. Each string operand is now read like a
  template-literal part, glued to its neighbour only where the source is — `"flex " + "p-4"` holds
  two complete classes, `"bg-" + color` one runtime class — so complete classes get every rule and
  their fixes, glued fragments are left byte for byte, and `no-dynamic-classes` reports the runtime
  class written as a template (`"bg-" + color + "-500"` → `bg-${color}-500`), including one split
  over two strings (`"bg-" + "red-500"`), which Tailwind reads as two. **New reports** in projects
  that build classes with `+`. On shadcn/ui `apps/v4`: none (it doesn't).
- **`consistent-variant-order` writes chains outermost first, with or without an entry point.**
  Without an entry point the rule wanted `dark:hover:` and `sm:hover:` — as its docs, Tailwind's
  docs and shadcn/ui write them — but with one it followed the order Tailwind registers variants in
  and wanted the opposite, `hover:dark:` and `hover:sm:`, so configuring an entry point flipped the
  autofix. Both now use one order: page conditions (breakpoints, `dark`, `supports-*`, container
  queries) → `group-*` / `peer-*` → what the element is (`aria-*`, `data-*`, `has-*`) → how it's
  used (`hover`, `focus`) → form state → position (`first`, `last`), with pseudo-elements innermost
  as before. The design system only says what the project's own variants are — a pseudo-element, a
  barrier, or a `--breakpoint-*` — and a `@custom-variant` the rule can't place is left where it is,
  as is everything across it. Without an entry point, `aria-*` / `data-*` / `has-*` now go before
  `hover` / `focus` / `first` (they used to sort last). **If you ran `--fix` with an entry point,
  the rule rewrites those chains back once.** On shadcn/ui `apps/v4`: 58 reports → 8.
- **`no-unknown-classes` keeps named group/peer markers valid when a custom variant names
  `.group`.** With a `@custom-variant` whose selector names `.group` or `.peer` in the entry point
  (e.g. `next-group-hover (&:is(:where(.group):has(~ .group:hover) *))`), `group/row` and
  `peer/field` were reported as unknown. The selector scan put `group`/`peer` into the component
  set, and the marker check refused any component base; it now refuses only component classes
  Tailwind does not generate itself
  ([#165](https://github.com/sergioazoc/oxlint-tailwindcss/issues/165), reported and fixed by
  @followdarko).
- **Tailwind 4.1.0–4.1.14 are rejected with a clear message instead of a raw engine error.** The
  precompute calls `ds.canonicalizeCandidates`, which Tailwind only ships from 4.1.15, but the
  version guard's floor was 4.1.0 — so those releases crashed with
  `ds.canonicalizeCandidates is not a function` behind a hint to check the CSS for syntax errors.
  The guard now names the real floor, v4.1.15. Those versions never worked; only the message
  changes. CI pins the floor exactly and asserts that 4.1.14 is rejected by the guard.
- **Rule options and settings now apply per file.** oxlint lints many files with one rule instance,
  and the plugin compiled options and settings on the first file and kept them for the whole run. So
  a rule's options from an `overrides` block or a nested `.oxlintrc.json` were ignored (or leaked
  into other files), and a nested config's `attributes`, `callees`, `tags`, `variablePatterns`,
  `calleeExtractors`, `rootFontSize` and `debug` applied only if a file of that package happened to
  be linted first — which, with several threads, changed from run to run. Each file now gets its own
  config's values; `entryPoint` was already per file. Files of one config still share one compiled
  config, so this costs nothing measurable.
- **`no-dark-without-light` only asks for a light-mode base for colours.** A dark-only filter,
  display, border width or opacity — `dark:brightness-[0.2] dark:grayscale` on an image,
  `dark:hidden` on a decoration — was reported as missing a base nobody should add; light mode keeps
  the element's normal rendering on purpose. With an entry point, a variant class is checked when
  the CSS it emits sets a colour (a colour property, a `--color-*` variable or a colour literal);
  without one, the families that are never colour are skipped. `dark:text-white` on its own is still
  reported. With an entry point the message now names the property (`missingBaseProperty`: "sets
  color only under the dark variant…"). On shadcn/ui `apps/v4`: 11 reports → 1
  (`dark:text-foreground`).
- **Autofixes no longer split a class built with `${}`.** In `` `bg-${c}-500 p-4 p-4` `` the static
  text glued to the expression (`bg-`, `-500`) is part of one runtime class, but rules saw it as
  classes of their own, and fixes re-inserted a space at the `${}` boundary: `no-duplicate-classes`
  turned that string into `` `bg-${c} -500 p-4` ``, and `enforce-logical` turned
  `` `ml-2 text-${c}` `` into `` `ms-2 text- ${c}` ``. The same happened in
  `enforce-consistent-important-position`, `enforce-consistent-variable-syntax`,
  `enforce-sort-order` and `consistent-variant-order` (which could also move a fragment away from
  its expression), `enforce-shorthand`, `enforce-canonical`, `no-deprecated-classes`,
  `enforce-negative-arbitrary-values`, `no-unnecessary-arbitrary-value`, and in the suggestions of
  `no-unknown-classes`, `prefer-scale-token` and `prefer-theme-tokens`. Glued fragments are now left
  out of what these rules check and rewrite, so the dynamic class is kept byte for byte and
  `no-unknown-classes` no longer reports `bg-` or `-500` as unknown classes.
  `no-unnecessary-whitespace`, `enforce-consistent-line-wrapping` and `max-class-count` still see
  the text as written.
- **`no-unknown-classes` offers fewer wrong quick-fixes on short classes.** A suggestion used to be
  any known class within 3 edits, so a CSS-less marker such as `line` was offered `inline` (a layout
  change), and `w-[]` was offered `w-0`. The allowance now scales with length (one edit per three
  characters, from 1 to 3) for utilities and variants alike, and swapping two adjacent letters
  counts as one edit, so `flxe` → `flex` and `opne:` → `open:` are still suggested. Such classes are
  still reported; only the suggestion goes away.
- **`max-class-count` counts a template literal as one class string.** Each part between `${}` was
  counted on its own, so `` `a b c ${x} d e f` `` read as two strings of 3 and never reached a `max`
  of 4. The parts are now added up and reported once, a class glued to an expression
  (`bg-${tone}-500`) counts once, and a bare `${expr}` counts as none. **This can add reports** on
  long templates. Separate `cn()` arguments and `cva()`/`tv()` values are still counted one by one,
  since they are often conditional or alternatives; the docs used to say the count was per element
  or per call, which was never the case, and now describe it as it is. The README example printed 20
  classes under a "(21)" diagnostic; it now has 21.
- **The design-system cache notices local plugins and package upgrades.** Its key covered the CSS
  entry and its local `@import`s, but not a local `@plugin` / `@config` file or the version of a
  package the CSS imports or loads as a plugin (`tw-animate-css`, `@tailwindcss/typography`).
  Editing the plugin or upgrading the package kept serving the old class list, so a class that no
  longer existed stopped being reported until the cache was cleared. Both are part of the key now.
  The new key means one cold precompute per entry point after upgrading.
- **`debug` prints one line per file.** The `file → entry point` line came once per
  design-system-dependent rule, so with four such rules on, every file was listed four times.
- **Tailwind insiders builds are no longer rejected as "too old".** `0.0.0-insiders.<sha>` was read
  as version 0; it is now treated as an untested newer engine — a one-time notice, then linting as
  usual.

### Performance

- **The disk cache no longer grows forever.** Every change to a design system's CSS writes a new ~3
  MB precompute, and nothing removed the old ones — in a CI cache restored run after run they piled
  up. After each precompute, the plugin's own cache files unused for 30 days are removed; a cache
  hit refreshes a file's date — at most once a day, so a warm run still writes nothing — and what's
  in use never expires. Other files in the directory are left alone.
- **The precompute is about 1 s faster.** It builds the map of arbitrary values to named classes
  (`h-[auto]` → `h-auto`) first thing instead of late: the same Tailwind call costs about five times
  as much once the canonical-forms phase has run (1.6 s instead of ~0.5 s on shadcn/ui's theme). The
  result is byte for byte the same on every test theme. With the change below, a cold start on
  shadcn/ui `apps/v4` goes from 10.8 s to 7.9 s on one thread.
- **An engine without `canonicalizeCandidates`** (Tailwind before 4.1.15, reachable only with
  `allowUntestedEngine`) no longer fails the whole precompute: the canonical and v3-rename maps stay
  empty and every other rule works.
- **A cold start is about 1.5 s shorter.** When the design system has to be precomputed, the
  `enforce-canonical` worker now starts alongside it and builds Tailwind's canonicalization tables
  (~1 s, once per worker) in the meantime, instead of after it on the first class that needs it. On
  shadcn/ui `apps/v4`: 10.8 s → 9.2 s cold on one thread, with identical diagnostics; warm runs are
  unchanged.
- **`debug` says where a cold start's time goes.** Each design-system load now logs whether it came
  from the disk cache or a fresh precompute, and how long hashing, the cache read, the precompute
  and building the in-memory cache took — for a precompute, phase by phase, timed by the precompute
  itself (`precomputed in 3850 ms (load 20 ms, validate 402 ms, canonical 1416 ms, …)`).
- **`no-unknown-classes` finds typo suggestions in about half the time.** The edit-distance scan
  over every known class now stops as soon as a candidate can't beat the suggestion budget, and
  reuses its buffers instead of allocating per candidate. On shadcn/ui `apps/v4`, warm, the rule
  went from 502 ms to 277 ms, with identical diagnostics.

### Documentation

- **The npm README is short.** Installation, the full config, a generated table of every rule — what
  it checks, its recommended severity, its fix, whether it needs the design system — linked to its
  page, the files and frameworks it reads, and the requirements. The per-rule reference, the
  settings and the edge cases are on the docs site, where they are tested; the README's copy had
  drifted (it still said only first-level `@import`s were read). The package's description and
  keywords say what it does.
- **An agent skill.** `npx skills add sergioazoc/oxlint-tailwindcss --skill oxlint-tailwindcss`
  installs `skills/oxlint-tailwindcss/SKILL.md` into an AI coding agent: how to set the plugin up —
  requirements, the entry point, the recommended config — and what to do about each diagnostic.
  Tests keep it in line with the docs: its config runs with the real oxlint, its requirements and
  rule names are the code's, and every page it links exists.
- **New pages: [Benchmark](https://oxlint-tailwindcss.pages.dev/benchmark) and
  [Compared with other plugins](https://oxlint-tailwindcss.pages.dev/comparison) (EN and ES).**
  oxlint-tailwindcss, @shadcn/lint and eslint-plugin-better-tailwindcss are run over shadcn/ui's
  `apps/v4` and a set of labeled mistakes, and Tailwind itself judges the results: which mistakes
  each tool catches, its false positives, its speed, and whether its fixes change what a class
  string does. On that corpus, every class string `--fix` changed kept its style. Every number is
  generated from `bench/results/latest.json`, which a weekly job checks against a fresh run.
- **The warning and tip boxes on `/setup` and `/monorepo` render again (EN and ES).** oxfmt's
  `proseWrap` had merged each container's opener, body and closer into one paragraph, so the page
  printed a literal `:::` and the unclosed box wrapped everything below it. A new test keeps every
  container in the docs and READMEs well-formed.
- **Vue, Svelte and Astro coverage is stated as it is.** The setup page said the plugin lints "every
  … Vue / Svelte file"; oxlint only passes plugins the `<script>` blocks (and Astro's frontmatter),
  so template and markup classes are not checked. A new
  [Vue, Svelte & Astro](https://oxlint-tailwindcss.pages.dev/frameworks) page shows what is and
  isn't linted, and an end-to-end test with canaries keeps the docs honest when oxlint changes it.
- **`/monorepo` explains where options and settings can vary per package** (`overrides` for options
  only, nested configs for both, Vite+ and editor caveats), and its Pattern B example now uses
  `"extends": ["../../.oxlintrc.json"]`: the string form it showed is rejected by oxlint
  (`expected a sequence`).
- **New [Running in CI](https://oxlint-tailwindcss.pages.dev/ci) page (EN and ES):** pull-request
  annotations with `-f github`, keeping the design-system precompute between jobs with
  `actions/cache` and `OXLINT_TAILWINDCSS_CACHE_DIR`, per-rule timings with `--debug timings` (which
  print nothing with `-f github`), and what to trust in a restored cache. A new e2e test holds the
  cache-directory behavior it describes.
- **`/settings` lists the environment variables** — `DEBUG`, `OXLINT_TAILWINDCSS_CACHE_DIR` (which
  was undocumented) and `OXLINT_TAILWINDCSS_WORKER_REQUEST_TIMEOUT` — and its `debug` section lists
  what is actually logged; it promised "cache hits", which are never logged.
- **The v0 → v1 migration guide is accurate for today's versions.** It pointed at the v0.x cache
  directory without saying the cache moved to a per-user directory in v1.3, and said every timeout
  was set by `settings.tailwindcss.timeout`; that setting only moves the precompute timeout.
- **The docs site stops publishing its internal files.** Every `rules/_extras/*` fragment (48 pages,
  EN and ES) and the agent notes were served as pages of their own; they are excluded now, and their
  old URLs redirect to the rule page. A dead internal link fails the docs build, "Edit this page" on
  a rule page opens the file the page is generated from, and the Spanish site's theme labels
  (search, outline, pager, 404…) are in Spanish.
- **The docs are checked against the code.** New tests hold the rule count and lists, each rule's
  defaults and design-system group, every documented option and setting, the environment variables,
  the default extractor lists and the version floors, plus page-by-page parity between English and
  Spanish. They caught four gaps, now fixed: `no-unknown-classes` didn't document its `entryPoint`
  option, `/settings` never named `exclude`, the README's full setup snippet left out
  `prefer-scale-token`, and a typo.
- **Every docs page has its own title and description, in its own language.** All pages shared the
  site-wide English description — Spanish pages included — and rule pages were titled with the bare
  rule name. Each rule page now opens with a one-sentence definition (also its search description)
  and an "At a glance" table — autofix, editor suggestions, whether it needs the design system, its
  options — generated from the rule's metadata.
- **The docs site names itself to search engines.** Google showed "Cloudflare" as the site name for
  our pages: the site had no name signal of its own, and the `pages.dev` root it lives under
  redirects to cloudflare.com. The home page now declares a `WebSite` (structured data) named
  `oxlint-tailwindcss`, matched by `og:site_name`, the home title and the npm `homepage`, which now
  points at the docs. Every page gains a canonical URL, English/Spanish alternates, link-preview
  tags and image, and a favicon; rule pages get breadcrumbs; the 404 page is kept out of the index,
  and `<html lang>` is `en` / `es`.
- **The docs site is easy to crawl and to feed to an AI assistant.** A `sitemap.xml` with
  English/Spanish alternates, its own `robots.txt` (search and AI use welcome, via Content Signals),
  and [`llms.txt`](https://oxlint-tailwindcss.pages.dev/llms.txt) /
  [`llms-full.txt`](https://oxlint-tailwindcss.pages.dev/llms-full.txt) plus a markdown copy of
  every page (`/setup.md`, `/rules/no-unknown-classes.md`), each linked from its HTML page.
- **One recommended config.** `/setup`'s starter set and the README's config disagreed (different
  rules, `no-duplicate-classes` `error` in one and `warn` in the other). Both are now generated from
  a `recommended` severity in each rule's metadata, and so is the README's rule list by category.
  The four categories are Correctness, Modernization, Consistency and Design-system guardrails.
- **The oxfmt / Prettier interop claims hold, with the setting they were missing.** The docs said
  the formatter and `enforce-sort-order` "agree byte-for-byte if they read the same CSS"; that also
  needs the formatter's `functions` (`tailwindFunctions` for Prettier) to list your class helpers —
  otherwise `cn("p-4 flex")` stays unsorted — and it covers only the strings the formatter formats.
  `/interop` now says who formats what, that the formatter also drops duplicates and collapses
  whitespace, and that `oxlint --fix` applies one fix per class string per run (it has no multi-pass
  fixing), with the snippets updated. A new end-to-end test with the real oxlint and oxfmt holds
  each of these.
- **Every example on the rule pages runs as a test, in English and Spanish.** Each ✗ example must be
  reported by its rule and each ✓ example must not be, with the options it states, and the fixed
  result shown after `→` must be what `oxlint --fix` writes. That caught examples that didn't do
  what they said: the `enforce-consistent-line-wrapping` examples named their variables `cardClass`
  / `buttonClass`, which the plugin doesn't read by default (only `className`, `classNames`,
  `classes` and `styles`), so neither the ✗ nor the ✓ one was ever checked; the
  `no-unnecessary-whitespace` "tab" example wrote the escape `\t`, not a tab; `no-unknown-classes`
  called `"hover:" + dynamicSuffix` an "allowlisted" class, though nothing allowlisted it (the
  example now uses `allowlist` and `ignorePrefixes`); and the options several pages described in
  prose are now given as real config. Pages with an autofix now show the fixed line for every ✗
  example. The README's hero example is checked the same way.
- **New [shadcn/ui and @shadcn/lint](https://oxlint-tailwindcss.pages.dev/shadcn) page (EN and
  ES):** what each plugin reports when both run — restyled components, inline styles and palette
  colors are @shadcn/lint's; conflicts, duplicates, deprecated and non-canonical classes, dark
  variants without a light base and order are this plugin's; both report unknown classes and
  arbitrary values — a combined `.oxlintrc.json` that reports each problem once, what
  `no-conflicting-classes` finds in shadcn/ui's own select trigger, and the setup step by step for a
  person or an agent. The table is generated from data and checked against both plugins: this
  plugin's column in the test suite, @shadcn/lint's weekly against its latest release.
- **New
  [migration guide from eslint-plugin-better-tailwindcss](https://oxlint-tailwindcss.pages.dev/migration/from-better-tailwindcss)
  (EN and ES):** each of its 15 rules and its settings mapped to this plugin's, with what differs in
  their options, the switch step by step with a before-and-after config, and the rules it doesn't
  have. Every row's example is reported by both of its rules, checked weekly against
  better-tailwindcss's latest release.
- **New [FAQ](https://oxlint-tailwindcss.pages.dev/faq) (EN and ES)**, every answer checked against
  oxlint: ESLint and Tailwind v3, which rules run (oxlint's `categories` don't turn on a JS plugin's
  rules), the entry point, Vue and Svelte, why a class that works can be reported as unknown,
  turning a rule off for a line, `--fix`, formatters, @shadcn/lint, better-tailwindcss, CI and
  monorepos. The home page now says what the plugin is and what it catches, with a quick start; the
  sidebar groups the guides; and the docs build fails on a link to a heading that doesn't exist.
- Every "Tailwind v4.1+" requirement now reads v4.1.15+.
- **The Node.js requirement matches oxlint's own range, `^20.19.0 || >=22.12.0`**, and `engines`
  says so: oxlint itself does not run on older Node 20 releases. CI now smoke-tests the documented
  floors — oxlint 1.43.0, and Node 20.19.0 — so both claims stay true.

Dependencies updated: oxlint / @oxlint/plugins 1.85, oxfmt 0.70, vitest 5.0.1, pnpm 12.6.

### Dependencies

- The runtime dependencies are unchanged: `@tailwindcss/node` and `tailwindcss`, loaded from your
  project. `engines.node` is now `^20.19.0 || >=22.12.0`, the range oxlint itself requires.
- Developed and tested with oxlint 1.85, oxfmt 0.70, vitest 5.0.2 and pnpm 12. CI adds Node 26 and
  smoke-tests the documented floors (oxlint 1.43.0, Node 20.19.0, Tailwind 4.1.15).

## 1.13.0

Wrapping `cva`/`tv`/`classed` behind a shared design-system package — re-exporting them under your
own names — is a common monorepo pattern, but a wrapper registered in `callees` was extracted with
the generic cn-style walk, so the classes nested in its `slots`/`variants` config went unseen and no
rule fired. This release adds `settings.tailwindcss.calleeExtractors`, which maps a custom callee to
the structured extractor it follows so it gets the same deep extraction as the built-in helper —
without renaming imports at every call site
([#155](https://github.com/sergioazoc/oxlint-tailwindcss/issues/155), reported by @azu).

It also fixes `enforce-canonical` under variants: the autofix that turned `bg-white/[.08]` into
`bg-white/8` never applied to `dark:bg-white/[.08]` or `hover:z-[10]`, and arbitrary variants like
`data-[open]:` were never canonicalized at all
([#156](https://github.com/sergioazoc/oxlint-tailwindcss/issues/156), reported by @Nayeem-XTREME).

### Features

- **`settings.tailwindcss.calleeExtractors` routes a custom callee through a known structured
  extractor.** Map a wrapper name to `tv`, `cva`, `classed`, or `flat` (e.g.
  `{ "defineStyles": "tv" }`) and it is extracted like the helper it wraps, across all 24 rules.
  Mapped names are auto-registered as callees (no need to list them in `callees` too); an
  unrecognized value is skipped rather than throwing, `exclude.callees` still wins, and the reserved
  names `tv`/`cva`/`classed` always use their built-in extractor and can't be remapped.

### Bug fixes

- **`enforce-canonical` now rewrites arbitrary values under a variant.** `bg-white/[.08]` →
  `bg-white/8` was reported, but `dark:bg-white/[.08]`, `hover:z-[10]` or `sm:dark:bg-white/[.08]`
  were silently left alone. The value-preserving check (#78) compared the emitted CSS after cutting
  it between the first `{` and the last `}`, which drops the selector only when it comes first; a
  variant wraps the rule in an at-rule (`@media (hover: hover) { .hover\:z-\[10\]:hover { … } }`),
  so the escaped class name — different by construction — stayed in the comparison and every
  variant-prefixed rewrite read as unsafe. The check now neutralizes only the class's own name and
  compares everything else, so #78's guarantee is unchanged: `dark:text-[#fff]` is still not
  rewritten to `dark:text-white`, which reads a theme variable
  ([#156](https://github.com/sergioazoc/oxlint-tailwindcss/issues/156), reported by @Nayeem-XTREME).
- **`enforce-canonical` canonicalizes arbitrary variants.** Tailwind rewrites `data-[open]:` →
  `data-open:`, `aria-[checked=true]:` → `aria-checked:` and `min-[40rem]:` → `sm:`, but these
  classes never reached the design system: only the utility was checked for brackets, and the
  precomputed map knows utilities, not variants. They are now asked too, under the same
  value-preserving check — a variant rewrite that changes the selector (`has-[:checked]:` →
  `has-checked:`, `[&>*]:` → `*:`) is left as written.

### Documentation

- **`rootFontSize` no longer claims `enforce-canonical` rewrites `p-[2px]` → `p-0.5`.** It hasn't
  since #78 (the CSS isn't byte-identical); the README and the settings page now say what the
  setting actually feeds: `prefer-scale-token`'s px-to-scale comparison and Tailwind's
  canonicalizer.

## 1.12.0

`enforce-canonical` and `enforce-consistent-variable-syntax` both rewrote the CSS-variable shorthand
(`bg-[var(--x)]` → `bg-(--x)`, Tailwind's canonical form). With both rules enabled the same class
produced two identical diagnostics, and under `enforce-consistent-variable-syntax`'s `explicit`
setting the two autofixes fought each other. Their docs also claimed the rules didn't overlap. This
release makes `enforce-canonical` cede the plain variable-syntax swap to the dedicated rule — the
way it already cedes v3 renames to `no-deprecated-classes` — and corrects the documentation across
the board ([#152](https://github.com/sergioazoc/oxlint-tailwindcss/issues/152), reported by @ftzi).

### Bug fixes

- **`enforce-canonical` no longer reports the pure CSS-variable shorthand swap.** When the only
  canonicalization of a class would be `x-[var(--v)]` → `x-(--v)`, `enforce-canonical` now stays
  silent and leaves it to `enforce-consistent-variable-syntax`, the single owner of variable-syntax
  policy. This removes the duplicate diagnostic when both rules are on, and the autofix oscillation
  under the dedicated rule's `explicit` mode. `enforce-canonical` still handles variable
  canonicalizations that aren't a plain swap — a value that maps to a named token
  (`rounded-[var(--radius-sm)]` → `rounded-sm`) or an opacity-modifier form
  (`text-[var(--color-text)]/90` → `text-(--color-text)/90`).

### Documentation

- Corrected rule-page and README claims that had drifted from the code: the `enforce-canonical` ↔
  `enforce-consistent-variable-syntax` overlap (#152); `enforce-canonical` examples that showed v3
  renames it actually cedes to `no-deprecated-classes`; a false "conflict" between
  `enforce-consistent-important-position` and `enforce-canonical` (canonical preserves the `!`
  position you write); `no-deprecated-classes` described as needing no design system (it is
  DS-optional); the DS-dependent / DS-optional rule lists; and the
  `enforce-consistent-line-wrapping` default options.

## 1.11.1

`no-contradicting-variants` flags a variant class as redundant when the same utility already applies
unconditionally (`flex hover:flex`). It decided by exact utility identity alone, with no notion of
the responsive cascade, so `block md:hidden lg:block` reported `lg:block` as redundant against the
base `block` — missing that `md:hidden` sets `display: none` from `md` up and `lg:block` restores
`display: block` from `lg` up. Acting on the finding (removing `lg:block`) leaves the element hidden
on large screens, a rendering regression on one of Tailwind's most common mobile-first patterns
([#150](https://github.com/sergioazoc/oxlint-tailwindcss/issues/150), reported by @ftzi).

### Bug fixes

- **`no-contradicting-variants` no longer flags a responsive class that re-establishes a property an
  intermediate class overrode.** Before reporting `V:util` redundant against an unconditional base
  `util`, the rule now checks whether a sibling with a _different_ utility writes an overlapping CSS
  property; if so, the variant is a load-bearing reset (`md:hidden` → `lg:block`) and stays
  unflagged. With an `entryPoint` the property comes from the design system (covers `text-align`,
  `position`, project-defined utilities, …); without one it falls back to the closed
  `display`/`visibility` groups. The change only ever suppresses a report, so it cannot introduce a
  new false positive — genuinely redundant pairs like `flex hover:flex` and `flex dark:flex` report
  exactly as before.

## 1.11.0

The first release since 1.10.2, consolidating everything landed on `main` in the meantime: an opt-in
width-based autofix for `enforce-consistent-line-wrapping`, regex matching for JSX class attributes,
two new opt-in environment overrides, and a fix for how much a timed-out worker request costs.

### New features

- **`enforce-consistent-line-wrapping`: new `wrapLines` option** (`"overWidth" | "all"`, optional).
  `printWidth` reported over-width class strings but offered no fix, so satisfying it in a large
  codebase meant re-wrapping by hand; `wrapLines` adds a width-based autofix for template literals
  ([#126](https://github.com/sergioazoc/oxlint-tailwindcss/pull/126)). Like `classesPerLine`, it has
  no default: left unset, `printWidth` stays exactly as it was — warn-only, no autofix — so existing
  configs see no behavior change; nothing is re-wrapped until you explicitly choose one of the two
  modes (and `classesPerLine` is not set).
  - `"overWidth"` re-wraps **only the lines that actually exceed `printWidth`**, greedily packing
    each into the fewest lines that fit the budget while reusing that line's own indentation — the
    same non-destructive contract as the `classesPerLine` fixer. Templates whose lines all fit, and
    the conforming lines of a template that does get touched, keep their hand-formatted layout
    untouched.
  - `"all"` normalizes every multiline (or over-width) template to a canonical layout, mirroring
    better-tailwindcss's fixer: classes sharing a variant chain (`hover:`, `md:hover:`, or none)
    form runs, and a run wraps when adding the next class would exceed `printWidth` (indentation
    included). A within-budget template that doesn't match that layout reports
    `inconsistentWrapping`.

  In both modes class **order is never changed** — the fixer only chooses where the line breaks go.
  Under `"all"`, a class run that borders a `${}` interpolation starts on its own fresh line rather
  than hanging inline after the expression, so no rewritten line exceeds `printWidth` (the width of
  the `${…}` expression itself stays opaque to the rule). Template fragments glued to a `${}` with
  no whitespace (`` `${a}flex …` `` — one runtime class) are never autofixed: introducing whitespace
  at the boundary would split the class in two.

- **`enforce-consistent-line-wrapping`: new `group` option** (`"newLine" | "emptyLine" | "never"`,
  default `"newLine"`), controlling how the `wrapLines: "all"` layout separates variant groups. It
  matches better-tailwindcss's `group` option — same name, values, and default — so a migrated
  config carries over unchanged: `"newLine"` starts each variant run on its own line (the default,
  and the previous behavior), `"emptyLine"` additionally separates runs with a blank line (blank
  lines carry no trailing whitespace and survive `no-unnecessary-whitespace` and the other fixers),
  and `"never"` skips grouping entirely, packing classes greedily into the fewest lines that fit.
  `"overWidth"` and the `classesPerLine` fixer never re-group, so they ignore `group`.

- **`settings.tailwindcss.attributePatterns`**
  ([#134](https://github.com/sergioazoc/oxlint-tailwindcss/issues/134), reported by @hirbod). Regex
  patterns (as strings) matched against JSX attribute names, additive to the exact `attributes`
  list. `["ClassName$"]` scans every `*ClassName` prop without enumerating them — for React Native /
  Uniwind and component libraries that expose many class props. Empty by default, so exact matching
  stays the default and existing configs are unaffected. It mirrors `variablePatterns`, and like it,
  an invalid regex source is skipped rather than crashing the lint.

- **`OXLINT_TAILWINDCSS_CACHE_DIR` environment variable.** Overrides the design-system disk-cache
  location (default: a per-uid dir under the system temp dir). Set it to pin the cache at a
  controlled, pruneable path in CI or sandboxed builds. A directory the plugin creates stays
  `mode 0o700`; pointing it at a pre-existing world-writable directory re-opens the cache-poisoning
  vector the per-uid default closes, so that is the caller's responsibility.

- **`OXLINT_TAILWINDCSS_WORKER_REQUEST_TIMEOUT` environment variable.** Overrides the sort /
  canonicalize / declaration worker services' per-request timeout (default `30000` ms). Raise it on
  a slow-but-functional machine or CI runner whose cold canonicalize sits near the default, so the
  request **completes** (the rule keeps working) instead of timing out and failing fast. Unlike
  `settings.tailwindcss.timeout`, which governs the precompute loader only, this env var applies to
  the worker services — the knob the previous timeout error hint said didn't exist.

### Changed

- **`enforce-consistent-line-wrapping` no longer reports `tooLong` for a line whose single class
  alone exceeds `printWidth`** (e.g. a long arbitrary value like `w-[calc(100vw-theme(spacing.24))]`
  under a small width). Such a line cannot be wrapped any shorter, so the report was unactionable
  noise. If you relied on it to catch very long single classes,
  `max-class-count`/`no-arbitrary-value` remain the right tools.
- **`enforce-consistent-line-wrapping` is now design-system optional**. When
  `settings.tailwindcss.entryPoint` is configured, the `wrapLines: "all"` with either
  `group: "newLine"` or `group: "emptyLine"` consults the design system for the project prefix
  (`@import "tailwindcss" prefix(tw)`) and strips that prefix before determining variant groups. If
  `entryPoint` is not configured, these rules silently fall back to treating the prefix as part of
  the variant chain. It never reports `designSystemUnavailable`, and the design system is only
  consulted for these two specific fixers so no performance penalty is applied to the rule if those
  fixers are not used.

### Bug fixes

- **`enforce-consistent-line-wrapping`: `classesPerLine` no longer splits a class glued to a `${}`
  interpolation on `--fix`.** For a template like `` `${a}flex md:block` `` — where `${a}flex` is a
  single runtime class — the `classesPerLine` fixer is now warn-only, matching the `wrapLines`
  fixer's `glued`-boundary guard. Previously it inserted a space at the boundary and rewrote the
  class to `` `${a} flex …` ``, silently splitting it in two.
- **A timed-out (or otherwise failing) worker request no longer costs O(files)**
  ([#145](https://github.com/sergioazoc/oxlint-tailwindcss/issues/145), reported by @jvdburgh).
  Since 1.10.2 ([#132](https://github.com/sergioazoc/oxlint-tailwindcss/pull/132)) a timed-out
  request dropped the worker and retried without remembering it — right for a malformed input (the
  #130 case), wrong for a timeout: a machine slow enough to time out once times out again, and
  dropping the worker resets the design system to **cold**, so every remaining class list re-paid
  the full 30 s timeout (a CI lint went from ~90 s to over ten minutes). Per-request failures
  (timeout, oversized/`null` response, non-JSON) are now **bounded**: after 3 consecutive failures
  for one entry point the error goes sticky and the rest of the run fails fast. Any success clears
  the budget, and the sticky **expires after a backoff window** so a long-lived editor process
  self-heals rather than staying dead until restart. The #130 fix is unchanged: a single malformed /
  mid-typing input still recovers on the next call.

### Docs

- Clarified that `variablePatterns` matches **variable declaration names only**, not JSX attributes
  — its default `/^classNames?$/` reads like the `className` attribute, but the two are unrelated.
  Use the new `attributePatterns` for JSX props.

### Internal

- Dev-toolchain bumps (no runtime-dependency change): `oxlint`/`@oxlint/plugins` 1.80→1.82, `oxfmt`
  0.65→0.67, `vitest` 4→5, `tsdown` 0.22→0.23, `@types/node` 26.2→26.5, `vitepress`
  alpha.19→alpha.20. `tailwindcss`/`@tailwindcss/node` stay at 4.3.3 (latest stable).
- The test suite is now hermetic across concurrent `pnpm test` invocations: each run gets a private
  disk-cache dir (via `OXLINT_TAILWINDCSS_CACHE_DIR`, warmed from a precompute-only seed), and the
  cache-mutating tests no longer share fixed scratch paths — fixing the intermittent
  `canonicalize-persistence` failures seen when two runs overlapped.

## 1.10.2

Typing an **incomplete** arbitrary value in a `className` (e.g. `px-[calc(var(--a)+var(--b)+)]`, a
`calc()` mid-edit) could make a Tailwind design-system API throw inside the worker
`enforce-canonical` uses. The worker turns any handler throw into a `null` sentinel, which the host
treated as a fatal `designSystemUnavailable` diagnostic — and, worse, cached it as **sticky per
entry point for the whole process**, so the warning stayed even after the class was completed to a
valid one, clearing only when the editor extension restarted
([#130](https://github.com/sergioazoc/oxlint-tailwindcss/issues/130), reported by @KoenCa). Whether
the specific input throws depends on the consumer's resolved Tailwind engine version
([#114](https://github.com/sergioazoc/oxlint-tailwindcss/issues/114)); the sticky mechanism was
version-independent.

### Bug fixes

- **A malformed / mid-typing arbitrary value no longer disables a rule until restart.** Two
  independent fixes: (1) each worker handler now guards its `ds.*` call — `enforce-canonical`
  (`canonicalizeCandidates`), `enforce-sort-order` (`getClassOrder`), and the declaration service
  behind `no-unknown-classes` / `no-conflicting-classes` (`candidatesToCss`) — so an
  incanonicalizable input degrades to a no-op instead of the `null` sentinel; and (2)
  per-**request** worker failures are no longer remembered as sticky (only genuine init/load
  failures are), so the next keystroke re-spawns and retries instead of rethrowing the cached error.
  The declaration service now also resolves one class at a time, so a single malformed class can no
  longer blank a whole batch and mask a real typo such as `bg-red-5000`.

## 1.10.1

`prefer-theme-tokens` autofixes `prefix-(--var)` → `prefix-name` when a named token exists. Its
validity gate checked the candidate **with the opacity modifier still attached**
(`fill-color/(--opacity)`), and the tolerant validity check accepts any string containing
parentheses or brackets as an arbitrary value — so the modifier's own `(...)`/`[...]` made the gate
approve `fill-color/…` even when `fill-color` is not a token. The rule then rewrote a **valid**
class into one that emits no CSS, silently dropping the color and its opacity — a destructive
autofix ([#125](https://github.com/sergioazoc/oxlint-tailwindcss/issues/125), reported by
@nbazille-ipsos).

### Bug fixes

- **`prefer-theme-tokens` no longer rewrites `prefix-(--var)/<modifier>` when the color has no named
  token.** The rule now decides from the **base** token (`prefix-name`) instead of the full string
  with the modifier, so the decision no longer depends on the modifier's shape. This fixes the
  reported `fill-(--color)/(--opacity)` case **and** its siblings that a modifier-shape guard would
  miss — `fill-(--color)/[0.8]`, `fill-(--color)/[50%]`, `fill-[var(--color)]/[0.8]` — all of which
  were the same destructive rewrite. Legitimate rewrites are preserved: when the color **does** have
  a named token, `bg-(--primary)/(--opacity)` still becomes `bg-primary/(--opacity)`, keeping the
  variable opacity verbatim. Supersedes
  [#129](https://github.com/sergioazoc/oxlint-tailwindcss/pull/129) (thanks @Steve0x2a for the
  initial fix).

## 1.10.0

`no-contradicting-variants` and `no-dark-without-light` decide by looking at the _other_ classes in
the same string — "the base already applies unconditionally", "there is no light base". That only
holds when the string is the element's final class list. In the `cn`/`twMerge` + `cva` pattern
shadcn-style codebases use, a `className` is often an **override fragment** whose sibling (the base
it defeats, or the light base it pairs with) lives in another argument or another module, so both
rules fired confident-but-wrong findings that invited a rendering regression when acted on
([#117](https://github.com/sergioazoc/oxlint-tailwindcss/issues/117)).

### Bug fixes

- **`no-contradicting-variants` and `no-dark-without-light` no longer report composition
  fragments.** Extracted class strings now carry their origin, and both rules only evaluate a string
  they can be sure is the element's final class list: a literal (or template) used directly as
  `class`/ `className` on a **native host element**. Strings passed to a merge-aware call (`cn`,
  `twMerge`, `cva`, `tv`, …), set on a **custom component's** `className`, assigned to a variable,
  or emitted from a tagged template are skipped — their base/counterpart routinely lives elsewhere
  and redundancy isn't decidable there without emulating `tailwind-merge`. This trades a few false
  negatives for eliminating the false positives. Reports on native-element literals are unchanged.

### Documentation

- Documented the composition limitation on both rules (including the exact reproduction from #117),
  and noted the narrower scope in the recommended config. Also flagged a bounded `tailwind-merge`
  caveat on `enforce-sort-order` — reordering two same-conflict-group classes co-located in one
  string can flip which one `tailwind-merge` keeps (behavior shared with
  `prettier-plugin-tailwindcss`, so the fixer is unchanged) — and corrected the
  `no-conflicting-classes` note that claimed sorting can never change a conflict outcome.

## 1.9.0

The plugin declared `tailwindcss` and `@tailwindcss/node` as dependencies and resolved the engine
relative to its own location, so when a project pinned a Tailwind version outside the plugin's
range, npm/pnpm silently installed a second copy and **the linter analyzed with a different engine
than the build compiled with** — with no warning
([#114](https://github.com/sergioazoc/oxlint-tailwindcss/issues/114)).

### Features

- **The plugin now loads the consumer's own Tailwind engine, resolved per entry point.** For each
  resolved CSS entry point it resolves `@tailwindcss/node` from the project's `node_modules` (via
  the CSS directory, falling back through the build tool — `@tailwindcss/postcss` / `vite` / `cli` —
  following pnpm's symlinks, then to the bundled copy). In a monorepo, packages pinned to different
  Tailwind versions each get their own engine. This fixes the version-drift false positives / missed
  violations from #114.

- **Version safeguards for forward compatibility.** The resolved engine is graded per entry point:
  an engine older than v4.1 (the supported floor — 4.0.x lacks a design-system API the plugin needs)
  or a major newer than the plugin was built for (e.g. a future Tailwind 5), and a major-version
  drift between the engine and the build, fail loud as `designSystemUnavailable`; a newer minor or a
  minor-level build drift emits a one-time stderr warning and lints best-effort. The new
  `settings.tailwindcss.allowUntestedEngine: true` downgrades the future-major / major-drift fatals
  to a warning so you can opt into linting against an untested engine. An engine older than v4.1
  stays fatal regardless.

### Bug fixes

- **The disk cache key now folds the per-entry-point engine version.** Previously it baked a single
  module-global version, so in a monorepo two packages with identical CSS but different engines
  could poison each other's cache entry. The key format is unchanged for the common single-engine
  case, so existing on-disk caches remain valid.

### Dependencies

- Dev tooling: `oxlint` / `@oxlint/plugins` 1.77.0 → 1.78.0 (fixes the 1.77.0 language-server crash
  on JS-plugin diagnostics, [oxc#25280](https://github.com/oxc-project/oxc/pull/25280)), `oxfmt`
  0.62.0 → 0.63.0, `@types/node` 26.1 → 26.2. Runtime dependencies are unchanged.

## 1.8.0

Three issues ([#109](https://github.com/sergioazoc/oxlint-tailwindcss/issues/109),
[#110](https://github.com/sergioazoc/oxlint-tailwindcss/issues/110),
[#111](https://github.com/sergioazoc/oxlint-tailwindcss/issues/111)) reported that the two
formatting rules mishandled the **block convention** for multiline template literals — the common
shape where the classes start and end on their own lines:

```tsx
const className = `
  flex items-center justify-between
  bg-white rounded-lg shadow-sm
`
```

The cause was shared: for a template with no expressions, the raw value between the backticks
includes the leading `\n`, every line's indentation, and the trailing `\n` + indentation before the
closing backtick. The rules measured, counted, and trimmed that raw value as if it were a single
line.

### Bug fixes

- **`enforce-consistent-line-wrapping` `printWidth` now measures the longest line, not the raw
  total.** The check compared the entire raw string length — every `\n` and indent included —
  against `printWidth`, so splitting a long string across lines only ever made it longer and could
  never satisfy the rule (it even flagged its own `classesPerLine` output). It now measures the
  longest individual line, and reports that length. A one-line string is unchanged (its only line is
  its whole length). Closes [#110](https://github.com/sergioazoc/oxlint-tailwindcss/issues/110).

- **`enforce-consistent-line-wrapping` `classesPerLine` now counts classes per line.** It counted
  the flat total across all lines, so an already-correctly-wrapped block (say 3 per line, budget 4)
  was reported as a false positive. It now checks each line independently. Closes
  [#111](https://github.com/sergioazoc/oxlint-tailwindcss/issues/111).

- **`no-unnecessary-whitespace` no longer strips the indented closing backtick.** When the closing
  backtick sat on its own indented line (`\n    ` before the `` ` ``), the trailing-edge trim ate
  one space of that indentation and reported it as unnecessary whitespace. That trailing indentation
  is intentional block-convention formatting and is now preserved (a whitespace-only last line is
  never trimmed); a genuine single-line trailing space is still stripped. Closes
  [#109](https://github.com/sergioazoc/oxlint-tailwindcss/issues/109).

### Changes

- **The `classesPerLine` autofix now wraps into the block convention.** It previously produced a
  hanging indent aligned to the opening backtick's column (absurdly deep inside nested JSX, and it
  fought `printWidth`). It now emits the block shape — content on its own lines, one level of
  indentation below the statement, closing backtick on its own line — with the base indentation read
  from the source line so it nests correctly at any depth. The fix is **non-destructive**: a
  template that is already wrapped only has its over-budget lines re-wrapped; conforming lines are
  left verbatim.

- **`no-duplicate-classes` and `enforce-shorthand` preserve a block's per-line grouping.** Removing
  a duplicate or collapsing a shorthand pair changes the class count, which used to reflow a
  multi-class-per-line block down to one class per line. Those fixers now keep each surviving line's
  grouping (and transfer a line break forward when the class that opened a line is removed), so only
  the changed classes move.

The precompute is untouched, so the disk cache stays valid across the upgrade.

## 1.7.1

`no-unknown-classes` was already asking the design system about the classes it could not enumerate,
and already getting the right answer — it just wasn't allowed to act on it. The verdict was wired up
to refute a guess (`compiles === false`) and never to confirm one, so every class the heuristic
missed was reported no matter what Tailwind said. Two families were falling through that gap.

### Bug fixes

- **Custom utilities with an open value type are no longer reported.**
  `@utility step-* { --step: --value(integer) }` declares a value space with nothing to enumerate,
  so Tailwind's class list returns no entry for it — not `step-1`, not even the root `step`. The
  precompute therefore never learned that `step` is a utility prefix, the off-scale heuristic had
  nothing to match, and `step-1` was reported as a typo of `top-1`. A value type the theme bounds
  (`--value(--brand-*)`) or a literal set (`--value("a","b")`) enumerates fine, which is why only
  some custom utilities were affected — and why the report read as arbitrary. What the value type
  does refuse still reports: `step-abc`, `step-1.5` and `step-[3]` under `--value(integer)`. Closes
  [#104](https://github.com/sergioazoc/oxlint-tailwindcss/issues/104).

- **Off-scale percentages are no longer reported.** Tailwind enumerates 21 of the 101 percentages it
  compiles (0, 5, …, 100), so `from-33%`, `via-51%`, `mask-b-from-70%` and `font-stretch-57%` — 3921
  class names across 22 prefixes — were read as typos, and the quick-fix offered `from-35%`: it
  moves the gradient stop and leaves the lint green. The heuristic now derives which prefixes take a
  percentage from the classes that do enumerate with one, so `p-4%` and `ms-33%` keep reporting.
  `enforce-sort-order` in `mode: 'strict'` gains the same knowledge — those classes used to have no
  order at all and were pushed to the front of the attribute.

- **A prefix quick-fix is no longer offered for a class the prefix cannot save.** Under
  `prefix(tw)`, `bg-red-5000` was reported as needing the prefix, with a fix producing
  `tw:bg-red-5000` — equally dead. It now reports as unknown, with a spelling suggestion.

- **The rest of [#102](https://github.com/sergioazoc/oxlint-tailwindcss/issues/102): named markers
  under a project prefix.** `peer//x` and `group/a/b` — the marker names only an arbitrary modifier
  on the consumer can reach — fell through to the spelling suggestion, whose neighbour is the bare
  `peer`, and applying that quick-fix deletes the name every consumer binds to. They now report as
  needing the prefix, like `peer/menu-button` already did.

Nothing in the precompute changed, so the disk cache stays valid across the upgrade.

### Compatibility

- **Avoid oxlint 1.77.0 if you use the editor extension.** It shipped a regression that panics the
  oxlint **language server** on any diagnostic from any JS plugin — `disable_fix.rs:52`, then
  SIGABRT and a restart loop. Not specific to this plugin (the upstream repro uses
  `@stylistic/eslint-plugin`), but you reach it through us because we emit diagnostics.
  [oxc#25278](https://github.com/oxc-project/oxc/issues/25278) is open and the fix
  ([oxc#25280](https://github.com/oxc-project/oxc/pull/25280)) is unreleased. The CLI never asks for
  ignore fixes, so CI and `oxlint --fix` are unaffected; pin `oxlint@1.76.0` for editor use until a
  release carries the fix.

## 1.7.0

Two false-positive families in `no-unknown-classes`, both found by asking what the design system
actually knows rather than what its class names look like. One was reported; the other came out of
auditing the first.

### Breaking-ish

- **`no-unknown-classes` stops accepting nine class names it never should have.** The scan that
  collects the classes your own CSS declares read whole files — comments and declaration bodies
  included — so the URLs in Tailwind's preflight comments arrived as class names (`mozilla`, `org`,
  `com`, `cgi`, `chromium`, `webkit`, `css`) and so did the decimals in values (`padding: 0.5rem` →
  `5rem`, `0.25rem` → `25rem`). Those went into the validity set, which means **every project using
  this plugin has been accepting `com`, `org`, `css` and `5rem` as valid Tailwind classes**. It now
  reads selectors only, so those nine report like any other unknown class. If your code contains one
  of them it will newly fail — which is the point.

  Kept deliberately: the class a statement at-rule names is still valid.
  `@custom-variant sidebar-open (&:where(.sidebar-open *))` makes `sidebar-open` load-bearing in
  exactly the way `group`/`peer` are, so it is read from the at-rule's selector instead of falling
  out with the noise.

### Bug fixes

- **`no-unknown-classes` no longer reports named group/peer markers.** `group/menu-item` and
  `peer/menu-button` bind a variant to ONE specific ancestor or sibling, and the consumer's compiled
  selector hard-codes the marker as a class selector — `group-hover/menu-item:underline` emits
  `:is(:where(.group\/menu-item):hover *)`. A class selector matches whole tokens, so bare `group`
  does not satisfy it: the named marker is required markup, not decoration. Tailwind emits no CSS
  for the marker itself, so the exact validation added in 1.5.0 asked "does this compile?" and got
  the honest answer "nothing" — and every named marker in a shadcn/ui sidebar became a diagnostic.

  Worse than noise, for short names: `peer/a` got a quick-fix that rewrote it to `peer`, silently
  dropping the name and leaving every `peer-*/a:` consumer matching nothing.

  Markers are now recognized as what they are, derived rather than listed — a precomputed class that
  emits ZERO declarations, which across every fixture resolves to exactly `group` and `peer` (2 of
  ~23.6k classes). It self-prunes if Tailwind drops the variants, self-extends if a new CSS-less
  marker appears, and excludes `@container/main` for free, because that one has declarations. Any
  non-empty name is accepted, including the shapes only an arbitrary modifier on the consumer can
  reach (`group/*`, `group/a/b`, `peer//x`); Tailwind never checks that a marker name exists either.
  `peer/` keeps reporting — the empty name is the one spelling that really compiles to nothing.

  Under a project prefix the marker Tailwind requires IS the prefixed form
  (`:is(:where(.tw\:group\/menu-item):hover *)`), so an unprefixed `peer/menu-button` still reports
  `missingPrefix` with its quick-fix. Closes
  [#102](https://github.com/sergioazoc/oxlint-tailwindcss/issues/102).

- **The cache artifact no longer stores one entry per reference for `[class~="…"]` classes.**
  Typography references `not-prose` from ~230 selectors and each one was pushed separately.

### Dependencies

- `oxlint` 1.74.0 → 1.76.0, `oxfmt` 0.59.0 → 0.61.0, and `@oxlint/plugins` moved to 1.76.0 so the
  plugin API and the linter no longer sit on different versions — the catalog had bumped `oxlint`
  while leaving `@oxlint/plugins` behind, which left the root workspace on 1.76 and the package
  itself (including the test runner) on 1.74.

## 1.6.0

### Features

- **New rule `prefer-scale-token`** — reports a hardcoded value that is numerically equal to
  something your design system already names, and suggests the name: `p-[10px]` → `p-2.5`,
  `gap-[4px]` → `gap-1`, `w-[140px]` → `w-35`, `rounded-[0.5rem]` → `rounded-lg`. Off unless you
  enable it. Closes [#91](https://github.com/sergioazoc/oxlint-tailwindcss/issues/91).

  It fills a gap the other three arbitrary→named rules cannot: each keys on something this case does
  not satisfy — byte-identical CSS (`no-unnecessary-arbitrary-value`), what `canonicalizeCandidates`
  proposes (`enforce-canonical` since #78), the NAME of a variable the user wrote
  (`prefer-theme-tokens`). `p-2.5` compiles to `calc(var(--spacing) * 2.5)` and `p-[10px]` to
  `10px`: same length, different text.

  **Report-only, deliberately.** There is no autofix and there will not be one: the token reaches
  its value through a CSS variable, so a `:root` override or a different root font size makes the
  two diverge. Autofixing that is the bug #78 fixed. The rule suggests, and the message says why.

  Both families are derived from the design system, so there is no table to drift: the spacing scale
  comes from `--spacing` plus a probe of what `<prefix>-1` compiles to, and the named tokens come
  from the emitted CSS plus the theme. Two consequences fall out of the derivation rather than being
  special-cased: `text-[14px]` → `text-sm` is NOT reported (`text-sm` also sets `line-height`, so it
  is not the same declaration), and colour tokens are not candidates at all (a colour can never
  match a literal numerically). 253 comparable tokens, +8.5 KB on the cache artifact.

  **The granularity is derived, not chosen.** Tailwind compiles any number — `w-8.425` is valid — so
  every length is N spacing units for some N, and reporting all of them would just be
  `no-arbitrary-value`. Every step Tailwind's own scale enumerates is a multiple of `0.5`, and the
  precompute computes that from the steps themselves. `step` only ever makes it finer.

  For the record, correcting the issue's premise: `w-[140px]` → `w-35` was never reported, before or
  after #78. Tailwind does not propose it, because 35 is not one of the steps it enumerates. What
  #78 silenced were the values that ARE enumerated (`p-[10px]` → `p-2.5` and friends). Both are
  covered now.

### Bug fixes

- **The declaration service no longer degrades in silence.** It swallowed its own failures and
  reported "no information", which was defensible while `no-conflicting-classes` was the only caller
  — no declarations, no comparison, no diagnostic. Since 1.5.0 `no-unknown-classes` asks it about
  VALIDITY, and there silence sends the rule back to the tolerant heuristic: a dead worker quietly
  reinstated exactly the false negatives the service exists to remove, on a run that stayed green.
  It throws now, like the sort and canonicalize services, and each caller takes the posture that
  already existed — `no-conflicting-classes` and `no-unknown-classes` surface
  `designSystemUnavailable`; `no-dark-without-light` (DS-OPTIONAL, which may never emit it) degrades
  to prefix-only grouping and logs it under `debug`. **A transient worker failure now fails those
  two rules instead of quietly weakening them.**
- **`prefer-theme-tokens` no longer proposes a token when the variable is defined in an `@import`.**
  `definesVar` is what stops a rewrite that would change the design, and it scanned only the entry
  CSS — so splitting the theme across files (the normal shadcn/ui layout) made
  `:root { --primary: … }` read as undefined and the rule went back to proposing `bg-primary` for
  `bg-(--primary)`. The precompute now scans the entry and its resolved imports.
- **A cache artifact shared by two `DesignSystemCache` instances could produce a false conflict.**
  Lint-time interning appended values to the artifact's own array while each cache kept its own
  text→id map, so one value could end up with two ids — and `no-conflicting-classes` compares ids,
  so two identical values would read as a conflict. Ids are local to the cache now. Unreachable
  through the loader, which parses the JSON per entry point; fixed because it was one shared object
  away.

### Docs

- The rule index claimed `no-unnecessary-arbitrary-value` handles `w-[200px]` → `w-50`. It does not,
  and cannot: those emit different CSS text. That example was the same misconception behind #91, and
  it now points at `prefer-scale-token`, which does handle it.

## 1.5.0

The companion to 1.4.0: that release made `no-conflicting-classes` decide from the CSS Tailwind
emits, and the audit behind it left nine other rules reasoning about class NAMES. This closes them —
one destructive autofix, one case of double reporting, six false negatives and one family of false
positives.

Eight of the nine rules are **DS-OPTIONAL**: with `settings.tailwindcss.entryPoint` (or a rule-level
`entryPoint`) they get more accurate, without one they behave exactly as they did. None of them can
emit `designSystemUnavailable`.

### Breaking-ish

- **`enforce-shorthand`** reports ONE diagnostic per collapsible group instead of one per matching
  family. `mt-2 mr-2 mb-2 ml-2` used to produce three errors — `m-2` plus the `my-2` and `mx-2`
  halves — and now produces one. The autofix output is unchanged; only the count is. If you track
  diagnostic counts in CI, they will drop.
- **`enforce-shorthand`** also went from 10 collapsible families to 47 (borders, inset, radius
  edges, gap, overflow, overscroll, `border-spacing`, `scroll-m*`/`scroll-p*`, the logical inline
  pairs, translate), so patterns that were silent now report. Each of the 37 new ones was verified
  against the real design system before being added; see the rule docs for the full table.
- **`no-unknown-classes`** is exact where it used to guess, which means it can fail a CI run that
  passes today — that is the point, since everything it now catches produces no CSS at all. Two
  groups: typos in the VARIANT (`hoverr:flex`, `darkk:size-4`, `peer-cheked:flex`, `@mdd:flex`), and
  values that merely LOOK like Tailwind's off-scale numbers (`bg-red-5000`, `bg-red-500/foo`,
  `w-[]`).
- **`no-arbitrary-value`** now reports the `(--x)` spelling too (`bg-(--brand)`), so projects using
  the v4 shorthand will see new diagnostics.
- **`no-hardcoded-colors`** scans the whole arbitrary value instead of matching it from the first
  character, and no longer filters by utility prefix. New reports: `shadow-[0_1px_2px_#000]`-style
  shorthands, `inset-ring-*`/`inset-shadow-*`, and arbitrary properties (`[color:#f00]`,
  `[--brand:#f00]`).
- **`no-deprecated-classes`** owns the v3 renames now, and **`enforce-canonical`** skips them. If
  you run `enforce-canonical` with `no-deprecated-classes` disabled, `bg-gradient-to-r`,
  `flex-grow`, `break-words` and the rest stop being reported. Keep both rules on.

### Bug fixes

- **`enforce-shorthand`**: a destructive autofix. Tailwind v4 resolves `w-*` from `--width-*`, `h-*`
  from `--height-*` and `size-*` from `--size-*` — three namespaces, one token name. With
  `@theme { --width-brand: 10rem; --height-brand: 20rem }`, `w-brand h-brand` was rewritten to
  `size-brand`, which does not exist: the element lost its width AND its height. With an entry point
  configured every merge is now checked against the declarations Tailwind emits — the parts must
  resolve to the same value and the replacement must reproduce it. The hardcoded
  `INVALID_SIZE_VALUES` blocklist is gone with it: `w-screen h-screen` is rejected because 100vw is
  not 100vh (derived, not listed), and `w-dvw h-dvw` — excluded by that list for no reason — merges.
  Without an entry point the sizing family only merges values that cannot come from a per-axis
  namespace.
- **`no-deprecated-classes`** + **`enforce-canonical`**: one class, two diagnostics, same fix.
  Tailwind's own `canonicalizeCandidates` rewrites every v3 spelling, and the precompute fed them
  into the canonical map, so `bg-gradient-to-r` was reported by both rules. The rename list is now
  derived from the design system and decides ownership. It also covers renames the hardcoded table
  never had (`break-words` → `wrap-break-word`, `order-none` → `order-0`, the reordered
  `bg-left-top` / `object-left-top` position spellings) and prunes itself when a Tailwind release
  stops compiling one, instead of suggesting a replacement for a class that no longer exists.
  `start-2` → `inset-s-2` stays with `enforce-canonical`: it is current Tailwind, just not the
  canonical spelling.
- **`no-unknown-classes`**: the validity check stripped the variants before looking at anything, so
  a typo'd variant was never seen. The chain is now compiled (once per distinct chain in the
  project) — the only exact way, since `variantOrder` holds the 71 static variants and has no
  `group`, no `data`, no `@md`, so a name list would report most real-world variants as unknown.
  Suggestions are confirmed against the design system before being offered, so `group-hoverr` is
  corrected to `group-hover` (root kept, tail fixed) and a project's own `@custom-variant thumb` is
  spell-checked like a built-in one.
- **`no-dark-without-light`**: false positives on the idiomatic "light does X, dark undoes X" pairs.
  `underline dark:no-underline`, `italic dark:not-italic`, `visible dark:invisible`,
  `uppercase dark:normal-case`, `truncate dark:text-clip` and `sr-only dark:not-sr-only` were all
  reported as missing a base, because the two spellings share no prefix — though each pair writes
  the same CSS property. With an entry point the base is also matched by declared property. The
  check is additive, so configuring one can only make this rule report LESS.
- **`enforce-logical`** / **`enforce-physical`**: three pairs Tailwind ships were missing from the
  table — `float-left`↔`float-start` (`float: inline-start`), `clear-left`↔`clear-start` and
  `text-left`↔`text-start`. A codebase could be fully converted and still float things left. Both
  rules also verify the class they suggest exists when a design system is available: a project with
  `@utility ml-huge` was autofixed to `ms-huge`, which emits nothing, so the fix applied and the
  margin disappeared. `enforce-physical` additionally converts `inset-s-*`/`inset-e-*`, the spelling
  `enforce-canonical` produces from `start-*`/`end-*`.
- **`no-hardcoded-colors`**: `shadow-[0_1px_2px_#000]` carried a hardcoded black the rule promised
  to catch and did not, and the utility-prefix list had `ring` but not `inset-ring`, `shadow` but
  not `inset-shadow`, and no way to spell an arbitrary property. Both the anchoring and the list are
  gone. Quoted strings (`content-['#fff']`) and `url()` contents (`fill-[url(#gradient)]`) are
  excluded, so the most common non-colour `#` in a Tailwind class still passes.
- **`no-arbitrary-value`**: `bg-(--x)` is sugar for `bg-[var(--x)]` and only the second was
  reported, which turned `enforce-consistent-variable-syntax` into a laundry service — its default
  `shorthand` autofix rewrote the reported form into the unreported one and the violation vanished
  with the code unchanged in substance.

### Not changed, and why

- **`no-duplicate-classes`** was audited and left alone. Semantic duplicates (`p-4 p-[16px]`,
  `flex flex!`) are `no-conflicting-classes`' `redundant` finding since 1.4.0, and that rule
  deliberately skips the exact-duplicate pair so the two never double-report.
- **`enforce-negative-arbitrary-values`** and **`enforce-consistent-variable-syntax`** do NOT get
  the replacement guard the other rewriting rules got. Tailwind takes an arbitrary value verbatim,
  so `x-[-5px]` compiles whenever `-x-[5px]` does and the guard could not answer anything. Both stay
  purely syntactic, as their docs say. The equivalences they assume were re-verified against
  Tailwind 4.3.3: `X-[var(--y)]` ≡ `X-(--y)` across 30 utilities, and `calc(5px * -1)` ≡ `-5px`.

### Internal

- New shared helpers: `softGetDS` (the quiet sibling of `safeGetDS`, for the DS-OPTIONAL rules),
  `makeReplacementGuard`, and `containsColorLiteral` — a quote- and `url()`-aware colour scanner
  with its own unit test.
- The declaration service reports which classes produce no CSS and owns the interning, collapsing
  the two per-cache memos the rules kept into one answer per class.
- `tests/integration/shorthand-families.test.ts` proves every shorthand family against the real
  design system: the properties the replacement writes must be exactly the union of the parts',
  expanded through the CSS shorthands. It caught `rounded-s` being `ss`+`es` rather than the
  `ss`+`se` the names suggest, and it is what keeps `scale-x`+`scale-y` out of the table
  (`scale-110` also writes `--tw-scale-z`, which `scale-3d` reads).

## 1.4.0

### Breaking-ish

- **`no-conflicting-classes`** now reports two kinds of finding instead of one, and one of them is
  new: `redundant`, for two classes that declare the same property with the SAME value. Those used
  to be reported as conflicts (with the misleading "which wins depends on the stylesheet order"
  advice) or, in a few cases, not reported at all. Pairs like `shadow shadow-sm`, `ring ring-1`,
  `grayscale grayscale-100`, `h-4 size-4`, `container w-full` and `block line-clamp-none` will now
  surface under this new messageId, which can fail a CI run that passes today. Set
  `reportRedundant: false` to opt out. Nothing else reports these — the design system canonicalizes
  them to themselves — so they are not silenced by default.

### Bug fixes

- **`no-conflicting-classes`**: decides conflicts from the CSS the design system actually emits
  instead of from the NAMES of the properties each class declares. Name-only comparison cannot tell
  a conflict from a composition, so the rule reported combinations Tailwind's own documentation
  presents as correct usage: `mask-b-from-50% mask-b-from-black`,
  `drop-shadow-xl drop-shadow-indigo-500`, `scale-3d scale-x-110`, `translate-3d translate-x-4`,
  `transform-gpu rotate-x-45`, `text-gray-900 placeholder-gray-400`, `ms-2 space-x-4`,
  `rounded-t-lg rounded-l-lg` — and, with `tailwind-scrollbar` installed,
  `scrollbar-thin scrollbar-thumb-* scrollbar-track-*`. A shared property is now a conflict only
  when the declaration that loses the cascade carries something the winner does not reproduce: equal
  values never clash, a `var()` forwarder does not clash with the class supplying the variable
  (matched by the real variable name, so a plugin's `--scrollbar-*` works exactly like Tailwind's
  `--tw-*`), a custom property reset to `initial` carries no information, and declarations on a
  pseudo-element or on descendants are not declarations on the element. Fixes
  [#93](https://github.com/sergioazoc/oxlint-tailwindcss/issues/93).
- **`no-conflicting-classes`**: the diagnostic names which class wins, asked of the design system
  rather than guessed from the class attribute. That also settles an inconsistency: `size-4 h-6` was
  accepted while `h-6 size-4` was reported, though both compile to identical CSS.
- **`no-conflicting-classes`**: no longer silent on classes whose value the user wrote. `p-4 p-6`
  reported while `p-4 p-[5px]`, `w-[10px] w-[20px]`, `border-1 border-2`, `gap-13 gap-15` and
  `bg-red-500/50 bg-blue-500` were accepted, because those classes had no precomputed data at all.
  They are now resolved from the design system at lint time. Their stylesheet position is not
  knowable, so those diagnostics report the clash without naming a winner.
- **`no-conflicting-classes`**: three false negatives closed —
  `mask-linear-from-20% mask-b-from-50%` (both write `--tw-mask-linear` with different values, and
  the old mask table hid it), `sr-only not-sr-only` (seven clobbered declarations, hidden because
  one property set is a subset of the other), and `rounded rounded-lg` / `blur blur-sm` (bare
  utilities had no precomputed properties).
- **`prefer-theme-tokens`**: no longer proposes — and autofixes — a rewrite that changes the design.
  `bg-(--primary)` → `bg-primary` was suggested whenever a class by that name existed, which is
  right for shadcn/ui's `@theme inline { --color-primary: var(--primary) }` and wrong for a project
  with a literal `--color-primary` plus an unrelated `--primary`. The rewrite now requires the token
  to resolve back to the variable written, or that variable to be undefined (in which case the
  current declaration is dead CSS).

### Features

- **`no-contradicting-variants`** and **`consistent-variant-order`**: both now ask the design system
  what a variant's selector actually does, instead of matching its name against a hardcoded list.
  With an entry point configured, a project's own variants are classified correctly:
  `@custom-variant thumb (&::-webkit-slider-thumb)` targets a generated box, so
  `size-4 thumb:size-4` is no longer reported as redundant and `thumb:` is moved innermost like
  Tailwind's own `before:`; `@custom-variant child (& > *)` introduces a combinator, so it becomes a
  reordering barrier. Both rules stay DS-OPTIONAL — without an entry point they behave exactly as
  before, and neither can emit `designSystemUnavailable`.

  Worth recording what this did NOT change: `group-*` and `peer-*` are not reordering barriers.
  Tailwind 4.3.3 compiles them to `&:is(:where(.group):hover *)`, an `:is()` on the element itself,
  so `peer-checked:group-hover:x` and `group-hover:peer-checked:x` differ only in the order of two
  `:is()` compounds and match the same elements.

- **`no-conflicting-classes`**: new `allow` option. A bare pattern silences every pair involving a
  matching class, a two-element pattern silences one combination. It is the supported way to handle
  a composition this plugin cannot derive, without waiting for a release.

- **`no-conflicting-classes`**: two spellings of the same number no longer read as a conflict.
  `slide-in-from-left` declares `--tw-enter-translate-x: -100%` and `slide-in-from-left-full`
  declares `calc(1 * -100%)`; the pair is now `redundant`. Only a single numeric term is unwrapped,
  so `calc(1 * 2px + 3px)` is untouched.

### Internal

- The precompute stores CSS declarations (property + value + variables read + which box they apply
  to) instead of property names. Everything is interned, so the disk-cache artifact SHRANK from 3.27
  MB to 2.66 MB while carrying strictly more, declarations decode lazily per class instead of
  building a 23 000-entry map on every load, and the extraction phase got faster (94 ms → 75 ms).
  `cssProps` is gone from `PrecomputedData`; `cache.getCssProperties` is derived from the element's
  own declarations.
- ~300 valid classes had their CSS discarded by the precompute (bare utilities like `rounded`,
  negatives like `-col-1`, legacy v3 spellings). Only `group` and `peer`, which emit no CSS, now
  lack declarations.
- New integration test locking the premise the whole rule rests on: `cache.getOrder` must agree with
  the physical order of the compiled stylesheet. If a Tailwind release ever moved one utility past
  another, every diagnostic would name the wrong winner with nothing failing, so the test compiles
  the stylesheet for real and compares byte offsets for the pairs the messages depend on — including
  the counter-intuitive ones (`shadow-sm` beats `shadow-lg`, `text-red-500` beats `text-blue-500`,
  `flex-row` beats `flex-col`).
- A syntax error in the precompute script used to be unreportable: its own error channel lives
  inside the script, and the worker's `error` event cannot be read while the main thread parks in
  `Atomics.wait`. The failure surfaced as a timeout telling the user to raise
  `settings.tailwindcss.timeout`. The script is now parsed before being handed to a worker, so the
  real `SyntaxError` is reported instead.
- `pnpm bench` had been reporting "No test files found" instead of measuring anything: a CLI path
  filter does not override vitest's `exclude`, and `--exclude` appends to it. Benchmarks now have
  their own config. That is also how the benchmark's hand-copied duplicate of the declaration
  extractor drifted unnoticed; it now interpolates the same source the worker uses.

### Bug fixes (previously unreleased)

- **`enforce-canonical`**: no longer rewrites a literal arbitrary value to a variable-backed named
  token, which silently corrupted the design on projects that override a theme variable in `:root`
  (the standard shadcn/ui `--radius` pattern, and likewise `--spacing`). `canonicalizeCandidates`
  matches an arbitrary literal (`rounded-[4px]` = `4px`) against the compile-time theme default, so
  it happily maps it to `rounded-lg` — but `rounded-lg` compiles to `var(--radius-lg)`, which the
  `:root` override makes resolve to a different value (e.g. 14px). The rule now only reports a
  canonicalization when the two forms emit byte-identical CSS. Value-preserving conversions still
  apply: legacy renames (`break-words` → `wrap-break-word`), variable-syntax normalization
  (`bg-[var(--x)]` → `bg-(--x)`, `rounded-[var(--radius-sm)]` → `rounded-sm`), and literal-valued
  utilities (`z-[10]` → `z-10`, `flex-grow-[2]` → `grow-2`). Literal→token conversions such as
  `p-[2px]` → `p-0.5` are no longer enforced (they are only coincidentally equal under the default
  theme). Fixes [#78](https://github.com/sergioazoc/oxlint-tailwindcss/issues/78).
- **`no-unknown-classes`**: no longer flags Tailwind v4's typed CSS-variable shorthand
  (`border-(length:--stroke)`, `bg-(color:--c)`, `text-(length:--fs)`) as an unknown class. The
  class-boundary scanners tracked `[]` bracket depth but not `()` paren depth, so the `:` type hint
  inside the parentheses was mistaken for a variant separator, mangling the utility. This also
  resolved a contradiction with `enforce-canonical`, which rewrites the `[type:var(--x)]` long form
  into exactly the shorthand `no-unknown-classes` was rejecting. Fixes
  [#76](https://github.com/sergioazoc/oxlint-tailwindcss/issues/76).
- **`no-conflicting-classes`**: no longer reports Tailwind's writer/reader composition through
  `--tw-*` custom properties as a conflict. `outline-1 outline-dashed` was flagged as both affecting
  `outline-style`, but `outline-<n>` only READS the variable
  (`outline-style: var(--tw-outline-style)`) that `outline-dashed` WRITES — the standard Tailwind
  composition pattern. A shared property is now excluded from the conflict overlap when exactly one
  of the two classes defines the matching `--tw-<property>`; two writers
  (`outline-dashed outline-solid`) and two direct declarations (`outline-1 outline-2`) still report.
  The same mechanism now also covers `outline-none`/`outline-hidden` and subsumes the hardcoded
  `border` width/style pair. Fixes the false-positive half of
  [#79](https://github.com/sergioazoc/oxlint-tailwindcss/issues/79).

### Performance

- **Monorepos with multiple entry points**: the sort/canonicalize worker services now keep one warm
  worker **per** CSS entry point (LRU-bounded) instead of a single worker that was torn down and
  reloaded whenever oxlint fed the plugin two consecutive files from different packages. Each
  respawn re-paid the full design-system warmup (~200 ms load plus a cold first canonicalize), so a
  two-package run could spend far longer than linting the packages separately. Sticky worker errors
  are now tracked per entry point as well. Fixes
  [#77](https://github.com/sergioazoc/oxlint-tailwindcss/issues/77).
- **Canonicalize cache is now persisted to disk.** Every `oxlint` invocation is a fresh process, so
  the per-class canonicalize cache started empty each run and every unique dynamic class (`p-[2px]`,
  `bg-(--c)`, …) paid a synchronous worker round-trip again — on arbitrary-value-heavy codebases
  `enforce-canonical` dominated the whole lint run. The cache is now written next to the
  design-system precompute artifact and keyed by the canonicalization logic (worker script +
  rounding), so it invalidates together with the design system or a logic change, and is re-used
  across runs. Writes are merged under a per-file lock, so the parallel worker threads oxlint runs
  converge on a fully warm cache in a single run rather than over several. Measured on a production
  app (~1,470 files): ~7.0s → ~1.0s per run after the first. Diagnostics are unchanged.

### Dependencies

- Updated all dependencies to their latest stable releases. Runtime: `tailwindcss` and
  `@tailwindcss/node` `4.3.3`. Build/dev tooling: the bundled `@oxlint/plugins` `1.74.0` (re-bundled
  into the published package), `oxlint`/`oxfmt` `1.74.0`/`0.59.0`, and `tsdown` `0.22.12`.
- Type-checking now runs on the stable `typescript` (`tsc`, `7.0.2`) directly. The
  `@typescript/native-preview` (`tsgo`) dev dependency — a preview of the native compiler before it
  shipped as TypeScript 7 — has been dropped. No effect on the published package.

## 1.3.5 (2026-07-10)

### Bug fixes

- **`no-deprecated-classes`**: no longer requires `settings.tailwindcss.entryPoint`. The rule only
  consults a hardcoded map of v3→v4 renames (`flex-grow` → `grow`, `bg-gradient-to-*` →
  `bg-linear-to-*`, etc.) and never actually reads the design system, so gating it on a successful
  design-system load produced a "design system unavailable" fatal diagnostic in projects that hadn't
  configured `entryPoint` — even though the check itself needed nothing from the design system. The
  rule now runs unconditionally. Existing configs that pass `entryPoint` as a rule option keep
  working (the option is ignored).

### Dependencies

- Updated dev/build tooling to their latest stable: `oxlint` & bundled `@oxlint/plugins` 1.73.0,
  `oxfmt` 0.58.0, `vitest` 4.1.10, `@types/node` 26.1.1, `tsdown` 0.22.4,
  `@typescript/native-preview` 20260707.2, and `vitepress` 2.0.0-alpha.18 (docs). Since
  `@oxlint/plugins` is bundled into the published package, its bump ships in the build. Runtime
  dependencies (`tailwindcss`, `@tailwindcss/node`) are unchanged at 4.3.2.

## 1.3.4 (2026-06-30)

Dependency maintenance release — no rule behavior changes.

### Dependencies

- Bumped `tailwindcss` and `@tailwindcss/node` to `^4.3.2`.
- Bumped the bundled `@oxlint/plugins` to `1.72.0` (re-bundled into the published package).
- Dev tooling: `oxlint`/`oxfmt` and `@typescript/native-preview` updated to their latest releases.

Removes the need to install `@oxlint/plugins` separately
([#50](https://github.com/sergioazoc/oxlint-tailwindcss/issues/50)). The README's install step was
just `pnpm add -D oxlint-tailwindcss`, but the package declared `@oxlint/plugins` as a required peer
dependency — so under package managers that don't auto-install peers, the plugin failed to load with
an opaque module-not-found error. Thanks to [@ctjhoa](https://github.com/ctjhoa) for the report.

### Bug fixes

- **`@oxlint/plugins` is now bundled into the published package instead of being a peer
  dependency.** We only consume `definePlugin`/`defineRule` (identity no-ops) and the `ESTree` types
  from it — nothing with runtime state or coupling to the host oxlint version — so bundling them is
  safe and carries no version-skew risk. `pnpm add -D oxlint-tailwindcss` now works out of the box
  with no extra peer or runtime dependency to install. The two real runtime dependencies
  (`@tailwindcss/node`, `tailwindcss`) stay external.

## 1.3.2 (2026-06-14)

Fixes a relative `entryPoint` resolving against the current working directory instead of the config
file's location ([#39](https://github.com/sergioazoc/oxlint-tailwindcss/issues/39)). In a Pattern-B
monorepo (one `.oxlintrc.json` per package), this made the plugin work from the CLI but fail in the
editor — the same config resolved to different CSS depending on where oxlint was launched. Thanks to
[@zorrodg](https://github.com/zorrodg) for the report.

### Bug fixes

- **A relative string `entryPoint` is now anchored to its config file's directory, not the CWD.**
  oxlint doesn't expose the config path to plugins, so the plugin walks up from the linted file to
  the nearest enclosing `.oxlintrc.json` (the config oxlint itself merges) and resolves the entry
  there, falling back to the CWD if the file isn't found. The CLI (`cd packages/ui && oxlint`, CWD =
  package) and editor extensions (CWD = workspace root) now load the same package-local CSS instead
  of failing with `Could not stat CSS entry point`. Absolute `entryPoint`s and the
  `EntryPointMapping[]` (glob) shape are unchanged — globs still match relative to the working
  directory.

## 1.3.1 (2026-06-13)

Fixes `no-unknown-classes` false positives on valid Tailwind v4 utilities that `getClassList()`
doesn't enumerate ([#37](https://github.com/sergioazoc/oxlint-tailwindcss/issues/37)). The reported
case was `@container-size`; a registry-vs-`getClassList()` audit then found and closed the rest of
that family. Patch bumps to `tailwindcss` / `@tailwindcss/node` 4.3.1. Thanks to
[@zorrodg](https://github.com/zorrodg) for the report.

### Bug fixes

- **`no-unknown-classes` no longer flags valid v4 classes missing from `getClassList()`.** Validity
  is built by filtering `getClassList()` through `candidatesToCss()`, so any class Tailwind compiles
  but doesn't enumerate was reported as a typo (`@container-size` → "Did you mean `contain-size`?").
  The precompute now reconciles three kinds of gap, each validated through `candidatesToCss()` (the
  source of truth — so every addition self-prunes on a Tailwind version that doesn't emit it):
  - **Special-cased compiler utilities** absent from `getClassList()` _and_ the utility registry:
    `@container-size` (`container-type: size`), `filter-none` / `backdrop-filter-none`, and
    `max-w-screen`. Added as a curated seed, with their CSS properties captured so they participate
    in `no-conflicting-classes` like their enumerated siblings.
  - **Negative utilities** whose negative form `getClassList()` omits: `-col-N`, `-row-N`,
    `-hue-rotate-N`, `-backdrop-hue-rotate-N`. Auto-discovered by probing `-<prefix>-1` for every
    known prefix; `candidatesToCss()` rejects utilities that don't support negation (`-p-1`), so
    only genuinely negative-capable prefixes are added.
  - **v3 background/object-position spellings** reordered axis-first in v4 (`bg-left-top`,
    `object-right-bottom`, and the six others) — fed through the existing legacy-canonicalize pass.

### Behavior changes

- **`enforce-canonical` now rewrites the v3 position spellings** to their v4 form (`bg-left-top` →
  `bg-top-left`, `object-right-bottom` → `object-bottom-right`, and the six others). Autofix.
- **`no-conflicting-classes` now flags two `container-type` markers together**
  (`@container @container-size`), consistent with the already-detected
  `@container @container-normal` — `@container-size` now carries its `container-type` property like
  its siblings.

### Dependencies

- `tailwindcss` 4.3.1, `@tailwindcss/node` 4.3.1, `@types/node` 25.9.3 (all patch). The 0.8.0
  cache-invalidation note claimed `@container-size` started working after a tailwindcss upgrade — it
  never did (the `getClassList()` gap above); now it does, on any 4.x. Test suite at 1134 passing.

## 1.3.0 (2026-06-09)

A correctness, robustness, and security pass from a full project audit. Two autofixes that could
corrupt source code are fixed, the design-system cache layer is hardened against corruption and
unsafe shared-tmpdir use, and several rules get more accurate. No runtime dependency changed
(`tailwindcss` / `@tailwindcss/node` stay `^4.3.0`); the plugin API and `settings` are unchanged.

### Bug fixes

- **`enforce-negative-arbitrary-values` no longer corrupts `calc()`/`var()` values.** Tailwind v4
  negates wrapped values by emitting `calc(<value> * -1)`, so `-top-[calc(100%-4px)]` is valid; the
  old fix rewrote it to `top-[-calc(100%-4px)]` — invalid CSS that silently dropped the style. The
  fix now applies only to plain numeric dimensions.
- **`consistent-variant-order` no longer reorders variants that change the selector target.**
  `hover:[&>svg]` (`&:hover > svg`) and `[&>svg]:hover` (`& > svg:hover`) target different elements,
  so they (and `*` / `**`) are now treated as reordering barriers. Pseudo-elements still move
  innermost as before.
- **`enforce-canonical`** rounds rem/em/px floats on the worker path too, so the autofix can no
  longer write values like `2.4000000000000004rem` into source.
- **`no-unknown-classes`** suggestions now preserve the `!` modifier (`flexx!` → `flex!`) and work
  behind variants (`hover:flexx` → `hover:flex`), which previously produced no suggestion.
- **`no-dark-without-light`** no longer false-positives on the idiomatic `block dark:hidden` (and
  other display/position pairs that set the same property under different names).
- **`consistent-variant-order`** resolves the prefix and variant order per entry point, fixing
  monorepos where packages declare different `prefix(...)` or variant orders.
- **`no-conflicting-classes`** no longer claims the later class in the attribute "wins" (CSS
  precedence is decided by the generated stylesheet order, not attribute order) and no longer flags
  an exact duplicate as conflicting with itself.
- Invalid user regexes in `settings.tailwindcss.variablePatterns` and `no-restricted-classes`
  `patterns` are now skipped instead of crashing the lint with a raw `SyntaxError`.

### Behavior changes

- **`enforce-logical` / `enforce-physical` now convert negative utilities** (`-ml-2` → `-ms-2`,
  `-left-4` → `-start-4`), which they previously skipped. Projects that use negative
  physical/logical utilities may see new reports.
- **`no-hardcoded-colors` dropped its no-op `entryPoint` option.** The rule is fully static and
  never read it; configs that set it should remove it.

### Robustness & security

- **Disk cache hardening.** The precompute cache directory is now namespaced per user and created
  with mode `0o700`, and every cache read is schema-validated. A corrupt, truncated, or poisoned
  cache file is detected, removed, and recomputed instead of wedging the loader or crashing — closes
  a shared-`/tmp` cache-poisoning vector that fed autofixes.
- **Cache invalidates on `@import` changes.** The cache key now folds in locally-imported CSS, so
  editing a file pulled in via `@import "./theme.css"` no longer serves a stale design system.
- **Sticky load errors are now genuinely sticky** per entry point, so a failed design-system load is
  retried once per process instead of re-paying the init cost on every call.
- **Worker robustness.** A synchronous failure in the precompute worker (e.g. a broken
  `@tailwindcss/node`) now reports its real cause instead of a misleading timeout; the sort and
  canonicalize workers propagate load-failure causes and guard against oversized responses; stale
  precompute locks are reclaimed by exclusive rename to avoid a coordination race.

### Internal

- Updated dev tooling: oxlint/`@oxlint/plugins` 1.69.0, oxfmt 0.54.0 (no formatting changes), plus
  patch bumps to `@types/node` and `@tailwindcss/typography`.
- Shared `changesTarget` / selector-barrier helpers centralized in `class-parser`; the sort and
  canonicalize worker scripts now share a single `makeWorkerScript` builder.

## 1.2.0 (2026-06-05)

Adds support for the Tailwind v4 project prefix
([#29](https://github.com/sergioazoc/oxlint-tailwindcss/issues/29)). Previously, an entry point that
declared a prefix (`@import "tailwindcss" prefix(tw)`) made the design system precompute empty, so
`no-unknown-classes` flagged **every** class — including correctly prefixed ones (`tw:flex`) — as
invalid. Thanks to [@beckerei](https://github.com/beckerei) for the report.

### Features

- **Tailwind v4 `prefix(...)` support.** The precompute now reads `ds.theme.prefix` and validates
  the prefixed candidate against the design system (the prefix goes first: `tw:hover:underline`).
  The prefix is detected automatically from your `entryPoint` — nothing extra to configure. All
  cached structures stay prefix-free; the cache strips/re-applies the prefix at its method boundary.
- **`no-unknown-classes` is prefix-aware (strict).** Under a prefix, `tw:flex` is valid; a Tailwind
  utility written without the prefix (`flex`) is reported with a new `missingPrefix` message and a
  quick-fix that adds it (`flex` → `tw:flex`). Component classes from `@layer components` (`btn`)
  carry no prefix and stay valid.

### Bug fixes

- **`consistent-variant-order`** no longer reorders the project prefix out of first position
  (`tw:sm:hover:flex` → `tw:hover:sm:flex`, never `hover:tw:sm:flex`, which produces no CSS).
- **`enforce-sort-order` (strict mode)** now sorts prefixed groups stably instead of collapsing
  every prefixed group to the same priority.

## 1.1.0 (2026-05-29)

Extends `enforce-shorthand` with variant-aware merges and the axis-pair → full shorthand step
([#27](https://github.com/sergioazoc/oxlint-tailwindcss/issues/27),
[#28](https://github.com/sergioazoc/oxlint-tailwindcss/pull/28)). Thanks to
[@chitwitgit](https://github.com/chitwitgit) for the contribution.

### Features

- **`enforce-shorthand` is now variant-aware.** Parts that share the same variant prefix are merged
  (`sm:h-4 sm:w-4` → `sm:size-4`, `hover:mx-4 hover:my-4` → `hover:m-4`), while parts under
  different variants are left untouched (`hover:px-4 focus:py-4` does not merge). Grouping goes
  through the bracket-aware `splitUtilityAndVariant`, so stacked variants
  (`dark:sm:px-4 dark:sm:py-4`) and arbitrary variants (`[&:hover]:px-4 [&:hover]:py-4`) are handled
  too. The `!` important modifier (prefix and suffix) keeps round-tripping correctly per variant;
  mixed-importance pairs deliberately do not merge.
- **Axis pair → full shorthand.** `px-* py-*` → `p-*` and `mx-* my-*` → `m-*` are now suggested,
  matching
  [eslint-plugin-tailwindcss](https://github.com/francoismassart/eslint-plugin-tailwindcss/blob/master/docs/rules/enforces-shorthand.md).
  `VALUE_RE` was extended so `px`/`py`/`mx`/`my` utilities participate in value discovery
  (previously they were invisible to the rule).

### Behavior change

- Same-variant stacks like `hover:mt-2 hover:mr-2 hover:mb-2 hover:ml-2` now report (and fix to
  `hover:m-2`). Earlier versions documented variant stacks as intentionally skipped. Autofix still
  appends the merged shorthand when other classes are present — ordering remains
  `enforce-sort-order`'s job.

## 1.0.1 (2026-05-28)

Fixes the cold-cache `spawnSync … node ENOMEM` that collapsed linting on memory-constrained CI
runners ([#24](https://github.com/sergioazoc/oxlint-tailwindcss/issues/24)).

### Bug fixes

- **Precompute no longer forks the host process.** The design-system precompute ran via
  `execFileSync`, which `fork()`s the oxlint host (Rust + embedded Node). On memory-constrained
  Linux CI runners (e.g. GitHub `ubuntu-latest`, 2 vCPU / ~7 GB / no swap), overcommit accounting
  rejects forking a large-RSS process with `spawnSync … node ENOMEM` — even though the child
  immediately `exec`s and never touches the copied pages. The v1.0.0 content-hash lock reduced this
  from a fork _storm_ to a single fork, but a single fork was still enough to trip the limit. The
  precompute now runs in a **worker_thread** (the same mechanism `sort-service` /
  `canonicalize-service` already use), which creates a thread in-process with no address-space
  duplication and is therefore immune. The worker writes the precomputed JSON straight to the disk
  cache (atomic temp-write + rename) and signals completion over a SharedArrayBuffer; the
  cross-isolate lock and stale-lock reclaim are unchanged.
- **A single design-system load failure no longer storms into thousands of errors.**
  `getLoadedDesignSystem` / `createLazyLoader` only cached _successful_ loads, so when a load failed
  (e.g. the ENOMEM above) every DS-dependent rule re-attempted it on every AST node of every file —
  turning one environmental failure into ~18k re-spawns and 21k per-class errors. Failures are now
  memoized per `(entryPoint, mtime)` (fatal errors only, auto-invalidated when the CSS changes) plus
  a per-rule sticky error, collapsing a failure to one attempt per entry point per process — i.e.
  one `designSystemUnavailable` diagnostic per file, as documented.
- **`ENOMEM`/`EAGAIN` now get a memory-specific hint.** The precompute load error previously always
  advised "check the CSS file for syntax errors / raise `settings.tailwindcss.timeout`" — both wrong
  levers for a memory failure. The hint is now classified by the underlying error code and points at
  memory pressure / oxlint concurrency / runner memory when appropriate.

## 1.0.0 (2026-05-21)

Major release. v1.0.0 pivots `oxlint-tailwindcss` to a deterministic, explicit-config philosophy
aligned with the rest of the Tailwind ecosystem (prettier-plugin-tailwindcss, oxfmt,
better-tailwindcss). The premise: a _good_ DX is not "zero config", it's **"configure once, never
fails again"**. See the [migration guide](https://oxlint-tailwindcss.pages.dev/migration/v0-to-v1)
for the full delta.

### Highlights

- **The repo is now a pnpm monorepo.** The published npm package lives at
  `packages/oxlint-tailwindcss/`; the new `packages/docs/` package hosts the VitePress v2
  documentation site (English at the root, Spanish at `/es`). The `oxlint-tailwindcss` package on
  npm has the same shape it always did — only the source tree moved.
- **Brand-new docs site.** A single consolidated Setup page carries everything needed to get running
  (install, minimal config, recommended starter rule set, validation, monorepo + interop summaries);
  dedicated Reference pages cover the full settings, monorepo patterns, and oxfmt/Prettier interop.
  Every rule has a hand-written page — what it does, per-option descriptions, ✗/✓ examples,
  interactions with other rules, and when to disable it — in both English and Spanish (`/es`). The
  sidebar and rule pages are both derived from the published plugin's `rules` registry — a new rule
  lands in `src/index.ts` and appears in both the sidebar and its generated page with zero
  hand-editing. Deployed to Cloudflare Pages at
  [oxlint-tailwindcss.pages.dev](https://oxlint-tailwindcss.pages.dev).

### Breaking changes

- **`settings.tailwindcss.entryPoint` is required.** Two shapes are supported: a string
  (`"src/styles.css"`) for single projects, or an array of `{ files, use }` mappings for monorepos
  with one root config. The legacy `entryPoint: string[]` shape was removed — supplying it now
  throws `DeprecatedEntryPointShapeError` with the exact migration snippet in the diagnostic
  message.
- **Filesystem auto-detect is gone.** `src/design-system/auto-detect.ts` and the `lastLoadedPath`
  global fallback in `loader.ts` were both deleted. Configurations that relied on auto-detect must
  declare `entryPoint` explicitly. This is the single biggest behavior change in v1; if you didn't
  pass an `entryPoint` in v0.x, you do now.
- **Fail loud on DS failures.** All seven DS-dependent rules (`enforce-canonical`,
  `enforce-sort-order`, `no-conflicting-classes`, `no-deprecated-classes`, `no-unknown-classes`,
  `no-unnecessary-arbitrary-value`, `prefer-theme-tokens`) now route through a shared `safeGetDS`
  helper that converts any of the four new fatal-error types (`MissingEntryPointError`,
  `DeprecatedEntryPointShapeError`, `DesignSystemLoadError`, `SortServiceError`) into a single
  `designSystemUnavailable` diagnostic per file with an actionable hint embedded. No more silent
  skips. `consistent-variant-order` is the sole DS-optional rule — its static fallback is itself
  deterministic.
- **No more heuristic-sort or precomputed-canonicalize fallback.** `enforce-sort-order` used to fall
  back to a prefix-based heuristic when the sort worker timed out, and `enforce-canonical` did the
  equivalent for canonicalize. Both produced "same input, different output" across machines. v1
  surfaces the failure instead — `SortServiceError` is constructed on every failure path of the sort
  and canonicalize workers (init timeout, request timeout, spawn failure, worker death), with a
  sticky `lastError` so subsequent calls fail fast without re-paying the init cost. Default timeouts
  raised to 60 s init / 30 s per request (up from 30 s / 10 s) to keep this from biting slow CI.
- **`enforce-physical` and `enforce-logical` gained `allowlist` + `direction` options** and now
  declare matching schemas. Existing configs (`"warn"`) keep working — both options default to no-op
  behavior. The two rules share a single runtime via `createDirectionalMapper` so future option
  additions land in one place.
- **Disk cache schema simplified.** The legacy two-level cache (`.idx` mtime index → `.json` content
  cache) was replaced by a single content-hash-keyed `.json` cache. Mtime stays as an in-memory fast
  path inside the linter process. Stale `.idx` files in `os.tmpdir()/oxlint-tailwindcss/` are
  harmless but can be deleted after upgrading.
- **`meta.defaultOptions` declared on every rule that takes options.** Tooling (IDEs, doc
  generators) can now read what each rule does without running it. Rules with empty schemas
  (`enforce-shorthand`, `no-contradicting-variants`, etc.) deliberately do not declare
  `defaultOptions` — oxlint validates `defaultOptions` against the schema and `{}` is not a valid
  value for `schema: []`.
- **Extractor config is per-context.** The module-level `_cachedConfig` / `_settingsResolved`
  globals in `extractors.ts` were swapped for a `WeakMap<context, ExtractorConfig>` so parallel rule
  contexts can't race on a shared cache.

### Bug fixes

- **`tv()` / `cva()` / `cn()` array values are now scanned**
  ([#25](https://github.com/sergioazoc/oxlint-tailwindcss/issues/25)). The class extractor walked
  strings, template literals, ternaries, logical expressions, and objects — but skipped arrays. So
  the idiomatic multi-line form `tv({ base: ['flex', 'p-2'] })`, array variant/slot values, and
  `cn(['flex', 'bad-class'])` were silently ignored by every rule. `extractFromExpression` now
  recurses into each array element (skipping holes and spreads), so strings, ternaries, and nested
  arrays inside the array are all reached. `compoundVariants` / `compoundSlots` keep their existing
  array-of-objects handling.
- **Cold-cache precompute no longer exhausts memory**
  ([#24](https://github.com/sergioazoc/oxlint-tailwindcss/issues/24)). oxlint lints across parallel
  isolates; on a cold disk cache they each forked their own `execFileSync` Node child to precompute
  the design system, and a dozen simultaneous forks — each loading `@tailwindcss/node` — exhausted
  memory on constrained hosts (`spawnSync … ENOMEM`, reported on WSL). A content-hash-scoped file
  lock now serializes the fork: the first isolate computes and writes the cache, the rest busy-wait
  (Atomics-based sync sleep) for the resulting JSON instead of forking. A stale lock — older than
  the precompute timeout plus a write margin, i.e. a holder that died mid-compute — is reclaimed so
  a crash can't wedge every isolate; a non-writable cache dir degrades to an uncoordinated compute.
  Coordination is keyed by content hash, so distinct CSS files still precompute in parallel.

### Internal — new modules

- `src/utils/fatal.ts` hosts the typed error hierarchy, the `safeGetDS` / `reportFatalDsError`
  helpers (typed structurally so they accept oxlint's strict `RuleContext` without pinning to a
  version), and the exported `DS_UNAVAILABLE_MESSAGE_ID` constant. Every DS-dependent rule spreads
  the matching `DS_UNAVAILABLE_MESSAGE` entry into its `meta.messages` so the messageId can't drift
  between the rule and the reporter.
- `src/utils/context.ts` owns `safeOptions` / `safeSettings` / `safeFilename` (formerly in
  `types.ts` — that module is now import-type-only) plus `createLazyOptions(context, compile)`,
  which collapses the "lazy-init memoized options" closure every rule reinvented. Twelve rules
  consume it.
- `src/utils/report.ts` exposes
  `reportClassReplacements(context, loc, split, classes, offending, options)` — the "first-as-fix,
  rest-as-suggestion" loop that nine rules duplicated (~230 LOC). Each rule shrinks from ~40 lines
  of plumbing to a `flatMap` + one call. The autofix vs. suggestion dispatch and the
  `rebuildClassString` + `preserveSpaces` chain live in one tested place.
- `src/utils/allowlist.ts` (`compileRegexList`, `matchesAny`) is shared between `enforce-logical`
  and `enforce-physical`.
- `src/design-system/ds-worker.ts` defines `DesignSystemWorker<Req, Res>` — a generic class that
  owns the SharedArrayBuffer layout, the Atomics protocol, worker lifecycle (`worker.unref()`, error
  handler, sticky `lastError`), and the fail-loud throw. Both `sort-service.ts` and
  `canonicalize-service.ts` collapse to ~40 LOC of singleton + public signature; each just provides
  its `WORKER_SCRIPT` and a `serviceName` for error messages.
- `src/design-system/tailwind-node.ts` resolves `@tailwindcss/node`'s entry path and reads its
  version once at module load. `sync-loader.ts`, `sort-service.ts`, and `canonicalize-service.ts`
  all consume `TAILWIND_NODE_PATH` and `TAILWIND_NODE_VERSION` instead of redoing the resolve +
  walk-up dance independently.
- `src/rules/no-conflicting-classes/spec.ts` holds the `COMPLEMENTARY_GROUPS` / `COMPOSITION_PAIRS`
  regex tables paired with a `reason: string` per entry. The docs site imports the tables directly
  for its rendered explanations.
- `tests/utils/with-fixture.ts` exposes `runWithFixture` and `makeFixtureRunner` (typed via
  `Parameters<RuleTester['run']>` — no more `any` escape hatches), both of which inject
  `settings.tailwindcss.entryPoint` into rule-tester cases.

### Internal — single-home invariants

- **`!` (important) modifier** has one canonical home: `src/utils/class-parser.ts` exports
  `splitImportant(utility) → { bare, position }` and `reattachImportant(bare, position) → string`.
  Twelve sites that previously reinvented the strip/reattach pattern now consume these, including
  `enforce-canonical.preserveImportantPosition` (where the old hand-rolled `/^[a-z0-9[\]*@-]*:!/`
  regex happened to work for common arbitrary variants but was bracket-non-aware — fixed as a side
  effect).
- **Replacement reporter** centralizes the autofix-then-suggestions dispatch via
  `reportClassReplacements`. Affected rules: `enforce-canonical`,
  `enforce-consistent-important-position`, `enforce-consistent-variable-syntax`, `enforce-logical`,
  `enforce-negative-arbitrary-values`, `enforce-physical`, `no-deprecated-classes`,
  `no-unnecessary-arbitrary-value`, `prefer-theme-tokens`.
- **Directional mappers** (`enforce-logical` ↔ `enforce-physical`) share a
  `createDirectionalMapper(context, { mappings, messageId })` factory. The mapping type is now a
  neutral `AxisMapping { from, to, axis }` consumed in both directions via `invertAxisMappings()`.
- **Variant-order resolution** in `consistent-variant-order` collapses the previous 3-way
  `getConfig()` branching into a single `priorityOf: (v) => number` closure compiled once.

### Internal — hot-path optimizations

- `DesignSystemCache.findOrderByPrefix` no longer scans `orderMap` linearly. A lazy `prefixOrderMap`
  is built on first miss (every dash-bounded sub-prefix of every class maps to the first encountered
  order). Lookup goes from O(N) to O(1) — meaningful for `enforce-sort-order` over dynamic utilities
  (`bg-[#fff]`, `gap-13`, `h-(--var)`, …).
- `extractors.ts` walks AST expressions with an accumulator-passing pattern —
  `extractFromExpression(node, out)` appends to the caller's array directly, eliminating thirteen
  intermediate-array allocations per call site.
- Glob patterns in the entry-point `EntryPointMapping[]` resolver are memoized so the linter doesn't
  recompile the same `RegExp` per AST node.

Test suite at 1035 passing assertions across 50 files (down from v0.8.0's 1093 because auto-detect /
silent-fallback tests are gone; new tests cover the options matrix for
`enforce-physical`/`enforce-logical`, the fail-loud worker behavior, the `splitImportant`
round-trip, `tv`/`cva`/`cn` array extraction (#25), and the cold-cache fork lock reclaiming a stale
lock (#24)).

## 0.8.0 (2026-05-17)

- **Plugin support: `tailwindcss-animate` and `tw-animate-css`**
  ([#17](https://github.com/sergioazoc/oxlint-tailwindcss/pull/17), thanks @Hexoplon) — When either
  plugin is imported into your CSS entry point, classes like `animate-in`, `fade-in`, `zoom-in-95`,
  `slide-out-to-right-96`, `blur-in`, `play-state-initial`, `animate-accordion-down`, the logical
  (RTL-aware) `slide-{in-from,out-to}-{start,end}-*` variants, and the keyframe utilities used by
  Radix-style libraries are recognized across every DS-dependent rule. `no-conflicting-classes` also
  learns that `animate-in`/`animate-out` compose with their `fade`/`spin`/`zoom`/`blur`/`slide`
  modifiers via two explicit `COMPOSITION_PAIRS` entries — the heuristic can't auto-detect this
  because both sides set the same `--tw-enter-*`/`--tw-exit-*` custom properties.

- **`no-conflicting-classes`: same-prefix conflicts within complementary groups**
  ([#19](https://github.com/sergioazoc/oxlint-tailwindcss/pull/19), thanks @Hexoplon) — The
  complementary-group skip was too permissive: pairs like `duration-300 duration-500`,
  `from-red-500 from-blue-500`, `translate-x-1 translate-x-2`, `ease-in ease-out`,
  `delay-100 delay-200`, `scale-50 scale-75`, `rotate-45 rotate-90`, and `skew-x-1 skew-x-2` slipped
  through silently because both sides matched the same group regex. Each cross-prefix group regex
  now captures its utility prefix; `shouldSkipPair` compares the captured prefix so cross-prefix
  pairs still compose (`from-X to-Y`) but same-prefix pairs fall through to the overlap check and
  report. Variant-scoped (`hover:duration-…`), important (both `!` forms), and negative same-axis
  transforms (`translate-x-1` vs `-translate-x-2`) are all covered.

- **`no-conflicting-classes`: narrowing-override + mask gradient family**
  ([#19](https://github.com/sergioazoc/oxlint-tailwindcss/pull/19), thanks @Hexoplon) — Stops
  flagging six families of valid Tailwind v4 idioms as conflicts:
  - `size-N h-M` / `size-N w-M` axis overrides
  - `rounded-{side}-X rounded-{corner}-Y` shorthand → corner refinement (physical and logical)
  - `truncate text-clip` (refines the bundled `text-overflow`)
  - `mask-l-from-N mask-l-to-N` and per-axis `mask-{x,y}-*` stop pairs
  - `mask-linear-N mask-linear-from-N` and the negative-angle form, plus cross-family combinations
    like `mask-b-from-N mask-radial-from-N`
  - `mask-add` / `mask-subtract` / `mask-intersect` / `mask-exclude` paired with any mask gradient
    Implemented as a generic `isNarrowingOverride` heuristic (the later class's CSS properties are a
    strict subset of the earlier class's, so the later class refines one of the shorthand's
    properties — direction-sensitive, so `h-6 size-4` still flags as the wider later class
    clobbering the earlier override) plus a new `COMPLEMENTARY_GROUPS` entry that captures the
    mask-gradient `<family>` / `<family>-<role>`. Two mask composite modes
    (`mask-add mask-subtract`) still conflict on `mask-composite`.

- **`no-hardcoded-colors`: stop flagging `var(--…)` wrappers**
  ([#20](https://github.com/sergioazoc/oxlint-tailwindcss/pull/20), thanks @Hexoplon) — Values like
  `bg-[hsl(var(--primary))]`, `border-[rgb(var(--border))]`, `bg-[oklch(var(--bg))]`,
  `text-[lab(var(--fg))]`, `bg-[var(--primary,#fff)]`, and `bg-[rgb(var(--r),var(--g),var(--b))]`
  were previously reported as hardcoded colors because the rule matched on the color-function form
  without checking whether the inner value was a CSS variable. `isHardcodedColor()` now
  short-circuits when any `var(--…)` reference is present in the value. Documented non-change: mixed
  gradient values like `bg-[linear-gradient(hsl(var(--a)),#fff)]` remain valid — the bail
  short-circuits the whole value once any `var(--…)` is present, so a hardcoded stop nested inside a
  gradient is not flagged.

- **`no-unnecessary-arbitrary-value`: multi-segment utility coverage**
  ([#20](https://github.com/sergioazoc/oxlint-tailwindcss/pull/20), thanks @Hexoplon) —
  `bug_arbitrary_equivalents_prefix` resolved. The `arbitraryEquivalents` precompute derived the
  candidate prefix via `cls.lastIndexOf('-')`, so multi-segment utilities (`bg-red-500`,
  `text-blue-700`, `ring-offset-slate-200`, and every theme token in user CSS) only registered the
  long-prefix form and missed the short one. `bg-[var(--color-red-500)]` was therefore not
  recognized as equivalent to `bg-red-500`. The precompute now enumerates every dash split point
  (start at `indexOf('-', 1)` so negative utilities keep their leading `-`) and emits one candidate
  per prefix; Tailwind's `candidatesToCss` is the source of truth for which split round-trips. Heads
  up for users on theme-token codebases: this introduces new warnings on existing code that
  references default-palette colors via emitted CSS variables (`bg-[var(--color-red-500)]`,
  `text-[var(--color-blue-700)]`, etc.) — all with autofixes.

- **`prefer-theme-tokens` coexistence with the new `no-unnecessary-arbitrary-value`**
  ([#20](https://github.com/sergioazoc/oxlint-tailwindcss/pull/20)) — With theme-token codebases
  where `--color-X: var(--X)` (the variable is exposed directly with no wrapping color function),
  `border-[var(--border)]` is now CSS-equivalent to `border-border` and is owned by
  `no-unnecessary-arbitrary-value`. `prefer-theme-tokens`'s `getNamedEquivalent` guard correctly
  silences the bracket form in that case. When `--color-X` wraps the raw variable in a color
  function (`hsl(var(--X))`, shadcn pre-v4-native style), the bracket form is not CSS-equivalent and
  the opt-in `prefer-theme-tokens` rule remains the only path. The coexistence matrix in
  `tests/integration/prefer-theme-tokens-coexistence.test.ts` locks down both setups.

- **Fix disk cache not invalidating on `tailwindcss` upgrades** — The two-level disk cache in
  `sync-loader.ts` was keyed by `md5(CACHE_VERSION:path:mtime)` and `md5(CACHE_VERSION:content)`,
  where `CACHE_VERSION` was a hardcoded constant bumped manually. The installed `tailwindcss`
  version was not part of the key, so a user upgrading tailwindcss (e.g. 4.2 → 4.3) without changing
  their CSS would keep reading precomputed data from the old version — new utilities like `zoom-*`,
  `tab-*`, `scrollbar-*`, `@container-size` would be flagged as unknown by `no-unknown-classes`.
  `CACHE_VERSION` is replaced by a derived
  `CACHE_KEY = md5(PRECOMPUTE_SCRIPT).slice(0,8):${tailwindVersion}`, computed once at module load.
  The cache now auto-invalidates on three independent signals: CSS content changes, our precompute
  logic changes (script hash), or the installed `@tailwindcss/node` version changes. No more manual
  version bumps when touching the precompute script.

- **Dependencies updated** — tailwindcss 4.3.0, @tailwindcss/node 4.3.0, @oxlint/plugins 1.64.0,
  oxlint 1.64.0, oxfmt 0.49.0, tsdown 0.22.0, typescript 6.0.3, @types/node 25.7.0,
  @typescript/native-preview 7.0.0-dev.20260513.1, vitest 4.1.6. Adds devDeps `tailwindcss-animate`
  1.0.7 and `tw-animate-css` 1.4.0 for plugin integration tests. Tailwind 4.3 adds new utilities
  (`zoom-*`, `tab-*`, `scrollbar-*`, `@container-size`) and refines canonicalization for arbitrary
  values (preserves significant `_` whitespace, keeps original units, migrates `[&:has(…)]` →
  `has-[…]`). All of these flow through the plugin automatically thanks to the cache invalidation
  fix above.

- **Internal: testability refactors** — Extracted four pure functions previously buried in
  module-level IIFEs or visitor closures to enable direct unit tests: `computeCacheKey` +
  `readTailwindVersion` in `sync-loader.ts`, `resolveCssPath` in `loader.ts` (entry-point resolution
  logic with injectable `autoDetect` and `lastPath`), and `shouldSkipPair` +
  `isCompositionViaCssVars` + `isNarrowingOverride` in `no-conflicting-classes.ts` (composition
  heuristics). Also moved `COMPLEMENTARY_GROUPS` and `COMPOSITION_PAIRS` regex tables from inside
  the `no-conflicting-classes` visitor loop to module scope (minor perf win: regexes no longer
  recompiled per AST node). No behavior change for users.

- 1091 tests (up from 852). Includes new unit tests for `isNarrowingOverride` (8 cases covering
  subset/superset/equal/disjoint/empty matrices) and regression guards for `arbitraryEquivalents`
  (shape invariants + acid test that `bg-[var(--color-red-500)]` resolves to `bg-red-500`).

## 0.7.1 (2026-05-07)

- **Fix `enforce-canonical` missing legacy v3 classes**
  ([#16](https://github.com/sergioazoc/oxlint-tailwindcss/issues/16)) — Classes that produce valid
  CSS in v4 but are absent from `getClassList()` (`break-words`, `order-none`, `overflow-ellipsis`,
  `flex-grow{,-0,-1}`, `flex-shrink{,-0,-1}`, `decoration-clone/slice`, `bg-gradient-to-*`,
  `start-N`, `end-N`, `-start-N`, `-end-N` including fractional values) were silently skipped by the
  rule, even though Tailwind's `canonicalizeCandidates()` does rewrite them (e.g. `break-words` →
  `wrap-break-word`, `start-1/2` → `inset-s-1/2`). The precompute step now feeds these legacy
  spellings explicitly: a hardcoded list for fixed renames plus dynamic derivation of
  `start-*`/`end-*` from the `inset-{s,e}-*` utilities present in the design system. Also adds them
  to the valid set so `no-unknown-classes` doesn't flag them. Disk cache version bumped 11 → 13.
- **Dependencies updated** — @oxlint/plugins 1.63.0, oxlint 1.63.0, oxfmt 0.48.0, tsdown 0.22.0,
  @types/node 25.6.2, @typescript/native-preview 7.0.0-dev.20260507.1.
- 852 tests (up from 834).

## 0.7.0 (2026-05-04)

- **New rule: `prefer-theme-tokens`**
  ([#15](https://github.com/sergioazoc/oxlint-tailwindcss/issues/15)) — Suggests named theme-token
  utilities like `border-border` over raw CSS variable references like `border-(--border)` or
  `border-[var(--border)]` when the named utility exists in the design system. Off by default — the
  replacement is a name-match heuristic and can change observable CSS in shadcn-style themes where
  `--color-X` wraps the raw `--X` (e.g. `hsl(var(--X))`). Coexistence with `enforce-canonical` and
  `no-unnecessary-arbitrary-value` is locked down by an integration matrix so they don't double-fire
  on the same input.
- **Fix pnpm strict workspaces** — The precompute child process required `@tailwindcss/node` via
  bare specifier from its cwd, which fails under pnpm with strict hoisting (the module lives under
  `node_modules/.pnpm/oxlint-tailwindcss@…/node_modules`, not on the resolution path from the
  consumer's project root). The plugin now resolves the absolute path from its own install location
  and passes it via env to the child. Includes an actionable error message and a regression test
  that simulates the isolated cwd.
- **Fix unfixable cycle between `no-unnecessary-whitespace` and `enforce-consistent-line-wrapping`**
  ([#14](https://github.com/sergioazoc/oxlint-tailwindcss/issues/14)) — When both rules were enabled
  with `classesPerLine`, autofix oscillated forever: line-wrapping introduced `\n` + indent between
  class chunks, then `no-unnecessary-whitespace` collapsed it back to a single space. The whitespace
  rule now collapses runs of `[ \t]+` only within each line, leaving newlines and the indentation
  that follows them untouched.
- **Multiline-safe class-string rebuilding across all autofix rules** — The same root cause as #14
  affected ~12 other rules that did `splitClasses(value).join(' ')` to rebuild a class string after
  an autofix. They all collapsed multiline indentation into a single space. Introduced
  `splitClassesWithSeparators` + `rebuildClassString` in `class-splitter.ts`: the split captures
  every whitespace run between classes (plus leading/trailing); the rebuild preserves them verbatim
  for 1-to-1 transforms (canonical, sort, variant-order, important-position, logical/physical,
  var-syntax, negative-arb, no-unnecessary-arb, prefer-theme-tokens, no-deprecated, no-unknown
  suggestions) and degrades gracefully for length-changing rules (no-duplicate, shorthand) by
  joining with the first newline-bearing internal separator. The matrix test in
  `tests/integration/multiline-preservation.test.ts` locks per-rule behavior down.
- 834 tests (up from 742).

## 0.6.3 (2026-04-21)

- **Perf: `enforce-canonical` ~5x faster** — Lint time on an 898-file repo with 12 threads dropped
  from 106s to 22s. Named classes (no `[` or `(` in the utility) now resolve via the precomputed
  `canonicalMap` in `DesignSystemCache` instead of going through the worker thread round-trip. Only
  classes with arbitrary or CSS-var values (`p-[2px]`, `bg-(--c)`) still call the worker. A
  process-wide per-class cache keyed by `${cssPath}\0${rem}\0${class}` deduplicates the remaining
  worker requests.
- **Fix latent bug in the canonicalize worker** — The worker called
  `ds.canonicalizeCandidates(classes)` in batch, but that API deduplicates its input. Inputs
  containing duplicate classes produced output shorter than the input and left `dynamic[i]`
  undefined in `enforce-canonical`. The worker now iterates `canonicalizeCandidates([cls])` per
  class, preserving order and length.
- 742 tests (up from 736).

## 0.6.2 (2026-04-21)

- **Fix `MaxListenersExceededWarning` when the plugin runs in multiple oxlint worker threads** — The
  sort and canonicalize services registered `process.on('exit', cleanup)` on every module load. When
  oxlint spawns many lint workers, this exceeded Node's default `MaxListeners` (10) and emitted a
  warning. `worker.unref()` already lets the process exit without waiting for the worker, so the
  exit listener was redundant and has been removed. Regression test added in
  `tests/design-system/exit-listeners.test.ts`.
- **Dependencies updated** — @tailwindcss/node 4.2.4, tailwindcss 4.2.4, @oxlint/plugins 1.61.0,
  oxlint 1.61.0, oxfmt 0.46.0, tsdown 0.21.9, vitest 4.1.5.
- 736 tests (up from 733).

## 0.6.1 (2026-04-14)

- **Fix `consistent-variant-order` incorrect reorder for pseudo-elements**
  ([#12](https://github.com/sergioazoc/oxlint-tailwindcss/issues/12)) — The rule incorrectly moved
  pseudo-element variants (`before:`, `after:`, `placeholder:`, etc.) before element-selecting
  variants (arbitrary selectors `[&>svg]:`, `has-[.active]:`, `aria-expanded:`,
  `data-[state=open]:`, `open:`, etc.), producing broken CSS in Tailwind v4. For example,
  `[&>*[data-role="user"]]:after:right-0` was "fixed" to `after:[&>*[data-role="user"]]:right-0`,
  which generates `&::after { &>*[data-role=user] { ... } }` — pseudo-elements have no children.
  Pseudo-element variants are now always kept innermost (closest to the utility) in both static and
  design system ordering modes.
- 733 tests (up from 707).

## 0.6.0 (2026-04-13)

- **Dynamic canonicalization via `canonicalizeCandidates`**
  ([#11](https://github.com/sergioazoc/oxlint-tailwindcss/issues/11)) — `enforce-canonical` now
  calls Tailwind's `canonicalizeCandidates()` API dynamically via a persistent worker thread (same
  pattern as the sort service). This enables canonicalization of arbitrary user classes that
  couldn't be precomputed. Examples: `p-[2px]` → `p-0.5`, `max-w-[400px]` → `max-w-100`,
  `text-[var(--color-text)]/90` → `text-(--color-text)/90`, `[--w-padding:theme(spacing.1)]` →
  `[--w-padding:--spacing(1)]`. Falls back to the precomputed cache if the worker is unavailable.
- **New setting: `rootFontSize`** — `settings.tailwindcss.rootFontSize` (default: 16) controls the
  px→named class conversion in `enforce-canonical`. Matches the Tailwind CSS IntelliSense
  `rootFontSize` setting.
- 707 tests (up from 700).

## 0.5.0 (2026-04-13)

- **Suggestions API for IDE quick-fixes** — 10 rules now provide `suggest` actions in IDEs. When
  multiple classes have errors in the same attribute, the first gets an autofix and the rest now
  offer an optional quick-fix (previously they had no action). `no-unknown-classes` also offers a
  quick-fix to replace typos with the Levenshtein suggestion. Affected rules: `enforce-logical`,
  `enforce-physical`, `enforce-negative-arbitrary-values`, `enforce-consistent-important-position`,
  `enforce-consistent-variable-syntax`, `no-deprecated-classes`, `consistent-variant-order`,
  `enforce-canonical`, `no-unnecessary-arbitrary-value`, `no-unknown-classes`.
- **`entryPoint` as array for monorepos** — `settings.tailwindcss.entryPoint` now accepts `string[]`
  in addition to `string`. For each file, the plugin picks the entry point whose directory is
  closest in the filesystem tree. Example:
  `entryPoint: ["packages/web/src/globals.css", "packages/admin/src/styles.css"]`.
- **Debug logging** — New `settings.tailwindcss.debug: true` option (or `DEBUG=oxlint-tailwindcss`
  env var) to see which design system is loaded for each file. Output:
  `[oxlint-tailwindcss] src/App.tsx → src/globals.css`. Disabled by default — the always-on log from
  v0.4.1 is removed.
- **`defaultOptions` in rule meta** — 6 rules now declare their default options in the rule schema,
  making defaults visible to tooling. Rules: `max-class-count`,
  `enforce-consistent-important-position`, `enforce-consistent-variable-syntax`,
  `no-dark-without-light`, `no-unknown-classes`, `enforce-consistent-line-wrapping`.
- **Dependencies updated** — @oxlint/plugins 1.60.0, oxlint 1.60.0, oxfmt 0.45.0.
- 700 tests (up from 686).

## 0.4.1 (2026-04-12)

- **Fix `no-conflicting-classes` false positive with `text-*` and `tracking-*`**
  ([#8](https://github.com/sergioazoc/oxlint-tailwindcss/issues/8)) — When a theme defines
  `--text-base--letter-spacing`, `text-base` generates `letter-spacing` in its CSS output. Using
  `tracking-tight` alongside it to override only letter-spacing was incorrectly reported as a
  conflict. Added `[text-*, tracking-*]` to the composition pairs (matching the existing
  `[text-*, leading-*]` pair for line-height).
- **Fix `classed()` false positive with template literal first argument**
  ([#9](https://github.com/sergioazoc/oxlint-tailwindcss/issues/9)) — `classed(\`div\`,
  'truncate')`incorrectly treated the template literal`\`div\``as a class string instead of skipping it as the element type. The skip logic now handles`TemplateLiteral`AST nodes in addition to`Literal`and`Identifier`.
- **Fix auto-detect crossing `package.json` boundaries in monorepos**
  ([#7](https://github.com/sergioazoc/oxlint-tailwindcss/issues/7)) — Packages without their own
  Tailwind CSS file could incorrectly inherit a design system from a parent or sibling package. The
  boundary check now correctly stops at the current package's `package.json` instead of searching
  the parent directory. Additionally, the `lastLoadedPath` fallback is now only set by explicit
  `entryPoint` calls, preventing cross-package contamination via auto-detect.
- **Log loaded design system path** — When a design system is loaded for the first time, the plugin
  now logs `[oxlint-tailwindcss] Loaded design system from "<path>"` to stderr. Helps diagnose which
  CSS entry point is being used, especially in monorepos.
- 686 tests (up from 676).

## 0.4.0 (2026-04-10)

- **Monorepo support: per-file design system resolution**
  ([#7](https://github.com/sergioazoc/oxlint-tailwindcss/issues/7)) — Run `oxlint` once from the
  workspace root and each file automatically uses the correct package-specific Tailwind config. The
  plugin now maintains a per-entry-point DS cache (Map) instead of a single shared instance. The
  lazy loader re-resolves when `context.filename` changes, and auto-detect results are cached by
  directory to avoid repeated filesystem walks.
- **Content-based disk cache for monorepo deduplication**
  ([#6](https://github.com/sergioazoc/oxlint-tailwindcss/issues/6)) — Two-level disk cache (mtime
  index + content hash) allows packages with identical CSS to share a single cache entry. In
  benchmarks, 5 packages with the same CSS: 12.3s → 45ms (99.6% reduction).
- **Configurable timeout** ([#6](https://github.com/sergioazoc/oxlint-tailwindcss/issues/6)) — New
  `settings.tailwindcss.timeout` option (default: 30000ms) for environments where design system
  loading is slow.
- **Precompute performance optimizations** — Replaced O(N²) linear scans (`indexOf`/`includes`) with
  Map/Set lookups in the PRECOMPUTE_SCRIPT. Cold load time reduced from 2.4s to 1.7s (27%).
- **Sort service multi-DS support** — The sort worker now tracks its current CSS path and restarts
  when the entry point changes, with graceful fallback to heuristic sort during restart.
- 676 tests (up from 601).

## 0.3.0 (2026-04-09)

- **Exclude defaults via `settings.tailwindcss.exclude`**
  ([#5](https://github.com/sergioazoc/oxlint-tailwindcss/issues/5)) — Remove specific items from the
  built-in defaults. For example, `exclude: { variablePatterns: ["^styles?$"] }` stops the plugin
  from scanning variables named `style`/`styles`. Supports `attributes`, `callees`, `tags`, and
  `variablePatterns`.
- **Auto-detect follows indirect `@import`**
  ([#4](https://github.com/sergioazoc/oxlint-tailwindcss/issues/4)) — When a candidate CSS file
  doesn't contain a direct Tailwind signal but has `@import` statements, the auto-detector now
  follows those imports one level deep to find the signal. Supports relative paths and package
  imports (e.g. `@import '@company/theme/tailwind.config.css'`). No recursion — maximum one level.
- 601 tests (up from 591).

## 0.2.0 (2026-04-09)

- **Custom class detection via settings**
  ([#1](https://github.com/sergioazoc/oxlint-tailwindcss/issues/1)) — New `settings.tailwindcss`
  options to extend class detection: `attributes` (additional JSX attribute names), `callees`
  (additional function names), `tags` (additional tagged template tags), and `variablePatterns`
  (additional regex patterns for variable names). All values are additive to the built-in defaults.
  Applies to all 22 rules at once.
- **Object-valued JSX attribute support**
  ([#1](https://github.com/sergioazoc/oxlint-tailwindcss/issues/1)) — Attributes like
  `classNames={{ root: "flex", label: "text-sm" }}` now extract class strings from object values.
  Supports string literals, ternaries, and logical expressions in values.
- **Built-in tw-classed support** ([#2](https://github.com/sergioazoc/oxlint-tailwindcss/issues/2))
  — `classed()` calls are now detected by default. The first argument (element type or component
  reference) is skipped, and remaining arguments are extracted as class strings or cva-like config
  objects (variants, compoundVariants).
- **Fix `no-conflicting-classes` false positive with `inset-ring` and `shadow`**
  ([#3](https://github.com/sergioazoc/oxlint-tailwindcss/issues/3)) — Classes like `inset-ring-1`
  and `shadow-md` both set `box-shadow` but compose via different CSS custom properties
  (`--tw-inset-ring-shadow` vs `--tw-shadow`). These are no longer reported as conflicting. The fix
  uses a CSS custom property heuristic: if two classes both use `--tw-*` variables but none overlap,
  they are composing, not conflicting. This also fixes false positives for `inset-shadow` +
  `shadow`, `inset-ring` + `ring`, and all other composition patterns (filter, backdrop-filter,
  contain, font-variant-numeric, touch-action, border-spacing, mask).
- **Internal: `createExtractorVisitors` helper** — All 22 rules now use a shared visitor factory
  instead of duplicating 4 AST visitor callbacks each. Reduces boilerplate and ensures custom config
  is applied uniformly.
- **Dependencies updated** — @oxlint/plugins 1.59.0, oxlint 1.59.0, oxfmt 0.44.0.
- 591 tests (up from 571).

## 0.1.10 (2026-03-27)

- **Fix `no-conflicting-classes` false positives with plugin classes** — Classes from plugins like
  `@tailwindcss/typography` (`prose`) generate CSS with nested descendant selectors
  (`:where(.prose pre)`, `:where(.prose a)`, etc.). Previously, ALL properties from descendant
  selectors were treated as if they applied to the root element, causing false conflicts. Now only
  root-level CSS properties are used for conflict detection. Example: `prose overflow-x-auto` no
  longer reports a conflict because `overflow-x` only applies to `.prose pre`, not to `.prose`
  itself.
- **Fix `no-unknown-classes` false positive for modifier classes** — Classes like `not-prose` (from
  `@tailwindcss/typography`) that don't generate their own CSS but are referenced via
  `[class~="not-prose"]` attribute selectors in other classes' output are now recognized as valid.
- 550 tests (up from 548).

## 0.1.9 (2026-03-19)

- **Fix `enforce-sort-order` in VS Code** — The sort service worker thread failed to resolve
  `@tailwindcss/node` in VS Code's extension host due to a different module resolution context. The
  parent thread now resolves the module path via `require.resolve()` and passes it to the worker,
  fixing false positives that only appeared in VS Code.
- **Fix heuristic sort for null-order classes** — Marker classes like `group/name` and `peer/name`
  (which return `null` from `ds.getClassOrder()`) now sort first in the heuristic fallback, matching
  the behavior of oxfmt and prettier-plugin-tailwindcss.
- **Fix heuristic sort for dynamic numeric values** — Classes like `underline-offset-3` and `gap-13`
  that are valid in Tailwind v4 but missing from `getClassList()` now resolve their order via prefix
  lookup in `cache.getOrder()`, preventing incorrect sort positions in the heuristic fallback.
- 548 tests (up from 545).

## 0.1.8 (2026-03-18)

- **`enforce-consistent-important-position` default changed to suffix** — Tailwind v4's canonical
  form is `font-bold!` (suffix). The default was `prefix` (`!font-bold`), which is the deprecated v3
  form. Using `"prefix"` may now conflict with `enforce-canonical`.
- **`enforce-canonical` preserves `!` position** — Canonicalization no longer forces `!` to prefix.
  If the user wrote `-m-0!` it now canonicalizes to `m-0!` (not `!m-0`), respecting the original
  modifier position.
- **`consistent-variant-order` supports `*`/`**` selectors** — Child (`\*:`) and descendant
  (`\*\*:`) selectors are now included in the default variant order. Fixed arbitrary variant
  brackets (`[...]`) no longer getting priority `-1`.
- **Dependencies updated** — tailwindcss 4.2.2, @oxlint/plugins 1.56.0, oxlint 1.56.0, oxfmt 0.41.0,
  tsdown 0.21.4, @typescript/native-preview 7.0.0-dev.20260318.1.
- 545 tests (up from 536).

## 0.1.7 (2026-03-16)

- **Fix sort service keeping process alive** — Add `worker.unref()` so the worker thread doesn't
  prevent Node.js from exiting naturally after linting completes.

## 0.1.6 (2026-03-16)

- **Add `enforce-physical` rule** — Inverse of `enforce-logical`. Converts logical properties
  (`ms-4`, `start-0`) to physical ones (`ml-4`, `left-0`). Autofix. 22 rules total.
- **Exact official Tailwind sort order** — `enforce-sort-order` now uses `ds.getClassOrder()` via a
  persistent child process (sort service) for results identical to
  oxfmt/prettier-plugin-tailwindcss. Falls back to improved heuristic sort on platforms without FIFO
  support.
- **Fix `enforce-sort-order` heuristic fallback** — Variant-prefixed classes, arbitrary values
  (`max-w-[200px]`), CSS function syntax (`h-(--size)`), and slash modifiers (`bg-muted/50`) now
  resolve correctly.
- **Fix `enforce-shorthand`** — Exclude viewport units (`dvw`, `dvh`, `svw`, `svh`, `lvw`, `lvh`)
  from w+h→size shorthand. Fix suggesting invalid `size-screen`.
- **Fix `no-conflicting-classes` false positives** — Transform axes, Tailwind composition patterns
  (shadow/ring, divide/border, gradient utilities).
- **Fix `no-unknown-classes` false positives** — Improved `candidatesToCss()` expansion, opacity
  modifiers (`bg-black/80`), gradient deprecations, dynamic numeric values, bare utilities.
- **Fix import resolution** — External CSS packages, group/peer detection, CSS class extraction from
  imports.
- **Add deprecated gradient classes** — `bg-gradient-to-{t,tr,r,br,b,bl,l,tl}` → `bg-linear-to-*`
  with autofix.
- Default config: `max-class-count` and `enforce-consistent-line-wrapping` default to "off".
- 536 tests (up from 484).

## 0.1.5 (2026-03-15)

- **Fix `!` (important) modifier handling across all rules** — Both prefix (`!flex`) and suffix
  (`flex!`) forms now work correctly in all 21 rules. Previously, classes with `!` were silently
  ignored by lookups in `enforce-shorthand`, `enforce-logical`, `enforce-canonical`,
  `enforce-sort-order`, `enforce-consistent-variable-syntax`, `enforce-negative-arbitrary-values`,
  `no-deprecated-classes`, `no-unnecessary-arbitrary-value`, `no-conflicting-classes`,
  `no-hardcoded-colors`, `no-arbitrary-value`, `no-dark-without-light`.
- **Fix `enforce-sort-order`** — Classes with `!` modifier (e.g., `!text-red-500`) were sorted
  incorrectly (always placed first). Now use the same sort order as their non-`!` equivalent.
- **Fix `no-deprecated-classes` autofix** — Multiple deprecated classes in the same string are now
  all fixed in one pass (previously only the first was fixed).
- **Fix monorepo auto-detection** — Entry point is now detected by walking up from the linted file's
  path, not from `process.cwd()`. Fixes auto-detection in monorepos where lint runs from the root.
- **`settings.tailwindcss.entryPoint`** — Configure the entry point once in `.oxlintrc.json`
  settings instead of repeating it per rule.
- **Disk cache** — Design system precomputed data is cached to disk. Subsequent loads are ~10x
  faster.
- **Expanded auto-detection** — 81 candidate paths (9 directories × 9 filenames).
- **Fix opacity modifier false positives** — Classes like `bg-black/80`, `text-white/90` were
  incorrectly reported as unknown.
- **Fix `no-conflicting-classes` false positives** — Filter out `@property` descriptors (`syntax`,
  `inherits`, `initial-value`) from CSS property extraction. These were incorrectly shared across
  unrelated utilities, causing false conflicts like `shadow-lg` vs `ease-in-out`.
- **Fix `no-unknown-classes` false positives** — Classes valid in Tailwind v4 but missing from
  `getClassList()` are now handled: dynamic numeric values (`w-45`, `min-h-17.5`) via prefix
  heuristic, bare utilities (`rounded`, `shadow`) and screen breakpoints (`max-w-screen-lg`) via
  precompute expansion with `candidatesToCss()`, opacity modifiers (`bg-black/80`) via slash
  stripping.
- Centralized `stripImportant()` in design system cache for consistent `!` handling.
- 484 tests (up from 344).

## 0.1.4 (2026-03-14)

- **Global `entryPoint` via settings** — Configure `settings.tailwindcss.entryPoint` once in
  `.oxlintrc.json` instead of repeating it per rule.
- **Disk cache for design system** — Precomputed data is cached to `/tmp/oxlint-tailwindcss/`.
  Subsequent loads are ~10x faster.
- **Expanded auto-detection** — 81 candidate paths (9 directories × 9 filenames). Adds
  `app/tailwind.css`, `css/`, `style/`, `assets/`, `resources/css/`, and more.
- Improved test coverage: tests now sync with source constants (`DEPRECATED_MAP`,
  `PHYSICAL_TO_LOGICAL`, `CANDIDATE_DIRS/NAMES`).
- Simplified README: removed redundant `entryPoint` option tables, trimmed verbose examples.

## 0.1.3 (2026-03-14)

- Fix all autofix rules stripping leading/trailing spaces in template literals (e.g.,
  `` `h-3 w-3 ${x}` `` → `` `size-3${x}` ``). Affected rules: `enforce-shorthand`,
  `enforce-sort-order`, `enforce-canonical`, `enforce-logical`,
  `enforce-consistent-variable-syntax`, `enforce-consistent-important-position`,
  `enforce-negative-arbitrary-values`, `enforce-consistent-line-wrapping`,
  `consistent-variant-order`, `no-duplicate-classes`, `no-deprecated-classes`,
  `no-unnecessary-arbitrary-value`.

## 0.1.2 (2026-03-14)

- **no-contradicting-variants**: Fix false positives for variants that target different elements —
  pseudo-elements (`after:`, `before:`, `file:`, `placeholder:`), child/descendant selectors (`*:`,
  `**:`), and arbitrary selectors (`[&>svg]:`, `[&_div]:`).
- Remove unused `tailwind-api.ts` module.

## 0.1.1 (2026-03-14)

- Renamed package from `oxlint-plugin-tailwindcss` to `oxlint-tailwindcss`.

## 0.1.0 (2026-03-13)

Initial release with 21 Tailwind CSS v4 linting rules for oxlint.

### Correctness Rules

- **no-unknown-classes** — Flags classes not defined in the Tailwind design system, with typo
  suggestions via Levenshtein distance.
- **no-duplicate-classes** — Detects and auto-fixes duplicate classes within class strings.
- **no-conflicting-classes** — Warns when two classes affect the same CSS properties.
- **no-deprecated-classes** — Flags deprecated Tailwind v4 classes (`flex-grow` → `grow`, etc.) with
  auto-fix.
- **no-unnecessary-whitespace** — Normalizes extra spaces in class strings.
- **no-dark-without-light** — Requires a base utility when using `dark:` variant on the same
  element.

### Style Rules

- **enforce-sort-order** — Sorts classes according to Tailwind's official order with auto-fix.
- **enforce-canonical** — Rewrites non-canonical forms to their canonical equivalents (e.g., `-m-0`
  → `m-0`).
- **enforce-shorthand** — Suggests shorthand classes when all axes share the same value
  (`mt-2 mr-2 mb-2 ml-2` → `m-2`).
- **enforce-logical** — Suggests logical properties for RTL/LTR support (`ml-4` → `ms-4`).
- **enforce-consistent-important-position** — Enforces consistent `!` position: prefix
  (`!font-bold`) or suffix (`font-bold!`). Auto-fix.
- **enforce-negative-arbitrary-values** — Moves negative outside brackets inside: `-top-[5px]` →
  `top-[-5px]`. Auto-fix.
- **enforce-consistent-variable-syntax** — Enforces v4 shorthand `bg-(--var)` or explicit
  `bg-[var(--var)]`. Auto-fix.
- **consistent-variant-order** — Enforces variant order: responsive before state (`hover:sm:flex` →
  `sm:hover:flex`). Auto-fix.
- **no-unnecessary-arbitrary-value** — Replaces arbitrary values with named equivalents when
  available (`h-[auto]` → `h-auto`). Auto-fix.

### Complexity Rules

- **max-class-count** — Warns when an element exceeds the class count limit (default: 20).
- **enforce-consistent-line-wrapping** — Warns when a class string exceeds the print width (default:
  80).

### Restriction Rules

- **no-restricted-classes** — Blocks specific classes by name or regex pattern.
- **no-arbitrary-value** — Prohibits arbitrary values (`w-[200px]`) to enforce design system usage.
- **no-hardcoded-colors** — Flags hardcoded color values like `bg-[#ff5733]` or `text-[rgb()]`.
- **no-contradicting-variants** — Detects redundant variant classes (`flex dark:flex`).

### Features

- Synchronous design system loading via `execFileSync` — no async overhead in the lint loop.
- Auto-detection of Tailwind CSS entry point (walks up from CWD).
- Supports JSX attributes, `cn()`/`clsx()`/`cva()`/`twMerge()`/`tv()` calls, and `tw` tagged
  templates.

- Graceful degradation — rules that need the design system return no errors if it can't load.
