// Run the launcher in a real pseudo-terminal and read its screen.
//
// ptyrun.py provides the PTY and @xterm/headless the screen, so tests assert on
// what is displayed now, not on bytes written at some point. Fixture evidence:
// this is not Rex's terminal.
//
// Waits only detect hangs (HANG_TIMEOUT_MS); a timeout is never a speed check.
// Prove order with a held reply, a logged call or a changed screen. In
// particular, wait for the first screen before typing, for the effect of Esc
// before the next key (Esc then "m" within 25 ms reads as Alt-M), and for a
// redraw after resize().
import { spawn } from "node:child_process"
import type { Socket } from "node:net"
import { constants } from "node:os"
import { fileURLToPath } from "node:url"
import xterm from "@xterm/headless"
import { SURFACE as SURFACE_HEX, sheetLines } from "./sheet.ts"

export const HANG_TIMEOUT_MS = 20_000

const SURFACE = Number.parseInt(SURFACE_HEX.slice(1), 16)
const PTYRUN = fileURLToPath(new URL("ptyrun.py", import.meta.url))
const PICKER = fileURLToPath(new URL("../../bin/sesessionist", import.meta.url))

export interface AppOptions {
  /** Arguments after the command. */
  args?: string[]
  /** The complete environment; nothing is inherited from the test runner. */
  env: Record<string, string>
  cols?: number
  rows?: number
  /** Default: env.HOME. */
  cwd?: string
  /** Default: the picker, started the way the Rex action starts it. */
  command?: string[]
}

export interface App {
  /** Type raw bytes. */
  write(bytes: string | Uint8Array): void
  /** Press one key: "a", "enter", "esc", "up", "ctrl+r", "alt+m", "shift+tab"… (legacy encoding). */
  press(name: string): void
  /**
   * The last complete frame: one string per terminal row, without trailing blanks. If there's a sheet over it (sheet.ts),
   * only that one's lines: they're what the user is to act on.
   */
  screen(): string[]
  /** Wait until the screen shows text, matches a pattern (rows joined by "\n") or satisfies a check. */
  waitFor(what: string | RegExp | ((lines: string[]) => boolean), opts?: { timeoutMs?: number }): Promise<string[]>
  /** The exit status (128+N for signal N), once everything the app wrote is on the screen. */
  waitExit(opts?: { timeoutMs?: number }): Promise<number>
  resize(cols: number, rows: number): void
  /** Signal the app's process group, as closing its pane would with SIGHUP, and wait for its exit. */
  kill(signal?: NodeJS.Signals): Promise<number>
  /** The emulator, for cursor, colour and mode checks. */
  readonly terminal: InstanceType<typeof xterm.Terminal>
}

