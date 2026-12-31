// Covers the detached-job part of B9–B11, A83 and A87: a submitted request
// outlives the launcher, and dismissal stops only the waiting. And of A33: a
// job's files are where nobody else can reach them, and only its own are read,
// written or removed, whatever takes the name of its directory. What can't be
// removed is said, by the switch and launch flows too (review-round3, Core #3).
import assert from "node:assert/strict"
import childProcess, { spawn, spawnSync } from "node:child_process"
import { once } from "node:events"
import fs, { chmodSync, existsSync, fstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs"
import { syncBuiltinESMExports } from "node:module"
import { dirname, join } from "node:path"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { fileURLToPath } from "node:url"
import type { AppApi, AppContext, MessageLines } from "../../src/app/api.ts"
import { JobLostError, openJob, startJob, waitJob, writeJobResult } from "../../src/jobs/detached.ts"
import { launchSession } from "../../src/launch/flow.ts"
import { SWITCH_GUIDANCE, switchToRunning } from "../../src/switch/flow.ts"
import type { SwitchResult } from "../../src/switch/job.ts"
import { CLIENT, HOST_SESSION, createFixture } from "../support/fixture.ts"

const JOBS_MODULE = new URL("../../src/jobs/detached.ts", import.meta.url).href
const HANG = { timeout: 30_000 } // a hang detector, never a speed check
const GIVE_UP_MS = 60_000 // when a wait that a failed or killed test left behind ends by itself

// The program a job runs: `program.mjs job KIND PAYLOAD_FILE`, as the bundle will.
const PROGRAM = `
import { existsSync, writeFileSync } from "node:fs"
import { openJob, writeJobResult } from ${JSON.stringify(JOBS_MODULE)}
const [verb, kind, file, ...rest] = process.argv.slice(2)
const { payload, resultPath } = openJob(file)
const deadline = Date.now() + ${GIVE_UP_MS}
async function appears(file) {
  while (!existsSync(file)) {
    if (Date.now() > deadline) process.exit(1)
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}
if (payload.started) writeFileSync(payload.started, "")
if (payload.gate) await appears(payload.gate)
if (kind === "crash") { console.error("boom: " + payload.why); process.exit(7) }
writeJobResult(resultPath, { verb, kind, rest, payload })
if (payload.finished) writeFileSync(payload.finished, "")
if (payload.exit) await appears(payload.exit)
`

function scratch(t: TestContext) {
  const tmp = mkdtempSync("/tmp/sst-jobs.")
  t.after(() => {
    spawnSync("pkill", ["-KILL", "-f", tmp]) // the jobs that a failed test left waiting
    rmSync(tmp, { recursive: true, force: true })
  })
  const program = join(tmp, "program.mjs")
  writeFileSync(program, PROGRAM)
  return { tmp, program, opts: { dir: join(tmp, "jobs"), argv0: [process.execPath, program] } }
}

async function until(what: string, check: () => boolean): Promise<void> {
  for (const deadline = Date.now() + GIVE_UP_MS; !check(); await sleep(10)) {
    if (Date.now() > deadline) throw new Error(`never: ${what}`)
  }
}

const ends = (pid: number) => until(`the end of ${pid}`, () => {
  try {
    return !process.kill(pid, 0)
  } catch {
    return true // gone
  }
})

const appears = (path: string) => until(path, () => existsSync(path))

/** Whether this process holds the directory open. Returned as a check for later, when it may be gone. */
function heldOpen(dir: string): () => boolean {
  const { dev, ino } = statSync(dir)
  return () => Array.from({ length: 256 }, (_, fd) => fd).some((fd) => {
    try {
      const info = fstatSync(fd)
      return info.dev === dev && info.ino === ino
    } catch {
      return false // not open
    }
  })
}

/** Everything in a directory, with what any write, replacement or removal there would change. */
function snapshot(dir: string) {
  const about = (path: string) => {
    const { ino, mode, mtimeNs } = statSync(path, { bigint: true })
    return { ino, mode, mtimeNs }
  }
  return { ...about(dir), files: readdirSync(dir).sort().map((name) => ({ name, ...about(join(dir, name)), text: readFileSync(join(dir, name), "utf8") })) }
}

/**
 * Put someone else's private directory in the place of a job's, with files of the same names as a job's and one more.
 * `moved` is where the job's own is now.
 */
function replaceDirectory(dir: string, more: Record<string, string> = {}): { moved: string; assertUntouched(): void } {
  const moved = `${dir}.moved`
  renameSync(dir, moved)
  return { moved, assertUntouched: occupy(dir, more) }
}

function occupy(dir: string, more: Record<string, string> = {}): () => void {
  mkdirSync(dir, { mode: 0o700 })
  const files = { "payload.json": "{}", "result.json": '"theirs"', "result.partial": "", stderr: "theirs", abandoned: "", keep: "", ...more }
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text)
  const before = snapshot(dir)
  return () => assert.deepEqual(snapshot(dir), before)
}

