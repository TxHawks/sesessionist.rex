// Covers B5 with D4: launches on one Rex server take turns, whatever spelling of
// REX_SERVER and whatever TMPDIR they use; other servers don't wait; a dead
// launch never blocks. And the lock's part of A63 and B11: dismissal stops the wait.
// The owner file's contents are only touched to stand in for a reused PID and for
// crash damage.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { createInterface } from "node:readline"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { BUSY, lockDirectory, privateDirectory, withCreationLock } from "../../src/launch/lock.ts"

const LOCK_MODULE = new URL("../../src/launch/lock.ts", import.meta.url).href
const HANG = { timeout: 60_000 } // a hang detector, never a speed check

function scratch(t: TestContext): { tmp: string; dir: string; server: string } {
  const tmp = realpathSync(mkdtempSync("/tmp/sst-lock."))
  t.after(() => rmSync(tmp, { recursive: true, force: true }))
  return { tmp, dir: join(tmp, "locks"), server: `unix://${tmp}/fixture.sock` }
}

/** Another launcher process running `body`, with withCreationLock, server and dir in scope. */
function launcher(t: TestContext, { server, dir }: { server: string; dir: string }, body: string, env = process.env) {
  const script = `import { withCreationLock } from ${JSON.stringify(LOCK_MODULE)}
const [server, dir] = process.argv.slice(1)
${body}`
  const child = spawn(process.execPath, ["--input-type=module", "-e", script, server, dir], { env, stdio: ["pipe", "pipe", "inherit"] })
  t.after(() => child.kill("SIGKILL"))
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  return { child, line: async () => (await lines.next()).value as string | undefined }
}

/** A launcher that holds the lock, in `dir` or in the default place, until it reads something or is killed. */
async function holder(t: TestContext, where: { server: string; dir: string }, { options = "{ dir }", env = process.env } = {}) {
  const held = launcher(t, where, `
const result = await withCreationLock(server, async () => {
  console.log("held")
  await new Promise((resolve) => process.stdin.once("data", resolve))
}, ${options})
console.log(JSON.stringify(result))
process.stdin.destroy()`, env)
  assert.equal(await held.line(), "held")
  return held
}

const kill = async (child: ReturnType<typeof spawn>) => {
  child.kill("SIGKILL")
  await once(child, "exit")
}

const ownerFile = (dir: string) => {
  const files = readdirSync(dir, { recursive: true, encoding: "utf8" }).map((name) => join(dir, name)).filter((path) => lstatSync(path).isFile())
  assert.equal(files.length, 1, files.join())
  return files[0]!
}

const NOW = { timeoutMs: 0 }
const free = { ok: true, value: "mine" }
const busy = { ok: false, message: BUSY }
const mine = async () => "mine"

test("two launches in one process take turns", HANG, async (t) => {
  const { dir, server } = scratch(t)
  const events: string[] = []
  const launch = (name: string) => withCreationLock(server, async () => {
    events.push(`${name} in`)
    await new Promise((resolve) => setTimeout(resolve, 30))
    events.push(`${name} out`)
    return name
  }, { dir, retryMs: 1 })
  assert.deepEqual(await Promise.all([launch("a"), launch("b")]), [{ ok: true, value: "a" }, { ok: true, value: "b" }])
  const [first, , second] = events.map((event) => event[0])
  assert.notEqual(first, second)
  assert.deepEqual(events, [`${first} in`, `${first} out`, `${second} in`, `${second} out`])
})

test("a held lock is busy for another process, then free once released", HANG, async (t) => {
  const where = scratch(t)
  const { child, line } = await holder(t, where)
  let ran = false
  const refused = await withCreationLock(where.server, async () => (ran = true), { dir: where.dir, timeoutMs: 250 })
  assert.deepEqual(refused, busy)
  assert.equal(BUSY, "Another launch is creating a session. Try again shortly.")
  assert.equal(ran, false)

  const waiting = withCreationLock(where.server, mine, { dir: where.dir, timeoutMs: 30_000 })
  child.stdin.end("release")
  assert.equal(await line(), '{"ok":true}')
  assert.deepEqual(await waiting, free)
  assert.deepEqual(readdirSync(where.dir), [], "nothing is left behind")
})

test("a launch held on one server doesn't block another server's", HANG, async (t) => {
  const where = scratch(t)
  await holder(t, where)
  assert.deepEqual(await withCreationLock(`unix://${where.tmp}/other.sock`, mine, { dir: where.dir, ...NOW }), free)
})

