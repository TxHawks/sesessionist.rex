// The Startup command's checks with a model of Rex's replies: who is offered the launcher, which hosts may be closed,
// and what must still hold after the switch. The real terminal and processes are in test/e2e/startup.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import type { RexResult } from "../../src/rex/client.ts"
import type { Receipt } from "../../src/startup/receipt.ts"
import type { TerminalSize } from "../../src/startup/input.ts"
import { HOST_KEPT, offerLauncher } from "../../src/startup/session.ts"

const HOST = "session:host"
const OTHER = "session:other"
const STARTER = "block:starter"
const PANE = "block:launcher"
const SOCKET = "/tmp/private/handoff"
const FOREGROUND = 4242
const ROWS = 40
const SIZE: TerminalSize = { rows: ROWS, columns: 120 }
const RECEIPT: Receipt = { source: HOST, sender: PANE, target: OTHER }

const reply = (value: unknown): RexResult => ({ code: 0, stdout: JSON.stringify(value), stderr: "" })
const failure = (code: number): RexResult => ({ code, stdout: "", stderr: "Error: denied\n" })
const block = (block_id: string, changes = {}) => ({ block_id, window_id: "window:1", placement: "placed", ...changes })
const screenful = (text = "") => ({ content: text + "\r\n".repeat(ROWS - 1) })

/** Everything Rex and the terminal say, by request; tests replace entries. */
function world() {
  return {
    inspect: reply({ session_id: HOST }),
    sessions: reply({ sessions: [{ session_id: HOST, label: "same" }] }),
    view: reply({ session_id: HOST, windows: [{ window_id: "window:1" }] }),
    blocks: reply({ blocks: [block(STARTER)] }),
    status: reply({ instance_id: "instance:1" }),
    program: reply({ records: [] }),
    process: reply({ foreground: { pid: FOREGROUND } }),
    modes: reply({ screen: "primary" }),
    capture: reply(screenful("Last login")),
    launch: reply({ block_id: PANE }),
    wait: { code: 0, stdout: "", stderr: "" } as RexResult,
    destroy: reply({}),
    size: SIZE as TerminalSize | undefined,
    /** A resize while Rex captures the screen. */
    resizedTo: undefined as TerminalSize | undefined,
    idle: true,
    receipt: null as Receipt | null,
  }
}
type World = ReturnType<typeof world>

/** Run it in `before`, which becomes `after` once the launcher has closed. */
async function run(before: Partial<World>, after: Partial<World> = {}) {
  let now: World = { ...world(), ...before }
  const requests: string[] = []
  const warnings: string[] = []
  // Recorded where they happen, so that no request stands in for a socket.
  const sockets: { path: string; open: boolean }[] = []
  const announced: string[] = []
  const route = (args: string[]): RexResult => {
    const request = args.join(" ")
    const starter = `block call -s ${HOST} -b ${STARTER} `
    const ofHost = JSON.stringify({ session_id: HOST })
    const replies: Record<string, () => RexResult> = {
      [`session inspect ${STARTER} --json`]: () => now.inspect,
      "api call session.list {}": () => now.sessions,
      [`api call session.view ${ofHost}`]: () => now.view,
      [`api call session.list_blocks ${ofHost}`]: () => now.blocks,
      "api call server.status {}": () => now.status,
      [`api call session.destroy ${ofHost}`]: () => now.destroy,
      [`${starter}program_status`]: () => now.program,
      [`${starter}process`]: () => now.process,
      [`${starter}modes`]: () => now.modes,
      [`${starter}format {"format":"vt","trim":false,"unwrap":false,"max_bytes":65536}`]: () => {
        now = { ...now, size: now.resizedTo ?? now.size }
        return now.capture
      },
      [`do -s ${HOST} -b ${STARTER} sesessionist startup=true --json`]: () => now.launch,
      [`do -s ${HOST} -b ${STARTER} sesessionist startup=true startup_notify_socket=${SOCKET} --json`]: () => {
        assert.deepEqual(sockets, [{ path: SOCKET, open: true }], "the socket must be open before the launcher is told of it")
        announced.push(SOCKET)
        return now.launch
      },
      [`wait -s ${HOST} ${PANE}`]: () => {
        const ended = now.wait
        now = { ...now, receipt: RECEIPT, sessions: reply({ sessions: [{ session_id: HOST }, { session_id: OTHER }] }), ...after }
        return ended
      },
    }
    const answer = replies[request]
    assert.ok(answer, `unexpected request: ${request}`)
    return answer()
  }
  let error: string | undefined
  try {
    await offerLauncher(STARTER, {
      async rex(args) {
        requests.push(args[0] === "api" ? args[2]! : args[0]!)
        return route(args)
      },
      size: () => now.size && { ...now.size },
      starterIsIdle: (foreground) => foreground === FOREGROUND && now.idle,
      async listen() {
        const socket = { path: SOCKET, open: true }
        sockets.push(socket)
        return {
          path: socket.path,
          async next() {
            assert.ok(socket.open, "a closed socket has no receipt")
            return now.receipt
          },
          close: () => void (socket.open = false),
        }
      },
      warn: (message) => void warnings.push(message),
    })
  } catch (thrown) {
    error = (thrown as Error).message
  }
  assert.deepEqual(sockets.filter((socket) => socket.open), [], "every receipt socket must be closed")
  const did = (name: string) => requests.includes(name)
  const listened = sockets.map((socket) => socket.path)
  return { offered: did("do"), listened, announced, destroyed: did("session.destroy"), requests, warnings, error }
}

