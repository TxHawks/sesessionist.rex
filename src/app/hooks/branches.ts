// Create a worktree for a local or a new branch (B31, B32, B39–B41).
import type { Back, Draft } from "../../ui/draft.ts"
import type { AppApi } from "../api.ts"
import type { WorktreeChoice } from "./worktree.ts"

/**
 * The draft's source is a bare repository, its container, or a directory in a checkout. Its base name is validated, for the
 * `<base> · <checkout>` previews.
 */
export type CreateWorktreeRequest = Draft

/**
 * Called by the worktree chooser for "Create worktree…" and "Create first worktree…".
 *
 * Returns the checkout to launch in, prepared or already there, "back" to show the chooser again, or the draft's step that
 * was clicked.
 * A checkout that a running session uses goes through app.hooks.switchToRunning, which doesn't return.
 */
export async function createWorktree(app: AppApi, _draft: CreateWorktreeRequest): Promise<WorktreeChoice | Back> {
  await app.explain("Creating a worktree isn't available yet.")
  return "back"
}
