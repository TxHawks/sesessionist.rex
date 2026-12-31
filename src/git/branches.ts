// Branch listing and ref helpers shared by worktree creation
// (B29 rows, B31 directory names, B39, B41).
//
// For the branch screens:
//   listLocalBranches(source, opts)       "Create worktree…": the local branches of the source's repository
//   branchRows(opts)                      the rows themselves; with scope "clone" also the cached origin branches
//   soleUsableRow(notice, rows)           Clone repo's automatic choice
// For creation (worktree-create.ts) and origin checks (origin.ts):
//   localRepository(source, expected?)    where new checkouts go, and the identity later steps recheck
//   creationRow(…)                        the branch's row again, right before creating its checkout
//   checkoutName(branch)                  the new checkout's directory name
//   unusedChild(container, common, child) the new checkout's path, or a ChildNameConflict
//   fetchSpecs, originMapping, mapRef     which local ref origin's configuration stores a branch in
//   exactRef(common, ref)                 one direct ref, and whether its commit is available locally
//   createBranch(common, name, commit)    a new local branch, only if nothing has its name
//   withLockedRef(common, ref, …)         hold Git's lock on a ref with an expected value while body runs
//   noHooks(gitDir)                       options that keep hooks from running: for every command that can write
//                                         refs, a fetch and a clone included
//   localWriteOptions(gitDir)             the same for one that also writes files: no filter programs either
//
// Nothing here contacts a remote, and only createBranch and withLockedRef change anything.
//
// Refusals a caller handles differently (all are Refusals, whose message is for the user):
//   ChildNameConflict   nothing was created; another directory name can resolve it
//   PreflightRefused    nothing was created; go back to the worktree chooser (exit 4)
//   RefChanged          the ref isn't what was expected, or couldn't be locked; nothing was committed
//   RefUnconfirmed      Git didn't confirm a change that it was told to commit, and the ref couldn't be read
// Everything takes an optional AbortSignal; an aborted call rejects with the signal's reason.
import { isUtf8 } from "node:buffer"
import { lstatSync } from "node:fs"
import { basename, join } from "node:path"
import { finalSessionName, foldCase } from "../launch/fields.ts"
import { checkoutChoice } from "../worktrees/choices.ts"
import type { Choice } from "../worktrees/choices.ts"
import {
  checkoutContainer, destination, destinationSnapshot, directoryIdentity, registeredCheckouts, worktreeSource,
} from "../worktrees/discover.ts"
import type { Checkout, DestinationSnapshot } from "../worktrees/discover.ts"
import { CONFIG_ENV, Refusal, display, gitChecked, gitDialog } from "./run.ts"
import type { GitOptions } from "./run.ts"

export const HEADS = "refs/heads/"
export const ORIGIN = "refs/remotes/origin/"
export const TRACKING_NOTE = "Origin's fetch configuration stays unchanged. It does not map this branch to its " +
  "origin ref, so plain Git @{upstream} may not resolve."

export class ChildNameConflict extends Refusal {
  override name = "ChildNameConflict"
}

export class PreflightRefused extends Refusal {
  override name = "PreflightRefused"
}

export class RefChanged extends Refusal {
  override name = "RefChanged"
}

export class RefUnconfirmed extends Refusal {
  override name = "RefUnconfirmed"
}

// --- Refs ---

export interface Tip {
  oid: string
  date: number     // commit time, Unix seconds; 0 if unknown
  subject?: string // the commit's; absent if unknown
  reason: string   // why the ref can't be used as a branch; empty if it can
}

export interface BranchTips {
  local: Map<string, Tip>    // by branch name, without refs/heads/
  remote: Map<string, Tip>   // origin's branches as last fetched, without refs/remotes/origin/
  defaultBranch: string      // origin/HEAD's branch, else the bare repository's HEAD; empty if neither
}

