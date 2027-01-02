// Which version this is, by Git's files in the plugin's directory: its branch, and the start of its commit. The commit can't
// be in the bundle, which is committed itself. No program is started, as this is read each time the launcher opens.
import { lstatSync } from "node:fs"
import { resolve } from "node:path"
import { createDisk } from "../folders/disk.ts"
import { safe } from "../folders/names.ts"
import type { Cue } from "../ui/frame.ts"

export interface Version {
  /** Safe to draw. A detached commit has none. */
  branch?: string
  commit: string
}

/** More than enough for the packed refs, the only one of these files that grows. */
const MOST_BYTES = 1 << 20

/** What's checked out in `root`, or undefined if that isn't the top of a checkout, or its files don't say. */
export function readVersion(root: string, home: string): Version | undefined {
  const disk = createDisk(home)
  disk.open(root) // this runs from there, but the repository of a linked worktree can be in a folder that macOS guards
  const read = (...path: string[]): string => disk.read(resolve(...path), MOST_BYTES)?.trimEnd() ?? ""

  const link = /^gitdir: *(.+)/.exec(read(root, ".git"))?.[1] // in a linked worktree, .git is a file
  const gitDir = resolve(root, link ?? ".git")
  const head = read(gitDir, "HEAD")
  const ref = /^ref: *(.+)/.exec(head)?.[1]
  if (ref === undefined) return versionOf(head)
  const repository = resolve(gitDir, read(gitDir, "commondir")) // a linked worktree's branches are there
  const packed = () => read(repository, "packed-refs").split("\n").find((line) => line.endsWith(` ${ref}`)) ?? ""
  // Git leaves an earlier commit among the packed refs, so they count only if the branch has no file of its own.
  const commit = isMissing(resolve(repository, ref)) ? packed() : read(repository, ref)
  return versionOf(commit, safe(ref.replace("refs/heads/", "")))
}

/** False, too, if that can't be found out. */
function isMissing(path: string): boolean {
  try {
    return lstatSync(path, { throwIfNoEntry: false }) === undefined
  } catch {
    return false
  }
}

function versionOf(commit: string, branch?: string): Version | undefined {
  const [, start] = /^([0-9a-f]{7})[0-9a-f]{33}/.exec(commit) ?? []
  return start === undefined ? undefined : { ...(branch !== undefined && { branch }), commit: start }
}

/**
 * What the screens show of it: nothing of an installed version. Amber installs main, and detaches HEAD for a version that's
 * pinned in the plugin's entry or restored from its lockfile.
 */
export function cueOf(version: Version | undefined): Cue | undefined {
  if (version?.branch === undefined || version.branch === "main") return undefined
  return { branch: version.branch, commit: version.commit }
}
