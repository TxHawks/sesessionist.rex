// The checkout of a cloned repository's branch (src/git/worktree-create.ts), with faults injected at the Git boundary.
// Covers B30–B33's cloned branches: tracking, the commit and the lock held from the listing to the launch, leftovers
// named, no hooks.
import { test } from "node:test"
import assert from "node:assert/strict"
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { Refusal } from "../../src/git/run.ts"
import { ChildNameConflict } from "../../src/git/branches.ts"
import { createClonedCheckout, verifySelectedCheckout } from "../../src/git/worktree-create.ts"
import { ScratchGit } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"
import { refusal } from "../support/refusal.ts"
import { ADDRESS, final, before } from "../support/checkouts.ts"

const withTopic = ScratchGit.template((scratch) => {
  const seed = scratch.init("seed")
  const main = scratch.commit(seed, "main", { readme: "main" })
  scratch.git("-C", seed, "switch", "-q", "-c", "topic/one")
  const topic = scratch.commit(seed, "topic", { readme: "topic" })
  const origin = scratch.hostedOrigin(seed, ADDRESS)
  const bare = scratch.clonedContainer("widget", ADDRESS)
  scratch.git("-C", bare, "fetch", "-q", "origin")
  scratch.git("-C", bare, "symbolic-ref", "HEAD", "refs/heads/main")
  scratch.git("-C", bare, "branch", "-q", "-D", "topic/one")
  return { main, topic, origin, bare, source: scratch.path("widget") }
})

/** Container "widget": a clone whose branches are main, and topic/one which only origin has. */
function widget(t: Cleanup) {
  const at = withTopic(t)
  const { scratch, bare, source } = at
  scratch.install(t)
  const verified: unknown[][] = []
  const verifyBare = async (...args: unknown[]) => { verified.push(args); return bare }
  return {
    ...at, verified, verifyBare,
    git: (...args: string[]) => scratch.git("-C", bare, ...args).trim(),
    clone: (branch: string, child: string, kind?: "local" | "remote") =>
      createClonedCheckout(source, "acme/widget", branch, child, { verifyBare, ...(kind ? { kind } : {}) }),
    /** The checkout, its index and its branch are at commit. */
    assertCheckout: (child: string, branch: string, commit: string) => {
      const there = (...args: string[]) => scratch.git("-C", join(source, child), ...args).trim()
      assert.deepEqual([there("symbolic-ref", "HEAD"), there("rev-parse", "HEAD"), there("status", "--porcelain")],
        [`refs/heads/${branch}`, commit, ""])
    },
  }
}

test("an origin-only branch becomes a tracking branch in a hyphenated directory without another fetch", async (t) => {
  const { scratch, topic, origin, bare, source, verified, verifyBare } = widget(t)
  const contacts = origin.contacts().length
  const config = readFileSync(join(bare, "config"), "utf8")
  const prepared = await createClonedCheckout(source, "acme/widget", "topic/one", "topic-one", { verifyBare, kind: "remote" })
  const checkout = join(source, "topic-one")
  assert.deepEqual(prepared.snapshot, { path: checkout, target: checkout, identity: prepared.destination.identity,
    branch: "topic/one", cloneRepository: "acme/widget" })
  assert.equal(readFileSync(join(checkout, "readme"), "utf8"), "topic")
  assert.equal(scratch.git("-C", checkout, "rev-parse", "HEAD").trim(), topic)
  assert.equal(scratch.git("-C", checkout, "status", "--porcelain"), "")
  assert.equal(scratch.git("-C", checkout, "rev-parse", "--symbolic-full-name", "@{upstream}").trim(),
    "refs/remotes/origin/topic/one")
  assert.ok(readFileSync(join(bare, "config"), "utf8").startsWith(config), "origin's own configuration is unchanged")
  assert.deepEqual(verified.map((args) => args.slice(0, 2)), [[source, "acme/widget"]])
  assert.equal(origin.contacts().length, contacts)
})

test("a cloned local branch is checked out as it is, without tracking", async (t) => {
  const { scratch, main, bare, source, verifyBare } = widget(t)
  await createClonedCheckout(source, "acme/widget", "main", "main", { verifyBare })
  assert.equal(scratch.git("-C", join(source, "main"), "rev-parse", "HEAD").trim(), main)
  assert.equal(scratch.git("-C", bare, "config", "--default", "none", "--get", "branch.main.remote").trim(), "none")
})

test("Clone repo rechecks origin before creating and launching, and what kind of branch was selected", async (t) => {
  const { scratch, bare, source, verifyBare } = widget(t)
  const changed = async () => { throw new Refusal("Requested acme/widget, but the destination origin identifies acme/other.") }
  await assert.rejects(createClonedCheckout(source, "acme/widget", "main", "main", { verifyBare: changed }),
    final(/identifies acme\/other/))
  await assert.rejects(createClonedCheckout(source, "acme/widget", "main", "main", { verifyBare, kind: "remote" }),
    final("Branch changed since selection: main is now local"))
  await assert.rejects(createClonedCheckout(source, "acme/widget", "topic/one", ".git", { verifyBare }),
    refusal(ChildNameConflict, "Directory name reserved for Git: .git"))
  assert.equal(scratch.git("-C", bare, "worktree", "list").trim().split("\n").length, 1)

  const { snapshot } = await createClonedCheckout(source, "acme/widget", "main", "main", { verifyBare })
  assert.equal((await verifySelectedCheckout(source, snapshot, { verifyBare })).path, join(source, "main"))
  await assert.rejects(verifySelectedCheckout(source, snapshot, { verifyBare: changed }), refusal(Refusal, /identifies/))
  await assert.rejects(verifySelectedCheckout(source, snapshot), /verifyBare is needed/)
})

