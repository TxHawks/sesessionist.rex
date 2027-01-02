// The filter of home and Edit MRU (src/catalog/rank.ts): what's searched, what matches, and in which order. Which rows there
// are without a filter is in catalog-rows.test.ts, and what the screens make of it in home-ui.test.ts and history-ui.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import { rankRows } from "../../src/catalog/rank.ts"
import { GLYPHS } from "../../src/catalog/rows.ts"
import type { Category, Row } from "../../src/catalog/rows.ts"

function row(category: Category, name: string, path?: string, extra: Partial<Row> = {}): Row {
  return {
    key: `${category}:${name}:${path}`, category, glyph: GLYPHS[category], name,
    selection: { kind: "running", session_id: name }, ...(path !== undefined && { path }), ...extra,
  }
}
/** A row for each folder, with the folder's name. */
const folders = (...paths: string[]) => paths.map((path) => row("project", path.slice(path.lastIndexOf("/") + 1), path))

const home = (rows: Row[], query: string) => rankRows(rows, query, { grouped: true }).map((item) => item.name)
const history = (rows: Row[], query: string) => rankRows(rows, query, { grouped: false }).map((item) => item.name)
/** The paths of the rows that the filter finds, on home and in the history alike. */
function found(rows: Row[], query: string): (string | undefined)[] {
  const [grouped, flat] = [true, false].map((grouped) => rankRows(rows, query, { grouped }).map(({ path }) => path).sort())
  assert.deepEqual(grouped, flat, query)
  return grouped!
}

// ---- What matches -------------------------------------------------------------

test("a filter finds what literally has its parts in order: a space goes to anything later, / to a later folder, . past a dot", () => {
  const code = ["/Users/u/code", "/Users/u/code/rex", "/Users/u/code/sesessionist.rex", "/opt/vscode"]
  const cases: [query: string, paths: string[], expected: string[]][] = [
    ["web log", ["/web-login", "/login-web"], ["/web-login"]],
    ["mo/bo", ["/homo/fo/bo", "/moho/fo/bo", "/homo/fo/abo"], ["/homo/fo/bo", "/moho/fo/bo"]],
    ["ses.rex", ["/sesessionist.rex", "/sesessionist-rex"], ["/sesessionist.rex"]],
    ["code", code, ["/Users/u/code", "/opt/vscode"]],
    ["code/", code, ["/Users/u/code", "/Users/u/code/rex", "/Users/u/code/sesessionist.rex", "/opt/vscode"]],
    ["code/r", code, ["/Users/u/code/rex"]],
    ["/rex", code, ["/Users/u/code/rex"]],
    ["sst", code, []],
  ]
  for (const [query, paths, expected] of cases) assert.deepEqual(found(folders(...paths), query), expected, query)
})

test("an early place that leads nowhere doesn't hide a later one that matches", () => {
  const cases: [query: string, path: string][] = [
    ["ses.rex", "/ses/ses.rex"], ["a.b", "/a.x.b"], ["/r.x", "/r1/r2.x"], ["co/re web", "/core/co/rest/re/web"], ["code", "/code/x/vscode"],
  ]
  for (const [query, path] of cases) assert.deepEqual(found(folders(path), query), [path], query)
})

test("without a slash, a filter ends in the row's name or its folder's own; words before that can be anywhere earlier", () => {
  const api = [row("project", "backend", "/Users/u/code/api")]
  for (const query of ["code api", "user u a", "back", "api end"]) assert.deepEqual(home(api, query), ["backend"], query)
  for (const query of ["code", "users", "api code", "end api"]) assert.deepEqual(home(api, query), [], query)
  for (const query of ["code/", "/users/", "u/c a", "code/backend"]) assert.deepEqual(home(api, query), ["backend"], query)
})

test("a name that only repeats its folder's isn't something later in it", () => {
  const rows = [row("running", "login-web", "/code/login-web"), row("running", "Login-Web", "/code/login-web/"), row("running", "login", "/code/my-web")]
  assert.deepEqual(home(rows, "web log"), ["login"])
  assert.deepEqual(home(rows, "log web"), ["login-web", "Login-Web"])
  assert.deepEqual(home(rows, "code web/log"), ["login-web", "Login-Web", "login"], "but a slash goes to it")
})

test("a slash at the start allows the first folder, and a dot after one is the first character of a name", () => {
  const rows = [row("running", "rex"), row("running", "my rex"), ...folders("/srv", "/srv/.config", "/srv/app.config")]
  assert.deepEqual(home(rows, "/rex"), ["rex"])
  assert.deepEqual(home(rows, "/srv"), ["srv", ".config", "app.config"])
  assert.deepEqual(home(rows, "/rv"), [])
  assert.deepEqual(home(rows, "/.config"), [".config"])
  assert.deepEqual(home(rows, "srv/.c"), [".config"])
  assert.deepEqual(home(rows, ".config"), [".config", "app.config"])
  assert.deepEqual(home(rows, "/app.c"), ["app.config"])
})

