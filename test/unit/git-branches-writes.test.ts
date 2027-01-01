// Local writes to a repository (src/git/branches.ts): what Git may run, and refs that stay locked meanwhile.
// Covers B41 (locked ref changes, also when cancelled or stalled) and the hooks and filters that B39 rules out.
import { test } from "node:test"
import type { TestContext } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { Refusal, gitChecked } from "../../src/git/run.ts"
import { RefChanged, RefUnconfirmed, localWriteOptions, noHooks, withLockedRef } from "../../src/git/branches.ts"
import { ScratchGit, isRunning, kill, waitFor } from "../support/git-fixture.ts"
import { refusal } from "../support/refusal.ts"
import { atlas } from "../support/branches.ts"

/** The settings in effect for a Git command with these options, by key. */
async function settings(options: string[]): Promise<Record<string, string>> {
  const { stdout } = await gitChecked([...options, "config", "--null", "--list"])
  return Object.fromEntries(stdout.split("\0").filter(Boolean).map((entry) => {
    const end = entry.indexOf("\n")
    return [entry.slice(0, end), entry.slice(end + 1)]
  }))
}

test("a local write has hooks, the file monitor, submodules and the filters in effect switched off, nothing else", async (t) => {
  const { scratch, bare, git } = atlas(t)
  const gitDir = "--git-dir=" + bare
  scratch.configureGlobally("filter.off.smudge", "expand")
  git("config", "filter.off.smudge", "")
  git("config", "filter.a=b.process", "run")
  git("config", "filter.clean-only.clean", "shrink")
  git("config", "hook.no=te.event", "post-index-change")
  git("config", "core.hooksPath", "hooks")
  git("config", "core.fsmonitor", "true")
  git("config", "submodule.recurse", "true")

  const refs = await settings([...await noHooks(gitDir), gitDir])
  assert.deepEqual([refs["core.hookspath"], refs["hook.no=te.enabled"]], ["/dev/null", "false"])

  const files = await settings([...await localWriteOptions(gitDir), gitDir])
  assert.deepEqual([files["core.hookspath"], files["hook.no=te.enabled"], files["core.fsmonitor"], files["submodule.recurse"]],
    ["/dev/null", "false", "false", "false"])
  const filter = (name: string) => ["process", "smudge", "clean", "required"].map((setting) => files[`filter.${name}.${setting}`])
  assert.deepEqual(filter("a=b"), ["", "", undefined, "true"], "a file that needs it fails")
  // A required filter without a program would make these fail too, though nothing of theirs would run.
  assert.deepEqual(filter("off"), [undefined, "", undefined, undefined])
  assert.deepEqual(filter("clean-only"), [undefined, undefined, "shrink", undefined])
})

test("without a repository, the hooks of the user's configuration are still switched off", async (t) => {
  const { scratch } = atlas(t)
  scratch.configureGlobally("hook.mine.event", "reference-transaction")
  const config = await settings(await noHooks())
  assert.deepEqual([config["core.hookspath"], config["hook.mine.enabled"]], ["/dev/null", "false"])
})

test("a filter whose name can't be passed to Git exactly refuses instead of possibly running", async (t) => {
  const { bare } = atlas(t)
  appendFileSync(join(bare, "config"), Buffer.concat([Buffer.from('[filter "caf'), Buffer.from([0xe9]), Buffer.from('"]\n\tsmudge = run\n')]))
  await assert.rejects(localWriteOptions("--git-dir=" + bare),
    refusal(Refusal, "Can't disable a Git filter whose name is not valid UTF-8."))
})

test("a locked ref can't be moved while the body runs, and changes only when it succeeds", async (t) => {
  const { scratch, seed, tip, bare, git } = atlas(t)
  const ref = "refs/heads/fix/picker"
  const next = scratch.commit(seed, "next")
  scratch.git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/other")
  const move = () => scratch.run(["git", "-C", bare, "update-ref", ref, next], { check: false }).status

  assert.equal(await withLockedRef(bare, ref, { verify: tip }, async () => move()), 128)
  assert.equal(git("rev-parse", ref), tip)

  const failure = new Error("body failed")
  await assert.rejects(withLockedRef(bare, ref, { update: next, from: tip }, async () => { throw failure }),
    (error) => error === failure)
  assert.equal(git("rev-parse", ref), tip)

  await withLockedRef(bare, ref, { update: next, from: tip }, async () => assert.equal(git("rev-parse", ref), tip))
  assert.equal(git("rev-parse", ref), next)
  await withLockedRef(bare, "refs/remotes/origin/new", { update: tip, from: "0".repeat(tip.length) }, async () => {})
  assert.equal(git("rev-parse", "refs/remotes/origin/new"), tip)
  assert.equal(git("update-ref", ref, tip), "", "no lock is left behind")
})

