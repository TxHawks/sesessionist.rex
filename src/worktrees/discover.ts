// Registered checkout discovery for a selected source directory (B34–B37, A37/A38/A44). Read-only.
//
//   worktreeSource(source)                 the bare repository a source belongs to, or null
//   discover(source)                       null for an ordinary directory (launch directly), [] when a bare
//                                          repository has no checkouts, else one Destination per registration
//   emptySourceIdentity(listing)           the directory that discover() found without checkouts
//   revalidateCheckout(source, path, …)    recheck only the chosen checkout against a fresh listing
//   revalidateEmptySource(source, id)      recheck "Open this folder directly" (an empty bare source)
//   destinationSnapshot(destination)       what a choice binds: JSON-safe, for revalidateCheckout's `snapshot`
//   describe(source, sessionRoot)          Home's details of a running session's checkout, or null if unknown
//   preview(source, sessionRoot?)          Home's lazy "Worktree" line for the highlighted row; never refuses
//   HomeWorktreeSources                    A38's "unless that root is a registered worktree source"
//   registeredCheckouts, destination, bareCommonDir, checkoutContainer, directoryIdentity: for worktree creation
//
// Differences from the plan's interface sketch:
// - Destination has its own `usable`/`reason` (a usable checkout can lack the source's subdirectory) and the
//   `identity` of its target directory.
// - WorktreeSource has no `container`; checkoutContainer(context) finds it, at the cost of more Git queries.
// - Everything takes an optional AbortSignal; an aborted call rejects with the signal's reason.
//
// A Refusal (src/git/run.ts) carries the user-facing explanation: the source vanished, Git is missing or
// can't classify it, or the listing failed or was malformed. Nothing is repaired, pruned, checked out or
// created. A bare source is classified by fixed path, never by its ancestors. A checkout source must belong
// to a linked worktree of a bare common repository; Git identifies its top level and the registry must point
// back there. Only what Git lists is offered. Each path is read from Git alone or NUL-terminated, so paths
// may contain newlines. A path that isn't UTF-8 can be listed but not opened.
import { isUtf8 } from "node:buffer"
import { accessSync, constants, lstatSync, readFileSync, readlinkSync, statSync } from "node:fs"
import { basename, dirname, isAbsolute, join } from "node:path"
import { Refusal, display, git } from "../git/run.ts"

export interface Checkout {
  path: string         // canonical
  branch?: string      // exact local branch name, not a display label
  head?: string        // commit; absent when unborn
  state: string        // ON_BRANCH and the branch, or detached; then the notes. For display
  notes: string        // unborn, and the lock: "" or ", locked: on a USB drive"
  usable: boolean
  reason?: string      // why it can't be opened; absent when usable
}

/** How the state of a checkout begins that has a `branch`. */
export const ON_BRANCH = "branch "

export interface Destination {
  path: string         // the checkout's path
  checkout: Checkout
  relative: string     // the source's subdirectory inside its checkout; "." for the checkout itself
  target: string       // the session root: `relative` in this checkout
  selected: boolean    // the source is in this checkout
  usable: boolean
  reason?: string      // the checkout's reason, or why `target` can't be opened
  identity?: string    // the target directory's identity, when usable; ephemeral, never saved
}

export interface WorktreeSource {
  source: string
  common: string             // the bare repository
  selectedCheckout?: string  // the checkout containing the source
  relative: string           // the source inside selectedCheckout; "." otherwise
}

/** The destination a screen offered. `branch` is set only when the choice was of a branch. */
export interface DestinationSnapshot { path: string; target: string; identity: string; branch?: string }

const LOCAL_TIMEOUT_MS = 10_000
const CONCURRENT_CHECKS = 8
const HEADS = "refs/heads/"

/** Git ran and failed, or printed something unexpected. Callers turn it into a Refusal or an answer. */
class GitRefused extends Error {
  detail: string
  constructor(stderr = "") {
    super(stderr)
    this.detail = stderr.split("\n").find((line) => line.trim()) ?? ""
  }
}

class Malformed extends Error {}

// --- Directories ---

