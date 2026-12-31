// The test infrastructure itself: the PTY harness (test/support/terminal.ts and
// ptyrun.py), the scratch tree (fixture.ts) and the stand-in rex.
// Inventory: the stand-in models the calls of A33/A34 (connection flags,
// session.list), A83 (session.select), B8 (session.create) and B12 (focus).
// Fixture evidence only: no real Rex is involved.
import assert from "node:assert/strict"
import { test } from "node:test"
import { CLIENT, HOST_SESSION, HOSTILE_LABEL, RETURN_BLOCK, SESSIONS, createFixture, until } from "../support/fixture.ts"
import type { Fixture } from "../support/fixture.ts"

// ---- The launcher in a PTY --------------------------------------------------

test("the launcher runs in a terminal through bin/sesessionist", async (t) => {
  const app = createFixture(t).spawnApp({ args: ["--help"] })
  assert.equal(await app.waitExit(), 0)
  assert.match(app.screen()[0]!, /^Usage: sesessionist --client ID/)
})

// ---- The PTY harness, with a small raw-mode program -------------------------

// Shows its size, then one line per chunk of input, as hex. "f" draws a frame
// in two halves, the second after another key; "q" exits with status 7.
const PROBE = `
const { openSync } = require("node:fs")
openSync("/dev/tty", "r+") // only with a controlling terminal
process.stdin.setRawMode(true)
const size = () => console.log("size " + process.stdout.columns + "x" + process.stdout.rows + "\\r")
process.stdout.on("resize", size)
let half = false
process.stdin.on("data", (data) => {
  if (half) { half = false; return process.stdout.write("whole\\x1b[?2026l") }
  if (data.equals(Buffer.from("f"))) { half = true; return process.stdout.write("\\x1b[?2026h\\x1b[H\\x1b[2Jhalf") }
  if (data.equals(Buffer.from("p"))) return process.stdout.write("\\x1b[6;9H\\x1b[6n")
  if (data.equals(Buffer.from("q"))) process.exit(7)
  console.log("got " + data.toString("hex") + "\\r")
})
size()
`

test("the terminal has the requested size, passes keys as bytes and resizes", async (t) => {
  const app = createFixture(t).spawnApp({ command: ["node", "-e", PROBE], cols: 60, rows: 20 })
  await app.waitFor("size 60x20")
  assert.equal(app.screen().length, 20)
  const keys: [string, string][] = [
    ["x", "78"], ["enter", "0d"], ["esc", "1b"], ["ctrl+c", "03"], ["ctrl+r", "12"], ["alt+m", "1b6d"],
    ["down", "1b5b42"], ["backspace", "7f"], ["shift+tab", "1b5b5a"], ["·", "c2b7"],
  ]
  for (const [name, hex] of keys) {
    app.press(name)
    await app.waitFor(new RegExp(`^got ${hex}$`, "m"))
  }
  assert.throws(() => app.press("hyper+x"), /unknown key "hyper\+x"/)
  app.resize(100, 30)
  await app.waitFor("size 100x30")
  assert.equal(app.screen().length, 30)
})

test("the terminal answers a cursor position query from the real cursor", async (t) => {
  const app = createFixture(t).spawnApp({ command: ["node", "-e", PROBE] })
  await app.waitFor("size 120x40")
  app.press("p")
  await app.waitFor(`got ${Buffer.from("\x1b[6;9R").toString("hex")}`)
})

test("screen() never shows a frame that is still being drawn", async (t) => {
  const app = createFixture(t).spawnApp({ command: ["node", "-e", PROBE] })
  await app.waitFor("size")
  app.press("f")
  const received = () => app.terminal.buffer.active.getLine(0)?.translateToString(true)
  await until(() => received() === "half", "the first half of the frame")
  assert.match(app.screen()[0]!, /^size/)
  app.press("x")
  const [first] = await app.waitFor("whole")
  assert.equal(first, "halfwhole")
})

