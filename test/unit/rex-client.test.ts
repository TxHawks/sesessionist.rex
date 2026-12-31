// Covers A29 (REX_SERVER), A33 (argv form, never a shell), A34 (strict session
// list, its errors), B4 (missing rex), B6 (list failures, labels needed for the
// name check). Fixture evidence only: `rex` is a stand-in script in a temp dir.
import assert from "node:assert/strict"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { checkServer, listSessions, parseSessionList, rexArgv, runRex, usableId } from "../../src/rex/client.ts"
import type { RexEnv } from "../../src/rex/client.ts"

const UNEXPECTED = "Rex returned an unexpected session list."
const SERVER = "unix:///tmp/fixture's $(touch pwned).sock"

// Answers every call with the files `stdout`, `stderr` and `code` beside it, after recording argv and stdin.
const FAKE_REX = `#!/bin/sh
here=\${0%/*}
printf '%s\\0' "$@" >"$here/argv"
cat >"$here/stdin"
[ ! -f "$here/kill" ] || kill -KILL $$
[ ! -f "$here/hang" ] || exec sleep 60
[ ! -f "$here/stderr" ] || cat "$here/stderr" >&2
[ ! -f "$here/stdout" ] || cat "$here/stdout"
exit "$(cat "$here/code" 2>/dev/null || echo 0)"
`

function fakeRex(t: TestContext, files: Record<string, string | Buffer> = {}): { dir: string; env: RexEnv } {
  const dir = mkdtempSync(join(tmpdir(), "sst client $HOME."))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, "rex"), FAKE_REX, { mode: 0o755 })
  for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content)
  return { dir, env: { server: SERVER, client: "client:fixture", bin: join(dir, "rex") } }
}

const recordedArgv = (dir: string) => readFileSync(join(dir, "argv"), "utf8").split("\0").slice(0, -1)

test("only a local unix server is accepted", () => {
  assert.deepEqual(checkServer("unix:///tmp/rex.sock"), { ok: true, server: "unix:///tmp/rex.sock" })
  assert.deepEqual(checkServer("unix:rex.sock"), { ok: true, server: "unix:rex.sock" })
  for (const server of ["https://example.com", "/tmp/rex.sock", "UNIX:/tmp/rex.sock", " unix:/tmp/rex.sock"]) {
    assert.deepEqual(checkServer(server), { ok: false, message: `REX_SERVER must name the local unix server (got: '${server}').` })
  }
  assert.deepEqual(checkServer(undefined), { ok: false, message: "REX_SERVER must name the local unix server (got: '')." })
})

test("a request without a client is refused, not left to rex to choose one", () => {
  assert.throws(() => rexArgv({ server: SERVER, client: "", bin: "rex" }, ["focus"]), /No Rex client ID/)
})

test("rex gets the exact arguments, with nothing evaluated and no stdin", async (t) => {
  const { dir, env } = fakeRex(t, { stdout: "out", stderr: "err", code: "4" })
  const hostile = ["$(touch pwned)", "; touch pwned", "`touch pwned`", "two  words\n", "*", "", "☀ 'x\" \\n"]
  const result = await runRex(env, hostile)
  assert.deepEqual(result, { code: 4, stdout: "out", stderr: "err" })
  assert.deepEqual(recordedArgv(dir), ["--autostart=false", "--server", SERVER, "-C", "client:fixture", ...hostile])
  assert.equal(readFileSync(join(dir, "stdin"), "utf8"), "")
  assert.ok(!existsSync("pwned") && !existsSync(join(dir, "pwned")))
})

test("a reply larger than a pipe buffer arrives whole", async (t) => {
  const big = "☀".repeat(1_000_000)
  const { env } = fakeRex(t, { stdout: big })
  assert.equal((await runRex(env, [])).stdout, big)
})

test("a signal's end and a timeout never look like an exit status from rex", { timeout: 20_000 }, async (t) => {
  const killed = await runRex(fakeRex(t, { kill: "" }).env, [])
  assert.equal(killed.code, -9)
  assert.equal(killed.timedOut, undefined)
  const late = await runRex(fakeRex(t, { hang: "" }).env, [], { timeoutMs: 200 })
  assert.equal(late.code, -9)
  assert.equal(late.timedOut, true)
})

test("a command that never ran is told apart from one that failed", async (t) => {
  const { dir, env } = fakeRex(t, { code: "127" })
  assert.equal((await runRex(env, [])).spawnError, undefined)
  const missing = await runRex({ ...env, bin: join(dir, "missing") }, [])
  assert.equal(missing.spawnError, "no such file or directory")
  assert.equal(missing.stderr, `Couldn't run ${join(dir, "missing")}: no such file or directory`)
})

test("output that isn't UTF-8 is flagged", async (t) => {
  const { env } = fakeRex(t, { stderr: Buffer.from([0x45, 0xff]) })
  assert.deepEqual(await runRex(env, []), { code: 0, stdout: "", stderr: "E�", undecodable: true })
})

// IDs are opaque text: shell syntax, non-ASCII and U+FFFD included.
const TARGET = "session:☀ � $(touch pwned) target"
const OTHER = "session:other"
const reply = (...ids: string[]) => JSON.stringify({ sessions: ids.map((session_id) => ({ session_id, label: "x" })) })

