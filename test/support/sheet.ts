// What a sheet says (src/ui/sheet.ts), without the dimmed screen that's drawn around it. It has no border, so it's found by
// its surface, a grey that nothing else is drawn on.
import type { createTestApp } from "tui"

type TestApp = Pick<ReturnType<typeof createTestApp>, "cell" | "frame">

/** The surface for a terminal that hasn't said what its background is. */
export const SURFACE = "#2f3033"

interface ReadCell { text: string; surface: boolean }

/**
 * A sheet's lines: "b back | r retry" for what's apart. Empty if there's none. The right half
 * of a wide character has no text.
 */
export function sheetLines(columns: number, rows: number, cell: (x: number, y: number) => ReadCell): string[] {
  const lines: string[] = []
  for (let y = 0; y < rows; y++) {
    const row = Array.from({ length: columns }, (_, x) => cell(x, y))
    const [from, to] = [row.findIndex(({ surface }) => surface), row.findLastIndex(({ surface }) => surface)]
    if (from >= 0) lines.push(row.slice(from, to + 1).map(({ text }) => text).join("").trim().replace(/ {3,}/g, " | "))
  }
  return lines
}

/** The sheet on a test app's screen. */
export function sheetOf(app: TestApp): string[] {
  const { columns, rows } = app.frame.rect
  return sheetLines(columns, rows, (x, y) => {
    const { text, bg } = app.cell(x, y)
    return { text, surface: bg === SURFACE }
  })
}

/** What the user is to act on: the sheet if there's one, else the whole screen. */
export function frontOf(app: TestApp & Pick<ReturnType<typeof createTestApp>, "screen">): string[] {
  const sheet = sheetOf(app)
  return sheet.length > 0 ? sheet : app.screen()
}
