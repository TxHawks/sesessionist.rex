// Filtering and ranking of home and Edit MRU rows: the folder screen's fuzzy
// matching, with name tiers of our own.
import { matches, parseTerms } from "../folders/fuzzy.ts"
import type { Category, Row } from "./rows.ts"
import { endsInWord, lowerCase } from "./text.ts"

const GROUPS: readonly Category[] = ["running", "project", "preset", "adhoc"]

/**
 * The rows matching `query`, best first; an empty query returns them all in the given order.
 *
 * Matching: every space-separated term must fuzzily match the glyph and name, or the
 * path. Details, preset, ID and action are never searched.
 *
 * Order: rows whose name alone matches come first, by whole-name equality, then
 * literal, then fuzzy matches. In a tier, `grouped` (home) keeps the category order.
 * A literal match at a word start beats an interior one. Ties, and the rows matched
 * through their path or glyph, keep the given order (recency, but for home's projects and presets).
 */
export function rankRows(rows: Row[], query: string, opts: { grouped: boolean }): Row[] {
  if (query === "") return rows.slice()
  const terms = parseTerms(query)
  const named: { row: Row; rank: number[] }[] = []
  const others: Row[] = []
  rows.forEach((row, index) => {
    if (terms.every((term) => matches(term, row.name))) {
      const { tier, boundary } = literalMatch(row.name, query)
      named.push({ row, rank: [tier, opts.grouped ? GROUPS.indexOf(row.category) : 0, boundary, index] })
    } else if (terms.every((term) => matches(term, `${row.glyph} ${row.name}`) || matches(term, row.path ?? ""))) {
      others.push(row)
    }
  })
  named.sort((a, b) => compareRanks(a.rank, b.rank))
  return [...named.map(({ row }) => row), ...others]
}

function compareRanks(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i]! - b[i]!
  }
  return 0
}

/** How the whole query occurs in a name that already matched. Case never counts here. */
function literalMatch(name: string, query: string): { tier: number; boundary: number } {
  const text = lowerCase(name)
  const literal = lowerCase(query)
  if (text === literal) return { tier: 0, boundary: 0 }
  let at = text.indexOf(literal)
  if (at < 0) return { tier: 2, boundary: 0 }
  // Any occurrence at a word start counts, not only the first one.
  for (; at >= 0; at = text.indexOf(literal, at + 1)) {
    if (!endsInWord(text.slice(0, at))) return { tier: 1, boundary: 0 }
  }
  return { tier: 1, boundary: 1 }
}
