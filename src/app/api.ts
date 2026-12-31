// What the controller offers to features (src/app/hooks/*).
//
// A feature is an async function that shows screens and waits for requests:
//
//   export async function chooseThing(app: AppApi, request: Request): Promise<Thing | "back"> {
//     const list = createList({ … })                       // src/ui/list.ts
//     for (;;) {
//       const { key, row } = await app.show(list)          // the list keeps its text and highlight
//       if (key === "escape") return "back"                // the caller shows its own screen again
//       const found = await app.wait({ hint: "Looking…", task: (signal) => look(row, signal) })
//       if (found.dismissed) return app.dismiss()
//       if (!found.value.ok) { await app.explain(found.value.reason); continue }
//       return found.value.thing
//     }
//   }
//
// There is no screen stack to manage: the functions' own calls are the stack, and returning is Back.
// Exactly one screen takes keys. Once it has a result it stays drawn, but takes no keys, until the
// next show(), wait() or message, so the time between two screens doesn't flash. Keys typed in
// between go to the next screen (messages ignore them, so that none is dismissed unread).
//
// If there was a wait in between, the next screen gets only what types in its text field, edits that or
// moves the highlight, whether it was typed before, during or after the wait. The first key that could do
// more, such as Enter, is dropped with all that follows: nobody had seen the screen yet. Sheets get
// nothing, and nothing is kept for the screen after the next one.
//
// Waits, messages and confirmations are sheets (src/ui/sheet.ts): the last screen that wasn't one
// stays drawn under them, dimmed. If something that it asked for arrives late, it may redraw().
//
// Ctrl-C cancels the launcher from every screen that doesn't take it itself, and between screens.
//
// `Promise<never>` functions end the launcher: write `return app.dismiss()` or `return app.fail(…)`,
// and nothing after it runs.
import type { Frame, Key } from "tui"
import type { Association, Definitions, RunningSession } from "../types.ts"
import type { RexEnv } from "../rex/client.ts"
import type { Display } from "./display.ts"
import type { Hooks } from "./hooks/index.ts"

/** Set up once, before the first screen. */
export interface AppContext {
  /** process.env, with the PATH the launcher searches for tools (A30). */
  env: NodeJS.ProcessEnv
  /** The user's home directory, for `~` and relative roots. */
  home: string
  /** For runRex, listSessions and startJob payloads. */
  rex: RexEnv
  /** The opening definitions. A refresh never reloads them. */
  definitions: Definitions
  /** The launch history's file, for readState and saveOp, in jobs too: `saveOp(state.path, op)`. */
  state: { path: string }
  /** For startJob: `startJob("switch", payload, app.context.jobs)`. */
  jobs: { dir: string; argv0: string[] }
  /** The session the launcher pane belongs to. It's never offered as a choice. */
  hostSession: string
  /** The block that opened the launcher, focused again on dismissal. */
  returnBlock?: string
  /** The launcher's own block, which a startup receipt names as its sender. */
  launcherBlock?: string
  /** Opened by the Startup command. With a socket, an accepted switch to another session sends a receipt (B49). */
  startup?: { notifySocket?: string }
}

/** The running sessions as home last listed them. The current session isn't in the first two (A35, A78). */
export interface Snapshot {
  running: RunningSession[]
  /** What this launcher recorded about them, by session ID. A session it didn't start has no entry; never guess one. */
  associations: Record<string, Association>
  /** The names of all running sessions, the current one's too: a new session can't have any of them. */
  labels: string[]
}

/** A screen for `show`. src/ui/list.ts makes most of them. */
export interface Screen<T> extends ShownScreen {
  /** It's on display from now on. Call `done` once, when it has a result. */
  open(done: (result: T) => void): void
}

/** A screen without its result. */
export interface ShownScreen {
  /** It has a result, or something else is shown. It may still be drawn, and may be opened again. */
  close?(): void
  /** Draw all of `frame.rect`. Call `app.redraw()` when something other than a key changes it. */
  view(frame: Frame): void
  /** Every key and mouse report. Return false for one it doesn't use: Ctrl-C then cancels the launcher. */
  keys(key: Key): boolean
  /** Drop keys typed before it opened. */
  ignoresTypeAhead?: boolean
  /**
   * Whether a key that elsewhere only edits the text or moves the highlight does more here, as the screen is now: it ends
   * it, removes something or goes somewhere. The controller then doesn't replay it after a wait.
   */
  decides?(key: Key): boolean
  /** Only sheets have this (src/ui/sheet.ts): draw it over `under`, dimmed, or over an empty frame, as `view` does. */
  drawOver?(frame: Frame, under?: ShownScreen): void
}