test("a well-formed reply lists every session, in order, with exact IDs and labels", () => {
  assert.deepEqual(parseSessionList(reply()), [])
  assert.deepEqual(parseSessionList(`\uFEFF${reply(OTHER, TARGET)}\n`), [
    { session_id: OTHER, label: "x" },
    { session_id: TARGET, label: "x" },
  ])
  // Labels are Rex's own text; whoever displays them sanitises them.
  const label = " \u001b[31mred\u0007 "
  assert.deepEqual(parseSessionList(JSON.stringify({ sessions: [{ session_id: OTHER, label, extra: 1 }] })), [{ session_id: OTHER, label }])
  // An escaped lone low surrogate reads as U+FFFD; an escaped pair is one character.
  assert.equal(parseSessionList(reply(TARGET).replace("�", "\\udc00"))[0]?.session_id, TARGET)
  assert.equal(parseSessionList(reply("session:X").replace("X", "\\ud83d\\ude00"))[0]?.session_id, "session:😀")
  // A backslash that is itself escaped doesn't start a surrogate.
  assert.equal(parseSessionList(reply("session:\\ud800"))[0]?.session_id, "session:\\ud800")
})

const UNEXPECTED_REPLIES: [string, string][] = [
  ["empty", ""],
  ["not JSON", `sessions: ${TARGET}`],
  ["two documents", reply(TARGET) + reply(TARGET)],
  ["text after the reply", `${reply(TARGET)} x`],
  ["two byte order marks", `\uFEFF\uFEFF${reply(TARGET)}`],
  ["not an object", JSON.stringify([{ session_id: TARGET }])],
  ["null", "null"],
  ["no session array", JSON.stringify({ sessions: { session_id: TARGET } })],
  ["an entry not an object", JSON.stringify({ sessions: [{ session_id: TARGET }, OTHER] })],
  ["a null entry", JSON.stringify({ sessions: [{ session_id: TARGET }, null] })],
  ["an ID not a string", JSON.stringify({ sessions: [{ session_id: TARGET }, { session_id: 7 }] })],
  ["an entry without ID", JSON.stringify({ sessions: [{ session_id: TARGET }, { label: "x" }] })],
  ["an empty ID", reply(TARGET, "")],
  ["an ID with a C0 control", reply(TARGET, "session:\u001b[2J")],
  ["an ID with DEL", reply(TARGET, "session:\u007f")],
  ["an ID with a C1 control", reply(TARGET, "session:\u009b2J")],
  ["another ID with a lone high surrogate", reply(TARGET, "session:\ud800")],
  ["a label with a lone high surrogate", JSON.stringify({ sessions: [{ session_id: TARGET, label: "x\ud800" }] })],
  ["a high surrogate before another character's escape", reply("session:X").replace("X", "\\ud800\\u0041")],
  ["a replaced ID with a lone high surrogate", `{"sessions": [{"session_id": "session:\\ud800", "session_id": ${JSON.stringify(TARGET)}}]}`],
  ["a control unescaped in a label", reply(TARGET).replace('"label":"x"', '"label":"x\ty"')],
]
for (const [name, text] of UNEXPECTED_REPLIES) {
  test(`an unexpected reply is refused even if it lists the session: ${name}`, () => {
    assert.throws(() => parseSessionList(text), { message: UNEXPECTED })
  })
}

test("a session without a label is listed for display but refuses the name check", () => {
  for (const session of [{ session_id: OTHER }, { session_id: OTHER, label: null }]) {
    const text = JSON.stringify({ sessions: [session] })
    assert.deepEqual(parseSessionList(text), [{ session_id: OTHER, label: "" }])
    assert.throws(() => parseSessionList(text, { requireLabels: true }), { message: UNEXPECTED })
  }
  assert.deepEqual(parseSessionList(reply(OTHER), { requireLabels: true }), [{ session_id: OTHER, label: "x" }])
})

test("usable IDs are visible, control-free and valid Unicode", () => {
  assert.ok(usableId(TARGET))
  for (const id of ["", "  ", "session:\0", "session:\n", "session:\u0085", "session:\ud800", 7, null, undefined]) {
    assert.equal(usableId(id), false, JSON.stringify(id))
  }
})

test("listing asks rex for session.list and returns its sessions", async (t) => {
  const { dir, env } = fakeRex(t, { stdout: reply(TARGET) })
  assert.deepEqual(await listSessions(env), { ok: true, sessions: [{ session_id: TARGET, label: "x" }] })
  assert.deepEqual(recordedArgv(dir).slice(-3), ["api", "call", "session.list"])
})

test("a failed list keeps rex's diagnostic", async (t) => {
  const failed = fakeRex(t, { stdout: reply(TARGET), stderr: "Error: session list unavailable\n", code: "3" })
  assert.deepEqual(await listSessions(failed.env), {
    ok: false,
    message: "Couldn't list running sessions (rex exit 3).\n\nError: session list unavailable",
  })
  const silent = fakeRex(t, { code: "1" })
  assert.deepEqual(await listSessions(silent.env), { ok: false, message: "Couldn't list running sessions (rex exit 1)." })
  const odd = fakeRex(t, { stdout: "[]" })
  assert.deepEqual(await listSessions(odd.env), { ok: false, message: UNEXPECTED })
})

test("a missing rex is named along with the PATH that was searched", async (t) => {
  const { dir, env } = fakeRex(t)
  const path = process.env.PATH
  t.after(() => (process.env.PATH = path))
  process.env.PATH = join(dir, "empty")
  assert.deepEqual(await listSessions({ ...env, bin: "rex" }), {
    ok: false,
    message: `Required tool not found: rex\nPATH=${join(dir, "empty")}`,
  })
})
