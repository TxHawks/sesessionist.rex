// Choose a checkout of a Git source (B35–B38).
import { verifySelectedCheckout } from "../../git/worktree-create.ts"
import { createWorktreeChooser } from "../../ui/worktree.ts"
import { chooserRows } from "../../worktrees/choices.ts"
import type { EmptySourceSnapshot } from "../../worktrees/choices.ts"
import type { SelectedSnapshot } from "../../git/branches.ts"
import type { Destination } from "../../worktrees/discover.ts"
import type { Back, Draft } from "../../ui/draft.ts"
import type { AppApi } from "../api.ts"

/** The draft's base name is validated, for the `<base> · <checkout>` previews. */
export interface WorktreeRequest extends Draft {
  /** What discover(source) returned, itself and not a copy; empty for a bare repository without checkouts. */
  destinations: Destination[]
}

/** What to launch in. It's bound to the directory that was displayed, so check it again before each launch. */
export type WorktreeChoice =
  /** A checkout: verifySelectedCheckout(source, snapshot), which needs the repository it was bound to, too. */
  | { kind: "checkout"; snapshot: SelectedSnapshot }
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
export async function chooseWorktree(app: AppApi, { destinations, ...draft }: WorktreeRequest): Promise<WorktreeChoice | Back> {
  const { associations, running } = app.snapshot
  const { source, baseName } = draft
  const chooser = createWorktreeChooser(app, draft, chooserRows(destinations, baseName, associations, running, source))
  for (;;) {
    const row = await app.show(chooser)
    if (typeof row === "string") return row
    if (row.kind === "open-directly") return { kind: "source", snapshot: row.snapshot }
    if (row.kind === "create") {
      const created = await app.hooks.createWorktree(app, draft)
      if (created !== "back") return created
    } else if (row.unavailable !== undefined) {
      await app.explain(row.unavailable)
    } else if (row.runningSessionId !== undefined) {
      return app.hooks.switchToRunning(app, {
        sessionId: row.runningSessionId,
        verify: async (signal) => void (await verifySelectedCheckout(source, row.snapshot, { signal })),
      })
    } else {
      return { kind: "checkout", snapshot: row.snapshot }
    }
  }
}