/** Python's os.path.realpath: resolves symlinks and keeps missing components. Never changes letter case. */
function canonicalPath(path: string): string {
  const pending = path.split("/").reverse()
  let resolved = ""
  let links = 0
  while (pending.length > 0) {
    const part = pending.pop()!
    if (part === "" || part === ".") continue
    if (part === "..") {
      resolved = resolved.slice(0, Math.max(0, resolved.lastIndexOf("/")))
      continue
    }
    const next = `${resolved}/${part}`
    let link: string
    try {
      link = readlinkSync(next)
    } catch {
      resolved = next   // not a link, or missing
      continue
    }
    if (++links > 40) return [next, ...pending.reverse()].join("/")   // a loop; opening it fails
    if (link.startsWith("/")) resolved = ""
    pending.push(...link.split("/").reverse())
  }
  return resolved || "/"
}

/** Whether anything, even a dangling link, is at path. */
function lexists(path: string): boolean {
  try {
    lstatSync(path)
    return true
  } catch {
    return false
  }
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

function accessible(path: string): boolean {
  try {
    accessSync(path, constants.R_OK | constants.X_OK)
    return true
  } catch {
    return false
  }
}

function existingDirectory(path: string): string {
  if (!isDirectory(path)) throw new Refusal(`Directory not found: ${path}`)
  if (!accessible(path)) throw new Refusal(`Directory not accessible: ${path}`)
  return canonicalPath(path)
}

/** Recheck a canonical selection without following it to a substitute. */
function unchangedDirectory(source: string): void {
  if (existingDirectory(source) !== source) throw new Refusal(`Selected directory changed: ${source}`)
}

/** An ephemeral identity, never part of an origin or a history record. Throws a Refusal if it can't be read. */
export function directoryIdentity(path: string): string {
  try {
    const info = statSync(path, { bigint: true })
    // Elsewhere the "birth time" can be the change time, which a new entry in the directory moves.
    return `${info.dev}:${info.ino}:${process.platform === "darwin" ? info.birthtimeNs : ""}`
  } catch (error) {
    throw new Refusal(`Directory not accessible: ${path} (${(error as Error).message})`)
  }
}

function isWithin(path: string, parent: string): boolean {
  return path === parent || path.startsWith(parent.endsWith("/") ? parent : parent + "/")
}

/** path and each of its parents, up to "/". */
function ancestry(path: string): string[] {
  const parents = [path]
  while (parents.at(-1) !== dirname(parents.at(-1)!)) parents.push(dirname(parents.at(-1)!))
  return parents
}

function isMount(path: string): boolean {
  try {
    const here = lstatSync(path)
    const parent = lstatSync(dirname(path))
    return here.dev !== parent.dev || here.ino === parent.ino
  } catch {
    return false
  }
}

// --- Git queries ---

async function query(args: string[], signal?: AbortSignal): Promise<Buffer> {
  const result = await git(args, { timeoutMs: LOCAL_TIMEOUT_MS, signal })
  if (result.aborted) throw signal?.reason
  if (result.spawnError !== undefined) throw new Refusal(result.spawnError)
  if (result.timedOut) throw new Refusal(`Git timed out after ${LOCAL_TIMEOUT_MS / 1000} seconds.`)
  if (result.code !== 0) throw new GitRefused(result.stderr)
  return result.stdoutBytes
}

/** One absolute path printed alone: strip exactly its terminator. */
function onePath(raw: Buffer): string {
  const text = raw.toString("utf8")
  if (!text.endsWith("\n") || !text.startsWith("/")) throw new GitRefused()
  return canonicalPath(text.slice(0, -1))
}

function because(message: string, error: GitRefused): Refusal {
  return new Refusal(message + (error.detail ? ": " + display(error.detail) : "."))
}

/** The common directory of a bare source or its container, never of an ancestor; else null. */
export async function bareCommonDir(source: string, signal?: AbortSignal): Promise<string | null> {
  unchangedDirectory(source)
  const dotGit = join(source, ".git")
  let gitDir: string
  if (lexists(dotGit)) {
    gitDir = dotGit   // a gitfile is followed; a broken one refuses below
  } else if (lexists(join(source, "HEAD"))) {
    try {   // fixed-path test only: is the source itself a Git directory?
      await query(["rev-parse", "--resolve-git-dir", source], signal)
    } catch (error) {
      if (error instanceof GitRefused) return null
      throw error
    }
    gitDir = source
  } else {
    return null
  }
  try {
    // One token, then the only path, so the path may contain newlines.
    const raw = await query(["--git-dir=" + gitDir, "rev-parse", "--is-bare-repository",
      "--path-format=absolute", "--git-common-dir"], signal)
    const end = raw.indexOf("\n")
    const bare = raw.toString("utf8", 0, Math.max(end, 0))
    if (bare === "false") return null
    const common = onePath(raw.subarray(end + 1))
    const resolved = onePath(await query(["--git-dir=" + gitDir, "rev-parse", "--absolute-git-dir"], signal))
    if (bare !== "true") {
      throw new Refusal(`Couldn't classify the Git repository ${source}: unexpected Git output.`)
    }
    return resolved === common ? common : null
  } catch (error) {
    if (error instanceof GitRefused) throw because(`Couldn't classify the Git repository ${source}`, error)
    throw error
  }
}

export async function worktreeSource(source: string, signal?: AbortSignal): Promise<WorktreeSource | null> {
  const bare = await bareCommonDir(source, signal)
  if (bare !== null) return { source, common: bare, relative: "." }
  // Ordinary directories still open without Git installed. A .git marker only warrants asking Git;
  // it's not proof of membership in a checkout.
  if (!ancestry(source).some((parent) => lexists(join(parent, ".git")))) return null
  try {
    const admin = onePath(await query(["-C", source, "rev-parse", "--absolute-git-dir"], signal))
    const common = onePath(await query(["-C", source, "rev-parse", "--path-format=absolute", "--git-common-dir"], signal))
    if (dirname(admin) !== join(common, "worktrees")) return null
    const bareAnswer = await query(["--git-dir=" + common, "rev-parse", "--is-bare-repository"], signal)
    if (bareAnswer.toString("utf8") !== "true\n") return null
    const owner = onePath(await query(["-C", source, "rev-parse", "--show-toplevel"], signal))
    if (owner !== registeredPath(admin)) return null
    // Git resolves the prefix from inside the checkout. String subtraction would project
    // ../WORKTREE/apps for a case alias of worktree/apps.
    const prefix = (await query(["-C", source, "rev-parse", "--show-prefix"], signal)).toString("utf8")
    return { source, common, selectedCheckout: owner, relative: prefix.slice(0, -1).replace(/\/+$/, "") || "." }
  } catch (error) {
    if (error instanceof GitRefused) throw because(`Couldn't identify the checkout of ${source}`, error)
    throw error
  }
}

/** Where a new checkout goes: the container whose .git points to the bare repository, else the repository itself. */
export async function checkoutContainer(context: WorktreeSource, signal?: AbortSignal): Promise<string> {
  const container = context.selectedCheckout ? context.common : context.source
  const parent = dirname(context.common)
  if (container === context.common && lexists(join(parent, ".git")) &&
      await bareCommonDir(parent, signal) === context.common) return parent
  return container
}

// --- The registry ---

type WorktreeRecord = Map<string, string> & { undecodable?: boolean }

const FLAGS = new Set(["bare", "detached", "locked"])
const VALUED = new Set(["worktree", "HEAD", "branch", "locked", "prunable"])

/** Strictly parse `worktree list --porcelain -z` into attribute maps. */
function parseRecords(raw: Buffer): WorktreeRecord[] {
  if (raw.length < 2 || raw[raw.length - 1] !== 0 || raw[raw.length - 2] !== 0) throw new Malformed("unterminated")
  const records: WorktreeRecord[] = []
  let record: WorktreeRecord | undefined
  for (let start = 0; start < raw.length;) {
    const end = raw.indexOf(0, start)
    const bytes = raw.subarray(start, end)
    start = end + 1
    if (bytes.length === 0) {
      if (!record) throw new Malformed("empty record")
      records.push(record)
      record = undefined
      continue
    }
    const field = bytes.toString("utf8")
    const space = field.indexOf(" ")
    const label = space < 0 ? field : field.slice(0, space)
    const value = space < 0 ? "" : field.slice(space + 1)
    if (!record) {
      if (label !== "worktree" || !isAbsolute(value)) throw new Malformed("record without an absolute worktree path")
      record = new Map<string, string>()
      if (!isUtf8(bytes)) record.undecodable = true
    } else if (record.has(label) || !(space < 0 ? FLAGS.has(label) : VALUED.has(label) && value)) {
      throw new Malformed(`unexpected attribute '${display(label)}'`)
    }
    record.set(label, value)
  }
  if (record) throw new Malformed("unterminated")
  for (const linked of records.slice(1)) {
    if (linked.has("bare") || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(linked.get("HEAD") ?? "") ||
        (linked.has("branch") && linked.has("detached"))) throw new Malformed("inconsistent checkout record")
  }
  return records
}

function recordPath(record: WorktreeRecord): string {
  return canonicalPath(record.get("worktree")!)
}

/** Linked checkout records from a known bare common directory. */
async function linkedRecords(common: string, signal?: AbortSignal): Promise<WorktreeRecord[]> {
  let records: WorktreeRecord[]
  try {
    records = parseRecords(await query(["--git-dir=" + common, "worktree", "list", "--porcelain", "-z"], signal))
  } catch (error) {
    if (error instanceof GitRefused) throw because(`Couldn't list the worktrees of ${common}`, error)
    if (error instanceof Malformed) {
      throw new Refusal(`Git returned an unexpected worktree listing for ${common} (${error.message}).`)
    }
    throw error
  }
  const main = records.shift()
  // Git names the main record after the common directory minus any /.git.
  if (!main?.has("bare") || recordPath(main) !== common.replace(/\/\.git$/, "")) {
    throw new Refusal(`Git returned an unexpected worktree listing for ${common} (no bare repository record).`)
  }
  return records
}

function branchName(record: WorktreeRecord): string | undefined {
  const ref = record.get("branch")
  return ref?.startsWith(HEADS) ? ref.slice(HEADS.length) : undefined
}

function isUnborn(record: WorktreeRecord): boolean {
  return /^0+$/.test(record.get("HEAD")!)
}

function recordState(record: WorktreeRecord): Pick<Checkout, "state" | "notes"> {
  const ref = record.get("branch")
  const lock = record.get("locked")
  const head = ref !== undefined ? ON_BRANCH + (branchName(record) ?? ref) : record.has("detached") ? "detached" : "HEAD unknown"
  const notes = (ref !== undefined && isUnborn(record) ? ", unborn" : "") + (lock === undefined ? "" : ", locked" + (lock && `: ${lock}`))
  return { state: display(head + notes), notes: display(notes) }
}

/** The checkout owning this registry entry, without following a replacement .git symlink. */
function registeredPath(admin: string): string | null {
  let target: string
  try {
    target = readFileSync(join(admin, "gitdir"), "utf8").replace(/\n$/, "")
  } catch {
    return null
  }
  const slash = target.lastIndexOf("/")
  if (target.slice(slash + 1) !== ".git") return null
  const directory = target.slice(0, slash + 1)   // relative with worktree.useRelativePaths
  return canonicalPath(directory.startsWith("/") ? directory : `${admin}/${directory}`)
}

/** Why one listed record can't be opened: it must exist, be accessible, not be stale, and be linked both ways. */
async function checkoutReason(record: WorktreeRecord, common: string, path: string, duplicate: boolean,
                              signal?: AbortSignal): Promise<string | undefined> {
  const prunable = record.get("prunable")
  if (prunable !== undefined) return display("Stale: " + prunable)
  if (record.undecodable) return "Its path is not valid UTF-8."
  if (!isDirectory(path)) {
    return "Missing" + (record.has("locked") ? " (locked; it may be on unavailable media)." : ".")
  }
  if (!accessible(path)) return "Not accessible."
  // Link: the checkout's own .git (fixed path, no discovery) resolves to an entry in this repository's registry.
  let admin: string
  try {
    admin = onePath(await query(["rev-parse", "--resolve-git-dir", join(path, ".git")], signal))
    if (dirname(admin) !== join(common, "worktrees") || onePath(await query(["--git-dir=" + admin,
      "rev-parse", "--path-format=absolute", "--git-common-dir"], signal)) !== common) {
      return "Not linked to this repository."
    }
  } catch (error) {
    if (error instanceof GitRefused) return "Not linked to this repository."
    throw error
  }
  // Backlink: that registry entry names this checkout's .git.
  if (registeredPath(admin) !== path) return "Its registry entry points elsewhere."
  if (!record.has("branch") && !record.has("detached")) return "Git can't resolve its HEAD."
  if (duplicate) {
    // A stale registration can name a path that was reused by a different worktree of the same
    // repository. Don't advertise its branch there.
    let ref: string | undefined
    try {
      ref = (await query(["--git-dir=" + admin, "symbolic-ref", "-q", "HEAD"], signal)).toString("utf8").replace(/\n$/, "")
    } catch (error) {
      if (!(error instanceof GitRefused)) throw error
    }
    if (ref !== record.get("branch")) return "Another registered checkout occupies this path."
  }
  return undefined
}

/** items mapped in order, at most CONCURRENT_CHECKS at a time. */
async function mapInOrder<T, R>(items: T[], check: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await check(items[index]!)
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENT_CHECKS, items.length) }, worker))
  return results
}

