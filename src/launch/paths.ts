// Source directories: project roots, typed paths, creating a directory and
// zoxide (A25, B3, B16, B17, B20). The folder screen's search is in src/folders/.
//
// Nothing here changes the filesystem except createDirectory.
//
// Paths are joined literally and never normalised lexically: "link/.." means
// the parent of the link's target. Reasons are plain text, one line per "\n";
// a path with unprintable characters appears in them quoted and escaped.

import { spawn } from "node:child_process"
import {
  accessSync, closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readlinkSync, statSync,
  type Stats,
} from "node:fs"
import { constants as osConstants } from "node:os"
import { stripVTControlCharacters } from "node:util"
import type { Preset, Project, RunResult } from "../types.ts"

export type PathResult = { ok: true; path: string } | { ok: false; reason: string }

/** birthtimeMs tells a directory from a replacement that got its recycled inode. */
export interface DirIdentity { dev: number; ino: number; birthtimeMs?: number }

/** A directory to create, as it was reviewed. */
export interface NewDirectory {
  /** Where it would be, canonical. */
  path: string
  /** Its parent then. Without one, createDirectory says why. */
  parent?: { dev: number; ino: number }
  /** The absolute path that was asked for, resolved again at creation. */
  literal: string
}

/** A path as a screen shows it: quoted and escaped if any character is unprintable. */
export function displayPath(path: string): string {
  const unprintable = /(?! )[\p{C}\p{Z}]/u
  if (!unprintable.test(path)) return path
  let shown = ""
  for (const char of path) {
    const code = char.codePointAt(0)!
    if (char === "\n") shown += "\\n"
    else if (char === "\r") shown += "\\r"
    else if (char === "\t") shown += "\\t"
    else if (char === "\\" || char === "'") shown += `\\${char}`
    else if (!unprintable.test(char)) shown += char
    else if (code <= 0xff) shown += `\\x${code.toString(16).padStart(2, "0")}`
    else if (code <= 0xffff) shown += `\\u${code.toString(16).padStart(4, "0")}`
    else shown += `\\U${code.toString(16).padStart(8, "0")}`
  }
  return `'${shown}'`
}

/** "ENOENT: no such file or directory, stat '/x'" → "No such file or directory: /x" */
function describeError(error: unknown, path: string): string {
  const message = error instanceof Error ? error.message : String(error)
  const reason = /^[A-Z][A-Z0-9_]*: (.+?)(?:, \w+.*)?$/s.exec(message)?.[1] ?? message
  return `${reason[0]?.toUpperCase() ?? ""}${reason.slice(1)}: ${displayPath(path)}`
}

function refusal(error: unknown): { ok: false; reason: string } {
  return { ok: false, reason: error instanceof Error ? error.message : String(error) }
}

/** Expand a leading "~" or "${HOME}" component. Throws if that needs a home that isn't absolute. */
export function expandHome(path: string, home: string): string {
  for (const prefix of ["~", "${HOME}"]) {
    if (path === prefix || path.startsWith(`${prefix}/`)) {
      if (!home.startsWith("/")) throw new Error("HOME is not an absolute path")
      return home + path.slice(prefix.length)
    }
  }
  return path
}

function joinPath(parent: string, name: string): string {
  return parent.endsWith("/") ? parent + name : `${parent}/${name}`
}