/** The job's own directory was cleaned up where it's now. Only macOS can remove it there. */
function assertCleanedUp(moved: string): void {
  assert.deepEqual(existsSync(moved) ? readdirSync(moved) : [], [])
  if (process.platform === "darwin") assert.equal(existsSync(moved), false)
}

/** Replace a function that src/ imports by name from a built-in module, for this test. */
function intercept(t: TestContext, module: object, name: string, replacement: (original: (...args: unknown[]) => unknown, args: unknown[]) => unknown) {
  const target = module as Record<string, (...args: unknown[]) => unknown>
  const original = target[name]!
  t.after(() => {
    target[name] = original
    syncBuiltinESMExports()
  })
  target[name] = (...args) => replacement(original, args)
  syncBuiltinESMExports()
}

// Paths to held directories depend on the platform, and the other one's don't exist here. That's a file system without any.
const OTHER = process.platform === "darwin" ? "linux" : "darwin"
const WITHOUT_HANDLES = `data:text/javascript,Object.defineProperty(process,"platform",{value:"${OTHER}"})`

function withoutHandles(t: TestContext) {
  const platform = Object.getOwnPropertyDescriptor(process, "platform")!
  Object.defineProperty(process, "platform", { ...platform, value: OTHER })
  t.after(() => Object.defineProperty(process, "platform", platform))
}

test("a job gets its kind and payload exactly, and its result comes back", HANG, async (t) => {
  const { opts } = scratch(t)
  const payload = { name: "it's $(touch pwned) ☀\n", nested: [1, null, { a: "" }] }
  const { resultPath } = startJob("create", payload, opts)
  assert.deepEqual(await waitJob(resultPath), { verb: "job", kind: "create", rest: [], payload })
  assert.deepEqual(readdirSync(opts.dir), [], "a finished job leaves no files")
})

test("a job's files are private", HANG, async (t) => {
  const { tmp, opts } = scratch(t)
  const gate = join(tmp, "gate")
  const { resultPath } = startJob("create", { gate }, opts)
  const dir = dirname(resultPath)
  assert.equal(statSync(dir).mode & 0o777, 0o700)
  for (const name of readdirSync(dir)) assert.equal(statSync(join(dir, name)).mode & 0o077, 0, name)
  writeFileSync(gate, "")
  await waitJob(resultPath)
})

