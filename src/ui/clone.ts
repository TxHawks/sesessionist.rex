// Clone repo's screens once its folder is chosen (B26–B31). The draft before them is in src/app/hooks/clone.ts.
//
//   openDestination(app, address, destination)   use the repository that's there already, or clone into a new one
//   chooseCheckout(app, clone)                   refresh a new clone's branches, and take one's checkout
//
// Both return "back" for the folder screen, and the second one the draft's step that was clicked, too. A finished clone and
// its checkouts stay on disk then, as they do after a cancellation or a failure (B33): at the same destination, the next
// Enter finds a repository that already exists.
import type { AppApi } from "../app/api.ts"
import type { WorktreeChoice } from "../app/hooks/worktree.ts"
import { inspectDestination, prepareClone } from "../clone/repository.ts"
import type { CloneAddress } from "../clone/repository.ts"
import { soleUsableRow } from "../git/branches.ts"
import { listClonedBranches } from "../git/origin.ts"
import { Refusal } from "../git/run.ts"
import { displayPath } from "../launch/paths.ts"
import { sessionRoots } from "../worktrees/choices.ts"
import { createBranchList, gitWork, takeBranch } from "./branches.ts"
import type { BranchListOptions, ListedRepository } from "./branches.ts"
import { createConfirm } from "./confirm.ts"
import type { Back, Draft } from "./draft.ts"

const SSH_HINT = "For access or host verification errors, check your GitHub SSH setup outside the launcher."

export interface OpenedRepository {
  /** Its canonical directory: a container, or a bare repository itself. */
  source: string
  /** Cloned just now, so choose a branch. Otherwise it was there, and the user chose to launch in the directory itself. */
  cloned: boolean
}

/** `destination` is an absolute path. If it's occupied, it's only ever used if it's this very repository, and by choice. */
export async function openDestination(app: AppApi, address: CloneAddress, destination: string): Promise<OpenedRepository | "back"> {
  const found = await gitWork(app, `Checking ${displayPath(destination)}…`,
    (signal) => inspectDestination(address.identity, destination, app.context.home, signal))
  if (found instanceof Refusal) {
    await app.explain(found.message, "Choose another destination.")
    return "back"
  }
  const { source, action } = found
  if (action === "clone") {
    await clone(app, address, source)
    return { source, cloned: true }
  }
  const choice = await app.show(createConfirm(["Repository already exists", displayPath(source)],
    [{ value: "use", label: "Use this folder" }, { value: "back", label: "Go back" }]))
  return choice === "use" ? { source, cloned: false } : "back"
}

/**
 * Returns once the clone is at `source`. Ctrl-C and a failure end the launcher, after the unfinished clone was removed.
 * A temporary directory that couldn't be removed, or verified as the launcher's own, stays; the refusal says where.
 */
async function clone(app: AppApi, { identity, ssh }: CloneAddress, source: string): Promise<void> {
  const refusals: Refusal[] = []
  const waited = await app.wait({
    hint: `Cloning ${ssh}`,
    delayMs: 0,
    unwinds: true,
    task: (signal) => prepareClone(identity, source, signal).catch((error: unknown) => {
      if (!(error instanceof Refusal)) throw error
      refusals.push(error)
    }),
  })
  const [refusal] = refusals
  if (refusal !== undefined) {
    // Even a finished or a cancelled clone is refused if its temporary directory couldn't be removed. The message says so.
    const finished = refusal.message.startsWith(`Cloned to ${displayPath(source)}.`)
    return app.fail(finished || waited.dismissed ? [refusal.message] : [`Couldn't clone ${ssh}.`, refusal.message, SSH_HINT])
  }
  if (waited.dismissed) return app.dismiss()
}

/** The checkout to launch in, reused or created. The only usable branch is taken unasked, unless there's something to read. */
export async function chooseCheckout(app: AppApi, draft: Draft & { repository: string }): Promise<WorktreeChoice | Back> {
  const { source, repository: identity, baseName } = draft
  const roots = sessionRoots(app.snapshot.associations, app.snapshot.running)
  let last: BranchListOptions["last"]
  for (;;) {
    const listing = await gitWork(app, `Fetching ${identity} from origin… (up to 10 seconds)`,
      (signal) => listClonedBranches(source, identity, { baseName, roots, signal }), { announced: true })
    if (listing instanceof Refusal) return app.fail([`Couldn't list branches of ${source}.`, listing.message])

    const sole = soleUsableRow(listing.notice, listing.rows)
    const repository: ListedRepository = { ...draft, scope: "clone", listing }
    const row = sole ?? await app.show(createBranchList(app, repository, { last }))
    if (typeof row === "string") return row
    const taken = await takeBranch(app, repository, row)
    if (taken !== "back" && taken !== "chooser") return taken
    if (sole) return "back" // there was no list to go back to
    last = row
  }
}
