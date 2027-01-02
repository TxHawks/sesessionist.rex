// Which version is checked out in the plugin's directory (src/app/version.ts), from files that the real Git wrote, and when
// the screens say so. Where they say it is in frame.test.ts; the launcher's own checkout and --version are in
// test/e2e/version.test.ts.
import assert from "node:assert/strict"
import { chmodSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { cueOf, readVersion } from "../../src/app/version.ts"
import { ScratchGit } from "../support/git-fixture.ts"

/** An ordinary clone as Amber makes one, on main, and a bare repository with a linked worktree on another branch. */
const withCheckouts = ScratchGit.template((scratch) => {
  const clone = scratch.init("clone")
  const installed = scratch.commit(clone, "one")
  const bare = scratch.bareContainer("box")
  const worktree = scratch.addCheckout(bare, "box/try", "fix/the-cue")
  return { clone, installed, bare, worktree, tried: scratch.commit(worktree, "two") }
})

test("the branch and the commit's start are read in a clone and in a linked worktree, and from packed refs", (t) => {
  const { scratch, clone, installed, bare, worktree, tried } = withCheckouts(t)
  const read = (root: string) => readVersion(root, scratch.home)
  const [main, other] = [{ branch: "main", commit: installed.slice(0, 7) }, { branch: "fix/the-cue", commit: tried.slice(0, 7) }]
  assert.deepEqual([read(clone), read(worktree)], [main, other])

  for (const repository of [clone, bare]) scratch.git("-C", repository, "pack-refs", "--all")
  assert.deepEqual([read(clone), read(worktree)], [main, other])

  // Git leaves the packed commit there when the branch moves on.
  const next = scratch.commit(worktree, "three")
  assert.deepEqual(read(worktree), { ...other, commit: next.slice(0, 7) })
})

test("a commit that was packed earlier is never shown for a branch whose own file can't be read", (t) => {
  const { scratch, bare, worktree, tried } = withCheckouts(t)
  const read = () => readVersion(worktree, scratch.home)
  scratch.git("-C", bare, "pack-refs", "--all")
  const next = scratch.commit(worktree, "three")
  assert.deepEqual(read(), { branch: "fix/the-cue", commit: next.slice(0, 7) })
  const folder = join(worktree, "../.bare/refs/heads/fix")
  const file = join(folder, "the-cue")
  for (const path of [file, folder]) {
    chmodSync(path, 0)
    const version = read()
    chmodSync(path, 0o700)
    assert.equal(version, undefined, path)
  }
  for (const text of ["", `${tried.slice(0, 20)}\n`]) {
    writeFileSync(file, text)
    assert.equal(read(), undefined, text)
  }
})

test("another branch than main is shown, but not main, nor a detached commit, which is how Amber pins a version", (t) => {
  const { scratch, clone, installed, worktree, tried } = withCheckouts(t)
  const cue = (root: string) => cueOf(readVersion(root, scratch.home))
  assert.deepEqual(cue(worktree), { branch: "fix/the-cue", commit: tried.slice(0, 7) })
  assert.equal(cue(clone), undefined)
  scratch.git("-C", clone, "checkout", "-q", "--detach", installed)
  assert.deepEqual(readVersion(clone, scratch.home), { commit: installed.slice(0, 7) })
  assert.equal(cue(clone), undefined)
})

test("there's no version without Git's files, before the first commit, or if they're damaged", (t) => {
  const { scratch, clone, worktree } = withCheckouts(t)
  const read = (root: string) => readVersion(root, scratch.home)
  const plain = join(clone, "a-copy") // in a repository, but not one's top
  mkdirSync(plain)
  assert.equal(read(plain), undefined)
  assert.equal(read(scratch.init("new")), undefined)
  writeFileSync(join(clone, ".git/refs/heads/main"), "")
  assert.equal(read(clone), undefined)
  writeFileSync(join(clone, ".git/HEAD"), "\0")
  assert.equal(read(clone), undefined)
  rmSync(join(worktree, "../.bare"), { recursive: true })
  assert.equal(read(worktree), undefined)
})
