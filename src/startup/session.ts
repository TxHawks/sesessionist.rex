// Offer the launcher from a quiet terminal that Rex has just started, and close
// that terminal's session once the launcher has switched to another one
// (B45-B50). The app's half of the handoff is receipt.ts.
import { parseSessionList } from "../rex/client.ts"
import type { RexResult } from "../rex/client.ts"
import type { TerminalSize } from "./input.ts"
import type { ReceiptListener } from "./receipt.ts"

export const ACTION = "sesessionist"
export const HOST_KEPT = "Startup host kept; its work or session state changed."

/** The starter pane's surroundings, replaceable in tests. */
export interface StartupIo {
  /** One rex request to the pane's server, without a client. */
  rex(args: string[]): Promise<RexResult>
  /** The pane's size now, or undefined when unknown. */
  size(): TerminalSize | undefined
  /** See input.ts. */
  starterIsIdle(foreground: number): boolean
  listen(): Promise<ReceiptListener>
  warn(message: string): void
}

/**
 * Returns when the starter pane should become the user's shell: at once if this
 * is no place for a launcher, else when the launcher has closed. If this session
 * is the one to close, Rex ends the pane, and this process with it. Throws when
 * a check or the launcher failed and the user should know.
 */
export async function offerLauncher(starter: string, io: StartupIo): Promise<void> {
  const text = async (...args: string[]) => {
    const result = await io.rex(args)
    if (result.code !== 0) throw new Error(`Rex request failed (exit ${result.code}).`)
    if (result.undecodable) throw new Error(`Rex sent invalid text for ${args.slice(0, 3).join(" ")}.`)
    return result.stdout
  }
  const json = async (...args: string[]): Promise<unknown> => {
    const reply = await text(...args)
    try {
      return JSON.parse(reply)
    } catch {
      throw new Error(`Rex sent invalid JSON for ${args.slice(0, 3).join(" ")}.`)
    }
  }
  const apiArgs = (method: string, args: object = {}) => ["api", "call", method, JSON.stringify(args)]
  const api = (method: string, args?: object) => json(...apiArgs(method, args))
  const sessions = async () => parseSessionList(await text(...apiArgs("session.list"))).map((s) => s.session_id)
  const instance = async () => field(await api("server.status"), "instance_id")

  // A full block ID names the session that holds it now, even if its window has
  // moved since the terminal started. REX_SESSION can be out of date.
  const session = field(await json("session", "inspect", starter, "--json"), "session_id")
  if (!isId(session, "session:")) throw new Error("Rex did not identify the session containing the starter pane.")
  const askStarter = (...args: string[]) => json("block", "call", "-s", session, "-b", starter, ...args)

  /** The session's only window, if it holds nothing but the idle starter pane (and `launcher`). */
  const quietWindow = async (launcher?: string): Promise<string | undefined> => {
    const view = await api("session.view", { session_id: session })
    const windows = list(view, "windows")
    if (field(view, "session_id") !== session || windows.length !== 1) return undefined
    const window = field(windows[0], "window_id")
    if (typeof window !== "string" || window === "") return undefined

    const blocks = list(await api("session.list_blocks", { session_id: session }), "blocks")
    const ids = blocks.map((block) => field(block, "block_id"))
    if (!ids.includes(starter) || ids.some((id) => id !== starter && id !== launcher)) return undefined
    // Detached blocks are listed too: they are work.
    if (!blocks.every((block) => field(block, "placement") === "placed" && field(block, "window_id") === window)) return undefined

    if (list(await askStarter("program_status"), "records").length !== 0) return undefined
    const foreground = field(await askStarter("process"), "foreground")
    if (!foreground) return undefined
    const pid = field(foreground, "pid")
    // Last, so that it's the freshest: what the user has typed.
    return typeof pid === "number" && io.starterIsIdle(pid) ? window : undefined
  }

  /**
   * Whether nothing has scrolled off the starter's screen. Plain text would drop
   * trailing empty rows. Untrimmed VT separates physical rows, blank ones too,
   * by CRLF, so without history it has exactly one screenful of them. A resize
   * meanwhile, even of the width alone, can move rows into or out of history.
   */
  const noScrollback = async (): Promise<boolean> => {
    try {
      if (field(await askStarter("modes"), "screen") !== "primary") return false
      const before = io.size()
      const format = { format: "vt", trim: false, unwrap: false, max_bytes: 65536 }
      const capture = await askStarter("format", JSON.stringify(format))
      const { id, content } = capture as Record<string, unknown> // an ID stands for a capture over max_bytes
      if (id || typeof content !== "string" || before === undefined || before.rows <= 1) return false
      const breaks = before.rows - 1
      if (count(content, "\n") !== breaks || count(content, "\r\n") !== breaks) return false
      const after = io.size()
      return after?.rows === before.rows && after.columns === before.columns
    } catch {
      return false // unknown history: don't close the host, but do offer the launcher
    }
  }

  /** Open the launcher and return its pane. */
  const offer = async (socket?: string): Promise<string> => {
    const args = ["startup=true", ...(socket ? [`startup_notify_socket=${socket}`] : [])]
    const pane = field(await json("do", "-s", session, "-b", starter, ACTION, ...args, "--json"), "block_id")
    if (!isId(pane, "block:") || pane === starter) throw new Error("Rex did not identify the startup launcher pane.")
    return pane
  }
  /** Wait for the launcher to end; its exit status. */
  const wait = async (pane: string) => (await io.rex(["wait", "-s", session, pane])).code

  const only = await sessions()
  if (only.length !== 1 || only[0] !== session) return
  const window = await quietWindow()
  if (window === undefined) return
  if (!(await noScrollback())) {
    await wait(await offer()) // still useful, but this host is never closed
    return
  }
  const server = await instance()
  if (typeof server !== "string" || server === "") throw new Error("Cannot identify the local Rex server instance.")

  // The receipt's private socket ties it to this launcher, unlike a session
  // name, an exit status, or a file that a restart could replay.
  const listener = await io.listen()
  let pane, receipt
  try {
    pane = await offer(listener.path)
    if ((await wait(pane)) !== 0) return
    receipt = await listener.next()
  } finally {
    listener.close()
  }
  if (!receipt) return // Esc, the action's toggle, or a switch that wasn't confirmed

  // Separate requests, not a transaction: Rex has no conditional destroy. So
  // work that starts between the last check and the destroy is lost, and text
  // that only changed the screen, without scrolling it, doesn't keep the host.
  const { source, sender, target } = receipt
  const handedOff = source === session && sender === pane && isId(target, "session:") && target !== source
  const remain = async () => {
    const now = new Set(await sessions())
    return now.size === 2 && now.has(source) && now.has(target)
  }
  if (handedOff && (await remain()) && (await instance()) === server && (await noScrollback()) && (await quietWindow(pane)) === window) {
    await api("session.destroy", { session_id: session })
  } else {
    io.warn(HOST_KEPT)
  }
}

function isId(value: unknown, prefix: string): value is string {
  return typeof value === "string" && value.startsWith(prefix) && value !== prefix
}

function field(value: unknown, name: string): unknown {
  if (typeof value !== "object" || value === null || !Object.hasOwn(value, name)) {
    throw new Error(`Rex's reply has no ${name}.`)
  }
  return (value as Record<string, unknown>)[name]
}

function list(value: unknown, name: string): unknown[] {
  const items = field(value, name)
  if (!Array.isArray(items)) throw new Error(`Rex's reply has no list of ${name}.`)
  return items
}

const count = (text: string, part: string) => text.split(part).length - 1