export function spawnApp(options: AppOptions): App {
  const { env, args = [], cols = 120, rows = 40, command = ["/bin/sh", PICKER] } = options
  const argv = [...command, ...args]
  const cwd = options.cwd ?? env.HOME
  if (cwd === undefined) throw new Error("spawnApp needs cwd or env.HOME")

  const terminal = new xterm.Terminal({ cols, rows, allowProposedApi: true })
  // python3 comes from the test runner's PATH; the app sees only options.env.
  const bridge = spawn("python3", ["-I", PTYRUN, JSON.stringify({ argv, env, cwd, cols, rows })], {
    stdio: ["pipe", "pipe", "inherit", "pipe"],
  })
  const [keyboard, output, , control] = bridge.stdio as unknown as [Socket, Socket, null, Socket]
  // Only a wait keeps the test process alive. If a failed test forgets the app,
  // the process ends, and the bridge kills the app when `control` closes.
  bridge.unref()
  for (const stream of [keyboard, output, control]) stream.unref()
  for (const stream of [keyboard, control]) stream.on("error", () => {}) // the app is gone; "close" reports it

  let frame = readScreen(terminal)
  let exit: number | undefined
  let broken: Error | undefined
  const watchers = new Set<() => void>()
  const notify = () => {
    for (const watcher of [...watchers]) watcher()
  }

  output.on("data", (chunk: Buffer) => {
    terminal.write(chunk, () => {
      // Between ESC[?2026h and ESC[?2026l the app is still drawing.
      if (terminal.modes.synchronizedOutputMode) return
      frame = readScreen(terminal)
      notify()
    })
  })
  terminal.onData((reply) => void keyboard.write(reply)) // answers to queries such as ESC[6n
  bridge.on("error", (error) => {
    broken = error
    notify()
  })
  bridge.on("close", (code, signal) => {
    terminal.write("", () => {
      frame = readScreen(terminal)
      exit = code ?? 128 + constants.signals[signal!]
      notify()
    })
  })

  /** Resolve once poll returns a value; fail when it can't any more, or after a hang. */
  function wait<T>(what: string, poll: () => T | undefined, timeoutMs = HANG_TIMEOUT_MS): Promise<T> {
    const caller = new Error()
    return new Promise((resolve, reject) => {
      const stop = () => {
        clearTimeout(timer)
        watchers.delete(check)
      }
      const fail = (why: string) => {
        stop()
        const message = `${why} ${what}; screen:\n${frame.join("\n").trimEnd()}`
        const error = new Error(message, broken && { cause: broken })
        // Point at the test's line, not at this timer or event.
        error.stack = `Error: ${message}\n${caller.stack?.split("\n").slice(2).join("\n")}`
        reject(error)
      }
      const check = () => {
        let value: T | undefined
        try {
          value = poll()
        } catch (error) {
          stop()
          return reject(error) // the test's own check threw
        }
        if (value !== undefined) {
          stop()
          resolve(value)
        } else if (broken) fail("the PTY bridge failed before")
        else if (exit !== undefined) fail(`the app exited with ${exit} before`)
      }
      const timer = setTimeout(() => fail(`${timeoutMs} ms passed without`), timeoutMs)
      watchers.add(check)
      check()
    })
  }

  const waitExit: App["waitExit"] = (opts) => wait("its exit", () => exit, opts?.timeoutMs)
  const request = (value: object) => void control.write(JSON.stringify(value) + "\n")
  const write: App["write"] = (bytes) => {
    if (exit !== undefined) throw new Error(`can't type: the app exited with ${exit}`)
    keyboard.write(bytes)
  }

  return {
    terminal,
    write,
    press: (name) => write(keyBytes(name)),
    screen: () => [...frame],
    waitFor(what, opts) {
      const shown = (lines: string[]) => {
        if (typeof what === "function") return what(lines)
        const text = lines.join("\n")
        return typeof what === "string" ? text.includes(what) : text.search(what) >= 0
      }
      const goal = typeof what === "function" ? `satisfying ${what}` : `showing ${typeof what === "string" ? JSON.stringify(what) : what}`
      return wait(goal, () => (shown(frame) ? [...frame] : undefined), opts?.timeoutMs)
    },
    waitExit,
    resize(cols, rows) {
      terminal.resize(cols, rows)
      request({ resize: [cols, rows] })
    },
    async kill(signal = "SIGKILL") {
      if (exit === undefined) request({ signal: constants.signals[signal] })
      try {
        return await waitExit()
      } catch (error) {
        bridge.kill("SIGKILL") // the kernel then hangs up the terminal
        throw error
      }
    },
  }
}

function readScreen(terminal: App["terminal"]): string[] {
  const buffer = terminal.buffer.active
  const sheet = sheetLines(terminal.cols, terminal.rows, (x, y) => {
    const cell = buffer.getLine(buffer.baseY + y)?.getCell(x)
    const text = cell?.getWidth() === 0 ? "" : cell?.getChars() || " "
    return { text, surface: cell?.isBgRGB() === true && cell.getBgColor() === SURFACE }
  })
  if (sheet.length > 0) return sheet
  return Array.from({ length: terminal.rows }, (_, y) => buffer.getLine(buffer.baseY + y)?.translateToString(true) ?? "")
}

const KEYS: Record<string, string> = {
  enter: "\r",
  esc: "\x1b",
  escape: "\x1b",
  tab: "\t",
  "shift+tab": "\x1b[Z",
  space: " ",
  backspace: "\x7f",
  delete: "\x1b[3~",
  up: "\x1b[A",
  down: "\x1b[B",
  right: "\x1b[C",
  left: "\x1b[D",
  home: "\x1b[H",
  end: "\x1b[F",
  pageup: "\x1b[5~",
  pagedown: "\x1b[6~",
}

/** What a terminal without the kitty keyboard protocol sends for a key. */
function keyBytes(name: string): string {
  if (Object.hasOwn(KEYS, name)) return KEYS[name]!
  if ([...name].length === 1) return name
  if (/^ctrl\+[a-z]$/.test(name)) return String.fromCharCode(name.charCodeAt(5) & 0x1f)
  if (/^alt\+./u.test(name)) return "\x1b" + keyBytes(name.slice(4))
  throw new Error(`unknown key ${JSON.stringify(name)}`)
}
