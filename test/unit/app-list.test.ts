// The list screen that home, Edit MRU and most screens of a draft are made with, in the launcher's frame: A46 (blank lines
// between categories), A47/A48/A49 (clipped rows, highlighted matches, wrapped and scrolled details, narrow and short
// panes), A54 (Enter), A59 (movement, wrapping, double-click); and A61 (confirmation). What each of those screens says
// has a test file of its own, such as home-ui.test.ts. The frame's own cases are in frame.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import { createTestApp } from "tui"
import { createConfirm } from "../../src/ui/confirm.ts"
import { markMatches, wrapLine } from "../../src/ui/draw.ts"
import { createList } from "../../src/ui/list.ts"
import type { ListFrame, ListOptions, ListResult } from "../../src/ui/list.ts"

type Fruit = string
const FRUIT = ["apple", "apricot", "banana", "cherry", "citron"]
type Facts = (name: Fruit | undefined) => { label: string; ink: { text: string }[] }[]

/** What's around a list of fruit: details beside it, or under it in a narrow pane, and a footer. */
const frame = (facts: Facts): ListFrame<Fruit> => ({
  around: ({ row }) => ({
    rail: [], details: { facts: facts(row) }, enter: row === undefined ? [] : [{ text: `Pick ${row}` }],
    hints: [{ keys: "escape", does: "leave", keep: 1 }],
  }),
})

/** A list of fruit filtered by substring, grouped by first letter, on a screen of its own. */
function open(options: Partial<ListOptions<Fruit>> & { facts?: Facts } = {}, size: { columns?: number; rows?: number } = {}) {
  let result: ListResult<Fruit> | undefined
  const { facts = (name) => [{ label: "About", ink: [{ text: name ?? "nothing" }] }], ...more } = options
  const list = createList<Fruit>({
    ghost: () => "Type a fruit", shortcuts: ["escape", "ctrl+d"],
    rows: (query) => FRUIT.filter((name) => name.includes(query)),
    gapBetween: (above, below) => above[0] !== below[0],
    empty: () => "No fruit",
    frame: frame(facts),
    ...more,
  })
  list.open((value) => (result = value))
  const app = createTestApp({ view: list.view, keys: list.keys, mouse: true, columns: 100, rows: 24, ...size })
  return { list, app, result: () => result, marked: () => highlighted(app.screen()) }
}

type App = ReturnType<typeof createTestApp>

/** Where the list ends and its details begin, side by side. */
const DETAILS_X = 44

const highlighted = (screen: string[]): string | undefined =>
  screen.find((line) => line.includes("▎"))?.slice(0, DETAILS_X).replace(/^.*▎/, "").trim()

/** The body's lines, between the rule and the footer. In a pane with enough rows, there are blank lines beside those. */
function bodyOf(app: App): string[] {
  const lines = app.screen()
  const body = lines.slice(lines.findIndex((line) => line.includes("──")) + 1, lines.findLastIndex((line) => line.trim() !== ""))
  return body[0]!.trim() === "" ? body.slice(1, -1) : body
}

/** The details' lines beside the list, and how much more there is. */
function detailsOf(app: App): { rows: string[]; more: string } {
  const rows = bodyOf(app).map((line) => line.slice(DETAILS_X).trimEnd())
  const at = rows.findIndex((row) => row.endsWith("⇧ ↑ ↓"))
  return { rows: at < 0 ? rows : rows.slice(0, at), more: rows[at] ?? "" }
}

const rowsOf = (app: App): string[] => bodyOf(app).map((line) => line.slice(3, DETAILS_X).trimEnd())

test("Up, Down, Ctrl-N and Ctrl-P move the highlight past blank lines and wrap around", () => {
  const { app, marked } = open()
  assert.deepEqual(rowsOf(app).slice(0, 7), ["apple", "apricot", "", "banana", "", "cherry", "citron"])
  assert.equal(marked(), "apple")
  app.press("down")
  app.press("ctrl+n")
  assert.equal(marked(), "banana")
  assert.equal(detailsOf(app).rows[0], "About     banana")
  app.press("ctrl+p")
  assert.equal(marked(), "apricot")
  app.press("up")
  app.press("up")
  assert.equal(marked(), "citron")
  app.press("down")
  assert.equal(marked(), "apple")
})

