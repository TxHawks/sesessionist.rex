// The command line and the launcher's context: its arguments, the Rex server, the PATH it searches, and where the history is,
// which only the state home decides.
import assert from "node:assert/strict"
import { test } from "node:test"
import { parseArgs } from "../../src/app/args.ts"
import { createContext, toolPath } from "../../src/app/context.ts"

const DEFINITIONS = '{"version":1,"presets":{},"projects":{}}'
const REQUIRED = ["--client", "client:1", "--host-session", "session:1", "--definitions", DEFINITIONS]

test("the action's command line, with and without its optional parts", () => {
  const args = { client: "client:1", hostSession: "session:1", definitions: DEFINITIONS }
  assert.deepEqual(parseArgs(REQUIRED), { kind: "launcher", args })
  assert.deepEqual(parseArgs(["--server", "unix:///tmp/a b.sock", ...REQUIRED]),
    { kind: "launcher", args: { ...args, server: "unix:///tmp/a b.sock" } })
  assert.deepEqual(parseArgs([...REQUIRED, "--return-block", "block:1"]), { kind: "launcher", args: { ...args, returnBlock: "block:1" } })
  assert.deepEqual(parseArgs([...REQUIRED, "--startup"]), { kind: "launcher", args: { ...args, startup: {} } })
  assert.deepEqual(parseArgs([...REQUIRED, "--startup", "--notify-socket", "/tmp/s"]),
    { kind: "launcher", args: { ...args, startup: { notifySocket: "/tmp/s" } } })
})

test("a value that looks like an option is a value", () => {
  const parsed = parseArgs(["--client", "--startup", "--host-session", "session:--help", "--definitions", "--client"])
  assert.deepEqual(parsed, { kind: "launcher", args: { client: "--startup", hostSession: "session:--help", definitions: "--client" } })
})

test("a call without its client, definitions or session says where to open the launcher", () => {
  for (const missing of ["--client", "--host-session", "--definitions"]) {
    const at = REQUIRED.indexOf(missing)
    const empty = REQUIRED.with(at + 1, "")
    for (const argv of [REQUIRED.toSpliced(at, 2), empty]) {
      const parsed = parseArgs(argv)
      assert.ok(parsed.kind === "refused", argv.join(" "))
      assert.match(parsed.message, /^Open the launcher from the Rex app/)
    }
  }
  const noSession = parseArgs(REQUIRED.with(3, "session:"))
  assert.ok(noSession.kind === "refused")
})

test("anything else is an unknown entry", () => {
  const unknown = [
    [...REQUIRED, "extra"], [...REQUIRED, "--return-block", "pane"], [...REQUIRED, "--return-block"],
    [...REQUIRED, "--client", "client:2"], [...REQUIRED, "--notify-socket", "/tmp/s"], ["job", "switch"], ["job", "switch", "file", "more"],
    [...REQUIRED, "--server"], ["--server", "unix:/a", ...REQUIRED, "--server", "unix:/b"],
  ]
  for (const argv of unknown) {
    const parsed = parseArgs(argv)
    assert.ok(parsed.kind === "refused", argv.join(" "))
    assert.match(parsed.message, /^Unknown launcher entry\./)
  }
})

test("the other commands", () => {
  assert.deepEqual(parseArgs(["job", "switch", "/tmp/payload"]), { kind: "job", job: "switch", payloadPath: "/tmp/payload" })
  assert.deepEqual(parseArgs(["startup", "--help"]), { kind: "startup", argv: ["--help"] })
  assert.deepEqual(parseArgs(["--help"]), { kind: "help" })
  assert.deepEqual(parseArgs(["--version"]), { kind: "version" })
})

test("Homebrew is searched after the server's own PATH, unless a search path is given", () => {
  assert.equal(toolPath({ PATH: "/server/bin" }), "/server/bin:/opt/homebrew/bin:/usr/local/bin")
  assert.equal(toolPath({}), "/usr/bin:/bin:/opt/homebrew/bin:/usr/local/bin")
  assert.equal(toolPath({ PATH: "/server/bin", SESESSIONIST_PATH: "/only" }), "/only")
})

const LAUNCHER = { client: "client:1", hostSession: "session:1", definitions: DEFINITIONS }
const ENV = { REX_SERVER: "unix:///tmp/rex.sock", HOME: "/home/u", TMPDIR: "/tmp/t" }

test("the context has the history's path, the Rex server and client, and how to run this program again", () => {
  const created = createContext(LAUNCHER, ENV, ["node", "bundle"])
  assert.ok(created.ok)
  assert.deepEqual(created.context.state, { path: "/home/u/.local/state/rex/sesessionist/mru.json" })
  assert.deepEqual(created.context.rex, { server: ENV.REX_SERVER, client: "client:1", bin: "rex" })
  assert.deepEqual(created.context.jobs.argv0, ["node", "bundle"])
})

test("only the state home moves the history: no variable names another file", () => {
  const env = { ...ENV, XDG_STATE_HOME: "/state", SESESSIONIST_STATE: "/elsewhere/notes.json" }
  const created = createContext(LAUNCHER, env, [])
  assert.ok(created.ok)
  assert.deepEqual(created.context.state, { path: "/state/rex/sesessionist/mru.json" })
})

test("--server goes before REX_SERVER, and what the launcher starts inherits the one in use", () => {
  const server = "unix:///tmp/Application%20Support/rex.sock"
  for (const REX_SERVER of [undefined, "", "tcp://host:1", ENV.REX_SERVER]) {
    const env = { ...ENV, REX_SERVER }
    const created = createContext({ ...LAUNCHER, server }, env, [])
    assert.ok(created.ok, `REX_SERVER=${REX_SERVER}`)
    assert.equal(created.context.rex.server, server)
    assert.equal(env.REX_SERVER, server)
  }
  const env = { ...ENV }
  assert.ok(createContext(LAUNCHER, env, []).ok)
  assert.equal(env.REX_SERVER, ENV.REX_SERVER)
})

test("a --server that isn't the local socket is refused, whatever REX_SERVER says", () => {
  for (const server of ["", "tcp://host:1", "/tmp/rex.sock"]) {
    const created = createContext({ ...LAUNCHER, server }, { ...ENV }, [])
    assert.ok(!created.ok)
    assert.deepEqual(created.lines, [`REX_SERVER must name the local unix server (got: '${server}').`])
  }
})

test("a server that isn't the local socket, or bad definitions, are refused", () => {
  for (const REX_SERVER of [undefined, "", "tcp://host:1"]) {
    const created = createContext(LAUNCHER, { ...ENV, REX_SERVER }, [])
    assert.ok(!created.ok)
    assert.deepEqual(created.lines, [`REX_SERVER must name the local unix server (got: '${REX_SERVER ?? ""}').`])
  }
  const created = createContext({ ...LAUNCHER, definitions: '{"version":2}' }, ENV, [])
  assert.ok(!created.ok)
  assert.equal(created.lines[0], "Couldn't read the opening definitions.")
  assert.match(created.lines[1]!, /version/)
})