/** Local branch tips and, unless localOnly, the cached origin ones. */
export async function branchTips(common: string, opts: { localOnly?: boolean; signal?: AbortSignal } = {}):
    Promise<BranchTips> {
  const gitDir = "--git-dir=" + common
  const { stdoutBytes } = await gitChecked([gitDir, "for-each-ref",
    "--format=%(refname)%00%(symref)%00%(objecttype)%00%(objectname)%00%(committerdate:unix)%00%(contents:subject)",
    HEADS, ...(opts.localOnly ? [] : [ORIGIN])], { signal: opts.signal })
  const local = new Map<string, Tip>()
  const remote = new Map<string, Tip>()
  let defaultBranch = ""
  for (const line of stdoutBytes.toString("latin1").split("\n")) {   // latin1 keeps every byte
    if (!line) continue
    const [rawRef, rawSymref, type, oid, date, subject] = line.split("\0") as [string, string, string, string, string, string]
    const refBytes = Buffer.from(rawRef, "latin1")
    const ref = refBytes.toString("utf8")
    if (ref === ORIGIN + "HEAD" && rawSymref) {
      const target = Buffer.from(rawSymref, "latin1").toString("utf8")
      if (target.startsWith(ORIGIN)) defaultBranch = target.slice(ORIGIN.length)
      continue   // origin/HEAD is an alias, not another branch
    }
    const isLocal = ref.startsWith(HEADS)
    const name = ref.slice((isLocal ? HEADS : ORIGIN).length)
    let reason = ""
    if (rawSymref) reason = "Symbolic ref, not an independent branch."
    else if (type !== "commit") reason = "Ref does not point to a commit."
    else if (name === "HEAD" || name.startsWith("-")) reason = "Not a usable checkout branch name."
    else if (!isUtf8(refBytes)) reason = "Its name is not valid UTF-8."   // couldn't be passed to Git exactly
    ;(isLocal ? local : remote).set(name,
      { oid, date: Number(date) || 0, subject: Buffer.from(subject, "latin1").toString("utf8"), reason })
  }
  if (!defaultBranch) {
    try {
      const head = (await gitChecked([gitDir, "symbolic-ref", "--quiet", "HEAD"], { signal: opts.signal })).stdout
      if (head.startsWith(HEADS)) defaultBranch = head.slice(HEADS.length).replace(/\n$/, "")
    } catch (error) {
      if (!(error instanceof Refusal)) throw error   // a Refusal: detached HEAD
    }
  }
  return { local, remote, defaultBranch }
}

/**
 * The direct ref at exactly this path, or null. It's read independently of its object: in a partial clone a
 * missing commit is no evidence about origin, nor a reason to skip checking it. `reason` says that the ref is
 * symbolic or its commit isn't available locally.
 */
export async function exactRef(common: string, ref: string, signal?: AbortSignal): Promise<Tip | null> {
  const gitDir = "--git-dir=" + common
  const listed = await gitChecked([gitDir, "for-each-ref", "--format=%(refname)%00%(symref)%00%(objectname)", ref],
    { signal })
  for (const line of listed.stdout.split("\n")) {
    const [path, symref, oid] = line.split("\0")
    if (path !== ref || oid === undefined) continue   // ref also matches everything below ref/
    if (!symref) {
      try {
        const type = (await gitChecked([gitDir, "cat-file", "-t", oid], { signal })).stdout
        if (type === "commit\n") return { oid, date: 0, reason: "" }
      } catch (error) {
        if (!(error instanceof Refusal)) throw error   // a Refusal: the object isn't here
      }
    }
    return { oid, date: 0, reason: "not an independent, locally available commit ref" }
  }
  return null
}

/** origin's fetch refspecs, in order; none if they are absent (usual for older bare clones) or unreadable. */
export async function fetchSpecs(common: string, signal?: AbortSignal): Promise<string[]> {
  try {
    const { stdout } = await gitChecked(["--git-dir=" + common, "config", "--null", "--get-all", "remote.origin.fetch"],
      { signal })
    return stdout.split("\0").slice(0, -1)
  } catch (error) {
    if (error instanceof Refusal) return []
    throw error
  }
}

/** ref through one side of a refspec to the other (`*` matches any text), or null if pattern doesn't match. */
export function mapRef(ref: string, pattern: string, replacement: string): string | null {
  const star = pattern.indexOf("*")
  if (star < 0) return ref === pattern ? replacement : null
  const prefix = pattern.slice(0, star)
  const suffix = pattern.slice(star + 1)
  if (ref.length < prefix.length + suffix.length || !ref.startsWith(prefix) || !ref.endsWith(suffix)) return null
  return replacement.replaceAll("*", () => ref.slice(prefix.length, ref.length - suffix.length))
}

