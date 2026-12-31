// The containment of the scratch Git fixture: no path given to it may leave its tree. Covers no inventory ID; the tests
// that do rely on it to stay out of the user's repositories.
import assert from "node:assert/strict"
import fs from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { ScratchGit } from "../support/git-fixture.ts"

/** A scratch tree beside a directory it must not reach; both are in one temp directory. */
function trees(t: TestContext) {
  const outer = fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(), "sst-contain-")))
  t.after(() => fs.rmSync(outer, { recursive: true, force: true }))
  const [root, outside] = [path.join(outer, "scratch"), path.join(outer, "scratch-other")]
  for (const dir of [root, outside]) fs.mkdirSync(dir)
  return { outer, outside, scratch: new ScratchGit(root) }
}

const ESCAPES = { name: "AssertionError", message: /^outside the scratch root / }

test("paths in the scratch tree are accepted, relative or absolute, whether or not they exist", (t) => {
  const { scratch } = trees(t)
  const { root } = scratch
  assert.equal(scratch.path(), root)
  assert.equal(scratch.path("home"), path.join(root, "home"))
  assert.equal(scratch.path("new/deep", "file"), path.join(root, "new/deep/file"))
  assert.equal(scratch.path(path.join(root, "atlas"), ".bare"), path.join(root, "atlas/.bare"))
  assert.equal(scratch.path("home/../bin"), path.join(root, "bin"))
  assert.equal(scratch.path("..hidden"), path.join(root, "..hidden"))
  fs.symlinkSync("home", path.join(root, "alias"))
  assert.equal(scratch.path("alias/new"), path.join(root, "alias/new"), "as written, not resolved")
  fs.symlinkSync("nowhere", path.join(root, "dangling"))
  assert.equal(scratch.path("dangling"), path.join(root, "dangling"))
})

test("paths that leave the scratch tree are refused, as written or through a symlink", (t) => {
  const { scratch, outer, outside } = trees(t)
  for (const parts of [[".."], ["../new"], ["home/../../new"], ["home", "..", "..", "new"], ["/"], [outside], [`${scratch.root}-other`],
    ["home", outside]]) {
    assert.throws(() => scratch.path(...parts), ESCAPES, JSON.stringify(parts))
  }
  const links = { directory: outside, relative: "../scratch-other", dangling: path.join(outside, "new"), parent: outer }
  for (const [name, to] of Object.entries(links)) fs.symlinkSync(to, path.join(scratch.root, name))
  fs.symlinkSync("dangling", path.join(scratch.root, "chain"))
  for (const name of ["directory", "directory/new/file", "relative/new", "dangling", "dangling/new", "parent/scratch-other", "chain"]) {
    assert.throws(() => scratch.path(name), ESCAPES, name)
  }
  assert.equal(scratch.path("parent/scratch/home"), path.join(scratch.root, "parent/scratch/home"), "a way out and back in")
})

test("a link's own .. is followed as the kernel does, whether or not its target exists", (t) => {
  const { scratch, outside } = trees(t)
  const at = (...parts: string[]) => path.join(scratch.root, ...parts)
  fs.mkdirSync(at("home/deep"))
  fs.mkdirSync(path.join(outside, "deep"))
  const links = {
    away: path.join(outside, "deep"),
    out: "away/../new", // as text, it stays in the root: <root>/new
    "out-later": "home/../away/../new",
    near: "home/deep",
    in: "near/../../new", // as text, it leaves the root: <root>/../new
  }
  for (const [name, to] of Object.entries(links)) fs.symlinkSync(to, at(name))
  const check = (when: string) => {
    for (const name of ["out", "out-later", "out/child"]) assert.throws(() => scratch.path(name), ESCAPES, `${name}, ${when}`)
    assert.equal(scratch.path("in"), at("in"), when)
  }
  check("dangling")
  fs.mkdirSync(path.join(outside, "new"))
  check("only the one outside exists")
  fs.mkdirSync(at("new"))
  check("both exist")
  // What the kernel does with them.
  assert.deepEqual(["out", "out-later", "in"].map((name) => fs.realpathSync.native(at(name))),
    [path.join(outside, "new"), path.join(outside, "new"), at("new")])
})

test("a path is refused if it can't be told for certain where it leads", (t) => {
  const { scratch } = trees(t)
  const { root } = scratch
  fs.writeFileSync(path.join(root, "file"), "")
  const links = { early: "missing/../new", chained: "early", beside: "file/../new", circle: "circle", there: "back", back: "there" }
  for (const [name, to] of Object.entries(links)) fs.symlinkSync(to, path.join(root, name))
  for (const name of [...Object.keys(links), "early/new"]) {
    assert.throws(() => scratch.path(name), { name: "AssertionError", message: /^can't tell where / }, name)
  }
  assert.throws(() => scratch.path("file/new"), { code: "ENOTDIR" })
  if (process.getuid!() === 0) return t.diagnostic("running as root: skipped the permission case")
  const closed = path.join(root, "closed")
  fs.mkdirSync(closed, { mode: 0 })
  try {
    assert.throws(() => scratch.path("closed/new"), { code: "EACCES" })
  } finally {
    fs.chmodSync(closed, 0o700) // so that the tree can be removed
  }
})

test("the fixture's methods run and write nothing outside the scratch tree", (t) => {
  const { scratch, outer, outside } = trees(t)
  const bare = scratch.bareContainer("atlas")
  const before = fs.readdirSync(outer)
  fs.symlinkSync(outside, scratch.path("link"))
  fs.mkdirSync(path.join(outside, "deep"))
  fs.symlinkSync(path.join(outside, "deep"), path.join(scratch.root, "away"))
  fs.symlinkSync("away/../new", path.join(scratch.root, "mixed")) // leads to outside/new, which doesn't exist
  const attempts: Record<string, () => unknown> = {
    init: () => scratch.init("../new"),
    bareContainer: () => scratch.bareContainer("link/new"),
    addCheckout: () => scratch.addCheckout(bare, path.join(outside, "new"), "topic"),
    write: () => scratch.write("home", { "../../new": "text" }),
    "write through a link": () => scratch.write("link", { new: "text" }),
    "write through a dangling link": () => scratch.write("", { mixed: "text" }),
    run: () => scratch.run(["/usr/bin/touch", "new"], { cwd: outside }),
    command: () => scratch.command("../../new", "#!/bin/sh\n"),
  }
  for (const [name, attempt] of Object.entries(attempts)) assert.throws(attempt, { name: "AssertionError" }, name)
  assert.deepEqual([fs.readdirSync(outer), fs.readdirSync(outside)], [before, ["deep"]])
  assert.equal(scratch.worktree(bare, "list", "--porcelain").includes("topic"), false)
})
