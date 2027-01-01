// The folder finder's index and places: zoxide (B17), then a walk below the base directories. Temporary directories and a
// stand-in zoxide only.
import assert from "node:assert/strict"
import { existsSync, readFileSync, symlinkSync } from "node:fs"
import { test } from "node:test"
import type { Preset } from "../../src/types.ts"
import { scratch, shown } from "../support/folders.ts"
import type { Scratch } from "../support/folders.ts"
import { isRunning, waitFor } from "../support/git-fixture.ts"

const preset = (base_dir?: string): Preset => ({ tabs: [], ...(base_dir !== undefined && { base_dir }) })
/** Everything in the index with this name. */
const named = ({ search }: ReturnType<Scratch["finder"]>, { outside }: Scratch, text: string) => shown(search({ folder: outside, text }))

test("what zoxide knows comes first, most used first; what isn't there or isn't a folder is left out", async (t) => {
  const fx = scratch(t)
  const { at, make, zoxide, finder } = fx
  make("code/x-long-name/", "code/xy/", "far/off/x2/", "file-x")
  zoxide([at("far/off/x2"), at("gone/x"), at("file-x"), at("code/x-long-name"), "relative/x"])
  const found = finder({ presets: { code: preset(at("code")) } })
  await found.look(() => {})
  assert.deepEqual(named(found, fx, "x"), ["~/far/off/x2", "~/code/x-long-name", "~/code/xy"])
  assert.deepEqual(found.index(), { folders: 4, done: true })
})

test("four levels are looked through below a base directory, two below a used folder, one below home", async (t) => {
  const fx = scratch(t)
  const { home, at, make, zoxide, finder } = fx
  make("code/l1/l2/l3/l4/l5/", "used/m1/m2/m3/", "top/n2/")
  // A used folder below the base directory doesn't make the walk stop short there.
  zoxide([at("used"), at("code/l1"), home])
  const found = finder({ presets: { code: preset(at("code")) } })
  await found.look(() => {})
  assert.deepEqual(named(found, fx, "l4"), ["~/code/l1/l2/l3/l4"])
  assert.deepEqual(named(found, fx, "l5"), [])
  assert.deepEqual(named(found, fx, "m2"), ["~/used/m1/m2"])
  assert.deepEqual(named(found, fx, "m3"), [])
  assert.deepEqual(named(found, fx, "top"), ["~/top"])
  assert.deepEqual(named(found, fx, "n2"), [])
})

test("a preset without a base directory starts at home", async (t) => {
  const fx = scratch(t)
  const { make, finder } = fx
  make("top/n2/")
  const found = finder({ presets: { any: preset() } })
  await found.look(() => {})
  assert.deepEqual([named(found, fx, "top"), named(found, fx, "n2")], [["~/top"], []])
})

test("the walk passes over hidden folders, build output, links, loops and what it can't read", async (t) => {
  const fx = scratch(t)
  const { at, make, lock, finder } = fx
  make("code/a/node_modules/kept/", "code/a/dist/kept/", "code/.git/kept/", "code/z/kept/", ...(process.getuid?.() === 0 ? [] : ["code/locked/kept/"]))
  symlinkSync("..", at("code/a/up"))
  symlinkSync("loop", at("code/loop"))
  if (existsSync(at("code/locked"))) lock("code/locked") // root can read anything
  const found = finder({ presets: { code: preset(at("code")), gone: preset(at("gone")) } })
  await found.look(() => {})
  assert.deepEqual(named(found, fx, "kept"), ["~/code/z/kept"])
  assert.deepEqual([...named(found, fx, "up"), ...named(found, fx, "loop"), ...named(found, fx, "gone")], [])
})

test("no more than 12,000 folders are kept: a used folder's children before what's deep below a base directory, and no files", async (t) => {
  const fx = scratch(t)
  const { at, make, zoxide, finder } = fx
  for (let outer = 0; outer < 41; outer++) make(...Array.from({ length: 300 }, (_, inner) => `code/d${outer}/e${inner}/`))
  make("used/child/", ...Array.from({ length: 12_100 }, (_, nth) => `used/a${nth}`))
  zoxide([at("used")])
  const found = finder({ presets: { code: preset(at("code")) } })
  await found.look(() => {})
  assert.deepEqual(found.index(), { folders: 12_000, done: true })
  assert.deepEqual(named(found, fx, "child"), ["~/used/child"])
})

test("the order of the presets and projects in the definitions means nothing", async (t) => {
  const fx = scratch(t)
  const { at, make, finder } = fx
  make("a/code/", "b/code/")
  for (const ids of ["ab", "ba"]) {
    const presets = Object.fromEntries([...ids].map((id) => [id, preset(at(id))]))
    const projects = Object.fromEntries([...ids].map((id) => [id, { preset: "a", name: id, root: at(`${id}/code`) }]))
    const found = finder({ presets, projects })
    await found.look(() => {})
    assert.deepEqual(named(found, fx, "code"), ["~/a/code", "~/b/code"])
    assert.deepEqual(found.places().map(({ path }) => path), [fx.home, at("a"), at("b"), at("a/code"), at("b/code")])
  }
})

