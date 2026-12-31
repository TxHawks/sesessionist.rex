// Covers B8 (session.create request), B9 (reply classification), B12 (focus and
// switch arguments, first pane), B13 (handoff reply classification), A83.
import assert from "node:assert/strict"
import { test } from "node:test"
import {
  classifyCreateReply, classifyHandoffError, CREATE_STATUS, createArgs, focusArgs, handoffStatus, sessionCreateRequest, switchArgs,
} from "../../src/rex/create.ts"
import { runArgv } from "../../src/rex/client.ts"
import type { Preset } from "../../src/types.ts"

const ROOT = "/srv/api $(touch pwned)"
const leaf = (label?: string) => ({
  block: { flavor: "com.superlogical.terminal.shell", options: { cwd: ROOT }, ...(label === undefined ? {} : { label }) },
})

test("the request holds every tab and pane of the preset, all in the same directory", () => {
  const preset: Preset = {
    label: "Code",
    base_dir: "/elsewhere",
    tabs: [
      {
        label: "Editor",
        layout: {
          split: "columns",
          ratio: 0.7,
          first: { label: "edit" },
          second: { split: "rows", first: {}, second: { label: "" } },
        },
      },
      { layout: {} },
    ],
  }
  assert.deepEqual(sessionCreateRequest("API ☀", preset, ROOT), {
    label: "API ☀",
    initial_windows: [
      {
        window_label: "Editor",
        layout: {
          split: {
            direction: "horizontal", // side by side
            ratio: 0.7,
            before: leaf("edit"),
            after: { split: { direction: "vertical", ratio: 0.5, before: leaf(), after: leaf("") } },
          },
        },
      },
      { window_label: "Tab 2", layout: leaf() },
    ],
  })
})

test("an idempotency key is sent only when given", () => {
  const preset: Preset = { tabs: [{ layout: {} }] }
  assert.equal("idempotency_key" in sessionCreateRequest("x", preset, ROOT), false)
  assert.equal(sessionCreateRequest("x", preset, ROOT, "k1").idempotency_key, "k1")
})

test("requests are single arguments, whatever the text", () => {
  const request = sessionCreateRequest("it's $(x)\n", { tabs: [{ layout: {} }] }, ROOT)
  const args = createArgs(request)
  assert.deepEqual(args.slice(0, -1), ["api", "call", "session.create"])
  assert.deepEqual(JSON.parse(args.at(-1)!), request)
  assert.deepEqual(focusArgs("session:a b", "block:1"), ["focus", "-s", "session:a b", "block:1"])
  assert.deepEqual(switchArgs("session:a b"), ["do", "session.select", "session_id=session:a b"])
})

const CONFLICT = "Error: session limit reached (status=409 code=conflict)\n"

test("only an unambiguous rejection by Rex authorizes a retry", () => {
  const cases: [number, string, string, boolean][] = [
    [1, "", CONFLICT, true],
    [1, "", "Error: rejected (status=400 code=bad_request)", true],
    [1, "", "Error: rejected (status=400 code=revision_too_low)", true],
    [1, "", "Error: rejected (status=404 code=not_found)", true],
    [1, "", "Error: rejected (status=404 code=method_not_found)", true],
    [1, "", "Error: timed out (status=504 code=timeout)", false],
    [1, "", "Error: rejected (status=400 code=conflict)", false],
    [1, "", "Error: connection lost", false],
    [1, "", "", false],
    [1, "{}", CONFLICT, false],
    [0, "", CONFLICT, false],
    [-9, "", CONFLICT, false],
    [1, "", `${CONFLICT}connection lost\n`, false],
    [1, "", `connection lost\n${CONFLICT}`, false],
    [1, "", "Error: � (status=409 code=conflict)\n", false],
  ]
  for (const [code, stdout, stderr, rejected] of cases) {
    const { kind } = classifyCreateReply({ code, stdout, stderr })
    assert.equal(kind, rejected ? "rejected" : "unknown", JSON.stringify([code, stdout, stderr]))
  }
})