export interface WaitOptions<T> {
  /** What the launcher waits for: "Waiting for app switch to session:1." Lines, if several. */
  hint: string | readonly string[]
  /**
   * Starts the work. It isn't called if Esc was pressed since the last screen. `signal` aborts when
   * the user stops waiting: pass it to waitJob, or to Git.
   */
  task: (signal: AbortSignal) => Promise<T>
  /** How long to wait before showing the hint. Default 500 ms (A63); 0 for work known to be slow. */
  delayMs?: number
  /**
   * For work that must undo what it did, such as a clone. Only Ctrl-C stops it, its sheet says
   * `⌃ C cancel`, and wait() returns only once the aborted task has settled. A closed pane
   * aborts it too, but leaves it at most two seconds.
   */
  unwinds?: boolean
}

export type Waited<T> = { dismissed: false; value: T } | { dismissed: true }

/** Lines for a message. Each may have several; empty and undefined ones are left out. Controls are removed. */
export type MessageLines = readonly (string | undefined)[]

/** How the controller does what AppApi offers besides screens and waits. `end` focuses the opening block if `restoreFocus`. */
export interface AppParts {
  context: AppContext
  snapshot: Snapshot
  hooks: Hooks
  explain(lines: MessageLines): Promise<void>
  message(lines: MessageLines, actions: readonly ("back" | "retry")[]): Promise<"back" | "retry">
  fail(lines: MessageLines, exitCode?: number): Promise<never>
  releaseFocus(): void
  end(exitCode: number, restoreFocus: boolean): Promise<never>
  notifyDamage(): boolean
}

/** A class, not an interface, because of `show` and `wait`: see display.ts. */
export class AppApi {
  readonly context: AppContext
  readonly snapshot: Snapshot
  /** The other features. Call them through this, not by import, so that a test can replace them. */
  readonly hooks: Hooks
  readonly #display: Display
  readonly #parts: AppParts

  constructor(display: Display, parts: AppParts) {
    this.context = parts.context
    this.snapshot = parts.snapshot
    this.hooks = parts.hooks
    this.#display = display
    this.#parts = parts
  }

  /** Put a screen on display and wait for its result. */
  show<T>(screen: Screen<T>): Promise<T> {
    return this.#display.show(screen)
  }

  /** Draw the screen again. */
  redraw(): void {
    this.#display.redraw()
  }

  /**
   * Wait for a request, with a hint once it takes a while (A63). A lone Esc or Ctrl-C stops the
   * waiting, not the request. Text typed meanwhile is for the next screen (see the top), unless the
   * wait is dismissed. Rejects if the task does. What a dismissal means is up to you: usually
   * `return app.dismiss()`.
   */
  wait<T>(options: WaitOptions<T>): Promise<Waited<T>> {
    return this.#display.wait(options)
  }

  /** An explanation, closed with Esc, b or Enter. */
  explain(...lines: MessageLines): Promise<void> {
    return this.#parts.explain(lines)
  }

  /**
   * An error with actions: "back" offers `b back`, which Enter does too, "retry" `r retry`. Dismissing it ends the
   * launcher with exit 1.
   */
  async error<A extends "back" | "retry">(lines: MessageLines, actions: readonly A[]): Promise<A> {
    return (await this.#parts.message(lines, actions)) as A
  }

  /** An error, or a warning kept on display, that can only be dismissed. Then the launcher exits with 1, or `exitCode`. */
  fail(lines: MessageLines, options: { exitCode?: number } = {}): Promise<never> {
    return this.#parts.fail(lines, options.exitCode)
  }

  /**
   * From here on, dismissing the launcher doesn't focus the opening block again. Call it before
   * sending a request that changes the focus, because it may take effect later (A87).
   */
  releaseFocus(): void {
    this.#parts.releaseFocus()
  }

  /** The user is leaving: focus the opening block, unless released, and exit (A13). Default code 0. */
  dismiss(exitCode = 0): Promise<never> {
    return this.#parts.end(exitCode, true)
  }

  /** The launcher has done its work: exit without asking for focus. Default code 0. */
  exit(exitCode = 0): Promise<never> {
    return this.#parts.end(exitCode, false)
  }

  /**
   * Send a desktop notification that the session state was damaged, once per damaged file (A50, A80). Call it when a
   * save returned `damaged`. Returns false if the user had already been told, on home or before.
   */
  notifyDamage(): boolean {
    return this.#parts.notifyDamage()
  }
}
