// Checkout creation for the branch screens (B31, B39, B41).
//
//   createLocalCheckout(source, identity, branch, child)    a listed local branch, at its tip as listed again now
//   createClonedCheckout(source, identity, branch, child)   Clone repo's: a local branch, or a new one tracking origin
//   verifySelectedCheckout(source, snapshot)                recheck a prepared or listed checkout, on every attempt
// Building blocks for named branches (origin.ts):
//   requireComponent       the source's subdirectory must exist in the starting commit (PreflightRefused)
//   withReservedChild      claim the new directory, and clean up an unused claim
//   checkoutBranch         register and fill it at an exact commit, while Git holds the branch's lock
//
// A result is a PreparedCheckout: checkoutChoice(prepared.destination, roots) says whether to launch there or to
// confirm a switch to the session that already runs there, and prepared.snapshot binds that choice.
//
// Failures are Refusals. ChildNameConflict and PreflightRefused (branches.ts) mean that nothing was created. Any
// other one is final: a stale branch, a Git failure or a partial setup must not be retried silently. If Git had
// registered the checkout, the message names the directory left on disk; it's never removed. Creation makes no
// remote contact, runs no hook and no filter program, and records no launch.
//
// Pass an AbortSignal and abort it when the user cancels or the pane closes: that ends Git, releases the branch and
// removes a directory that is still empty. A process that just exits leaves the empty directory behind.
//
// The new directory is claimed first, and Git fills that directory itself, whatever happens to its name. Only
// `worktree add` goes by the name: run inside the directory (as "."), it would name the registry entry "-" instead of
// after the directory. So one gap remains, of the milliseconds between the last check of the name and Git's own
// write. If another process moves our directory away just then, Git registers what the name stands for by now, but
// only if that's an empty directory or nothing at all: it gets a `.git` file, and the registry an entry for the branch
// (`git worktree remove --force` clears both). Creation is then refused with a message that says so, and nothing is
// filled or launched there. Git also cleans up by name: if it fails or is cancelled while it registers, it removes
// what has the name in that moment, as after any failed `worktree add`.
import { spawnSync } from "node:child_process"
import type { BigIntStats } from "node:fs"
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, rmdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { destinationSnapshot, revalidateCheckout } from "../worktrees/discover.ts"
import type { Destination } from "../worktrees/discover.ts"
import {
  ChildNameConflict, HEADS, PreflightRefused, RefChanged, createBranch, creationRow, localRepository,
  localWriteOptions, unusedChild, withLockedRef,
} from "./branches.ts"
import type { SelectedSnapshot } from "./branches.ts"
import { Refusal, gitChecked } from "./run.ts"
import type { GitOptions } from "./run.ts"

export interface PreparedCheckout {
  destination: Destination      // its target is the session root
  snapshot: SelectedSnapshot
}

/**
 * Clone repo's verifiedBare (src/clone/repository.ts): resolves with the source's bare
 * repository if its origin is still the GitHub repository `identity`, else rejects with a Refusal.
 */
export type VerifyBare = (source: string, identity: string, signal?: AbortSignal) => Promise<string>

// --- The new directory ---

/** A directory this process has just created, followed by an open descriptor wherever it's moved. */
export class Reservation {
  readonly path: string
  #fd: number
  #info: BigIntStats

  /** Create path. Git accepts an existing empty directory, so claiming the name ourselves makes a race a conflict. */
  constructor(path: string) {
    this.path = path
    try {
      mkdirSync(path)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new ChildNameConflict(`Path already exists: ${path}`)
      throw new Refusal(`Couldn't create ${path}: ${(error as Error).message}`)
    }
    try {
      this.#fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
    } catch (error) {
      throw new Refusal(`Couldn't open ${path}: ${(error as Error).message}`)
    }
    this.#info = fstatSync(this.#fd, { bigint: true })
  }