test("a killed launch's lock is taken over at once", HANG, async (t) => {
  const where = scratch(t)
  await kill((await holder(t, where)).child)
  ownerFile(where.dir) // it did leave its lock behind
  assert.deepEqual(await withCreationLock(where.server, mine, { dir: where.dir, ...NOW }), free)
})

test("a dead owner's PID in use by another process doesn't keep the lock", HANG, async (t) => {
  const where = scratch(t)
  const { child } = await holder(t, where)
  const file = ownerFile(where.dir)
  const owner = JSON.parse(readFileSync(file, "utf8"))
  assert.equal(owner.pid, child.pid)
  // This test's process is alive but didn't take the lock: its start time differs from the recorded one.
  writeFileSync(file, JSON.stringify({ ...owner, pid: process.pid, started: "Thu Jan  1 00:00:00 1970" }))
  assert.deepEqual(await withCreationLock(where.server, mine, { dir: where.dir, ...NOW }), free)
})

test("an owner whose start time is unknown keeps its lock while its process lives", HANG, async (t) => {
  const where = scratch(t)
  const { child } = await holder(t, where)
  const file = ownerFile(where.dir)
  writeFileSync(file, JSON.stringify({ pid: child.pid, started: null }))
  assert.deepEqual(await withCreationLock(where.server, mine, { dir: where.dir, ...NOW }), busy)
})

test("an owner file emptied by a system crash doesn't block launches forever", HANG, async (t) => {
  const where = scratch(t)
  await kill((await holder(t, where)).child)
  writeFileSync(ownerFile(where.dir), "")
  assert.deepEqual(await withCreationLock(where.server, mine, { dir: where.dir, ...NOW }), free)
})

test("many launches racing for dead launches' locks still hold them one at a time", HANG, async (t) => {
  const where = scratch(t)
  const critical = join(where.tmp, "critical")
  const racers = Array.from({ length: 6 }, () => launcher(t, where, `
import { mkdirSync, readdirSync, rmdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
const critical = ${JSON.stringify(critical)}
const damaged = "x".repeat(4 << 20)
let done = 0
process.stdin.once("data", async () => {
  process.stdin.destroy()
  for (let round = 0; round < 15; round++) {
    const result = await withCreationLock(server, async () => {
      mkdirSync(critical) // fails if another launch is inside
      await new Promise((resolve) => setTimeout(resolve, 1))
      rmdirSync(critical)
      // Leave a dead launch's lock, damaged. It's large so that others are still
      // reading it when the first of them takes the lock over.
      const lock = join(dir, readdirSync(dir).find((name) => name.endsWith(".lock")))
      for (const owner of readdirSync(lock)) writeFileSync(join(lock, owner), damaged)
    }, { dir, retryMs: 1, timeoutMs: 50_000 })
    if (result.ok) done++
  }
  console.log(done)
})
console.log("ready")`))
  for (const { line } of racers) assert.equal(await line(), "ready")
  for (const { child } of racers) child.stdin.write("go")
  assert.deepEqual(await Promise.all(racers.map(({ line }) => line())), racers.map(() => "15"))
})

test("launchers with different TMPDIRs find the same lock", HANG, async (t) => {
  const where = scratch(t) // its server is this test's own, so nobody else wants its lock
  assert.equal(lockDirectory(), `/tmp/rex-sesessionist-${process.getuid!()}`)
  const { child, line } = await holder(t, where, { options: "{}", env: { ...process.env, TMPDIR: where.tmp } })
  assert.notEqual(process.env.TMPDIR, where.tmp)
  assert.deepEqual(await withCreationLock(where.server, mine, NOW), busy)
  child.stdin.end("release")
  assert.equal(await line(), '{"ok":true}')
  assert.deepEqual(await withCreationLock(where.server, mine, NOW), free)
  assert.deepEqual(readdirSync(where.tmp), [])
})

test("an aborted wait ends at once and leaves nothing behind", HANG, async (t) => {
  const where = scratch(t)
  const { server, dir } = where
  const refused = { ok: false, message: "Stopped waiting for the launch lock.", aborted: true }
  const never = () => assert.fail("must not run")
  assert.deepEqual(await withCreationLock(server, never, { dir, signal: AbortSignal.abort() }), refused)
  assert.equal(existsSync(dir), false)

  await holder(t, where)
  const held = readdirSync(dir, { recursive: true })
  const dismissal = new AbortController()
  const waiting = withCreationLock(server, never, { dir, signal: dismissal.signal, timeoutMs: 50_000, retryMs: 50_000 })
  assert.notDeepEqual(readdirSync(dir, { recursive: true }), held, "it has prepared its own")
  dismissal.abort()
  await new Promise((resolve) => setImmediate(resolve)) // all the time that the controller gives before it exits
  assert.deepEqual(readdirSync(dir, { recursive: true }), held)
  assert.deepEqual(await waiting, refused)
})

