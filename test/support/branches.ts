// The scratch repository in which the tests of src/git/branches.ts (test/unit/git-branches*) list branches and move refs.
import { ScratchGit } from "./git-fixture.ts"
import type { Cleanup } from "./git-fixture.ts"

const ADDRESS = "git@github.com:acme/widget.git"

const withPicker = ScratchGit.template((scratch) => {
  const seed = scratch.init("seed")
  const tip = scratch.commit(seed, "local start", { readme: "local branch contents", "apps/cli/main": "tracked" })
  const bare = scratch.bareContainer("atlas")
  scratch.git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/fix/picker")
  const origin = scratch.hostedOrigin(seed, ADDRESS)
  origin.mode("fail")
  scratch.git("-C", bare, "config", "remote.origin.url", ADDRESS)
  return { seed, tip, bare, source: scratch.path("atlas"), origin }
})

/**
 * Bare container "atlas", whose only branch fix/picker has one commit with readme and apps/cli. Its origin
 * refuses, but logs, every contact.
 */
export function atlas(t: Cleanup) {
  const at = withPicker(t)
  at.scratch.install(t)
  return { ...at, git: (...args: string[]) => at.scratch.git("-C", at.bare, ...args).trim() }
}