test("a ref that moved, appeared, became symbolic or is locked refuses before the body runs", async (t) => {
  const { scratch, seed, tip, bare, git } = atlas(t)
  const other = scratch.commit(seed, "other")
  scratch.git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/other")
  git("symbolic-ref", "refs/heads/alias", "refs/heads/fix/picker")
  git("branch", "locked", tip)
  writeFileSync(join(bare, "refs/heads/locked.lock"), "")
  for (const [name, change] of [
    ["fix/picker", { verify: other }], ["gone", { verify: tip }], ["alias", { verify: tip }], ["locked", { verify: tip }],
    ["fix/picker", { update: other, from: "0".repeat(40) }], ["alias", { update: other, from: tip }],
  ] as const) {
    const ref = `refs/heads/${name}`
    await assert.rejects(withLockedRef(bare, ref, change, async () => assert.fail("ran")),
      refusal(RefChanged, `Ref changed or could not be locked: ${ref}`))
  }
  assert.deepEqual([git("rev-parse", "fix/picker"), git("symbolic-ref", "refs/heads/alias")], [tip, "refs/heads/fix/picker"])
})

// A stand-in for the transaction's Git runs `script`; every other Git is the real one.
function interceptTransaction(scratch: ScratchGit, script: string): void {
  scratch.interceptGit(`case " $* " in *' update-ref --no-deref --stdin '*) echo $$ >"$TMPDIR/pid"\n${script}\nexit ;; esac\nexec "$real_git" "$@"`)
  scratch.beforeRemoval(() => { if (existsSync(scratch.path("pid")) && isRunning(transactionPid(scratch))) kill(-transactionPid(scratch)) })
}

const transactionPid = (scratch: ScratchGit) => Number(readFileSync(scratch.path("pid"), "utf8"))

/** Pass the real Git's first `count` replies on, then touch $TMPDIR/withheld and withhold the next one. */
const withholdAfter = (count: number) => `"$real_git" "$@" | {
	${'read -r line; echo "$line"; '.repeat(count)}read -r line
	touch "$TMPDIR/withheld"
	exec sleep 60
}`

/** Let withLockedRef's 30 s limit for a reply pass at will: by calling the returned function, not by waiting. */
function replyLimit(t: TestContext): () => void {
  const start = setTimeout
  let expire: (() => void) | undefined
  t.mock.method(globalThis, "setTimeout", (run: () => void, ms: number) => {
    if (ms === 30_000) expire = run
    return start(run, ms)
  })
  return () => expire!()
}

const HANG = { timeout: 30_000 }   // the defect these are about is a wait that never ends

test("cancelling while Git withholds the lock's confirmation ends Git, releases the lock and gives the reason", HANG, async (t) => {
  const { scratch, tip, bare, git } = atlas(t)
  const ref = "refs/heads/fix/picker"
  interceptTransaction(scratch, withholdAfter(0))
  const cancel = new AbortController()
  const reason = new Error("cancelled")
  const locked = assert.rejects(withLockedRef(bare, ref, { verify: tip }, async () => assert.fail("ran"), cancel.signal),
    (error) => error === reason)
  await waitFor("the withheld reply", () => existsSync(scratch.path("withheld")))
  await waitFor("the lock", () => existsSync(join(bare, ref + ".lock")))
  cancel.abort(reason)
  await locked
  assert.equal(existsSync(join(bare, ref + ".lock")), false)
  assert.equal(isRunning(transactionPid(scratch)), false)
  git("update-ref", ref, tip)
})

test("a Git that never confirms the lock is given up without a cancel, even if it can't be asked to stop", HANG, async (t) => {
  const { scratch, tip, bare } = atlas(t)
  interceptTransaction(scratch, "trap '' TERM\ntouch \"$TMPDIR/trapped\"\nn=0; while [ $((n += 1)) -le 600 ]; do sleep 0.1; done")
  const expire = replyLimit(t)
  const refused = assert.rejects(withLockedRef(bare, "refs/heads/fix/picker", { verify: tip }, async () => assert.fail("ran")),
    refusal(RefChanged, "Ref changed or could not be locked: refs/heads/fix/picker"))
  await waitFor("the stand-in", () => existsSync(scratch.path("trapped")))
  expire()
  await refused
  assert.equal(isRunning(transactionPid(scratch)), false)
})