test("a job outlives the launcher and the hangup of its terminal", HANG, async (t) => {
  const { tmp, program, opts } = scratch(t)
  const [gate, started] = [join(tmp, "gate"), join(tmp, "started")]
  // The launcher starts the job and exits at once. It leads its own process
  // group, which gets the hangup a closed terminal would send.
  const launcher = spawn(process.execPath, ["--input-type=module", "-e", `
import { startJob } from ${JSON.stringify(JOBS_MODULE)}
const [dir, runtime, program, payload] = process.argv.slice(1)
process.stdout.write(JSON.stringify(startJob("create", JSON.parse(payload), { dir, argv0: [runtime, program] })))
`, opts.dir, process.execPath, program, JSON.stringify({ gate, started })], { detached: true, stdio: ["ignore", "pipe", "inherit"] })
  let output = ""
  launcher.stdout.on("data", (chunk) => (output += chunk))
  const [code] = await once(launcher, "close") // its stdout closes too: the job doesn't hold it
  assert.equal(code, 0)
  const { resultPath, pid } = JSON.parse(output)
  await appears(started)
  assert.throws(() => process.kill(-launcher.pid!, "SIGHUP"), { code: "ESRCH" }, "the job is still in the launcher's process group")
  const { stdout } = spawnSync("ps", ["-o", "pgid=,tty=", "-p", String(pid)], { encoding: "utf8" })
  assert.match(stdout.trim(), new RegExp(`^${pid}\\s+\\?+$`), "the job leads its own group, without a terminal")

  assert.equal(existsSync(resultPath), false)
  writeFileSync(gate, "")
  await appears(resultPath)
  assert.equal(JSON.parse(readFileSync(resultPath, "utf8")).kind, "create") // complete as soon as it exists
})

test("dismissal stops the waiting, not the job, and the job then cleans up", HANG, async (t) => {
  const { tmp, opts } = scratch(t)
  const [gate, started, finished] = [join(tmp, "gate"), join(tmp, "started"), join(tmp, "finished")]
  const { resultPath } = startJob("create", { gate, started, finished }, opts)
  const held = heldOpen(dirname(resultPath))
  assert.equal(held(), true)
  const dismissal = new AbortController()
  const waiting = waitJob(resultPath, dismissal.signal)
  await appears(started)
  dismissal.abort(new Error("dismissed"))
  await assert.rejects(waiting, { message: "dismissed" })
  assert.equal(held(), false, "the launcher still holds the job's directory open")

  writeFileSync(gate, "")
  await appears(finished)
  assert.deepEqual(readdirSync(opts.dir), [])
})

test("dismissal just after the result cleans up too", HANG, async (t) => {
  const { tmp, opts } = scratch(t)
  const [finished, exit] = [join(tmp, "finished"), join(tmp, "exit")]
  const { resultPath, pid } = startJob("create", { finished, exit }, opts) // still running, past its own cleanup
  await appears(finished)
  await assert.rejects(waitJob(resultPath, AbortSignal.abort(new Error("dismissed"))), { message: "dismissed" })
  assert.deepEqual(readdirSync(opts.dir), [])
  writeFileSync(exit, "")
  await ends(pid)
})

test("a job that ends without a result is reported with its diagnostic, not waited for", HANG, async (t) => {
  const { opts } = scratch(t)
  const crashed = startJob("crash", { why: "no disk" }, opts)
  await assert.rejects(waitJob(crashed.resultPath), (error) => {
    assert.ok(error instanceof JobLostError)
    assert.equal(error.message, "The launch helper ended without a result (exit 7).\nboom: no disk")
    return true
  })
  const killed = startJob("create", { gate: "/nonexistent/gate" }, opts)
  process.kill(killed.pid, "SIGKILL")
  await assert.rejects(waitJob(killed.resultPath), { name: "JobLostError", message: "The launch helper ended without a result (signal SIGKILL)." })
  assert.deepEqual(readdirSync(opts.dir), [])
})

test("waiting on a result that startJob didn't place removes nothing", HANG, async (t) => {
  const { tmp } = scratch(t)
  const resultPath = join(tmp, "result.json")
  writeFileSync(resultPath, '{"kind":"other"}')
  assert.deepEqual(await waitJob(resultPath), { kind: "other" })
  assert.ok(existsSync(resultPath))
})

test("a job that can't start is an error at once, so nothing was requested", (t) => {
  const { opts } = scratch(t)
  assert.throws(() => startJob("create", {}, { ...opts, argv0: ["/nonexistent/node", "x"] }), { message: "Couldn't run /nonexistent/node." })
  assert.deepEqual(readdirSync(opts.dir), [])
})

