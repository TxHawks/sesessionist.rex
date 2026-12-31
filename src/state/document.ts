// The v1 launch history document: strict reading, validation and atomic saves
// (A65-A76, A79, deviation D2).
// No live-session lookup, no Rex request and no UI.
//
// Notes for callers:
// - Decide on `StateRead.status`, not on `error`: `error` holds the OS error of
//   an `unreadable` file and the reason a `damaged` one was refused.
// - `doc.sessions` is a null-prototype object (like `presets`/`projects` in
//   src/definitions.ts), so looking up an unknown ID never finds an
//   Object.prototype member. Copy it with `{ ...sessions }` for `deepEqual`.
// - `saveOp` never throws. A notice can come with an error: the damaged file
//   was backed up, but writing the new one failed. It can also come alone, with
//   a save that worked: what it says still has to be shown.
// - There is no lock (A70): two saves at the same moment are last-writer-wins,
//   except that a file created since it was read as absent isn't replaced.
// - A state file or directory that is a symbolic link reads as `unreadable`, so
//   nothing is saved there.
// - A save holds the state directory open (held.ts), and does everything inside it.
//   What it opens has to be what was seen when the names were checked, by device
//   and inode, and the names are checked once more afterwards. From then on, if
//   another process moves the directory away, the save still goes there, never to
//   what has taken its name, and the notice says so.
// - Nothing is saved unless there's a path to the held directory itself. One to
//   the directory above, in which it was just made, isn't enough.
// - Directories missing above the state file are made inside the nearest one that
//   exists, which is held and compared in the same way. One that's made, by us or
//   by another launcher at that moment, is known only from when it's opened. If
//   the save is then refused, it stays, without any files, and the error names it.
// - A save is one step for whoever reads the file, but isn't synced to the disk
//   after that step: a power failure can bring back the version before. A launcher
//   that's stopped during a save can leave a temporary file, which nothing reads.
// - Only used operations are saved (A79): callers must not save when a launcher
//   is opened or refreshed, or for a session without a known origin.
import { randomBytes } from "node:crypto"
import fs from "node:fs"
import type { BigIntStats } from "node:fs"
import { homedir } from "node:os"
import { basename, dirname, isAbsolute, join, resolve } from "node:path"
import type { Association, Origin, StateDoc, StateRead } from "../types.ts"
import { HeldDirectory } from "./held.ts"

export const CAPACITY = 15

export type StateOp =
  | { op: "launch"; session_id: string; origin: Origin; preset_id: string; root: string }
  | { op: "switch"; session_id: string; origin: Origin }
  | { op: "remove"; origin: Origin }
  | { op: "clear" }

/**
 * `damaged`: the previous state was damaged or incompatible, and `notice` says so. `otherNotice`: the notice (also) says
 * something else (a moved directory), which must be shown even if the damage was already reported.
 */
export interface SaveResult { ok: boolean; doc?: StateDoc; notice?: string; damaged?: true; otherNotice?: true; error?: string }

export function defaultStatePath(env: NodeJS.ProcessEnv): string {
  const xdg = env.XDG_STATE_HOME
  const base = xdg !== undefined && isAbsolute(xdg) ? xdg : join(env.HOME || homedir(), ".local/state")
  return join(base, "rex/sesessionist/mru.json")
}

// ---- Strict JSON ----

/**
 * Walk text that JSON.parse has accepted. Throws on a duplicate object key and
 * returns the scalars other than strings as they were written.
 */
function scan(text: string): string[] {
  const scalars: string[] = []
  const open: Array<Set<string> | null> = [] // keys seen per open object; null for a list
  let previous = "" // the last structural character
  let i = 0
  while (i < text.length) {
    const start = i
    const char = text[i++]!
    if (char === '"') {
      while (text[i] !== '"') i += text[i] === "\\" ? 2 : 1
      i++
      const keys = open.at(-1)
      if (!keys || previous === ":") continue
      const key = JSON.parse(text.slice(start, i)) as string // decoded: "\u0061" is the key "a"
      if (keys.has(key)) throw new Error(`duplicate key ${JSON.stringify(key)}`)
      keys.add(key)
    } else if ("{}[],:".includes(char)) {
      if (char === "{") open.push(new Set())
      else if (char === "[") open.push(null)
      else if (char === "}" || char === "]") open.pop()
      previous = char
    } else if (!" \t\r\n".includes(char)) {
      while (i < text.length && !",]} \t\r\n".includes(text[i]!)) i++
      scalars.push(text.slice(start, i))
    }
  }
  return scalars
}

