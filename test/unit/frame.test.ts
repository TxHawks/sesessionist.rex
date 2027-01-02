// The launcher's frame (src/ui/frame.ts) with the parts that home doesn't use: steps, a lead before the field, a body of its
// own, a problem as the note. A made-up draft stands in for the screens that will. What home shows is in home-ui.test.ts.
// Also the mouse, what gives way where there's little room, and the version that's tried out, for all that's drawn in it.
// Which version that is: version.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"
import { createTestApp } from "tui"
import { createFrame, showCue } from "../../src/ui/frame.ts"
import type { FrameContent } from "../../src/ui/frame.ts"
import { createList } from "../../src/ui/list.ts"
import type { LayoutNode } from "../../src/types.ts"

type Size = { columns: number; rows: number }
type Change = (content: FrameContent) => FrameContent

/** A name asked for a folder and a layout that were chosen before. The body is a box of dots. */
function open(size: Size, change: Change = (content) => content) {
  const pressed: string[] = []
  const press = (what: string) => () => void pressed.push(what)
  const pane = createFrame()
  const content: FrameContent = {
    rail: [
      { heading: "New session", steps: [
        { name: "Folder", value: [{ text: "~/code/acme/website", path: true }], state: "done", press: press("folder") },
        { name: "Layout", value: [{ text: "Coding" }], state: "done", press: press("layout") },
        { name: "Name", state: "now" }, { name: "Worktree", state: "next" },
      ] },
      { heading: "Places", entries: [{ icon: { text: "h" }, name: "Home", press: press("home") }] },
    ],
    bar: { field: { text: "web", cursor: 3 }, note: [{ text: "✓ free", tone: "soft" }] },
    body(pen, area) {
      for (let y = area.y; y < area.y + area.rows; y++) pen.put(area.x, y, [{ text: "·".repeat(area.columns) }])
      pen.hit(area, press("body"), { of: "it", press: press("body twice") })
    },
    details: { facts: [{ label: "Session", ink: [{ text: "web" }] }, { label: "Folder" }] },
    enter: [{ text: "Start " }, { text: "web", bold: true }],
    hints: [
      { keys: "alt+p", does: "places", keep: 1 }, { keys: "← →", does: "choose", keep: 2 }, { keys: "escape", does: "back", keep: 3 },
    ],
  }
  const app = createTestApp({ view: (frame) => pane.draw(frame, change(content)), keys: pane.keys, mouse: true, ...size })
  const click = (text: string) => {
    const at = app.find(text)!
    app.click(at.x, at.y)
  }
  /** Where the body's dots are. */
  const area = () => {
    const rows = app.screen().flatMap((line, y) => /·{2,}/.test(line) ? [y] : [])
    const [dots] = /·{2,}/.exec(app.screen()[rows[0]!]!)!
    return { x: app.screen()[rows[0]!]!.indexOf(dots), y: rows[0]!, columns: dots.length, rows: rows.length }
  }
  const lines = () => app.screen().map((line) => line.trim()).filter(Boolean)
  return { app, screen: () => app.screen().join("\n"), click, pressed, area, lines }
}

test("steps are in the rail with their values, and a click on a done one goes back to it", () => {
  const { app, click, pressed } = open({ columns: 120, rows: 30 })
  const rail = app.screen().map((line) => line.slice(0, 28).trim().replace(/ +/g, " ")).filter(Boolean)
  assert.deepEqual(rail, [
    "SE/SESSION/IST", "New session", "✓ Folder", "~/code/acme/website", "✓ Layout", "Coding", "● Name", "○ Worktree",
    "Places", "h Home",
  ])
  for (const text of ["Folder", "Coding", "Name", "Home"]) click(text)
  assert.deepEqual(pressed, ["folder", "layout", "home"])
})

test("without a rail, the steps so far are on the top line, as much of them as fits, and can be clicked", () => {
  const { app, click, pressed } = open({ columns: 80, rows: 24 })
  const top = (columns: number) => {
    app.resize(columns, 24)
    return app.screen()[1]!.trim().replace(/ {3,}/, " | ")
  }
  assert.equal(top(80), "SE/SESSION/IST | ~/code/acme/website › Coding › Name")
  click("~/code")
  click("Coding")
  assert.deepEqual(pressed, ["folder", "layout"])
  assert.equal(top(44), "~/code/acme/website › Coding › Name")
  assert.equal(top(30), "website › Coding › Name")
  assert.equal(top(20), "Coding › Name")
})