function absolutePath(input: string, base: string | undefined, home: string): string {
  if (!input) throw new Error("Enter a directory.")
  const path = expandHome(input, home)
  if (path.startsWith("/")) return path
  const from = base || home
  if (!from.startsWith("/")) throw new Error("Relative paths need an absolute layout base directory or HOME.")
  return joinPath(from, path)
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

/**
 * The canonical form of an existing absolute path. Neither of Node's own
 * functions will do. realpathSync drops ".." before following links.
 * realpathSync.native also corrects a name's case on macOS, so a source that was
 * recorded as typed would look changed.
 */
export function realPath(path: string): string {
  const pending = path.split("/").reverse()
  let current = "/"
  let links = 0
  while (pending.length) {
    const name = pending.pop()!
    if (!name || name === ".") continue
    if (name === "..") {
      current = parentOf(current)
      continue
    }
    const next = joinPath(current, name)
    let target: string | undefined
    try {
      // The kernel's own limit is lower: more links mean a loop made just now.
      if (lstatSync(next).isSymbolicLink() && ++links <= 1000) target = readlinkSync(next)
    } catch {
      // Gone or unreadable since the caller checked it: keep the literal name.
    }
    if (target === undefined) {
      current = next
      continue
    }
    if (target.startsWith("/")) current = "/"
    pending.push(...target.split("/").reverse())
  }
  return current
}

function parentOf(canonical: string): string {
  return canonical.slice(0, Math.max(1, canonical.lastIndexOf("/")))
}

function existingDirectory(path: string): string {
  if (!isDirectory(path)) throw new Error(`Directory not found: ${displayPath(path)}`)
  try {
    accessSync(path, constants.R_OK | constants.X_OK)
  } catch {
    throw new Error(`Directory not accessible: ${displayPath(path)}`)
  }
  return realPath(path)
}

/** The canonical directory a typed path names. `base` defaults to HOME. */
export function resolveSource(input: string, base: string | undefined, home: string): PathResult {
  try {
    return { ok: true, path: existingDirectory(absolutePath(input, base, home)) }
  } catch (error) {
    return refusal(error)
  }
}

/**
 * A project's canonical root. A refusal keeps the path that failed, including
 * any "..", for the unavailable row.
 */
export function projectRoot(
  project: Project, preset: Preset | undefined, home: string,
): { ok: true; path: string } | { ok: false; reason: string; path: string } {
  let path = project.root
  try {
    if (!path.startsWith("/")) {
      if (!preset) throw new Error(`Missing layout: ${project.preset}`)
      path = absolutePath(path, preset.base_dir, home)
    }
    return { ok: true, path: existingDirectory(path) }
  } catch (error) {
    return { ...refusal(error), path }
  }
}

/** Check a canonical source again (B21, submission) without following it to a substitute. */
export function unchangedDirectory(source: string): PathResult {
  try {
    if (existingDirectory(source) !== source) {
      throw new Error(`Selected directory changed: ${displayPath(source)}`)
    }
    return { ok: true, path: source }
  } catch (error) {
    return refusal(error)
  }
}

interface Destination { path: string; dev: number; ino: number }

/** Where creating `literal` would put a directory. Throws if its parent isn't a directory. */
export function createDestination(literal: string): Destination {
  const { directory, name } = splitPath(withoutTrailingSlashes(literal))
  const parent = directory.endsWith("/") ? directory : `${directory}/`
  let info: Stats
  try {
    info = statSync(parent) // through the literal parent, including any "..", as mkdir would
  } catch (error) {
    throw new Error(describeError(error, parent))
  }
  return { path: joinPath(realPath(parent), name), dev: info.dev, ino: info.ino }
}

function withoutTrailingSlashes(path: string): string {
  return path.replace(/\/+$/, "")
}

/** Python's os.path.split for an absolute path: "/a/b/" → "/a/b" and "". */
function splitPath(path: string): { directory: string; name: string } {
  const cut = path.lastIndexOf("/") + 1
  return { directory: withoutTrailingSlashes(path.slice(0, cut)) || "/", name: path.slice(cut) }
}

/**
 * Create the reviewed directory: the last component only, and only while the
 * typed path still leads to the same parent. Never adopts an existing entry.
 */
export function createDirectory(
  { path, parent, literal }: NewDirectory,
): { ok: true; path: string; identity: DirIdentity } | { ok: false; reason: string } {
  let current: Destination
  try {
    current = createDestination(literal)
  } catch (error) {
    return refusal(error)
  }
  if (current.path !== path || current.dev !== parent?.dev || current.ino !== parent.ino) {
    return {
      ok: false,
      reason: `Parent directory changed; review the path before creating: ${displayPath(path)}`,
    }
  }
  try {
    mkdirSync(current.path)
  } catch (error) {
    return { ok: false, reason: describeError(error, current.path) }
  }
  try {
    const made = lstatSync(current.path)
    return { ok: true, path: current.path, identity: { dev: made.dev, ino: made.ino, birthtimeMs: made.birthtimeMs } }
  } catch (error) {
    const reason = `Directory created: ${displayPath(current.path)}\n` +
      `Cannot verify it: ${describeError(error, current.path)}`
    return { ok: false, reason }
  }
}

export type CreatedCheck = { ok: true } | { ok: false; reason: string }

/** Whether a directory this launcher created is still the one at its path (B20). */
export function verifyCreatedDirectory(path: string, identity: DirIdentity): CreatedCheck {
  return checkCreated(path, () => matches(lstatSync(path), identity))
}

function matches(info: Stats, { dev, ino, birthtimeMs }: DirIdentity): boolean {
  return info.dev === dev && info.ino === ino && (birthtimeMs === undefined || info.birthtimeMs === birthtimeMs)
}

function checkCreated(path: string, isSame: () => boolean): CreatedCheck {
  const shown = displayPath(path)
  let same: boolean
  try {
    same = isSame()
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === "ENOENT" || code === "ENOTDIR") {
      return { ok: false, reason: `Created directory is no longer at this path: ${shown}` }
    }
    return { ok: false, reason: `Cannot verify the created directory: ${shown}\n${describeError(error, path)}` }
  }
  if (same) return { ok: true }
  return {
    ok: false,
    reason: `Created directory was replaced: ${shown}\nNo session creation was requested this time.`,
  }
}