async function checkoutsOf(records: WorktreeRecord[], common: string, signal?: AbortSignal): Promise<Checkout[]> {
  const listed = records.map((record) => ({ record, path: recordPath(record) }))
  const counts = new Map<string, number>()
  for (const { path } of listed) counts.set(path, (counts.get(path) ?? 0) + 1)
  return mapInOrder(listed, async ({ record, path }) => {
    const reason = await checkoutReason(record, common, path, counts.get(path)! > 1, signal)
    const checkout: Checkout = { path, ...recordState(record), usable: reason === undefined }
    const branch = branchName(record)
    if (branch !== undefined) checkout.branch = branch
    if (!isUnborn(record)) checkout.head = record.get("HEAD")!
    if (reason !== undefined) checkout.reason = reason
    return checkout
  })
}

/** All registrations, including stale ones, which can still occupy a branch. */
export async function registeredCheckouts(common: string, signal?: AbortSignal): Promise<Checkout[]> {
  return checkoutsOf(await linkedRecords(common, signal), common, signal)
}

// --- Destinations ---

/** The source's subdirectory in this checkout, checked and bound to its directory identity. */
export function destination(checkout: Checkout, relative: string, selected = false): Destination {
  const at = (target: string, rest: { reason: string } | { identity: string }): Destination =>
    ({ path: checkout.path, checkout, relative, target, selected, usable: "identity" in rest, ...rest })
  const wanted = join(checkout.path, relative)
  if (checkout.reason !== undefined) return at(wanted, { reason: checkout.reason })
  try {
    const target = existingDirectory(wanted)
    if (!isWithin(target, checkout.path)) return at(target, { reason: `Directory points outside the checkout: ${relative}` })
    return at(target, { identity: directoryIdentity(target) })
  } catch (error) {
    if (error instanceof Refusal) return at(wanted, { reason: error.message })
    throw error
  }
}

