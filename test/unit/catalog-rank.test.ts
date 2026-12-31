// Covers A45 (searched fields), A47 (which characters are highlighted), A48 (a clipped
// path still matches), A52, A53 (D3) and A60's ranking.
import assert from "node:assert/strict"
import { test } from "node:test"
import { matchPositions, rankRows } from "../../src/catalog/rank.ts"
import type { Category, Row } from "../../src/catalog/rows.ts"

const GLYPHS: Record<Category, string> = { running: "\u{ebc8}", project: "\u{f0f8d}", preset: "\u{2c96}", adhoc: "\u{f017}" }

function row(category: Category, name: string, path?: string, extra: Partial<Row> = {}): Row {
  return {
    key: `${category}:${name}:${path}`, category, glyph: GLYPHS[category], name,
    selection: { kind: "running", session_id: name }, ...(path !== undefined && { path }), ...extra,
  }
}
const home = (rows: Row[], query: string) => rankRows(rows, query, { grouped: true }).map((item) => item.name)
const history = (rows: Row[], query: string) => rankRows(rows, query, { grouped: false }).map((item) => item.name)

test("re prefers rex to an interior match but keeps fuzzy matches", () => {
  const rows = ["a rope", "create sample project", "rex", "cli"].map((name) => row("running", name))
  assert.deepEqual(home(rows, "re"), ["rex", "create sample project", "a rope"])
})

test("literal name ties prefer sessions, then the catalog, then history", () => {
  const rows = [
    row("running", "a credit"),
    row("project", "\u{f0169} create sample project"), row("project", "\u{f0493} rex"),
    row("preset", "release"), row("adhoc", "recent"),
  ]
  assert.deepEqual(home(rows, "re"),
    ["a credit", "\u{f0493} rex", "\u{f0169} create sample project", "release", "recent"])
})

test("home ranks an exact name, then a fuzzy name, then a path", () => {
  const rows = [row("running", "000 archive", "/srv/api"), row("running", "a-p-i"), row("running", "API")]
  assert.deepEqual(home(rows, "api"), ["API", "a-p-i", "000 archive"])
})

test("an exact or fuzzy name in a later category beats a path match in an earlier one", () => {
  const rows = [row("running", "beta", "/srv/atlas"), row("project", "a-t-l-a-s"), row("preset", "Atlas")]
  assert.deepEqual(home(rows, "atlas"), ["Atlas", "a-t-l-a-s", "beta"])
  assert.deepEqual(home([row("running", "atlas tools"), row("preset", "Atlas")], "atlas"), ["Atlas", "atlas tools"])
})

test("Edit MRU ranks names, breaks ties by recency and restores recency when cleared", () => {
  const rows = [row("adhoc", "Newest", "/srv/api"), row("adhoc", "a-p-i"), row("adhoc", "API")]
  assert.deepEqual(history(rows, "api"), ["API", "a-p-i", "Newest"])
  assert.deepEqual(history(rows, ""), ["Newest", "a-p-i", "API"])

  const mixed = [row("adhoc", "api one"), row("project", "api two"), row("adhoc", "api three")]
  assert.deepEqual(history(mixed, "api"), ["api one", "api two", "api three"], "no category order in Edit MRU")
  assert.deepEqual(home(mixed, "api"), ["api two", "api one", "api three"])
})

test("any word start counts, and only letters and digits make a word", () => {
  const rows = ["prerex", "9rex", "érex", "prerex rex", "my_rex", "\u{f0493}rex"].map((name) => row("running", name))
  assert.deepEqual(home(rows, "rex"), ["prerex rex", "my_rex", "\u{f0493}rex", "prerex", "9rex", "érex"])
})

test("the glyph and the full path are searched; ID, action and reason are not", () => {
  const long = `/srv/${"a-long-shared-prefix/".repeat(6)}right-942`
  const rows = [
    row("running", "one", long),
    row("preset", "two", "/base", { presetId: "qq-preset", id: "qq-id", action: "qq-action", unavailable: "qq" }),
  ]
  assert.deepEqual(home(rows, "942"), ["one"])
  assert.deepEqual(home(rows, GLYPHS.preset), ["two"])
  assert.deepEqual(home(rows, "qq"), [])
})

test("space-separated terms must all match, each in the glyph and name or in the path", () => {
  const rows = [
    row("running", "Release notes"), row("adhoc", "Release", "/srv/atlas"), row("adhoc", "Other", "/srv/release"),
  ]
  assert.deepEqual(home(rows, `${GLYPHS.adhoc} Release`), ["Release"])
  assert.deepEqual(home(rows, "atlas release"), ["Release"])
  assert.deepEqual(home(rows, "notes rel"), ["Release notes"])
  assert.deepEqual(home(rows, `${GLYPHS.adhoc}rel`), ["Release"], "a term may run from the glyph into the name")
  assert.deepEqual(home(rows, "other/srv"), [], "but not from the name into the path")
})

test("path and glyph matches keep the given order after every name match", () => {
  const rows = [
    row("running", "zz", "/x/api"), row("running", "yy", "/api"), row("project", "xx", "/api/api"), row("adhoc", "a_p_i"),
  ]
  assert.deepEqual(home(rows, "api"), ["a_p_i", "zz", "yy", "xx"])
})

test("case counts for a term with a capital, and only for that term", () => {
  const rows = ["api tools", "API Tools", "API tools"].map((name) => row("running", name))
  assert.deepEqual(home(rows, "api"), ["api tools", "API Tools", "API tools"])
  assert.deepEqual(home(rows, "API"), ["API Tools", "API tools"])
  assert.deepEqual(home(rows, "API tools"), ["API Tools", "API tools"])
})

test("accents count only when the query has them", () => {
  const rows = ["café", "cafe", "Łódź"].map((name) => row("running", name))
  assert.deepEqual(home(rows, "cafe"), ["cafe", "café"])
  assert.deepEqual(home(rows, "café"), ["café"])
  assert.deepEqual(home(rows, "lodz"), ["Łódź"])
})

test("fzf operators are ordinary characters", () => {
  const rows = ["it's $HOME", "a|b", "its home"].map((name) => row("running", name))
  assert.deepEqual(home(rows, "'"), ["it's $HOME"])
  assert.deepEqual(home(rows, "|"), ["a|b"])
  assert.deepEqual(home(rows, "home$"), [])
  assert.deepEqual(home(rows, "!its"), [])
})

test("an unmatched query gives no rows, and the caller's list is never reordered", () => {
  const rows = [row("running", "a rope"), row("running", "rex")]
  assert.deepEqual(home(rows, "qqqq"), [])
  rankRows(rows, "re", { grouped: true })
  rankRows(rows, "", { grouped: true }).reverse()
  assert.deepEqual(rows.map((item) => item.name), ["a rope", "rex"])
})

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

test("the highlighted characters are the ones fzf would choose", () => {
  // Observed in fzf 0.76.
  const cases: [query: string, text: string, expected: string][] = [
    ["re", "create sample rex", "create sample [re]x"],
    ["sc", "rest source-code", "rest [s]ource-[c]ode"],
    ["dt", "database-tui", "[d]atabase-[t]ui"],
    ["nd", "nodeDir", "[n]ode[D]ir"],
    ["de", "docs code", "[d]ocs cod[e]"],
    ["nod", "node docs", "[nod]e docs"],
    ["rest", "rest tui", "[rest] tui"],
    ["pi", "api api", "a[pi] api"],
    ["ld", "config-release-node-config-docs", "config-re[l]ease-node-config-[d]ocs"],
    ["ic", "~/code/dir/src/instance", "~/code/dir/src/[i]nstan[c]e"],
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