/**
 * The ref that these fetch refspecs store origin's branch `name` in, or null. Git's upstream lookup compares
 * full refs, takes the first match and honours exclusions. With allowShorthand, a literal source can also
 * name the branch as `name` or `heads/name`, as `git fetch` accepts.
 */
export function originMapping(name: string, specs: string[], opts: { allowShorthand?: boolean } = {}): string | null {
  const head = HEADS + name
  let mapped: string | null = null
  for (const spec of specs) {
    const refs = spec.replace(/^[+^]+/, "")
    const colon = refs.indexOf(":")
    let from = colon < 0 ? refs : refs.slice(0, colon)
    const to = colon < 0 ? "" : refs.slice(colon + 1)
    if (opts.allowShorthand && (from === name || from === "heads/" + name) && !from.startsWith("refs/")) from = head
    const stored = mapRef(head, from, to)
    if (stored === null) continue
    if (spec.startsWith("^")) return null
    if (stored) mapped ??= stored
  }
  return mapped
}

/** Git's name order. JavaScript's own compares UTF-16 units, which puts U+1F600 before U+FF5E. */
function byCodePoint(a: string, b: string): number {
  return Buffer.compare(Buffer.from(a), Buffer.from(b))
}

/** For each directory a branch name lies in, the first branch there: Git can't store both topic and topic/one. */
function branchDirectories(names: Iterable<string>): Map<string, string> {
  const directories = new Map<string, string>()
  for (const name of [...names].sort(byCodePoint)) {
    for (let slash = name.indexOf("/"); slash >= 0; slash = name.indexOf("/", slash + 1)) {
      const directory = name.slice(0, slash)
      if (!directories.has(directory)) directories.set(directory, name)
    }
  }
  return directories
}

/** The local branch that keeps Git from creating local branch `name`, or undefined. */
function refConflict(name: string, local: ReadonlyMap<string, Tip>, directories: ReadonlyMap<string, string>) {
  for (let slash = name.indexOf("/"); slash >= 0; slash = name.indexOf("/", slash + 1)) {
    if (local.has(name.slice(0, slash))) return name.slice(0, slash)
  }
  return directories.get(name)
}

// --- New checkout directories (B31) ---

/** The name of the directory for a branch's new checkout, unless another one is chosen. */
export const checkoutName = (branch: string): string => branch.replaceAll("/", "-")

// Names inside a bare repository that Git uses, or may need later. In particular, `worktree add` can put a
// checkout inside its own registry if asked for a first checkout named "worktrees".
const GIT_CHILDREN = new Set(`
  branches common commondir config config.worktree description gitdir HEAD hooks index info
  logs modules objects packed-refs packed-refs.new refs reftable remotes shallow worktrees
  fsmonitor--daemon fsmonitor--daemon.ipc gc.log gc.pid git-daemon-export-ok lost-found rr-cache svn
  rebase-apply rebase-merge sequencer AUTO_MERGE CHECKOUT_AUTOSTASH_HEAD
  BISECT_ANCESTORS_OK BISECT_EXPECTED_REV BISECT_FIRST_PARENT BISECT_HEAD BISECT_LOG BISECT_NAMES
  BISECT_RESET_WHEN_FOUND BISECT_RUN BISECT_START BISECT_TERMS
  CHERRY_PICK_HEAD FETCH_HEAD MERGE_AUTOSTASH MERGE_HEAD ORIG_HEAD REBASE_HEAD REVERT_HEAD
  ADD_EDIT.patch COMMIT_EDITMSG EDIT_DESCRIPTION MERGE_MODE MERGE_MSG MERGE_RR NOTES_EDITMSG
  NOTES_MERGE_PARTIAL NOTES_MERGE_REF NOTES_MERGE_WORKTREE SQUASH_MSG TAG_EDITMSG
`.toLowerCase().trim().split(/\s+/))

// Format characters that HFS+ ignores in name comparisons, as in Git's own check for .git. APFS also has
// non-ASCII case aliases (the Kelvin sign for k, the long s for s); foldCase covers those.
const HFS_IGNORABLE = /[\u200c-\u200f\u202a-\u202e\u206a-\u206f\ufeff]/g