test("a switch away from an unchanged, quiet host closes it, as the very last request", async () => {
  const result = await run({})
  assert.deepEqual([result.offered, result.destroyed, result.warnings, result.error], [true, true, [], undefined])
  assert.deepEqual([result.listened, result.announced], [[SOCKET], [SOCKET]])
  assert.equal(result.requests.at(-1), "session.destroy")
})

test("the launcher's own pane may still be listed when the host is checked again", async () => {
  const result = await run({}, { blocks: reply({ blocks: [block(STARTER), block(PANE)] }) })
  assert.equal(result.destroyed, true)
})

const NOT_QUIET: Record<string, Partial<World>> = {
  "another session": { sessions: reply({ sessions: [{ session_id: OTHER }, { session_id: HOST }] }) },
  "only some other session listed": { sessions: reply({ sessions: [{ session_id: OTHER }] }) },
  "a second window": { view: reply({ session_id: HOST, windows: [{ window_id: "window:1" }, { window_id: "window:2" }] }) },
  "the view of another session": { view: reply({ session_id: OTHER, windows: [{ window_id: "window:1" }] }) },
  "a split": { blocks: reply({ blocks: [block(STARTER), block("block:split")] }) },
  "detached work": { blocks: reply({ blocks: [block(STARTER), { block_id: "block:work", placement: "detached" }] }) },
  "a detached starter": { blocks: reply({ blocks: [{ block_id: STARTER, placement: "detached" }] }) },
  "a starter that moved to another window": { blocks: reply({ blocks: [block(STARTER, { window_id: "window:2" })] }) },
  "a missing starter": { blocks: reply({ blocks: [] }) },
  "reported activity, even idle": { program: reply({ records: [{ state: "idle" }] }) },
  "no foreground process": { process: reply({ foreground: null }) },
  "another foreground process": { process: reply({ foreground: { pid: FOREGROUND + 1 } }) },
  "typed input": { idle: false },
}
for (const [name, change] of Object.entries(NOT_QUIET)) {
  test(`${name} at the start: straight to the shell, without a word`, async () => {
    const { offered, listened, warnings, error } = await run(change)
    assert.deepEqual({ offered, listened, warnings, error }, { offered: false, listened: [], warnings: [], error: undefined })
  })
}

const NOT_EMPTY: Record<string, Partial<World>> = {
  "one blank row scrolled off": { capture: reply({ content: "\r\n".repeat(ROWS) }) },
  "a short capture": { capture: reply({ content: "\r\n".repeat(ROWS - 2) }) },
  "a bare newline": { capture: reply({ content: "\n" + "\r\n".repeat(ROWS - 2) }) },
  "a capture too large to send inline": { capture: reply({ id: 1, ...screenful() }) },
  "no capture text": { capture: reply({ content: null }) },
  "a failed capture": { capture: failure(1) },
  "invalid text in the capture": { capture: { ...reply(screenful()), undecodable: true } },
  "the alternate screen": { modes: reply({ screen: "alternate" }) },
  "an unknown screen": { modes: reply({}) },
  "an unknown size": { size: undefined },
  "another size": { size: { ...SIZE, rows: ROWS + 1 } },
  "a change of height during the capture": { resizedTo: { ...SIZE, rows: ROWS + 1 } },
  "a change of width alone during the capture": { resizedTo: { ...SIZE, columns: SIZE.columns - 1 } },
  "a one-row terminal": { size: { ...SIZE, rows: 1 }, capture: reply({ content: "" }) },
}
for (const [name, change] of Object.entries(NOT_EMPTY)) {
  test(`${name} at the start: the launcher opens, but its host is never closed`, async () => {
    // Even if everything looks fine later, as after clearing the scrollback.
    const { offered, listened, announced, destroyed, warnings, error } = await run(change, world())
    assert.deepEqual({ offered, listened, announced, destroyed, warnings, error }, {
      offered: true, listened: [], announced: [], destroyed: false, warnings: [], error: undefined,
    })
  })
}

