// Create a worktree for a local or a new branch (B31, B32, B39–B41). The screens after the list are in src/ui/branches.ts.
import { listLocalBranches } from "../../git/branches.ts"
import { Refusal } from "../../git/run.ts"
import { createBranchList, gitWork, takeBranch, takeNewBranch } from "../../ui/branches.ts"
import type { BranchListOptions, ListedRepository } from "../../ui/branches.ts"
import type { Back, Draft } from "../../ui/draft.ts"
import { sessionRoots } from "../../worktrees/choices.ts"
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
export async function createWorktree(app: AppApi, draft: CreateWorktreeRequest): Promise<WorktreeChoice | Back> {
  const { source, baseName } = draft
  const roots = sessionRoots(app.snapshot.associations, app.snapshot.running)
  let identity: string | undefined // the first listing's: a repository that takes its place is refused
  let last: BranchListOptions["last"]
  for (;;) {
    const listing = await gitWork(app, `Listing branches of ${source}…`,
      (signal) => listLocalBranches(source, { baseName, roots, signal, ...(identity !== undefined && { identity }) }))
    if (listing instanceof Refusal) return app.fail([`Couldn't list branches of ${source}.`, listing.message])
    identity = listing.identity

    const repository: ListedRepository = { ...draft, scope: "local", listing }
    const chosen = await app.show(createBranchList(app, repository, { names: true, last }))
    if (typeof chosen === "string") return chosen
    const taken = chosen.kind === "new" ? await takeNewBranch(app, repository, chosen.name) : await takeBranch(app, repository, chosen)
    if (taken === "chooser") return "back"
    if (taken !== "back") return taken
    last = chosen
  }
}
