// Paths as the user writes them. A preset's base directory can be a link: with ~/src leading to /data/src, a folder
// found in /data/src is one in ~/src, and going up from ~/src leads home.
import type { AppContext } from "../app/api.ts"
import { canonical, isDirectory } from "./disk.ts"
import { safe } from "./names.ts"

export interface Written {
  /** The path by way of home or a base directory, if there's one. */
  path: (path: string) => string
  /** That path, safe to draw and with ~ for home. */
  show: (path: string) => string
}

export const isWithin = (path: string, folder: string): boolean =>
  path === folder || path.startsWith(folder.endsWith("/") ? folder : `${folder}/`)

/** A configured path without a slash at the end or `..` in it, which goes up from where a link leads. */
export const tidy = (path: string): string =>
  /\/\.\.?(\/|$)/.test(path) ? canonical(path) : path.replace(/(.)\/+$/, "$1")

/**
 * Where relative project roots and browsing start: the presets' base directories, or home.
 * Sorted, because the keys' order means nothing.
 */
export const basesOf = ({ home, definitions }: Pick<AppContext, "home" | "definitions">): string[] =>
  [...new Set(Object.values(definitions.presets).map(({ base_dir }) => tidy(base_dir ?? home)))].sort()

/** How paths are shown on every screen: `~/code/api`. */
export const shortPaths = (context: Pick<AppContext, "home" | "definitions">): Written["show"] =>
  createWritten(context.home, basesOf(context)).show

export function createWritten(home: string, bases: readonly string[]): Written {
  // A link that leads nowhere gives its name to nothing, and one to / not to the whole disk. Of several names for a place,
  // the shortest counts.
  const aliases = [home, ...bases.filter(isDirectory)].map((path) => ({ real: canonical(path), path }))
    .filter(({ real }) => real !== "/")
    .sort((a, b) => b.real.length - a.real.length || a.path.length - b.path.length)
  const written = (path: string) => {
    const alias = aliases.find(({ real }) => isWithin(path, real))
    return alias ? alias.path + path.slice(alias.real.length) : path
  }
  return {
    path: written,
    show(path) {
      const at = written(path)
      return safe(home !== "/" && isWithin(at, home) ? `~${at.slice(home.length)}` : at)
    },
  }
}