  #is(info: BigIntStats | undefined): boolean {
    return info !== undefined && info.dev === this.#info.dev && info.ino === this.#info.ino
  }

  /** Whether path still names this directory. */
  get inPlace(): boolean {
    return this.#is(lstatSync(this.path, { bigint: true, throwIfNoEntry: false }))
  }

  assertInPlace(): void {
    if (!this.inPlace) throw new Refusal(`Prepared checkout was replaced: ${this.path}`)
  }

  /** A path to the directory itself, even after a move. (Node has no fchdir.) Some file systems don't have one. */
  get handle(): string | undefined {
    const handle = process.platform === "darwin" ? `/.vol/${this.#info.dev}/${this.#info.ino}`
      : `/proc/${process.pid}/fd/${this.#fd}`
    try {
      if (this.#is(statSync(handle, { bigint: true }))) return handle
    } catch {
      // Not supported here.
    }
    return undefined
  }

  /** Options that run Git in the directory itself; without a handle, Git refuses to run once `path` is another one. */
  get inside(): Pick<GitOptions, "cwd" | "cwdIdentity"> {
    const { handle } = this
    return handle === undefined ? { cwd: this.path, cwdIdentity: `${this.#info.dev}:${this.#info.ino}` } : { cwd: handle }
  }

  /** Whether Git has made the directory a checkout, as far as it can still be reached. */
  get isCheckout(): boolean {
    const { handle } = this
    try {
      return (handle !== undefined || this.inPlace) &&
        lstatSync(join(handle ?? this.path, ".git"), { throwIfNoEntry: false }) !== undefined
    } catch {
      return false
    }
  }

  /** Where the directory is now, if Git has made it a checkout; else undefined. */
  checkoutLeft(): string | undefined {
    if (!this.isCheckout) return undefined
    const cwd = this.handle ?? this.path
    const { status, stdout } = spawnSync("/bin/pwd", ["-P"], { cwd, encoding: "utf8" })
    return status === 0 ? stdout.replace(/\n$/, "") : this.path
  }

  /** Remove the directory if it's still ours and empty. */
  discard(): void {
    try {
      if (this.inPlace) rmdirSync(this.path)
    } catch {
      // Git already cleaned up, or left files; never remove a populated directory.
    }
  }

  close(): void {
    closeSync(this.#fd)
  }
}

/** Create path and run body with it. On failure, removes the directory unless Git has already used it. */
export async function withReservedChild<T>(path: string, body: (reservation: Reservation) => Promise<T>): Promise<T> {
  const reservation = new Reservation(path)
  try {
    return await body(reservation)
  } catch (error) {
    if (error instanceof Refusal) {
      const left = reservation.checkoutLeft()
      if (left !== undefined) throw new Refusal(`${error.message}\nCheckout worktree left at ${left}`, { cause: error })
    }
    reservation.discard()
    throw error
  } finally {
    reservation.close()
  }
}

// --- Steps ---

/** relative must be a directory in the starting commit. A checkout's own root (".") needs no tracked directory. */
export async function requireComponent(common: string, tip: string, relative: string, branch: string,
                                       signal?: AbortSignal): Promise<void> {
  if (relative === ".") return
  const { stdout } = await gitChecked(["--git-dir=" + common, "--literal-pathspecs", "ls-tree", "-z", tip, "--", relative],
    { signal })
  if (!stdout.startsWith("040000 tree ")) {
    throw new PreflightRefused(`${relative} is not a directory in the starting commit for ${branch}. No worktree created.`)
  }
}

/**
 * Fill the registered, still empty checkout from tip. Git runs inside the reserved directory with its gitfile
 * validated (no discovery in its ancestors), so a directory that takes its name meanwhile isn't touched.
 */
async function populateCheckout(common: string, branch: string, tip: string, reservation: Reservation,
                                signal?: AbortSignal): Promise<void> {
  await revalidateCheckout(common, reservation.path, branch, undefined, signal)
  reservation.assertInPlace()
  const inside = { ...reservation.inside, signal }
  const options = await localWriteOptions("--git-dir=.git", inside)
  await gitChecked([...options, "--git-dir=.git", "--work-tree=.", "read-tree", "-m", "-u", tip], inside)
}

async function preparedCheckout(source: string, branch: string, reservation: Reservation,
                                repository: Pick<SelectedSnapshot, "localRepository" | "cloneRepository">,
                                signal?: AbortSignal): Promise<PreparedCheckout> {
  const destination = await revalidateCheckout(source, reservation.path, branch, undefined, signal)
  reservation.assertInPlace()
  return { destination, snapshot: { ...destinationSnapshot(destination, { bindBranch: true }), ...repository } }
}

/**
 * Record that a new local branch pulls from origin's branch of the same name, leaving origin's URL and refspecs
 * alone. Reversing a custom refspec wouldn't do: several sources may map to one destination.
 */
async function configureTracking(common: string, branch: string, signal?: AbortSignal): Promise<void> {
  try {
    for (const [setting, value] of [["remote", "origin"], ["merge", HEADS + branch]] as const) {
      await gitChecked(["--git-dir=" + common, "config", "--local", "--replace-all", `branch.${branch}.${setting}`, value],
        { signal })
    }
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
    throw new Refusal(`Could not configure branch tracking for ${branch}: ${error.message}`)
  }
}

export interface BranchCheckout {
  source: string
  common: string
  branch: string
  tip: string             // the branch's commit, as just verified or created
  created?: boolean       // by this operation, so it stays behind if the checkout can't be made
  track?: boolean         // record that it pulls from origin
  reservation: Reservation
  repository: Pick<SelectedSnapshot, "localRepository" | "cloneRepository">   // what the snapshot binds
}

/**
 * Check branch out at tip in the reserved directory. Git holds the branch's lock throughout, tracking included: an
 * ordinary `worktree add` would follow a branch that moves. It registers without a checkout, then fills the empty
 * index from the exact commit without overwriting untracked files. Throws RefChanged if the branch isn't at tip.
 */
export async function checkoutBranch(checkout: BranchCheckout, signal?: AbortSignal): Promise<PreparedCheckout> {
  const { source, common, branch, tip, reservation } = checkout
  const gitDir = "--git-dir=" + common
  try {
    return await withLockedRef(common, HEADS + branch, { verify: tip }, async () => {
      const options = await localWriteOptions(gitDir, { signal })
      reservation.assertInPlace()
      await gitChecked([...options, gitDir, "worktree", "add", "--no-checkout", "--no-guess-remote", "--",
        reservation.path, branch], { signal })
      if (!reservation.isCheckout) {   // the gap described at the top
        throw new Refusal(`Prepared checkout was replaced: ${reservation.path}\n` +
          "Git may have registered the directory that took its name.")
      }
      await populateCheckout(common, branch, tip, reservation, signal)
      if (checkout.track) await configureTracking(common, branch, signal)
      return preparedCheckout(source, branch, reservation, checkout.repository, signal)
    }, signal)
  } catch (error) {
    if (!(error instanceof RefChanged) || !checkout.created) throw error
    throw new Refusal(`Branch changed after creation: ${branch}. No checkout prepared.`)
  }
}

// --- Creation ---

/** Create a checkout of a listed local branch in directory child of the repository's container. */
export async function createLocalCheckout(source: string, identity: string, branch: string, child: string,
                                          signal?: AbortSignal): Promise<PreparedCheckout> {
  const repository = await localRepository(source, identity, signal)
  const { container, common, relative } = repository
  const { tip } = await creationRow({ container, common, scope: "local" }, branch, "local", signal)
  await requireComponent(common, tip, relative, branch, signal)
  const path = unusedChild(container, common, child)
  try {
    return await withReservedChild(path, (reservation) => checkoutBranch({ source, common, branch, tip, reservation,
      repository: { localRepository: repository.identity } }, signal))
  } catch (error) {
    if (!(error instanceof RefChanged)) throw error
    throw new PreflightRefused(`Branch changed or could not be locked: ${branch}. No worktree created.`)
  }
}

/**
 * Clone repo's creation: a cached origin branch also becomes a local branch that tracks origin. Everything starts at
 * the commit that the branch has when it's listed again now, wherever origin's ref or the branch goes meanwhile.
 */
export async function createClonedCheckout(source: string, identity: string, branch: string, child: string, opts: {
  verifyBare: VerifyBare
  kind?: "local" | "remote"   // what the selected row was; refuses if that has changed
  signal?: AbortSignal
}): Promise<PreparedCheckout> {
  const { signal } = opts
  const common = await opts.verifyBare(source, identity, signal)
  const { kind, tip } = await creationRow({ container: source, common, scope: "clone" }, branch, opts.kind, signal)
  const path = unusedChild(source, common, child)
  const created = kind === "remote"
  try {
    return await withReservedChild(path, async (reservation) => {
      if (created) await createBranch(common, branch, tip, signal)
      return checkoutBranch({ source, common, branch, tip, created, track: created, reservation,
        repository: { cloneRepository: identity } }, signal)
    })
  } catch (error) {
    if (!(error instanceof RefChanged)) throw error
    throw new Refusal(`Branch changed or could not be locked: ${branch}. No checkout prepared.`)
  }
}

/**
 * Recheck the directory and the repository and branch constraints of the screen that offered it (B37). It also
 * takes the worktree chooser's plain snapshots, so a launch needs only this one check. verifyBare is needed for
 * Clone repo's.
 */
export async function verifySelectedCheckout(source: string, snapshot: SelectedSnapshot, opts: {
  verifyBare?: VerifyBare; signal?: AbortSignal
} = {}): Promise<Destination> {
  if (snapshot.localRepository !== undefined) {
    await localRepository(source, snapshot.localRepository, opts.signal)
  } else if (snapshot.cloneRepository !== undefined) {
    if (!opts.verifyBare) throw new Error("verifyBare is needed to recheck a cloned repository")
    await opts.verifyBare(source, snapshot.cloneRepository, opts.signal)
  }
  return revalidateCheckout(source, snapshot.path, snapshot.branch, snapshot, opts.signal)
}
