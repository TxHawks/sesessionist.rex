// The launcher's main loop: home and Edit MRU, their catalog snapshot, and the AppApi that the features run on.
//
// The controller doesn't touch the terminal. main.ts gives `view` and `keys` to tui, and exits with
// the code that `run()` resolves to; tests give them to createTestApp.
import { basename } from "node:path"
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
import { sumUses } from "../state/frecency.ts"
import { readUses, recordArrivals } from "../state/uses.ts"
import type { Definitions, Project, RunningSession, StateRead } from "../types.ts"
import { confirmClear, createHistory } from "../ui/history.ts"
import { createHome } from "../ui/home.ts"
import { TITLE } from "../ui/list.ts"
import { createMessage, messageText } from "../ui/message.ts"
import type { MessageAction } from "../ui/message.ts"
import { HomeWorktreeSources, preview } from "../worktrees/discover.ts"
import { AppApi } from "./api.ts"
import type { AppContext, MessageLines, Snapshot } from "./api.ts"
import { Display } from "./display.ts"
import { hooks as features } from "./hooks/index.ts"
import type { Hooks } from "./hooks/index.ts"

const DAMAGED = "Ignoring damaged or incompatible session state; origins are unknown."
const UNREADABLE = "Couldn't read or verify session state; origins are unknown."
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
  // ---- Ending ----

  let returnBlock = context.returnBlock
  let finish: (code: number) => void
  const finished = new Promise<number>((resolve) => (finish = resolve))

  function end(code: number, restoreFocus: boolean): Promise<never> {
    if (display.end()) {
      const block = restoreFocus ? returnBlock : undefined
      void (async () => {
        // Ctrl-C again, while cancelled work is still undoing what it did.
        await display.unwound()
        // Best effort: a closed opening block has no substitute.
        if (block !== undefined) await runRex(context.rex, ["focus", "-s", context.hostSession, block], { timeoutMs: FOCUS_TIMEOUT_MS })
        finish(code)
      })()
    }
    return new Promise(() => {})
  }
  const dismiss = (code = 0) => end(code, true)
  const display = new Display(() => void dismiss())

  // ---- Messages ----

  async function message(lines: MessageLines, actions: readonly MessageAction[], exitCode = 1): Promise<MessageAction> {
    const result = await display.show(createMessage(lines, actions))
    if (result === "dismiss") await dismiss(exitCode)
    return result as MessageAction
  }

  /** Without actions, a message can only be dismissed. */
  async function fail(lines: MessageLines, exitCode?: number): Promise<never> {
    await message(lines, [], exitCode)
    return dismiss(exitCode)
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

  /** Read the state and build both screens' rows from it and the listed sessions. `notice` is a save's. */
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

  /** Ctrl-R, and the first load: sessions, state and associations, but never the definitions. */
  const refresh = () => reload(async () => {
    const listed = await listSessions(context.rex)
    if (!listed.ok) throw new Error(listed.message)
    sessions = listed.sessions
    await buildRows()
  })

  /**
   * Remove or Clear. It's applied to the latest file, not to the snapshot, and doesn't list the sessions again.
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
    redraw: () => display.redraw(),
  }
  const home = createHome({ ...lists, rows: () => rows.home, ...(context.startup !== undefined && { startup: context.startup }) })
  const history = createHistory({ ...lists, rows: () => rows.history })

  // The ad hoc draft belongs to the last thing chosen on home or in Edit MRU.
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
        // The saved inputs, verbatim.
        const { preset_id: presetId, source_dir: sourceDir, base_name: baseName } = selection.origin
        const heading = `Couldn't replay ${baseName} from ${displayPath(sourceDir)} with layout ${presetId}.`
        return app.hooks.launch(app, { kind: "adhoc", presetId, sourceDir, baseName, layoutChosen: false, heading })
      }
      case "unavailable":
        return app.error([`Unavailable: ${selection.name}: ${selection.reason}`], ["back"])
    }
  }

  async function mainLoop(): Promise<never> {
    recordArrivals(context.state.path, Date.now() / 1000, context.hostSession) // makes the record, if there's none
    refresh()
    let list = home
    for (;;) {
      const { key, row } = await display.show(list)
      switch (key) {
        case "enter":
          if (row) await choose(row)
          break
        case "escape":
          if (list === home) return dismiss()
          list = home // as it was left, and without a refresh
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
          if ((await display.show(confirmClear())) === "clear") await editHistory({ op: "clear" })
          break
      }
    }
  }

  const app = new AppApi(display, {
    context,
    snapshot,
    hooks: { ...features, ...options.hooks },
    async explain(lines) {
      const result = await display.show(createMessage(lines, [], { explains: true }))
      if (result === "dismiss") await dismiss()
    },
    message: (lines, actions) => message(lines, actions),
    fail,
    releaseFocus() { returnBlock = undefined },
    end,
    notifyDamage,
  })

  return {
    view: (frame) => display.view(frame),
    keys: (key) => display.keys(key),
    run() {
      mainLoop().catch((error: unknown) => fail(["The launcher failed.", errorText(error)]))
      return finished
    },
    hangUp: () => display.hangUp(),
  }
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

function stateWarning({ status, path }: StateRead): string[] {
  if (status === "damaged") {
    return [DAMAGED, displayPath(path), `Before replacement, a backup is saved beside it as ${basename(path)}.damaged.*.`]
  }
  return status === "unreadable" ? [UNREADABLE, displayPath(path)] : []
}

// ---- Building the rows ------------------------------------------------------

/**
 * Home and Edit MRU from one look at the file system. The only Git query is whether a source that is also a
 * running session's root is one with checkouts to choose from: such a row stays on home.
 */
async function loadCatalog(definitions: Definitions, running: RunningSession[], state: StateRead,
                           { home, hostSession, state: { path } }: AppContext): Promise<{ home: Row[]; history: Row[] }> {
  const { order: recent, uses } = readUses(path)
  const frecency = sumUses(uses, state.doc.sessions, Date.now() / 1000)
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
    definitions, sessions: running, hostSessionId: hostSession, recent, frecency, state: state.doc, home,
    fs: { ...fs, isWorktreeSource },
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