test("a directory that others could use or redirect gets no job, and nothing is written there", (t) => {
  const { tmp, opts } = scratch(t)
  const started = join(tmp, "started")
  const refuses = (dir: string, message = `Unsafe job directory ${dir} (needs a private directory owned by you).`) =>
    assert.throws(() => startJob("create", { started }, { ...opts, dir }), { message })

  const [shared, target, link] = [join(tmp, "shared"), join(tmp, "target"), join(tmp, "link")]
  mkdirSync(shared)
  for (const mode of [0o770, 0o705, 0o701, 0o1777]) {
    chmodSync(shared, mode)
    refuses(shared)
  }
  mkdirSync(target, { mode: 0o700 })
  symlinkSync(target, link)
  refuses(link)
  refuses(`${link}/`)
  symlinkSync(join(tmp, "nowhere"), join(tmp, "dangling"))
  refuses(join(tmp, "dangling"))
  writeFileSync(join(tmp, "file"), "", { mode: 0o600 })
  refuses(join(tmp, "file"))
  const missing = join(tmp, "missing/jobs")
  refuses(missing, `Couldn't create the job directory ${missing}: no such file or directory`)
  const uid = process.getuid!()
  t.mock.method(process as { getuid(): number }, "getuid", () => uid + 1)
  refuses(target) // someone else's
  t.mock.restoreAll()

  assert.deepEqual([shared, target].map((dir) => readdirSync(dir)), [[], []])
  assert.deepEqual(readdirSync(tmp).sort(), ["dangling", "file", "link", "program.mjs", "shared", "target"])
})

test("a job refuses a payload that others could have changed", (t) => {
  const { tmp } = scratch(t)
  const dir = join(tmp, "job-shared")
  mkdirSync(dir)
  chmodSync(dir, 0o755)
  writeFileSync(join(dir, "payload.json"), "{}")
  const refuses = () =>
    assert.throws(() => openJob(join(dir, "payload.json")), { message: `Unsafe job directory ${dir} (needs a private directory owned by you).` })
  refuses()
  chmodSync(dir, 0o700)
  assert.deepEqual(openJob(join(dir, "payload.json")).payload, {})
  const uid = process.getuid!()
  t.mock.method(process as { getuid(): number }, "getuid", () => uid + 1)
  refuses() // someone else's
})

test("a directory with a job's name that startJob didn't make is left as it is", HANG, async (t) => {
  const { tmp, opts } = scratch(t)
  await waitJob(startJob("create", {}, opts).resultPath)
  const dir = join(opts.dir, "job-abc123")
  const assertUntouched = occupy(dir)
  const [payloadPath, resultPath] = [join(dir, "payload.json"), join(dir, "result.json")]
  assert.equal(await waitJob(resultPath), "theirs")
  await assert.rejects(waitJob(resultPath, AbortSignal.abort(new Error("dismissed"))), { message: "dismissed" })
  // A job that was started for another directory doesn't begin in it, nor pass that directory on to its programs.
  const { dev, ino } = statSync(tmp, { bigint: true })
  process.env.SESESSIONIST_JOB_DIRECTORY = `${dev}:${ino}`
  assert.throws(() => openJob(payloadPath), { message: `The job directory was replaced before the job began, so nothing was requested: ${dir}` })
  assert.equal(process.env.SESESSIONIST_JOB_DIRECTORY, undefined)
  assertUntouched()

  // One run by hand only publishes its result, although the directory is marked for cleaning up.
  writeJobResult(openJob(payloadPath).resultPath, "again")
  assert.deepEqual(readdirSync(dir).sort(), ["abandoned", "keep", "payload.json", "result.json", "stderr"])
  assert.equal(readFileSync(resultPath, "utf8"), '"again"')
})

// ---- A job directory whose name changes hands -------------------------------------

test("a replacement can't satisfy the wait and keeps all its files; the job's own result still arrives", HANG, async (t) => {
  const { tmp, opts } = scratch(t)
  const [gate, started] = [join(tmp, "gate"), join(tmp, "started")]
  const { resultPath } = startJob("create", { gate, started }, opts)
  await appears(started)
  const { moved, assertUntouched } = replaceDirectory(dirname(resultPath))
  const left: string[] = []
  const waiting = waitJob(resultPath, undefined, (warning) => left.push(warning)) // looks at once, and would find "theirs"
  writeFileSync(gate, "")
  assert.equal((await waiting as { kind: string }).kind, "create")
  assertUntouched()
  assertCleanedUp(moved)
  assert.deepEqual(left, process.platform === "darwin" ? [] // elsewhere, the directory itself stays where it was moved
    : [`Couldn't clean up the job directory ${dirname(resultPath)}: it was moved, replaced or removed`])
})

