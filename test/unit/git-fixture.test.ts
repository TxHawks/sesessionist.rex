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

test("paths that leave the scratch tree, or may, are refused, as written or through a symlink", (t) => {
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
  const uncertain = { circle: "circle", "not made": "missing/../new" }
  for (const [name, to] of Object.entries(uncertain)) {
    fs.symlinkSync(to, path.join(scratch.root, name))
    assert.throws(() => scratch.path(name), { name: "AssertionError", message: /^can't tell where / }, name)
  }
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
