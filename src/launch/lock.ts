// The creation lock (B5, D4): one launch at a time per Rex server checks the
// running names and creates its session. Launches on other servers don't wait.
//
// The lock is a directory holding one uniquely named owner file. Each contender
// prepares its own directory, owner file included, and renames it to the lock's
// name: rename(2) succeeds only if that name is free or an empty directory, so
// there's never a lock without an owner. Releasing the lock, and taking over a
// dead owner's, unlink exactly that owner's file and so can't touch a newer lock.
//
// Nothing expires by age. An owner is dead when its process is gone or its PID
// now belongs to another process.
import { spawnSync } from "node:child_process"
import { createHash, randomUUID } from "node:crypto"
import {
  lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, renameSync, rmdirSync, rmSync, statSync, unlinkSync, writeFileSync,
} from "node:fs"
import { basename, dirname, join, resolve } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { checkServer, systemReason } from "../rex/client.ts"

export const BUSY = "Another launch is creating a session. Try again shortly."

const DIRECTORY = `rex-sesessionist-${process.getuid!()}`

/** The private per-user directory for this plugin's temporary files, such as its jobs'. Not for the lock. */
export function privateDirectory(env: NodeJS.ProcessEnv = process.env): string {
  return join(env.TMPDIR?.startsWith("/") ? env.TMPDIR : "/tmp", DIRECTORY)
}

/**
 * Where the locks are: one place per user, whatever TMPDIR or state directory a pane has. Two launchers on one server
 * must find the same lock.
 */
export function lockDirectory(): string {
  return join("/tmp", DIRECTORY)
}

/** The identity of `dir`, if it's a real directory that only this user can use. A symlink isn't one. */
export function privateDirectoryId(dir: string): string | undefined {
  const info = lstatSync(resolve(dir), { bigint: true, throwIfNoEntry: false }) // resolved: "link/" would be followed
  if (!info?.isDirectory() || info.uid !== BigInt(process.getuid!()) || (info.mode & 0o077n) !== 0n) return undefined
  return `${info.dev}:${info.ino}`
}

/**
 * Create `dir` if it's missing (but not its parent) and check that only this user can use it, so that nobody else can
 * read, replace or redirect what is put there. Returns why it can't be used; `use` says what it's for.
 */
export function preparePrivateDirectory(dir: string, use: string): string | undefined {
  try {
    mkdirSync(dir, { mode: 0o700 })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
      return `Couldn't create the ${use} directory ${dir}: ${systemReason(error)}`
    }
  }
  return privateDirectoryId(dir) === undefined ? unsafeDirectory(dir, use) : undefined
}

export const unsafeDirectory = (dir: string, use: string) => `Unsafe ${use} directory ${dir} (needs a private directory owned by you).`

/**
 * What identifies the server's socket, however REX_SERVER spells its path: the
 * device and inode of the socket's directory, and the name that directory holds
 * the socket under. On macOS that covers other letter case and Unicode
 * normalization too. Without a socket there yet, the name is the path's own;
 * without a directory either, the key is the path itself.
 *
 * Throws if no file could have that path.
 */
export function lockKey(server: string): string {
  const path = realPath(socketPath(server))
  const directory = dirname(path)
  let folder
  try {
    folder = statSync(directory, { bigint: true })
  } catch {
    return path
  }
  return `${folder.dev}:${folder.ino}/${storedName(path) ?? basename(path)}`
}

