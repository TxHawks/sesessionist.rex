// Scratch repositories in which the tests of src/git/worktree-create.ts (test/unit/worktree-create*) make checkouts.
import assert from "node:assert/strict"
import { join } from "node:path"
import { Refusal } from "../../src/git/run.ts"
import { ChildNameConflict, PreflightRefused, listLocalBranches } from "../../src/git/branches.ts"
import { createLocalCheckout } from "../../src/git/worktree-create.ts"
import { ScratchGit } from "./git-fixture.ts"
import type { Cleanup } from "./git-fixture.ts"
import { refusal } from "./refusal.ts"

export const ADDRESS = "git@github.com:acme/widget.git"
export const BRANCH = "fix/picker"

const withPicker = ScratchGit.template((scratch) => {
  const seed = scratch.init("seed")
  const tip = scratch.commit(seed, "local start", { readme: "local branch contents", "apps/cli/main": "tracked" })
  const bare = scratch.bareContainer("atlas")
  scratch.git("-C", seed, "push", "-q", bare, `HEAD:refs/heads/${BRANCH}`)
  const origin = scratch.hostedOrigin(seed, ADDRESS)
  origin.mode("fail")
  scratch.git("-C", bare, "config", "remote.origin.url", ADDRESS)
  return { seed, tip, bare, source: scratch.path("atlas"), origin }
})

/**
 * Bare container "atlas", whose only branch fix/picker has one commit with readme and apps/cli. Its origin
 * refuses, but logs, every contact. Intercepted Git finds the container at $TMPDIR/atlas.
 */
export function atlas(t: Cleanup) {
  const at = withPicker(t)
  const { scratch, tip, bare, source } = at
  scratch.install(t)
  const git = (...args: string[]) => scratch.git("-C", bare, ...args).trim()
  return {
    ...at, git,
    checkout: join(source, "fix-picker"),
    registry: () => git("worktree", "list", "--porcelain"),
    /** A checkout outside the container, on new branch working at the same commit. */
    working: () => scratch.addCheckout(bare, "external checkout", "working", { start: tip }),
  }
}

export async function identityOf(source: string): Promise<string> {
  return (await listLocalBranches(source, { baseName: "Desk", roots: new Map() })).identity
}

/** Create BRANCH's checkout from source, as the branch list's Create row or a directory edit does. */
export async function create(source: string, child = "fix-picker", signal?: AbortSignal) {
  return createLocalCheckout(source, await identityOf(source), BRANCH, child, signal)
}

/** A failure that isn't one of the kinds that a screen offers to correct. */
export function final(message: string | RegExp) {
  return (error: unknown) => {
    assert.ok(!(error instanceof ChildNameConflict || error instanceof PreflightRefused), String(error))
    return refusal(Refusal, message)(error)
  }
}

/** Run script before each Git command of the code under test that matches the shell pattern. It has "$real_git" and $bare. */
export function before(scratch: ScratchGit, pattern: string, script: string): void {
  scratch.interceptGit(`bare="$TMPDIR/widget/.bare"\ncase " $* " in ${pattern})\n${script};;\nesac\nexec "$real_git" "$@"`)
}
