// What the creation of a checkout (src/git/worktree-create.ts) doesn't run or fetch.
// Covers B39: no hooks, filters or remote contact.
import { test } from "node:test"
import assert from "node:assert/strict"
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync } from "node:fs"
import { join } from "node:path"
import { BRANCH, atlas, create, final } from "../support/checkouts.ts"

test("no hook runs, whether it's a file or configured", async (t) => {
  const { scratch, bare, source, checkout, git } = atlas(t)
  const ran = scratch.path("ran")
  mkdirSync(ran)
  for (const hook of ["reference-transaction", "post-checkout", "post-index-change"]) {
    scratch.write(bare, { [`hooks/${hook}`]: `#!/bin/sh\ncat >/dev/null\ntouch "$TMPDIR/ran/${hook}"\n` })
    chmodSync(join(bare, "hooks", hook), 0o755)
  }
  git("config", "hook.notify.event", "post-index-change")
  git("config", "hook.notify.command", 'touch "$TMPDIR/ran/configured"')
  await create(source)
  assert.equal(existsSync(join(checkout, "readme")), true)
  assert.deepEqual(readdirSync(ran), [])
  git("branch", "control", BRANCH)
  assert.deepEqual(readdirSync(ran), ["reference-transaction"], "the hooks work")
})

for (const [kind, setting, attribute] of [["process", "filter.fixture=x.process", "fixture=x"],
                                          ["smudge", "filter.fixture.smudge", "fixture"]] as const) {
  test(`a configured ${kind} filter never runs: files that need it refuse, others don't mind`, async (t) => {
    const { scratch, bare, source, checkout, git } = atlas(t)
    git("config", setting, 'touch "$TMPDIR/contact"; cat')
    scratch.write(bare, { "info/attributes": `readme filter=${attribute}\n` })
    await assert.rejects(create(source, "filtered"), final(new RegExp(`filter[^]*Checkout worktree left at ${source}/filtered$`)))
    assert.equal(existsSync(join(source, "filtered/readme")), false, "raw contents aren't a checkout")

    git("worktree", "remove", "--force", join(source, "filtered"))
    scratch.write(bare, { "info/attributes": "" })
    await create(source)
    assert.equal(readFileSync(join(checkout, "readme"), "utf8"), "local branch contents")
    assert.equal(existsSync(scratch.path("contact")), false, "the filter program ran")
  })
}

test("a missing promised object fails without fetching it, and names the checkout left on disk", async (t) => {
  const { bare, source, checkout, origin, git } = atlas(t)
  const blob = git("rev-parse", `${BRANCH}:readme`)
  git("config", "remote.origin.promisor", "true")
  unlinkSync(join(bare, "objects", blob.slice(0, 2), blob.slice(2)))
  await assert.rejects(create(source), final(new RegExp(`\\nCheckout worktree left at ${checkout}$`)))
  assert.equal(existsSync(join(checkout, ".git")), true)
  assert.equal(existsSync(join(checkout, "readme")), false)
  assert.deepEqual(origin.contacts(), [])
})
