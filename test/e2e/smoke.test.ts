// The launcher's wrapper, and what the other tests with a fixture rely on without noticing when it breaks: that no
// half-drawn frame is read (test/support/terminal.ts), that nothing of the user's is in reach (fixture.ts), and that a wrong
// request or a label evaluated as shell is found out (fixture.ts and the stand-in rex).
// The stand-in refuses all but the calls of A33/A34 (connection flags, session.list) and B8 (session.create), among others.
// Fixture evidence only: no real Rex is involved.
import assert from "node:assert/strict"
import { test } from "node:test"
import { CLIENT, HOST_SESSION, HOSTILE_LABEL, SESSIONS, createFixture, until } from "../support/fixture.ts"

// ---- The launcher in a PTY --------------------------------------------------

test("the launcher runs in a terminal through bin/sesessionist", async (t) => {
  const app = createFixture(t).spawnApp({ args: ["--help"] })
  assert.equal(await app.waitExit(), 0)
  assert.match(app.screen()[0]!, /^Usage: sesessionist --client ID/)
})

// ---- The PTY harness ---------------------------------------------------------

// Shows its size. The first key then draws a frame's first half, and the second key the rest.
const PROBE = `
process.stdin.setRawMode(true)
console.log("size " + process.stdout.columns + "x" + process.stdout.rows + "\\r")
process.stdin.once("data", () => {
  process.stdout.write("\\x1b[?2026h\\x1b[H\\x1b[2Jhalf")
  process.stdin.once("data", () => process.stdout.write("whole\\x1b[?2026l"))
})
`

test("screen() never shows a frame that is still being drawn", async (t) => {
  const app = createFixture(t).spawnApp({ command: ["node", "-e", PROBE] })
  await app.waitFor("size")
  app.press("x")
  const received = () => app.terminal.buffer.active.getLine(0)?.translateToString(true)
  await until(() => received() === "half", "the first half of the frame")
  assert.match(app.screen()[0]!, /^size/)
  app.press("x")
  const [first] = await app.waitFor("whole")
  assert.equal(first, "halfwhole")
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

test("stand-in: any other call exits 2, changes nothing and is logged", async (t) => {
  const fx = createFixture(t, { checkCalls: false })
  const rex = "rex"
  const server = ["--autostart=false", "--server", fx.env.REX_SERVER!]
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
  const allowed = await fx.run([rex, ...server, "-C", CLIENT, ...CREATE, createRequest()])
  assert.equal(allowed.code, 0, "the request that the refused ones differ from")
})