test("a row without a known path is found by its name only, and a slash in a name divides folders", () => {
  const rows = [row("running", "fix/picker"), row("running", "picker", "/fixes/x")]
  assert.deepEqual(home(rows, "fix"), ["fix/picker"])
  assert.deepEqual(home(rows, "fix/p"), ["fix/picker", "picker"])
  assert.deepEqual(home(rows, "/pick"), ["fix/picker", "picker"])
  assert.deepEqual(home(rows, "fix/ick"), [])
  assert.deepEqual(home(rows, "—"), [], "an unknown path isn't the — that stands for it")
})

test("spaces at the ends and repeated ones mean nothing", () => {
  const rows = folders("/a/web-login", "/a/blog")
  assert.deepEqual(home(rows, "  web   log "), ["web-login"])
  assert.deepEqual(home(rows, " /web "), ["web-login"])
  assert.deepEqual(home(rows, "  "), ["web-login", "blog"])
  // Another kind of space is a character like any other, as in a branch's name.
  const other = ["web", "web\u00a0", "web\u00a0log"].map((name) => row("running", name))
  assert.deepEqual(home(other, "web\u00a0"), ["web\u00a0", "web\u00a0log"])
  assert.deepEqual(home(other, "\u00a0"), ["web\u00a0", "web\u00a0log"])
})

test("capitals never count, and accents only in a part that's typed with one", () => {
  const rows = ["cafe-rex", "Café-Rex", "CAFE\u0301-rex", "Łódź", "İzmir"].map((name) => row("running", name))
  assert.deepEqual(home(rows, "cafe-rex"), ["cafe-rex", "Café-Rex", "CAFE\u0301-rex"])
  assert.deepEqual(home(rows, "CAFÉ-rex"), ["Café-Rex", "CAFE\u0301-rex"], "however the accent is written")
  assert.deepEqual(home(rows, "é rex"), ["Café-Rex", "CAFE\u0301-rex"])
  assert.deepEqual(home(rows, "lodz"), ["Łódź"])
  assert.deepEqual(home(rows, "izmir"), ["İzmir"])
  assert.deepEqual(home([row("running", "café/réx")], "café/rex"), ["café/réx"])
  // Some capitals have two small letters.
  const greek = ["ΟΣ", "οσ", "ος"]
  for (const query of greek) assert.deepEqual(home(greek.map((name) => row("running", name)), query), greek, query)
  assert.deepEqual(home([row("running", "STRAẞE"), row("running", "strase")], "straße"), ["STRAẞE"])
})

test("-, _ and the characters with a meaning in fzf's search are ordinary ones", () => {
  const rows = ["it's $HOME", "a|b", "its home", "my-app_x", "my app x"].map((name) => row("running", name))
  assert.deepEqual(home(rows, "'"), ["it's $HOME"])
  assert.deepEqual(home(rows, "|"), ["a|b"])
  assert.deepEqual(home(rows, "home$"), [])
  assert.deepEqual(home(rows, "!its"), [])
  assert.deepEqual(home(rows, "y-app_"), ["my-app_x"])
})

test("icons, the ID, the layout and what's said about a row aren't searched", () => {
  const rows = [
    row("preset", "\u{f0493} Two", "/base", { presetId: "qq-preset", id: "qq-id", action: "qq-action", unavailable: "qq" }),
    row("running", "☀️ one"),
  ]
  for (const query of [GLYPHS.preset, GLYPHS.running, "\u{f0493}", "☀", "qq"]) assert.deepEqual(home(rows, query), [], query)
  assert.deepEqual(home(rows, "/two"), ["\u{f0493} Two"], "the name starts after its icon")
  // An emoji can start with a digit or an arrow. A name of nothing else is found by its path.
  const icons = [
    "1️⃣ rex", "#️⃣ rex", "↔️ rex", "↗️ rex", "➡️ rex", "☀\u2002rex", "⬢ rex", "⭐ rex", "👩‍💻 rex", "🇩🇪 rex", "⁉️ rex", "🚀", "\u{f0493}",
  ]
  const marked = icons.map((name) => row("running", name, "/src"))
  for (const icon of ["1", "#", "↔", "↗", "➡", "☀", "\u2002", "⬢", "⭐", "👩", "💻", "🇩", "⁉", "🚀", "\u{f0493}"]) assert.deepEqual(home(marked, icon), [], icon)
  assert.deepEqual(home(marked, "/rex"), icons.slice(0, -2))
  assert.deepEqual(home(marked, "src/"), icons)
  // What can be text isn't an icon, such as any arrow that isn't an emoji: the whole name is found as it's written.
  const arrows = ["→", "↳", "↗", "⇢", "⌄", "➜", "➡", "⟶", "⤷", "⬅", "⭢", "⮕", "\u{1f852}"].map((arrow) => `${arrow} rex`)
  for (const name of ["1 rex", "#rex", "+1", "−1", "＋1", "±2", "\u00a0atlas", ...arrows]) {
    const bare = [...name].slice(1).join("").trim()
    assert.deepEqual(home([row("running", `${name} more`), row("adhoc", name), row("running", bare)], name), [name, `${name} more`], name)
    assert.equal(home([row("running", name), row("adhoc", bare)], bare)[0], bare, name)
  }
})

