// Clone repo's repository preparation (B24, B26–B28).
//
//   parseAddress(input, home)                   the "Repository" field → identity, SSH address, suggested destination
//   inspectDestination(id, destination, home)   read-only: clone there, or open the repository already there
//   prepareClone(id, source)                    clone into a new container (`.bare` + `.git`) and publish it at source
//   verifiedBare(source, id)                    recheck an existing repository: for Clone repo's launch at the
//                                               directory itself (B27), on every attempt, and for branch listing
//
// Pass prepareClone and verifiedBare the `identity` and `source` that parseAddress and inspectDestination returned.
// The last three take an optional trailing AbortSignal; an aborted call rejects with the signal's reason. Any other
// refusal is a Refusal (src/git/run.ts) written for the user, one line per "\n".
//
// Only prepareClone changes anything or contacts GitHub. It never touches an existing repository or destination, and
// works in a private staging directory `.rex-clone-*` beside the destination, which it removes on success, failure,
// abort and process exit. A signal that ends the process without its "exit" event (SIGKILL, or an unhandled SIGHUP)
// leaves the staging directory behind. Parent directories it created stay.
//
// mkdtemp makes that directory but returns only its name. What is opened under the name right afterwards is used, and
// may be cleaned up recursively, only if it could be the new directory: empty, owned by this user and mode 0700.
// Otherwise nothing is cloned, and what is there is left as it is and named in the message.
//   - Gap: if another process of the same user puts an empty 0700 directory of its own at that random name between the
//     two calls (microseconds), that one is used, and removed in the end with whatever was added to it meanwhile. The
//     directory that mkdtemp made stays where that process moved it, unreported.
//   - A file system that doesn't keep owners and modes fails the check, so nothing can be cloned there.
//
// Names can change hands during a slow clone, so prepareClone holds the destination's parent, the staging directory
// and the container in it open, and works through those (HeldDirectory):
//   - It publishes only while the parent and the staging directory are still where they were.
//   - It removes the staging directory only while that is the one it created, and never what has taken its name.
//     Otherwise the message (at process exit: a line on stderr) says where the temporary clone was left.
//   - Git runs inside the held container, which also binds the cleanup Git does itself when a clone fails. Gap: a
//     running clone writes objects and refs through the absolute path it resolved as it started, so not through the
//     held directory. If the staging directory is moved during the transfer, and another one with a `container/.bare`
//     of its own takes its random name, Git can write there. Git accepts no path to a held directory as its target.
//   - On a file system without paths to a held directory, names are checked right before each use, and nothing is
//     removed recursively: what Git itself doesn't clean up is left behind and reported.
// The parent is held from the start of prepareClone. Until then, its canonical path is what was reviewed.
//
// The clone runs no hook: not from a template, `core.hooksPath` or a configured `hook.*`.
//
// Publishing moves the finished container to the destination without replacing anything (D6):
//   - macOS: one native no-replace rename (renameatx_np with RENAME_EXCL), called through
//     /usr/bin/perl because Node doesn't offer it. Anything at the destination, even an empty directory, is kept.
//   - Elsewhere, without that perl, or on a file system without such a rename: an exclusive mkdir claims the name and
//     a plain rename replaces the claim. Whatever was there first is kept, and so is anything that isn't an empty
//     directory by the time of the rename. Remaining gap: if another process removes the claim and puts its own empty
//     directory there between the two calls (well under a millisecond), that empty directory is replaced.
import { spawnSync } from "node:child_process"
import {
  closeSync, constants as fsConstants, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, renameSync,
  rmSync, rmdirSync, statSync, unlinkSync, writeFileSync, writeSync,
} from "node:fs"
import type { BigIntStats } from "node:fs"
import { rm } from "node:fs/promises"
import { constants } from "node:os"
import { basename, dirname, join } from "node:path"
import { noHooks } from "../git/branches.ts"
import { Refusal, gitChecked } from "../git/run.ts"
import type { GitOptions } from "../git/run.ts"
import { displayPath, expandHome, realPath, unchangedDirectory } from "../launch/paths.ts"
import { bareCommonDir } from "../worktrees/discover.ts"

