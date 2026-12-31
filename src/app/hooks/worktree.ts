// Choose a checkout of a Git source (B35–B38).
import type { EmptySourceSnapshot } from "../../worktrees/choices.ts"
import type { Destination, DestinationSnapshot } from "../../worktrees/discover.ts"
import type { Back, Draft } from "../../ui/draft.ts"
import type { AppApi } from "../api.ts"

/** The draft's base name is validated, for the `<base> · <checkout>` previews. */
export interface WorktreeRequest extends Draft {
  /** What discover(source) returned, itself and not a copy; empty for a bare repository without checkouts. */
  destinations: Destination[]
}

/** What to launch in. It's bound to the directory that was displayed, so check it again before each launch. */
export type WorktreeChoice =
  /** A checkout: revalidateCheckout(source, snapshot.path, snapshot.branch, snapshot). */
  | { kind: "checkout"; snapshot: DestinationSnapshot }
  /** "Open this folder directly": revalidateEmptySource(source, snapshot.identity). */
  | { kind: "source"; snapshot: EmptySourceSnapshot }

/**
 * Called by the launch flow when discover(source) returns a list, even one with a single checkout: the choice is
 * always explicit. "Create worktree…" goes through app.hooks.createWorktree, and a checkout that a running session
 * uses through app.hooks.switchToRunning, which doesn't return.
 *
 * Returns where to go back to for Esc, or for a click on a step of the draft: no session was requested, and the launch flow
 * returns the same. A checkout that was prepared meanwhile stays.
 */
export async function chooseWorktree(app: AppApi, _request: WorktreeRequest): Promise<WorktreeChoice | Back> {
  await app.explain("Choosing a worktree isn't available yet.")
  return "back"
}