export function destinationSnapshot(dest: Destination, opts: { bindBranch?: boolean } = {}): DestinationSnapshot {
  if (dest.identity === undefined) throw new Error(`Unavailable destination has no snapshot: ${dest.path}`)
  const snapshot: DestinationSnapshot = { path: dest.path, target: dest.target, identity: dest.identity }
  if (opts.bindBranch && dest.checkout.branch !== undefined) snapshot.branch = dest.checkout.branch
  return snapshot
}

const emptySources = new WeakMap<readonly Destination[], string>()

/** The directoryIdentity of the source that discover() returned this empty listing for. */
export function emptySourceIdentity(listing: readonly Destination[]): string {
  const identity = emptySources.get(listing)
  if (identity === undefined) throw new Error("Not an empty listing from discover()")
  return identity
}

export async function discover(source: string, signal?: AbortSignal): Promise<Destination[] | null> {
  unchangedDirectory(source)
  // Read before Git is asked: a directory that takes this one's place from here on must not pass for it.
  const identity = directoryIdentity(source)
  const context = await worktreeSource(source, signal)
  if (context === null) return null
  // A usable record wins over a stale duplicate, in the first one's place.
  const destinations = new Map<string, Destination>()
  for (const checkout of await registeredCheckouts(context.common, signal)) {
    if (destinations.get(checkout.path)?.usable ?? false) continue
    destinations.set(checkout.path, destination(checkout, context.relative, checkout.path === context.selectedCheckout))
  }
  if (context.selectedCheckout !== undefined && !destinations.has(context.selectedCheckout)) {
    throw new Refusal(`Checkout no longer registered: ${context.selectedCheckout}`)
  }
  const listing = [...destinations.values()]
  if (listing.length === 0) emptySources.set(listing, identity)
  return listing
}

