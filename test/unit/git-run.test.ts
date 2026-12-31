// The Git runner (src/git/run.ts) against the real Git and scratch repositories.
// Covers the Git side of B34 (runs from "/", repository-redirecting variables stripped, transports
// disabled), and the runner rules B28/B29/B40 rely on: explicit transports, no prompts, a timeout, and
// cancellation that takes the ssh/helper processes with it but leaves no lock file (B41).
import { test } from "node:test"
import type { TestContext } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs"
import { Refusal, git, gitChecked, gitEnvironment } from "../../src/git/run.ts"
import { ScratchGit, isRunning, kill, waitFor } from "../support/git-fixture.ts"

const ADDRESS = "git@github.com:acme/widget.git"
const NEVER_MS = 600_000   // a time limit that only `expire` lets pass
const HANG = { timeout: 30_000 }   // these would wait forever, not fail, if the runner did
const FOREVER = "n=0; while [ $((n += 1)) -le 600 ]"   // in a shell, with a sleep of 0.1 s: longer than any test, but not for good

/** Let a time limit of NEVER_MS pass at will: by calling the returned function, not by waiting. */
function timeLimit(t: TestContext): () => void {
  const start = setTimeout
  let expire: (() => void) | undefined
  t.mock.method(globalThis, "setTimeout", (run: () => void, ms: number) => {
    if (ms === NEVER_MS) expire = run
    return start(run, ms)
  })
  return () => expire!()
}

/** A scratch tree with a one-commit local repository that ADDRESS reaches only through a logged transport. */
function hosted(t: { after(fn: () => void): void }) {
  const scratch = ScratchGit.create(t)
  const seed = scratch.init("seed")
  const commit = scratch.commit(seed, "seed", { "readme": "hello\n" })
  const origin = scratch.init("upstream.git", { bare: true })
  scratch.git("-C", seed, "push", "-q", origin, "main")
  scratch.git("-C", origin, "config", "uploadpack.allowFilter", "true")
  scratch.git("-C", origin, "config", "uploadpack.allowAnySHA1InWant", "true")
  return { scratch, commit, origin: scratch.hostedOrigin(origin, ADDRESS) }
}

test("the environment drops every variable Git calls repository-local except the config overrides", (t) => {
  const scratch = ScratchGit.create(t)
  const local = scratch.git("rev-parse", "--local-env-vars").trim().split("\n")
  assert.ok(local.includes("GIT_DIR"))
  const base: NodeJS.ProcessEnv = { PATH: "/bin", GIT_SSH_COMMAND: "ssh -i key", GIT_CEILING_DIRECTORIES: "/x",
                                   ...Object.fromEntries(local.map((name) => [name, "/bad"])) }
  for (const allowTransport of [false, true]) {
    const env = gitEnvironment(base, { allowTransport })
    assert.deepEqual([...local, "GIT_CEILING_DIRECTORIES"].filter((name) => name in env).sort(),
      ["GIT_CONFIG_COUNT", "GIT_CONFIG_PARAMETERS"])
    assert.equal(env.PATH, "/bin")
    assert.equal(env.GIT_SSH_COMMAND, "ssh -i key", "the user's ssh command is kept")
  }
  assert.equal(base.GIT_DIR, "/bad", "the caller's environment is not modified")
})

test("a remote is reached only with allowTransport", async (t) => {
  const { scratch, commit, origin } = hosted(t)
  const refused = await git(["ls-remote", ADDRESS], { env: scratch.env })
  assert.notEqual(refused.code, 0)
  assert.deepEqual(origin.contacts(), [])
  const listed = await git(["ls-remote", ADDRESS, "refs/heads/main"], { env: scratch.env, allowTransport: true })
  assert.deepEqual([listed.code, listed.stdout], [0, `${commit}\trefs/heads/main\n`])
  assert.deepEqual(origin.contacts(), [ADDRESS])
})

