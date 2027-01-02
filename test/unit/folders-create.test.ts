// The folder finder: the new folder a typed text would make (only the last part can be new, and createDirectory gets a
// reviewed parent), whole names that go in at once, and what Tab writes out. Temporary directories only.
import assert from "node:assert/strict"
import { existsSync, readdirSync, renameSync, rmdirSync, symlinkSync } from "node:fs"
import { test } from "node:test"
import { expand } from "../../src/folders/finder.ts"
import type { Creation, Search } from "../../src/folders/finder.ts"
import { createDirectory } from "../../src/launch/paths.ts"
import { scratch, shown } from "../support/folders.ts"

function made({ creation }: Search): { folder: string; name: string; likely: boolean } {
  assert.equal(creation?.state, "new")
  const { folder, name, likely } = creation as Creation & { state: "new" }
  return { folder, name, likely }
}

// --- Where a new folder goes

test("a name makes a folder here; the folders before the last part may be short", (t) => {
  const { home, at, make, finder } = scratch(t)
  make("ai-foo/gogo/ohoh/")
  const { search } = finder()
  assert.deepEqual(made(search({ folder: home, text: " new one " })), { folder: home, name: "new one", likely: true })
  assert.deepEqual(made(search({ folder: home, text: "ai-/gg/oo/new" })), { folder: at("ai-foo/gogo/ohoh"), name: "new", likely: true })
  assert.deepEqual(made(search({ folder: home, text: "foo/new" })), { folder: at("ai-foo"), name: "new", likely: true })
  assert.deepEqual(made(search({ folder: at("ai-foo"), text: "~/new" })), { folder: home, name: "new", likely: true })
  assert.deepEqual(made(search({ folder: at("ai-foo"), text: "../new" })), { folder: home, name: "new", likely: true })
  assert.deepEqual(readdirSync(home), ["ai-foo"], "nothing is made by looking")
})

test("createDirectory takes the row that comes with it, unless the parent was replaced since", (t) => {
  const { home, at, make, finder } = scratch(t)
  make("code/vex/")
  const { search } = finder()
  const row = (text: string) => (search({ folder: home, text }).creation as Creation & { state: "new" }).row
  const created = createDirectory(row("co/v/new"))
  assert.ok(created.ok)
  assert.equal(created.path, at("code/vex/new"))
  assert.deepEqual(shown(search({ folder: home, text: "co/v/new" })), ["code/vex/new"], "it's found at once")

  const reviewed = row("co/v/other")
  renameSync(at("code/vex"), at("code/old"))
  make("code/vex/")
  assert.equal(createDirectory(reviewed).ok, false)
  // The folder that the user is in is gone.
  const gone = finder().search({ folder: at("gone"), text: "new" }).creation as Creation & { state: "new" }
  assert.deepEqual(createDirectory(gone.row), { ok: false, reason: `No such file or directory: ${at("gone")}/` })
})

test("there's no new folder if it's there already, or its name is missing", (t) => {
  const { home, at, make, finder } = scratch(t)
  make("code/Vex/", "code/file")
  symlinkSync("nowhere", at("code/broken"))
  const { search } = finder()
  const creation = (text: string) => search({ folder: home, text }).creation
  assert.deepEqual(creation("co/vex"), { state: "exists", folder: at("code"), name: "Vex" })
  assert.deepEqual(creation("code"), { state: "exists", folder: home, name: "code" })
  assert.deepEqual(creation("code/file"), { state: "exists", folder: at("code"), name: "file" })
  assert.deepEqual(creation("code/broken"), { state: "exists", folder: at("code"), name: "broken" })
  assert.deepEqual(creation("code/broken/"), { state: "nowhere", typed: "code/broken", name: "" })
  assert.deepEqual(creation("code/file/child"), { state: "nowhere", typed: "code/file", name: "child" })
  assert.deepEqual(creation("gone/child"), { state: "nowhere", typed: "gone", name: "child" })
  assert.deepEqual(creation("co/v/"), { state: "unnamed", folder: at("code/Vex"), name: "" })
  for (const text of ["", "~", "..", "code/..", "."]) assert.equal(creation(text), undefined, text)
})

