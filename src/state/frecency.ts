// Frecency: how much and how lately something was used, as one number. It's the sum of the uses in the record (uses.ts), each
// worth 1 when it happens and half as much every 7 days. So time alone never changes which of two is higher.
//
// At most one use an hour counts for the same thing in the same folder, so a project can have one in each of its worktrees. For
// a layout, it's one in all folders. That's checked here, as the record has every arrival, whoever recorded it.
import type { Origin } from "../types.ts"
import type { Launch, Use } from "./uses.ts"

/** In seconds. */
const HOUR = 60 * 60
const HALF_LIFE = 7 * 24 * HOUR

/** How much and how lately something was used: 0 if it never was. */
export interface Frecency {
  /** The uses of its launch in its folder, whichever session they were of. If its launch isn't known, those of its ID. */
  session(sessionId: string): number
  /** The uses of all sessions that were started from there, in all folders. */
  origin(origin: Origin): number
  /** The uses for which the layout was chosen, in any folder. Those of projects and replayed launches aren't its own. */
  layout(presetId: string): number
}

const originKey = (origin: Origin): string => JSON.stringify(origin.kind === "project"
  ? [origin.project_id] : [origin.preset_id, origin.source_dir, origin.base_name])
/** What a launch is counted under: where it was started from, and its folder. */
const launchKey = ({ origin, root }: Launch): string => JSON.stringify([root, originKey(origin)])
const layoutKey = (presetId: string): string => `layout:${presetId}`

/**
 * The frecency of everything in the record, at the time `now` in Unix seconds. `launches` is what the launch history knows of
 * sessions, also of those that have ended.
 */
export function sumUses(uses: Use[], launches: Record<string, Launch>, now: number): Frecency {
  const launchOf = (sessionId: string) => Object.hasOwn(launches, sessionId) ? launches[sessionId] : undefined
  const counted = new Map<string, { last: number; sum: number }>()
  const origins = new Map<string, number>()
  const worth = (time: number) => 2 ** ((time - now) / HALF_LIFE)
  /** Returns whether the use counts. */
  const count = (key: string, time: number): boolean => {
    const before = counted.get(key)
    if (before !== undefined && time - before.last < HOUR) return false
    counted.set(key, { last: time, sum: (before?.sum ?? 0) + worth(time) })
    return true
  }
  // The oldest first, so that the same uses always add up to the same number. That's also why an origin's uses are added up
  // one by one, and not by folder.
  for (const { time, sessionId, launch = launchOf(sessionId), presetId } of uses.slice().sort((a, b) => a.time - b.time)) {
    if (presetId !== undefined) {
      count(layoutKey(presetId), time)
      continue
    }
    count(sessionId, time)
    if (launch === undefined || !count(launchKey(launch), time)) continue
    const key = originKey(launch.origin)
    origins.set(key, (origins.get(key) ?? 0) + worth(time))
  }
  const sum = (key: string): number => counted.get(key)?.sum ?? 0
  return {
    session(sessionId) {
      const launch = launchOf(sessionId)
      return sum(launch === undefined ? sessionId : launchKey(launch))
    },
    origin: (origin) => origins.get(originKey(origin)) ?? 0,
    layout: (presetId) => sum(layoutKey(presetId)),
  }
}