test("the version that's tried out is beside the launcher's name, or under it in the rail, and takes no line", (t) => {
  const sizes = [{ columns: 120, rows: 30 }, { columns: 120, rows: 9 }, { columns: 100, rows: 24 }, { columns: 90, rows: 9 }]
  const screens = () => sizes.map((size) => open(size).app.screen())
  const before = screens()
  const cue = "filter-frecency 7cad863"
  showCue({ branch: "filter-frecency", commit: "7cad863" })
  t.after(() => showCue(undefined))
  screens().forEach((screen, at) => {
    assert.ok(screen.some((line) => line.includes(cue)), screen.join("\n"))
    const without = screen.map((line) => line.replace(cue, " ".repeat(cue.length)).trimEnd())
    assert.deepEqual(without, before[at]!.map((line) => line.trimEnd()), "all else is where it was")
  })
  const [railed] = screens()
  const name = railed!.findIndex((line) => line.includes("SE/SESSION/IST"))
  assert.equal(railed![name + 1]!.slice(0, 28).trim(), cue)
})

test("in a narrow pane, the version's branch is cut before its commit, and goes before the launcher's name or a step does", (t) => {
  showCue({ branch: "filter-frecency", commit: "7cad863" })
  t.after(() => showCue(undefined))
  const { app } = open({ columns: 120, rows: 24 })
  const top = (columns: number) => {
    app.resize(columns, 24)
    return app.screen()[1]!.trim().replace(/ {2,}/g, " | ")
  }
  const steps = "~/code/acme/website › Coding › Name"
  assert.equal(top(90), `SE/SESSION/IST | filter-frecency 7cad863 | ${steps}`)
  assert.equal(top(78), `SE/SESSION/IST | filter-fre… 7cad863 | ${steps}`)
  assert.equal(top(70), `SE/SESSION/IST | ${steps}`)

  showCue({ branch: "a-branch-whose-name-has-no-room-in-the-rail", commit: "7cad863" })
  app.resize(120, 24)
  assert.match(app.screen()[2]!, /^ {2}a-branch-whose-… 7cad863 {2}/)
})

test("a problem that has no room beside the text is under it, and the text scrolls with its cursor", () => {
  const problem = "A running session has this name"
  const text = "a-name-that-goes-on-and-on-to-its-end"
  const bar = { field: { text, cursor: text.length }, note: [{ text: problem, tone: "wrong" as const }] }
  const { app, lines } = open({ columns: 100, rows: 24 }, (content) => ({ ...content, bar }))
  assert.match(app.screen()[3]!, new RegExp(`⚡ ${text} +${problem}$`))
  app.resize(36, 24)
  const at = lines().findIndex((line) => line.startsWith("⚡"))
  assert.match(lines()[at]!, /⚡ [\w-]+-to-its-end$/)
  assert.match(lines()[at + 1]!, new RegExp(`^─+${problem}$`))
  assert.equal(app.frame.cursor!.x, 34)
})

test("a lead comes before the field, which keeps some room, or stands instead of one", () => {
  const path = "~/code/a-folder/with/quite/a-few-parents"
  const lead = (columns: number, field = true) => {
    const lead = [{ text: path, path: true as const }, { text: "/" }]
    const { app } = open({ columns, rows: 24 }, ({ bar, ...content }) => ({ ...content, bar: { ...(field && bar), lead } }))
    return app.screen()[3]!.trim()
  }
  assert.match(lead(100), new RegExp(`^⚡ ${path}/web +✓ free$`))
  assert.match(lead(50), /^⚡ …\/[\w/-]*a-few-parents\/web +✓ free$/)
  assert.equal(lead(100, false), `⚡ ${path}/`)
})

test("the body shares its room with the details, and either has all of it without the other", () => {
  const both = open({ columns: 120, rows: 40 })
  const [body, detailsX] = [both.area(), both.app.find("Session ")!.x]
  assert.ok(body.x + body.columns <= detailsX, both.screen())

  const alone = open({ columns: 120, rows: 40 }, ({ details: _, ...content }) => content).area()
  assert.deepEqual([alone.x, alone.y, alone.rows], [body.x, body.y, body.rows])
  assert.ok(alone.x + alone.columns > detailsX, "the body has the details' room, too")

  const picture = { tabs: [{ layout: {} }], prompt: [{ text: "~/code" }] }
  const { app, screen } = open({ columns: 120, rows: 40 }, ({ body: _, details, ...content }) => ({ ...content, details: { ...details!, picture } }))
  assert.ok(app.find("Session ")!.x < body.x + body.columns, screen())
  const edge = app.screen().find((line) => line.includes("▀"))!
  assert.ok(edge.indexOf("▀") < body.x + body.columns && edge.length > detailsX, "the picture has the body's room, too")
})

