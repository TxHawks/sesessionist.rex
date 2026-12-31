// Messages, waits and confirmations, each a sheet: A62 (keys of an error), A61 (the choice whether to clear), A63 (the hint
// and what dismisses a wait, the end of the terminal's input included, with A13, A87 and B11 for what that does to a
// request), A59 (the mouse), "Sizes" in docs/briefs/columns/design.md, and the display of text from Rex and Git without its
// escape sequences. What's under a sheet is in app-controller.test.ts.
import assert from "node:assert/strict"
import { EventEmitter } from "node:events"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { mock, test } from "node:test"
import { createTestApp, matchesShortcut, widthOf } from "tui"
import { createConfirm } from "../../src/ui/confirm.ts"
import { createMessage, messageText, plainText } from "../../src/ui/message.ts"
import type { MessageAction } from "../../src/ui/message.ts"
import { cancelAtInputEnd, createWait } from "../../src/ui/wait.ts"
import { CLIENT, HOST_SESSION, RETURN_BLOCK, createFixture, until } from "../support/fixture.ts"
import { sheetOf } from "../support/sheet.ts"

function message(actions: MessageAction[], opts: { explains?: boolean; lines?: string[]; columns?: number; rows?: number } = {}) {
  const { explains, lines = ["It failed."], columns = 80, rows = 24 } = opts
  const results: string[] = []
  const screen = createMessage(lines, actions, { explains })
  screen.open((result) => results.push(result))
  const app = createTestApp({ view: screen.view, keys: screen.keys, columns, rows, mouse: true, keyDelays: { escapeDelay: 0 } })
  return { app, results, sheet: () => sheetOf(app), click: clicker(app) }
}

/** Clicks on the last place that says `text`. */
const clicker = (app: ReturnType<typeof createTestApp>) => (text: string) => {
  const y = app.screen().findLastIndex((line) => line.includes(text))
  assert.ok(y >= 0, `no ${text}\n${app.screen().join("\n")}`)
  app.click(widthOf(app.screen()[y]!.split(text)[0]!), y)
}

test("an error offers its actions by key; Enter goes back if it offers that, and else dismisses it as Esc and Ctrl-C do", () => {
  const errors: [actions: MessageAction[], buttons: string, enter: string][] = [
    [["back", "retry"], "↵ b back | r retry | esc dismiss", "back"], [["back"], "↵ b back | esc dismiss", "back"],
    [["retry"], "r retry | ↵ esc dismiss", "dismiss"], [[], "↵ esc dismiss", "dismiss"],
  ]
  for (const [actions, line, enter] of errors) {
    const { app, results, sheet } = message(actions)
    assert.ok(sheet().includes(line), sheet().join("\n"))
    app.press("b")
    app.press("r")
    app.press("x")
    app.press("alt+b")
    assert.deepEqual(results, actions)
    for (const key of ["\x1b", "\r", "\x03"]) app.input(key)
    assert.deepEqual(results.slice(actions.length), ["dismiss", enter, "dismiss"])
  }
})

test("an explanation goes back with Esc, b or Enter, and leaves Ctrl-C to cancel", () => {
  const { app, results, sheet } = message([], { explains: true })
  assert.ok(sheet().includes("↵ esc b back | ⌃ C cancel"), sheet().join("\n"))
  for (const key of ["escape", "b", "enter", "r"]) app.press(key)
  assert.deepEqual(results, ["back", "back", "back"])
  const screen = createMessage(["x"], [], { explains: true })
  let left: boolean | undefined
  const probe = createTestApp({ view: screen.view, keys: (key) => (left = !screen.keys(key)) })
  probe.press("ctrl+c")
  assert.equal(left, true)
})

test("a click on an action does it, and elsewhere nothing", () => {
  const error = message(["back", "retry"])
  for (const text of ["It failed.", "r retry", "b back", "esc dismiss"]) error.click(text)
  assert.deepEqual(error.results, ["retry", "back", "dismiss"])
  const explanation = message([], { explains: true })
  for (const text of ["esc b back", "⌃ C cancel"]) explanation.click(text)
  assert.deepEqual(explanation.results, ["back", "dismiss"])
})