test("a signal that aborts once the launch runs doesn't take the lock from it", async (t) => {
  const { dir, server } = scratch(t)
  const dismissal = new AbortController()
  const result = await withCreationLock(server, async () => {
    dismissal.abort()
    return withCreationLock(server, mine, { dir, ...NOW })
  }, { dir, signal: dismissal.signal })
  assert.deepEqual(result, { ok: true, value: busy })
})

test("an owner that can't be read is waited for until the deadline, without blocking the launcher", HANG, async (t) => {
  const wait = `
let turns = 0
const timer = setInterval(() => turns++, 5)
const result = await withCreationLock(server, async () => "mine", { dir, timeoutMs: 300, retryMs: 50 })
clearInterval(timer)
console.log(JSON.stringify([result, turns > 1]))
process.stdin.destroy()`
  const damage: [reason: string, damage: (file: string) => void][] = [
    ["no such file or directory", (file) => { rmSync(file); symlinkSync("nowhere", file) }],
    ["illegal operation on a directory", (file) => { rmSync(file); mkdirSync(file) }],
  ]
  if (process.getuid!() !== 0) damage.push(["permission denied", (file) => chmodSync(file, 0)])
  for (const [reason, spoil] of damage) {
    const where = scratch(t)
    await holder(t, where)
    const file = ownerFile(where.dir)
    spoil(file)
    const lock = readdirSync(where.dir)
    // In a process of its own: a wait that spins could not be interrupted here.
    const answer = JSON.parse((await launcher(t, where, wait).line())!)
    assert.deepEqual(answer, [{ ok: false, message: `Couldn't read the launch lock ${file}: ${reason}` }, true])
    assert.deepEqual(readdirSync(where.dir), lock, "its own was not removed")
  }
})

test("every spelling of a held server finds its lock busy", HANG, async (t) => {
  const where = scratch(t)
  const { tmp, dir } = where
  mkdirSync(join(tmp, "home"))
  symlinkSync(tmp, join(tmp, "alias"))
  symlinkSync("alias/fixture.sock", join(tmp, "link.sock"))
  await holder(t, where)
  const spellings = {
    "one slash": `unix:${tmp}/fixture.sock`,
    "symlinked directory": `unix://${tmp}/alias/fixture.sock`,
    "symlinked socket": `unix://${tmp}/link.sock`,
    "dot segments": `unix://${tmp}/./home/..//fixture.sock`,
    "dot segments after a symlink": `unix://${tmp}/home/../alias/home/../fixture.sock`,
    "percent-encoding": `unix://${tmp}/fixture%2Esock`,
  }
  for (const [name, server] of Object.entries(spellings)) {
    assert.deepEqual(await withCreationLock(server, mine, { dir, ...NOW }), busy, name)
  }
  const cwd = process.cwd()
  t.after(() => process.chdir(cwd))
  process.chdir(tmp)
  assert.deepEqual(await withCreationLock("unix:fixture.sock", mine, { dir, ...NOW }), busy, "relative path")
})

/** What another launch gets that tries to take the lock of `server` while one on `held` has it. */
async function takeWhileHeld(held: string, server: string, dir: string) {
  const outer = await withCreationLock(held, () => withCreationLock(server, mine, { dir, ...NOW }), { dir, ...NOW })
  assert.ok(outer.ok, JSON.stringify(outer))
  return outer.value
}

test("every name the file system gives a running server's socket finds its lock busy", async (t) => {
  const { tmp, dir } = scratch(t)
  const socket = "fixture-é.sock"
  writeFileSync(join(tmp, socket), "") // the lock needs only the file, not a listening socket
  writeFileSync(join(tmp, "other.sock"), "")
  const take = (name: string) => takeWhileHeld(`unix://${tmp}/${socket}`, `unix://${tmp}/${name}`, dir)
  assert.deepEqual(await take("other.sock"), free)
  assert.deepEqual(await take("fixture-%C3%A9.sock"), busy)
  const aliases = [socket.toUpperCase(), socket.normalize("NFD")].filter((name) => existsSync(join(tmp, name)))
  if (aliases.length === 0) t.diagnostic("this file system tells these names apart")
  for (const alias of aliases) assert.deepEqual(await take(alias), busy, alias)
})