const BOTH = { sessions: reply({ sessions: [{ session_id: HOST }, { session_id: OTHER }] }) }
const CHANGED: Record<string, Partial<World>> = {
  ...Object.fromEntries(Object.entries(NOT_QUIET).filter(([, change]) => !change.sessions)),
  ...NOT_EMPTY,
  "a third session": { sessions: reply({ sessions: [{ session_id: HOST }, { session_id: OTHER }, { session_id: "session:3" }] }) },
  "a target that has ended": { sessions: reply({ sessions: [{ session_id: HOST }] }) },
  "a target replaced by a third session": { sessions: reply({ sessions: [{ session_id: HOST }, { session_id: "session:3" }] }) },
  "a restarted server": { status: reply({ instance_id: "instance:2" }) },
  "a replaced window": {
    view: reply({ session_id: HOST, windows: [{ window_id: "window:2" }] }),
    blocks: reply({ blocks: [block(STARTER, { window_id: "window:2" })] }),
  },
  "a receipt for another host": { ...BOTH, receipt: { ...RECEIPT, source: OTHER, target: HOST } },
  "a receipt from another pane": { receipt: { ...RECEIPT, sender: "block:other" } },
  "a switch to the host itself": { receipt: { ...RECEIPT, target: HOST } },
  "a target that is no session": { receipt: { ...RECEIPT, target: "window:1" }, sessions: reply({ sessions: [{ session_id: HOST }, { session_id: "window:1" }] }) },
}
for (const [name, change] of Object.entries(CHANGED)) {
  test(`${name} after the switch: the host is kept, and the user is told`, async () => {
    const { offered, destroyed, warnings, error } = await run({}, change)
    assert.deepEqual({ offered, destroyed, warnings, error }, { offered: true, destroyed: false, warnings: [HOST_KEPT], error: undefined })
  })
}

test("a launcher that failed, or reported no switch, leaves the host without a word", async () => {
  for (const [before, after] of [[{ wait: failure(1) }, {}], [{ wait: failure(3) }, {}], [{}, { receipt: null }]] as const) {
    const { offered, destroyed, warnings, error } = await run(before, after)
    assert.deepEqual({ offered, destroyed, warnings, error }, { offered: true, destroyed: false, warnings: [], error: undefined })
  }
})

test("failed and unusable replies are reported, and nothing is closed", async () => {
  const cases: [Partial<World>, string][] = [
    [{ inspect: failure(1) }, "Rex request failed (exit 1)."],
    [{ inspect: reply({ session_id: "session:" }) }, "Rex did not identify the session containing the starter pane."],
    [{ inspect: reply({ session_id: "window:1" }) }, "Rex did not identify the session containing the starter pane."],
    [{ inspect: { code: 0, stdout: "oops", stderr: "" } }, `Rex sent invalid JSON for session inspect ${STARTER}.`],
    [{ sessions: reply([]) }, "Rex returned an unexpected session list."],
    [{ sessions: { ...world().sessions, undecodable: true } }, "Rex sent invalid text for api call session.list."],
    [{ view: reply({ session_id: HOST }) }, "Rex's reply has no windows."],
    [{ blocks: reply({ blocks: {} }) }, "Rex's reply has no list of blocks."],
    [{ process: reply({}) }, "Rex's reply has no foreground."],
    [{ status: reply({ instance_id: "" }) }, "Cannot identify the local Rex server instance."],
    [{ launch: failure(4) }, "Rex request failed (exit 4)."],
    [{ launch: reply({ block_id: STARTER }) }, "Rex did not identify the startup launcher pane."],
    [{ launch: reply({ block_id: "launcher" }) }, "Rex did not identify the startup launcher pane."],
  ]
  for (const [change, message] of cases) {
    const { destroyed, error } = await run(change)
    assert.deepEqual({ destroyed, error }, { destroyed: false, error: message })
  }
  const refused = await run({}, { destroy: failure(1) })
  assert.equal(refused.error, "Rex request failed (exit 1).")
})