/** A created directory, held open: until it's closed, no replacement can get its inode. */
export interface PinnedDirectory {
  /** Whether it's still the one at its path. */
  verify(): CreatedCheck
  close(): void
}

/** Open a directory this launcher created, if it's still the one at its path, for as long as it may be launched in (B20). */
export function pinCreatedDirectory(
  path: string, identity: DirIdentity,
): { ok: true; pin: PinnedDirectory } | { ok: false; reason: string } {
  let fd: number | undefined
  const opened = checkCreated(path, () => {
    if (!matches(lstatSync(path), identity)) return false
    fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
    return matches(fstatSync(fd), identity)
  })
  const close = () => {
    if (fd !== undefined) closeSync(fd)
    fd = undefined
  }
  if (!opened.ok) {
    close()
    return opened
  }
  const verify = () => checkCreated(path, () => {
    const [pinned, found] = [fstatSync(fd!, { bigint: true }), lstatSync(path, { bigint: true })]
    return pinned.dev === found.dev && pinned.ino === found.ino
  })
  return { ok: true, pin: { verify, close } }
}

export function sameDirectory(path: string, identity: DirIdentity): boolean {
  return verifyCreatedDirectory(path, identity).ok
}

const MOST_OUTPUT = 64 * 1024 * 1024
const ZOXIDE_MISSING = "zoxide not found on PATH."

/** Run `zoxide query --list` for parseZoxide. Finds zoxide on the PATH in `env`. */
export function queryZoxide(
  opts: { env?: NodeJS.ProcessEnv; signal?: AbortSignal } = {},
): Promise<RunResult | { spawnError: string }> {
  return new Promise((resolve) => {
    const child = spawn("zoxide", ["query", "--list"], {
      env: opts.env ?? process.env, signal: opts.signal, stdio: ["ignore", "pipe", "pipe"],
    })
    // One that hangs mustn't outlive the launcher, however that ends.
    const stop = () => void child.kill()
    process.once("exit", stop)
    let [stdout, stderr] = ["", ""]
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk
      if (stdout.length > MOST_OUTPUT) stop()
    })
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => { stderr += chunk })
    child.on("error", (error) => {
      process.off("exit", stop)
      resolve({ spawnError: error.message }) // it isn't there, or the signal has stopped it
    })
    child.on("close", (code, signal) => {
      process.off("exit", stop)
      resolve({ code: code ?? 128 + osConstants.signals[signal!], stdout, stderr }) // a signal as a shell reports it
    })
  })
}

/**
 * The absolute directories zoxide listed, in its order, or the message for the
 * list's header. `spawnError` is the error's code or message; one that means
 * "no such command" reports zoxide as missing.
 */
export function parseZoxide(
  result: RunResult | { spawnError: string },
): { ok: true; dirs: string[] } | { ok: false; message: string } {
  if ("spawnError" in result) {
    if (/\b(?:ENOENT|EACCES)\b|not found/i.test(result.spawnError)) return { ok: false, message: ZOXIDE_MISSING }
    return { ok: false, message: withReason("Couldn't run zoxide.", result.spawnError) }
  }
  if (result.code !== 0) {
    return { ok: false, message: withReason(`zoxide query failed (exit ${result.code}).`, result.stderr) }
  }
  const dirs = result.stdout.split("\n").filter((line) => line.startsWith("/"))
  return dirs.length ? { ok: true, dirs } : { ok: false, message: "zoxide returned no directories." }
}

/** Add the first line of a tool's own explanation, cut to 240 characters and safe to show. */
function withReason(message: string, output: string): string {
  const line = [...(output.split("\n", 1)[0] ?? "")].slice(0, 240).join("")
  const reason = stripVTControlCharacters(line).replace(/[\p{Cc}\p{Bidi_Control}]/gu, " ").trim()
  return reason ? `${message}\n${reason}` : message
}
