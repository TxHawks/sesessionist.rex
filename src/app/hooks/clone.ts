// Clone repo's draft: what to clone, the layout and the session's name, and then where.
//
//   form → Folder → Repository (it's there already) → launch in its directory
//                 → cloning → Branch                → launch in the branch's checkout
//
// The form is src/ui/clone-form.ts, the folder screen src/ui/folders.ts, and what comes after them src/ui/clone.ts.
// Back leads to the screen before, and a click on a step in the rail to that one's, or to its field in the form
// (src/app/steps.ts). Each opens as it was left. Ctrl-C cancels the launcher from every screen: the controller does that.
// Only a launch or a switch asks anything of Rex or is recorded in history.
import { basename, dirname } from "node:path"
import { displayPath } from "../../launch/paths.ts"
import { FIELDS, createCloneForm } from "../../ui/clone-form.ts"
import type { CloneRequest } from "../../ui/clone-form.ts"
import { chooseCheckout, openDestination } from "../../ui/clone.ts"
import { viewDraft, wayBack } from "../../ui/draft.ts"
import type { Back } from "../../ui/draft.ts"
import { createFolders } from "../../ui/folders.ts"
import type { FoldersState } from "../../ui/folders.ts"
import type { AppApi } from "../api.ts"

/** In the order they're asked. After them comes the worktree, if there's a branch to choose. */
const STEPS = [...FIELDS, "folder"] as const

/** Where a repository goes. */
interface Place {
  identity: string
  /** The folder screen, as it was left. */
  state: FoldersState
  /** What was used or cloned into before, as the folder screen has it. Enter on it finds the repository there. */
  made: Set<string>
}

/**
 * Called by home for Alt-G, and by the folder screen of a layout that was chosen first, with
 * its ID. It starts over each time.
 *
 * Returns "back" when the user leaves the form with Esc: show your own screen again. Never returns after a launch.
 */
export async function startClone(app: AppApi, presetId?: string): Promise<"back"> {
  const form = createCloneForm(app, presetId)
  let place: Place | undefined
  for (;;) {
    const request = await app.show(form)
    if (request === undefined) return "back"
    const { identity, destination } = request.address
    // Another repository starts over at the suggestion.
    if (place?.identity !== identity) place = { identity, state: { folder: dirname(destination), text: "" }, made: new Set() }
    const to = await chooseFolder(app, request, place)
    const field = FIELDS.find((id) => id === to)
    if (field !== undefined) form.focus(field)
  }
}

/** Nothing is contacted or created before a folder is chosen here. Back from anything after that returns here, too. */
async function chooseFolder(app: AppApi, { address, presetId, baseName }: CloneRequest, { state, made }: Place): Promise<Back> {
  const { identity: repository } = address
  const decided = { repository, presetId, baseName, asked: STEPS }
  const view = viewDraft(app, decided)
  const folders = createFolders({
    context: app.context, state, steps: (press) => view.rail("folder", press),
    layout: app.context.definitions.presets[presetId]!.label ?? presetId,
    clone: { repository, name: basename(address.destination), session: baseName, made },
  })
  try {
    for (;;) {
      const chosen = await app.show(folders)
      if (chosen.path === undefined) return wayBack(chosen.key)
      const opened = await openDestination(app, address, chosen.path)
      if (opened === "back") continue
      made.add(chosen.path)
      const { source, cloned } = opened
      const heading = `Couldn't launch from ${displayPath(source)} with layout ${presetId}.`
      const launch = { kind: "adhoc", heading, presetId, sourceDir: source, baseName, layoutChosen: true } as const
      if (!cloned) {
        await app.hooks.launch(app, { ...launch, repository })
        continue
      }
      const destination = await chooseCheckout(app, { ...decided, source })
      if (typeof destination !== "string") await app.hooks.launch(app, { ...launch, destination }) // bound to the repository, too
      else if (destination !== "back" && destination !== "folder") return destination
    }
  } finally {
    folders.leave()
  }
}