test("a tracking setup that fails is final and names the checkout left on disk", async (t) => {
  const { scratch, source, verifyBare } = widget(t)
  scratch.interceptGit(`case " $* " in *' branch.topic/one.merge '*) echo 'fatal: fixture refusal' >&2; exit 1;; esac
exec "$real_git" "$@"`)
  const checkout = join(source, "topic-one")
  await assert.rejects(createClonedCheckout(source, "acme/widget", "topic/one", "topic-one", { verifyBare }),
    final(`Could not configure branch tracking for topic/one: fatal: fixture refusal\nCheckout worktree left at ${checkout}`))
  assert.equal(existsSync(join(checkout, "readme")), true)
})

test("an origin-only branch is taken at the commit it was listed at now, wherever origin's ref goes meanwhile", async (t) => {
  const { scratch, main, topic, git, clone, assertCheckout } = widget(t)
  // Every step from the branch's creation on finds origin's ref elsewhere.
  before(scratch, "*' update-ref '* | *' worktree add '* | *' read-tree '*",
    `"$real_git" --git-dir="$bare" update-ref refs/remotes/origin/topic/one ${main}`)
  await clone("topic/one", "topic-one", "remote")
  assertCheckout("topic-one", "topic/one", topic)
  assert.equal(git("rev-parse", "refs/remotes/origin/topic/one"), main, "the ref did move")
})

for (const [kind, branch, child] of [["remote", "topic/one", "topic-one"], ["local", "main", "main"]] as const) {
  test(`a cloned ${kind} branch can't move while its checkout is registered, filled and set up`, async (t) => {
    const { scratch, main, topic, clone, assertCheckout } = widget(t)
    const [tip, other] = kind === "remote" ? [topic, main] : [main, topic]
    before(scratch, `*' worktree add '* | *' read-tree '* | *' branch.${branch}.'*`,
      `"$real_git" --git-dir="$bare" update-ref refs/heads/${branch} ${other} 2>/dev/null; echo $? >>"$TMPDIR/moves"`)
    await clone(branch, child, kind)
    assert.equal(readFileSync(scratch.path("moves"), "utf8"), "128\n".repeat(kind === "remote" ? 4 : 2))
    assertCheckout(child, branch, tip)
  })
}

test("a name that something takes before an origin-only branch is created is refused, and what took it stays", async (t) => {
  const { scratch, main, topic, source, git, clone } = widget(t)
  const registry = git("worktree", "list", "--porcelain")
  for (const [take, taken] of [
    ["symbolic-ref refs/heads/topic/one refs/heads/somebody-else", "refs/heads/somebody-else"],   // dangling
    [`update-ref refs/heads/topic/one ${main}`, ""], [`update-ref refs/heads/topic/one ${topic}`, ""],
  ] as const) {
    before(scratch, "*' update-ref --no-deref refs/heads/topic/one '*", `"$real_git" --git-dir="$bare" ${take}`)
    const refs = () => git("for-each-ref", "--format=%(refname) %(objectname)")
    const listed = refs()
    await assert.rejects(clone("topic/one", "topic-one", "remote"), final(/^(?:fatal|error): /))
    if (taken) {
      assert.equal(git("symbolic-ref", "refs/heads/topic/one"), taken)
      assert.equal(refs(), listed, "the other name's target wasn't created")
      git("symbolic-ref", "--delete", "refs/heads/topic/one")
    } else {
      assert.equal(git("rev-parse", "refs/heads/topic/one"), take.split(" ").at(-1))
      git("update-ref", "-d", "refs/heads/topic/one")
    }
    assert.equal(refs(), listed)
  }
  assert.equal(git("worktree", "list", "--porcelain"), registry)
  assert.deepEqual(readdirSync(source).sort(), [".bare", ".git"])
})

test("a cloned branch that moves before Git locks it gets no checkout", async (t) => {
  const { scratch, main, topic, source, git, clone } = widget(t)
  const registry = git("worktree", "list", "--porcelain")
  for (const [branch, kind, other, message] of [
    ["main", "local", topic, "Branch changed or could not be locked: main. No checkout prepared."],
    ["topic/one", "remote", main, "Branch changed after creation: topic/one. No checkout prepared."],
  ] as const) {
    before(scratch, "*' update-ref --no-deref --stdin '*", `"$real_git" --git-dir="$bare" update-ref refs/heads/${branch} ${other}`)
    await assert.rejects(clone(branch, "child", kind), final(message))
    assert.equal(git("rev-parse", `refs/heads/${branch}`), other)
  }
  assert.equal(git("worktree", "list", "--porcelain"), registry)
  assert.deepEqual(readdirSync(source).sort(), [".bare", ".git"])
})

test("creating a cloned branch and its checkout runs no hook", async (t) => {
  const { scratch, main, bare, git, clone } = widget(t)
  const ran = scratch.path("ran")
  mkdirSync(ran)
  for (const hook of ["reference-transaction", "post-checkout", "post-index-change"]) {
    scratch.write(bare, { [`hooks/${hook}`]: `#!/bin/sh\ncat >/dev/null\ntouch "$TMPDIR/ran/${hook}"\n` })
    chmodSync(join(bare, "hooks", hook), 0o755)
  }
  await clone("topic/one", "topic-one", "remote")
  await clone("main", "main", "local")
  assert.deepEqual(readdirSync(ran), [])
  git("branch", "control", main)
  assert.deepEqual(readdirSync(ran), ["reference-transaction"], "the hooks work")
})