/** The path of a new checkout directory in container. Throws a ChildNameConflict if the name can't be used. */
export function unusedChild(container: string, common: string, child: string): string {
  if (child === "" || child === "." || child === ".." || /[/\0]/.test(child)) {
    throw new ChildNameConflict("Enter one unused child directory name (not a path).")
  }
  const folded = foldCase(child).replace(HFS_IGNORABLE, "")
  if (folded === ".git" || (container === common &&
      (GIT_CHILDREN.has(folded) || folded.endsWith(".lock") || folded.startsWith("sharedindex.")))) {
    throw new ChildNameConflict(`Directory name reserved for Git: ${child}`)
  }
  const path = join(container, child)
  try {
    lstatSync(path)   // a broken symlink also occupies the name
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return path
    throw new Refusal(`Couldn't check ${path}: ${(error as Error).message}`)
  }
  throw new ChildNameConflict(`Path already exists: ${path}`)
}

// --- The source's repository ---

export interface LocalRepository {
  container: string          // where new checkouts go
  common: string             // the bare repository
  identity: string           // binds a branch choice to these directories; ephemeral, never saved
  selectedCheckout?: string  // the checkout containing the source
  relative: string           // the source inside selectedCheckout; "." otherwise
}

/** The bare repository of a source; refuses if it's no longer the one that `expected` identifies. */
export async function localRepository(source: string, expected?: string, signal?: AbortSignal): Promise<LocalRepository> {
  const context = await worktreeSource(source, signal)
  if (context === null) throw new Refusal(`Source no longer identifies a bare repository: ${source}`)
  const { common, relative, selectedCheckout } = context
  const container = await checkoutContainer(context, signal)
  const bound = [container, common, ...(selectedCheckout === undefined ? [] : [selectedCheckout, source])]
  const identity = bound.map(directoryIdentity).join("/")
  if (expected !== undefined && identity !== expected) {
    throw new Refusal(`Repository changed since branch selection: ${source}`)
  }
  return { container, common, identity, relative, ...(selectedCheckout === undefined ? {} : { selectedCheckout }) }
}

// --- Branch rows ---

/** A checkout offered by a branch screen. verifySelectedCheckout (worktree-create.ts) rechecks all of it. */
export interface SelectedSnapshot extends DestinationSnapshot {
  localRepository?: string   // LocalRepository.identity
  cloneRepository?: string   // the GitHub identity, owner/repo
}

export type BranchChoice = Choice | { action: "create"; label: string }

/**
 * One branch. name, path, target and subject are literal: show them through display(). detail, sessionName, and the
 * choice's label and explanation are display text. choice says what Enter does; launch and switch bind snapshot.
 */
export interface BranchRow {
  name: string
  kind: "local" | "remote"   // remote: only origin has it
  path: string               // its checkout, or where creating one would put it
  target: string             // the session root there
  tip: string                // the commit
  date: number               // when it was made, Unix seconds; 0 if unknown
  subject: string            // its message's
  detail: string             // notes
  trackingNote: string       // why plain Git @{upstream} may not resolve, else empty
  sessionName: string        // the final name of a session launched there
  choice: BranchChoice
  snapshot?: SelectedSnapshot
}

export interface BranchListing {
  container: string  // where new checkouts go
  relative: string   // where a session starts in one: the source's subdirectory in its checkout, else "."
  identity: string   // what creation rechecks: LocalRepository.identity, or the GitHub identity
  notice: string     // why nothing is listed or the refresh failed, else empty
  rows: BranchRow[]
}

export interface BranchRowsOptions {
  container: string                      // where new checkouts go
  common: string
  scope: "local" | "clone"               // local: local branches only; clone: also origin's cached ones
  identity: string                       // bound in the snapshots
  baseName: string                       // the session base name
  roots: ReadonlyMap<string, string>     // sessionRoots (choices.ts) of the running sessions
  relative?: string                      // the source's subdirectory in its checkout; default "."
  fresh?: ReadonlySet<string>            // the full origin refs that a refresh has just confirmed
  signal?: AbortSignal
}

