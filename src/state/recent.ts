// The sessions that were used last, for the order of the running sessions on home and for the action that goes back to the
// last one (lua/sesessionist/init.lua, which reads and writes the file too).
//
// A plain file beside the launch history: one session ID per line, the last used first. A session is recorded when the
// launcher opens in it, and, like the one that's left, when the launcher or that action switches to it. Rex doesn't say
// when the user switches in another way.
//
// It only decides an order, so nothing here throws or is reported. As in the history, the last of two saves at the same
// moment wins.
import { randomBytes } from "node:crypto"
import fs from "node:fs"
import { dirname, join } from "node:path"

/** More than anyone runs. Sessions that have ended are only forgotten this way. */
const CAPACITY = 100

const fileFor = (statePath: string) => join(dirname(statePath), "recent-sessions")

/** The recorded session IDs, the last used first. None if they can't be read. `statePath` is the launch history's file. */
export function readRecent(statePath: string): string[] {
  try {
    return fs.readFileSync(fileFor(statePath), "utf8").split("\n").filter((id) => id !== "")
  } catch {
    return []
  }
}

/** Record that these sessions were used, the last one first. */
export function recordRecent(statePath: string, used: readonly string[]): void {
  const ids = [...new Set([...used, ...readRecent(statePath)])].slice(0, CAPACITY)
  const file = fileFor(statePath)
  const temp = `${file}.tmp-${randomBytes(6).toString("hex")}`
  try {
    fs.mkdirSync(dirname(file), { recursive: true })
    try {
      fs.writeFileSync(temp, `${ids.join("\n")}\n`, { flag: "wx" })
      fs.renameSync(temp, file)
    } finally {
      fs.rmSync(temp, { force: true })
    }
  } catch {
    // The order stays as it was.
  }
}