test("a second click soon after the first one is a double click, wherever the thing is by then", () => {
  let lower = 0
  const { app, pressed } = open({ columns: 120, rows: 30 }, (content) => ({ ...content, body(pen, area) {
    for (const [row, of] of ["one", "two", "three"].entries()) {
      const rect = { ...area, y: area.y + row + lower, rows: 1 }
      pen.put(rect.x, rect.y, [{ text: of }])
      pen.hit(rect, () => {
        pressed.push(of)
        lower = 1
      }, { of, press: () => void pressed.push(`${of} twice`) })
    }
  } }))
  const { y } = app.find("two")!
  app.click(32, y)
  app.click(32, y) // another thing is there now
  assert.deepEqual(pressed.splice(0), ["two", "one"])
  app.click(32, y)
  app.click(32, y)
  assert.deepEqual(pressed, ["one twice", "one"])
})

test("the footer drops its least important hints first, and the last one for the sentence", () => {
  const { app, lines } = open({ columns: 80, rows: 24 })
  const footer = (columns: number) => {
    app.resize(columns, 24)
    return lines().at(-1)!.replace(/ {4,}/g, " | ").replace(/ +/g, " ")
  }
  assert.equal(footer(80), "↵ Start web | ⌥ P places | ← → choose | esc back")
  assert.equal(footer(46), "↵ Start web | ← → choose | esc back")
  assert.equal(footer(34), "↵ Start web | esc back")
  assert.equal(footer(20), "↵ Start web")
})

test("a low pane keeps the rail's entries longest: the blank lines go first, then the headings", () => {
  const { app } = open({ columns: 120, rows: 30 })
  const rail = (rows: number) => {
    app.resize(120, rows)
    return app.screen().map((line) => line.slice(0, 28).trim().replace(/ +/g, " ")).slice(1)
  }
  const entries = ["✓ Folder", "~/code/acme/website", "✓ Layout", "Coding", "● Name", "○ Worktree"]
  assert.deepEqual(rail(12).filter(Boolean), ["New session", ...entries, "Places", "h Home"])
  assert.deepEqual(rail(10).filter(Boolean), [...entries, "h Home"])
})

test("a notice that has no room can be read below the body, even on a screen without details", () => {
  const notice = Array.from({ length: 30 }, (_, n) => `word${n}`).join(" ")
  const { app, screen, area } = open({ columns: 24, rows: 12 }, ({ details: _, ...content }) => ({ ...content, notices: [[{ text: notice }]] }))
  assert.match(screen(), /word0 word1 word2[^]*…/)
  assert.ok(area().rows >= 3)
  const seen = [screen()]
  for (let presses = 0; presses < 20; presses++) {
    app.press("shift+down")
    seen.push(screen())
  }
  assert.ok(seen.join("\n").includes("word29"), screen())
})

test("a picture of more panes than there's room for stays in its place", () => {
  let layout: LayoutNode = {}
  for (let panes = 0; panes < 30; panes++) layout = { split: "rows", first: {}, second: layout }
  const picture = { tabs: [{ layout }, { label: "other", layout }], prompt: [{ text: "~/code" }] }
  const { app, screen } = open({ columns: 100, rows: 40 }, (content) => ({ ...content, details: { facts: [{ label: "Layout" }], picture } }))
  const rowsWith = (what: RegExp) => app.screen().flatMap((line, y) => what.test(line.slice(42)) ? [y] : [])
  const drawn = rowsWith(/[█▀]/)
  assert.ok(drawn.length > 10 && rowsWith(/❯/).length > 2, screen())
  assert.ok(rowsWith(/❯/).every((y) => y > drawn[0]! && y < drawn.at(-1)!), screen())
})

test("a list in the frame can be a field with details and no rows, or something to read with no field", () => {
  const results: unknown[] = []
  const show = (list: ReturnType<typeof createList<string>>) => {
    list.open((result) => results.push(result))
    return createTestApp({ view: list.view, keys: list.keys, columns: 90, rows: 24 })
  }
  const around = ({ query }: { query: string }) => ({
    rail: [], details: { facts: [{ label: "Session", ink: [{ text: query }] }] }, hints: [], lead: [{ text: "Review › " }],
  })
  const name = show(createList<string>({ query: "web", enterWithoutRow: true, frame: { around } }))
  name.type("site")
  assert.match(name.screen()[3]!, /⚡ Review › website$/)
  assert.match(name.screen()[6]!, /^ {3}Session {3}website$/)
  name.press("enter")

  const review = show(createList<string>({ enterWithoutRow: true, frame: { field: false, around } }))
  review.type("x")
  assert.match(review.screen()[3]!, /⚡ Review ›$/)
  assert.equal(review.frame.cursor, null)
  review.press("enter")
  assert.deepEqual(results, [{ key: "enter", query: "website" }, { key: "enter", query: "" }])
})