test("a message longer than the pane says how much more there is, and scrolls to its end", () => {
  const { app, sheet, results } = message(["back"], { lines: [Array.from({ length: 30 }, (_, n) => `line ${n}.`).join("\n")] })
  const lines = () => sheet().filter((line) => line.startsWith("line"))
  assert.equal(lines()[0], "line 1.", sheet().join("\n"))
  assert.match(sheet()[1]!, /^✕ {2}line 0\.$/)
  const shown = lines().length + 2 // the first line, and a blank one under it
  assert.ok(shown > 8, sheet().join("\n"))
  const more = () => sheet().find((line) => /^[↑↓]/.test(line))
  const total = shown + Number(/^↓ (\d+) more \| ↑ ↓$/.exec(more()!)![1])
  assert.equal(total, 31)
  app.press("down")
  assert.match(more()!, new RegExp(`^↑ 1 ↓ ${total - shown - 1} more`))
  app.wheel(40, 12, "down")
  assert.match(more()!, /^↑ 2 /)
  for (let presses = 0; presses < 10; presses++) app.press("pagedown")
  assert.equal(lines().at(-1), "line 29.")
  assert.equal(more(), `↑ ${total - shown} more | ↑ ↓`)
  app.press("up")
  assert.equal(lines().at(-1), "line 28.")
  for (let presses = 0; presses < 10; presses++) app.press("pageup")
  assert.match(sheet()[1]!, /line 0\./)
  assert.ok(sheet().some((line) => line.startsWith("↵ b back")), "the buttons stay")
  assert.deepEqual(results, [])
})

/** All of a sheet's text, by scrolling through it. */
function readAll({ app, sheet }: { app: ReturnType<typeof createTestApp>; sheet: () => string[] }): string {
  const text = () => {
    const lines = sheet()
    const end = lines.findIndex((line) => /^[↑↓ \d]+more/.test(line))
    return lines.slice(0, end)
  }
  const all = text()
  for (let last = ""; last !== sheet().join("\n");) {
    last = sheet().join("\n")
    app.press("down")
    if (last !== sheet().join("\n")) all.push(text().at(-1)!)
  }
  return all.join("")
}

test("a path is on one line if there's room for that, and can be read whole in any pane", () => {
  const path = `/Users/someone/${"a-long-directory/".repeat(4)}checkout`
  assert.equal(path.length, 91)
  const other = path.replace("someone", "other").slice(0, 70)
  const lines = ["Couldn't start it.", `Directory not found: ${other}`, path]
  const wide = message([], { lines, columns: 120, rows: 40 })
  assert.ok(wide.sheet().includes(lines[1]!) && wide.sheet().includes(path), wide.sheet().join("\n"))
  for (const [columns, rows] of [[80, 24], [40, 12], [20, 10]] as const) {
    const small = message(["back", "retry"], { lines, columns, rows })
    const text = readAll(small).replace(/\s/g, "")
    assert.ok(text.includes(path) && text.includes(other), `${columns}×${rows}: ${text}`)
  }
  const accented = `/${"é".repeat(78)}/api`
  assert.ok(message([], { lines: ["No such file or", accented], columns: 120, rows: 30 }).sheet().includes(accented))
})

test("a message can be of any length", () => {
  for (const text of ["x ".repeat(150_000), "x\n".repeat(150_000)]) {
    const { sheet } = message([], { lines: ["It failed.", text] })
    assert.ok(sheet().some((line) => /^↓ \d+ more/.test(line)))
  }
})

