// The folder finder: names and bits of any path, found here and in the index (B17: what zoxide knows). Temporary
// directories and a stand-in zoxide only.
import assert from "node:assert/strict"
import { existsSync, symlinkSync } from "node:fs"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { createFinder } from "../../src/folders/finder.ts"
import type { Preset } from "../../src/types.ts"
import { scratch, shown } from "../support/folders.ts"

const preset = (base_dir: string): Preset => ({ base_dir, tabs: [] })
const near = (folders: { shown: string; from?: string }[]) => folders.filter(({ from }) => from !== undefined).map(({ shown }) => shown)

/** A finder that has looked below `code`. */
async function looked(t: TestContext, ...folders: string[]) {
  const fx = scratch(t)
  fx.make("code/", "notes/", ...folders)
  const finder = fx.finder({ presets: { code: preset(fx.at("code")) } })
  await finder.look(() => {})
  return { ...fx, ...finder }
}

// --- Bits of any path

test("bits of a path find a folder from anywhere, also with levels left out", async (t) => {
  const { at, search } = await looked(t, "code/vex/fe/", "code/vex/be/", "code/misc/fe/", "code/vex/apps/web/")
  const folder = at("notes")
  const { folders: [first], total } = search({ folder, text: "v/fe" })
  assert.deepEqual({ ...first, matched: first?.matched() }, { path: at("code/vex/fe"), shown: "~/code/vex/fe", matched: new Set([7, 11, 12]) })
  assert.equal(total, 1)
  assert.deepEqual(shown(search({ folder, text: "vex/web" })), ["~/code/vex/apps/web"])
  assert.deepEqual(shown(search({ folder, text: "v web" })), ["~/code/vex/apps/web"])
  assert.deepEqual(shown(search({ folder, text: "fe" })), ["~/code/vex/fe", "~/code/misc/fe"])
  assert.deepEqual(shown(search({ folder, text: "vex/" })), ["~/code/vex/be", "~/code/vex/fe", "~/code/vex/apps"])
  assert.deepEqual(shown(search({ folder, text: "fe/v" })), []) // in order
})

test("letters in order find a path only if nothing has the bits as they are", async (t) => {
  const { at, search } = await looked(t, "code/sesessionist/", "code/session/", "code/essence/", "code/edsels/")
  const folder = at("notes")
  assert.deepEqual(shown(search({ folder, text: "sesn" })), ["~/code/session", "~/code/sesessionist"])
  assert.deepEqual(shown(search({ folder, text: "ess" })), ["~/code/essence", "~/code/session", "~/code/sesessionist"])
})

// --- A name

test("a name gives the folder's own matches, then those elsewhere", async (t) => {
  const { at, search } = await looked(t, "code/fe/", "code/vex/feature/", "code/coffee/", "code/vex/fe/")
  const found = search({ folder: at("code"), text: "fe" })
  assert.deepEqual(near(found.folders), ["fe", "coffee"])
  assert.deepEqual(shown(found), ["fe", "coffee", "~/code/vex/fe", "~/code/vex/feature"])
  assert.equal(found.folders[0]!.from, at("code"))
  assert.equal(found.total, 4)
})

test("elsewhere comes first only if it's clearly better than a bit from inside a name here", async (t) => {
  const { at, search } = await looked(t, "code/vex/fe/", "notes/a/coffee/", "notes/b/my-feed/", "notes/c/coffee/x/")
  assert.deepEqual(shown(search({ folder: at("notes/a"), text: "fe" })), ["~/code/vex/fe", "coffee"])
  assert.deepEqual(shown(search({ folder: at("notes/b"), text: "fe" })), ["my-feed", "~/code/vex/fe"])
  assert.deepEqual(shown(search({ folder: at("notes/c"), text: "coffee/fe" })), [])
})

test("without text, a folder's children are listed, the hidden ones only when asked", (t) => {
  const { home, make, finder } = scratch(t)
  make("b10/", "B9/", "a/", ".git/", "file")
  const { search } = finder()
  assert.deepEqual(shown(search({ folder: home, text: "" })), ["a", "B9", "b10"])
  assert.deepEqual(shown(search({ folder: home, text: " ", hidden: true })), ["a", "B9", "b10", ".git"])
  make("c/")
  assert.deepEqual(shown(search({ folder: home, text: "" })), ["a", "B9", "b10", "c"], "a new folder is there at once")
})

