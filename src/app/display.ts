// What's on display: the screen that takes the keys, the sheets over it, the waits, and what's typed meanwhile.
//
// Display and AppApi (api.ts) are classes for the sake of the native build (AGENTS.md, "The native build"). There, a
// generic function that's called through an interface, or made inside another one, hands over a copy of its result, and a
// copied row isn't the one in its list any more. For the same reason a screen is told apart by its `#turn`, not by `===`.
import { setImmediate as nextTurn } from "node:timers/promises"
import { createTextEditing, matchesShortcut } from "tui"
import type { Frame, Key } from "tui"
import { isSheet } from "../ui/sheet.ts"
import { createWait } from "../ui/wait.ts"
import type { Screen, ShownScreen, Waited, WaitOptions } from "./api.ts"

const HINT_DELAY_MS = 500

export class Display {
  /** What Ctrl-C does if the screen doesn't use it. */
  readonly #cancel: () => void

  #screen: ShownScreen | undefined
  #turn = 0 // which screen that is
  #live = false // whether it takes keys: from show() until it has a result
  #drawn: ShownScreen | undefined // it, or the one before it while a wait's hint isn't due
  #under: ShownScreen | undefined // the last one drawn that isn't a sheet: sheets are drawn over it
  #ending = false
  #typed: Key[] = [] // while no screen took keys, since the last wait
  #waited: Key[] | undefined // up to the end of the last wait; undefined if there was none since the last screen
  #pending: { abort: AbortController; settled: Promise<void>; unwinds: boolean } | undefined
  #frame: Frame | undefined

  constructor(cancel: () => void) {
    this.#cancel = cancel
  }

  view(at: Frame): void {
    this.#frame = at
    if (this.#drawn?.drawOver) this.#drawn.drawOver(at, this.#under)
    else this.#drawn?.view(at)
  }

  redraw(): void {
    this.#frame?.redraw()
  }

  show<T>(next: Screen<T>): Promise<T> {
    // After the end, nothing more is shown, and whoever asked never continues.
    if (this.#ending) return new Promise(() => {})
    this.#draw(next)
    const result = this.#open(next)
    this.#replay(next)
    return result
  }

  #draw(next: ShownScreen): void {
    this.#drawn = next
    if (!isSheet(next)) this.#under = next
    this.redraw()
  }

  /** Give it the keys, until it has a result. */
  #open<T>(next: Screen<T>): Promise<T> {
    this.#closeScreen()
    this.#screen = next
    this.#live = true
    const turn = ++this.#turn
    return new Promise((resolve) => {
      next.open((result) => {
        if (!this.#live || this.#turn !== turn) return
        this.#closeScreen()
        resolve(result)
      })
    })
  }

  /**
   * Give the screen the keys typed before it was there. After a wait, only those that type in its field or move its
   * highlight, up to the first one that could do more. A review has no use for them, but a confirmation would.
   */
  #replay(next: ShownScreen): void {
    const ahead = [...this.#waited ?? [], ...this.#typed]
    const afterWait = this.#waited !== undefined
    this.#typed = []
    this.#waited = undefined
    if (next.ignoresTypeAhead || (afterWait && isSheet(next))) return
    for (const key of ahead) {
      if (afterWait && (isCommand(key) || next.decides?.(key))) return
      if (!afterWait || isTyping(key)) this.keys(key)
    }
  }

  /** The screen stays drawn until the next one, but takes no keys. */
  #closeScreen(): void {
    if (this.#live) this.#screen?.close?.()
    this.#live = false
  }

  keys(key: Key): boolean {
    // Suspending would stop a pane that no shell can continue.
    if (this.#ending || matchesShortcut(key, "ctrl+z")) return true
    const ahead = this.#live ? this.#waited : this.#typed // a live screen is either a wait, or there's no `#waited`
    const taken = this.#live && this.#screen!.keys(key)
    if (!taken && matchesShortcut(key, "ctrl+c")) this.#cancel()
    else if (!key.mouse) ahead?.push(key)
    return true
  }

  // ---- Waiting ----

  async wait<T>({ hint, task, delayMs = HINT_DELAY_MS, unwinds = false }: WaitOptions<T>): Promise<Waited<T>> {
    if (this.#ending) return new Promise(() => {})
    // Esc before the request was sent: don't send it.
    const escaped = !unwinds && this.#typed.some((key) => matchesShortcut(key, "escape"))
    this.#waited = escaped ? [] : [...this.#waited ?? [], ...this.#typed]
    this.#typed = []
    if (escaped) return { dismissed: true }

    const waiting = createWait({ hint, delayMs, unwinds, onHint: () => this.#draw(waiting) })
    if (waiting.hinted()) this.#draw(waiting) // else the screen before stays on display until then
    const stopped = this.#open(waiting)
    const abort = new AbortController()
    const work = task(abort.signal)
    const settled = work.then(() => {}, () => {})
    this.#pending = { abort, settled, unwinds }
    try {
      const answer = await Promise.race([
        work.then((value): Waited<T> => ({ dismissed: false, value })),
        stopped.then((): Waited<T> => ({ dismissed: true })),
      ])
      if (answer.dismissed) {
        this.#waited = []
        abort.abort()
        // An abandoned job is marked as such in the same turn; only a task that unwinds is worth waiting for.
        await (unwinds ? settled : Promise.race([settled, nextTurn()]))
      }
      return answer
    } finally {
      this.#pending = undefined
      this.#closeScreen()
    }
  }

  // ---- Ending ----

  /** Nothing more is shown from now on. False if that was already so. */
  end(): boolean {
    if (this.#ending) return false
    this.#ending = true
    this.#closeScreen()
    return true
  }

  /** Resolves once cancelled work has undone what it did. */
  async unwound(): Promise<void> {
    if (this.#pending?.unwinds) await this.#pending.settled
  }

  /** The pane is closing: end, and let work that must undo itself do so. */
  async hangUp(): Promise<void> {
    this.#ending = true
    this.#pending?.abort.abort()
    await this.#pending?.settled
  }
}

const MOVES = ["up", "down", "pageup", "pagedown", "ctrl+p", "ctrl+n"]
const editing = createTextEditing()

/** Whether a key only edits the text or moves the highlight, unless the screen `decides` otherwise. */
const isTyping = (key: Key): boolean => MOVES.some((name) => matchesShortcut(key, name)) ||
  editing.edit({ value: "a b", cursor: 1 }, key) !== null // in the middle, where every key that edits has something to do

/**
 * Whether a key may choose, end or change something on some screen, or lead to another. F1 and ⇧ ↓ don't, nor does what
 * the terminal itself reports.
 */
const isCommand = (key: Key): boolean =>
  !isTyping(key) && (key.ctrl || key.alt || ["enter", "newline", "escape", "tab"].includes(key.name))