test("a directory with a space has one lock, percent-encoded as in REX_SERVER or plain", async (t) => {
  const { tmp, dir } = scratch(t)
  const [encoded, plain] = [`unix://${tmp}/Application%20Support/rex/server.sock`, `unix://${tmp}/Application Support/rex/server.sock`]
  assert.deepEqual(await takeWhileHeld(encoded, plain, dir), busy) // no directory yet
  mkdirSync(join(tmp, "Application Support/rex"), { recursive: true })
  assert.deepEqual(await takeWhileHeld(encoded, plain, dir), busy)
})

test("a lock follows the socket's directory, not a new one of the same name", async (t) => {
  const { tmp, dir } = scratch(t)
  const server = (directory: string) => `unix://${tmp}/${directory}/rex.sock`
  mkdirSync(join(tmp, "a"))
  mkdirSync(join(tmp, "b"))
  assert.deepEqual(await takeWhileHeld(server("a"), server("b"), dir), free)
  const moved = await withCreationLock(server("a"), async () => {
    renameSync(join(tmp, "a"), join(tmp, "moved"))
    mkdirSync(join(tmp, "a"))
    return [await withCreationLock(server("moved"), mine, { dir, ...NOW }), await withCreationLock(server("a"), mine, { dir, ...NOW })]
  }, { dir, ...NOW })
  assert.deepEqual(moved, { ok: true, value: [busy, free] })
  // No directory yet.
  assert.deepEqual(await takeWhileHeld(server("none/../missing"), server("missing"), dir), busy)
  assert.deepEqual(await takeWhileHeld(server("none"), server("missing"), dir), free)
})

test("a server that can't have a socket is refused before anything runs", async (t) => {
  const { tmp, dir } = scratch(t)
  for (const server of [`unix://${tmp}/fixture%00.sock`, "https://example.com", ""]) {
    const result = await withCreationLock(server, () => assert.fail("must not run"), { dir })
    assert.deepEqual(result, { ok: false, message: `REX_SERVER must name the local unix server (got: '${server}').` })
  }
  assert.equal(existsSync(dir), false)
})

test("a lock directory others could use is refused", async (t) => {
  const { tmp, dir, server } = scratch(t)
  const refusal = (path: string) => ({ ok: false, message: `Unsafe launch lock directory ${path} (needs a private directory owned by you).` })
  mkdirSync(dir)
  for (const mode of [0o750, 0o705, 0o701]) {
    chmodSync(dir, mode)
    assert.deepEqual(await withCreationLock(server, mine, { dir, ...NOW }), refusal(dir), mode.toString(8))
  }
  chmodSync(dir, 0o700)
  assert.deepEqual(await withCreationLock(server, mine, { dir, ...NOW }), free)
  symlinkSync(dir, join(tmp, "link"))
  assert.deepEqual(await withCreationLock(server, mine, { dir: join(tmp, "link"), ...NOW }), refusal(join(tmp, "link")))
  writeFileSync(join(tmp, "file"), "", { mode: 0o600 })
  assert.deepEqual(await withCreationLock(server, mine, { dir: join(tmp, "file"), ...NOW }), refusal(join(tmp, "file")))
  const missing = join(tmp, "missing/locks")
  assert.deepEqual(await withCreationLock(server, mine, { dir: missing, ...NOW }), {
    ok: false,
    message: `Couldn't create the launch lock directory ${missing}: no such file or directory`,
  })
})

test("the lock directory is created private, and a failing launch frees its lock", async (t) => {
  const { dir, server } = scratch(t)
  await assert.rejects(withCreationLock(server, () => Promise.reject(new Error("list failed")), { dir }), { message: "list failed" })
  assert.equal(lstatSync(dir).mode & 0o777, 0o700)
  assert.deepEqual(await withCreationLock(server, mine, { dir, ...NOW }), free)
})

test("the default directory is per user, under an absolute TMPDIR or /tmp", () => {
  const name = `rex-sesessionist-${process.getuid!()}`
  assert.equal(privateDirectory({ TMPDIR: "/scratch/T/" }), `/scratch/T/${name}`)
  for (const env of [{}, { TMPDIR: "" }, { TMPDIR: "relative" }]) assert.equal(privateDirectory(env), `/tmp/${name}`)
})
