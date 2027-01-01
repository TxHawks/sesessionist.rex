// Detached jobs whose directory isn't left as it should be, for tests of the flows that wait for them.
import assert from "node:assert/strict"
import { readdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

/**
 * A shell job (its payload file is $2) whose directory is replaced by one with this answer in it, and only then removed.
 * It runs on while `running` exists, for a minute or two at most.
 */
export const usurped = (answer: object, running: string) => `
d=\${2%/*}
/bin/mkdir -m 700 '${running}.new' && printf %s '${JSON.stringify(answer)}' >'${running}.new/result.json' || exit
/bin/mv "$d" '${running}.old' && /bin/mv '${running}.new' "$d" && /bin/rm -r '${running}.old' || exit
n=0; while [ -e '${running}' ] && [ $((n += 1)) -le 3000 ]; do /bin/sleep 0.02; done
`

/** Write a rex to `file` that leaves a file in the directory of each job there is, so that none can be cleaned up, and runs `rex`. */
export function writeUntidyRex(file: string, jobs: string, rex: string): string {
  writeFileSync(file, `#!/bin/sh
for job in '${jobs}'/job-*; do [ ! -d "$job" ] || : >"$job/theirs"; done
exec '${rex}' "$@"
`, { mode: 0o755 })
  return file
}

/** These lines are the warnings about the job directories that are there now, which have only that file. Removes them. */
export function assertLeft(jobs: string, lines: string[], count: number): void {
  const dirs = readdirSync(jobs).map((name) => join(jobs, name))
  assert.deepEqual([...lines].sort(), dirs.map((dir) => `Couldn't clean up the job directory ${dir}: directory not empty`).sort())
  assert.equal(lines.length, count)
  for (const dir of dirs) {
    assert.deepEqual(readdirSync(dir), ["theirs"])
    rmSync(dir, { recursive: true })
  }
}
