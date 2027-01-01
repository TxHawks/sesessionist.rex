// Programs that a test writes for the code under test to run. macOS examines each new executable file for 0.1 to 0.2 s when it
// first runs, but not a link to one that it knows. So these are links to one committed script, which reads the rest.
import { renameSync, symlinkSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const STAND_IN = fileURLToPath(new URL("../fixtures/stand-in", import.meta.url))

/**
 * Make `path` a program that runs `script` (sh, without a #! line), in place of what's there. $0, the arguments, stdin,
 * signals, `exec` and the exit status are those of an ordinary script. A second file, `path`.body, holds the text, so a
 * test about the program's file itself (missing, broken, copied) writes its own.
 */
export function writeProgram(path: string, script: string): string {
  writeFileSync(`${path}.new`, script)
  renameSync(`${path}.new`, `${path}.body`) // whole, for a program that's started meanwhile
  symlinkSync(STAND_IN, `${path}.new`)
  renameSync(`${path}.new`, path)           // replaces a link to a real one, and never writes through it
  return path
}
