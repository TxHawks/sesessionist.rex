// A copy of a finished scratch tree, in which nothing leads back into the original.
import assert from "node:assert/strict"
import { constants, cpSync, lstatSync, lutimesSync, readFileSync, readdirSync, readlinkSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs"
import { basename, join } from "node:path"

/** Git's own files that name no paths: loose objects and packs. */
const OBJECTS = /\/objects\/(?:[0-9a-f]{2}|pack)$/

/**
 * Copy directory `from` as `to`, which doesn't exist yet, with modes, times and symlinks. Text files and symlinks that name
 * a path in `from` name the one in `to` instead. Throws if anything still names `from` after that, by its last part, so
 * that one's a unique name, as mkdtemp makes it. Git's objects aren't checked: a repository in `from` mustn't commit a path
 * in it, such as an absolute symlink. Returns the same change for a text that isn't in a file.
 */
export function copyTree(from: string, to: string): (text: string) => string {
  const name = basename(from)
  const moved = (text: string, where = "") => {
    const written = text.replaceAll(from, to)
    assert.ok(!written.includes(name), `the copy of ${from} still leads into it${where && ` at ${where}`}: ${written.slice(0, 200)}`)
    return written
  }
  // latin1 has a character for each byte, so that a file that isn't UTF-8 stays as it is.
  const [fromBytes, toBytes] = [from, to].map((path) => Buffer.from(path).toString("latin1")) as [string, string]
  const rewrite = (path: string) => {
    const text = readFileSync(path, "latin1")
    if (!text.includes(name)) return
    // In a binary file, such as an index, a path may have a length or a checksum.
    assert.ok(!text.includes("\0"), `a binary file of the copy leads into ${from}: ${path}`)
    const written = text.replaceAll(fromBytes, toBytes)
    moved(written, path)
    writeFileSync(path, written, "latin1")
  }
  const visit = (original: string, copy: string) => {
    const info = lstatSync(original)
    if (info.isSymbolicLink()) {
      const target = readlinkSync(original)
      if (target.includes(name)) {
        unlinkSync(copy)
        symlinkSync(moved(target, copy), copy)
      }
    } else if (info.isFile()) rewrite(copy)
    else if (info.isDirectory() && !OBJECTS.test(original)) for (const entry of readdirSync(original)) visit(join(original, entry), join(copy, entry))
    lutimesSync(copy, info.atime, info.mtime)
  }
  cpSync(from, to, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE })
  visit(from, to)
  return moved
}
