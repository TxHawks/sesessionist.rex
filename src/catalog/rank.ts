// The order of home and Edit MRU rows that the filter finds.
import { matchFilter, trimSpaces } from "./filter.ts"
import type { Category, Row } from "./rows.ts"

const GROUPS: readonly Category[] = ["running", "project", "preset", "adhoc"]

/**
 * The rows that the filter `query` finds by name or path (src/catalog/filter.ts), best first; without one, all of them in the
 * given order. The glyph, action, preset and ID are never searched.
 *
 * Order: the rows whose whole name was typed, then the running sessions, which only home has. A session that stays open for days
 * gets few uses, so by frecency alone, a project that's started often would come before it. Then those with the highest frecency,
 * then those where each part that was typed is at a word's start. Ties go by category if they're `grouped` (home), then by the
 * given order.
 */
export function rankRows(rows: Row[], query: string, { grouped }: { grouped: boolean }): Row[] {
  if (trimSpaces(query) === "") return rows.slice()
  const found: { row: Row; rank: number[] }[] = []
  rows.forEach((row, index) => {
    const match = matchFilter(query, row.name, row.path)
    if (match === undefined) return
    const running = row.category === "running"
    const group = grouped ? GROUPS.indexOf(row.category) : 0
    found.push({ row, rank: [match.whole ? 0 : 1, running ? 0 : 1, -(row.frecency ?? 0), match.atWords ? 0 : 1, group, index] })
  })
  return found.sort((a, b) => compareRanks(a.rank, b.rank)).map(({ row }) => row)
}

function compareRanks(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i]! - b[i]!
  }
  return 0
}
