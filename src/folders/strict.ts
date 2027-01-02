// The folder screen's search by the rules of the other lists' filter (src/catalog/filter.ts), and how closely a folder fits.
// It has one rule more: with a slash, a path is being shortened, so each part has to be at a word's start. `ha/sr` is
// harvest/src and my-harvest/src, but not support-jonathan/src. If nothing fits, src/folders/names.ts is less strict.
import { findWay, lettersIn, partsOf, toMark } from "../catalog/filter.ts"
import type { Searched, Way } from "../catalog/filter.ts"
import { MIDDLE, POINTS, START, WHOLE, WORD } from "./names.ts"
import type { Closeness } from "./names.ts"

export interface Strict {
  /** How well its least close part fits, and the points of them all. Undefined if the folder doesn't have what's typed. */
  fit: (folder: Searched) => { close: Closeness; points: number } | undefined
  /** Which characters to mark, as offsets in the folder's path. */
  matched: (folder: Searched) => number[]
}

/** `typed` is a name or a path, which can be short, or a part of one. `inPath`: there's a slash in all that's typed. */
export function strictly(typed: string, inPath: boolean): Strict {
  const parts = partsOf(typed.replace(/\/{2,}/g, "/"))
  /**
   * What's after a dot is the end of another part, unless the text starts with the dot, which can be all of it. A slash at the
   * end has nothing that can fit.
   */
  const counts = ({ part, nth }: Omit<Way, "worth">) => part.after === "." ? nth === 0 : part.letters.length > 0
  const fits = ({ starts }: Omit<Way, "worth">) => starts || !inPath
  return {
    fit(folder) {
      const way = findWay(parts, folder, (at) => !fits(at) ? undefined : counts(at) ? POINTS[closeness(at, folder)] : 0)
      if (way === undefined) return undefined
      let close: Closeness = WHOLE
      let run = 0
      for (let at: Way | undefined = way; at !== undefined; at = at.next) {
        if (!counts(at) || at.at < run) continue
        close = Math.max(close, closeness(at, folder)) as Closeness
        run = at.run
      }
      return { close, points: way.worth }
    },
    matched(folder) {
      const worthOf = toMark(folder)
      const way = findWay(parts, folder, (at) => fits(at) ? worthOf(at) : undefined)
      // The path is searched with a slash at its end, which isn't drawn.
      return way ? lettersIn(way).filter((at) => at < folder.exact.length - 1).map(folder.offsetOf) : []
    },
  }
}

function closeness({ part, at, from, starts, run }: Omit<Way, "worth">, { exact }: Searched): Closeness {
  const first = part.after === "." ? from : at
  if (first === 0 || exact[first - 1] === "/") return exact[run] === "/" ? WHOLE : START
  return starts ? WORD : MIDDLE
}
