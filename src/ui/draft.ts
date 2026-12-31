// A launch in the making, for the screens that ask what's missing: what's decided so far, as the rail's steps, and what it
// comes to, as the details beside the question.
//
//   const view = viewDraft(app, { source, baseName, asked: ["folder", "layout", "name"] })
//   createList({
//     frame: { around: ({ row, press }) => ({
//       rail: view.rail("layout", press, [{ text: row.name }]),   // a click on a step ends the list with its ID as the key
//       details: view.details({ presetId: row.id }), … }) },
//     onOpen: view.open, onClose: view.close,
//   })
import { basename } from "node:path"
import type { AppApi } from "../app/api.ts"
import { stepsSection } from "../app/steps.ts"
import { sanitize } from "../catalog/text.ts"
import { shortPaths } from "../folders/written.ts"
import type { Preset } from "../types.ts"
import { enterMeans, preview } from "../worktrees/discover.ts"
import type { Ink } from "./draw.ts"
import type { Details, Hint, Section } from "./frame.ts"
import type { WorktreeSource } from "../catalog/rows.ts"
import { createWorktreeLine, outcome, pathInk, verb, word } from "./outcome.ts"
import type { Outcome } from "./outcome.ts"

/** What a screen of a draft asks for. */
export type Step = "repository" | "folder" | "layout" | "name" | "worktree"

/** Where a screen that got no answer goes back to: to a step that was clicked, or just back. */
export type Back = Step | "back"
/** For a screen whose own way back is no step: the branch list's leads to the worktree chooser. */
export const wayBack = (key: string): Back => key === "escape" ? "back" : key as Step

/** What a launch has before a worktree is chosen. All of it is literal: drawing it is up to `viewDraft`. */
export interface Draft {
  /** The canonical directory. */
  source: string
  presetId: string
  /** The session's base name. */
  baseName: string
  /** What Clone repo clones: `owner/repo`. */
  repository?: string
  /**
   * The steps before the worktree, in the order they're asked. A click on one that's done goes back to it. Without them,
   * the launch was chosen as a whole, on home or in Edit MRU, and there's nothing to go back to.
   */
  asked?: readonly Step[]
}

export const STEP_NAMES: Record<Step, string> = {
  repository: "Repository", folder: "Folder", layout: "Layout", name: "Name", worktree: "Worktree",
}

/** What the footer always has. */
export const BACK: readonly Hint[] = [{ keys: "escape", does: "back", keep: 1 }]

export type DraftView = ReturnType<typeof viewDraft>

export function viewDraft(app: AppApi, draft: Partial<Draft>) {
  const { context, snapshot } = app
  const { source, repository, asked } = draft
  const { presets } = context.definitions
  const shortPath = shortPaths(context)
  const presetOf = (id: string): Preset | undefined => Object.hasOwn(presets, id) ? presets[id] : undefined
  const layoutName = draft.presetId === undefined ? "" : sanitize(presetOf(draft.presetId)?.label ?? draft.presetId)
  /** A running session as it calls itself. */
  const sessionName = (id: string) =>
    sanitize(snapshot.running.find(({ session_id }) => session_id === id)?.label ?? "") || sanitize(id)

  const worktrees = createWorktreeLine(preview, () => app.redraw())
  const asking: WorktreeSource | undefined = source === undefined ? undefined : { source }

  /** What Git says of the source: whether a worktree has to be chosen, or why it can't be launched in. */
  function ahead(): { means: ReturnType<typeof enterMeans>; refusal?: string } {
    const text = worktrees.text(asking)
    const means = enterMeans(text)
    return { means, ...(means === "refused" && { refusal: text }) }
  }

  const values: Partial<Record<Step, Ink>> = {
    ...(repository !== undefined && { repository: [{ text: sanitize(repository), path: true }] }),
    ...(source !== undefined && { folder: [{ text: shortPath(source), path: true }] }),
    ...(draft.presetId !== undefined && { layout: [{ text: layoutName }] }),
    ...(draft.baseName !== undefined && { name: [{ text: sanitize(draft.baseName) }] }),
  }

  return {
    shortPath, ahead,
    baseName: sanitize(draft.baseName ?? ""),
    /** Give these to the list that uses `ahead`. */
    open: worktrees.resume,
    close: worktrees.stop,

    /** `value` is what's highlighted or typed at the step that's asked `now`. */
    rail(now: Step, press: (step: Step) => void, value?: Ink): Section[] {
      const before = asked ?? ["folder", "layout", "name"]
      const hasWorktree = now === "worktree" || repository !== undefined || ahead().means === "choice"
      const steps = [...before, ...(hasWorktree ? ["worktree" as const] : [])]
        .map((id) => ({
          id, name: STEP_NAMES[id], value: id === now ? value : values[id],
          implied: id === "name" && repository !== undefined && basename(repository) === draft.baseName,
        }))
      return [stepsSection(repository === undefined ? "New session" : "New clone", steps, now, asked ? press : () => {})]
    },

    /**
     * What it comes to. What's cloned, the folder, the layout and the session's name are the draft's own by default; an
     * empty repository or name isn't known yet, and a folder that's only `suggested` is still asked for. `found` is what
     * the filter matched in the folder's path. All of it is literal, except the facts.
     */
    details({ repository = draft.repository, folder = source, suggested = false, found, presetId = draft.presetId,
              session = draft.baseName ?? "", branch, ...more }:
      Omit<Outcome, "folder" | "preset" | "path"> & {
        repository?: string; folder?: string; suggested?: boolean; found?: ReadonlySet<number>
      }): Details {
      const path = folder === undefined ? undefined : shortPath(folder)
      const known = outcome({
        ...more, session: session.trim() === "" ? undefined : sanitize(session),
        presetId, preset: presetId === undefined ? undefined : presetOf(presetId),
        path, branch: branch && sanitize(branch),
        folder: path === undefined ? [{ text: "asked next", tone: "faint" }]
          : [...pathInk(sanitize(folder!), path, found), ...(suggested ? [{ text: "  asked next", tone: "faint" } as const] : [])],
      })
      if (repository === undefined) return known
      const clone: Ink = repository === "" ? []
        : [{ text: "github.com/", tone: "dim" }, { text: sanitize(repository), tone: "place", path: true }]
      return { ...known, facts: [{ label: "Clone", ink: clone }, ...known.facts] }
    },
    /** For `details`: a session that runs already, in a layout of its own. */
    runningSession: (id: string) =>
      ({ session: sessionName(id), id: sanitize(id), running: true, presetId: snapshot.associations[id]?.preset_id }),

    // What Enter does.
    switchTo: (id: string): Ink => [verb("Switch"), word("to"), { text: sessionName(id), bold: true }],
    /** ` with Coding` */
    withLayout: (): Ink => [word("with"), { text: layoutName }],
    /** ` in ~/code/api` */
    inFolder: (folder = source): Ink => folder === undefined ? [] : [word("in"), { text: shortPath(folder), path: true }],
  }
}