function checkoutsByBranch(checkouts: Checkout[]) {
  const byBranch = new Map<string, Checkout>()
  const several = new Set<string>()
  for (const checkout of checkouts) {
    if (checkout.branch === undefined) continue
    const known = byBranch.get(checkout.branch)
    if (known) several.add(checkout.branch)
    // Even a stale or locked registration can keep Git from creating another checkout on this branch.
    // Prefer an eligible one if there are several.
    if (!known?.usable) byBranch.set(checkout.branch, checkout)
  }
  return { byBranch, several }
}

/** One row per branch name: the default branch, then the newest first, then by name. A local branch wins. */
export async function branchRows(opts: BranchRowsOptions): Promise<BranchRow[]> {
  const { container, common, relative = ".", signal } = opts
  const localOnly = opts.scope === "local"
  const { local, remote, defaultBranch } = await branchTips(common, { localOnly, signal })
  const { byBranch, several } = checkoutsByBranch(await registeredCheckouts(common, signal))
  const tips = new Map([...remote, ...local])   // a diverged local branch always wins
  const specs = [...remote.keys()].some((name) => !local.has(name)) ? await fetchSpecs(common, signal) : []
  const directories = branchDirectories(local.keys())
  const ordered = [...tips].sort(([a, tipA], [b, tipB]) =>
    Number(b === defaultBranch) - Number(a === defaultBranch) || tipB.date - tipA.date || byCodePoint(a, b))

  return ordered.map(([name, tip]): BranchRow => {
    const remoteOnly = !local.has(name)
    const notes = name === defaultBranch ? ["Default branch"] : []
    const cached = remote.get(name)
    if (cached) {
      const label = (opts.fresh?.has(ORIGIN + name) ? "" : "Last known (cached) ") + "origin/" + name
      notes.push(!remoteOnly && tip.oid !== cached.oid
        ? `Local tip differs from ${label}; keeping local branch as-is` : label)
    } else {
      notes.push("Local branch")
    }

    const checkout = byBranch.get(name)
    const path = checkout && !(localOnly && several.has(name)) ? checkout.path : join(container, checkoutName(name))
    let existing: Checkout | undefined
    let unavailable = ""
    if (localOnly && several.has(name)) {
      unavailable = "Multiple checkouts are registered on this branch. Choose a checkout by path instead."
    } else if (checkout) {
      if (checkout.usable && !remoteOnly) existing = checkout
      else unavailable = checkout.reason ?? "Branch already has an unborn checkout"
    } else if (tip.reason) {
      unavailable = tip.reason
    } else if (remoteOnly) {
      const conflict = refConflict(name, local, directories)
      if (conflict !== undefined) unavailable = `Local branch name conflicts with ${conflict}`
    }

    if (unavailable) {
      notes.push(unavailable)
    } else if (existing) {
      notes.push(`has a worktree${existing.notes}`)
    } else {
      if (remoteOnly) notes.push("Create local tracking branch")
      try {
        unusedChild(container, common, basename(path))
      } catch (error) {
        if (!(error instanceof Refusal)) throw error
        notes.push(`${error.message}; edit the directory name`)
      }
    }

    const detail = display(notes.join(" · "))
    const row = {
      name, path, detail, kind: remoteOnly ? "remote" as const : "local" as const, tip: tip.oid, date: tip.date,
      subject: tip.subject ?? "",
      target: join(path, relative),
      trackingNote: remoteOnly && originMapping(name, specs) !== ORIGIN + name ? TRACKING_NOTE : "",
      sessionName: display(finalSessionName(opts.baseName, basename(path)).trim()),
    }
    if (unavailable) return { ...row, choice: checkoutChoice({ path, target: row.target, reason: detail }, opts.roots) }
    if (!existing) return { ...row, choice: { action: "create", label: "Create worktree…" } }

    // An existing checkout matches running sessions like the worktree chooser's rows.
    const dest = destination(existing, relative)
    const choice = checkoutChoice(dest, opts.roots)
    const bound = { ...row, target: dest.target,
      choice: choice.action === "launch" ? { ...choice, label: "Use existing worktree" } : choice }
    if (choice.action === "unavailable") return bound
    return { ...bound, snapshot: { ...destinationSnapshot(dest, { bindBranch: true }),
      [localOnly ? "localRepository" : "cloneRepository"]: opts.identity } }
  })
}

