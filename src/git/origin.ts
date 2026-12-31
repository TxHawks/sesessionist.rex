// The branch screens' contacts with origin (B29, B40).
//
//   listClonedBranches(source, identity, opts)   Clone repo's branch list, after refreshing origin's branches
//   previewNamedBranch(source, name, opts)       "Enter branch name…": the listed local branch of that name, or a
//                                                proposal for a new one
//   createNamedCheckout(source, identity, proposal, child)   create the proposed branch and its checkout
//
// Clone repo: listClonedBranches never refuses because of origin. If the refresh fails, takes more than 10 seconds
// or needs a newer Git (`fetch --porcelain`, 2.41), the listing has a notice and shows what was fetched before as
// "Last known (cached)". soleUsableRow(notice, rows) in branches.ts is the row to take without showing the list.
//
// Enter branch name: a proposal is for the user to confirm. Creation takes its exact commit, never a ref, however
// long the user takes and whatever moves meanwhile. When origin can't be asked, previewNamedBranch throws an
// OriginCheckFailed: offer Retry (the same call) and Continue offline (with `offline`, which contacts nobody). Any
// other Refusal explains why the name can't be used.
//
// createNamedCheckout fails like createLocalCheckout (worktree-create.ts): ChildNameConflict and PreflightRefused
// mean that nothing was created, and any other Refusal is final. After such a failure the new branch can exist
// without a checkout; it's then an ordinary local branch.
//
// Everything takes an AbortSignal; an aborted call kills Git and its transport and rejects with the signal's reason.
// A process that just exits instead can leave a small private directory in $TMPDIR.
// The only changes before creation are Git's own: fetched objects and refs/remotes/. Nothing is pruned, no local
// branch moves, origin's configuration stays as it is, and no hook runs.
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { basename, join } from "node:path"
import { ORIGIN_FETCH, verifiedBare } from "../clone/repository.ts"
import { registeredCheckouts } from "../worktrees/discover.ts"
import {
  HEADS, ORIGIN, RefChanged, RefUnconfirmed, TRACKING_NOTE, branchRows, checkoutName, createBranch, exactRef, fetchSpecs,
  localRepository, mapRef, noHooks, originMapping, unusedChild, withLockedRef,
} from "./branches.ts"
import type { BranchListing, BranchRow, LocalRepository, Tip } from "./branches.ts"
import { Refusal, gitChecked } from "./run.ts"
import { checkoutBranch, requireComponent, withReservedChild } from "./worktree-create.ts"
import type { PreparedCheckout } from "./worktree-create.ts"

/** For each contact with origin. Checking a named branch that origin has takes two. */
const ORIGIN_TIMEOUT_MS = 10_000

/** Whether origin has the branch is unknown: neither verified nor ruled out. */
export class OriginCheckFailed extends Refusal {
  override name = "OriginCheckFailed"
}

export interface OriginOptions {
  baseName: string                     // the session base name
  roots: ReadonlyMap<string, string>   // sessionRoots (choices.ts) of the running sessions
  timeoutMs?: number                   // for each contact with origin; default 10 seconds
  signal?: AbortSignal
}

// Fetch only what is asked for: no pruning or tags, whatever the user's configuration says, and no mapping of
// origin's own (`--refmap=`), which could write to local branches.
const FETCH = ["fetch", "--no-prune", "--no-prune-tags", "--no-tags", "--no-recurse-submodules",
  "--no-auto-maintenance", "--refmap="]

// --- Clone repo's branches (B29) ---

/** The branches of the cloned repository at source. Refuses only if it isn't GitHub's `identity` any more. */
export async function listClonedBranches(source: string, identity: string, opts: OriginOptions): Promise<BranchListing> {
  const { timeoutMs = ORIGIN_TIMEOUT_MS, signal } = opts
  const common = await verifiedBare(source, identity, signal)
  const fresh = new Set<string>()
  let notice = ""
  try {
    const gitDir = "--git-dir=" + common
    // --verbose includes unchanged refs. The last field of each line is the full local ref.
    const { stdout } = await gitChecked([...await noHooks(gitDir, { signal }), gitDir, ...FETCH, "--porcelain", "--verbose",
      "origin", ORIGIN_FETCH], { timeoutMs, allowTransport: true, signal })
    for (const line of stdout.split("\n")) if (line) fresh.add(line.slice(line.lastIndexOf(" ") + 1))
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
    notice = `Fetch from origin failed: ${error.message.replace(/\.$/, "")}. ` +
      "Showing local branches and last known (cached) origin refs."
  }
  const rows = await branchRows({ container: source, common, scope: "clone", identity, fresh,
    baseName: opts.baseName, roots: opts.roots, signal })
  if (rows.every((row) => row.choice.action === "unavailable")) notice = `${notice} No usable branch refs.`.trim()
  return { container: source, relative: ".", identity, notice, rows }
}