test("typing filters, goes back to the first row, and Enter picks the highlighted one", () => {
  const { app, marked, result } = open()
  app.press("up")
  app.type("an")
  assert.equal(marked(), "banana")
  app.press("backspace")
  assert.equal(marked(), "apple", "a new query starts at its first row")
  app.press("down")
  app.press("enter")
  assert.deepEqual(result(), { key: "enter", query: "a", row: "apricot" })
})

test("Enter without a match does nothing, and typing goes on", () => {
  const { app, result } = open()
  app.type("zz")
  assert.ok(app.screen().some((line) => line.includes("No fruit")))
  app.press("enter")
  assert.equal(result(), undefined)
  app.press("ctrl+u")
  app.type("che")
  app.press("enter")
  assert.equal(result()?.row, "cherry")
})

test("a name field submits what was typed, without rows", () => {
  const list = createList({ query: "old", frame: frame(() => []), enterWithoutRow: true })
  let result: unknown
  list.open((value) => (result = value))
  const app = createTestApp({ view: list.view, keys: list.keys, columns: 40, rows: 10 })
  app.press("home")
  app.type("very ")
  app.press("enter")
  assert.deepEqual(result, { key: "enter", query: "very old" })
})

test("a shortcut ends the screen even where the field would use the key", () => {
  const { app, result } = open()
  app.type("apr")
  app.press("home") // Ctrl-D would now delete a character
  app.press("ctrl+d")
  assert.deepEqual(result(), { key: "ctrl+d", query: "apr", row: "apricot" })
})

test("while busy, Enter waits for the new rows and later keys are dropped", () => {
  let rows = ["apple", "banana"]
  const { app, list, result } = open({ rows: (query) => rows.filter((name) => name.includes(query)) })
  list.setBusy(true)
  app.type("b")
  app.press("enter")
  app.type("zzz")
  assert.equal(result(), undefined)
  rows = ["blackberry", "banana"]
  list.refresh()
  list.setBusy(false)
  assert.deepEqual(result(), { key: "enter", query: "b", row: "banana" }, "the highlighted row was picked, not a new first one")
})

test("a key held while busy never acts on another row than the one it was pressed on", () => {
  for (const [key, ended] of [["ctrl+d", { key: "ctrl+d", query: "" }], ["enter", undefined]] as const) {
    let rows = ["apple", "banana", "cherry"]
    const { app, list, result, marked } = open({ rows: () => rows })
    app.press("down")
    list.setBusy(true)
    app.press(key)
    rows = ["apple", "cherry"]
    list.refresh()
    list.setBusy(false)
    assert.equal(marked(), "apple")
    assert.deepEqual(result(), ended)
  }
})

test("held before there are any rows, Enter takes the first one and a shortcut none", () => {
  for (const [key, row] of [["enter", { row: "apple" }], ["ctrl+d", {}]] as const) {
    let rows: string[] = []
    const { app, list, result } = open({ rows: () => rows })
    list.setBusy(true)
    app.press(key)
    rows = ["apple", "banana"]
    list.refresh()
    list.setBusy(false)
    assert.deepEqual(result(), { key, query: "", ...row })
  }
})

test("Escape doesn't wait, not even after a held Enter", () => {
  const { app, list, result } = open()
  list.setBusy(true)
  app.press("enter")
  app.press("escape")
  assert.equal(result()?.key, "escape")
})

test("after a refresh, the highlight stays on its row or goes to the first", () => {
  let rows = FRUIT
  const { app, list, marked } = open({ rows: () => rows })
  app.press("up")
  rows = ["zebra fruit", ...FRUIT]
  list.refresh()
  assert.equal(marked(), "citron")
  rows = FRUIT.slice(0, 2)
  list.refresh()
  assert.equal(marked(), "apple")
})

test("before its row goes, the highlight steps aside to the next one, or from the last to the one before", () => {
  let rows = ["apple", "banana", "cherry"]
  const { app, list, marked } = open({ rows: () => rows })
  const drop = () => {
    const { row } = list
    list.stepAside()
    rows = rows.filter((name) => name !== row)
    list.refresh()
    return marked()
  }
  app.press("down")
  assert.deepEqual([drop(), drop(), drop()], ["cherry", "apple", undefined])
  rows = ["fig"]
  list.refresh()
  assert.equal(marked(), "fig")
})

