// The launch history's directory, held open so that a save stays in the directory that was checked, even if another
// process gives its name to something else meanwhile. Node has no openat. Instead, a path leads to the open directory
// itself, whatever its name stands for by now: `/.vol/<device>/<inode>` on macOS and `/proc/self/fd/<fd>` on Linux. Some
// file systems don't have one, and then the directory isn't `pinned`: it can still be read by its name (`look`), but
// nothing in it can be changed (`at`).
//
// It's bound when it's opened. Whether that's the directory that was seen before is for the caller to ask (`is`).
import fs from "node:fs"
import type { BigIntStats } from "node:fs"
import { join } from "node:path"

const { O_RDONLY, O_DIRECTORY, O_NOFOLLOW } = fs.constants

export class HeldDirectory {
  /** Its physical path when it was opened. */
  readonly path: string
  /** Whether a path leads to the directory itself, wherever it's moved. */
  readonly pinned: boolean
  readonly #fd: number
  readonly #info: BigIntStats
  readonly #self: string

  /** Hold what's at `path`: a directory, not a link to one. `through` is another way there. */
  constructor(path: string, through = path) {
    this.path = path
    this.#fd = fs.openSync(through, O_RDONLY | O_DIRECTORY | O_NOFOLLOW)
    this.#info = fs.fstatSync(this.#fd, { bigint: true })
    this.#self = process.platform === "darwin" ? `/.vol/${this.#info.dev}/${this.#info.ino}` : `/proc/self/fd/${this.#fd}`
    this.pinned = this.isAt(this.#self)
  }

  /** Is it this directory that was seen, by its device and inode? */
  is(dev: bigint, ino: bigint): boolean {
    return dev === this.#info.dev && ino === this.#info.ino
  }

  /** Does `path` lead to this directory now? */
  isAt(path: string): boolean {
    try {
      const info = fs.statSync(path, { bigint: true })
      return this.is(info.dev, info.ino)
    } catch {
      return false
    }
  }

  /** Why nothing in it can be changed, if it isn't pinned. */
  get unpinned(): string {
    return `This system has no path to the open directory ${this.path} itself (/.vol on macOS, /proc on Linux), so a save might end up in another one.`
  }

  /** The path to change its entry `name` by. Throws unless it's pinned: its name may be another directory's by now. */
  at(name: string): string {
    if (!this.pinned) throw new Error(this.unpinned)
    return `${this.#self}/${name}`
  }

  /** The path to read its entry `name` by. If it isn't pinned, that's by its name, which is only checked just before. */
  look(name: string): string {
    if (this.pinned) return this.at(name)
    if (!this.isAt(this.path)) throw new Error(`${this.path} was replaced.`)
    return join(this.path, name)
  }

  /** Make the directory `name` in it, unless something is there. Returns whether it did. */
  make(name: string): boolean {
    try {
      fs.mkdirSync(this.at(name))
      return true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
      return false
    }
  }

  /** Hold the directory `name` in it. */
  inside(name: string): HeldDirectory {
    return new HeldDirectory(join(this.path, name), this.at(name))
  }

  /** `text`, such as a system error, with the directory's name instead of the path that at() gives. */
  named(text: string): string {
    return text.replaceAll(`${this.#self}/`, () => `${this.path}/`)
  }

  close(): void {
    fs.closeSync(this.#fd)
  }
}