test("after a dismissal, neither the launcher nor the job marks or cleans up a replacement", HANG, async (t) => {
  const { tmp, opts } = scratch(t)
  const [gate, started, finished] = [join(tmp, "gate"), join(tmp, "started"), join(tmp, "finished")]
  const { resultPath } = startJob("create", { gate, started, finished }, opts)
  await appears(started)
  const { moved, assertUntouched } = replaceDirectory(dirname(resultPath))
  await assert.rejects(waitJob(resultPath, AbortSignal.abort(new Error("dismissed"))), { message: "dismissed" })
  assertUntouched()
  assert.ok(existsSync(join(moved, "abandoned")), "the job isn't told")
  writeFileSync(gate, "")
  await appears(finished)
  assertUntouched()
  assertCleanedUp(moved)
})

test("once a job's directory is gone, the outcome is unconfirmed at once, whatever has its name", HANG, async (t) => {
  const { tmp, opts } = scratch(t)
  const [gate, started, finished] = [join(tmp, "gate"), join(tmp, "started"), join(tmp, "finished")]
  const { resultPath, pid } = startJob("create", { gate, started, finished }, opts)
  await appears(started)
  const dir = dirname(resultPath)
  const held = heldOpen(dir)
  rmSync(dir, { recursive: true })
  const assertUntouched = occupy(dir)
  await assert.rejects(waitJob(resultPath), {
    name: "JobLostError",
    message: `The job directory was removed or replaced: ${dir}\nThe request may or may not have been carried out.`,
  })
  assert.equal(held(), false, "the launcher still holds the removed directory open")
  process.kill(pid, 0) // it wasn't stopped, and has yet to look for its directory
  writeFileSync(gate, "")
  await ends(pid)
  assert.equal(existsSync(finished), false, "the job published its result somewhere")
  assertUntouched()
  assert.deepEqual(readdirSync(opts.dir), [dir.slice(opts.dir.length + 1)])
})

test("a job begins only in the directory that was made for it", HANG, async (t) => {
  const { tmp, opts } = scratch(t)
  const started = join(tmp, "started")
  let replaced: ReturnType<typeof replaceDirectory>
  intercept(t, childProcess, "spawn", (original, args) => {
    const dir = dirname((args[1] as string[]).at(-1)!)
    replaced = replaceDirectory(dir, { "payload.json": JSON.stringify({ started }) })
    return original(...args)
  })
  await assert.rejects(waitJob(startJob("create", {}, opts).resultPath), (error: Error) => {
    assert.ok(error instanceof JobLostError)
    assert.match(error.message, /^The launch helper ended without a result \(exit 1\)\.[^]*The job directory was replaced before the job began, so nothing was requested: /)
    return true
  })
  assert.equal(existsSync(started), false, "it ran the replacement's payload")
  replaced!.assertUntouched()
  assertCleanedUp(replaced!.moved)
})

test("a start that fails cleans up after itself, not in a replacement", (t) => {
  const { opts } = scratch(t)
  let replaced: ReturnType<typeof replaceDirectory>
  intercept(t, childProcess, "spawn", (original, args) => {
    replaced = replaceDirectory(dirname((args[1] as string[]).at(-1)!))
    return original(...args)
  })
  assert.throws(() => startJob("create", {}, { ...opts, argv0: ["/nonexistent/node"] }), (error: Error) => {
    const [reason, left] = error.message.split("\n")
    assert.equal(reason, "Couldn't run /nonexistent/node.")
    if (process.platform === "darwin") assert.equal(left, undefined)
    return true
  })
  replaced!.assertUntouched()
  assertCleanedUp(replaced!.moved)
})