test("an undecodable reply is unknown, even with a session ID or a rejection", async () => {
  for (const script of [
    "printf 'Error: \\377 (status=409 code=conflict)\\n' >&2; exit 1",
    `printf '{"session_id":"session:1","x":"\\377"}'`,
  ]) {
    const result = classifyCreateReply(await runArgv(["/bin/sh", "-c", script]))
    assert.equal(result.kind, "unknown", script)
    assert.match((result as { message: string }).message, /^Couldn't read the session creation response/)
  }
})

test("a request that rex never made isn't a rejection or an unknown result", async () => {
  const reply = classifyCreateReply(await runArgv(["/nonexistent/rex", "api"]))
  assert.deepEqual(reply, { kind: "not-sent", message: "Couldn't run /nonexistent/rex: no such file or directory" })
  assert.deepEqual(CREATE_STATUS, { created: "accepted", rejected: "refused", unknown: "unconfirmed", "not-sent": "not-sent" })
})

const created = (reply: unknown) => classifyCreateReply({ code: 0, stdout: JSON.stringify(reply), stderr: "" })
const SESSION = "session:☀ $(touch pwned) `x` \\n"

test("a created session has its exact ID and its first tab's first pane", () => {
  const windows = [{ window_id: "window:1", block_ids: ["block:first ☀ '\"", "block:2"] }, { block_ids: ["block:3"] }]
  assert.deepEqual(created({ session_id: SESSION, initial_windows: windows }), {
    kind: "created",
    session_id: SESSION,
    first_block: "block:first ☀ '\"",
  })
})

test("without a usable first pane the session is still created, and no other pane stands in", () => {
  for (const windows of [
    undefined, [], [null], ["x"], [{}], [{ block_ids: [] }], [{ block_ids: [7] }], [{ block_ids: ["block:\u001b[2J", "block:2"] }],
    [{ block_ids: [] }, { block_ids: ["block:3"] }], { 0: { block_ids: ["block:1"] } },
  ]) {
    assert.deepEqual(created({ session_id: SESSION, initial_windows: windows }), { kind: "created", session_id: SESSION }, JSON.stringify(windows))
  }
})

test("a success without a usable session ID is unknown", () => {
  for (const reply of [{}, [], null, "session:1", { session_id: "" }, { session_id: " " }, { session_id: 7 }, { session_id: "session:\u001b]0;x\u0007" }, { session_id: "session:\ud800" }]) {
    assert.equal(created(reply).kind, "unknown", JSON.stringify(reply))
  }
  const twice = JSON.stringify({ session_id: "session:1" }).repeat(2)
  assert.equal(classifyCreateReply({ code: 0, stdout: twice, stderr: "" }).kind, "unknown")
  // A session ID printed by a call that failed proves nothing either.
  assert.equal(classifyCreateReply({ code: 1, stdout: JSON.stringify({ session_id: "session:1" }), stderr: "" }).kind, "unknown")
})

test("messages name the launch and keep rex's diagnostic", () => {
  const launch = { name: "Atlas", root: "/atlas" }
  assert.deepEqual(classifyCreateReply({ code: 1, stdout: "", stderr: CONFLICT }, launch), {
    kind: "rejected",
    message: `Session creation rejected for "Atlas" at /atlas.\n${CONFLICT.trim()}`,
  })
  assert.deepEqual(classifyCreateReply({ code: 7, stdout: "", stderr: "Error: lost\n" }, launch), {
    kind: "unknown",
    message: "Session Atlas at /atlas (rex exit 7).\nError: lost",
  })
  assert.deepEqual(classifyCreateReply({ code: 0, stdout: "", stderr: "" }), { kind: "unknown", message: "rex exit 0." })
})

test("only documented server replies are definitive for a handoff", () => {
  const cases: [string, ReturnType<typeof classifyHandoffError>][] = [
    ["Error: block not available (status=404 code=not_found)\n", "refused"],
    ["Error: bad pane (status=400 code=bad_request)", "refused"],
    ["Error: no such session (status=404 code=session_not_found)\n", "gone"],
    ["Error: client timed out (status=504 code=timeout)\n", "unconfirmed"],
    ["Error: Rex.app is not accepting actions.\n", "unconfirmed"],
    ["fixture: pane no longer available", "unconfirmed"],
    ["Error: � (status=404 code=not_found)\n", "unconfirmed"],
    ["Error: x (status=404 code=not_found)\nconnection lost\n", "unconfirmed"],
    ["", "unconfirmed"],
  ]
  for (const [stderr, status] of cases) assert.equal(classifyHandoffError(stderr), status, stderr)
})

test("a handoff refusal counts only from rex's own failed exit without a result", () => {
  const stderr = "Error: no such session (status=404 code=session_not_found)\n"
  assert.equal(handoffStatus({ code: 0, stdout: "", stderr }), "accepted")
  assert.equal(handoffStatus({ code: 1, stdout: "\n", stderr }), "gone")
  assert.equal(handoffStatus({ code: 1, stdout: "{}", stderr }), "unconfirmed")
  assert.equal(handoffStatus({ code: -15, stdout: "", stderr }), "unconfirmed")
})