test("everything written before the exit is on the screen, with the exit status", async (t) => {
  const fx = createFixture(t)
  const script = "let s = ''; for (let i = 1; i <= 5000; i++) s += 'line ' + i + '\\n'; process.stdout.write(s); process.exitCode = 7"
  const app = fx.spawnApp({ command: ["node", "-e", script], rows: 10 })
  assert.equal(await app.waitExit(), 7)
  assert.deepEqual(app.screen().slice(-2), ["line 5000", ""])
})

test("a wait fails as soon as the app is gone, and says what was on the screen", async (t) => {
  const app = createFixture(t).spawnApp({ command: ["node", "-e", PROBE] })
  await app.waitFor("size")
  const hopeless = app.waitFor("never shown")
  app.press("q")
  await assert.rejects(hopeless, /the app exited with 7 before showing "never shown"; screen:\nsize 120x40/)
  assert.throws(() => app.press("x"), /the app exited with 7/)
})

test("kill ends the app with the signal's status", async (t) => {
  const app = createFixture(t).spawnApp({ command: ["node", "-e", PROBE] })
  await app.waitFor("size")
  assert.equal(await app.kill("SIGHUP"), 129)
})

test("the app starts with default signal handling", async (t) => {
  // Python ignores SIGPIPE, and an ignored signal stays ignored across exec.
  const script = "print 'SIGPIPE ', $SIG{PIPE} // 'default'"
  const app = createFixture(t).spawnApp({ command: ["/usr/bin/perl", "-e", script] })
  await app.waitExit()
  assert.equal(app.screen()[0], "SIGPIPE default")
})

// ---- The scratch tree -------------------------------------------------------

test("a fixture shares nothing with the user's environment or another fixture", async (t) => {
  const [one, two] = [createFixture(t), createFixture(t)]
  const { stdout } = await one.run(["node", "-p", "JSON.stringify(process.env)"])
  const { __CF_USER_TEXT_ENCODING: _, ...env } = JSON.parse(stdout) // macOS adds this one itself
  assert.deepEqual(env, one.env)
  for (const name of ["HOME", "TMPDIR", "XDG_STATE_HOME", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "FIXTURE_DIR"]) {
    assert.ok(env[name].startsWith(one.root + "/"), name)
  }
  const found = await one.run(["/bin/sh", "-c", "command -v rex; command -v git; command -v zoxide"])
  assert.match(found.stdout, /^\S+\/test\/fixtures\/bin\/rex\n$/)

  one.setSessions([])
  assert.equal(two.sessions().length, SESSIONS.length)
  assert.notEqual(one.env.REX_SERVER, two.env.REX_SERVER)
})

test("assertNoUnsafeCalls reports a session label evaluated as shell", async (t) => {
  const fx = createFixture(t, { checkCalls: false })
  fx.assertNoUnsafeCalls()
  await fx.run(["/bin/sh", "-c", `: "${HOSTILE_LABEL.replaceAll('"', "")}"`])
  assert.throws(() => fx.assertNoUnsafeCalls(), /evaluated a session label as shell/)
})

// ---- The stand-in rex -------------------------------------------------------

const pane = (cwd: string, label?: string) => ({
  block: { flavor: "com.superlogical.terminal.shell", options: { cwd }, ...(label ? { label } : {}) },
})
const createRequest = (extra: object = {}) =>
  JSON.stringify({
    label: "new",
    initial_windows: [
      {
        window_label: "Tab 1",
        layout: { split: { direction: "horizontal", ratio: 0.6, before: pane("/tmp", "edit"), after: pane("/tmp") } },
      },
      { window_label: "Tab 2", layout: pane("/tmp") },
    ],
    ...extra,
  })
const CREATE = ["api", "call", "session.create"]
const LIST = ["api", "call", "session.list"]
const connection = (fx: Fixture) => ["--autostart=false", "--server", fx.env.REX_SERVER!]
const listed = async (fx: Fixture) => JSON.parse((await fx.rex(...LIST)).stdout).sessions