test("a new text highlights the row that the list says, and typing goes on from there", () => {
  const { app, marked } = open({ start: (rows) => Math.max(0, rows.indexOf("banana")) })
  assert.equal(marked(), "banana")
  app.type("a")
  assert.equal(marked(), "banana")
  app.type("p")
  assert.equal(marked(), "apple", "it isn't there any more")
})

test("setQuery replaces the text and highlights the row asked for", () => {
  const { app, list, marked } = open()
  app.type("xyz")
  list.setQuery("ap", "apricot")
  assert.equal(marked(), "apricot")
  app.type("r")
  assert.equal(list.query, "apr")
})

test("a click highlights a row and a double click picks it", () => {
  const { app, marked, result } = open()
  const at = app.find("banana")!
  app.click(at.x, at.y)
  assert.equal(marked(), "banana")
  assert.equal(result(), undefined)
  app.click(at.x, at.y)
  assert.equal(result()?.row, "banana")
})

test("the wheel moves the highlight without wrapping", () => {
  const { app, marked } = open()
  app.wheel(5, 8, "up")
  assert.equal(marked(), "apple")
  app.wheel(5, 8, "down")
  assert.equal(marked(), "apricot")
})

test("a long row is clipped with …, but its details wrap in full", () => {
  const path = "/a/rather/long/path/to/some/deeply/nested/directory/leaf"
  const { app } = open({ rows: () => [path], facts: (row) => [{ label: "Path", ink: [{ text: row! }] }] }, { columns: 76 })
  const lines = bodyOf(app)
  assert.match(lines[0]!.slice(0, 41).trimEnd(), /▎\/a\/rather.*…$/)
  const shown = lines.map((line) => line.slice(41)).join("").replace(/\s/g, "")
  assert.ok(shown.includes(path), "the whole path is in the details")
})

test("the highlighted row stays visible in a list longer than the screen", () => {
  const many = Array.from({ length: 60 }, (_, n) => `row ${n}`)
  const { app, marked } = open({ rows: () => many, gapBetween: () => false })
  for (let presses = 0; presses < 30; presses++) app.press("down")
  assert.equal(marked(), "row 30")
  app.press("pagedown")
  assert.ok(Number(marked()!.slice(4)) > 31)
  app.press("up")
  for (let presses = 0; presses < 100; presses++) app.press("pagedown")
  assert.equal(marked(), "row 59", "a page never wraps")
})

const PATH = "/srv/" + Array.from({ length: 40 }, (_, n) => `a-rather-long-directory-${n}`).join("/")
const longFacts: Facts = (name = "") => [
  { label: "About", ink: [{ text: name }] }, { label: "Path", ink: [{ text: `${PATH}/${name}` }] },
  { label: "ID", ink: [{ text: `id-of-${name}` }] },
]

test("Shift-Up and Shift-Down scroll long details to their end, and the highlight and the text stay", () => {
  const { app, list, marked } = open({ facts: longFacts }, { rows: 16 })
  app.type("a")
  app.press("down")
  const read = [...detailsOf(app).rows]
  const total = read.length + Number(/^↓ (\d+) more/.exec(detailsOf(app).more)![1])
  assert.ok(total > 2 * read.length, "this needs several pages")
  while (read.length < total) {
    app.input("\x1b[1;2B") // as terminals send it
    const { rows, more } = detailsOf(app)
    read.push(rows.at(-1)!)
    const above = read.length - rows.length
    assert.equal(more, `↑ ${above}${read.length < total ? ` ↓ ${total - read.length}` : ""} more   ⇧ ↑ ↓`)
  }
  const whole = read.map((row) => row.slice(10)).join("")
  assert.ok(whole.includes(`${PATH}/apricot`), whole)
  assert.equal(read.at(-1), "ID        id-of-apricot")
  assert.deepEqual([marked(), list.query, list.row], ["apricot", "a", "apricot"])

  for (let presses = 0; presses < 5; presses++) app.press("shift+down")
  assert.equal(detailsOf(app).rows.at(-1), "ID        id-of-apricot", "it stops at the end")
  app.input("\x1b[1;2A")
  assert.equal(detailsOf(app).rows.at(-1), read.at(-2), "one step back shows at once")
  for (let presses = 0; presses < total; presses++) app.press("shift+up")
  assert.equal(detailsOf(app).rows[0], "About     apricot")
  assert.equal(marked(), "apricot")
})