test("reading a missing object of a partial clone doesn't fetch it", async (t) => {
  const { scratch, origin } = hosted(t)
  const env = scratch.env
  const partial = scratch.path("partial.git")
  await gitChecked(["clone", "-q", "--bare", "--filter=blob:none", ADDRESS, partial], { env, allowTransport: true })
  const contacts = origin.contacts().length
  const read = (allowTransport: boolean) => git(["-C", partial, "cat-file", "-p", "main:readme"], { env, allowTransport })
  assert.notEqual((await read(false)).code, 0)
  assert.equal(origin.contacts().length, contacts)
  assert.equal((await read(true)).stdout, "hello\n")   // the blob really was missing
  assert.equal(origin.contacts().length, contacts + 1)
})

test("Git gets the exact arguments, no input, and runs from / unless told otherwise", async (t) => {
  const scratch = ScratchGit.create(t)
  scratch.interceptGit(`pwd -P; cat; printf '<%s>' "$@"`)
  const args = ["-C", "$(touch pwned); `id`", "two  spaces", "*", ""]
  const shown = args.map((arg) => `<${arg}>`).join("")
  assert.equal((await git(args, { env: scratch.env })).stdout, "/\n" + shown)
  assert.equal((await git(args, { env: scratch.env, cwd: scratch.home })).stdout, `${scratch.home}\n${shown}`)
})

test("a failure is a result, and gitChecked explains it without controls", async (t) => {
  const scratch = ScratchGit.create(t)
  const env = scratch.env
  const failed = await git(["--git-dir=" + scratch.path("absent"), "rev-parse"], { env })
  assert.equal(failed.code, 128)
  assert.match(failed.stderr, /not a git repository/)
  await assert.rejects(gitChecked(["--git-dir=" + scratch.path("absent"), "rev-parse"], { env }),
    (error) => error instanceof Refusal && /^fatal: not a git repository/.test(error.message))
  scratch.interceptGit(`printf 'red \\033[31m\\nsecond\\n' >&2; exit 7`)
  await assert.rejects(gitChecked(["x"], { env }), new Refusal("red  [31m\nsecond"))
  scratch.interceptGit("exit 7")
  await assert.rejects(gitChecked(["x"], { env }), new Refusal("Git exited with status 7."))
})