test("a directory swapped in as the job's is created gets no job, and keeps its files", (t) => {
  const { tmp, opts } = scratch(t)
  const started = join(tmp, "started")
  let assertUntouched = () => {}
  let dir = ""
  let mode = 0o700
  intercept(t, fs, "mkdtempSync", (original, args) => {
    dir = original(...args) as string
    renameSync(dir, `${dir}.moved`)
    occupy(dir)
    chmodSync(dir, mode)
    const before = snapshot(dir)
    assertUntouched = () => assert.deepEqual(snapshot(dir), before)
    return dir
  })
  assert.throws(() => startJob("create", { started }, opts), (error: Error) =>
    error.message === `The new job directory was replaced, and nothing in it was touched: ${dir}`)
  assertUntouched()
  mode = 0o755
  assert.throws(() => startJob("create", { started }, opts), (error: Error) =>
    error.message === `Unsafe job directory ${dir} (needs a private directory owned by you).`)
  assertUntouched()
  assert.equal(existsSync(started), false)
})

test("cleaning up removes only a job's own files, even from its own directory", HANG, async (t) => {
  const { tmp, opts } = scratch(t)
  const [gate, started] = [join(tmp, "gate"), join(tmp, "started")]
  const { resultPath } = startJob("create", { gate, started }, opts)
  await appears(started)
  const dir = dirname(resultPath)
  mkdirSync(join(dir, "theirs"))
  writeFileSync(join(dir, "theirs/keep"), "")
  writeFileSync(gate, "")
  const left: string[] = []
  assert.equal((await waitJob(resultPath, undefined, (warning) => left.push(warning)) as { kind: string }).kind, "create")
  assert.deepEqual(readdirSync(dir, { recursive: true }).sort(), ["theirs", "theirs/keep"])
  assert.deepEqual(left, [`Couldn't clean up the job directory ${dir}: directory not empty`])
})

// ---- Files that can't be removed --------------------------------------------------

test("a finished job's file that can't be removed is said, once; the result stands, and the other files go", HANG, async (t) => {
  const { opts } = scratch(t)
  intercept(t, fs, "unlinkSync", (original, args) => {
    if (String(args[0]).endsWith("/payload.json")) throw Object.assign(new Error("EIO: i/o error, unlink"), { code: "EIO", errno: -5 })
    return original(...args)
  })
  const left: string[] = []
  const { resultPath } = startJob("create", { secret: 1 }, opts)
  assert.deepEqual(await waitJob(resultPath, undefined, (warning) => left.push(warning)),
    { verb: "job", kind: "create", rest: [], payload: { secret: 1 } })
  const dir = dirname(resultPath)
  assert.deepEqual(left, [`Couldn't clean up the job directory ${dir}: i/o error`])
  assert.deepEqual(readdirSync(dir), ["payload.json"])

  // A job that ended without a result has only its error to say it in.
  const crashed = startJob("crash", { why: "no disk" }, opts)
  await assert.rejects(waitJob(crashed.resultPath, undefined, (warning) => left.push(warning)), { name: "JobLostError", message:
    "The launch helper ended without a result (exit 7).\nboom: no disk\n" +
    `Couldn't clean up the job directory ${dirname(crashed.resultPath)}: i/o error` })
  assert.equal(left.length, 1)
})

test("a clean finish has nothing to say, and neither has a dismissed wait", HANG, async (t) => {
  const { tmp, opts } = scratch(t)
  const left: string[] = []
  const onLeftover = (warning: string) => left.push(warning)
  await waitJob(startJob("create", {}, opts).resultPath, undefined, onLeftover)
  const finished = join(tmp, "finished")
  const { resultPath } = startJob("create", { finished }, opts)
  await appears(finished)
  writeFileSync(join(dirname(resultPath), "theirs"), "")
  await assert.rejects(waitJob(resultPath, AbortSignal.abort(new Error("dismissed")), onLeftover), { message: "dismissed" })
  assert.deepEqual(left, [])
})

/**
 * The real flows and jobs against the stand-in rex, which leaves a file in the directory of each job that runs it, so
 * that no job can be cleaned up. The app keeps what the user is told instead of showing it.
 */