// --- What Git last fetched ---

/** The commits that gitDir's last fetch got from a remote branch `name`; from any remote unless source is given. */
function fetchedCommits(gitDir: string, name: string, source?: string): string[] {
  // FETCH_HEAD records the ref that Git actually fetched, even for an abbreviated source: a line is
  // COMMIT TAB [not-for-merge] TAB branch 'NAME' of URL. Ref names contain no spaces, tabs or newlines.
  const label = Buffer.from(`branch '${name}' of `).toString("latin1")   // latin1 keeps every byte
  const commits: string[] = []
  for (const line of readFileSync(join(gitDir, "FETCH_HEAD"), "latin1").split("\n")) {
    const [, commit, description] = /^([0-9a-f]+)\t[^\t]*\t(.*)$/s.exec(line) ?? []
    if (commit === undefined || !description!.startsWith(label)) continue
    if (source === undefined || description!.slice(label.length) === source) commits.push(commit)
  }
  return commits
}

/** origin's URL as FETCH_HEAD writes it: expanded, without credentials, trailing slashes and .git. In latin1. */
async function originFetchLabel(common: string, signal?: AbortSignal): Promise<string> {
  const { stdoutBytes } = await gitChecked(["--git-dir=" + common, "remote", "get-url", "origin"], { signal })
  return stdoutBytes.toString("latin1").replace(/\n$/, "")
    .replace(/^(.*?:\/\/)[^/]*@/s, "$1")            // scheme://user:password@host/path
    .replace(/^[^:/]*@(?=[^:/]*:(?!\/\/))/, "")     // user@host:path
    .replace(/\/+$/, "").replace(/\.git$/, "")
}

/** Whether a fetch record of origin's branch `name` with this commit is still there. */
async function fetchedFromOrigin(common: string, name: string, commit: string, signal?: AbortSignal): Promise<boolean> {
  const source = await originFetchLabel(common, signal)
  // The tracking refs are shared, but FETCH_HEAD stays in the Git directory of the checkout where fetch ran.
  let checkouts: string[] = []
  try {
    checkouts = readdirSync(join(common, "worktrees")).map((entry) => join(common, "worktrees", entry))
  } catch {
    // No checkouts.
  }
  return [common, ...checkouts].some((gitDir) => {
    try {
      return fetchedCommits(gitDir, name, source).includes(commit)
    } catch {
      return false   // nothing was fetched there
    }
  })
}

/** origin's branch `name` as last fetched, if a ref is evidence of it. */
async function cachedOriginTip(common: string, name: string, specs: string[], mapped: string | null,
                               signal?: AbortSignal): Promise<{ commit: string; trackingNote: string } | null> {
  const mappings = specs.filter((spec) => !spec.startsWith("^")).map((spec) => {
    const [from = "", to = ""] = spec.replace(/^\++/, "").split(":")
    return { from, to }
  })
  // The configured tracking ref first. A conventional one may also have been fetched explicitly, for example by
  // Clone repo into an older bare clone.
  for (const ref of new Set([mapped, originMapping(name, specs, { allowShorthand: true }), ORIGIN + name])) {
    if (!ref?.startsWith("refs/")) continue
    const cached = await exactRef(common, ref, signal)
    if (!cached || cached.reason) continue
    // If another source, or an abbreviated one, can fill this ref, its name proves nothing. Then only the record
    // of an actual fetch does.
    const ambiguous = mappings.some(({ from, to }) => ![null, HEADS + name].includes(mapRef(ref, to, from)))
    if (ambiguous && !await fetchedFromOrigin(common, name, cached.oid, signal)) continue
    return { commit: cached.oid, trackingNote: ref === mapped ? "" : TRACKING_NOTE }
  }
  return null
}

// --- What origin has now ---