test("a missing Git is explained; a missing working directory isn't mistaken for it", async (t) => {
  const scratch = ScratchGit.create(t)
  const missing = await git(["version"], { env: { PATH: scratch.home } })
  assert.equal(missing.code, -1)
  assert.equal(missing.spawnError, "Git wasn't found on PATH; it's needed to check Git repositories.")
  const nowhere = await git(["version"], { env: scratch.env, cwd: scratch.path("absent") })
  assert.equal(nowhere.code, -1)
  assert.match(nowhere.spawnError ?? "", /^Couldn't run Git: /)
})

test("large output arrives whole, and output that isn't UTF-8 stays exact in stdoutBytes", async (t) => {
  const scratch = ScratchGit.create(t)
  const seed = scratch.init("seed")
  const large = "0123456789abcde\n".repeat(200_000)
  scratch.commit(seed, "seed", { large })
  assert.ok((await git(["-C", seed, "cat-file", "-p", "HEAD:large"], { env: scratch.env })).stdout === large)
  scratch.interceptGit(`printf 'a\\377b'`)
  const odd = await git([], { env: scratch.env })
  assert.deepEqual([...odd.stdoutBytes], [0x61, 0xff, 0x62])
  assert.equal(odd.stdout, "a�b")
})

test("a timeout kills Git and its transport", HANG, async (t) => {
  const { scratch, origin } = hosted(t)
  origin.mode("hold")
  const expire = timeLimit(t)
  const listing = git(["ls-remote", ADDRESS], { env: scratch.env, allowTransport: true, timeoutMs: NEVER_MS })
  const pid = await waitFor("the transport to be held", () => origin.held())
  expire()
  const stalled = await listing
  assert.equal(stalled.timedOut, true)
  assert.notEqual(stalled.code, 0)
  await waitFor("the transport to be killed", () => !isRunning(pid))
  await assert.rejects(gitChecked(["ls-remote", ADDRESS], { env: scratch.env, allowTransport: true, timeoutMs: 500 }),
    (error) => error instanceof Refusal && error.message.startsWith("Git timed out after 0.5 seconds."))
})

test("an abort kills Git and its transport; an already aborted call starts nothing", async (t) => {
  const { scratch, origin } = hosted(t)
  origin.mode("hold")
  const cancel = new AbortController()
  const listing = git(["ls-remote", ADDRESS], { env: scratch.env, allowTransport: true, signal: cancel.signal })
  const pid = await waitFor("the transport to be held", () => origin.held())
  cancel.abort()
  const aborted = await listing
  assert.equal(aborted.aborted, true)
  assert.equal(aborted.timedOut, undefined)
  await waitFor("the transport to be killed", () => !isRunning(pid))

  const started = scratch.recordGit()
  assert.equal((await git(["version"], { env: scratch.env, signal: cancel.signal })).aborted, true)
  await assert.rejects(gitChecked(["version"], { env: scratch.env, signal: cancel.signal }), { name: "AbortError" })
  assert.deepEqual(started(), [])
})

test("Git and its transport don't outlive the process that started them", async (t) => {
  const { scratch, origin } = hosted(t)
  origin.mode("hold")
  const script = scratch.path("caller.mjs")
  writeFileSync(script, `
    import { git } from ${JSON.stringify(new URL("../../src/git/run.ts", import.meta.url).href)}
    git(["ls-remote", ${JSON.stringify(ADDRESS)}], { allowTransport: true })
    process.stdin.on("data", () => process.exit(0))
  `)
  const caller = spawn(process.execPath, [script], { env: scratch.env, stdio: ["pipe", "ignore", "inherit"] })
  t.after(() => { caller.kill("SIGKILL") })
  const pid = await waitFor("the transport to be held", () => origin.held())
  assert.ok(isRunning(pid))
  caller.stdin.write("exit\n")
  await waitFor("the transport to be killed", () => !isRunning(pid))
})

test("a process that Git leaves behind holding its output doesn't delay the result", async (t) => {
  const scratch = ScratchGit.create(t)
  const pidFile = scratch.path("left-behind")
  const leftBehind = () => Number(readFileSync(pidFile, "utf8"))
  scratch.beforeRemoval(() => kill(leftBehind()))
  scratch.interceptGit(`echo complete\nsleep 600 &\necho $! >'${pidFile}'`)
  const done = await git(["fetch"], { env: scratch.env, timeoutMs: 60_000 })
  assert.deepEqual([done.code, done.stdout, done.timedOut], [0, "complete\n", undefined])
  assert.ok(isRunning(leftBehind()), "only a timeout or an abort kills what Git started")
})

/** The process ID that a stand-in for Git writes to $TMPDIR/pid, once it has. It's killed before the tree is removed. */
function standIn(scratch: ScratchGit): () => Promise<number> {
  const read = () => existsSync(scratch.path("pid")) ? Number(readFileSync(scratch.path("pid"), "utf8")) : 0
  scratch.beforeRemoval(() => { if (read() && isRunning(read())) kill(read()) })
  return () => waitFor("the stand-in", () => read() || undefined)
}

test("a process that Git leaves behind writing forever doesn't delay the result forever", HANG, async (t) => {
  const scratch = ScratchGit.create(t)
  standIn(scratch)
  scratch.interceptGit(`echo complete\n(${FOREVER}; do echo noise; sleep 0.1; done) &\necho $! >"$TMPDIR/pid"`)
  const done = await git(["fetch"], { env: scratch.env })
  assert.deepEqual([done.code, done.stdout.split("\n")[0], done.timedOut, done.aborted], [0, "complete", undefined, undefined])
})

for (const why of ["timedOut", "aborted"] as const) {
  test(`${why}: what Git leaves behind is ended too, and output that can't be known to be complete isn't used`, HANG, async (t) => {
    const scratch = ScratchGit.create(t)
    const helper = standIn(scratch)
    const run = async () => {
      const expire = timeLimit(t)
      const cancel = new AbortController()
      const running = git(["fetch"], { env: scratch.env, timeoutMs: NEVER_MS, signal: cancel.signal })
      await waitFor("the helper", () => existsSync(scratch.path("ready")))
      if (why === "aborted") cancel.abort()
      else expire()
      return { pid: await helper(), result: await running }
    }
    // Without SIGTERM, so that it doesn't matter whether Git itself has quite ended by then.
    const leaveBehind = (command: string) =>
      scratch.interceptGit(`trap '' TERM\necho complete\n${command} &\necho $! >"$TMPDIR/pid"`)
    // In Git's process group: it's killed, the pipes close, and Git's success stands.
    leaveBehind(`(touch "$TMPDIR/ready"; ${FOREVER}; do echo noise; sleep 0.1; done)`)
    const ended = await run()
    assert.deepEqual([ended.result.code, ended.result.stdout.split("\n")[0], ended.result[why]], [0, "complete", undefined])
    await waitFor("the helper's end", () => !isRunning(ended.pid))

    // In a session of its own: it's out of reach, and still holds the pipes.
    for (const name of ["pid", "ready"]) rmSync(scratch.path(name))
    leaveBehind(`/usr/bin/perl -MPOSIX -e 'POSIX::setsid(); alarm 60; $| = 1; open F, ">$ENV{TMPDIR}/ready"; while (print "noise\\n") { sleep 1 }'`)
    const cut = await run()
    assert.deepEqual([cut.result.code, cut.result[why]], [0, true])
  })
}

test("a Git that is stopped leaves no lock file behind", HANG, async (t) => {
  const scratch = ScratchGit.create(t)
  const seed = scratch.init("seed")
  const commit = scratch.commit(seed, "seed")
  // Git runs this hook while it holds the ref's lock.
  scratch.write(seed, { ".git/hooks/reference-transaction": `#!/bin/sh\n[ "$1" = prepared ] || exit 0\ntouch "$TMPDIR/locked"\nexec sleep 60\n` })
  chmodSync(scratch.path(seed, ".git/hooks/reference-transaction"), 0o755)
  const lock = scratch.path(seed, ".git/refs/heads/new.lock")
  const cancel = new AbortController()
  const update = git(["-C", seed, "update-ref", "refs/heads/new", commit], { env: scratch.env, signal: cancel.signal })
  await waitFor("the lock", () => existsSync(scratch.path("locked")))
  assert.equal(existsSync(lock), true)
  cancel.abort()
  assert.equal((await update).aborted, true)
  assert.equal(existsSync(lock), false)
})

test("Git can finish cleaning up even if a wrapper around it ends first", HANG, async (t) => {
  const scratch = ScratchGit.create(t)
  scratch.interceptGit(`(trap 'sleep 0.3; touch "$TMPDIR/cleaned"; exit' TERM
touch "$TMPDIR/ready"
${FOREVER}; do sleep 0.1; done) &
wait`)
  const cancel = new AbortController()
  const running = git(["fetch"], { env: scratch.env, signal: cancel.signal })
  await waitFor("the wrapped Git", () => existsSync(scratch.path("ready")))
  cancel.abort()
  assert.equal((await running).aborted, true)
  assert.equal(existsSync(scratch.path("cleaned")), true)
})

test("a Git that ignores the request to stop is killed", HANG, async (t) => {
  const scratch = ScratchGit.create(t)
  const stubborn = standIn(scratch)
  scratch.interceptGit(`trap '' TERM\necho $$ >"$TMPDIR/pid"\n${FOREVER}; do sleep 0.1; done`)
  const cancel = new AbortController()
  const running = git(["fetch"], { env: scratch.env, signal: cancel.signal })
  const pid = await stubborn()
  cancel.abort()
  assert.equal((await running).aborted, true)
  assert.equal(isRunning(pid), false)
})

test("Git doesn't start in a directory that has taken the expected one's name", async (t) => {
  const scratch = ScratchGit.create(t)
  const started = scratch.recordGit()
  const cwd = scratch.path("work")
  mkdirSync(cwd)
  const { dev, ino } = statSync(cwd, { bigint: true })
  const inside = { env: scratch.env, cwd, cwdIdentity: `${dev}:${ino}` }
  assert.equal((await git(["-c", "a.b=two  words", "config", "a.b"], inside)).stdout, "two  words\n")
  renameSync(cwd, scratch.path("moved"))
  mkdirSync(cwd)
  await assert.rejects(gitChecked(["init"], inside), new Refusal("The working directory was replaced."))
  assert.deepEqual(started(), ["-c a.b=two  words config a.b"])
})
