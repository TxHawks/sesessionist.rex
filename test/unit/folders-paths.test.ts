// The folder finder: what a typed text finds level by level, what goes in at once, and what Tab writes out. It takes over
// from the directory browser's fragment filter (B16) and the zoxide list's (B17) once docs/briefs/columns/5-folder-screen.md
// draws it. Temporary directories only.
import assert from "node:assert/strict"
import { symlinkSync } from "node:fs"
import { test } from "node:test"
import { scratch, shown } from "../support/folders.ts"

// --- Short paths, level by level

test("each part of a short path is a name, its start, a bit of it or letters in order", (t) => {
  const { home, at, make, finder } = scratch(t)
  make("ai-foo/gogo/ohoh/", "ai-foo/other/", "main/gogo/ohoh/")
  const { search } = finder()
  const found = search({ folder: home, text: "ai-/gg/oo" })
  assert.deepEqual(shown(found), ["ai-foo/gogo/ohoh"])
  assert.equal(found.folders[0]!.path, at("ai-foo/gogo/ohoh"))
  assert.equal(found.folders[0]!.from, home)
  assert.deepEqual(shown(search({ folder: home, text: "foo/gogo/ho" })), ["ai-foo/gogo/ohoh"]) // bits
  assert.deepEqual(shown(search({ folder: home, text: "ai-/go/hh" })), []) // letters in order start with the first
})

test("closer matches come first: a whole name, its start, a word in it, a bit, then letters in order", (t) => {
  const { home, make, finder } = scratch(t)
  make("x/fe/", "x/feeds/", "x/my-fe/", "x/cafe/", "x/file/", "x/off/", "x/wife-fe/")
  assert.deepEqual(shown(finder().search({ folder: home, text: "x/fe" })),
    ["x/fe", "x/feeds", "x/my-fe", "x/wife-fe", "x/cafe", "x/file"])
})

test("a path can start at home, at the root or in the parent, wherever the user is", (t) => {
  const { home, at, make, finder } = scratch(t)
  make("code/vex/fe/", "notes/")
  const { search } = finder()
  const folder = at("notes")
  const only = (text: string) => {
    const { folders } = search({ folder, text })
    const near = folders.filter(({ from }) => from !== undefined)
    assert.equal(near.length, 1, text)
    return near[0]!
  }
  const found = only("~/co/v/fe")
  assert.deepEqual({ ...found, matched: found.matched() }, { path: at("code/vex/fe"), shown: "~/code/vex/fe", from: home, matched: new Set([2, 3, 7, 11, 12]) })
  assert.deepEqual([only("../co/vex").path, only("../co/vex").shown], [at("code/vex"), "~/code/vex"])
  assert.equal(only(`${home}/code/ve`).path, at("code/vex"))
  assert.equal(only(`${home}/code/ve`).from, "/")
  assert.equal(only("..").path, home)
  assert.equal(only("~").path, home)
  assert.equal(only("../code/vex/..").path, at("code"))
})

test("a trailing slash gives the folder itself, then what's in it", (t) => {
  const { home, make, finder } = scratch(t)
  make("code/vex/fe/", "code/vex/be/", "code/vex/file.txt", "code/other/")
  assert.deepEqual(shown(finder().search({ folder: home, text: "co/vex/" })), ["code/vex", "code/vex/be", "code/vex/fe"])
})

test("hidden folders are found once they're shown, or by typing the dot", (t) => {
  const { home, make, finder } = scratch(t)
  make(".config/rex/", "conf/rex/", "conf/.rexrc/")
  const { search } = finder()
  assert.deepEqual(shown(search({ folder: home, text: "conf/rex" })), ["conf/rex"])
  assert.deepEqual(shown(search({ folder: home, text: ".conf/rex" })), [".config/rex"])
  assert.deepEqual(shown(search({ folder: home, text: "conf/rex", hidden: true })).sort(), [".config/rex", "conf/.rexrc", "conf/rex"])
})

test("a link counts as the folder it leads to; files, broken links and loops aren't folders", (t) => {
  const { home, at, make, finder } = scratch(t)
  make("code/real/deep/", "code/readme.md")
  symlinkSync("real", at("code/relink"))
  symlinkSync("nowhere", at("code/rebroken"))
  symlinkSync("reloop", at("code/reloop"))
  symlinkSync("..", at("code/reup"))
  const { search } = finder()
  assert.deepEqual(shown(search({ folder: home, text: "code/re" })), ["code/real", "code/reup", "code/relink"])
  assert.deepEqual(shown(search({ folder: home, text: "code/reli/deep" })), ["code/relink/deep"])
})

test("a folder is found however many files are beside it", (t) => {
  const { home, make, finder } = scratch(t)
  make(...Array.from({ length: 6000 }, (_, nth) => `code/a${nth}`), "code/zebra/")
  assert.deepEqual(shown(finder().search({ folder: home, text: "code/zeb" })), ["code/zebra"])
})
