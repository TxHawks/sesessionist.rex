// The filter of every list (src/catalog/filter.ts): which characters of a row's name and path are marked as what matched.
// Which rows it finds, and in which order, is in catalog-rank.test.ts, and the marks on a screen are in home-ui.test.ts,
// history-ui.test.ts, draft-ui.test.ts, worktree-ui.test.ts and branches-ui.test.ts. What it finds on the folder screen is in
// folders-elsewhere.test.ts and folders-paths.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import { matchFilter } from "../../src/catalog/filter.ts"

/** The text with the characters at the offsets in brackets. Each offset has to be where a character starts, as it's drawn. */
function inBrackets(text: string, offsets: Set<number>): string {
  const characters = [...new Intl.Segmenter("en").segment(text)]
  assert.deepEqual([...offsets].filter((offset) => !characters.some(({ index }) => index === offset)), [], text)
  return characters.map(({ segment, index }) => offsets.has(index) ? `[${segment}]` : segment).join("").replaceAll("][", "")
}

/** The name, and the path if the row has one, with what's marked in brackets. */
function marked(query: string, name: string, path?: string): string[] {
  const match = matchFilter(query, name, path)
  assert.ok(match, `${query} doesn't find ${name}`)
  return [inBrackets(name, match.inName), ...(path === undefined ? [] : [inBrackets(path, match.inPath)])]
}

test("what's typed is marked, with its slashes and dots; what it skips isn't, nor the space that says so", () => {
  const cases: [query: string, name: string, path: string | undefined, ...expected: string[]][] = [
    ["web log", "web-login", undefined, "[web]-[log]in"],
    ["web log", "web log", undefined, "[web] [log]"],
    ["ses.rex", "sesessionist.rex", undefined, "[ses]essionist[.rex]"],
    ["v1.2", "v1.2", undefined, "[v1.2]"],
    ["fix/pi", "fix/picker", undefined, "[fix/pi]cker"],
    ["x/r.ts", "x/y/rex.tar.ts", undefined, "[x]/y[/r]ex.tar[.ts]"],
    ["mo/fo", "bo", "/homo/x/fo", "bo", "/ho[mo]/x[/fo]"],
    ["/.con x", "x", "/u/.config", "[x]", "/u[/.con]fig"],
  ]
  for (const [query, name, path, ...expected] of cases) assert.deepEqual(marked(query, name, path), expected, query)
})

test("of several ways to match, the one with the most in the row's name is marked", () => {
  const cases: [query: string, name: string, path: string, ...expected: string[]][] = [
    ["rex", "prerex", "/u/rex", "pre[rex]", "/u/rex"], // though the folder has it at a word's start
    ["log", "login-web", "/u/login-web", "[log]in-web", "/u/login-web"],
    ["web log", "weblog", "/u/web/x", "[weblog]", "/u/web/x"],
    ["code rex", "rex", "/u/code/rex", "[rex]", "/u/[code]/rex"],
    ["code/r", "rex", "/u/code/rex", "[r]ex", "/u/[code]/rex"],
    ["a b c", "b", "/a/b/c", "b", "/[a]/[b]/[c]"],
    ["a b", "a-b", "/a/a-b/x", "[a]-[b]", "/a/a-b/x"],
    [".", "app.js", "/u/app.js", "app[.]js", "/u/app.js"],
  ]
  for (const [query, name, path, ...expected] of cases) assert.deepEqual(marked(query, name, path), expected, query)
})

test("of ways with as much in the name, the one at word starts is marked, and of those the first", () => {
  const cases: [query: string, name: string, expected: string][] = [
    ["re", "create sample rex", "create sample [re]x"],
    ["web log", "cobweb web-log", "cobweb [web]-[log]"],
    ["web log", "cobweb web-blog", "cobweb [web]-b[log]"], // as many of them as can be
    ["rex", "my rex rex", "my [rex] rex"],
    ["pi", "api api", "a[pi] api"],
    ["a b", "a a b b", "[a] a [b] b"],
    ["x.t", "x.tar.ts", "[x.t]ar.ts"],
    ["/r", "x/rex/rex", "x[/r]ex/rex"],
    ["/rex", "rex/rex", "[rex]/rex"], // a slash isn't more of the name
  ]
  for (const [query, name, expected] of cases) assert.deepEqual(marked(query, name), [expected], query)
  assert.deepEqual(marked("code/", "rex", "/u/code/rex"), ["rex", "/u/[code/]rex"])
  assert.deepEqual(marked("re", "x", "/re/create/re"), ["x", "/re/create/[re]"], "where a filter without a slash can end")
  assert.deepEqual(marked("/rex", "rex/rex", "/u/x"), ["[rex]/rex", "/u/x"])
})

test("marks are on the right characters after accents, icons, and letters whose length changes with their case", () => {
  const cases: [query: string, name: string, path: string | undefined, ...expected: string[]][] = [
    ["cafe r", "\u{f0493} Café rex", undefined, "\u{f0493} [Café] [r]ex"],
    ["cafe-r", "CAFE\u0301-rex", undefined, "[CAFE\u0301-r]ex"],
    ["é r", "cafe\u0301 rex", undefined, "caf[e\u0301] [r]ex"],
    ["zmir.r", "İİzmir.rex", undefined, "İİ[zmir.r]ex"],
    ["i/r", "x", "/İ/rex", "x", "/[İ/r]ex"],
    ["fe/r", "☀️rex", "/🎉 cafe\u0301/rex", "☀️[r]ex", "/🎉 ca[fe\u0301]/rex"],
    ["re", "👩‍💻 日本 rex", undefined, "👩‍💻 日本 [re]x"],
    ["1", "1️⃣ rex1", undefined, "1️⃣ rex[1]"],
  ]
  for (const [query, name, path, ...expected] of cases) assert.deepEqual(marked(query, name, path), expected, query)
})
