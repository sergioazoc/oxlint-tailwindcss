import { resolve } from 'node:path'
import { RuleTester } from 'oxlint/plugins-dev'
import { noDarkWithoutLight } from '../../src/rules/no-dark-without-light'
import { noDuplicateClasses } from '../../src/rules/no-duplicate-classes'
import { noRestrictedClasses } from '../../src/rules/no-restricted-classes'
import { noUnknownClasses } from '../../src/rules/no-unknown-classes'
import { makeFixtureRunner } from '../utils/with-fixture'

/**
 * Astro's `class:list`: a clsx-style value (strings, nested arrays, objects whose
 * KEYS are classes). oxlint doesn't hand plugins Astro markup yet; TSX parses the
 * same attribute, a `JSXNamespacedName`. `no-restricted-classes` shows exactly
 * what is extracted.
 */
const filename = 'test.tsx'
const options = [{ classes: ['bg-red-500'] }]
const errors = [{ messageId: 'restricted' as const }]
const hit = (code: string) => ({ code, filename, options, errors })
const miss = (code: string) => ({ code, filename, options })

new RuleTester().run('class:list extraction', noRestrictedClasses, {
  valid: [
    miss('<div class:list={{ "p-4": "bg-red-500" }} />'),
    miss('<div class:list={["p-4", on]} />'),
    // Solid's class directives toggle one class; they hold no class list.
    miss('<div class:active="bg-red-500" />'),
    {
      ...miss('<div class:active="bg-red-500" />'),
      settings: { tailwindcss: { attributePatterns: ['class'] } },
    },
    {
      ...miss('<div class:list={["bg-red-500"]} />'),
      settings: { tailwindcss: { exclude: { attributes: ['class:list'] } } },
    },
    // `className` objects keep their meaning: the values are classes.
    miss('<div className={{ "bg-red-500": on }} />'),
  ],
  invalid: [
    hit('<div class:list="p-4 bg-red-500" />'),
    hit('<div class:list={"bg-red-500"} />'),
    hit('<div class:list={["p-4", on && "bg-red-500"]} />'),
    hit('<div class:list={["p-4", ["flex", on ? "bg-red-500" : "grid"]]} />'),
    hit('<div class:list={{ "p-4 bg-red-500": on }} />'),
    hit('<div class:list={["p-4", { "bg-red-500": on }]} />'),
    // A `cn()` inside is read once, by its own visitor.
    hit('<div class:list={[cn("bg-red-500")]} />'),
    hit('<div className={{ root: "bg-red-500" }} />'),
  ],
})

new RuleTester().run('class:list fixes', noDuplicateClasses, {
  valid: [],
  invalid: [
    {
      code: '<div title="Título" class:list={["flex flex", { "p-4 p-4": on }]} />',
      output: '<div title="Título" class:list={["flex", { "p-4": on }]} />',
      filename,
      errors: 2,
    },
  ],
})

// Every entry, and `class` beside it, lands on the same element: no string in a
// `class:list` is the final list, so the relational rules never judge one alone.
new RuleTester().run('class:list is never the final class list', noDarkWithoutLight, {
  valid: [
    { code: '<div class:list={["bg-white", "dark:bg-black"]} />', filename },
    { code: '<div class="bg-white" class:list="dark:bg-black" />', filename },
  ],
  invalid: [
    {
      code: '<div class="dark:bg-black" />',
      filename,
      errors: [{ messageId: 'missingBase' }],
    },
  ],
})

makeFixtureRunner(resolve(__dirname, '../fixtures/default.css'))(
  'class:list with the design system',
  noUnknownClasses,
  {
    valid: [{ code: '<div class:list={["p-4", { "flex": on }]} />', filename }],
    invalid: [{ code: '<div class:list={["p-4", on && "itms-center"]} />', filename, errors: 1 }],
  },
)
