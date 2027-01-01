// What you'd get, or have: a session's name, its folder, its layout and a picture of that. The details of home's and Edit
// MRU's rows say it, and those of a launch in the making (src/ui/draft.ts).
import type { WorktreeSource } from "../catalog/rows.ts"
import { sanitize } from "../catalog/text.ts"
import type { Preset } from "../types.ts"
import { layoutSize, markMatches } from "./draw.ts"
import type { Ink, Span } from "./draw.ts"
import type { Details, Fact } from "./frame.ts"

/** All text is safe to draw, except the layout's ID. */
export interface Outcome {
  /** The session's final name, if it's known. */
  session?: string
  /** That's being typed on this screen, so it stands out in the picture, too. */
  typed?: boolean
  /** The ID of the session if it runs, else of its project. */
  id?: string
  running?: boolean
  folder?: Ink
  /** The layout's literal ID, and what that stands for: nothing, if it isn't defined any more. */
  presetId?: string
  preset?: Preset
  /** More facts, under those. */
  facts?: readonly Fact[]
  /** What the first pane's prompt shows: the folder, and the branch that's checked out there. Default: home. */
  path?: string
  branch?: string
  /** Why it can't be had, in place of the picture. */
  why?: Ink
}

export function outcome(
  { session, typed, id, running = false, folder, presetId, preset, facts = [], path = "~", branch, why }: Outcome,
): Details {
  const name: Ink = session === undefined ? [] : [
    { text: session, tone: "strong", bold: true },
    ...(running ? [{ text: "  ● running", tone: "live" } as const] : []),
    ...(id !== undefined && id !== session ? [{ text: `  ${id}`, tone: "dim" } as const] : []),
  ]
  const prompt: Ink = [{ text: path, path: true, bold: true }, ...(branch ? [{ text: `  ${branch}`, tone: "dim" } as const] : [])]
  const layout: Ink = presetId === undefined ? [] : preset ? layoutInk(presetId, preset) : [{ text: sanitize(presetId), tone: "layout" }]
  return {
    facts: [{ label: "Session", ink: name }, { label: "Folder", ink: folder }, { label: "Layout", ink: layout }, ...facts],
    ...(why ? { why } : preset ? { picture: { tabs: preset.tabs, live: running, title: session, typed, prompt } }
      : presetId !== undefined && { why: [{ text: "Its layout isn't defined any more.", tone: "faint" }] }),
  }
}

// What Enter does, as a sentence: "Start api in ~/code/api with Coding".
/** It begins with a verb. */
export const verb = (text: string): Span => ({ text, tone: "soft" })
/** ` in `, between the names in it. */
export const word = (text: string): Span => ({ text: ` ${text} `, tone: "dim" })

/** What's missing of the highlighted `name`, after the typed text, if that's how it starts. */
export const restOf = (name: string, typed: string): Ink =>
  typed !== "" && name.slice(0, typed.length).toLowerCase() === typed.toLowerCase() ? [{ text: name.slice(typed.length), tone: "faint" }] : []

/** A path as the user writes it, `short`, unless the filter matched what that leaves out. `hits` are offsets in `path`. */
export function pathInk(path: string, short: string, hits: ReadonlySet<number> = new Set()): Ink {
  // The Finder writes é as e and ´, which `short` has put together (src/folders/names.ts).
  const full = path.normalize("NFC")
  const found = [...hits].map((at) => path.slice(0, at + 1).normalize("NFC").length - 1)
  let same = 0 // how much of the end both have
  while (same < short.length && same < full.length && short.at(-1 - same) === full.at(-1 - same)) same++
  const shown = found.some((at) => at < full.length - same) ? full : short
  return markMatches<Span>([{ text: shown, tone: "place", path: true }], new Set(found.map((at) => at + shown.length - full.length)))
}

/** `Coding (code)  2 tabs, 4 panes` */
function layoutInk(id: string, { label = id, tabs }: Preset): Ink {
  const [name, shownId] = [sanitize(label), sanitize(id)]
  return [{ text: name, tone: "layout" }, { text: `${name === shownId ? "" : ` (${shownId})`}  ${layoutSize(tabs)}`, tone: "dim" }]
}

/**
 * Describes a source's worktrees, or the one that a session runs in, for the details (src/worktrees/discover.ts, preview).
 */
export type WorktreePreview = (source: string, root: string | undefined, signal: AbortSignal) => Promise<string>

/** What Git says of a row's source, asked for only while it's highlighted, and given up when the highlight moves. */
export function createWorktreeLine(preview: WorktreePreview, redraw: () => void) {
  let asked: WorktreeSource | undefined
  let text = ""
  let request: AbortController | undefined // while one is pending

  function stop() {
    request?.abort()
  }
  return {
    /** The answer, or … until it's there, or — if there's nothing to ask. Then nothing is asked any more. */
    text(next: WorktreeSource | undefined): string {
      if (next === undefined) {
        stop()
        asked = undefined
        return "—"
      }
      if (next === asked) return text // a row has a new one after a refresh, which asks again
      stop()
      asked = next
      text = "…"
      const mine = (request = new AbortController())
      const { source, root } = next
      preview(source, root, mine.signal).catch(() => "—").then((answer) => {
        if (mine.signal.aborted) return
        request = undefined
        text = answer || "—"
        redraw()
      })
      return text
    },
    stop,
    /** Ask again for an answer that stop() gave up. */
    resume() {
      if (request?.signal.aborted) asked = undefined
    },
  }
}