test("stand-in: a created session is listed, focused and switched to", async (t) => {
  const fx = createFixture(t)
  const before = SESSIONS.map(({ session_id, label }) => ({ session_id, label }))
  assert.deepEqual(await listed(fx), before)

  const created = await fx.rex(...CREATE, createRequest())
  assert.equal(created.code, 0, created.stderr)
  const reply = JSON.parse(created.stdout)
  // One block per pane, in layout order.
  assert.deepEqual(reply.initial_windows.map((window: { block_ids: string[] }) => window.block_ids.length), [2, 1])
  assert.deepEqual(await listed(fx), [...before, { session_id: reply.session_id, label: "new" }])

  const block = reply.initial_windows[0].block_ids[0]
  assert.deepEqual(await fx.rex("focus", "-s", reply.session_id, block), { code: 0, stdout: "", stderr: "" })
  assert.equal((await fx.rex("do", "session.select", `session_id=${reply.session_id}`)).code, 0)
  assert.equal(fx.sessions().at(-1)!.focus, block)
  assert.equal(fx.selected(), reply.session_id)
  assert.deepEqual(fx.calls().map(({ args, code }) => [args.slice(0, 3).join(" "), code]), [
    ["api call session.list", 0],
    ["api call session.create", 0],
    ["api call session.list", 0],
    [`focus -s ${reply.session_id}`, 0],
    [`do session.select session_id=${reply.session_id}`, 0],
  ])
})

test("stand-in: any other call exits 2, changes nothing and is logged", async (t) => {
  const fx = createFixture(t, { checkCalls: false })
  const rex = "rex"
  const server = connection(fx)
  const refused = [
    [rex, "session", "list"],
    [rex, ...LIST], // no connection flags
    [rex, ...server, ...LIST], // no client
    [rex, "--autostart=false", "--server", "unix:///elsewhere.sock", "-C", CLIENT, ...LIST],
    [rex, ...server, "-C", "client:other", ...LIST],
    [rex, ...server, "-C", CLIENT, ...LIST, "{}"],
    [rex, ...server, "-C", CLIENT, "session", "kill", HOST_SESSION],
    [rex, ...server, "-C", CLIENT, ...CREATE, "not json"],
    [rex, ...server, "-C", CLIENT, ...CREATE, createRequest({ cwd: "/tmp" })],
    [rex, ...server, "-C", CLIENT, ...CREATE, createRequest({ initial_windows: [] })],
    [rex, ...server, "-C", CLIENT, ...CREATE, createRequest().replace("horizontal", "columns")],
    [rex, ...server, "-C", CLIENT, ...CREATE, createRequest().replace('"cwd":"/tmp"', '"cwd":"tmp"')],
  ]
  for (const argv of refused) {
    const result = await fx.run(argv)
    assert.equal(result.code, 2, argv.join(" "))
    assert.match(result.stderr, /call not allowed/)
    assert.equal(result.stdout, "")
  }
  assert.deepEqual(fx.calls().map(({ argv, code }) => ({ argv, code })), refused.map(([, ...argv]) => ({ argv, code: 2 })))
  assert.equal(fx.sessions().length, SESSIONS.length)
  assert.throws(() => fx.assertNoUnsafeCalls(), /does not allow/)
})