function readSnapshot(value: unknown): DestinationSnapshot | undefined {
  if (value === undefined) return undefined
  const { path, target, identity, branch } = (value ?? {}) as Record<string, unknown>
  if (typeof path !== "string" || typeof target !== "string" || typeof identity !== "string" ||
      (branch !== undefined && typeof branch !== "string")) {
    throw new Refusal("Couldn't verify the selected worktree: its saved destination is invalid.")
  }
  return { path, target, identity, ...(branch === undefined ? {} : { branch }) }
}

/**
 * Verify only the chosen checkout against a fresh listing, on every attempt; throws a Refusal otherwise.
 * The checkout must be on expectedBranch (default: the snapshot's branch, if it binds one), and with a
 * snapshot the target must still be the directory that was displayed.
 */
export async function revalidateCheckout(source: string, path: string, expectedBranch?: string, snapshot?: unknown,
                                         signal?: AbortSignal): Promise<Destination> {
  const bound = readSnapshot(snapshot)
  const branch = expectedBranch || bound?.branch
  const context = await worktreeSource(source, signal)
  const records = context === null ? [] :
    (await linkedRecords(context.common, signal)).filter((record) => recordPath(record) === path)
  if (context === null || records.length === 0) throw new Refusal(`Checkout no longer registered: ${path}`)
  const checkouts = await checkoutsOf(records, context.common, signal)
  const usable = checkouts.filter((checkout) => checkout.usable)
  if (usable.length === 0) throw new Refusal(`Checkout unavailable: ${path}: ${checkouts[0]!.reason}`)
  const chosen = branch ? usable.find((checkout) => checkout.branch === branch) : usable[0]
  if (!chosen) throw new Refusal(`Checkout is no longer on the selected branch ${branch}: ${path}`)
  const dest = destination(chosen, context.relative, path === context.selectedCheckout)
  if (dest.reason !== undefined) throw new Refusal(dest.reason)
  if (bound && (bound.target !== dest.target || bound.identity !== dest.identity)) {
    throw new Refusal(`Selected directory was replaced: ${bound.target}`)
  }
  return dest
}

