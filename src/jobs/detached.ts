// Detached jobs: requests that must outlive the launcher pane (B9–B11, A83, A87).
//
// Closing the pane hangs up its terminal, so a submitted creation or switch runs
// in a second copy of this program, `… job KIND PAYLOAD_FILE`, in its own
// session with no terminal. The job makes the request, records history and
// writes a result file. The launcher waits for that file, or stops waiting:
// that never cancels the job.
//
// Each job has its own private directory, job-XXXXXX, in the caller's directory,
// which must be private too: else others could replace the job's.
//   payload.json   what to do (written before the job starts)
//   result.json    the outcome, complete once it exists (renamed from result.partial)
//   stderr         the job's diagnostics
//   abandoned      the launcher stopped waiting; whoever comes last cleans up
// The caller's directory must outlive the launcher: don't remove it on exit.
//
// The launcher and the job each hold that directory open, and reach its files
// only through it (HeldDirectory), so whatever takes its name is never read,
// written or removed. The job gets the directory's identity in its environment
// and refuses to begin in any other one. If the directory is lost, there's no
// telling what the job did: waitJob rejects with a JobLostError.
//
// Cleanup removes the files listed above by name, then the directory if that
// leaves it empty; nothing is removed recursively. Only startJob's launcher and
// its job clean up: a directory's name, or what's in it, proves nothing. If
// something is left, the launcher is told with the job's result, which stands.
// After a dismissal there's nobody left to tell.
//
// Remaining limits, all of them about other processes of the same user:
//   - mkdtemp returns a name, not a handle. If that name changes hands before
//     it's opened, microseconds later, the job is refused, unless the other
//     directory is private and empty too: then it's used as the job's own.
//   - Linux can't remove a directory through a handle, so the last rmdir goes by
//     its name, even with /proc. One that was moved away is emptied and stays; and
//     an empty one that takes the name between the last check and the rmdir is
//     removed in its place. One with anything in it never is.
//   - Where no path leads to a held directory (a file system without /.vol, no
//     /proc), its name is checked before each step instead, and the step then goes
//     by that name. In a replacement made in between the two, one of the files
//     above can still be read, written or removed, if it has one of that name; and
//     if it's empty, it can be removed itself. One that has been noticed is left
//     alone, and so are the job's own files, wherever they are now.
//   - What is put into the job's own directory is taken for the job's.
import { spawn } from "node:child_process"
import type { BigIntStats } from "node:fs"
import {
  closeSync, constants, existsSync, fstatSync, mkdtempSync, openSync, readFileSync, readdirSync, renameSync, rmdirSync, statSync,
  unlinkSync, writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { preparePrivateDirectory, unsafeDirectory } from "../launch/lock.ts"
import { systemReason } from "../rex/client.ts"

const POLL_MS = 25
const PAYLOAD = "payload.json"
const RESULT = "result.json"
const PARTIAL = "result.partial"
const STDERR = "stderr"
const ABANDONED = "abandoned"
/** Everything that this module puts in a job directory. */
const FILES = [PAYLOAD, PARTIAL, RESULT, STDERR, ABANDONED]

/** Tells a job which directory is its own. */
const DIRECTORY_ID = "SESESSIONIST_JOB_DIRECTORY"

/** There's no result and there won't be one, so what the job had already requested may still take effect. */
export class JobLostError extends Error {
  override name = "JobLostError"
}

/** A job directory can't be reached any more: it was removed, or something else has its name and it can't be followed. */
class LostDirectory extends Error {}

const reasonOf = (error: unknown) => (error instanceof LostDirectory ? "it was moved, replaced or removed" : systemReason(error))

interface Job {
  directory: HeldDirectory
  /** Whether startJob made the directory for this job, so that this process may clean up. */
  made: boolean
  /** How it ended, once it has, if this process started it. */
  ended?: string
}

// By result path: the jobs this process started, or the one it is.
const jobs = new Map<string, Job>()

/** A job directory, held open: another one can take its name, but not its identity. */
class HeldDirectory {
  readonly path: string
  readonly #fd: number
  readonly #info: BigIntStats
  /** Leads to the directory itself, wherever it's moved; or its path, where there's no such thing. */
  readonly #handle: string

  /** Throws unless it's a real directory that only this user can use. */
  constructor(path: string) {
    this.path = path
    try {
      this.#fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === "ELOOP" || code === "ENOTDIR") throw new Error(unsafeDirectory(path, "job")) // a link, or no directory
      throw new Error(`Couldn't open the job directory ${path}: ${systemReason(error)}`)
    }
    this.#info = fstatSync(this.#fd, { bigint: true })
    if (this.#info.uid !== BigInt(process.getuid!()) || (this.#info.mode & 0o077n) !== 0n) {
      this.close()
      throw new Error(unsafeDirectory(path, "job"))
    }
    const handle = process.platform === "darwin" ? `/.vol/${this.#info.dev}/${this.#info.ino}` : `/proc/${process.pid}/fd/${this.#fd}`
    this.#handle = this.#isAt(handle) ? handle : path
  }

  get id(): string {
    return `${this.#info.dev}:${this.#info.ino}`
  }

  #isAt(path: string): boolean {
    try {
      const info = statSync(path, { bigint: true })
      return info.dev === this.#info.dev && info.ino === this.#info.ino && info.nlink > 0n // 0: removed, but still open
    } catch {
      return false
    }
  }

  /** The path to use for a file in this directory, right now. Throws a LostDirectory if there's none. */
  at(name: string): string {
    if (this.#isAt(this.#handle)) return join(this.#handle, name)
    throw new LostDirectory(`The job directory was removed or replaced: ${this.path}`)
  }

  /** The text of a file in this directory, or undefined if there's none. */
  read(name: string): string | undefined {
    let text
    try {
      text = readFileSync(this.at(name), "utf8")
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    }
    this.at(name) // else it's no answer: a removed directory has no files, and a name can have changed hands
    return text
  }

  has(name: string): boolean {
    try {
      return existsSync(this.at(name))
    } catch {
      return false
    }
  }

  isEmpty(): boolean {
    return readdirSync(this.at(".")).length === 0
  }

  /** Remove the job's files, and the directory unless there's more in it. Returns what to say if something is left, or may be. */
  remove(): string | undefined {
    const failures: unknown[] = []
    for (const name of FILES) {
      try {
        unlinkSync(this.at(name))
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") failures.push(error)
      }
    }
    try {
      const path = this.#handle.startsWith("/proc/") ? this.path : this.#handle // the former is a link
      if (!this.#isAt(path)) throw new LostDirectory()
      rmdirSync(path)
      return undefined
    } catch (error) {
      return `Couldn't clean up the job directory ${this.path}: ${reasonOf(failures[0] ?? error)}`
    }
  }

  close(): void {
    closeSync(this.#fd)
  }
}

/**
 * Start `argv0… job KIND PAYLOAD_FILE` in its own session. `argv0` is the
 * runtime and the program, e.g. [process.execPath, bundle]. `dir` is created if
 * it's missing, but not its parent. Throws if others could use `dir`, or if the
 * job couldn't be started; in either case nothing was requested.
 */
export function startJob(kind: string, payload: unknown, opts: { dir: string; argv0: string[] }): { resultPath: string; pid: number } {
  const [file, ...args] = opts.argv0
  if (file === undefined) throw new Error("startJob: argv0 is empty.")
  const text = encode(payload)
  const unsafe = preparePrivateDirectory(opts.dir, "job")
  if (unsafe !== undefined) throw new Error(unsafe)
  const directory = new HeldDirectory(mkdtempSync(join(opts.dir, "job-"))) // 0700
  let made = false
  let stderr: number | undefined
  try {
    // Until now, only its name says that it's the new one. A new one is empty.
    if (!directory.isEmpty()) throw new Error(`The new job directory was replaced, and nothing in it was touched: ${directory.path}`)
    made = true
    writeFileSync(directory.at(PAYLOAD), text, { flag: "wx", mode: 0o600 })
    stderr = openSync(directory.at(STDERR), "ax", 0o600)
    const child = spawn(file, [...args, "job", kind, join(directory.path, PAYLOAD)], {
      detached: true, stdio: ["ignore", "ignore", stderr], env: { ...process.env, [DIRECTORY_ID]: directory.id },
    })
    child.once("error", () => {}) // reported below: a failed start has no PID
    if (child.pid === undefined) throw new Error(`Couldn't run ${file}.`)
    const job: Job = { directory, made }
    child.once("exit", (code, signal) => (job.ended = signal ? `signal ${signal}` : `exit ${code}`))
    child.unref()
    const resultPath = join(directory.path, RESULT)
    jobs.set(resultPath, job)
    return { resultPath, pid: child.pid }
  } catch (error) {
    const left = made ? directory.remove() : undefined
    directory.close()
    if (left === undefined) throw error
    throw new Error(`${error instanceof Error ? error.message : String(error)}\n${left}`)
  } finally {
    if (stderr !== undefined) closeSync(stderr)
  }
}

/** In the job: its payload, and where its result goes. Throws if others could have changed them, or if it's not its own directory. */
export function openJob(payloadPath: string): { payload: unknown; resultPath: string } {
  const expected = process.env[DIRECTORY_ID]
  delete process.env[DIRECTORY_ID] // not for the programs that the job runs
  const directory = new HeldDirectory(dirname(payloadPath))
  try {
    if (expected !== undefined && expected !== directory.id) {
      throw new Error(`The job directory was replaced before the job began, so nothing was requested: ${directory.path}`)
    }
    const payload: unknown = JSON.parse(readFileSync(directory.at(PAYLOAD), "utf8"))
    const resultPath = join(directory.path, RESULT)
    jobs.set(resultPath, { directory, made: expected !== undefined })
    return { payload, resultPath }
  } catch (error) {
    directory.close()
    throw error
  }
}

/**
 * In the job: publish the result, all at once. Do this last, and once; nothing
 * may be left to do for a launcher that's gone. Throws, and publishes nothing,
 * if the directory that openJob opened is lost.
 */
export function writeJobResult(resultPath: string, value: unknown): void {
  const job = jobs.get(resultPath)
  if (job === undefined) throw new Error(`Not an open job's result: ${resultPath}`)
  const { directory, made } = job
  try {
    writeFileSync(directory.at(PARTIAL), encode(value), { mode: 0o600 })
    renameSync(directory.at(PARTIAL), directory.at(RESULT))
    // The launcher marks the job before it looks for a result, so one of us sees the other.
    if (made && directory.has(ABANDONED)) directory.remove()
  } finally {
    release(resultPath, job)
  }
}

/**
 * Wait for the job's result, then remove its files. Rejects with JobLostError if
 * a job started by this process ends without one, or if its directory is lost.
 * Aborting stops the waiting (rejecting with the signal's reason), never the job.
 *
 * `onLeftover` is called before this resolves if the job's files couldn't all be
 * removed, with what to tell the user. That doesn't make the result less certain.
 * A JobLostError says it itself.
 */
export async function waitJob(resultPath: string, signal?: AbortSignal, onLeftover?: (warning: string) => void): Promise<unknown> {
  const job = jobs.get(resultPath) ?? { directory: new HeldDirectory(dirname(resultPath)), made: false }
  const { directory, made } = job
  try {
    while (true) {
      signal?.throwIfAborted()
      const ended = job.ended // before looking: a job's result precedes its end
      const result = directory.read(RESULT)
      if (result === undefined && ended === undefined) {
        await sleep(POLL_MS, undefined, { signal })
        continue
      }
      const lost = result === undefined ? lostMessage(directory, ended!) : undefined
      const left = made ? directory.remove() : undefined
      if (lost !== undefined) throw new JobLostError(left === undefined ? lost : `${lost}\n${left}`)
      if (left !== undefined) onLeftover?.(left)
      return JSON.parse(result!)
    }
  } catch (error) {
    if (signal?.aborted) {
      abandon(job)
      throw signal.reason
    }
    if (error instanceof LostDirectory) throw new JobLostError(`${error.message}\nThe request may or may not have been carried out.`)
    throw error
  } finally {
    release(resultPath, job)
  }
}

function abandon({ directory, made, ended }: Job): void {
  if (!made) return
  try {
    writeFileSync(directory.at(ABANDONED), "", { mode: 0o600 })
    if (ended !== undefined || directory.has(RESULT)) directory.remove()
  } catch {
    // The directory is lost, and nothing else is touched.
  }
}

function release(resultPath: string, { directory }: Job): void {
  jobs.delete(resultPath)
  directory.close()
}

function lostMessage(directory: HeldDirectory, ended: string): string {
  let stderr = ""
  try {
    stderr = directory.read(STDERR)?.trim() ?? ""
  } catch {
    // The status alone will do.
  }
  return `The launch helper ended without a result (${ended}).${stderr ? `\n${stderr}` : ""}`
}

function encode(value: unknown): string {
  return JSON.stringify(value ?? null)
}