test("a sheet fits in a pane of any size, with its text and all its actions", () => {
  for (const [columns, rows] of [[170, 56], [120, 40], [96, 44], [80, 24], [59, 16], [40, 12], [20, 10]] as const) {
    const { app, sheet, results, click } = message(["back", "retry"], { lines: ["It failed.", "This is why it did."], columns, rows })
    const said = sheet().join(" ").replace(/ +/g, " ")
    assert.match(said, /✕ It failed\. .*This is why/, `${columns}×${rows}\n${app.screen().join("\n")}`)
    for (const label of ["r retry", "b back", "esc dismiss"]) click(label)
    assert.deepEqual(results, ["retry", "back", "dismiss"], `${columns}×${rows}`)
  }
  for (const [columns, rows] of [[10, 5], [3, 3], [1, 1]] as const) message(["back"], { columns, rows }).app.screen()
})

test("a button that's wider than the sheet has its label on more lines, and all of it can be clicked", () => {
  const results: (string | undefined)[] = []
  const screen = createConfirm("Couldn't check origin.", [{ value: "retry", label: "Retry" }, { value: "offline", label: "Continue offline" }])
  screen.open((result) => results.push(result))
  const app = createTestApp({ view: screen.view, keys: screen.keys, columns: 20, rows: 10, mouse: true })
  assert.deepEqual(sheetOf(app).slice(-3), ["↵ Retry", "Continue", "offline"])
  for (const text of ["Continue", "offline"]) clicker(app)(text)
  assert.deepEqual(results, ["offline", "offline"])
  app.press("right")
  assert.deepEqual(sheetOf(app).slice(-3), ["Retry", "↵ Continue", "offline"], "with the mark once")
  for (const text of ["Continue", "offline"]) clicker(app)(text)
  app.press("enter")
  assert.deepEqual(results.slice(2), ["offline", "offline", "offline"])
})

function confirmation(question: string | string[] = "Clear it?", size: { columns?: number; rows?: number } = {}) {
  const results: (string | undefined)[] = []
  const screen = createConfirm(question, [{ value: "keep", label: "Keep it" }, { value: "clear", label: "Clear it" }])
  screen.open((result) => results.push(result))
  const app = createTestApp({ view: screen.view, keys: screen.keys, columns: 80, rows: 24, mouse: true, ...size })
  const marked = () => /↵ (\w+ it)/.exec(sheetOf(app).join("\n"))?.[1]
  return { app, results, marked, screen, sheet: () => sheetOf(app), click: clicker(app) }
}

test("a confirmation starts at its first button; arrows and Tab move, and Enter chooses", () => {
  const { app, results, marked, sheet } = confirmation()
  assert.ok(sheet().includes("Clear it?") && sheet().includes("↵ Keep it | Clear it"), sheet().join("\n"))
  assert.equal(sheet().at(-2), "← → choose | esc back | ⌃ C cancel")
  for (const [there, back] of [["right", "left"], ["down", "up"], ["tab", "shift+tab"], ["ctrl+n", "ctrl+p"]] as const) {
    assert.equal(marked(), "Keep it", there)
    app.press(there)
    assert.equal(marked(), "Clear it", there)
    app.press(back)
  }
  app.press("enter")
  app.press("right")
  app.press("enter")
  assert.deepEqual(results, ["keep", "clear"])
})

test("PgUp, PgDn and the wheel move between the buttons too, as in a list, unless there's text to scroll", () => {
  const { app, marked } = confirmation()
  for (const [there, back] of [[() => app.press("pagedown"), () => app.press("pageup")], [() => app.wheel(40, 12, "down"), () => app.wheel(40, 12, "up")]] as const) {
    there()
    there()
    assert.equal(marked(), "Clear it")
    back()
    back()
    assert.equal(marked(), "Keep it")
  }
})

test("Esc leaves a confirmation without an answer, Ctrl-C is left to cancel, and a click on a button chooses it", () => {
  const { app, results, click, screen, sheet } = confirmation()
  app.press("right")
  app.press("escape")
  assert.deepEqual(results, [undefined])
  for (const text of ["choose", "Clear it", "Keep it"]) click(text)
  assert.deepEqual(results, [undefined, "clear", "keep"])
  let left: boolean | undefined
  createTestApp({ view: screen.view, keys: (key) => (left = !screen.keys(key)) }).press("ctrl+c")
  assert.equal(left, true, sheet().join("\n"))
})