for (const [script, problem] of [
  [undefined, "zoxide not found on PATH."],
  ["echo broken >&2; exit 3", "zoxide query failed (exit 3).\nbroken"],
  [":", "zoxide returned no directories."],
] as const) {
  test(`without an answer from zoxide the rest works, and the reason is there: ${problem.split("\n")[0]}`, async (t) => {
    const fx = scratch(t)
  const { at, make, zoxide, finder } = fx
    make("code/api/", "work/site/")
    if (script !== undefined) zoxide(script)
    const found = finder({
      presets: { code: preset(at("code")) },
      projects: { site: { preset: "code", name: "Site", root: at("work/site") }, gone: { preset: "code", name: "Gone", root: "gone" } },
    })
    await found.look(() => {})
    assert.deepEqual(found.index(), { folders: 3, done: true, problem })
    assert.deepEqual(named(found, fx, "api"), ["~/code/api"])
    // The projects' folders stand in for the used ones.
    assert.deepEqual(found.places().filter(({ often }) => often).map(({ path }) => path), [at("work/site")])
  })
}

test("aborted while zoxide hangs, looking reports nothing and leaves no zoxide behind", async (t) => {
  const fx = scratch(t)
  const { at, make, zoxide, finder } = fx
  make("code/a/b/")
  zoxide(`echo $$ > '${at("pid")}'; exec /bin/sleep 60`)
  const found = finder({ presets: { code: preset(at("code")) } })
  const abort = new AbortController()
  let reports = 0
  const looking = found.look(() => reports++, abort.signal)
  const pid = await waitFor("zoxide", () => existsSync(at("pid")) && (Number(readFileSync(at("pid"), "utf8")) || undefined))
  abort.abort()
  await looking
  assert.deepEqual([reports, found.index().done, found.index().folders], [0, false, 0])
  await waitFor("zoxide's end", () => !isRunning(pid))
})

test("aborted at the first report, looking makes no second one and adds nothing more", async (t) => {
  const { at, make, zoxide, finder } = scratch(t)
  make("code/a/b/")
  zoxide([at("code")])
  for (const presets of [{}, { code: preset(at("code")) }, { code: preset(at("code/a")) }] as Record<string, Preset>[]) {
    const found = finder({ presets })
    const abort = new AbortController()
    let reports = 0
    await found.look(() => {
      reports++
      abort.abort()
    }, abort.signal)
    assert.deepEqual([reports, found.index().done, found.index().folders], [1, false, 1])
  }
})

test("looking takes turns with the keys, and says how far it is", async (t) => {
  const fx = scratch(t)
  const { at, make, finder } = fx
  for (let outer = 0; outer < 60; outer++) make(...Array.from({ length: 60 }, (_, inner) => `code/d${outer}/e${inner}/`))
  const found = finder({ presets: { code: preset(at("code")) } })
  let longest = 0
  let last = performance.now()
  const timer = setInterval(() => {
    longest = Math.max(longest, performance.now() - last)
    last = performance.now()
  }, 1)
  const sizes: number[] = []
  await found.look(() => sizes.push(found.index().folders))
  clearInterval(timer)
  longest = Math.max(longest, performance.now() - last)
  assert.equal(sizes.at(-1), 3661)
  assert.deepEqual(sizes, sizes.toSorted((a, b) => a - b))
  assert.ok(longest < 200, `${Math.round(longest)} ms without a turn`) // a loaded machine is slower than the few ms it takes
})

// --- Places

test("places are home, the base directories, and the nine most used folders", async (t) => {
  const fx = scratch(t)
  const { home, at, make, zoxide, finder } = fx
  const used = Array.from({ length: 10 }, (_, nth) => `code/p${nth}`)
  make("data/", "notes/", "code/site/main/", ...used.map((path) => `${path}/`))
  symlinkSync("data", at("base"))
  zoxide([home, at("code/site/main"), at("data"), ...used.map(at)])
  const { places, look } = finder({ presets: { b: preset(at("notes")), a: preset(at("base")), c: preset(at("base")), d: preset() } })
  const fixed = [
    { path: home, name: "Home", often: false }, { path: at("base"), name: "base", often: false }, { path: at("notes"), name: "notes", often: false },
  ]
  assert.deepEqual(places(), fixed, "without waiting for zoxide")
  await look(() => {})
  assert.deepEqual(places(), [
    ...fixed, { path: at("code/site/main"), name: "site/main", often: true },
    ...used.slice(0, 8).map((path) => ({ path: at(path), name: path.slice(5), often: true })),
  ])
})
