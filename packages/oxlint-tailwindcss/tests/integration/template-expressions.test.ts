/**
 * Classes inside the `${}` of a template literal (#259).
 *
 * `` className={`flex ${ok ? "bg-green-500" : "bg-brand"}`} `` holds three
 * classes, but the extractor read only the quasis, so no rule saw the two in
 * the conditional, while the same conditional outside a template was checked.
 * Each expression is now read like an operand of a `+` concatenation
 * (`concatenation.test.ts`): glued to a quasi that doesn't end (or start) with
 * whitespace, or to an adjacent expression, so complete classes are linted and
 * glued fragments are left byte for byte. Every piece of such a template is
 * `partial`: the relational rules don't judge a piece on its own.
 */

import { resolve } from 'node:path'
import { afterAll, beforeAll, describe } from 'vitest'
import { getLoadedDesignSystem, resetDesignSystem } from '../../src/design-system/loader'
import { makeFixtureRunner } from '../utils/with-fixture'
import { enforceLogical } from '../../src/rules/enforce-logical'
import { enforceShorthand } from '../../src/rules/enforce-shorthand'
import { enforceSortOrder } from '../../src/rules/enforce-sort-order'
import { noContradictingVariants } from '../../src/rules/no-contradicting-variants'
import { noDarkWithoutLight } from '../../src/rules/no-dark-without-light'
import { noDefaultPalette } from '../../src/rules/no-default-palette'
import { noDuplicateClasses } from '../../src/rules/no-duplicate-classes'
import { noDynamicClasses } from '../../src/rules/no-dynamic-classes'
import { noUnknownClasses } from '../../src/rules/no-unknown-classes'
import { noUnnecessaryWhitespace } from '../../src/rules/no-unnecessary-whitespace'

const DEFAULT_FIXTURE = resolve(__dirname, '../fixtures/default.css')
const CUSTOM_FIXTURE = resolve(__dirname, '../fixtures/custom-theme.css')

const div = (template: string) => `<div className={\`${template}\`} />`
const unknown = { messageId: 'unknownWithSuggestion' }

