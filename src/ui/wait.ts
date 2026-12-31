// The screen shown while a request is pending (A63). The controller's wait() owns the request.
import type { EventEmitter } from "node:events"
import type { Key } from "tui"
import { messageText } from "./message.ts"
import { createSheet } from "./sheet.ts"
import type { Sheet } from "./sheet.ts"

const SPINNER = [..."⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏"]
const TURN_MS = 100

export interface WaitScreen extends Sheet<void> {
  /** Whether the hint shows yet. Until then, keep the previous screen on display. */
  readonly hinted: boolean
}

/**
 * Its result is that the user stopped waiting: with a lone Esc or Ctrl-C, or only with Ctrl-C if `unwinds`.
 * An arrow or Alt key isn't a lone Esc, even though it starts with the same byte: tui's key reader tells them apart.
 */
export function createWait(opts: { hint: string | readonly string[]; delayMs: number; unwinds: boolean; onHint: () => void }): WaitScreen {
  let turn = 0
  const sheet = createSheet<void>({
    lines: messageText(typeof opts.hint === "string" ? [opts.hint] : opts.hint),
    mark: () => ({ text: SPINNER[turn % SPINNER.length]!, tone: "hot" }),
    markStays: true,
    buttons: [opts.unwinds ? { label: "cancel", keys: ["ctrl+c"], result: undefined }
      : { label: "dismiss", keys: ["escape", "ctrl+c"], shown: ["escape"], result: undefined }],
  })
  let hinted = opts.delayMs === 0
  let timer: NodeJS.Timeout | undefined
  /** Each turn draws the screen once. */
  const spin = () => {
    timer = setInterval(() => {
      turn++
      sheet.redraw()
    }, TURN_MS).unref()
  }
  return {
    ...sheet,
    get hinted() { return hinted },
    open(resolve) {
      sheet.open(resolve)
      if (hinted) return spin()
      timer = setTimeout(() => {
        hinted = true
        opts.onHint()
        spin()
      }, opts.delayMs)
    },
    close() { clearTimeout(timer) }, // an interval's, too
  }
}

const CTRL_C: Key = { name: "char", text: "c", base: "c", event: "press", ctrl: true, alt: false, shift: false, alone: true }
const END_INTERVAL_MS = 50

/**
 * Once the terminal has no more input, press Ctrl-C (A63): nobody can answer a screen any more, and tui doesn't tell.
 * As with the key, a request that was sent isn't cancelled, and work that unwinds is undone first.
 *
 * It's pressed again and again, for the screens that may follow, until the returned function is called. The first time
 * isn't at once: a closing pane ends the input too, and its SIGHUP, which asks nothing of Rex, must win (A13).
 */
export function cancelAtInputEnd(input: Pick<EventEmitter, "on" | "off">, keys: (key: Key) => boolean): () => void {
  let timer: NodeJS.Timeout | undefined
  const ended = () => { timer ??= setInterval(() => keys(CTRL_C), END_INTERVAL_MS) }
  const events = ["end", "error"] // a terminal that was hung up may fail to read instead
  for (const event of events) input.on(event, ended)
  return () => {
    for (const event of events) input.off(event, ended)
    clearInterval(timer)
  }
}
