// A fault for tests whose save runs in a detached job, a process of its own.

/**
 * For `node --import`: in that process, the state directory `state` is moved to `moved` just before a save replaces the
 * history file in it. The save goes to the directory that was moved, and says so.
 */
export const movedDuringSave = (state: string, moved: string): string => `data:text/javascript,${encodeURIComponent(`
import fs from "node:fs"
const rename = fs.renameSync
fs.renameSync = (from, to) => {
  if (to.endsWith("/mru.json")) rename(${JSON.stringify(state)}, ${JSON.stringify(moved)})
  rename(from, to)
}`)}`