/** Clone repo's automatic choice: its only usable branch, unless a notice or a tracking note needs to be seen. */
export function soleUsableRow(notice: string, rows: BranchRow[]): BranchRow | undefined {
  const usable = rows.filter((row) => row.choice.action !== "unavailable")
  return !notice && usable.length === 1 && !usable[0]!.trackingNote ? usable[0] : undefined
}

/**
 * The chooser's "Create worktree…" list. Local only: it never contacts origin. Leave `identity` out the first
 * time; pass the listing's own afterwards, so a replaced repository is refused. A typed branch name that is
 * listed takes its row (rows.find by exact name).
 */
export async function listLocalBranches(source: string, opts: {
  baseName: string; roots: ReadonlyMap<string, string>; identity?: string; signal?: AbortSignal
}): Promise<BranchListing> {
  const { container, common, identity, relative } = await localRepository(source, opts.identity, opts.signal)
  const rows = await branchRows({ container, common, identity, relative, scope: "local",
    baseName: opts.baseName, roots: opts.roots, signal: opts.signal })
  return { container, relative, identity, rows, notice: rows.length > 0 ? "" : "No existing local branches." }
}

/** The branch's current row, which must still offer creation, and still be local or remote if `kind` is given. */
export async function creationRow(at: { container: string; common: string; scope: "local" | "clone" }, name: string,
                                  kind?: "local" | "remote", signal?: AbortSignal): Promise<BranchRow> {
  const rows = await branchRows({ ...at, identity: "", baseName: "", roots: new Map(), signal })
  const row = rows.find((candidate) => candidate.name === name)
  if (!row) throw new Refusal(`Branch no longer exists: ${name}`)
  if (kind !== undefined && row.kind !== kind) {
    throw new Refusal(`Branch changed since selection: ${name} is now ${row.kind}`)
  }
  if (row.choice.action !== "create") throw new Refusal(`Cannot create this checkout: ${row.detail} · ${row.path}`)
  return row
}

// --- Local writes (B41) ---

type WriteOptions = Pick<GitOptions, "cwd" | "cwdIdentity" | "signal">

/** The configuration in effect, by key in latin1, which keeps every byte. Later entries replace inherited ones. */
async function configuration(gitDir: string | undefined, opts: WriteOptions): Promise<Map<string, string>> {
  const at = gitDir === undefined ? [] : [gitDir]
  const { stdoutBytes } = await gitChecked([...at, "config", "--null", "--list"], opts)
  return new Map(stdoutBytes.toString("latin1").split("\0").map((entry) => {
    const end = entry.indexOf("\n")
    return end < 0 ? [entry, ""] : [entry.slice(0, end), entry.slice(end + 1)]
  }))
}

/** Options that set these settings of every `kind.NAME` section that `needs` one for one of its settings. */
function overrides(config: ReadonlyMap<string, string>, kind: "hook" | "filter",
                   needs: (setting: string, value: string) => boolean,
                   settings: Record<string, keyof typeof CONFIG_ENV>): string[] {
  const options = new Set<string>()
  for (const [rawKey, value] of config) {
    const bytes = Buffer.from(rawKey, "latin1")
    const key = bytes.toString("utf8")
    const section = key.slice(0, key.lastIndexOf("."))
    if (!section.startsWith(kind + ".") || !needs(key.slice(section.length + 1), value)) continue
    // An override has to name the key exactly.
    if (!isUtf8(bytes)) throw new Refusal(`Can't disable a Git ${kind} whose name is not valid UTF-8.`)
    for (const [setting, name] of Object.entries(settings)) options.add(`--config-env=${section}.${setting}=${CONFIG_ENV[name]}`)
  }
  return [...options].sort()
}

function hookless(config: ReadonlyMap<string, string>): string[] {
  return ["-c", "core.hooksPath=/dev/null", ...overrides(config, "hook", (setting) => setting === "event", { enabled: "false" })]
}

/**
 * Options that keep a Git command from running hooks, whether they're files (in the repository, from a template or a
 * core.hooksPath) or configured. Every command that can write refs takes them; Git's transport restrictions don't
 * govern hooks, and the transports don't need them. Without gitDir, a --git-dir option, only the user's and the
 * system's configuration counts: for a repository that doesn't exist yet.
 */
