// The state files of a test's launcher: what's in its record of uses, and a fault for saves in a detached job, which is a
// process of its own.
import { readUses } from "../../src/state/uses.ts"

/** What the record beside the history file has uses of: the layouts, the last one first, and how many of sessions. */
export function usesIn(stateFile: string): { layouts: string[]; sessions: number } {
  const layouts = readUses(stateFile).uses.map(({ presetId }) => presetId)
  return { layouts: layouts.filter((id) => id !== undefined), sessions: layouts.filter((id) => id === undefined).length }
}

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
