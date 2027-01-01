// Frecency: how much and how lately something was used, as one number. It's the sum of the uses in the record (uses.ts), each
// worth 1 when it happens and half as much every 7 days. So time alone never changes which of two is higher.
//
// At most one use an hour counts for the same thing. That's checked here, as the record has every arrival, whoever recorded it.
import type { Launch, Use } from "./uses.ts"

/** In seconds. */
const HOUR = 60 * 60
const HALF_LIFE = 7 * 24 * HOUR

/** What a launch is counted under: where it was started from, and its folder. */
const launchKey = ({ origin, root }: Launch): string => JSON.stringify(origin.kind === "project"
  ? [root, origin.project_id] : [root, origin.preset_id, origin.source_dir, origin.base_name])

/**
 * The frecency of sessions, by their IDs, at the time `now` in Unix seconds; 0 for one that was never used. `launches` is what
 * the launch history knows of sessions, also of those that have ended.
 *
 * A session has the uses of its launch in its folder, whichever session they were of. If its launch isn't known, it has those
 * of its ID.
 */
export function sessionFrecency(uses: Use[], launches: Record<string, Launch>, now: number): (sessionId: string) => number {
  const launchOf = (sessionId: string) => Object.hasOwn(launches, sessionId) ? launches[sessionId] : undefined
  const counted = new Map<string, { last: number; sum: number }>()
  const count = (key: string, time: number) => {
    const before = counted.get(key)
    if (before !== undefined && time - before.last < HOUR) return
    counted.set(key, { last: time, sum: (before?.sum ?? 0) + 2 ** ((time - now) / HALF_LIFE) })
  }
  // The oldest first, so that the same uses always add up to the same number.
  for (const { time, sessionId, launch = launchOf(sessionId), presetId } of uses.slice().sort((a, b) => a.time - b.time)) {
    if (presetId !== undefined) continue // the layout's own
    count(sessionId, time)
    if (launch !== undefined) count(launchKey(launch), time)
  }
  return (sessionId) => {
    const launch = launchOf(sessionId)
    return counted.get(launch === undefined ? sessionId : launchKey(launch))?.sum ?? 0
  }
}