/** The commit of origin's branch `name`, fetched just now, or null if origin has no such branch. */
async function freshOriginTip(common: string, name: string, timeoutMs: number, signal?: AbortSignal): Promise<string | null> {
  const ref = HEADS + name
  const contact = { timeoutMs, allowTransport: true, signal }
  let scratch: string | undefined
  try {
    // A relative origin URL is relative to the repository, hence -C.
    const advertised = await gitChecked(["-C", common, "--git-dir=" + common, "ls-remote", "--refs", "origin", ref], contact)
    // Git also lists refs that only end in the pattern, such as refs/heads/x/refs/heads/NAME.
    if (!advertised.stdout.split("\n").some((line) => line.slice(line.indexOf("\t") + 1) === ref)) return null
    // Fetch the branch, not the commit just advertised, in a private Git directory: it shares the repository's
    // objects and configuration, but not FETCH_HEAD with other fetches, and leaves no temporary ref behind.
    const { TMPDIR } = process.env
    scratch = mkdtempSync(join(TMPDIR?.startsWith("/") ? TMPDIR : "/tmp", "rex-sesessionist-fetch-"))
    writeFileSync(join(scratch, "commondir"), common + "\n")
    writeFileSync(join(scratch, "HEAD"), "ref: refs/heads/unborn\n")
    const gitDir = "--git-dir=" + scratch
    const options = await noHooks("--git-dir=" + common, { signal })
    await gitChecked([...options, "-C", common, gitDir, ...FETCH, "origin", ref], contact)
    // If the branch has vanished by now, Git can take refs/heads/refs/heads/NAME instead. Trust only the record.
    const [commit, ...others] = fetchedCommits(scratch, name)
    if (commit === undefined || others.length > 0) throw new Refusal("Fetched ref did not match the advertised branch.")
    return (await gitChecked([gitDir, "rev-parse", "--verify", commit + "^{commit}"], { signal })).stdout.trim()
  } catch (error) {
    const expected = error instanceof Refusal || (error as NodeJS.ErrnoException)?.syscall !== undefined
    if (!expected) throw error
    // Git's own explanation, not even as the cause: it can contain a URL with credentials.
    throw new OriginCheckFailed(`Couldn't check origin for ${name}. The remote branch may exist or may have changed ` +
      "since the last fetch.")
  } finally {
    if (scratch !== undefined) rmSync(scratch, { recursive: true, force: true })
  }
}

/**
 * Store the fetched commit in its tracking ref, unless that has changed since `previous` was read. Returns the
 * tracking note. A ref that can't be stored (a stale topic beside topic/new) is no obstacle: the branch pulls from
 * origin by name. A conflicting ref isn't pruned, and a symbolic one isn't followed.
 */
async function rememberFetchedTip(common: string, ref: string, previous: Tip | null, commit: string, mapped: string | null,
                                  signal?: AbortSignal): Promise<string> {
  try {
    if (previous?.reason) throw new RefChanged(ref)
    const from = previous?.oid ?? "0".repeat(commit.length)
    await withLockedRef(common, ref, { update: commit, from }, async () => null, signal)
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
    const outcome = error instanceof RefUnconfirmed ? error.message : `Could not update ${ref}; existing refs were left alone.`
    return outcome + " Tracking will be configured by name."
  }
  return ref === mapped ? "" : TRACKING_NOTE
}

// --- Named branches (B40) ---

/** A new branch, for the user to confirm. All text is literal: show it through display(). */
export interface NewBranch {
  name: string
  path: string           // its checkout, unless creation is given another directory name than this one's last part
  commit: string         // where it starts: exactly this commit, not whatever `basis` names later
  basis: string          // where that commit comes from, e.g. "origin/topic (last fetched)"
  detail: string         // what will be created, and why
  trackingNote: string   // why plain Git @{upstream} may not resolve, else empty
  track: boolean         // pull from origin's branch of the same name
}

export type NamedBranch =
  | { kind: "listed"; row: BranchRow }       // a local branch: what the branch list offers for it
  | { kind: "new"; proposal: NewBranch }

