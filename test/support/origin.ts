// Scratch repositories whose origin is a local bare repository, for the tests of src/git/origin.ts (test/unit/git-origin*).
// Every contact goes through a local transport that logs it, and Git is allowed no protocol but those and files.
import type { TestContext } from "node:test"
import assert from "node:assert/strict"
import { chmodSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { Refusal } from "../../src/git/run.ts"
import { ChildNameConflict, PreflightRefused, listLocalBranches } from "../../src/git/branches.ts"
import { OriginCheckFailed, createNamedCheckout, previewNamedBranch } from "../../src/git/origin.ts"
import type { NewBranch } from "../../src/git/origin.ts"
import { ScratchGit } from "./git-fixture.ts"
import type { Cleanup } from "./git-fixture.ts"
import { refusal } from "./refusal.ts"

export const ADDRESS = "https://fixture.invalid/acme/atlas.git"
export const NEVER_MS = 600_000   // longer than any wait here, so that only a cancel can end a contact
export const SHOWN = { baseName: "Desk", roots: new Map<string, string>() }

/** Let the only pending time limit of ms pass at will: by calling the returned function, not by waiting. */
export function timeLimit(t: TestContext, ms: number): () => void {
  const pending = new Map<NodeJS.Timeout, () => void>()
  const real = { setTimeout, clearTimeout }
  const mocks = [
    t.mock.method(globalThis, "setTimeout", (run: () => void, delay: number) => {
      const timer = real.setTimeout(run, delay)
      if (delay === ms) pending.set(timer, run)
      return timer
    }),
    t.mock.method(globalThis, "clearTimeout", (timer: NodeJS.Timeout) => {
      pending.delete(timer)
      real.clearTimeout(timer)
    }),
  ]
  return () => {
    for (const { mock } of mocks) mock.restore()
    assert.equal(pending.size, 1, `time limits of ${ms} ms`)
    for (const run of pending.values()) run()
  }
}

/** A refusal that no screen offers to correct or retry. */
export function final(message: string | RegExp) {
  return (error: unknown) => {
    for (const type of [ChildNameConflict, PreflightRefused, OriginCheckFailed]) assert.ok(!(error instanceof type), String(error))
    return refusal(Refusal, message)(error)
  }
}

/** A commit function whose commits are a minute apart, the first one a minute after `clock`. */
function committer(scratch: ScratchGit, clock: number) {
  return (checkout: string, files: Record<string, string> = {}) => {
    scratch.env.GIT_COMMITTER_DATE = `${clock += 60} +0000`
    return scratch.commit(checkout, "fixture " + clock, files)
  }
}

/** For a template: a repository "seed" and its bare copy "origin.git", both with one commit on main. */
export function published(scratch: ScratchGit) {
  const seed = scratch.init("seed")
  const main = committer(scratch, 1_700_000_000)(seed, { readme: "default" })
  const originPath = scratch.path("origin.git")
  scratch.git("clone", "-q", "--bare", "--", seed, originPath)
  return { seed, main, originPath }
}

/** What tests do with a copy of such a template, which is this process's Git environment from here on. */
export function publisher<T extends ReturnType<typeof published> & { scratch: ScratchGit }>(t: Cleanup, at: T) {
  const { scratch, seed, main, originPath } = at
  scratch.install(t)
  const commit = committer(scratch, 1_700_000_060)
  /** Put a new commit with files, on top of start, on origin's branch; returns the commit. */
  const publish = (branch: string, files: Record<string, string> = {}, start = main) => {
    scratch.git("-C", seed, "checkout", "-q", "--detach", start)
    const tip = commit(seed, files)
    scratch.git("-C", seed, "push", "-q", originPath, `+HEAD:refs/heads/${branch}`)
    return tip
  }
  return { ...at, commit, publish, atOrigin: (...args: string[]) => scratch.git("-C", originPath, ...args).trim() }
}

/** Hooks, a file and a configured one, that would record the ref changes of the repository; returns a reader. */
export function recordRefHooks(scratch: ScratchGit, bare: string): () => string[] {
  const record = (name: string) => `[ "$1" != committed ] || sed "s|^|${name} |" >>"$TMPDIR/hooked"`
  scratch.write(bare, { "hooks/reference-transaction": `#!/bin/sh\n${record("file")}\n` })
  chmodSync(join(bare, "hooks/reference-transaction"), 0o755)
  scratch.command("configured-hook", `${record("configured")}\n`)
  scratch.configureGlobally("hook.fixture.event", "reference-transaction")
  scratch.configureGlobally("hook.fixture.command", "configured-hook")
  const hooked = scratch.path("hooked")
  return () => existsSync(hooked) ? readFileSync(hooked, "utf8").split("\n").filter(Boolean) : []
}

/** recordRefHooks' hooks haven't run, though they do on an ordinary fetch. (Older versions have no configured ones.) */
export function assertHooksWork(scratch: ScratchGit, bare: string, hooked: () => string[]): void {
  assert.deepEqual(hooked(), [])
  scratch.git("-C", bare, "fetch", "-q", "origin", "+refs/heads/*:refs/remotes/control/*")
  const seen = new Set(hooked().map((line) => line.split(" ")[0]))
  assert.ok(seen.has("file"), "the hook works on a fetch")
  assert.equal(seen.has("configured"), /^hook\..*\.event$/m.test(scratch.git("help", "-c")))
}

const withOriginal = ScratchGit.template((scratch) => {
  const at = published(scratch)
  const bare = scratch.bareContainer("atlas")
  scratch.git("-C", bare, "fetch", "-q", at.originPath, "main")
  const original = scratch.addCheckout(bare, "atlas/original", "main", { start: at.main })
  writeFileSync(join(original, "readme"), "unfinished edits")
  return { ...at, bare, source: scratch.path("atlas"), original, origin: scratch.hostedOrigin(at.originPath, ADDRESS) }
})

/**
 * Bare container "atlas" with checkout "original" of main and an unfinished edit in it. `connect` makes a copy of
 * its main, "origin.git", its origin, with the usual fetch configuration.
 */
export function atlas(t: Cleanup) {
  const at = publisher(t, withOriginal(t))
  const { scratch, main, bare, source, original } = at
  const git = (...args: string[]) => scratch.git("-C", bare, ...args).trim()
  const identityOf = async (from: string) => (await listLocalBranches(from, SHOWN)).identity
  const registry = () => git("worktree", "list", "--porcelain")

  return {
    ...at, git, identityOf, registry,
    connect: (url = ADDRESS) => { git("remote", "add", "origin", url) },
    /**
     * Make origin a transport that runs script (sh) before serving each contact but the first. Git asks origin
     * for its branches first and fetches second. The script finds the scratch root at $TMPDIR.
     */
    beforeFetch: (script: string) => {
      scratch.command("fixture-race", `unset GIT_DIR GIT_COMMON_DIR GIT_WORK_TREE
if ! mkdir "$TMPDIR/first-contact" 2>/dev/null; then
${script}
fi
exec git upload-pack "$TMPDIR/origin.git"
`)
      git("config", "remote.origin.url", "ext::fixture-race")
    },
    /** Checkout "feature", outside the container, with a commit that has apps/cli, and an unfinished edit there. */
    feature: () => {
      const checkout = scratch.addCheckout(bare, "feature", "feature", { start: main })
      const tip = at.commit(checkout, { "apps/cli/tool": "committed work" })
      writeFileSync(join(checkout, "apps/cli/tool"), "unfinished edits")
      return { checkout, tip, component: join(checkout, "apps/cli"), assertUnchanged: () => {
        assert.equal(scratch.git("-C", checkout, "rev-parse", "HEAD").trim(), tip)
        assert.equal(readFileSync(join(checkout, "apps/cli/tool"), "utf8"), "unfinished edits")
      } }
    },
    /** The proposal for a new branch. */
    propose: async (name: string, opts: { from?: string; offline?: boolean; timeoutMs?: number; signal?: AbortSignal } = {}) => {
      const { from = source, ...rest } = opts
      const named = await previewNamedBranch(from, name, { ...SHOWN, ...rest, identity: await identityOf(from) })
      assert.ok(named.kind === "new", `${name} is listed`)
      return named.proposal
    },
    create: async (proposal: NewBranch, child: string, from = source) =>
      createNamedCheckout(from, await identityOf(from), proposal, child),
    /** Checkout child of the container is on branch at commit, clean, and the original one is untouched. */
    assertCheckout: (branch: string, child: string, commit: string) => {
      const checkout = join(source, child)
      const there = (...args: string[]) => scratch.git("-C", checkout, ...args).trim()
      assert.deepEqual([there("symbolic-ref", "HEAD"), there("rev-parse", "HEAD"), there("status", "--porcelain")],
        [`refs/heads/${branch}`, commit, ""])
      assert.match(registry(), new RegExp(`^worktree ${checkout}$`, "m"))
      assert.equal(scratch.git("-C", original, "rev-parse", "HEAD").trim(), main)
      assert.equal(readFileSync(join(original, "readme"), "utf8"), "unfinished edits")
    },
    assertNoBranch: (name: string) => {
      assert.equal(git("for-each-ref", "refs/heads/" + name), "")
      assert.equal(existsSync(join(source, name.replaceAll("/", "-"))), false)
    },
    /** What plain Git takes for the branch's upstream, empty if nothing. */
    upstream: (branch: string) => git("for-each-ref", "--format=%(upstream)", "refs/heads/" + branch),
    pullsFrom: (branch: string) => ["remote", "merge"].map((key) => git("config", "--default", "", "--get", `branch.${branch}.${key}`)),
    /** Nothing is left of the private Git directories that fetches ran in. */
    assertNoLeftovers: () => {
      assert.deepEqual(readdirSync(scratch.root).filter((name) => name.startsWith("rex-")), [])
    },
  }
}
