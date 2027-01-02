// The folders that can be found from anywhere: those zoxide knows, most used first, then those a few levels below the
// presets' base directories and below those. They're looked for while the screen is in use, a few folders at a time, and
// the disk is never waited for.
import { setImmediate as nextTurn } from "node:timers/promises"
import type { AppContext } from "../app/api.ts"
import { searchedFolder } from "../catalog/filter.ts"
import type { Searched } from "../catalog/filter.ts"
import { parseZoxide, projectRoot, queryZoxide } from "../launch/paths.ts"
import { canonical } from "./disk.ts"
import type { Disk } from "./disk.ts"
import { nameOf } from "./names.ts"
import type { Name } from "./names.ts"
import type { Written } from "./written.ts"

export interface Entry {
  path: string
  /** The whole path as it's shown, and each name in it with its offset. */
  whole: Name
  names: { name: Name; offset: number }[]
  /** The same path for the strict search (src/folders/strict.ts). */
  searched: Searched
}

export interface Known {
  readonly entries: readonly Entry[]
  /** So many of the entries are folders that are used; they come first, most used first. */
  readonly used: number
  /** How often a folder is used, compared with others: 0 is the most used. Undefined if zoxide doesn't know it. */
  rank(real: string): number | undefined
  /** More of them may still be added. */
  readonly growing: boolean
  /** Whether that's all, and why zoxide has no part in it. */
  readonly state: { done: boolean; problem?: string }
  look(onProgress: () => void, signal?: AbortSignal): Promise<void>
}

const MOST_FOLDERS = 12_000
/**
 * How many levels are looked through below a base directory, below a used folder, and below home, which has too much in it.
 */
const BELOW_BASE = 4
const BELOW_USED = 2
const BELOW_HOME = 1
const AT_ONCE = 16
const PROGRESS_MS = 100
/** Keys are waiting after this long. */
const TURN_MS = 6
const ZOXIDE_MS = 2000

export interface KnownOptions extends Pick<AppContext, "definitions" | "env" | "home"> {
  /** Where to start, besides the used folders. */
  bases: readonly string[]
  disk: Disk
  written: Written
}

export function createKnown({ definitions, env, home, bases, disk, written }: KnownOptions): Known {
  const entries: Entry[] = []
  const seen = new Set<string>()
  const ranks = new Map<string, number>()
  const state: { done: boolean; problem?: string } = { done: false }
  const realHome = canonical(home)
  let growing = false

  function add(real: string): void {
    if (seen.has(real) || entries.length >= MOST_FOLDERS) return
    seen.add(real)
    const path = written.path(real)
    const whole = nameOf(written.show(path))
    let offset = 0
    const names = whole.shown.split("/").map((shown) => {
      const at = offset
      offset += shown.length + 1
      const cut = (text: string) => text.slice(at, at + shown.length)
      return { name: { shown, lower: cut(whole.lower), plain: cut(whole.plain) }, offset: at }
    })
    entries.push({ path, whole, names, searched: searchedFolder(whole.shown) })
  }

  /** The folders zoxide knows, or without it the projects' roots. */
  async function used(signal?: AbortSignal): Promise<string[]> {
    const limit = AbortSignal.timeout(ZOXIDE_MS)
    const found = parseZoxide(await queryZoxide({ env, signal: signal ? AbortSignal.any([signal, limit]) : limit }))
    if (found.ok || signal?.aborted) return found.ok ? found.dirs : []
    state.problem = found.message
    const { presets, projects, project_order: order = Object.keys(projects).sort() } = definitions
    return order.flatMap((id) => {
      const root = projectRoot(projects[id]!, presets[projects[id]!.preset], home)
      return root.ok ? [root.path] : []
    })
  }

  async function look(onProgress: () => void, signal?: AbortSignal): Promise<void> {
    growing = true
    const queue: { path: string; below: number }[] = []
    const start = (path: string, below: number) => queue.push({ path, below: path === realHome ? BELOW_HOME : below })
    for (const path of await used(signal)) {
      const real = await disk.locate(path)
      if (signal?.aborted) return
      if (real === undefined || ranks.has(real)) continue
      ranks.set(real, ranks.size)
      add(real)
      start(real, BELOW_USED)
    }
    if (signal?.aborted) return
    onProgress()
    const places = queue.splice(0)
    for (const path of bases) {
      const real = await disk.locate(path)
      if (signal?.aborted) return
      if (real === undefined) continue
      add(real)
      start(real, BELOW_BASE)
    }
    queue.push(...places)
    if (await walk(queue, onProgress, signal)) return
    state.done = true
    growing = false
    onProgress()
  }

  /** Level by level from all of them. True if it was aborted. */
  async function walk(queue: { path: string; below: number }[], onProgress: () => void, signal?: AbortSignal): Promise<boolean> {
    // A used folder may be reached again from a base directory, with more levels to go. It isn't read again.
    const inside = new Map<string, { below: number; folders: string[] }>()
    let reported = performance.now()
    let turn = performance.now()
    for (let next = 0; next < queue.length && entries.length < MOST_FOLDERS;) {
      const some = queue.slice(next, next + AT_ONCE)
      next += some.length
      const listed = await Promise.all(some.map(async ({ path }) =>
        inside.get(path)?.folders ?? await disk.subfolders(path, MOST_FOLDERS, signal)))
      if (signal?.aborted) return true
      for (const [nth, { path, below }] of some.entries()) {
        if ((inside.get(path)?.below ?? 0) >= below) continue
        const folders = listed[nth]!
        inside.set(path, { below, folders })
        for (const folder of folders) {
          add(folder)
          if (below > 1) queue.push({ path: folder, below: below - 1 })
          if (performance.now() - turn < TURN_MS) continue
          await nextTurn()
          if (signal?.aborted) return true
          turn = performance.now()
        }
      }
      if (performance.now() - reported < PROGRESS_MS) continue
      onProgress()
      if (signal?.aborted) return true
      reported = performance.now()
    }
    return false
  }

  return {
    entries, get used() { return ranks.size }, get growing() { return growing }, rank: (real) => ranks.get(real), state, look,
  }
}
