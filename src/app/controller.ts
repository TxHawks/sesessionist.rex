// The launcher's main loop: home and Edit MRU, their catalog snapshot, and the AppApi that the features run on.
//
// The controller doesn't touch the terminal. main.ts gives `view` and `keys` to tui, and exits with
// the code that `run()` resolves to; tests give them to createTestApp.
import { basename } from "node:path"
import { setImmediate as nextTurn } from "node:timers/promises"
import { createTextEditing, matchesShortcut } from "tui"
import type { Frame, Key } from "tui"
import { catalogRows } from "../catalog/rows.ts"
import type { FsProbe, Row } from "../catalog/rows.ts"
import { isDirectory } from "../folders/disk.ts"
import { createFinder } from "../folders/finder.ts"
import { Refusal } from "../git/run.ts"
import { displayPath, projectRoot, unchangedDirectory } from "../launch/paths.ts"
import { listSessions, runRex } from "../rex/client.ts"
import { readState, saveOp } from "../state/document.ts"
import type { StateOp } from "../state/document.ts"
import type { Definitions, Project, RunningSession, StateRead } from "../types.ts"
import { confirmClear, createHistory } from "../ui/history.ts"
import { createHome } from "../ui/home.ts"
import { TITLE } from "../ui/list.ts"
import { createMessage, messageText } from "../ui/message.ts"
import type { MessageAction } from "../ui/message.ts"
import { isSheet } from "../ui/sheet.ts"
import { createWait } from "../ui/wait.ts"
import { HomeWorktreeSources, preview } from "../worktrees/discover.ts"
import type { AppApi, AppContext, MessageLines, Screen, Snapshot, Waited, WaitOptions } from "./api.ts"
import { hooks as features } from "./hooks/index.ts"
import type { Hooks } from "./hooks/index.ts"

const DAMAGED = "Ignoring damaged or incompatible session state; origins are unknown."
const UNREADABLE = "Couldn't read or verify session state; origins are unknown."
const HINT_DELAY_MS = 500
const FOCUS_TIMEOUT_MS = 5000

export interface Controller {
  view(frame: Frame): void
  keys(key: Key): boolean
  /** Runs the launcher until it's done, and resolves to its exit code. */
  run(): Promise<number>
  /** The pane is closing: let work that must undo itself do so. Nothing is asked of Rex. */
  hangUp(): Promise<void>
}

export interface ControllerOptions {
  hooks?: Partial<Hooks>
  /** Writes a control sequence to the terminal. Default: nothing. */
  terminal?: (sequence: string) => void
}

