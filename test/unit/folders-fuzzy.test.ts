// The fuzzy matcher (src/folders/fuzzy.ts): which characters are highlighted. What the folder screen finds with it is in
// folders-elsewhere.test.ts and folders-paths.test.ts. Home and Edit MRU have a strict filter: see catalog-rank.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import { matchPositions } from "../../src/folders/fuzzy.ts"

/** Each field with its matched characters in brackets. */
function marked(fields: string[], query: string): string[] | undefined {
  return matchPositions(fields, query)?.map((offsets, field) => {
    let text = ""
    let offset = 0
    for (const char of fields[field]!) {
      text += offsets.has(offset) ? `[${char}]` : char
      offset += char.length
    }
    return text.replaceAll("][", "")
  })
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
  for (const [query, text, expected] of cases) assert.deepEqual(marked([text], query), [expected], query)
})

test("each term is highlighted in the first field it matches", () => {
  assert.deepEqual(marked(["release atlas", "/srv/release"], "rel"), ["[rel]ease atlas", "/srv/release"])
  assert.deepEqual(marked(["atlas", "/srv/release"], "rel  atl"), ["[atl]as", "/srv/[rel]ease"])
  assert.deepEqual(marked(["atlas", "/srv"], ""), ["atlas", "/srv"])
  assert.equal(marked(["atlas", "/srv"], "atl qq"), undefined)
})

test("highlighting follows the filter's rules for case and accents, in offsets of the original text", () => {
  assert.deepEqual(marked(["api API"], "API"), ["api [API]"])
  assert.deepEqual(marked(["\u{f0493} Caf\u00e9"], "cafe"), ["\u{f0493} [Caf\u00e9]"])
  assert.deepEqual(marked(["İzmir x"], "x"), ["İzmir [x]"], "a letter that lowercases to two")
})