test("stand-in: fault flags", async (t) => {
  const fx = createFixture(t)
  const count = SESSIONS.length

  fx.setFlag("list-error")
  assert.deepEqual(await fx.rex(...LIST), { code: 1, stdout: "", stderr: "Error: session list unavailable\n" })
  fx.setFlag("list-error", { code: 3, stderr: "gone\n" })
  assert.deepEqual(await fx.rex(...LIST), { code: 3, stdout: "", stderr: "gone\n" })
  fx.clearFlag("list-error")
  fx.setFlag("list-reply", '{"sessions": 1}\r')
  assert.deepEqual(await fx.rex(...LIST), { code: 0, stdout: '{"sessions": 1}\r', stderr: "" })
  fx.clearFlag("list-reply")

  fx.setFlag("create-error", "Error: too many sessions (status=409 code=conflict)\n")
  const rejected = await fx.rex(...CREATE, createRequest())
  assert.deepEqual(rejected, { code: 1, stdout: "", stderr: "Error: too many sessions (status=409 code=conflict)\n" })
  assert.equal(fx.sessions().length, count, "a rejected create made a session")
  fx.clearFlag("create-error")
  fx.setFlag("create-unknown")
  const unknown = await fx.rex(...CREATE, createRequest())
  assert.equal(unknown.code, 1)
  assert.equal(unknown.stdout, "")
  assert.equal(fx.sessions().length, count + 1, "an unknown create must have taken effect")
  fx.clearFlag("create-unknown")

  const focus = ["focus", "-s", HOST_SESSION, RETURN_BLOCK]
  fx.setFlag("deny-focus")
  assert.match((await fx.rex(...focus)).stderr, /code=not_found/)
  assert.equal(fx.sessions()[0]!.focus, undefined)
  fx.clearFlag("deny-focus")
  assert.equal((await fx.rex(...focus)).code, 0)
  assert.match((await fx.rex("focus", "-s", HOST_SESSION, "block:other")).stderr, /code=not_found/)

  const target = "session:0000dddd"
  const select = ["do", "session.select", `session_id=${target}`]
  fx.setFlag("switch-error", "Error: busy\n")
  assert.deepEqual(await fx.rex(...select), { code: 1, stdout: "", stderr: "Error: busy\n" })
  assert.equal(fx.selected(), undefined)
  fx.clearFlag("switch-error")
  fx.setFlag("vanish-before-switch")
  assert.match((await fx.rex(...select)).stderr, /code=session_not_found/)
  assert.ok(!fx.sessions().some((session) => session.session_id === target))
})

test("stand-in: a held reply arrives after its effect, once released", async (t) => {
  const fx = createFixture(t)
  const hold = fx.hold("create")
  let answered = false
  const call = fx.rex(...CREATE, createRequest()).finally(() => (answered = true))
  await hold.reached()
  assert.equal(fx.sessions().at(-1)!.label, "new")
  assert.deepEqual(fx.calls(), [])
  assert.equal(answered, false)
  await hold.release()
  assert.equal((await call).code, 0)
  assert.equal(fx.calls().length, 1)
})

test("a detached request outlives the app that made it", async (t) => {
  const fx = createFixture(t)
  const hold = fx.hold("create")
  const create = ["rex", ...connection(fx), "-C", CLIENT, ...CREATE, createRequest()]
  const script = `
    const [command, ...args] = JSON.parse(process.argv[1])
    require("node:child_process").spawn(command, args, { detached: true, stdio: "ignore" }).unref()
    process.stdin.resume().once("data", () => process.exit(0))`
  const app = fx.spawnApp({ command: ["node", "-e", script, JSON.stringify(create)] })
  await hold.reached()
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual(fx.calls(), [], "answered before the test released it")
  await hold.release()
  assert.deepEqual(fx.calls().map((call) => call.code), [0])
})

test("stand-in: competing creates all take effect", async (t) => {
  const fx = createFixture(t)
  // A state this large takes long enough to rewrite that unserialised creates would collide.
  const many = Array.from({ length: 100_000 }, (_, n) => ({ session_id: `session:${n}`, label: `old ${n}` }))
  fx.setSessions(many)
  const create = ["rex", ...connection(fx), "-C", CLIENT, ...CREATE, createRequest()]
  await fx.run(["/bin/sh", "-c", 'for _ in 1 2 3 4 5 6 7 8; do "$@" & done; wait', "sh", ...create])
  assert.deepEqual(fx.calls().map((call) => call.code), Array(8).fill(0))
  const made = fx.sessions().slice(many.length).map((session) => session.session_id)
  assert.equal(new Set(made).size, 8)
})

test("stand-in: a repeated idempotency key creates once and gets the same reply", async (t) => {
  const fx = createFixture(t)
  const keyed = createRequest({ idempotency_key: "key" })
  const [first, second] = [await fx.rex(...CREATE, keyed), await fx.rex(...CREATE, keyed)]
  assert.equal(second.stdout, first.stdout)
  assert.equal(fx.sessions().length, SESSIONS.length + 1)
  assert.notEqual((await fx.rex(...CREATE, createRequest())).stdout, first.stdout)
})