export function createController(context: AppContext, options: ControllerOptions = {}): Controller {
  // ---- The screen on display ----

  let screen: Screen<never> | undefined
  let live = false // whether it takes keys: from show() until it has a result
  let drawn: Screen<never> | undefined // it, or the one before it while a wait's hint isn't due
  let under: Screen<never> | undefined // the last one drawn that isn't a sheet: sheets are drawn over it
  let ending = false
  let typed: Key[] = [] // while no screen took keys, since the last wait
  let waited: Key[] | undefined // up to the end of the last wait; undefined if there was none since the last screen
  let frame: Frame | undefined
  const redraw = () => frame?.redraw()

  function show<T>(next: Screen<T>): Promise<T> {
    // After the end, nothing more is shown, and whoever asked never continues.
    if (ending) return new Promise(() => {})
    draw(next)
    const result = open(next)
    replay(next)
    return result
  }

  function draw(next: Screen<unknown>) {
    drawn = next as Screen<never>
    if (!isSheet(next)) under = drawn
    redraw()
  }

  /** Give it the keys, until it has a result. */
  function open<T>(next: Screen<T>): Promise<T> {
    closeScreen()
    screen = next as Screen<unknown> as Screen<never>
    live = true
    return new Promise((resolve) => {
      next.open((result) => {
        if (!live || (screen as unknown) !== next) return
        closeScreen()
        resolve(result)
      })
    })
  }

  /**
   * Give the screen the keys typed before it was there. After a wait, only those that type in its field or move its
   * highlight, up to the first one that could do more. A review has no use for them, but a confirmation would.
   */
  function replay(next: Screen<unknown>) {
    const [ahead, afterWait] = [[...waited ?? [], ...typed], waited !== undefined]
    typed = []
    waited = undefined
    if (next.ignoresTypeAhead || (afterWait && isSheet(next))) return
    for (const key of ahead) {
      if (afterWait && (isCommand(key) || next.decides?.(key))) return
      if (!afterWait || isTyping(key)) keys(key)
    }
  }

  /** The screen stays drawn until the next one, but takes no keys. */
  function closeScreen() {
    if (live) screen?.close?.()
    live = false
  }

  function keys(key: Key): boolean {
    // Suspending would stop a pane that no shell can continue.
    if (ending || matchesShortcut(key, "ctrl+z")) return true
    const ahead = live ? waited : typed // a live screen is either a wait, or there's no `waited`
    const taken = live && screen!.keys(key)
    if (!taken && matchesShortcut(key, "ctrl+c")) void dismiss()
    else if (!key.mouse) ahead?.push(key)
    return true
  }

  // ---- Waiting ----

  let pending: { abort: AbortController; settled: Promise<unknown>; unwinds: boolean } | undefined

  async function wait<T>({ hint, task, delayMs = HINT_DELAY_MS, unwinds = false }: WaitOptions<T>): Promise<Waited<T>> {
    if (ending) return new Promise(() => {})
    // Esc before the request was sent: don't send it.
    const escaped = !unwinds && typed.some((key) => matchesShortcut(key, "escape"))
    waited = escaped ? [] : [...waited ?? [], ...typed]
    typed = []
    if (escaped) return { dismissed: true }

    const waiting = createWait({ hint, delayMs, unwinds, onHint: () => draw(waiting) })
    if (waiting.hinted) draw(waiting) // else the screen before stays on display until then
    const stopped = open(waiting)
    const abort = new AbortController()
    const work = task(abort.signal)
    const settled = work.then(() => {}, () => {})
    pending = { abort, settled, unwinds }
    try {
      const answer = await Promise.race([
        work.then((value): Waited<T> => ({ dismissed: false, value })),
        stopped.then((): Waited<T> => ({ dismissed: true })),
      ])
      if (answer.dismissed) {
        waited = []
        abort.abort()
        // An abandoned job is marked as such in the same turn; only a task that unwinds is worth waiting for.
        await (unwinds ? settled : Promise.race([settled, nextTurn()]))
      }
      return answer
    } finally {
      pending = undefined
      closeScreen()
    }
  }

  // ---- Ending ----

  let returnBlock = context.returnBlock
  let finish: (code: number) => void
  const finished = new Promise<number>((resolve) => (finish = resolve))

  function end(code: number, restoreFocus: boolean): Promise<never> {
    if (!ending) {
      ending = true
      closeScreen()
      const block = restoreFocus ? returnBlock : undefined
      void (async () => {
        // Ctrl-C again, while cancelled work is still undoing what it did.
        if (pending?.unwinds) await pending.settled
        // Best effort: a closed opening block has no substitute.
        if (block !== undefined) await runRex(context.rex, ["focus", "-s", context.hostSession, block], { timeoutMs: FOCUS_TIMEOUT_MS })
        finish(code)
      })()
    }
    return new Promise(() => {})
  }
  const dismiss = (code = 0) => end(code, true)

  // ---- Messages ----

  async function message(lines: MessageLines, actions: readonly MessageAction[], exitCode = 1): Promise<MessageAction> {
    const result = await show(createMessage(lines, actions))
    return result === "dismiss" ? dismiss(exitCode) : result
  }

  // ---- The catalog snapshot ----

  let sessions: RunningSession[] = []
  let rows: { home: Row[]; history: Row[] } = { home: [], history: [] }
  let warning: string[] = []
  let finder = createFinder(context) // it remembers what it read
  let damageNotified = false
  const snapshot: Snapshot = { running: [], associations: {}, labels: [] }

  function notifyDamage(): boolean {
    if (damageNotified) return false
    damageNotified = true
    options.terminal?.(`\x1b]9;${TITLE}: ${DAMAGED}\x07`)
    return true
  }

  /** Read the state and build both screens' rows from it and the listed sessions. `notice` is a save's (A74). */
  async function buildRows(notice?: string): Promise<void> {
    const state = readState(context.state.path)
    const running = sessions.filter(({ session_id }) => session_id !== context.hostSession)
    const built = await loadCatalog(context.definitions, running, state, context)
    rows = built
    finder = createFinder(context)
    snapshot.running = running
    snapshot.labels = sessions.map(({ label }) => label)
    snapshot.associations = Object.fromEntries(
      running.filter(({ session_id }) => Object.hasOwn(state.doc.sessions, session_id))
        .map(({ session_id }) => [session_id, state.doc.sessions[session_id]!]))
    if (state.status === "damaged") notifyDamage()
    else damageNotified = false
    warning = messageText([...stateWarning(state), notice])
  }

  /**
   * Run `load` behind the list on display. It holds Enter and its shortcuts until the new rows are there, so nothing
   * else can start meanwhile.
   */
  function reload(load: () => Promise<void>) {
    for (const list of [home, history]) list.setBusy(true)
    load().then(() => {
      for (const list of [home, history]) {
        list.refresh()
        list.setBusy(false)
      }
    }).catch((error: unknown) => fail(["Couldn't prepare Home.", errorText(error)]))
  }

  /** Ctrl-R, and the first load: sessions, state and associations, but never the definitions (A57). */
  const refresh = () => reload(async () => {
    const listed = await listSessions(context.rex)
    if (!listed.ok) throw new Error(listed.message)
    sessions = listed.sessions
    await buildRows()
  })

  /**
   * Remove or Clear. It's applied to the latest file, not to the snapshot, and doesn't list the sessions again (A74).
   * The `removed` row goes at once, so that Ctrl-D again is for the row that's highlighted by then.
   */
  async function editHistory(op: StateOp, removed?: Row): Promise<void> {
    const saved = saveOp(context.state.path, op)
    if (saved.damaged) notifyDamage()
    if (!saved.ok) return fail(["Launch history could not be saved.", saved.notice, saved.error])
    if (removed) {
      history.stepAside()
      rows = { ...rows, history: rows.history.filter(({ key }) => key !== removed.key) }
      history.refresh()
    }
    reload(() => buildRows(saved.notice))
  }

  // ---- Home and Edit MRU ----

  const shortPath = (path: string) => finder.show(path)
  const lists = {
    warning: () => warning,
    definitions: context.definitions,
    preview: (source: string, root: string | undefined, signal: AbortSignal) => preview(source, root, signal, shortPath),
    git: (folder: string) => finder.git(folder),
    shortPath,
    redraw,
  }
  const home = createHome({ ...lists, rows: () => rows.home, ...(context.startup && { startup: context.startup }) })
  const history = createHistory({ ...lists, rows: () => rows.history })

  // The ad hoc draft belongs to the last thing chosen on home or in Edit MRU (B15).
  let draft: { choice: string; slot: { draft?: unknown } } = { choice: "", slot: {} }
  function slotFor(choice: string) {
    if (draft.choice !== choice) draft = { choice, slot: {} }
    return draft.slot
  }

  /** Do what a row stands for. Returning means Back. */
  async function choose({ selection }: Row): Promise<unknown> {
    const slot = slotFor(JSON.stringify(selection))
    switch (selection.kind) {
      case "running":
        return app.hooks.switchToRunning(app, { sessionId: selection.session_id })
      case "project":
      case "history-project": {
        const projectId = selection.kind === "project" ? selection.project_id : selection.origin.project_id
        return app.hooks.launch(app, { kind: "project", projectId, heading: `Couldn't launch project ${projectId}.` })
      }
      case "preset":
        return app.hooks.startAdhoc(app, { route: "preset", presetId: selection.preset_id, slot })
      case "adhoc": {
        // The saved inputs, verbatim (B21).
        const { preset_id: presetId, source_dir: sourceDir, base_name: baseName } = selection.origin
        const heading = `Couldn't replay ${baseName} from ${displayPath(sourceDir)} with layout ${presetId}.`
        return app.hooks.launch(app, { kind: "adhoc", presetId, sourceDir, baseName, heading })
      }
      case "unavailable":
        return app.error([`Unavailable: ${selection.name}: ${selection.reason}`], ["back"])
    }
  }

  async function mainLoop(): Promise<never> {
    refresh()
    let list = home
    for (;;) {
      const { key, row } = await show(list)
      switch (key) {
        case "enter":
          if (row) await choose(row)
          break
        case "escape":
          if (list === home) return dismiss()
          list = home // as it was left, and without a refresh (A60)
          break
        case "ctrl+r":
          refresh()
          break
        case "alt+m":
          history.setQuery("")
          list = history
          break
        case "alt+g":
          slotFor("clone")
          await app.hooks.startClone(app)
          break
        case "alt+z":
          await app.hooks.startAdhoc(app, { route: "directory-first", slot: slotFor("directory-first") })
          break
        case "ctrl+d":
          if (row?.origin) await editHistory({ op: "remove", origin: row.origin }, row)
          break
        case "ctrl+x":
          if ((await show(confirmClear())) === "clear") await editHistory({ op: "clear" })
          break
      }
    }
  }

  // Without actions, a message can only be dismissed.
  const fail: AppApi["fail"] = (lines, { exitCode } = {}) => message(lines, [], exitCode) as Promise<never>

  const app: AppApi = {
    context,
    snapshot,
    hooks: { ...features, ...options.hooks },
    show,
    redraw,
    wait,
    async explain(...lines) {
      const result = await show(createMessage(lines, [], { explains: true }))
      if (result === "dismiss") await dismiss()
    },
    error: async <A extends MessageAction>(lines: MessageLines, actions: readonly A[]) => (await message(lines, actions)) as A,
    fail,
    releaseFocus() { returnBlock = undefined },
    dismiss,
    exit: (code = 0) => end(code, false),
    notifyDamage,
  }

  return {
    view(at) {
      frame = at
      if (drawn && isSheet(drawn)) drawn.drawOver(at, under)
      else drawn?.view(at)
    },
    keys,
    run() {
      mainLoop().catch((error: unknown) => fail(["The launcher failed.", errorText(error)]))
      return finished
    },
    async hangUp() {
      ending = true
      pending?.abort.abort()
      await pending?.settled
    },
  }
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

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

function stateWarning({ status, path }: StateRead): string[] {
  if (status === "damaged") {
    return [DAMAGED, displayPath(path), `Before replacement, a backup is saved beside it as ${basename(path)}.damaged.*.`]
  }
  return status === "unreadable" ? [UNREADABLE, displayPath(path)] : []
}

// ---- Building the rows ------------------------------------------------------

/**
 * Home and Edit MRU from one look at the file system. The only Git query is whether a source that is also a
 * running session's root is one with checkouts to choose from: such a row stays on home (A38, A44).
 */
async function loadCatalog(definitions: Definitions, running: RunningSession[], state: StateRead,
                           { home, hostSession }: AppContext): Promise<{ home: Row[]; history: Row[] }> {
  const roots = new Map<Project, string>() // each usable project's
  const fs: FsProbe = {
    projectRoot(project, preset) {
      const found = projectRoot(project, preset, home)
      if (found.ok) roots.set(project, found.path)
      return found
    },
    sourceUsable: unchangedDirectory,
    presetBaseUsable: ({ base_dir }) => base_dir !== undefined && isDirectory(base_dir),
  }
  const build = (isWorktreeSource: (root: string) => boolean) => catalogRows({
    definitions, sessions: running, hostSessionId: hostSession, state: state.doc, home, fs: { ...fs, isWorktreeSource },
  })

  // The rows ask synchronously and Git answers later, so build them once to learn the questions.
  const asked = new Set<string>()
  const first = build((root) => {
    asked.add(root)
    return false
  })
  if (asked.size === 0) return first

  const sources = new HomeWorktreeSources()
  const answers = new Map<string, boolean | Refusal>()
  await Promise.all([...asked].map(async (root) => {
    answers.set(root, await sources.includes(root).catch((error: unknown) => {
      if (error instanceof Refusal) return error
      throw error
    }))
  }))
  const built = build((root) => answers.get(root) === true)

  // A source that Git can't classify is hidden from home like any other running root, and can't be launched.
  for (const row of built.history) {
    if (row.unavailable !== undefined || row.origin === undefined) continue
    const { origin } = row
    const source = origin.kind === "adhoc" ? origin.source_dir : roots.get(definitions.projects[origin.project_id]!)
    const answer = source === undefined ? undefined : answers.get(source)
    if (answer instanceof Refusal) markUnavailable(row, messageText([answer.message]).join(" "))
  }
  return built
}

function markUnavailable(row: Row, reason: string): void {
  row.mark = true
  row.unavailable = reason
  row.selection = { kind: "unavailable", name: row.name, reason }
  delete row.worktree
  delete row.folder
}