test("a long question scrolls by keys that don't move between the buttons, and fits in a small pane", () => {
  const { app, sheet, marked } = confirmation([Array.from({ length: 30 }, (_, n) => `line ${n}.`).join("\n"), "The end."])
  assert.ok(sheet().some((line) => /^↓ \d+ more \| ⇧ ↑ ↓$/.test(line)), sheet().join("\n"))
  app.press("shift+down")
  assert.ok(sheet().some((line) => line.startsWith("↑ 1 ")))
  for (let presses = 0; presses < 10; presses++) app.press("pagedown")
  assert.ok(sheet().includes("The end."), sheet().join("\n"))
  assert.equal(marked(), "Keep it")
  const small = confirmation("Clear it, all of it?", { columns: 20, rows: 10 })
  assert.match(small.sheet().join(" "), /Clear it, all of it\?.*↵ Keep it.*Clear it/)
})

test("text from a tool loses its escape sequences and controls, not its lines", () => {
  assert.equal(plainText("\x1b[1;31mError:\x1b[0m bad\x07\r\n\tnext\x9b2J\x7f"), "Error: bad\n\tnext2J")
  assert.deepEqual(messageText(["one\n\ntwo\n", undefined, "", " \n", "three"]), ["one", "", "two", "three"])
})

test("the hint appears after its delay, and at once for slow work", (t) => {
  mock.timers.enable({ apis: ["setTimeout"] })
  t.after(() => mock.timers.reset())
  let hints = 0
  const wait = createWait({ hint: "Waiting for focus.", delayMs: 500, unwinds: false, onHint: () => hints++ })
  wait.open(() => {})
  mock.timers.tick(499)
  assert.equal(wait.hinted(), false)
  mock.timers.tick(1)
  assert.equal(wait.hinted(), true)
  assert.equal(hints, 1)
  const said = sheetOf(createTestApp({ view: wait.view })).filter(Boolean)
  assert.match(said.join("\n"), /^\S {2}Waiting for focus\.\nesc dismiss$/)
  assert.equal(createWait({ hint: "Cloning", delayMs: 0, unwinds: true, onHint: () => {} }).hinted(), true)

  const closed = createWait({ hint: "x", delayMs: 500, unwinds: false, onHint: () => hints++ })
  closed.open(() => {})
  closed.close!()
  mock.timers.tick(1000)
  assert.equal(hints, 1, "a wait that ended shows no hint")
})

test("a spinner turns while the hint shows, and nothing is drawn for anything else, or once the wait has ended", (t) => {
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] })
  t.after(() => mock.timers.reset())
  const wait = createWait({ hint: ["Cloning it", "/a/path"], delayMs: 500, unwinds: true, onHint: () => {} })
  wait.open(() => {})
  const frames: string[] = []
  const app = createTestApp({ view: (frame) => (frames.push(""), wait.view(frame)) })
  const pass = (ms: number) => {
    const before = frames.length
    for (let at = 0; at < ms; at += 10) {
      mock.timers.tick(10)
      app.settle()
      frames[frames.length - 1] = app.screen().join("\n")
    }
    return frames.slice(before)
  }
  app.settle()
  assert.deepEqual(pass(490), [], "it turns while nobody sees it")
  const second = pass(1010)
  assert.ok(second.length >= 5 && second.length <= 12, `${second.length} frames in a second`)
  assert.equal(new Set(second).size, Math.min(second.length, 10), "a frame that changes nothing")
  const words = (screen: string) => screen.replace(/[^\w\s/[\]+-]/g, "")
  assert.equal(new Set(second.map(words)).size, 1, "more than the spinner changes")
  wait.close!()
  assert.deepEqual(pass(1000), [], "it turns once the wait has ended")
})