/** JSON.parse that also rejects duplicate keys, at any depth. */
export function parseStrictJson(text: string): unknown {
  const value: unknown = JSON.parse(text)
  scan(text)
  return value
}

// ---- Schema ----

function hasExactKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key))
}

/** Nonempty, no NUL, and encodable as UTF-8 (JSON can escape a lone surrogate). */
function isText(value: unknown): value is string {
  return typeof value === "string" && value !== "" && !value.includes("\0") && value.isWellFormed()
}

function isAbsolutePath(value: unknown): value is string {
  return isText(value) && value.startsWith("/")
}

const CONTROLS = /[\u0000-\u001f\u007f-\u009f]/
// Not `\s` or trim(): those also match U+FEFF, which a name in a saved history may
// begin or end with. It would read as damaged.
const SPACE = "[ \\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]"
const ONLY_SPACE = new RegExp(`^${SPACE}*$`)
const SPACE_AT_END = new RegExp(`^${SPACE}|${SPACE}$`)

function isSessionId(value: unknown): value is string {
  return isText(value) && !CONTROLS.test(value) && !ONLY_SPACE.test(value)
}

/** A session base name as the name prompt leaves it: trimmed, 1-128 code points. */
function isBaseName(value: unknown): value is string {
  return isText(value) && !CONTROLS.test(value) && !SPACE_AT_END.test(value) && [...value].length <= 128
}

function isOrigin(value: unknown): value is Origin {
  if (hasExactKeys(value, ["kind", "project_id"])) return value.kind === "project" && isText(value.project_id)
  return hasExactKeys(value, ["kind", "preset_id", "source_dir", "base_name"]) && value.kind === "adhoc"
    && isText(value.preset_id) && isAbsolutePath(value.source_dir) && isBaseName(value.base_name)
}

function isAssociation(value: unknown): value is Association {
  return hasExactKeys(value, ["root", "preset_id", "origin"])
    && isAbsolutePath(value.root) && isText(value.preset_id) && isOrigin(value.origin)
}

export function originsEqual(a: Origin, b: Origin): boolean {
  if (a.kind === "project") return b.kind === "project" && a.project_id === b.project_id
  return b.kind === "adhoc" && a.preset_id === b.preset_id && a.source_dir === b.source_dir
    && a.base_name === b.base_name
}

function copySessions(sessions: Record<string, Association>): Record<string, Association> {
  const copy: Record<string, Association> = Object.create(null)
  for (const [id, association] of Object.entries(sessions)) copy[id] = association
  return copy
}

function emptyDocument(): StateDoc {
  return { version: 1, entries: [], sessions: copySessions({}) }
}

/** Check a parsed document. Throws Error with the reason it isn't valid v1 state. */
export function validateDocument(value: unknown): StateDoc {
  if (!hasExactKeys(value, ["version", "entries", "sessions"])) {
    throw new Error("expected an object with exactly version, entries and sessions")
  }
  const { version, entries, sessions } = value
  if (version !== 1) throw new Error("version: expected the integer 1")
  if (!Array.isArray(entries)) throw new Error("entries: expected a list")
  if (entries.length > CAPACITY) throw new Error(`entries: more than ${CAPACITY} launch origins`)
  const origins: Origin[] = []
  for (const [index, entry] of entries.entries()) {
    if (!isOrigin(entry)) throw new Error(`entries[${index}]: not a valid launch origin`)
    if (origins.some((origin) => originsEqual(origin, entry))) throw new Error(`entries[${index}]: duplicate launch origin`)
    origins.push(entry)
  }
  if (typeof sessions !== "object" || sessions === null || Array.isArray(sessions)) {
    throw new Error("sessions: expected an object")
  }
  for (const [id, association] of Object.entries(sessions)) {
    if (!isSessionId(id)) throw new Error(`sessions: unusable session ID ${JSON.stringify(id)}`)
    if (!isAssociation(association)) throw new Error(`sessions[${JSON.stringify(id)}]: not a valid association`)
  }
  return { version: 1, entries: origins, sessions: copySessions(sessions as Record<string, Association>) }
}

