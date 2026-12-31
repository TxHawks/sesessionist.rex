// The ad hoc draft: folder, layout and name, then a launch (B15–B22). Its screens are in src/ui/folders.ts and adhoc.ts.
//
//   a layout chosen on home   Folder → Name
//   ⌥ Z on home               Folder → Layout → Name
//
// Each function below shows one step's screen and calls the next one's. It returns the step to go back to, with what was
// typed kept in the draft: see src/app/steps.ts. Ctrl-C cancels the launcher from every screen; the controller sees to that.
import { defaultBaseName } from "../../launch/fields.ts"
import { createDirectory, displayPath, resolveSource } from "../../launch/paths.ts"
import type { DirIdentity, NewDirectory } from "../../launch/paths.ts"
import { createNameField, createPresetList } from "../../ui/adhoc.ts"
import { viewDraft } from "../../ui/draft.ts"
import type { Back, Step } from "../../ui/draft.ts"
import { createFolders } from "../../ui/folders.ts"
import type { FoldersState } from "../../ui/folders.ts"
import type { AppApi } from "../api.ts"
import { stepBack } from "../steps.ts"

export type AdhocRequest = {
  /**
   * Where the draft lives between calls. The controller hands over the same slot as long as the user keeps choosing
   * the same thing on home, and an empty one after they chose anything else, so Back to home and Enter resume the
   * draft (B15). Its contents are private to this file.
   */
  slot: { draft?: unknown }
} & (
  /** Enter on a layout: Folder, then Name. */
  | { route: "preset"; presetId: string }
  /** Alt-Z: Folder, then Layout, then Name. Also called without any preset defined, to explain that. */
  | { route: "directory-first" }
)

interface Draft {
  /** In the order they're asked for. A layout that comes first was chosen on home, so going back to it is going home. */
  steps: readonly Step[]
  presetId?: string
  /** The folder screen, as it was left. */
  folder: FoldersState
  /** The accepted source, canonical. */
  source?: string
  /** The Name field, as typed. It belongs to the source: another one resets it (B19). */
  name: string
  /** The directories this draft created, by canonical path. A launch must find the same ones there (B20). */
  created: Map<string, DirIdentity>
}

function newDraft({ context: { definitions: { presets }, home } }: AppApi, request: AdhocRequest): Draft {
  const first = request.route === "preset" ? request.presetId : undefined
  const starts = first ?? "code"
  const base = Object.hasOwn(presets, starts) ? presets[starts]!.base_dir : undefined
  return {
    steps: first === undefined ? ["folder", "layout", "name"] : ["layout", "folder", "name"],
    ...(first !== undefined && { presetId: first }), folder: { folder: base ?? home, text: "" }, name: "", created: new Map(),
  }
}

/**
 * Called by home. Launches through app.hooks.launch, and offers Alt-G on the folder screen through app.hooks.startClone if
 * the layout is chosen already.
 *
 * Returns "back" when the user leaves the first screen with Esc, or goes back to the layout chosen on home. Never returns
 * after a launch.
 */
export async function startAdhoc(app: AppApi, request: AdhocRequest): Promise<"back"> {
  const draft = (request.slot.draft ??= newDraft(app, request)) as Draft
  if (Object.keys(app.context.definitions.presets).length > 0) await chooseFolder(app, draft)
  else await app.explain("No layouts are defined. A folder alone cannot launch a session.")
  return "back"
}

async function chooseFolder(app: AppApi, draft: Draft): Promise<Back> {
  const { definitions: { presets }, home } = app.context
  const { steps } = draft
  // Chosen on home, if the layout comes first.
  const chosenId = steps[0] === "layout" ? draft.presetId! : undefined
  const layout = chosenId === undefined ? undefined : presets[chosenId]!.label ?? chosenId
  const view = viewDraft(app, { presetId: chosenId, asked: steps })
  const folders = createFolders({
    context: app.context, state: draft.folder, layout, clones: layout !== undefined, steps: (press) => view.rail("folder", press),
  })
  try {
    for (;;) {
      const chosen = await app.show(folders)
      if (chosen.key === "alt+g") {
        await app.hooks.startClone(app, chosenId)
        continue
      }
      if (chosen.path === undefined) return stepBack(steps, "folder", chosen.key)
      const source = chosen.create ? create(draft, chosen.create) : resolveSource(chosen.path, "/", home)
      if (!source.ok) {
        await app.explain(source.reason)
        continue
      }
      if (draft.source !== source.path) {
        draft.source = source.path
        draft.name = defaultBaseName(source.path)
      }
      const to = chosenId === undefined ? await chooseLayout(app, draft, source.path)
        : await enterName(app, draft, source.path, chosenId)
      if (to !== "folder") return to
    }
  } finally {
    folders.leave()
  }
}

/** It's created only in the parent that was reviewed, and remembered for the launch. */
function create(draft: Draft, reviewed: NewDirectory) {
  const made = createDirectory(reviewed)
  if (made.ok) draft.created.set(made.path, made.identity)
  return made
}

async function chooseLayout(app: AppApi, draft: Draft, source: string): Promise<Back> {
  for (;;) {
    const decided = { source, baseName: draft.name, asked: draft.steps }
    const { key, row } = await app.show(createPresetList(app, { draft: decided, highlight: draft.presetId }))
    if (key !== "enter") return stepBack(draft.steps, "layout", key)
    draft.presetId = row!.id
    const to = await enterName(app, draft, source, row!.id)
    if (to !== "layout") return to
  }
}

async function enterName(app: AppApi, draft: Draft, sourceDir: string, presetId: string): Promise<Back> {
  const { steps: asked } = draft
  const heading = `Couldn't launch from ${displayPath(sourceDir)} with layout ${presetId}.`
  const created = draft.created.get(sourceDir)
  for (;;) {
    const { key, query } = await app.show(createNameField(app, { draft: { source: sourceDir, presetId, asked }, text: draft.name }))
    draft.name = query
    if (key !== "enter") return stepBack(asked, "name", key)
    // The launch checks the name. It returns only to go back: to this field, or to a step that was clicked after it.
    const to = await app.hooks.launch(app, {
      kind: "adhoc", heading, presetId, sourceDir, baseName: query, asked, ...(created && { created }),
    })
    if (to !== "back" && to !== "name") return to
  }
}