test("another row's details start at their top; a refresh keeps the place", () => {
  const { app, list } = open({ facts: longFacts }, { rows: 16 })
  app.press("shift+down")
  app.press("shift+down")
  const scrolled = detailsOf(app)
  assert.match(scrolled.more, /^↑ 2 /)
  list.refresh()
  assert.deepEqual(detailsOf(app), scrolled)
  app.press("down")
  assert.equal(detailsOf(app).rows[0], "About     apricot")
})

test("details that fit have nothing to scroll", () => {
  const { app, marked } = open()
  assert.equal(detailsOf(app).more, "")
  app.press("shift+down")
  assert.deepEqual([detailsOf(app).rows[0], detailsOf(app).more, marked()], ["About     apple", "", "apple"])
})

test("the wheel over the details scrolls them, and over the list moves the highlight", () => {
  const { app, marked } = open({ facts: longFacts }, { rows: 16 })
  const { x, y } = app.find("About ")!
  app.wheel(x, y, "down")
  assert.match(detailsOf(app).more, /^↑ 1 /)
  assert.equal(marked(), "apple")
  app.wheel(x, y, "up")
  assert.equal(detailsOf(app).rows[0], "About     apple")
  app.wheel(5, app.find("apricot")!.y, "down")
  assert.equal(marked(), "apricot")
})

test("a small pane keeps the field, the highlighted row, what Enter does, and details that can be read to their end", () => {
  const { app, marked } = open({ facts: longFacts }, { columns: 36, rows: 24 })
  for (const rows of [14, 12, 11, 10]) {
    app.resize(36, rows)
    const screen = () => app.screen().join("\n")
    for (let presses = 0; presses < 100; presses++) app.press("shift+up")
    assert.equal(marked(), "apple", screen())
    assert.match(screen(), /⚡ Type a fruit\n ─+\n[^]*\n ↵ {2}Pick apple/)
    assert.match(screen(), /About +apple[^]*↓/, `${rows} rows`)
    for (let presses = 0; presses < 100; presses++) app.press("shift+down")
    assert.match(screen(), /id-of-apple[^]*↑/, `${rows} rows`)
  }
})

test("a match keeps its line's text and other styles, and an accent stays with its letter", () => {
  const dim = { dim: true }
  assert.deepEqual(markMatches([{ text: "a cafe\u0301", style: dim }, { text: "s b" }], new Set([5, 7, 9])), [
    { text: "a caf", style: dim }, { text: "e\u0301", style: dim, matched: true },
    { text: "s", matched: true }, { text: " " }, { text: "b", matched: true },
  ])
})

test("the end of a long text stays in view while typing", () => {
  const { app, list } = open({}, { columns: 20 })
  const bar = () => app.screen().find((line) => line.includes("⚡"))!
  app.type("0123456789".repeat(3) + "end")
  assert.match(bar(), /end$/)
  assert.equal(list.query.length, 33)
  app.press("home")
  assert.match(bar(), /⚡ 0123/)
  assert.equal(app.frame.cursor?.x, 4)
})

test("wrapping keeps each part's style", () => {
  const rows = wrapLine([{ text: "Path ", style: { dim: true } }, { text: "one two\tthree" }], 9)
  assert.deepEqual(rows, [
    [{ text: "Path ", style: { dim: true } }, { text: "one" }], [{ text: "two three" }],
  ])
})

test("a confirmation picks its first choice or the one that was moved to, and Esc picks none", () => {
  const answer = (...presses: string[]) => {
    let value: string | undefined = "no answer"
    const confirm = createConfirm("Sure?", [{ value: "keep", label: "Keep" }, { value: "clear", label: "Clear" }])
    confirm.open((chosen) => (value = chosen))
    const app = createTestApp({ view: confirm.view, keys: confirm.keys })
    assert.ok(app.screen().some((line) => line.includes("Sure?")))
    for (const press of presses) app.press(press)
    return value
  }
  assert.equal(answer("enter"), "keep")
  assert.equal(answer("down", "enter"), "clear")
  assert.equal(answer("down", "escape"), undefined)
})