function flows(t: TestContext) {
  const fx = createFixture(t)
  const bin = (name: string) => fileURLToPath(new URL(`../fixtures/bin/${name}`, import.meta.url))
  fx.writeTool("untidy-rex", `#!/bin/sh
for job in '${fx.path("jobs")}'/job-*; do [ ! -d "$job" ] || : >"$job/theirs"; done
FIXTURE_DIR='${fx.env.FIXTURE_DIR}' REX_SERVER='${fx.env.REX_SERVER}' exec '${process.execPath}' '${bin("rex")}' "$@"
`)
  const work = fx.path("work")
  mkdirSync(work)
  const context: AppContext = {
    env: fx.env, home: fx.env.HOME!, rex: { server: fx.env.REX_SERVER!, client: CLIENT, bin: fx.path("bin/untidy-rex") },
    definitions: { version: 1, presets: { dev: { base_dir: work, tabs: [{ label: "Main", layout: {} }] } }, projects: {} },
    state: { path: fx.path("state/mru.json") },
    jobs: { dir: fx.path("jobs"), argv0: [process.execPath, fileURLToPath(new URL("../../src/main.ts", import.meta.url))] },
    hostSession: HOST_SESSION, returnBlock: "block:work", launcherBlock: "block:fixture-launcher",
  }
  /** What the user is told at last, or was asked about; "" if the launcher just ends. */
  async function told(feature: (app: AppApi) => Promise<unknown>): Promise<string> {
    const end = Symbol("the end")
    let text = ""
    const stop = async (lines: MessageLines = []) => {
      text = lines.filter(Boolean).join("\n")
      throw end
    }
    const app = {
      context, snapshot: { associations: {} }, hooks: {}, releaseFocus() {}, notifyDamage: () => true,
      wait: async ({ task }: { task: (signal: AbortSignal) => Promise<unknown> }) =>
        ({ dismissed: false, value: await task(new AbortController().signal) }),
      error: stop, fail: stop, exit: () => stop(), dismiss: () => stop(),
    } as unknown as AppApi
    await feature(app).catch((error: unknown) => {
      if (error !== end) throw error
    })
    return text
  }
  /** These lines are the warnings about the job directories that are there now, which have only the stand-in's file. */
  const assertLeft = (lines: string[], count: number) => {
    const dirs = readdirSync(context.jobs.dir).map((name) => fx.path("jobs", name))
    assert.deepEqual([...lines].sort(), dirs.map((dir) => `Couldn't clean up the job directory ${dir}: directory not empty`).sort())
    assert.equal(lines.length, count)
    for (const dir of dirs) {
      assert.deepEqual(readdirSync(dir), ["theirs"])
      rmSync(dir, { recursive: true })
    }
  }
  return { fx, work, context, told, assertLeft }
}

test("a switch says what its job left behind, whether it was accepted or not", HANG, async (t) => {
  const { fx, told, assertLeft } = flows(t)
  const sessionId = "session:0000dddd"
  const [accepted, ...left] = (await told((app) => switchToRunning(app, { sessionId }))).split("\n")
  assert.equal(accepted, `Switch request accepted for ${sessionId}.`)
  assertLeft(left, 1)
  assert.equal(fx.selected(), sessionId)

  fx.setFlag("switch-error", "no such luck")
  const refused = (await told((app) => switchToRunning(app, { sessionId }))).split("\n")
  assert.deepEqual(refused.slice(0, -1), [`Couldn't switch to session ${sessionId}.`, "no such luck",
    "rex exit 1; the switch was not retried.", SWITCH_GUIDANCE])
  assertLeft(refused.slice(-1), 1)
})

