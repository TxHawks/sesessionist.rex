// The record of uses: the order in which the user last arrived in sessions, and when each arrival was and what it counts
// for. It's the file `uses` beside the launch history. lua/sesessionist/init.lua reads and writes it, too, and describes
// its format.
//
// It only decides an order, so nothing here throws or is reported. As in the history, the last of two saves at the same
// moment wins. A record that's there but can't be read is left as it is.
//
// Only seeding makes the record. So whatever comes first after an upgrade, the sessions of earlier versions count.
import { randomBytes } from "node:crypto"
import fs from "node:fs"
import { dirname, join } from "node:path"
import type { Origin } from "../types.ts"
import { isOrigin, readBytes, readState } from "./document.ts"

/** More than anyone runs. Sessions that have ended are only forgotten this way. */
const CAPACITY = 100
/** In seconds. */
const USES_KEPT = 90 * 24 * 60 * 60

/** What a session was started from, and its folder. */
export interface Launch { origin: Origin; root: string }

export interface Arrival {
  sessionId: string
  /** Of the session, if it's known. */
  launch?: Launch
  /** The layout that was chosen for the session: it has a use of its own. */
  presetId?: string
}

/** It counts for the layout, if there's one, or else for the launch. With neither, only the session is known. */
export interface Use extends Arrival {
  /** In Unix seconds. */
  time: number
}

export interface Uses {
  /** The IDs of the sessions that the user arrived in, the last one first. */
  order: string[]
  /** The last recorded one first, however old they are. */
  uses: Use[]
}

/** The record's lines. Those of uses are carried over as they are, with what only another version knows. */
interface Lines { order: string[]; uses: string[] }

const beside = (statePath: string, name: string) => join(dirname(statePath), name)

/** The lines of a file that aren't empty, or undefined if it doesn't exist. Throws if it can't be read. */
const readLines = (file: string): string[] | undefined =>
  readBytes(file, { follow: true })?.toString("utf8").split("\n").filter((line) => line !== "")

function load(statePath: string): Lines | undefined {
  const lines = readLines(beside(statePath, "uses"))
  return lines && { order: lines.filter((line) => !line.includes("\t")), uses: lines.filter((line) => line.includes("\t")) }
}

/** Throws if it can't be saved, and with `isNew` also if there's something in its place by now. */
function save(statePath: string, { order, uses }: Lines, { isNew = false } = {}): void {
  const file = beside(statePath, "uses")
  const temp = `${file}.tmp-${randomBytes(6).toString("hex")}`
  const lines = [...[...new Set(order)].slice(0, CAPACITY), ...uses]
  fs.mkdirSync(dirname(file), { recursive: true })
  try {
    fs.writeFileSync(temp, lines.map((line) => `${line}\n`).join(""), { flag: "wx" })
    if (isNew) fs.linkSync(temp, file) // unlike a rename, it replaces nothing
    else fs.renameSync(temp, file)
  } finally {
    fs.rmSync(temp, { force: true })
  }
}

/** When the use was, in Unix seconds, or undefined if the line doesn't say. */
function timeOf(line: string): number | undefined {
  const time = /^(\d+)\t/.exec(line)?.[1]
  return time === undefined ? undefined : Number(time)
}

/** The use that a line says, or undefined if it isn't one that this version knows. */
function parseUse(line: string): Use | undefined {
  const time = timeOf(line)
  const [, sessionId, json] = line.split("\t")
  if (time === undefined || !sessionId) return undefined
  if (json === undefined) return { time, sessionId }
  let value: { origin?: unknown; root?: unknown; preset_id?: unknown } | null
  try {
    value = JSON.parse(json)
  } catch {
    return undefined
  }
  if (typeof value?.preset_id === "string") return { time, sessionId, presetId: value.preset_id }
  if (isOrigin(value?.origin) && typeof value.root === "string") return { time, sessionId, launch: { origin: value.origin, root: value.root } }
  return undefined
}

