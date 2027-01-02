// The fuzzy matcher (src/folders/fuzzy.ts): which characters are highlighted. What the folder screen finds with it, and when, is
// in folders-elsewhere.test.ts and folders-paths.test.ts. The filter that comes first is in catalog-filter.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import { matchPositions } from "../../src/folders/fuzzy.ts"

/** The text with its matched characters in brackets. */
function marked(text: string, query: string): string | undefined {
  const offsets = matchPositions(text, query)
  if (offsets === undefined) return undefined
  let shown = ""
  let offset = 0
  for (const char of text) {
    shown += offsets.has(offset) ? `[${char}]` : char
    offset += char.length
  }
  return shown.replaceAll("][", "")
}

test("the highlighted characters start words where they can, and else are together; of equal matches it's the first", () => {
  const cases: [query: string, text: string, expected: string][] = [
    ["re", "create sample rex", "create sample [re]x"],
    ["sc", "rest source-code", "rest [s]ource-[c]ode"],
    ["dt", "database-tui", "[d]atabase-[t]ui"],
    ["nd", "nodeDir", "[n]ode[D]ir"],
    ["nod", "node docs", "[nod]e docs"],
    ["rest", "rest tui", "[rest] tui"],
    ["pi", "api api", "a[pi] api"],
  ]
  for (const [query, text, expected] of cases) assert.equal(marked(text, query), expected, query)
})

test("each word is highlighted, in any order; without one of them, nothing matches", () => {
  assert.equal(marked("release atlas", "atl  rel"), "[rel]ease [atl]as")
  assert.equal(marked("atlas", ""), "atlas")
  assert.equal(marked("atlas", "atl qq"), undefined)
})

test("capitals never count, and accents only if they're typed, in offsets of the original text", () => {
  assert.equal(marked("my API", "api"), "my [API]")
  assert.equal(marked("\u{f0493} Caf\u00e9", "cafe"), "\u{f0493} [Caf\u00e9]")
  assert.equal(marked("cafe caf\u00e9", "caf\u00e9"), "cafe [caf\u00e9]")
  assert.equal(marked("İzmir x", "x"), "İzmir [x]", "a letter that lowercases to two")
})