test("an abort during the body stops before the commit", HANG, async (t) => {
  const { tip, bare, git } = atlas(t)
  const cancel = new AbortController()
  const reason = new Error("cancelled")
  const change = { update: tip, from: "0".repeat(tip.length) }
  await assert.rejects(withLockedRef(bare, "refs/heads/new", change, async () => cancel.abort(reason), cancel.signal),
    (error) => error === reason)
  assert.equal(git("for-each-ref", "refs/heads/new"), "")
  git("branch", "new", tip)   // nothing is left locked
})

for (const cancelled of [true, false]) {
  const how = cancelled ? "cancelled" : "stalled"
  /** Move refs/heads/new to tip. Once the commit is sent, cancel, or let the time limit pass. */
  const move = async (t: TestContext, { scratch, bare, tip }: ReturnType<typeof atlas>, sent: () => boolean) => {
    const expire = replyLimit(t)
    const cancel = new AbortController()
    const moved = withLockedRef(bare, "refs/heads/new", { update: tip, from: "0".repeat(tip.length) }, async () => "done", cancel.signal)
    const settled = moved.then(() => {}, () => {})
    await waitFor("the commit to be sent", sent)
    if (cancelled) cancel.abort(new Error("cancelled"))
    else expire()
    await settled
    assert.equal(isRunning(transactionPid(scratch)), false)
    return moved
  }

  test(`${how}: a commit that Git made without confirming it counts as made`, HANG, async (t) => {
    const at = atlas(t)
    interceptTransaction(at.scratch, withholdAfter(2))
    assert.equal(await move(t, at, () => existsSync(at.scratch.path("withheld"))), "done")
    assert.equal(at.git("rev-parse", "refs/heads/new"), at.tip)
  })

  test(`${how}: a commit that Git didn't make is an error, and one that can't be checked says so`, HANG, async (t) => {
    const at = atlas(t)
    const received = at.scratch.path("received")
    const sent = () => existsSync(received) && readFileSync(received, "utf8").endsWith("\0commit\0")
    const script = `printf 'start: ok\\nprepare: ok\\n'\ncat >"$TMPDIR/received"\nexec sleep 60`
    interceptTransaction(at.scratch, script)
    await assert.rejects(move(t, at, sent), cancelled ? { message: "cancelled" }
      : refusal(Refusal, "Could not complete the ref transaction for refs/heads/new"))
    assert.equal(at.git("for-each-ref", "refs/heads/new"), "")

    rmSync(received)
    at.scratch.interceptGit(`case " $* " in
*' update-ref --no-deref --stdin '*) echo $$ >"$TMPDIR/pid"\n${script} ;;
*' for-each-ref '*) ! grep -q commit "$TMPDIR/received" || exit 1 ;;
esac
exec "$real_git" "$@"`)
    await assert.rejects(move(t, at, sent),
      refusal(RefUnconfirmed, "Git didn't confirm the change of refs/heads/new; it may have been made."))
  })
}

test("the lock doesn't outlive the process that holds it", HANG, async (t) => {
  const { scratch, tip, bare, git } = atlas(t)
  const ref = "refs/heads/fix/picker"
  const script = scratch.path("caller.mjs")
  writeFileSync(script, `
    import { withLockedRef } from ${JSON.stringify(new URL("../../src/git/branches.ts", import.meta.url).href)}
    withLockedRef(${JSON.stringify(bare)}, ${JSON.stringify(ref)}, { verify: ${JSON.stringify(tip)} }, () => {
      console.log("locked")
      process.stdin.on("data", () => process.exit(0)).on("end", () => process.exit(1)) // the end: the test is gone
      return new Promise(() => {})
    })
  `)
  const caller = spawn(process.execPath, [script], { env: scratch.env, stdio: ["pipe", "pipe", "inherit"] })
  t.after(() => { caller.kill("SIGKILL") })
  await once(caller.stdout, "data")
  assert.equal(existsSync(join(bare, ref + ".lock")), true)
  caller.stdin.write("exit\n")
  await waitFor("the lock's end", () => !existsSync(join(bare, ref + ".lock")))
  git("update-ref", ref, tip)
})