test("no folder that only a bit from the middle of a word leads to is one to create in", async (t) => {
  const { home, at, make, zoxide, finder } = scratch(t)
  make("code/vex/fe/", "code/my-app/", "far/away/wex/exam/", "notes/")
  zoxide([at("far/away/wex"), at("far/away/wex/exam")])
  const { search, look } = finder()
  const folder = at("code")
  // The two names are there apart, as typed: No `ex` folder to create `new` in.
  assert.deepEqual(search({ folder, text: "ex/new" }).creation, { state: "nowhere", typed: "ex", name: "new" })
  assert.deepEqual(search({ folder, text: "My-/zz/New" }).creation, { state: "nowhere", typed: "My-/zz", name: "New" })
  assert.deepEqual(search({ folder, text: "~/zz/new" }).creation, { state: "nowhere", typed: "~/zz", name: "new" })
  assert.deepEqual(search({ folder, text: "zz/" }).creation, { state: "nowhere", typed: "zz", name: "" })
  assert.equal(search({ folder, text: "ex/fe/new" }).creation?.state, "nowhere", "nor if it's a part before that")
  assert.deepEqual(shown(search({ folder, text: "ex" })), ["vex"], "it's still found")
  assert.deepEqual(expand(search({ folder, text: "ex/fe" })), { folder: at("code/vex/fe"), text: "" })
  assert.equal(made(search({ folder, text: "app/new" })).folder, at("code/my-app"))
  await look(() => {})
  // Elsewhere, wex is used more, but only exam starts with it.
  assert.equal(made(search({ folder, text: "ex/new" })).folder, at("far/away/wex/exam"))
  assert.equal(made(search({ folder: home, text: "code/ve/new" })).folder, at("code/vex"))
})

test("letters in order from the first count, even if they're also together in the middle, and marks belong to their letter", (t) => {
  const { at, make, finder } = scratch(t)
  make("a/ohooh/", "b/q\u0301tz/", "c/\u0915\u093f\u0924\u093e\u092c/", "d/tzar/", ...Array.from({ length: 45 }, (_, nth) => `d/x-atza${nth + 10}/`), "d/t-long-name-with-z/")
  const { search } = finder()
  assert.equal(made(search({ folder: at("a"), text: "oo/new" })).folder, at("a/ohooh"))
  assert.equal(search({ folder: at("b"), text: "tz/new" }).creation?.state, "nowhere")
  assert.equal(search({ folder: at("c"), text: "\u0924\u093e\u092c/new" }).creation?.state, "nowhere")
  assert.equal(made(search({ folder: at("d"), text: "tz/new" })).folder, at("d/tzar"))
  assert.equal(made(search({ folder: at("d"), text: "tlz/new" })).folder, at("d/t-long-name-with-z"))
})

test("while similar folders are held back, Tab writes nothing out, as another one may be meant", async (t) => {
  const { at, make, zoxide, finder } = scratch(t)
  make("far/fe/themes/", "code/fe/thm-old/", "notes/")
  zoxide([at("far/fe"), at("far/fe/themes")])
  const { search, look } = finder({ presets: { code: { base_dir: at("code"), tabs: [] } } })
  const seen: unknown[] = []
  await look(() => {
    const found = search({ folder: at("notes"), text: "fe/thm" })
    seen.push([found.held, expand(found)])
  })
  assert.deepEqual(seen, [[true, undefined], [undefined, { folder: at("code/fe/thm-old"), text: "" }]])
})