// ---- The order ----------------------------------------------------------------

test("a whole name comes first, then matches at the starts of words, then the others; on home, ties go by group", () => {
  const rows = [
    row("adhoc", "prerex"), row("adhoc", "my-rex"), row("project", "trex"), row("project", "rex tools"), row("adhoc", "Rex"),
  ]
  assert.deepEqual(home(rows, "rex"), ["Rex", "rex tools", "my-rex", "trex", "prerex"])
  assert.deepEqual(history(rows, "rex"), ["Rex", "my-rex", "rex tools", "prerex", "trex"])
})

test("only a whole name comes before the running sessions, however much the rest is used and however well it matches", () => {
  const used = (category: Category, name: string, frecency: number) => row(category, name, undefined, { frecency })
  const rows = [
    row("running", "trex"), row("running", "rex tools"), used("running", "prerex", 1),
    used("project", "rexes", 3), used("preset", "rex two", 2), row("adhoc", "Rex"),
  ]
  assert.deepEqual(home(rows, "rex"), ["Rex", "prerex", "rex tools", "trex", "rexes", "rex two"])
  assert.deepEqual(home([...rows, used("running", "rex", 0.5)], "rex").slice(0, 3), ["rex", "Rex", "prerex"])
})

test("of what isn't running, the highest frecency comes first after a whole name, whatever its group and however it matches", () => {
  const used = (category: Category, name: string, frecency: number) => row(category, name, undefined, { frecency })
  const rows = [
    row("project", "rex tools"), used("project", "prerex", 0.5), used("project", "my rex", 0.25), row("project", "trex"),
    used("adhoc", "trex two", 3), row("adhoc", "Rex"),
  ]
  for (const order of [home, history]) {
    assert.deepEqual(order(rows, "rex"), ["Rex", "trex two", "prerex", "my rex", "rex tools", "trex"])
    assert.deepEqual(order(rows, ""), rows.map(({ name }) => name), "without a filter, it changes nothing")
  }
})

test("matches with the same frecency are ordered as those without one", () => {
  const rows = [["adhoc", "my-rex"], ["project", "trex"], ["project", "rex tools"], ["preset", "rexes"]] as const
  const used = rows.map(([category, name]) => row(category, name, undefined, { frecency: 2 }))
  assert.deepEqual(home(used, "rex"), ["rex tools", "rexes", "my-rex", "trex"])
  assert.deepEqual(history(used, "rex"), ["my-rex", "rex tools", "rexes", "trex"])
})

test("in a group, matches that are as good keep the order that they have without a filter", () => {
  const rows = ["api zebra", "api", "old api", "api apple"].map((name) => row("running", name))
  assert.deepEqual(home(rows, "api"), ["api", "api zebra", "old api", "api apple"])
  assert.deepEqual(home(rows, ""), ["api zebra", "api", "old api", "api apple"])
})

test("a whole name counts without its icon, its capitals, and accents that weren't typed", () => {
  for (const [name, query] of [
    ["\u{f0493} rex", "rex"], ["1️⃣ Rex", "rex"], ["☀️ Café  Rex", "cafe rex "], ["fix/picker", "Fix/picker"], ["v1.2", "v1.2"], [".config", ".config"],
  ] as const) {
    assert.deepEqual(home([row("running", `${query.trim()} more`), row("adhoc", name)], query)[0], name, query)
  }
  // All of it has to be typed, as it's written.
  assert.deepEqual(home([row("running", "web-login one"), row("adhoc", "web-login")], "web login"), ["web-login one", "web-login"])
  assert.deepEqual(home([row("running", "cafe one"), row("adhoc", "café")], "cafe"), ["café", "cafe one"])
})

test("every part has to start a word, and any way to match that does so counts", () => {
  const order = (query: string, ...names: string[]) => home(names.map((name) => row("running", name)), query)
  assert.deepEqual(order("web log", "web-blog", "cobweb login", "web-login"), ["web-login", "web-blog", "cobweb login"])
  assert.deepEqual(order("rex", "prerex", "prerex rex"), ["prerex rex", "prerex"])
  assert.deepEqual(order("rex", "9rex", "érex", "e\u0301rex", "my_rex", "x/rex"), ["my_rex", "x/rex", "9rex", "érex", "e\u0301rex"])
  const rows = [row("running", "one", "/x/prerex"), row("running", "two", "/x/rex")]
  assert.deepEqual(home(rows, "rex"), ["two", "one"], "in a folder's name, too")
})

test("the caller's list is never reordered", () => {
  const rows = [row("running", "a rope"), row("running", "rope")]
  assert.deepEqual(home(rows, "rope"), ["rope", "a rope"])
  rankRows(rows, "", { grouped: true }).reverse()
  assert.deepEqual(rows.map((item) => item.name), ["a rope", "rope"])
})

test("a long filter of parts that are everywhere doesn't take forever", () => {
  const long = [row("running", "a".repeat(40), `/${"a/".repeat(100)}a`)]
  assert.deepEqual(home(long, `${"a ".repeat(30)}b`), [])
  assert.equal(home(long, `${"a/".repeat(30)}a`).length, 1)
})