/** Verify a direct launch in a bare source that had no checkouts and this emptySourceIdentity when it was listed. */
export async function revalidateEmptySource(source: string, identity: string, signal?: AbortSignal): Promise<void> {
  if ((await discover(source, signal))?.length !== 0) {
    throw new Refusal(`The source is no longer a bare repository with no checkouts: ${source}`)
  }
  if (directoryIdentity(source) !== identity) throw new Refusal(`Selected directory was replaced: ${source}`)
}

// --- Home ---

/**
 * Display-only description of a recorded session root, or null if unknown. It uses the chooser's listing and
 * eligibility rules. The root must match a registered checkout's target for this exact source; nothing else
 * is inferred. A launch always revalidates afresh.
 */
export async function describe(source: string, sessionRoot: string, signal?: AbortSignal, show = display): Promise<string | null> {
  if (source === sessionRoot) return null
  let destinations: Destination[] | null
  try {
    destinations = await discover(source, signal)
  } catch (error) {
    if (error instanceof Refusal) return null   // Git missing or unverifiable: unknown, not an error
    throw error
  }
  const match = destinations?.find((dest) => dest.target === sessionRoot)
  if (!match) return null
  const status = match.reason === undefined ? match.checkout.state : "Unavailable: " + match.reason
  return display(`${basename(match.path)} · ${status} · of ${show(source)}`)
}

const NO_CHECKOUTS = "no checkout worktrees; choose first worktree or open directly"
const CHOSEN_AFTER = "chosen after Enter"
const UNAVAILABLE = "Unavailable: "

/**
 * What a launch does first, going by its source's preview: ask which checkout, or refuse, or neither as far as it's known.
 */