test("a parent elsewhere has to fit clearly", async (t) => {
  const { outside, at, make, zoxide, finder } = scratch(t)
  make("ai-foo/gogo/ohoh/", "exam/vex/y/")
  zoxide([at("ai-foo/gogo/ohoh"), at("exam/vex/y")])
  const { search, look } = finder()
  await look(() => {})
  assert.deepEqual(shown(search({ folder: outside, text: "ai-/gg/oo" })), ["~/ai-foo/gogo/ohoh"], "letters find it")
  assert.deepEqual(search({ folder: outside, text: "ai-/gg/oo/new" }).creation, { state: "nowhere", typed: "ai-/gg/oo", name: "new" })
  assert.equal(made(search({ folder: outside, text: "ex/y/new" })).folder, at("exam/vex/y"))
})

test("of parents that fit equally, the one with the best match for the whole text", async (t) => {
  const { home, at, make, zoxide, finder } = scratch(t)
  make("code/vub/", "code/vex/feature/", "notes/")
  zoxide([at("code/vub"), at("code/vex/feature"), at("code/vex")])
  const { search, look } = finder()
  await look(() => {})
  assert.deepEqual(shown(search({ folder: home, text: "code/v" })), ["code/vub", "code/vex"]) // it's used more
  assert.equal(made(search({ folder: at("code"), text: "v/new" })).folder, at("code/vub"))
  assert.equal(made(search({ folder: at("code"), text: "v/fe" })).folder, at("code/vex"))
  assert.equal(made(search({ folder: at("notes"), text: "v/new" })).folder, at("code/vub"))
  assert.equal(made(search({ folder: at("code/vex"), text: "v/new" })).folder, at("code/vub"), "being in the other one doesn't count")
  assert.equal(made(search({ folder: at("notes"), text: "v/fe" })).folder, at("code/vex"))
  assert.equal(made(search({ folder: home, text: "code/v/fe" })).folder, at("code/vex"))

  make("x/aa/", "x/ab/my-fe/", "x/xa/fe/") // fe is best in xa, which isn't one to create in
  const found = search({ folder: at("x"), text: "a/fe" })
  assert.equal(made(found).folder, at("x/ab"))
  assert.deepEqual(expand(found), { folder: at("x/xa/fe"), text: "" })
})

test("a base directory that goes up from a link is the folder it leads to", (t) => {
  const { at, make, finder } = scratch(t)
  make("elsewhere/real/", "other/")
  symlinkSync("elsewhere/real", at("link"))
  const { search, follow } = finder()
  const folder = `${at("link")}/../`
  assert.deepEqual(search({ folder, text: "" }).folders.map(({ path }) => path), [at("elsewhere/real")])
  assert.equal(made(search({ folder, text: "new" })).folder, at("elsewhere"))
  assert.deepEqual(follow({ folder, text: "real/" }), { folder: at("elsewhere/real"), text: "" })
})

test("a new folder is likelier meant only if the text finds none, or only letters in order", async (t) => {
  const { at, make, zoxide, finder } = scratch(t)
  make("code/fe/", "code/theme/", "code/vex/web/", "notes/")
  zoxide([at("code/fe"), at("code/vex"), at("code/vex/web")])
  const { search, look } = finder()
  const likely = (folder: string, text: string) => made(search({ folder: at(folder), text })).likely
  assert.equal(likely("code", "the"), false)
  assert.equal(likely("code", "heme"), false)
  assert.equal(likely("code", "tme"), true) // letters in order
  assert.equal(likely("code", "fe/theme"), true)
  make("code/web-login/", "code/next-app.js/")
  assert.equal(likely("code", "web log"), false)
  assert.equal(likely("code", "next.js"), false)
  assert.equal(likely("code", "log web"), true) // not in order
  assert.equal(likely("code", "v/we"), false)
  assert.equal(likely("notes", "web"), true)
  await look(() => {})
  assert.equal(likely("notes", "we"), false)
  assert.equal(likely("notes", "vex/w"), false)
})

// --- What goes in at once

