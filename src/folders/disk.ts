// Reading folders for the folder finder. Every read goes through here, so that it's bounded, and so that nothing looks into
// the folders that macOS guards before the user opens them. Nothing here writes.
import {
  closeSync, constants, fstatSync, lstatSync, openSync, opendirSync, promises as fs, readSync, realpathSync, statSync,
} from "node:fs"
import type { Stats } from "node:fs"
import { join } from "node:path"
import { realPath } from "../launch/paths.ts"
import { compareNames, nameOf, safe } from "./names.ts"
import type { Name } from "./names.ts"

export interface Folder { path: string; real: string; name: Name; hidden: boolean }
/** `folders` and `files` are sorted once they're asked for, hidden ones last. */
export interface Listing {
  readonly folders: readonly Folder[]
  readonly files: readonly string[]
  /** The folders in any order, for searching them: with thousands, sorting takes longer than the rest. */
  readonly unsorted: readonly Folder[]
  /** It has so many entries that not all were read. */
  readonly more: boolean
}

/** macOS asks the user before a program may read these, and what's in them. */
const GUARDED = ["Desktop", "Documents", "Downloads", "Library", "Movies", "Music", "Pictures"]
/** Not looked into for more folders. */
const SKIPPED = new Set(["node_modules", "dist", "build", "target", "vendor", "Library", "__pycache__", "__MACOSX", "coverage"])
const MOST_ENTRIES = 5000
const EMPTY: Listing = { folders: [], files: [], unsorted: [], more: false }

export type Disk = ReturnType<typeof createDisk>

export function createDisk(home: string) {
  const listings = new Map<string, { listing: Listing; version: string }>()
  const opened = new Set<string>()
  const guards = [...new Set([home, realPath(home)])].flatMap((at) =>
    GUARDED.map((name) => ({ name, within: `${join(at, name)}/`.toLowerCase() })))

  /**
   * The guarded folders to pass for this one: by the path itself, and by way of a link in it.
   * Looking up a link reads nothing.
   */
  function guardsOf(path: string): string[] {
    const guarding = (at: string) => guards.filter(({ within }) => `${at}/`.toLowerCase().startsWith(within)).map(({ name }) => name)
    const named = guarding(path)
    // Until that one is opened, even the link isn't looked up.
    return named.some((name) => !opened.has(name)) ? named : [...named, ...guarding(realPath(path))]
  }

  const closed = (path: string): boolean => guardsOf(path).some((name) => !opened.has(name))

  function list(path: string, most: number): Listing {
    const info = statOf(path)
    if (!info) return EMPTY
    // It changes with every folder that's added, removed or renamed in it.
    const version = `${info.dev}:${info.ino}:${info.mtimeMs}`
    const known = listings.get(path)
    if (known?.version === version && !(known.listing.more && most === Infinity)) return known.listing
    if (closed(path)) return EMPTY
    const listing = readFolder(path, most)
    if (listing) listings.set(path, { listing, version })
    return listing ?? EMPTY
  }

  return {
    closed,
    /** How many guarded folders have been opened. What was found before the last one may have to be looked at again. */
    get opened() { return opened.size },

    /** The user is in this folder, so it may be read, and so may the rest of the guarded folder it's in. */
    open(path: string): void {
      // Twice, because a link is only looked up once what it's in is open.
      for (let pass = 0; pass < 2; pass++) for (const name of guardsOf(path)) opened.add(name)
    },

    /** What's in a folder: empty if it can't be read, or mustn't be yet. */
    list: (path: string): Listing => list(path, Infinity),
    /** The same, but not all of it if it's a lot: for a folder that's only in view. */
    glimpse: (path: string): Listing => list(path, MOST_ENTRIES),

    /**
     * The folders in one to look for more in. Links aren't among them, so there are no loops. Nothing waits for the disk.
     */
    async subfolders(path: string, most: number, signal?: AbortSignal): Promise<string[]> {
      const names: string[] = []
      if (closed(path)) return names
      try {
        for await (const entry of await fs.opendir(path, { bufferSize: 1024 })) {
          if (entry.isDirectory() && !entry.name.startsWith(".") && !SKIPPED.has(entry.name)) names.push(entry.name)
          if (names.length === most || signal?.aborted) break
        }
      } catch {
        // Not readable, or not to its end.
      }
      return names.sort().map((name) => join(path, name))
    },

    /** Where a folder really is, or undefined if it isn't one. One that mustn't be read yet is taken as it is. */
    async locate(path: string): Promise<string | undefined> {
      try {
        if (closed(path)) return path
        const real = await fs.realpath(path)
        return (await fs.stat(real)).isDirectory() ? real : undefined
      } catch {
        return undefined
      }
    },

    /** The start of a file, or undefined if it isn't one that can be read. */
    read(path: string, bytes: number): string | undefined {
      if (closed(path)) return undefined
      let fd: number | undefined
      try {
        // Opening a FIFO or a device could wait for ever, or do something. One that takes a file's place just now can't.
        if (!statSync(path).isFile()) return undefined
        fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOCTTY)
        if (!fstatSync(fd).isFile()) return undefined
        const buffer = Buffer.alloc(bytes)
        return buffer.toString("utf8", 0, readSync(fd, buffer, 0, bytes, 0))
      } catch {
        return undefined
      } finally {
        if (fd !== undefined) closeSync(fd)
      }
    },
  }
}