const launchUse = (time: number, sessionId: string, { origin, root }: Launch) =>
  `${time}\t${sessionId}\t${JSON.stringify({ origin, root })}`

/** What the record has, which is nothing if it can't be read. `statePath` is the launch history's file. */
export function readUses(statePath: string): Uses {
  try {
    const { order, uses } = load(statePath) ?? { order: [], uses: [] }
    return { order, uses: uses.map(parseUse).filter((use) => use !== undefined) }
  } catch {
    return { order: [], uses: [] }
  }
}

/** When the session was created, in Unix seconds, if its ID is a UUID v7: that starts with the time in milliseconds. */
function createdAt(sessionId: string): number | undefined {
  const id = /^session:([0-9a-f]{8})-([0-9a-f]{4})-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.exec(sessionId)
  return id ? Math.floor(parseInt(`${id[1]}${id[2]}`, 16) / 1000) : undefined
}

/** A use for each session in the launch history, also if it has ended. */
function earlierUses(statePath: string): string[] {
  const sessions = Object.entries(readState(statePath).doc.sessions)
  if (sessions.length === 0) return []
  const changed = Math.floor(fs.statSync(statePath).mtimeMs / 1000)
  return sessions
    .map(([id, launch]) => ({ id, launch, time: createdAt(id) ?? changed }))
    .reverse() // the history adds new ones at the end
    .sort((a, b) => b.time - a.time)
    .map(({ id, launch, time }) => launchUse(time, id, launch))
}

/** The order that earlier versions kept. If it can't be read, the record starts without one. */
function earlierOrder(statePath: string): string[] {
  try {
    return readLines(beside(statePath, "recent-sessions")) ?? []
  } catch {
    return []
  }
}

/**
 * The record. If there's none, it's made from what earlier versions saved: the launch history, and `recent-sessions`, which
 * it replaces. Throws if it can't be read or made.
 */
function loadOrSeed(statePath: string): Lines | undefined {
  const found = load(statePath)
  if (found !== undefined) return found
  const seeded: Lines = { order: earlierOrder(statePath), uses: earlierUses(statePath) }
  try {
    save(statePath, seeded, { isNew: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
    return load(statePath) // another launcher was faster, and has maybe recorded more by now
  }
  try {
    fs.rmSync(beside(statePath, "recent-sessions"), { force: true })
  } catch {
    // Nobody reads it any more.
  }
  return seeded
}

/**
 * Record that the user is in the session `current`, at the time `now` in Unix seconds, and that they then arrived in `target`,
 * if there's one. Being in the last recorded arrival is nothing new. In another session, they arrived in a way that nobody
 * recorded, such as with Rex's sidebar, so that's an arrival, too. If there's no record, it's made first.
 */
export function recordArrivals(statePath: string, now: number, current: string, target?: Arrival): void {
  try {
    const record = loadOrSeed(statePath)
    if (record === undefined) return // a link that leads nowhere
    const { order, uses } = record
    const arrivals: Arrival[] = target ? [target] : [] // the last one first
    if (order[0] !== current) arrivals.push({ sessionId: current, launch: readState(statePath).doc.sessions[current] })
    if (arrivals.length === 0) return
    const time = Math.floor(now)
    const added = arrivals.flatMap(({ sessionId, launch, presetId }) => [
      ...(presetId === undefined ? [] : [`${time}\t${sessionId}\t${JSON.stringify({ preset_id: presetId })}`]),
      launch ? launchUse(time, sessionId, launch) : `${time}\t${sessionId}`,
    ])
    save(statePath, {
      order: [...arrivals.map(({ sessionId }) => sessionId), ...order],
      uses: [...added, ...uses.filter((line) => (timeOf(line) ?? -Infinity) >= time - USES_KEPT)],
    })
  } catch {
    // The record stays as it was.
  }
}