export interface CloneAddress {
  identity: string      // owner/repo, as typed
  ssh: string           // the address that is cloned
  destination: string   // the suggestion, ~/code/REPO, in absolute form
}

export interface InspectedDestination {
  source: string              // the destination's canonical path
  action: "clone" | "open"    // open: a verified bare repository of this identity is there
}

/** What a container's origin fetches: a bare clone has no mapping of its own. */
export const ORIGIN_FETCH = "+refs/heads/*:refs/remotes/origin/*"

const ORIGIN_TIMEOUT_MS = 10_000

// An origin must have a GitHub host; the owner/repo shorthand is only an input form.
const GITHUB = /^(?:https:\/\/github\.com(?::443)?\/|ssh:\/\/git@github\.com(?::22)?\/|git@github\.com:)/i
const NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*\/([A-Za-z0-9_.-]+)$/

function checkedIdentity(value: string): string {
  const repository = NAME.exec(value)?.[1]?.toLowerCase()
  if (repository === undefined || [".", "..", ".git"].includes(repository)) {
    throw new Refusal("Enter a GitHub.com HTTPS or SSH clone address, or owner/repo.")
  }
  return value
}

function identityOf(address: string): string {
  return checkedIdentity(address.replace(GITHUB, "").replace(/\/$/, "").replace(/\.git$/, ""))
}

function sshAddress(identity: string): string {
  return `git@github.com:${identity}.git`
}

/** "ENOENT: no such file or directory, lstat '/x'" → "No such file or directory: /x" */
function explain(error: unknown, path: string): string {
  const message = error instanceof Error ? error.message : String(error)
  const reason = /^[A-Z][A-Z0-9_]*: (.+?)(?:, \w+.*)?$/s.exec(message)?.[1] ?? message
  return `${reason[0]?.toUpperCase() ?? ""}${reason.slice(1)}: ${displayPath(path)}`
}

/** Run a filesystem step on path, with its failure as a Refusal. */
function step<T>(path: string, run: () => T): T {
  try {
    return run()
  } catch (error) {
    if (error instanceof Refusal) throw error
    throw new Refusal(explain(error, path))
  }
}

function absolutePath(input: string, home: string): string {
  if (!input) throw new Refusal("Enter a directory.")
  let path: string
  try {
    path = expandHome(input, home)
  } catch (error) {
    throw new Refusal((error as Error).message)
  }
  if (path.startsWith("/")) return path
  if (!home.startsWith("/")) throw new Refusal("Relative paths need an absolute layout base directory or HOME.")
  return `${home}/${path}`
}

/** What is at path itself, or undefined. Even a dangling symlink occupies it. */
function entry(path: string): BigIntStats | undefined {
  return lstatSync(path, { bigint: true, throwIfNoEntry: false })
}