export function enterMeans(preview: string): "choice" | "refused" | undefined {
  if (preview.startsWith(UNAVAILABLE)) return "refused"
  return preview === NO_CHECKOUTS || preview.startsWith(CHOSEN_AFTER) ? "choice" : undefined
}

/**
 * The highlighted Home row's worktree details: of a launch from source, or of a running session at sessionRoot, which name
 * the source as `show` writes it.
 */
export async function preview(source: string, sessionRoot?: string, signal?: AbortSignal, show = display): Promise<string> {
  if (sessionRoot !== undefined) return (await describe(source, sessionRoot, signal, show)) ?? "—"
  let destinations: Destination[] | null
  try {
    destinations = await discover(source, signal)
  } catch (error) {
    if (error instanceof Refusal) return UNAVAILABLE + display(error.message)
    throw error
  }
  if (destinations === null) return "—"
  if (destinations.length === 0) return NO_CHECKOUTS
  const usable = destinations.filter((dest) => dest.usable).length
  return `${CHOSEN_AFTER} · ${usable} of ${destinations.length} usable`
}

/**
 * Whether a source is a registered worktree source, for a single Home render and never for a launch.
 * Subdirectories of one checkout share one check. Sources must be canonical existing directories.
 * `includes` rejects with a Refusal when the source can't be classified (Home shows that row as unavailable).
 */
export class HomeWorktreeSources {
  #contexts = new Map<string, Promise<WorktreeSource | null>>()

  async includes(source: string): Promise<boolean> {
    const probe = homeProbe(source)
    let context = this.#contexts.get(probe)
    if (!context) this.#contexts.set(probe, context = homeContext(probe))
    const found = await context
    // A bare container qualifies only itself, not its loose children.
    return found !== null && (source === probe || found.selectedCheckout !== undefined)
  }
}

/** The directory whose check a source shares. Never crosses a possible bare repository or a mount. */
function homeProbe(source: string): string {
  for (const parent of ancestry(source)) {
    if (lexists(join(parent, ".git"))) return parent
    if (lexists(join(parent, "HEAD")) || isMount(parent)) break
  }
  return source
}

async function homeContext(probe: string): Promise<WorktreeSource | null> {
  const marker = join(probe, ".git")
  if (statSync(marker, { throwIfNoEntry: false })?.isFile()) {
    try {
      return await homeLinkContext(probe, marker)
    } catch (error) {
      // Broken links and unusual repositories keep the full classification or refusal below.
      if (!(error instanceof Malformed || error instanceof GitRefused || (error as NodeJS.ErrnoException).code)) throw error
    }
  }
  const context = await worktreeSource(probe)
  if (context !== null) {
    const records = await linkedRecords(context.common)
    const { selectedCheckout } = context
    if (selectedCheckout !== undefined && !records.some((record) => recordPath(record) === selectedCheckout)) {
      throw new Refusal(`Checkout no longer registered: ${selectedCheckout}`)
    }
  }
  return context
}

/** Classify a conventional gitfile from one Git listing, checking its backlink. */
async function homeLinkContext(probe: string, marker: string): Promise<WorktreeSource | null> {
  const link = readFileSync(marker, "utf8")
  if (!link.startsWith("gitdir: ") || link.length > 8192 || link.includes("\0")) throw new Malformed("unrecognized gitfile")
  const location = link.slice(8).replace(/[\r\n]+$/, "")
  const admin = canonicalPath(location.startsWith("/") ? location : `${probe}/${location}`)
  // Ask Git through the checkout, not through our interpretation of the marker.
  const records = parseRecords(await query(["-C", probe, "worktree", "list", "--porcelain", "-z"]))
  if (!records[0]) throw new Malformed("empty listing")
  if (!records[0].has("bare")) return null
  const main = recordPath(records[0])
  if (main === admin.replace(/\/\.git$/, "")) return { source: probe, common: admin, relative: "." }
  const common = dirname(dirname(admin))
  if (dirname(admin) === join(common, "worktrees") && main === common.replace(/\/\.git$/, "") &&
      registeredPath(admin) === probe && records.slice(1).some((record) => recordPath(record) === probe)) {
    return { source: probe, common, selectedCheckout: probe, relative: "." }
  }
  throw new Malformed("gitfile does not match its registration")
}