/** Where a branch that origin doesn't have (or isn't known to have) starts. */
async function localStart(repository: LocalRepository, signal?: AbortSignal): Promise<{ commit: string; basis: string }> {
  const commitOf = async (args: string[], revision: string) =>
    (await gitChecked([...args, "rev-parse", "--verify", revision + "^{commit}"], { signal })).stdout.trim()
  const { common, selectedCheckout } = repository
  if (selectedCheckout !== undefined) {
    return { commit: await commitOf(["-C", selectedCheckout], "HEAD"), basis: "selected checkout " + basename(selectedCheckout) }
  }
  const gitDir = "--git-dir=" + common
  const head = (await gitChecked([gitDir, "symbolic-ref", "HEAD"], { signal })).stdout.replace(/\n$/, "")
  if (!head.startsWith(HEADS)) throw new Refusal("Cannot resolve the default branch.")
  return { commit: await commitOf([gitDir], head), basis: head.slice(HEADS.length) }
}

/**
 * What the exact branch name `name` means for the repository of source, whose listing had `identity`. A local
 * branch wins, and origin isn't contacted for it. Otherwise it's a new branch: at origin's branch of that name if
 * there is one, tracking it, else at the commit of the source's checkout or of the default branch.
 */
export async function previewNamedBranch(source: string, name: string, opts: OriginOptions & {
  identity: string     // LocalRepository.identity, from listLocalBranches
  offline?: boolean    // use origin's branch as last fetched
}): Promise<NamedBranch> {
  const { baseName, roots, offline = false, timeoutMs = ORIGIN_TIMEOUT_MS, signal } = opts
  const repository = await localRepository(source, opts.identity, signal)
  const { container, common } = repository
  const rows = await branchRows({ ...repository, scope: "local", baseName, roots, signal })
  const row = rows.find((candidate) => candidate.name === name)
  if (row) return { kind: "listed", row }

  const gitDir = "--git-dir=" + common
  // This also refuses what Git would expand to another name, such as @{-1}.
  if (name.includes("\0") ||
      (await gitChecked([gitDir, "check-ref-format", "--branch", name], { signal })).stdout !== name + "\n") {
    throw new Refusal("Enter a literal branch name.")
  }
  const branch = { name, path: join(container, checkoutName(name)) }
  const local = async (detail: string): Promise<NamedBranch> =>
    ({ kind: "new", proposal: { ...branch, ...await localStart(repository, signal), detail, trackingNote: "", track: false } })
  const tracking = (commit: string, basis: string, trackingNote: string): NamedBranch =>
    ({ kind: "new", proposal: { ...branch, commit, basis, detail: "Create local tracking branch.", trackingNote, track: true } })

  const remotes = (await gitChecked([gitDir, "remote"], { signal })).stdout.split("\n")
  if (!remotes.includes("origin")) return local("No origin configured; creating a local branch.")
  const specs = await fetchSpecs(common, signal)
  const mapped = originMapping(name, specs)
  if (offline) {
    const cached = await cachedOriginTip(common, name, specs, mapped, signal)
    if (cached) return tracking(cached.commit, `origin/${name} (last fetched)`, cached.trackingNote)
    return local("Continuing offline with no last fetched tip; creating a local branch.")
  }
  // A custom mapping to anything but a tracking ref (a mirror's local branches) isn't a place to store it.
  const ref = mapped?.startsWith("refs/remotes/") ? mapped : ORIGIN + name
  const previous = await exactRef(common, ref, signal)
  const commit = await freshOriginTip(common, name, timeoutMs, signal)
  if (commit === null) return local("No exact branch on origin; creating a local branch.")
  return tracking(commit, "origin/" + name, await rememberFetchedTip(common, ref, previous, commit, mapped, signal))
}

/** Create the confirmed branch at its commit, and its checkout in directory child of the repository's container. */
export async function createNamedCheckout(source: string, identity: string, proposal: NewBranch, child: string,
                                          signal?: AbortSignal): Promise<PreparedCheckout> {
  const { name, commit } = proposal
  const repository = await localRepository(source, identity, signal)
  const { container, common, relative } = repository
  await requireComponent(common, commit, relative, name, signal)
  // An unborn checkout's branch has no ref yet, so creating the ref would succeed and change that checkout.
  if ((await registeredCheckouts(common, signal)).some((checkout) => checkout.branch === name)) {
    throw new Refusal(`A checkout is already registered for ${name}`)
  }
  const path = unusedChild(container, common, child)
  return withReservedChild(path, async (reservation) => {
    await createBranch(common, name, commit, signal)
    return checkoutBranch({ source, common, branch: name, tip: commit, created: true, track: proposal.track, reservation,
      repository: { localRepository: repository.identity } }, signal)
  })
}