describe('classes inside ${} of a template literal (#259)', () => {
  describe('no-default-palette: the issue', () => {
    const run = makeFixtureRunner(CUSTOM_FIXTURE)
    beforeAll(() => {
      resetDesignSystem()
      getLoadedDesignSystem(CUSTOM_FIXTURE)
    })
    afterAll(() => {
      resetDesignSystem()
    })

    run('no-default-palette', noDefaultPalette, {
      valid: [{ code: div('flex ${ok ? "bg-brand" : "text-brand-light"}'), filename: 'a.tsx' }],
      invalid: [
        {
          code: div('flex ${ok ? "bg-green-500" : "bg-brand"}'),
          filename: 'a.tsx',
          errors: [{ messageId: 'defaultPalette' }],
        },
        {
          code: div('flex ${"bg-blue-500"}'),
          filename: 'a.tsx',
          errors: [{ messageId: 'defaultPalette' }],
        },
      ],
    })
  })

  describe('with the default theme', () => {
    const run = makeFixtureRunner(DEFAULT_FIXTURE)
    beforeAll(() => {
      resetDesignSystem()
      getLoadedDesignSystem(DEFAULT_FIXTURE)
    })
    afterAll(() => {
      resetDesignSystem()
    })

    run('no-unknown-classes', noUnknownClasses, {
      valid: [
        { code: div('flex ${ok ? "items-center" : ""}'), filename: 'a.tsx' },
        // Glued fragments are not classes of their own.
        { code: div('bg-${ok ? "red" : "blue"}-500 p-4'), filename: 'a.tsx' },
        { code: div('${big ? "p" : "m"}-4'), filename: 'a.tsx' },
        // A call inside is its own CallExpression, extracted once.
        { code: div('flex ${cn("items-center")}'), filename: 'a.tsx' },
      ],
      invalid: [
        { code: div('flex ${ok ? "itms-center" : ""}'), filename: 'a.tsx', errors: [unknown] },
        { code: div('flex ${ok && "itms-center"}'), filename: 'a.tsx', errors: [unknown] },
        { code: div('flex ${v ?? "itms-center"}'), filename: 'a.tsx', errors: [unknown] },
        { code: div('flex ${"itms-center"}'), filename: 'a.tsx', errors: [unknown] },
        { code: div('flex ${{ a: "itms-center" }[v]}'), filename: 'a.tsx', errors: [unknown] },
        {
          code: div('flex ${`itms-center ${ok ? "justfy-center" : ""}`}'),
          filename: 'a.tsx',
          errors: [unknown, unknown],
        },
        // Whatever reaches the template: a merge call, a tag, a variable.
        {
          code: 'cn(`flex ${ok ? "itms-center" : ""}`)',
          filename: 'a.tsx',
          errors: [unknown],
        },
        { code: 'tw`flex ${ok ? "itms-center" : ""}`', filename: 'a.tsx', errors: [unknown] },
        {
          code: 'const className = `flex ${ok ? "itms-center" : ""}`',
          filename: 'a.tsx',
          errors: [unknown],
        },
        // The complete classes of a string glued at one end are still read.
        { code: div('bg-${ok ? "red itms-center" : ""}'), filename: 'a.tsx', errors: [unknown] },
        // TypeScript assertions wrap the same value.
        {
          code: '<div className={ok ? ("itms-center" as string) : ""} />',
          filename: 'a.tsx',
          errors: [unknown],
        },
        {
          code: 'cn(ok && ("itms-center" satisfies string))',
          filename: 'a.tsx',
          errors: [unknown],
        },
        { code: 'cn(["itms-center"] as string[])', filename: 'a.tsx', errors: [unknown] },
      ],
    })

    const dynamic = (className: string) => ({ messageId: 'dynamicClass', data: { className } })

    run('no-dynamic-classes', noDynamicClasses, {
      valid: [
        { code: div('flex ${ok ? "p-4" : ""}'), filename: 'a.tsx' },
        { code: div('${ok ? "p-4 " : ""}flex'), filename: 'a.tsx' },
        { code: div('${ok ? "p-4" : ""} flex'), filename: 'a.tsx' },
      ],
      invalid: [
        {
          // Reported once, from the quasi that starts it.
          code: div('bg-${ok ? "red" : "blue"}-500 p-4'),
          filename: 'a.tsx',
          errors: [dynamic('bg-${ok ? "red" : "blue"}-500')],
        },
        {
          code: div('${big ? "p" : "m"}-${size}'),
          filename: 'a.tsx',
          errors: [dynamic('p-${size}'), dynamic('m-${size}')],
        },
        {
          code: div('${ok ? "flex bg" : "text"}-red-500'),
          filename: 'a.tsx',
          errors: [dynamic('bg-red-500'), dynamic('text-red-500')],
        },
      ],
    })

    run('no-duplicate-classes', noDuplicateClasses, {
      valid: [],
      invalid: [
        {
          code: div('flex ${ok ? "p-4 p-4" : ""}'),
          filename: 'a.tsx',
          errors: 1,
          output: div('flex ${ok ? "p-4" : ""}'),
        },
        {
          // The space that separates `flex` from the conditional stays.
          code: div('flex${ok ? " p-4 p-4" : ""}'),
          filename: 'a.tsx',
          errors: 1,
          output: div('flex${ok ? " p-4" : ""}'),
        },
        {
          code: div('flex ${ok ? "p-4 p-4 " : ""}mt-2'),
          filename: 'a.tsx',
          errors: 1,
          output: div('flex ${ok ? "p-4 " : ""}mt-2'),
        },
        {
          // The fragment glued to the quasi stays exactly where it is.
          code: div('text-${ok ? "red-500 p-4 p-4" : "blue"} mt-2'),
          filename: 'a.tsx',
          errors: 1,
          output: div('text-${ok ? "red-500 p-4" : "blue"} mt-2'),
        },
      ],
    })

    run('enforce-sort-order', enforceSortOrder, {
      valid: [],
      invalid: [
        {
          code: div('flex ${ok ? "p-4 flex" : ""}'),
          filename: 'a.tsx',
          errors: 1,
          output: div('flex ${ok ? "flex p-4" : ""}'),
        },
      ],
    })

    run('enforce-shorthand', enforceShorthand, {
      valid: [
        // `h-4` is glued to `${c}`: a fragment, not a class to fold.
        { code: div('${ok ? "w-4 h-4" : ""}${c}'), filename: 'a.tsx' },
      ],
      invalid: [
        {
          code: div('flex ${ok ? "w-4 h-4" : ""}'),
          filename: 'a.tsx',
          errors: 1,
          output: div('flex ${ok ? "size-4" : ""}'),
        },
      ],
    })

    run('enforce-logical', enforceLogical, {
      valid: [],
      invalid: [
        {
          code: div('${ok ? "ml-2 text" : ""}-${c}'),
          filename: 'a.tsx',
          errors: 1,
          output: div('${ok ? "ms-2 text" : ""}-${c}'),
        },
      ],
    })

    run('no-unnecessary-whitespace', noUnnecessaryWhitespace, {
      valid: [
        // Each of these spaces separates two classes.
        { code: div('flex${ok ? " p-4" : ""}'), filename: 'a.tsx' },
        { code: div('${ok ? "p-4 " : ""}flex'), filename: 'a.tsx' },
        { code: div('${a}${ok ? " p-4 " : ""}${b}'), filename: 'a.tsx' },
      ],
      invalid: [
        {
          code: div('flex ${ok ? "  p-4  " : ""} mt-2'),
          filename: 'a.tsx',
          errors: 1,
          output: div('flex ${ok ? "p-4" : ""} mt-2'),
        },
      ],
    })

    run('no-dark-without-light', noDarkWithoutLight, {
      valid: [
        // The light base is in another piece of the same class list.
        { code: div('bg-white ${dark ? "dark:bg-black" : ""}'), filename: 'a.tsx' },
        { code: div('dark:bg-black ${light}'), filename: 'a.tsx' },
        {
          code: '<div className={"bg-white " + (dark ? "dark:bg-black" : "")} />',
          filename: 'a.tsx',
        },
      ],
      invalid: [
        {
          code: '<div className={dark ? "dark:bg-black" : "bg-white"} />',
          filename: 'a.tsx',
          errors: 1,
        },
      ],
    })

    run('no-contradicting-variants', noContradictingVariants, {
      valid: [
        // `${extra}` may hold `hidden`, which makes `md:flex` load-bearing.
        { code: div('flex md:flex ${extra}'), filename: 'a.tsx' },
      ],
      invalid: [{ code: div('flex md:flex'), filename: 'a.tsx', errors: 1 }],
    })
  })
})