/** Undefined if it can't be read, or not to its end. */
function readFolder(path: string, most: number): Listing | undefined {
  const folders: Folder[] = []
  const files: string[] = []
  let more = false
  try {
    const [within, reallyWithin] = [slashed(path), slashed(canonical(path))]
    const directory = opendirSync(path, { bufferSize: 1024 })
    try {
      for (let count = 0; ; count++) {
        const entry = directory.readSync()
        if (entry === null) break
        if (count === most) {
          more = true
          break
        }
        const { name } = entry
        const at = within + name
        const link = entry.isSymbolicLink()
        const isFolder = link ? statOf(at)?.isDirectory() : entry.isDirectory() // undefined: the link is broken
        if (isFolder) {
          folders.push({ path: at, real: link ? canonical(at) : reallyWithin + name, name: nameOf(name), hidden: name.startsWith(".") })
        } else if (isFolder !== undefined && name !== ".DS_Store") files.push(safe(name))
      }
    } finally {
      directory.closeSync()
    }
  } catch {
    return undefined
  }
  let sorted = false
  const sort = () => {
    if (sorted) return
    sorted = true
    folders.sort((a, b) => Number(a.hidden) - Number(b.hidden) || compareNames(a.name.plain, b.name.plain))
    const plain = new Map(files.map((file) => [file, nameOf(file).plain]))
    files.sort((a, b) => Number(a.startsWith(".")) - Number(b.startsWith(".")) || compareNames(plain.get(a)!, plain.get(b)!))
  }
  return {
    unsorted: folders, more,
    get folders() {
      sort()
      return folders
    },
    get files() {
      sort()
      return files
    },
  }
}

const slashed = (path: string): string => path.endsWith("/") ? path : `${path}/`

/** Where a path leads, in the names' own case. Two ways to one folder give the same; what isn't there stays as it is. */
export function canonical(path: string): string {
  try {
    return realpathSync.native(path)
  } catch {
    return realPath(path)
  }
}

/** Whether there's anything at a path, also by way of a link. */
export const isThere = (path: string): boolean => statOf(path) !== undefined

/** Whether a name is taken: by a file or a broken link, too. */
export function isTaken(path: string): boolean {
  try {
    return lstatSync(path, { throwIfNoEntry: false }) !== undefined
  } catch {
    return false
  }
}

export function isDirectory(path: string): boolean {
  return statOf(path)?.isDirectory() ?? false
}

/** What's at a path, or what a link there leads to, if anything: it may be broken, or a loop. */
function statOf(link: string): Stats | undefined {
  try {
    return statSync(link)
  } catch {
    return undefined
  }
}