test("a whole name and a slash go in at once, a part of one doesn't", (t) => {
  const { home, at, make, finder } = scratch(t)
  make("code/vex/", "code/empty/", ".config/", "my code/")
  const { follow } = finder()
  assert.deepEqual(follow({ folder: home, text: "Code/" }), { folder: at("code"), text: "" })
  assert.deepEqual(follow({ folder: home, text: "my code/" }), { folder: at("my code"), text: "" })
  assert.deepEqual(follow({ folder: home, text: ".config/" }), { folder: at(".config"), text: "" })
  assert.deepEqual(follow({ folder: at("code"), text: "../" }), { folder: home, text: "" })
  assert.deepEqual(follow({ folder: at("code"), text: "~/" }), { folder: home, text: "" })
  assert.deepEqual(follow({ folder: at("code"), text: "/" }), { folder: "/", text: "" })
  assert.deepEqual(follow({ folder: home, text: "~/code/ve" }), { folder: at("code"), text: "ve" })
  assert.deepEqual(follow({ folder: "/", text: `${home}/code/vex/` }), { folder: at("code/vex"), text: "" })
  assert.deepEqual(follow({ folder: home, text: "~/code/empty/new" }), { folder: at("code/empty"), text: "new" })
  for (const text of ["c/", "code", "nope/", "co/vex/", "~/co/vex", "~", "~/nope/x", "", `${at("nope")}/x`]) {
    assert.deepEqual(follow({ folder: home, text }), { folder: home, text }, text)
  }
  assert.deepEqual(follow({ folder: "/", text: "../" }), { folder: "/", text: "" })
  assert.deepEqual(follow({ folder: home, text: "~//code/vex/../x" }), { folder: at("code"), text: "x" })
})

// --- What Tab writes out

test("Tab goes into the folder that's meant, or where a new one would be made, with its name", (t) => {
  const { home, at, make, finder } = scratch(t)
  make("ai-foo/gogo/ohoh/", "ai-foo/gogo/oo/")
  const { search } = finder()
  const at1 = search({ folder: home, text: "ai-/gg/oh" })
  assert.deepEqual(expand(at1), { folder: at("ai-foo/gogo/ohoh"), text: "" })
  const several = search({ folder: home, text: "ai-/gg/o" })
  assert.deepEqual(expand(several, several.folders[1]), { folder: several.folders[1]!.path, text: "" })
  const made = search({ folder: home, text: "ai-/gg/new" })
  assert.deepEqual(expand(made), { folder: at("ai-foo/gogo"), text: "new" })
  // The highlight was moved to the new folder, though one that's there fits.
  assert.deepEqual(expand(several, several.creation), { folder: at("ai-foo/gogo"), text: "o" })
  // The new folder is likelier, but Tab writes out what's there.
  const unlikely = search({ folder: home, text: "afo" })
  assert.equal((unlikely.creation as { likely?: boolean }).likely, true)
  assert.deepEqual(expand(unlikely), { folder: at("ai-foo"), text: "" })
  for (const text of ["", "new"]) assert.equal(expand(search({ folder: home, text })), undefined, text)
  assert.equal(expand(search({ folder: home, text: "zz/new" })), undefined)
})

test("a folder that can't be read or written is no reason to fail", (t) => {
  const { home, at, make, lock, finder } = scratch(t)
  if (process.getuid?.() === 0) return t.skip("root can read anything")
  make("locked/inner/", "gone/")
  lock("locked")
  const { search, follow } = finder()
  assert.deepEqual(shown(search({ folder: at("locked"), text: "" })), [])
  assert.deepEqual(shown(search({ folder: home, text: "lock/in" })), [])
  assert.equal(search({ folder: home, text: "lock/in" }).creation?.state, "new")
  assert.deepEqual(follow({ folder: home, text: "locked/" }), { folder: at("locked"), text: "" })
  rmdirSync(at("gone"))
  assert.deepEqual(shown(search({ folder: at("gone"), text: "" })), [])
  assert.equal(existsSync(at("gone")), false)
})
