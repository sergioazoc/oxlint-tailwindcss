import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { assertFreshDist, DIST_CJS } from './helpers/dist'

// A file with no classes must not load the design system (#265): on a cold
// cache that costs seconds, for nothing. The extractor's visitors run on every
// call and variable of the file, so a rule that loads it before looking at what
// was extracted pays for `fetch('/x')`. Every rule runs alone here, with the
// options that make a DS-optional one consult the design system, and an empty
// cache dir afterwards is the proof that nothing was loaded.

const ROOT = resolve(__dirname, '../..')
const IS_WINDOWS = process.platform === 'win32'
const OXLINT = resolve(ROOT, 'node_modules/.bin', IS_WINDOWS ? 'oxlint.cmd' : 'oxlint')
const ENTRY = resolve(ROOT, 'tests/fixtures/default.css').split('\\').join('/')

const RULES = Object.keys(
  (createRequire(__filename)(DIST_CJS) as { rules: Record<string, unknown> }).rules,
)

const OPTIONS: Record<string, unknown> = {
  'enforce-consistent-line-wrapping': { wrapLines: 'all' },
  'no-arbitrary-value': { allowVariables: 'runtime' },
  'no-borrowed-component-styles': { components: ['Button.tsx'] },
  'no-restricted-classes': { classes: ['float-left'] },
}

// Every node type the extractor visits, none of them holding a class.
const NO_CLASSES = `export const f = () => fetch('/x')
export const label = \`hello \${f.name}\`
export const q = gql\`query { me }\`
export const A = () => <a href="/x" className={cn(f.name)}>{label}</a>
`

let DIR: string

beforeAll(() => {
  assertFreshDist()
  DIR = mkdtempSync(join(tmpdir(), 'oxtw-no-classes-'))
  writeFileSync(join(DIR, 'none.tsx'), NO_CLASSES)
  writeFileSync(join(DIR, 'some.tsx'), 'export const A = () => <a className="mt-2 mb-2" />\n')
  writeFileSync(
    join(DIR, 'Button.tsx'),
    'export const Button = () => <button className="rounded-md bg-red-500 px-4 text-white" />\n',
  )
})

afterAll(() => {
  if (DIR) rmSync(DIR, { recursive: true, force: true })
})

/** Lints one file with one rule on a cold cache; what it left in the cache dir. */
function lint(rule: string, file: string): { output: string; cached: string[] } {
  const cache = join(DIR, `cache-${rule}-${file}`)
  const options = OPTIONS[rule]
  writeFileSync(
    join(DIR, '.oxlintrc.json'),
    JSON.stringify({
      categories: { correctness: 'off' },
      jsPlugins: [DIST_CJS.split('\\').join('/')],
      settings: { tailwindcss: { entryPoint: ENTRY } },
      rules: { [`tailwindcss/${rule}`]: options ? ['error', options] : 'error' },
    }),
  )
  let output: string
  try {
    output = execFileSync(OXLINT, ['-f', 'json', file], {
      cwd: DIR,
      encoding: 'utf8',
      timeout: 120_000,
      shell: IS_WINDOWS,
      env: { ...process.env, OXLINT_TAILWINDCSS_CACHE_DIR: cache },
    })
  } catch (error: unknown) {
    const err = error as { status?: number; stdout?: string; stderr?: string }
    if (err.status !== 1 || typeof err.stdout !== 'string')
      throw new Error(`oxlint exited ${err.status}: ${err.stdout ?? ''}${err.stderr ?? ''}`)
    output = err.stdout
  }
  return { output, cached: existsSync(cache) ? readdirSync(cache) : [] }
}

describe('E2E: a file with no classes loads no design system (#265)', () => {
  it.each(RULES)('%s', (rule) => {
    const { output, cached } = lint(rule, 'none.tsx')
    expect((JSON.parse(output) as { diagnostics: unknown[] }).diagnostics).toEqual([])
    expect(cached).toEqual([])
  })

  it('a file with classes does load it (the cache dir is the right place to look)', () => {
    const { output, cached } = lint('enforce-shorthand', 'some.tsx')
    expect(output).toContain('my-2')
    expect(cached.some((name) => name.endsWith('.json'))).toBe(true)
  })
})
