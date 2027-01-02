// Frecency: how much and how lately something was used, as one number. It's the sum of the uses in the record (uses.ts), each
// worth half as much as one that came 7 days later. The number is a time, in Unix seconds: that at which a single use would be
// worth as much as all of them. So it depends on nothing else, neither on the clock nor on what else was used.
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

/** For each key, when the last use was that counted, and the sum of all that did, where that last one is worth 1. */
type Sums = Map<string, { last: number; sum: number }>

function add(sums: Sums, key: string, time: number): void {
  const before = sums.get(key)
  sums.set(key, { last: time, sum: before === undefined ? 1 : 1 + before.sum * 2 ** ((before.last - time) / HALF_LIFE) })
}

/** As `add`, but only if the last one is an hour ago. Returns whether it is. */
function addHourly(sums: Sums, key: string, time: number): boolean {
  const before = sums.get(key)
  if (before !== undefined && time - before.last < HOUR) return false
  add(sums, key, time)
  return true
}

/**
 * Equal sums should be the same number, but the calculation is off by up to about a billionth of a second. So it's rounded to about
 * a millionth, which still tells uses a second apart. It's a power of 2, so that adding the time is exact.
 */
const PRECISION = 2 ** -20

function frecencyOf(sums: Sums, key: string): number {
  const found = sums.get(key)
  return found === undefined ? 0 : found.last + Math.round(HALF_LIFE * Math.log2(found.sum) / PRECISION) * PRECISION
}

/** The frecency of everything in the record. `launches` is what the launch history knows of sessions, also of those that have ended. */
export function sumUses(uses: Use[], launches: Record<string, Launch>): Frecency {
  const launchOf = (sessionId: string) => Object.hasOwn(launches, sessionId) ? launches[sessionId] : undefined
  const sessions: Sums = new Map()
  const launched: Sums = new Map()
  const layouts: Sums = new Map()
  const origins: Sums = new Map()
  for (const { time, sessionId, launch = launchOf(sessionId), presetId } of uses.slice().sort((a, b) => a.time - b.time)) {
    if (presetId !== undefined) {
      addHourly(layouts, presetId, time)
      continue
    }
    addHourly(sessions, sessionId, time)
    if (launch !== undefined && addHourly(launched, launchKey(launch), time)) add(origins, originKey(launch.origin), time)
  }
  return {
    session(sessionId) {
      const launch = launchOf(sessionId)
      return launch === undefined ? frecencyOf(sessions, sessionId) : frecencyOf(launched, launchKey(launch))
    },
    origin: (origin) => frecencyOf(origins, originKey(origin)),
    layout: (presetId) => frecencyOf(layouts, presetId),
  }
}
