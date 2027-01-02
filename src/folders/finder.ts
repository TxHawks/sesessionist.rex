// Finding folders, for the screens that choose or show one: what's typed, what it finds, what it would create, and a glance
// at each folder. It draws nothing, keeps no screen's state, and never changes the file system.
//
//   const finder = createFinder(app.context)          // cheap; what it reads is remembered until it's dropped
//   let spot = { folder: base, text: "" }             // the screen's own state: where the user is, and what's typed
//   let found = finder.search(spot)
//   void finder.look(() => {                          // more folders were found meanwhile
//     found = finder.search(spot)
//     app.redraw()
//   }, abort.signal)
//
//   a key typed   spot = finder.follow({ folder: spot.folder, text: field.value })   // `vex/` has gone into vex
//                 found = finder.search(spot)
//   a row drawn   finder.glance(row.path), and markMatches with row.matched()
//   the highlight, until it's moved   creation.likely ? the Create line : found.folders[0], or nothing if it's found.held
//   Tab           spot = expand(found, moved ? highlighted : undefined) ?? spot
//   Enter         resolveSource(row.path, …), or createDirectory(creation.row)
//
// Paths are the user's way of writing them, not canonical: ~/src/x, even if ~/src is a link. resolveSource resolves them.
// Every text called `shown`, `name` or `label` here is safe to draw, except the two of a creation that's "nowhere" and the
// name of a new one, which are as typed.
//
// macOS asks the user before a program reads Desktop, Documents and the like. Nothing here does until the user is in one, or
// in a folder below it: that's when `search` is asked about it.
import type { AppContext } from "../app/api.ts"
import { createDisk } from "./disk.ts"
import { createGlances } from "./glance.ts"
import type { Git, Glance } from "./glance.ts"
import { createKnown } from "./known.ts"
import { createSearch } from "./search.ts"
import type { Search, Spot } from "./search.ts"
import { basesOf, createWritten } from "./written.ts"

export { expand } from "./search.ts"
export type { Git, Glance } from "./glance.ts"
export type { Creation, Found, Search, Spot } from "./search.ts"

export type FinderOptions = Pick<AppContext, "definitions" | "env" | "home">

export interface Place {
  path: string
  /** Safe to draw: "Home", "code". For a folder called main or src, the one it's in, too. */
  name: string
  /** One of the most used folders. The others are home and the presets' base directories. */
  often: boolean
}

export interface IndexState {
  folders: number
  done: boolean
  /** Why zoxide's folders aren't in it, for the user. It can have two lines. */
  problem?: string
}

export interface Finder {
  /**
   * What the text finds, or without text the folder's own children. `hidden` includes hidden folders. It has the rules of every
   * list's filter, and with a slash, each part has to be at a word's start. Similar folders are only found if nothing fits by
   * those, which isn't sure until `look` is done.
   */
  search(spot: Spot & { hidden?: boolean }): Search
  /** What typing does at once: a whole name with a slash, `../`, `~/…/` and `/…/` go there. Otherwise nothing changes. */
  follow(spot: Spot): Spot
  /**
   * Fill the index that `search` finds folders elsewhere in: ask zoxide, then walk. Call it once.
   * `onProgress` is called about ten times a second while there's more, and at the end. It resolves then, or
   * once `signal` aborts, and never rejects.
   */
  look(onProgress: () => void, signal?: AbortSignal): Promise<void>
  index(): IndexState
  /** Home, the presets' base directories, and the most used folders as soon as zoxide has answered. */
  places(): Place[]
  glance(path: string): Glance
  /** The glance's Git part alone, which reads less. Undefined, too, for what macOS guards and the user hasn't opened. */
  git(path: string): Git | undefined
  /** The first lines of its README, without most of the markup. A heading keeps its #. */
  readme(path: string): string[]
  /** A path as it's shown: ~/code/x. Safe to draw. */
  show(path: string): string
  /**
   * The path that `show` shows: ~/src/x for what's in a folder that ~/src leads to.
   * Going up from it goes up what's shown.
   */
  written(path: string): string
}

const MOST_OFTEN = 9
/** Names that say little without the folder they're in: branches, worktrees, versions and sources. */
const VAGUE = /^(main|master|develop|wt-.*|v\d+|src)$/

export function createFinder({ definitions, env, home }: FinderOptions): Finder {
  const bases = basesOf({ definitions, home })
  const disk = createDisk(home)
  const written = createWritten(home, bases)
  const known = createKnown({ definitions, env, home, bases, disk, written })
  const { search, follow } = createSearch({ home, disk, known, written })

  function nameOfPlace(path: string): string {
    const names = written.show(path).split("/")
    return names.slice(VAGUE.test(names.at(-1)!) ? -2 : -1).join("/") || "/"
  }

  return {
    search, follow, look: known.look, show: written.show, written: written.path, ...createGlances(disk),
    index: () => ({ folders: known.entries.length, ...known.state }),
    places() {
      const fixed = bases.filter((path) => path !== home)
      const often = known.entries.slice(0, known.used).map(({ path }) => path)
        .filter((path) => path !== home && !fixed.includes(path)).slice(0, MOST_OFTEN)
      return [
        { path: home, name: "Home", often: false },
        ...fixed.map((path) => ({ path, name: written.show(path).replace(/^~\//, ""), often: false })),
        ...often.map((path) => ({ path, name: nameOfPlace(path), often: true })),
      ]
    },
  }
}