export async function noHooks(gitDir?: string, opts: WriteOptions = {}): Promise<string[]> {
  return hookless(await configuration(gitDir, opts))
}

/**
 * Options for a Git command that writes an index or files: no hooks, and Git, which resolves the attributes itself,
 * fails on any smudge or process filter that it actually needs, instead of starting it or writing raw pointers.
 * gitDir is a --git-dir option; cwd is where it's resolved.
 */
export async function localWriteOptions(gitDir: string, opts: WriteOptions = {}): Promise<string[]> {
  const config = await configuration(gitDir, opts)
  return [...hookless(config), "-c", "core.fsmonitor=false", "-c", "submodule.recurse=false",
    ...overrides(config, "filter", (setting, value) => (setting === "smudge" || setting === "process") && value !== "",
      { process: "empty", smudge: "empty", required: "true" })]
}

/**
 * Create local branch `name` at commit. Refuses if anything has the name. (`worktree add -b` can follow a dangling
 * symbolic ref that took it, and create its target instead.)
 */
export async function createBranch(common: string, name: string, commit: string, signal?: AbortSignal): Promise<void> {
  const gitDir = "--git-dir=" + common
  await gitChecked([...await noHooks(gitDir, { signal }), gitDir, "update-ref", "--no-deref", HEADS + name, commit,
    "0".repeat(commit.length)], { signal })
}

// Git itself waits at most a second for a lock (core.packedRefsTimeout). These only end a wait for a stalled Git.
const REPLY_MS = 30_000
const CANCELLED_REPLY_MS = 1000

/**
 * Run body while Git holds its lock on a direct ref, then commit the ref change: `verify` leaves the ref at
 * that commit; `update` moves it `from` a commit (all zeros: it must not exist). Throws RefChanged, without
 * running body, if the ref isn't what was expected, is symbolic (even with the same commit) or is locked.
 * If body fails, or the signal aborts before the commit, nothing is committed. Whatever happens, Git is gone and the
 * lock released when this settles; the end of this process releases it too.
 *
 * An abort doesn't interrupt a commit: it only shortens the wait for Git's reply. If that's missing, the change may
 * have been made all the same, so the ref decides.
 */
export async function withLockedRef<T>(common: string, ref: string, change: { verify: string } | { update: string; from: string },
                                       body: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  const gitDir = "--git-dir=" + common
  const options = await noHooks(gitDir, { signal })
  signal?.throwIfAborted()
  const transaction = gitDialog([...options, gitDir, "update-ref", "--no-deref", "--stdin", "-z"])
  const refused = () => new RefChanged(`Ref changed or could not be locked: ${ref}`)
  let stalled = false
  try {
    const command = "verify" in change ? [`verify ${ref}`, change.verify] : [`update ${ref}`, change.update, change.from]
    transaction.send(["start", ...command, "prepare", ""].join("\0"))
    if (!await transaction.answers("start: ok\nprepare: ok\n", REPLY_MS, signal)) {
      stalled = true
      signal?.throwIfAborted()
      throw refused()
    }
    if ((await exactRef(common, ref, signal))?.reason) throw refused()
    const result = await body()
    signal?.throwIfAborted()
    transaction.send("commit\0")
    const committed = "commit: ok\n"
    if (await transaction.answers(committed, REPLY_MS, signal) ||
        (signal?.aborted && await transaction.answers(committed, CANCELLED_REPLY_MS))) return result
    stalled = true
    await transaction.end(true)
    if ("update" in change && await isAt(common, ref, change.update)) return result
    signal?.throwIfAborted()
    throw new Refusal(`Could not complete the ref transaction for ${ref}`)
  } finally {
    await transaction.end(stalled || signal?.aborted)
  }
}

/** Whether the ref is at this commit now, also after a cancel. */
async function isAt(common: string, ref: string, commit: string): Promise<boolean> {
  try {
    return (await exactRef(common, ref, AbortSignal.timeout(REPLY_MS)))?.oid === commit
  } catch {
    throw new RefUnconfirmed(`Git didn't confirm the change of ${ref}; it may have been made.`)
  }
}