test("the spinner stays in view when a long hint is scrolled", () => {
  const wait = createWait({ hint: ["Asking for it.", "/a/b".repeat(70)], delayMs: 0, unwinds: false, onHint: () => {} })
  const app = createTestApp({ view: wait.view, keys: wait.keys, columns: 20, rows: 10 })
  const spinners = () => sheetOf(app).filter((line) => /[⠀-⣿]/.test(line)).length
  assert.equal(spinners(), 1)
  for (let presses = 0; presses < 4; presses++) app.press("down")
  assert.doesNotMatch(sheetOf(app).join("\n"), /Asking/)
  assert.equal(spinners(), 1, sheetOf(app).join("\n"))
})

test("a click on its button ends a wait, as its key does", () => {
  for (const [unwinds, label] of [[false, "esc dismiss"], [true, "⌃ C cancel"]] as const) {
    let ended = 0
    const wait = createWait({ hint: "x", delayMs: 0, unwinds, onHint: () => {} })
    wait.open(() => ended++)
    const app = createTestApp({ view: wait.view, keys: wait.keys, mouse: true })
    clicker(app)(label)
    assert.equal(ended, 1)
  }
})

test("only a lone Esc or Ctrl-C ends a wait: arrows and Alt keys start with the same byte", () => {
  const ends = (input: string[], unwinds = false) => {
    let ended = 0
    const wait = createWait({ hint: "x", delayMs: 0, unwinds, onHint: () => {} })
    wait.open(() => ended++)
    const app = createTestApp({ view: wait.view, keys: wait.keys, keyDelays: { escapeDelay: 50 } })
    for (const bytes of input) app.input(bytes)
    app.advance(49)
    const early = ended
    app.advance(1)
    return { early, ended }
  }
  assert.deepEqual(ends(["\x1b"]), { early: 0, ended: 1 })
  assert.deepEqual(ends(["\x03"]), { early: 1, ended: 1 })
  // Split between two reads, too.
  for (const keys of [["\x1b[A"], ["\x1b", "[B"], ["\x1bm"], ["\x1b", "z"], ["\x1b\x1b"], ["q", "\r"]]) {
    assert.equal(ends(keys).ended, 0, JSON.stringify(keys))
  }
  assert.equal(ends(["\x1b"], true).ended, 0, "work that unwinds is stopped with Ctrl-C only")
  assert.equal(ends(["\x03"], true).ended, 1)
})

test("the end of input is a repeated Ctrl-C, but not at once: a closing pane's SIGHUP comes first", (t) => {
  mock.timers.enable({ apis: ["setInterval"] })
  t.after(() => mock.timers.reset())
  for (const event of ["end", "error"]) {
    const input = new EventEmitter()
    let presses = 0
    const stop = cancelAtInputEnd(input, (key) => {
      assert.ok(matchesShortcut(key, "ctrl+c"))
      presses++
      return true
    })
    mock.timers.tick(1000)
    assert.equal(presses, 0, "input hasn't ended")
    input.emit(event, new Error("EIO"))
    assert.equal(presses, 0)
    mock.timers.tick(50)
    assert.equal(presses, 1)
    mock.timers.tick(100)
    assert.equal(presses, 3, "later screens are cancelled too")
    stop()
    mock.timers.tick(1000)
    assert.equal(presses, 3)
  }
})

test("work that unwinds is cancelled by the end of input", (t) => {
  mock.timers.enable({ apis: ["setInterval"] })
  t.after(() => mock.timers.reset())
  let ended = 0
  const wait = createWait({ hint: "Cloning", delayMs: 0, unwinds: true, onHint: () => {} })
  wait.open(() => ended++)
  const input = new EventEmitter()
  t.after(cancelAtInputEnd(input, wait.keys))
  input.emit("end")
  mock.timers.tick(50)
  assert.equal(ended, 1)
})

// The launcher, from source, in a real terminal that goes away. Only the session's leader gets the SIGHUP for that. If
// it's a shell that ignores it, all the launcher gets is the end of its input.
const MAIN = new URL("../../src/main.ts", import.meta.url).pathname
const LEADER = 'trap "" HUP; echo $PPID >bridge; "$@"; echo $? >status'
const PANE = 'echo $PPID >bridge; echo $$ >pid; exec "$@"' // as in Rex, the launcher leads