function lexists(path: string): boolean {
  try {
    return entry(path) !== undefined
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

export function parseAddress(input: string, home: string): CloneAddress {
  const identity = identityOf(input.trim())
  return { identity, ssh: sshAddress(identity), destination: absolutePath(`~/code/${identity.split("/")[1]}`, home) }
}

async function originIdentity(gitDir: string, signal?: AbortSignal): Promise<string> {
  let raw: string
  try {
    raw = (await gitChecked(["--git-dir=" + gitDir, "config", "--null", "--get-all", "remote.origin.url"],
      { timeoutMs: ORIGIN_TIMEOUT_MS, signal })).stdout
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
    throw new Refusal(`Couldn't verify the GitHub origin (missing or unreadable): ${error.message}`)
  }
  // Fetch uses the first URL. Refuse several rather than verify one while Git contacts another.
  const [url, ...rest] = raw.split("\0")
  if (url === undefined || rest.length !== 1 || rest[0] !== "") {
    throw new Refusal("Couldn't verify a single GitHub origin URL.")
  }
  try {
    if (GITHUB.test(url)) return identityOf(url)
  } catch {
    // Not a repository's address.
  }
  // Don't show an unrecognized URL: it may contain credentials.
  throw new Refusal("Couldn't verify origin as a GitHub.com HTTPS or SSH address.")
}

/**
 * The bare repository of source, itself one or its container, when its own raw origin is identity (in any letter
 * case). Never an ancestor's, and never a checkout. Read-only.
 */
export async function verifiedBare(source: string, identity: string, signal?: AbortSignal): Promise<string> {
  checkedIdentity(identity)
  const common = await bareCommonDir(source, signal)
  const checkout = join(source, ".git")
  if (common === null && !lexists(checkout)) {
    throw new Refusal(`Destination is occupied and is not a bare repository: ${displayPath(source)}`)
  }
  const detected = await originIdentity(common ?? checkout, signal)
  if (identity.toLowerCase() !== detected.toLowerCase()) {
    throw new Refusal(`Requested ${identity}, but the destination origin identifies ${detected}.`)
  }
  if (common === null) {
    throw new Refusal("Clone from GitHub needs a bare repository and won't convert this checkout. " +
      "Open the checkout from the folder screen instead.")
  }
  return common
}

/** `destination` is absolute, or relative to home; "~" and "${HOME}" may lead. */
export async function inspectDestination(
  identity: string, destination: string, home: string, signal?: AbortSignal,
): Promise<InspectedDestination> {
  checkedIdentity(identity)
  const path = absolutePath(destination, home).replace(/\/+/g, "/").replace(/\/$/, "")   // "" for the root
  const cut = path.lastIndexOf("/")
  const parent = path.slice(0, Math.max(cut, 0)) || "/"
  const leaf = path.slice(cut + 1)
  let ancestor = parent
  while (!lexists(ancestor)) ancestor = dirname(ancestor)
  if (!isDirectory(ancestor)) {
    throw new Refusal(`Destination parent is not a directory: ${displayPath(ancestor)}`)
  }
  // Resolve the ancestors, not the leaf: a symlink there occupies the destination.
  const source = leaf === "." || leaf === ".." ? realPath(path) : join(realPath(parent), leaf)
  const found = step(source, () => entry(source))
  if (!found) return { source, action: "clone" }
  if (!found.isDirectory()) {
    throw new Refusal(`Destination is occupied and is not a repository directory: ${displayPath(source)}`)
  }
  await verifiedBare(source, identity, signal)
  return { source, action: "open" }
}

// --- The directories a clone is made in ---

/** A directory held open. Another one can take its name, but not its identity. */
class HeldDirectory {
  readonly shown: string    // its path for the user and for Git
  readonly path: string     // the name to check: its entry in the held parent, if it was opened through one
  readonly fd: number
  readonly pinned: boolean  // whether at() leads to the directory itself, wherever it's moved
  readonly #info: BigIntStats

  /** pinnable: false acts as on a file system without paths to a held directory. */
  constructor(path: string, shown = path, pinnable = true) {
    this.path = path
    this.shown = shown
    this.fd = openSync(path, fsConstants.O_RDONLY | fsConstants.O_DIRECTORY | fsConstants.O_NOFOLLOW)
    this.#info = fstatSync(this.fd, { bigint: true })
    this.pinned = pinnable && !this.#unreachable()
  }

  /** Hold the directory that is the entry name of this one. */
  child(name: string): HeldDirectory {
    return new HeldDirectory(this.at(name), join(this.shown, name), this.pinned)
  }

  /** Its identity, as `stat -f %d:%i` prints it. */
  get id(): string {
    return `${this.#info.dev}:${this.#info.ino}`
  }

  get #self(): string {
    return process.platform === "darwin" ? `/.vol/${this.#info.dev}/${this.#info.ino}` : `/proc/${process.pid}/fd/${this.fd}`
  }

  #is(info: BigIntStats | undefined): boolean {
    return info !== undefined && info.dev === this.#info.dev && info.ino === this.#info.ino
  }

  /** No path leads to the directory itself: it's deleted, or the file system has no such paths. */
  #unreachable(): boolean {
    try {
      const info = statSync(this.#self, { bigint: true })
      return !this.#is(info) || info.nlink === 0n
    } catch {
      return true
    }
  }

  isAt(path: string): boolean {
    try {
      return this.#is(entry(path))
    } catch {
      return false
    }
  }

  get inPlace(): boolean {
    return this.isAt(this.path)
  }

  get deleted(): boolean {
    return this.pinned && this.#unreachable()
  }

  /** Refuse a directory that can't be the one mkdtemp has just made. */
  requireNew(): void {
    const info = this.#info
    if (info.uid !== BigInt(process.geteuid!())) throw new Refusal("It belongs to another user.")
    // Linux passes a parent's setgid bit on.
    if ((info.mode & 0o5777n) !== 0o700n) throw new Refusal("Its permissions aren't 0700.")
    if (readdirSync(this.at()).length > 0) throw new Refusal("It isn't empty.")
  }

  /** A path to entry name in this directory: through the directory itself, or else by its name, checked just now. */
  at(name = "."): string {
    if (this.pinned) return `${this.#self}/${name}`
    if (!this.inPlace) throw new Refusal(`Selected directory changed: ${displayPath(this.shown)}`)
    return join(this.path, name)
  }

  /** Options that run Git in the directory itself. By its name, Git refuses to run once that is another directory's. */
  get inside(): Pick<GitOptions, "cwd" | "cwdIdentity"> {
    return this.pinned ? { cwd: this.#self } : { cwd: this.path, cwdIdentity: this.id }
  }

  /** Where it is now, as far as can be told. */
  get location(): string {
    if (this.pinned) {
      const pwd = spawnSync("/bin/pwd", ["-P"], { cwd: this.#self, env: {}, encoding: "utf8" })
      if (pwd.status === 0) return pwd.stdout.replace(/\n$/, "")
    }
    return this.shown
  }

  close(): void {
    closeSync(this.fd)
  }
}

/** Refuse unless parent is still what its path leads to, without a symlink. */
function requireUnchanged(parent: HeldDirectory): void {
  const result = unchangedDirectory(parent.shown)
  if (!result.ok) throw new Refusal(result.reason)
  if (!parent.inPlace) throw new Refusal(`Selected directory changed: ${displayPath(parent.shown)}`)
}

// --- Publication (D6) ---

const PERL = "/usr/bin/perl"

// renameatx_np(from's directory, from, to's directory, to, RENAME_EXCL). It opens the two directories itself, because the
// native build can't hand open ones to a program, and goes on only if they are the held ones: `device:inode`. Prints 0, or
// errno and its description, or nothing if one of them isn't. 0x100000 is O_DIRECTORY.
const RENAME_EXCL = `sub held {
  sysopen(my $directory, $_[0], 0x100000) or exit;
  my @at = stat $directory;
  "$at[0]:$at[1]" eq $_[1] or exit;
  $directory
}
my ($from, $to) = (held(@ARGV[0, 1]), held(@ARGV[3, 4]));
print syscall(488, fileno $from, $ARGV[2], fileno $to, $ARGV[5], 4) == 0 ? 0 : ($! + 0) . " $!"`

function appeared(destination: string): Refusal {
  return new Refusal(`Destination appeared while cloning and was left as it is: ${displayPath(destination)}`)
}

function notMoved(reason: string): Refusal {
  return new Refusal(`Couldn't move the finished clone into place. ${reason}`)
}

interface Move { stage: HeldDirectory; name: string; parent: HeldDirectory; leaf: string; perl: string }

/** Make stage's entry name parent's entry leaf with macOS's no-replace rename. False: there is none here, and nothing was moved. */
function renameExclusive({ stage, name, parent, leaf, perl }: Move): boolean {
  if (process.platform !== "darwin") return false   // the system call number is macOS's
  const destination = join(parent.shown, leaf)
  // An empty environment: PERL5OPT and the like can't change the script, and the description is in English.
  const renamed = spawnSync(perl, ["-e", RENAME_EXCL, "--", stage.at(), stage.id, name, parent.at(), parent.id, leaf],
    { cwd: "/", env: {}, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
  const answer = /^(\d+)(?: (.+))?$/.exec(renamed.stdout ?? "")
  if (!answer) return false   // perl is missing or broken
  const errno = Number(answer[1])
  if (errno === 0) return true
  if (errno === constants.errno.ENOTSUP) return false   // the file system has no such rename
  if (errno === constants.errno.EEXIST) throw appeared(destination)
  throw notMoved(`${answer[2]}: ${displayPath(destination)}`)
}

/** Make stage's entry name parent's entry leaf in one step, only if nothing is there. See the file header. */
function publish(move: Move): void {
  if (renameExclusive(move)) return
  const { stage, name, parent, leaf } = move
  const destination = join(parent.shown, leaf)
  const [from, to] = [stage.at(name), parent.at(leaf)]
  // A plain rename replaces an empty directory, so claim the name first. The kernel refuses the rename if the claim
  // is no longer an empty directory.
  try {
    mkdirSync(to, { mode: 0o700 })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") throw appeared(destination)
    throw notMoved(explain(error, destination))
  }
  let claim: BigIntStats | undefined
  try {
    claim = entry(to)
    renameSync(from, to)
  } catch (error) {
    try {
      const now = entry(to)
      if (claim && now && now.dev === claim.dev && now.ino === claim.ino) rmdirSync(to)
    } catch {
      // Someone is using the claimed directory now; it's theirs.
    }
    throw notMoved(explain(error, destination))
  }
}

// --- Cleanup ---

// Processes of a killed Git can still finish a write; retry a directory that isn't empty yet.
const RETRIES = 5
const RETRY_MS = 50

function requireOwnStage(stage: HeldDirectory): void {
  if (!stage.inPlace) throw new Refusal("It was moved or replaced")
}

/** What to remove, recursively, before removeEmptied(stage). The stage is createStage's, so it was empty at first. */
function contents(stage: HeldDirectory): string[] {
  requireOwnStage(stage)
  const paths = readdirSync(stage.at()).map((name) => stage.at(name))
  if (stage.pinned) return paths
  for (const path of paths) rmdirSync(path)   // by name, so only what is empty
  return []
}

function removeEmptied(stage: HeldDirectory): void {
  requireOwnStage(stage)
  rmdirSync(stage.path)
}

function leftBehind(stage: HeldDirectory, error: unknown): string {
  const { location } = stage
  const reason = error instanceof Refusal ? `${error.message}: ${displayPath(location)}` : explain(error, location)
  return `Couldn't remove the temporary clone. ${reason}`
}

// --- The clone ---

/** Make a private staging directory in parent and hold it. What can't be verified as the new one is left and named. */
function createStage(parent: HeldDirectory): HeldDirectory {
  const created = step(parent.shown, () => mkdtempSync(parent.at(".rex-clone-")))
  const name = basename(created)
  let stage: HeldDirectory | undefined
  try {
    stage = parent.child(name)
    stage.requireNew()
    return stage
  } catch (error) {
    stage?.close()
    const path = join(parent.location, name)
    const reason = error instanceof Refusal ? error.message : explain(error, path)
    throw new Refusal(`Couldn't verify the new temporary directory. ${reason}` +
      (lexists(created) ? `\nIt was left at ${displayPath(path)}` : ""))
  }
}

/**
 * Options that keep hooks from running in the clone of ssh to be made at container/.bare. Configuration can be for one
 * directory or remote only, so Git lists it for a stand-in repository there.
 */
async function withoutHooks(container: HeldDirectory, ssh: string, list: (gitDir: string) => Promise<string[]>): Promise<string[]> {
  const bare = join(container.shown, ".bare")
  const directories = [".bare", ".bare/objects", ".bare/refs"]
  const files = {
    ".bare/HEAD": "ref: refs/heads/main\n",
    ".bare/config": `[core]\n\tbare = true\n[remote "origin"]\n\turl = ${ssh}\n`,
  }
  step(bare, () => {
    for (const name of directories) mkdirSync(container.at(name))
    for (const [name, text] of Object.entries(files)) writeFileSync(container.at(name), text, { flag: "wx" })
  })
  const options = await list("--git-dir=" + bare)
  step(bare, () => {
    for (const name of Object.keys(files)) unlinkSync(container.at(name))
    for (const name of directories.toReversed()) rmdirSync(container.at(name))
  })
  return options
}

function requireInPlace(stage: HeldDirectory): void {
  if (!stage.inPlace) throw new Refusal("The temporary clone was moved or replaced while cloning.")
}

/** Make container, an empty directory of stage, a bare container of identity. It calls `started` as each Git has started. */
async function fill(container: HeldDirectory, stage: HeldDirectory, identity: string,
                    started: () => void, signal?: AbortSignal): Promise<void> {
  const ssh = sshAddress(identity)
  try {
    const options = await withoutHooks(container, ssh, (gitDir) => {
      const listing = noHooks(gitDir, { signal })
      started()
      return listing
    })
    requireInPlace(stage)
    // The remote is named origin even if the user's configuration prefers another name.
    const cloning = gitChecked([...options, "-c", "clone.defaultRemoteName=origin", "clone", "--bare", "--template=",
      "--", ssh, ".bare"], { ...container.inside, allowTransport: true, signal })
    started()
    await cloning
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
    throw new Refusal(`Couldn't clone ${identity} from github.com: ${error.message}`)
  }
  step(join(container.shown, ".git"), () => writeFileSync(container.at(".git"), "gitdir: ./.bare\n", { flag: "wx" }))
  const configuring = gitChecked(["--git-dir=.bare", "config", "--local", "--replace-all", "remote.origin.fetch", ORIGIN_FETCH],
    { ...container.inside, signal })
  started()
  await configuring
}

/** Clone in stage, publish the result as parent's entry leaf, and remove stage whatever happens. */
async function cloneThrough(stage: HeldDirectory, parent: HeldDirectory, leaf: string, identity: string, perl: string,
                            signal?: AbortSignal): Promise<void> {
  const destination = join(parent.shown, leaf)
  const discardOnExit = () => {
    if (stage.deleted) return
    try {
      for (const path of contents(stage)) rmSync(path, { recursive: true, force: true, maxRetries: RETRIES, retryDelay: RETRY_MS })
      removeEmptied(stage)
    } catch (error) {
      try {
        writeSync(2, leftBehind(stage, error) + "\n")
      } catch {
        // Nothing can be reported any more.
      }
    }
  }
  const discard = async (outcome: string) => {
    if (stage.deleted) return
    try {
      for (const path of contents(stage)) await rm(path, { recursive: true, force: true, maxRetries: RETRIES, retryDelay: RETRY_MS })
      removeEmptied(stage)
    } catch (error) {
      throw new Refusal(`${outcome}\n${leftBehind(stage, error)}`)
    }
  }
  const started = () => {
    // Exit listeners run in order. Follow the runner's, added as Git started, which kills Git.
    process.off("exit", discardOnExit)
    process.on("exit", discardOnExit)
  }

  let container: HeldDirectory | undefined
  try {
    container = step(join(stage.shown, "container"), () => {
      mkdirSync(stage.at("container"), { mode: 0o700 })
      return stage.child("container")
    })
    await fill(container, stage, identity, started, signal)
    signal?.throwIfAborted()
    requireUnchanged(parent)
    requireInPlace(stage)
    publish({ stage, name: "container", parent, leaf, perl })
    // The rename went into the held parent, which may have been moved just before.
    if (!container.isAt(destination)) {
      throw new Refusal(`Destination changed as the finished clone was moved into place: ${displayPath(destination)}\n` +
        `The clone is at ${displayPath(container.location)}`)
    }
  } catch (error) {
    await discard(signal?.aborted ? "The clone was cancelled." : (error as Error).message)
    throw error
  } finally {
    process.off("exit", discardOnExit)
    container?.close()
  }
  await discard(`Cloned to ${displayPath(destination)}.`)
}

/**
 * The options are for tests: the perl for macOS's native rename (one that doesn't exist forces the fallback), and
 * `pinnable: false` for a file system without paths to held directories.
 */
export async function prepareClone(
  identity: string, source: string, signal?: AbortSignal,
  { perl = PERL, pinnable = true }: { perl?: string; pinnable?: boolean } = {},
): Promise<void> {
  signal?.throwIfAborted()
  const found = await inspectDestination(identity, source, "/", signal)
  if (found.source !== source || found.action !== "clone") {
    throw new Refusal("Destination changed; inspect it again before continuing.")
  }
  const directory = dirname(source)
  const parent = step(directory, () => {
    mkdirSync(directory, { recursive: true })
    return new HeldDirectory(directory, directory, pinnable)
  })
  try {
    requireUnchanged(parent)
    const stage = createStage(parent)
    try {
      await cloneThrough(stage, parent, basename(source), identity, perl, signal)
    } finally {
      stage.close()
    }
  } finally {
    parent.close()
  }
}