test("a switch whose history isn't saved says both", HANG, async (t) => {
  const { context, told, assertLeft } = flows(t)
  const sessionId = "session:0000dddd"
  const result: SwitchResult = { status: "history-unsaved", error: "No room for it." }
  // The payload file is $2.
  context.jobs.argv0 = ["/bin/sh", "-c", `
cd "\${2%/*}" && : >theirs && echo '${JSON.stringify(result)}' >result.partial && /bin/mv result.partial result.json`]
  const [first, second, ...left] = (await told((app) => switchToRunning(app, { sessionId }))).split("\n")
  assert.deepEqual([first, second], [`Switch request accepted for ${sessionId}; history could not be saved.`, "No room for it."])
  assertLeft(left, 1)
})

test("a launch says what each of its jobs left behind, and still goes through", HANG, async (t) => {
  const { fx, work, context, told, assertLeft } = flows(t)
  const launch = (baseName: string) => told((app) =>
    launchSession(app, { kind: "adhoc", presetId: "dev", sourceDir: work, baseName, heading: `Couldn't launch ${baseName}.` }))
  const done = (await launch("One off")).split("\n")
  assert.equal(done.pop(), `Focus and app-switch requests accepted for session:created-1 at ${work}.`)
  assertLeft(done, 3) // the creation, the focus and the switch
  assert.equal(fx.selected(), "session:created-1")
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(context.state.path, "utf8")).sessions), ["session:created-1"])

  fx.setFlag("switch-error", "no such luck")
  const unconfirmed = (await launch("Another")).split("\n")
  assert.deepEqual(unconfirmed.slice(0, 2), [`Session created (session:created-2 at ${work}); switch request not confirmed.`, "no such luck"])
  assertLeft(unconfirmed.slice(-3), 3)

  fx.setFlag("create-error", "Error: too many sessions (status=409 code=conflict)")
  const refused = (await launch("A third")).split("\n")
  assert.ok(refused.some((line) => line.includes("too many sessions")), refused.join("\n"))
  assertLeft(refused.slice(-1), 1)
})

test("without paths to held directories, jobs work and clean up", HANG, async (t) => {
  const { program, opts } = scratch(t)
  withoutHandles(t)
  opts.argv0 = [process.execPath, "--import", WITHOUT_HANDLES, program]
  assert.equal((await waitJob(startJob("create", {}, opts).resultPath) as { kind: string }).kind, "create")
  assert.deepEqual(readdirSync(opts.dir), [])
})

test("without paths to held directories, a replacement is refused by both sides, and the job's files stay where they are", HANG, async (t) => {
  const { tmp, program, opts } = scratch(t)
  withoutHandles(t)
  opts.argv0 = [process.execPath, "--import", WITHOUT_HANDLES, program]
  for (const dismissed of [false, true]) {
    const [gate, started, finished] = [join(tmp, `gate-${dismissed}`), join(tmp, `started-${dismissed}`), join(tmp, `finished-${dismissed}`)]
    const { resultPath, pid } = startJob("create", { gate, started, finished }, opts)
    await appears(started)
    const { moved, assertUntouched } = replaceDirectory(dirname(resultPath))
    if (dismissed) await assert.rejects(waitJob(resultPath, AbortSignal.abort(new Error("dismissed"))), { message: "dismissed" })
    else await assert.rejects(waitJob(resultPath), { name: "JobLostError", message: /^The job directory was removed or replaced: .*\nThe request may or may not/ })
    assertUntouched()
    writeFileSync(gate, "")
    await ends(pid)
    assert.equal(existsSync(finished), false, "the job published its result somewhere")
    assertUntouched()
    assert.deepEqual(readdirSync(moved).sort(), ["payload.json", "stderr"])
  }

  let replaced: ReturnType<typeof replaceDirectory>
  let dir = ""
  intercept(t, childProcess, "spawn", (original, args) => {
    dir = dirname((args[1] as string[]).at(-1)!)
    replaced = replaceDirectory(dir)
    return original(...args)
  })
  assert.throws(() => startJob("create", {}, { ...opts, argv0: ["/nonexistent/node"] }), (error: Error) => error.message ===
    `Couldn't run /nonexistent/node.\nCouldn't clean up the job directory ${dir}: it was moved, replaced or removed`)
  replaced!.assertUntouched()
  assert.deepEqual(readdirSync(replaced!.moved).sort(), ["payload.json", "stderr"])
})
