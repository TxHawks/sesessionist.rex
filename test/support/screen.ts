// Reading a screen in the launcher's frame (src/ui/frame.ts) from a test app: its rail, list, details, bar and footer. For
// panes with a rail, which are 112 columns wide or more, unless it says otherwise.
import assert from "node:assert/strict"
import type { createTestApp } from "tui"

type App = ReturnType<typeof createTestApp>

/** The icons of rows: a checkout or a branch, a new one, a directory. */
export const [CHECKOUT, NEW, DIRECTORY] = ["\u{e0a0}", "\u{f067}", "\u{f07b}"]

const [RAIL_COLUMNS, LABEL_COLUMNS] = [28, 10]

/** Where the details begin: with the session, whose name is two spaces from its label at least, or what's cloned over it. */
function detailsAt(app: App) {
  const at = app.find("Session  ")
  const above = at && columns(app, at.x, at.x + LABEL_COLUMNS)[at.y - 1]
  return at && { x: at.x, y: above === "Clone" ? at.y - 1 : at.y }
}

/** The lines from column `from` up to `to`. By cells: an icon can be two characters of a string. */
const columns = (app: App, from: number, to = app.screen().reduce((most, line) => Math.max(most, line.length), 0)): string[] =>
  app.screen().map((_, y) => Array.from({ length: to - from }, (_, x) => app.cell(from + x, y)?.text ?? "").join("").trimEnd())

/** The rail's lines, under the launcher's name: "✓ Folder", "~/code/api", "● Layout". */
export const railOf = (app: App): string[] =>
  columns(app, 0, RAIL_COLUMNS).map((line) => line.trim().replace(/ +/g, " ")).filter(Boolean).slice(1)

/** Click on the rail's line that says this. */
export function clickRail(app: App, text: string): void {
  const y = columns(app, 0, RAIL_COLUMNS).findIndex((line) => line.includes(text))
  assert.ok(y >= 0, `no ${text} in the rail of\n${app.screen().join("\n")}`)
  app.click(5, y)
}

/** The list's rows, or only the highlighted one: icon, name, and what's flush right, as "● beta | main". */
export function rowsOf(app: App, { highlighted = false } = {}): string[] {
  return columns(app, RAIL_COLUMNS + 2, detailsAt(app)?.x).slice(4, -2)
    .filter((line) => highlighted ? line.startsWith("▎") : /^[▎ ]\S {2}/u.test(line))
    .map((line) => line.slice(1).trim().replace(/^(\S) {2}/u, "$1 ").replace(/ {2,}/g, " | "))
}
export const highlightedIn = (app: App): string | undefined => rowsOf(app, { highlighted: true })[0]

/** The name in the highlighted row, on the folder screen and in lists, in a pane of any size. */
export const markedIn = (app: App): string | undefined =>
  app.screen().find((line) => line.includes("▎"))?.split("▎")[1]!.replace(/^\S {2}/u, "").split(/ {2,}/)[0]!.trim()

/** Where the folder screen is, and what's typed there, up to the cursor: "~/sources/api". The ⚡ has two cells. */
export function folderOf(app: App): string | undefined {
  const lines = app.screen()
  const { x, y } = app.frame.cursor!
  return lines[y]!.slice(0, x - 1).split("⚡ ")[1]
}

/** Let the folder screen's columns come to rest. */
export function settle(app: App): void {
  for (let frames = 0; frames < 40; frames++) app.advance(20)
}

/**
 * What the details say, by label, and as `why` what's in place of the picture. At any width, but it mustn't have to scroll.
 */
export function detailsOf(app: App): Record<string, string> {
  const { x, y } = detailsAt(app)!
  const lines = columns(app, x).slice(y, -1)
  const [end, facts] = [lines.indexOf(""), {} as Record<string, string>]
  let label = ""
  for (const line of lines.slice(0, end)) {
    if (line.slice(0, 10).trim() !== "") facts[(label = line.slice(0, 10).trim())] = line.slice(10)
    else facts[label] += ` ${line.trim()}`
  }
  const under = lines.slice(end + 1)
  const why = under.slice(0, under.indexOf("")).join(" ")
  return { ...facts, ...(why !== "" && !/^ +1 /.test(why) && { why }) }
}

/**
 * The clone form's labels, with what's flush right over a field, and what's in its boxes: "Layout | 1 tab, 1 pane",
 * "base | Coding". The field that takes the keys starts with ▎.
 */
export function formOf(app: App): string[] {
  const from = app.screen()[1]!.includes("SE/SESSION/IST") && app.frame.rect.columns >= 112 ? RAIL_COLUMNS + 2 : 0
  const { x, y } = app.find("Clone  ") ?? { x: undefined, y: 0 }
  return columns(app, from, x).slice(y, -2).map((line) => line.trim()).filter((line) => line !== "" && !/^[▄▀]+$/.test(line))
    .map((line) => line.replace(/^▎ */, "▎").replace(/ {2,}/g, " | "))
}

/** What the footer says that Enter does. */
export const enterOf = (app: App): string | undefined => /↵ {2}(.*?)(?: {3,}|$)/m.exec(app.screen().join("\n"))?.[1]

/** What's flush right in the bar. */
export const noteOf = (app: App): string => app.screen()[1]!.trimEnd().split(/ {2,}/).at(-1)!

/** What the filter matched, by screen row. */
export const underlinedIn = (app: App): string[] => app.screen().map((line, y) =>
  Array.from(line, (_, x) => app.cell(x, y)).filter(({ underline }) => underline).map(({ text }) => text).join("")).filter(Boolean)

/** All that the details have to say in a pane of any size, scrolled through, without its spaces. */
export function readDetails(app: App): string {
  const { x, y } = detailsAt(app)!
  const lines: string[] = [] // each press shows one more, until the last page
  for (let presses = 0; presses < 60; presses++) {
    const line = columns(app, x)[y]!.replace(/[ ↑↓]+$/, "")
    if (line !== lines.at(-1)) lines.push(line)
    app.press("shift+down")
  }
  return [...lines.slice(0, -1), ...columns(app, x).slice(y)].join("").replace(/\s/g, "")
}