// The percent-decoded path after "unix:" and an optional "//", as a URL parser reads it.
function socketPath(server: string): string {
  const url = server.replace(/[\t\r\n]/g, "")
  const encoded = url.replace(/^unix:(\/\/)?/, "").replace(/[?#].*$/s, "")
  const bytes = encoded.replace(/(?:%[0-9a-fA-F]{2})+/g, (run) => Buffer.from(run.replaceAll("%", ""), "hex").toString("utf8"))
  if (bytes.includes("\0")) throw new Error("The socket path contains a NUL byte.")
  return bytes
}

// Resolve every symlink and "..", one component at a time, as the kernel would.
// Unlike fs.realpath, what doesn't exist (yet) is kept as it is. A symlink loop
// is kept too: there is no server behind it.
function realPath(path: string): string {
  const pending = (path.startsWith("/") ? path : `${process.cwd()}/${path}`).split("/").reverse()
  let links = 0
  let done = "/"
  while (pending.length > 0) {
    const part = pending.pop()
    if (!part || part === ".") continue
    if (part === "..") {
      done = dirname(done)
      continue
    }
    const next = join(done, part)
    let target
    try {
      target = links < 40 ? readlinkSync(next) : undefined
    } catch {
      target = undefined // not a symlink, or nothing there
    }
    if (target === undefined) {
      done = next
      continue
    }
    links++
    if (target.startsWith("/")) done = "/"
    pending.push(...target.split("/").reverse())
  }
  return done
}

function storedName(path: string): string | undefined {
  try {
    const socket = statSync(path, { bigint: true })
    const directory = dirname(path)
    return readdirSync(directory).sort().find((name) => {
      const entry = lstatSync(join(directory, name), { bigint: true, throwIfNoEntry: false })
      return entry?.ino === socket.ino && entry.dev === socket.dev
    })
  } catch {
    return undefined
  }
}

export interface LockOptions {
  /** The private directory for lock files; created if missing. Default: lockDirectory(). */
  dir?: string
  /** Stops the waiting, and leaves nothing behind. Once `fn` runs, it's up to `fn` to heed the signal. */
  signal?: AbortSignal
  /** How long to wait for another launch. */
  timeoutMs?: number
  retryMs?: number
}

/**
 * Run `fn` while holding the creation lock of `server`, waiting for another
 * launch if necessary. A failure to get the lock is returned as a message, with
 * `aborted` if the signal stopped the waiting; `fn` didn't run. If `fn` throws,
 * the lock is released and the error passes through.
 */
export async function withCreationLock<T>(
  server: string,
  fn: () => Promise<T>,
  opts: LockOptions = {},
): Promise<{ ok: true; value: T } | { ok: false; message: string; aborted?: true }> {
  const { dir = lockDirectory(), signal, timeoutMs = 5000, retryMs = 100 } = opts
  const checked = checkServer(server)
  if (!checked.ok) return { ok: false, message: checked.message }
  let key
  try {
    key = lockKey(server)
  } catch {
    return { ok: false, message: `REX_SERVER must name the local unix server (got: '${server}').` }
  }
  const stopped = "Stopped waiting for the launch lock."
  if (signal?.aborted) return { ok: false, message: stopped, aborted: true }
  const unsafe = preparePrivateDirectory(dir, "launch lock")
  if (unsafe !== undefined) return { ok: false, message: unsafe }

  const lock = join(dir, `create-${createHash("sha256").update(key).digest("hex").slice(0, 16)}.lock`)
  const owner = `owner-${randomUUID()}`
  const prepared = `${lock}.${owner}`
  try {
    mkdirSync(prepared, { mode: 0o700 })
    writeFileSync(join(prepared, owner), JSON.stringify({ pid: process.pid, started: ownStart() } satisfies Owner), { mode: 0o600 })
    const deadline = performance.now() + timeoutMs
    let expired = false
    while (!publish(prepared, lock)) {
      const { freed, problem } = removeDeadOwners(lock)
      if (expired) {
        rmSync(prepared, { recursive: true, force: true })
        return { ok: false, message: problem ?? BUSY }
      }
      expired = performance.now() >= deadline // then try once more: the lock may be free only now
      if (!freed && !expired) await sleep(retryMs, undefined, { signal })
    }
  } catch (error) {
    // Synchronously after an abort: the launcher may be about to exit.
    rmSync(prepared, { recursive: true, force: true })
    if (signal?.aborted) return { ok: false, message: stopped, aborted: true }
    return { ok: false, message: `Couldn't open the launch lock: ${systemReason(error)}` }
  }

  try {
    return { ok: true, value: await fn() }
  } finally {
    release(lock, owner)
  }
}

function publish(prepared: string, lock: string): boolean {
  try {
    renameSync(prepared, lock)
    return true
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === "ENOTEMPTY" || code === "EEXIST") return false
    throw error
  }
}

function release(lock: string, owner: string): void {
  try {
    unlinkSync(join(lock, owner))
    rmdirSync(lock) // fails if another launch already took the emptied lock
  } catch {
    // The lock is free, or becomes stale when this process ends.
  }
}

interface Owner {
  pid: number
  /** When the process started, to tell it from a later one with the same PID. Null if unknown. */
  started: string | null
}

// `freed` if the lock may be free now, so that trying again at once makes
// progress. An owner that can't be read may be alive: it's waited for like any
// other, and `problem` says what's wrong with it.
function removeDeadOwners(lock: string): { freed: boolean; problem?: string } {
  let freed = false
  for (const name of entries(lock)) {
    const file = join(lock, name)
    let text
    try {
      text = readFileSync(file, "utf8")
    } catch (error) {
      if (!lstatSync(file, { throwIfNoEntry: false })) return { freed: true } // just released
      return { freed: false, problem: `Couldn't read the launch lock ${file}: ${systemReason(error)}` }
    }
    if (isAlive(parseOwner(text))) return { freed: false }
    rmSync(file, { force: true })
    freed = true
  }
  return { freed }
}

function entries(lock: string): string[] {
  try {
    return readdirSync(lock)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
}

// An owner file is complete before its lock exists, so a malformed one was
// damaged by a system crash, which its owner didn't survive either.
function parseOwner(text: string): Owner | undefined {
  try {
    const { pid, started } = JSON.parse(text) as Owner
    return Number.isInteger(pid) && pid > 0 ? { pid, started } : undefined
  } catch {
    return undefined
  }
}

function isAlive(owner: Owner | undefined): boolean {
  if (!owner) return false
  try {
    process.kill(owner.pid, 0)
  } catch {
    return false // no such process, or another user's: not a launch of ours
  }
  const started = owner.started === null ? null : processStart(owner.pid)
  return started === null || started === owner.started
}

let ownStarted: string | null | undefined
function ownStart(): string | null {
  return (ownStarted ??= processStart(process.pid))
}

// An identity of the process that has this PID now, or null if it can't be determined.
function processStart(pid: number): string | null {
  try {
    // Linux: field 22, in clock ticks since boot. The second field may contain anything, up to the last ")".
    const stat = readFileSync(`/proc/${pid}/stat`, "latin1")
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19] ?? null
  } catch {
    const ps = spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], {
      encoding: "utf8",
      env: { PATH: "/bin:/usr/bin", LC_ALL: "C", TZ: "UTC" },
      stdio: ["ignore", "pipe", "ignore"],
    })
    const started = ps.status === 0 ? ps.stdout.trim() : ""
    return started === "" ? null : started
  }
}