function decode(raw: Uint8Array): StateDoc {
  // ignoreBOM keeps a leading BOM in the text, where JSON.parse rejects it.
  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw)
  const value: unknown = JSON.parse(text)
  const scalars = scan(text)
  const doc = validateDocument(value)
  // The version is a valid document's only scalar that isn't a string. 1.0 and
  // 1e0 also parse to 1, but they aren't the integer 1.
  if (scalars[0] !== "1") throw new Error("version: expected the integer 1")
  return doc
}

// ---- Reading ----

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
const code = (error: unknown) => (error as NodeJS.ErrnoException).code

/** What is at `path` itself, or null if nothing is. Throws if that can't be told. */
function lstat(path: string): BigIntStats | null {
  // Only ENOENT establishes absence. A dangling symlink is present but
  // unreadable, and an unsearchable parent may hide an existing document.
  try {
    return fs.lstatSync(path, { bigint: true })
  } catch (error) {
    if (code(error) === "ENOENT") return null
    throw error
  }
}

/** Whether anything is seen at `path`. */
function exists(path: string): boolean {
  try {
    return lstat(path) !== null
  } catch {
    return false
  }
}

/** The file's bytes, or null if it doesn't exist. Throws if it can't be read, or is a link. */
function readBytes(path: string): Buffer | null {
  const { O_RDONLY, O_NONBLOCK, O_NOFOLLOW } = fs.constants
  let fd: number
  try {
    fd = fs.openSync(path, O_RDONLY | O_NONBLOCK | O_NOFOLLOW) // doesn't wait for a FIFO's writer
  } catch (error) {
    if (code(error) === "ENOENT") return null
    throw error
  }
  try {
    if (!fs.fstatSync(fd).isFile()) throw new Error(`Not a readable regular file: ${path}`)
    return fs.readFileSync(fd)
  } finally {
    fs.closeSync(fd)
  }
}

/** `path` without symbolic links; the part that doesn't exist yet stays as it is. Throws if it can't be resolved. */
function physicalPath(path: string): string {
  try {
    return fs.realpathSync.native(path) // also gives names the case they have on disk
  } catch (error) {
    if (code(error) !== "ENOENT") throw error
  }
  const parent = dirname(path)
  if (parent === path) return path
  const physical = join(physicalPath(parent), basename(path))
  // A dangling link still says where a file would be created.
  return lstat(physical)?.isSymbolicLink() ? physicalPath(resolve(dirname(physical), fs.readlinkSync(physical))) : physical
}

/** Where the state directory is, or would be made. */
interface Place {
  /** Its physical path. */
  directory: string
  /** The nearest directory on the way there that exists, by its physical path: the state directory itself if nothing's `missing`. */
  nearest: string
  /** What was at `nearest` before anything was checked; null if a link leads there, but nothing is there. */
  seen: BigIntStats | null
  /** The names to make in `nearest`, each inside the one before. */
  missing: string[]
}

/**
 * Find the directory of the state file `path`. Throws if that isn't a file of our own: the state directory and the file
 * must not be symbolic links. What's above the directory may be links: people move ~/.local/state.
 */
function locate(path: string): Place {
  const missing: string[] = []
  let existing = dirname(path)
  let seen = lstat(existing)
  for (; seen === null; seen = lstat(existing)) {
    missing.unshift(basename(existing))
    existing = dirname(existing)
  }
  const linked = seen.isSymbolicLink()
  const link = linked && missing.length === 0 ? existing : lstat(path)?.isSymbolicLink() ? path : undefined
  if (link !== undefined) throw new Error(`${link} is a symbolic link. Launch history is only kept in a real directory and file.`)
  const nearest = physicalPath(existing)
  if (linked) seen = lstat(nearest)
  return { directory: join(nearest, ...missing), nearest, seen, missing }
}

/**
 * Hold the directory of the state file `path`, once it's known to be ours. If it doesn't exist: undefined, or with
 * `made` it's made, with what's missing above it, and their paths are added to that. Throws if it isn't ours to use, or
 * can't be opened or made. `first` keeps the first look at it for a later call of the same save.
 */