// --- What matched

test("case doesn't count, and an accent only if it's typed", (t) => {
  const { home, make, finder } = scratch(t)
  make("Café/", "cafeteria/", "ÆON/")
  const { search } = finder()
  assert.deepEqual(shown(search({ folder: home, text: "CAFE" })), ["Café", "cafeteria"])
  assert.deepEqual(shown(search({ folder: home, text: "café" })), ["Café"])
  assert.deepEqual(shown(search({ folder: home, text: "æo" })), ["ÆON"])
  make("İstanbul/")
  const [found] = search({ folder: home, text: "İSTAN" }).folders
  assert.deepEqual([found?.shown, found?.matched()], ["İstanbul", new Set([0, 1, 2, 3, 4])])
})

test("offsets of what matched fit the shown text, with accents and wide characters", async (t) => {
  const { home, at, make, search } = await looked(t, "code/日本 café 🎉fe/", "code/bad\nna\u202eme/")
  make("日本 cafe\u0301/") // decomposed, as the Finder writes it
  const [here, there] = search({ folder: home, text: "café" }).folders
  assert.deepEqual({ ...here, matched: here?.matched() }, { path: at("日本 cafe\u0301"), shown: "日本 café", from: home, matched: new Set([3, 4, 5, 6]) })
  assert.deepEqual(search({ folder: home, text: "日本 CAFÉ" }).creation, { state: "exists", folder: home, name: "日本 café" })
  assert.deepEqual([there!.shown, there!.matched()], ["~/code/日本 café 🎉fe", new Set([10, 11, 12, 13])])
  const [party] = search({ folder: home, text: "🎉f" }).folders
  assert.deepEqual([...party!.matched()].map((unit) => party!.shown[unit]).join(""), "🎉f")
  const [bad] = search({ folder: home, text: "bad" }).folders
  assert.deepEqual([bad!.shown, bad!.path], ["~/code/bad\ufffdna\ufffdme", at("code/bad\nna\u202eme")])
})

// --- Links to a base directory

test("a folder behind a linked base directory is found as the user writes it, and not twice", async (t) => {
  const { home, at, make, finder } = scratch(t)
  make("data/code/vex/fe/")
  symlinkSync("data/code", at("code"))
  const { look, search, show } = finder({ presets: { code: preset(`${at("code")}/`) } })
  assert.deepEqual([show(at("data/code/vex")), show(home), show("/etc/a\nb")], ["~/code/vex", "~", "/etc/a\ufffdb"])
  await look(() => {})
  assert.deepEqual(search({ folder: home, text: "v/fe" }).folders.map(({ path, shown }) => [path, shown]), [[at("code/vex/fe"), "~/code/vex/fe"]])
  assert.deepEqual(shown(search({ folder: at("code"), text: "vex" })), ["vex"])
  assert.deepEqual(shown(search({ folder: at("data/code"), text: "vex" })), ["vex"])
})

test("a base directory in another case is the same folder", async (t) => {
  const { at, make, finder } = scratch(t)
  make("code/vex/")
  if (!existsSync(at("Code"))) return t.skip("case-sensitive filesystem")
  const { look, search } = finder({ presets: { code: preset(at("Code")) } })
  await look(() => {})
  assert.deepEqual(shown(search({ folder: at("Code"), text: "vex" })), ["vex"])
})

test("a base directory gives its name only to what's in it: not to the whole disk, and not if it isn't there", (t) => {
  const { at, make, finder, context } = scratch(t)
  make("real/src/", "disk/code/")
  for (const [link, target] of [["root", "/"], ["broken", "missing/../real"], ["a-longer-name", "disk/code"], ["code", "disk/code"]] as const) {
    symlinkSync(target, at(link))
  }
  const { show } = finder({ presets: { a: preset(at("root")), b: preset(at("broken")), c: preset(at("a-longer-name")), d: preset(at("code")) } })
  assert.deepEqual(["/etc/x", "/", at("real/src"), at("disk/code/api")].map(show), ["/etc/x", "/", "~/real/src", "~/code/api"])
  assert.equal(createFinder({ ...context(), home: "/" }).show("/etc/x"), "/etc/x", "also with / as home")
})
