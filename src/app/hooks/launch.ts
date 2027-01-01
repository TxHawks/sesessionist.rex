// Create a session and hand the app over to it. src/launch/flow.ts does it.
import { launchSession } from "../../launch/flow.ts"
import type { DirIdentity } from "../../launch/paths.ts"
import type { Back, Step } from "../../ui/draft.ts"
import type { AppApi } from "../api.ts"
import type { WorktreeChoice } from "./worktree.ts"

export type LaunchRequest = {
  /** The first line of a refusal: "Couldn't launch project atlas." */
  heading: string
  /**
   * The checkout to launch in, already chosen (by the branch or clone screens). Without one, a source with
   * checkouts goes through app.hooks.chooseWorktree. Verified again on every attempt, Retry included.
   */
  destination?: WorktreeChoice
} & (
  /** A project of the opening definitions, by ID: from home, or replayed from Edit MRU. */
  | { kind: "project"; projectId: string }
  /** A preset in a directory: a finished draft, or a replayed history entry. */
  | {
      kind: "adhoc"
      presetId: string
      /** Canonical, and literal: never a display text. */
      sourceDir: string
      /** The base name as typed. The launch validates it; a refusal's Back returns to the field. */
      baseName: string
      /** The user chose the layout for this launch, so arriving in the session is a use of it. A replay's was chosen earlier. */
      layoutChosen: boolean
      /** The draft created this directory, with this identity. Launch only in that very directory. */
      created?: DirIdentity
      /** Clone repo: the repository that sourceDir must still hold, as `owner/repo`. */
      repository?: string
      /** The draft's steps, for the screens that follow. See Draft in src/ui/draft.ts. */
      asked?: readonly Step[]
    }
)

/**
 * Called by home and Edit MRU (projects and replays), and by the ad hoc and clone screens once they
 * have a source, a preset and a name.
 *
 * Returns "back" if the user went back from a refusal or from the worktree chooser: show your own screen again. If the
 * request has `asked`, it can be the step to go back to instead: the last one, or one that was clicked in the rail.
 * Otherwise it never returns: a created session ends in app.exit() or app.fail(), a dismissal in app.dismiss().
 */
export async function launch(app: AppApi, request: LaunchRequest): Promise<Back> {
  return launchSession(app, request)
}