function hold(path: string, made?: string[], first?: { place?: Place }): HeldDirectory | undefined {
  // With `first`, every call compares with the first look: a save that has to make the directory comes back later.
  const place = first?.place ?? locate(path)
  if (first !== undefined) first.place = place
  const { nearest, seen, missing } = place
  if (missing.length > 0 && made === undefined) return undefined
  let held: HeldDirectory | undefined
  try {
    if (seen === null) throw new Error(`A symbolic link leads to ${nearest}, which doesn't exist.`)
    held = new HeldDirectory(nearest)
    if (!held.is(seen.dev, seen.ino)) throw new Error(`${nearest} was replaced while it was being opened.`)
    for (const name of missing) {
      if (held.make(name)) made?.push(join(held.path, name))
      const inner = held.inside(name)
      held.close()
      held = inner
    }
    // The names could have changed hands meanwhile. So check them again: do they lead to what is held now?
    if (!held.isAt(locate(path).directory)) throw new Error(`${dirname(path)} was replaced while it was being opened.`)
    return held
  } catch (error) {
    held?.close()
    locate(path) // a link that has just appeared is the better reason
    throw held === undefined ? error : new Error(held.named(message(error)))
  }
}

/** `damaged`: the bytes of a damaged file, for its backup. */
interface Loaded { read: StateRead; damaged?: Buffer }

const unreadable = (path: string, error: unknown): Loaded =>
  ({ read: { status: "unreadable", doc: emptyDocument(), path, error: message(error) } })

/** Read the state of `path` in its directory, which may not exist yet. */
function load(path: string, directory: HeldDirectory | undefined): Loaded {
  let raw: Buffer | null
  try {
    raw = directory ? readBytes(directory.look(basename(path))) : null
  } catch (error) {
    return unreadable(path, error)
  }
  if (raw === null) return { read: { status: "absent", doc: emptyDocument(), path } }
  try {
    return { read: { status: "valid", doc: decode(raw), path } }
  } catch (error) {
    return { read: { status: "damaged", doc: emptyDocument(), path, error: message(error) }, damaged: raw }
  }
}

/** Read the state without writing anything (A67). */
export function readState(path: string): StateRead {
  let directory: HeldDirectory | undefined
  try {
    directory = hold(path)
    const { read } = load(path, directory)
    return read.error === undefined || !directory ? read : { ...read, error: directory.named(read.error) }
  } catch (error) {
    return unreadable(path, error).read
  } finally {
    directory?.close()
  }
}

// ---- Operations ----

/** The document after `op`. `doc` is left alone. */
export function applyOp(doc: StateDoc, op: StateOp): StateDoc {
  const sessions = copySessions(doc.sessions)
  if (op.op === "clear") return { version: 1, entries: [], sessions }
  const others = doc.entries.filter((entry) => !originsEqual(entry, op.origin))
  if (op.op === "remove") return { version: 1, entries: others, sessions }
  if (op.op === "launch") {
    sessions[op.session_id] = { origin: { ...op.origin }, preset_id: op.preset_id, root: op.root }
  }
  return { version: 1, entries: [{ ...op.origin }, ...others].slice(0, CAPACITY), sessions }
}

/** Why `op` can't be recorded. Ops can arrive through a job's payload file. */
function refusal(op: StateOp): string | undefined {
  switch (op.op) {
    case "launch":
    case "switch": {
      const usable = isSessionId(op.session_id) && (op.op === "switch"
        ? isOrigin(op.origin)
        : isAssociation({ root: op.root, preset_id: op.preset_id, origin: op.origin }))
      return usable ? undefined
        : `The history update details were incomplete or invalid (session '${op.session_id}', origin '${JSON.stringify(op.origin)}').`
    }
    case "remove":
      return isOrigin(op.origin) ? undefined : "Couldn't update launch history."
    case "clear":
      return undefined
    default:
      return "Invalid history update."
  }
}

// ---- Saving ----

const suffix = () => randomBytes(6).toString("hex")
const tempFor = (name: string) => `${name}.tmp-${suffix()}`

function removeQuietly(path: string): void {
  try {
    fs.unlinkSync(path)
  } catch {}
}

/** Create `path` with `data` on disk; never leaves an incomplete file behind. */
function writeNew(path: string, data: Uint8Array, mode: number): void {
  const fd = fs.openSync(path, "wx", mode)
  try {
    try {
      fs.writeFileSync(fd, data)
      fs.fsyncSync(fd)
    } finally {
      fs.closeSync(fd)
    }
  } catch (error) {
    removeQuietly(path)
    throw error
  }
}