function hangingUp(t: Parameters<typeof createFixture>[0], script = LEADER) {
  const fx = createFixture(t)
  const state = fx.path("state/rex/sesessionist/mru.json")
  const origin = { kind: "project", project_id: "atlas" }
  mkdirSync(dirname(state), { recursive: true })
  writeFileSync(state, JSON.stringify({ version: 1, entries: [], sessions: { "session:0000dddd": { root: "/src", preset_id: "dev", origin } } }))
  const app = fx.spawnApp({
    command: ["/bin/sh", "-c", script, "sh", process.execPath, MAIN, "--client", CLIENT, "--host-session", HOST_SESSION,
      "--return-block", RETURN_BLOCK, "--definitions", '{"version":1,"presets":{},"projects":{}}'],
  })
  const read = (name: string) => {
    try {
      return readFileSync(fx.path("home", name), "utf8").trim()
    } catch {
      return ""
    }
  }
  /** The terminal goes away with the process that holds its other end. */
  const close = () => {
    const bridge = Number(read("bridge"))
    assert.ok(bridge > 1) // 0 would be this test's own process group
    process.kill(bridge, "SIGKILL")
  }
  return {
    fx, app, read, close,
    async choose() {
      await app.waitFor("running  session:")
      app.write("beta")
      await app.waitFor("running  session:0000dddd")
      app.press("enter")
    },
    /** End the launcher's input, and return its exit status. */
    async hangUp() {
      close()
      return until(() => read("status"), "the launcher's exit")
    },
    entries: () => JSON.parse(readFileSync(state, "utf8")).entries as unknown[],
    requests: () => fx.calls().map(({ args }) => args.join(" ")).filter((args) => args !== "api call session.list"),
    origin,
  }
}
const FOCUS = `focus -s ${HOST_SESSION} ${RETURN_BLOCK}`

test("the end of input dismisses home and a pending check: nothing more is sent, and focus returns", async (t) => {
  const home = hangingUp(t)
  await home.app.waitFor("running  session:")
  assert.equal(await home.hangUp(), "0")
  assert.deepEqual(home.requests(), [FOCUS])

  const { fx, app, choose, hangUp, requests } = hangingUp(t)
  await app.waitFor("running  session:")
  const lookup = fx.hold("list")
  await choose()
  await app.waitFor("Checking running session session:0000dddd.")
  await lookup.reached()
  assert.equal(await hangUp(), "0")
  assert.deepEqual(requests(), [FOCUS])
})

test("the end of input doesn't cancel a switch that was sent: it's recorded once accepted, and focus isn't taken back", async (t) => {
  const { fx, app, choose, hangUp, requests, entries, origin } = hangingUp(t)
  const reply = fx.hold("switch")
  await choose()
  await app.waitFor("Waiting for app switch to session:0000dddd.")
  await reply.reached()
  assert.equal(await hangUp(), "0")
  assert.deepEqual(entries(), [])
  await reply.release()
  await until(() => entries().length > 0, "the switch to be recorded")
  assert.deepEqual(entries(), [origin])
  assert.deepEqual(requests(), ["do session.select session_id=session:0000dddd"])
})

test("the end of input dismisses an error on display", async (t) => {
  const { fx, app, choose, hangUp } = hangingUp(t)
  await app.waitFor("running  session:")
  fx.setFlag("list-error")
  await choose()
  await app.waitFor("Couldn't check session")
  assert.equal(await hangUp(), "1")
})

test("a closed pane's hangup and end of input together ask nothing of Rex", async (t) => {
  const { app, read, close, requests } = hangingUp(t, PANE)
  await app.waitFor("running  session:")
  const pid = Number(read("pid"))
  close()
  await until(() => {
    try {
      return !process.kill(pid, 0)
    } catch {
      return true
    }
  }, "the launcher's exit")
  assert.deepEqual(requests(), [])
})