/** Create the state file, unless something exists there by now. */
function createFile(directory: HeldDirectory, name: string, data: Uint8Array): void {
  const temp = directory.at(tempFor(name))
  writeNew(temp, data, 0o666)
  try {
    fs.linkSync(temp, directory.at(name)) // unlike rename, fails if the file exists
  } finally {
    removeQuietly(temp)
  }
}

/** Replace the state file in one step, keeping its mode. */
function replaceFile(directory: HeldDirectory, name: string, data: Uint8Array): void {
  const file = directory.at(name)
  // A rename would also replace a read-only file, so ask for write access first.
  const fd = fs.openSync(file, fs.constants.O_RDWR | fs.constants.O_NOFOLLOW)
  let mode: number
  try {
    mode = fs.fstatSync(fd).mode & 0o777
  } finally {
    fs.closeSync(fd)
  }
  const temp = directory.at(tempFor(name))
  writeNew(temp, data, 0o600)
  try {
    fs.chmodSync(temp, mode)
    fs.renameSync(temp, file)
  } catch (error) {
    removeQuietly(temp)
    throw error
  }
}

/** Re-read the state file, apply `op` and write the result (A69). */
export function saveOp(path: string, op: StateOp): SaveResult {
  const refused = refusal(op)
  if (refused !== undefined) return { ok: false, error: `${refused}\n${path}` }

  const name = basename(path)
  let directory: HeldDirectory | undefined
  const notices: string[] = []
  let wasDamaged = false
  let damageLines = 0 // the damage lines come first
  const end = (result: SaveResult): SaveResult => ({
    ...result, ...(notices.length > 0 && { notice: notices.join("\n") }), ...(wasDamaged && { damaged: true }),
    ...(notices.length > damageLines && { otherNotice: true }),
  })
  const failed = (what: string, reason: unknown) => {
    const text = message(reason)
    return end({ ok: false, error: `${what}\n${path}\n${directory?.named(text) ?? text}` })
  }
  const firstLook: { place?: Place } = {}
  try {
    let current: Loaded
    try {
      directory = hold(path, undefined, firstLook)
      current = load(path, directory)
    } catch (error) {
      current = unreadable(path, error)
    }
    const { read, damaged } = current
    if (read.status === "unreadable") {
      return failed("Couldn't read or verify the existing session state, so it was left untouched.", new Error(read.error))
    }
    const made: string[] = []
    const left = () => (made.length > 0 ? `\nMade for this save, and left without any files: ${made.join(", ")}` : "")
    try {
      directory ??= hold(path, made, firstLook)!
    } catch (error) {
      return failed("Couldn't create the session state directory.", message(error) + left())
    }
    // However it was found or made, and before anything is written in it.
    if (!directory.pinned) {
      return failed("Couldn't save the session state safely, so it was left untouched.", directory.unpinned + left())
    }
    const doc = applyOp(read.doc, op)
    const data = Buffer.from(JSON.stringify(doc, null, 2) + "\n", "utf8")

    if (damaged !== undefined) {
      wasDamaged = true
      notices.push("Previous session state was damaged or incompatible.")
      try {
        const backup = `.damaged.${suffix()}`
        writeNew(directory.at(name + backup), damaged, 0o600)
        notices.push(`Backup: ${path}${backup}`)
      } catch (error) {
        damageLines = notices.length
        return failed("Couldn't back up damaged or incompatible session state, so it was left untouched.", error)
      }
      damageLines = notices.length
    }

    const isNew = read.status === "absent"
    try {
      (isNew ? createFile : replaceFile)(directory, name, data)
    } catch (error) {
      if (!isNew) return failed("Couldn't write the session state, so it was left untouched.", error)
      const rival = exists(directory.at(name)) ? " Another launcher may have just created it." : ""
      return failed(`Couldn't create the session state file.${rival}`, error)
    }
    if (!directory.isAt(dirname(path))) {
      notices.push(`${dirname(path)} was moved or replaced during the save. This change is in the directory that was there before.`)
    }
    return end({ ok: true, doc })
  } finally {
    directory?.close()
  }
}
