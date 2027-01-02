// The branch list in the launcher: filtering, the rows, the row for a new branch, where the highlight starts, the way back,
// panes of any size. What Enter does on a branch is in branches-ui-checkout.test.ts, a new name in branches-ui-new.test.ts, a
// clone's list in branches-ui-clone.test.ts. Git's side is tested in worktree-create.test.ts and git-origin.test.ts.
import assert from "node:assert/strict"
import { existsSync, mkdirSync, renameSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { createTestApp } from "tui"
import type { AppApi } from "../../src/app/api.ts"
import type { BranchRow } from "../../src/git/branches.ts"
import { createBranchList } from "../../src/ui/branches.ts"
import type { Step } from "../../src/ui/draft.ts"
import { clickRail, highlightedIn, matchesIn, noteOf, railOf, readDetails, rowsOf } from "../support/screen.ts"
import { directory, LAYOUT, fixture } from "../support/branch-screens.ts"

/** The branch list of a repository with these branches, which takes new names, and what it shows once something's typed. */
function listOf(names: string[]) {
  const rows = names.map((name): BranchRow => ({
    name, kind: "local", path: `/w/${name}`, target: `/w/${name}`, tip: "", date: 0, subject: "", detail: "Local branch", trackingNote: "",
    sessionName: name, choice: { action: "create", label: "Create worktree…" },
  }))
  const api = {
    context: { home: "/home", env: {}, definitions: { version: 1, presets: {}, projects: {} } },
    snapshot: { running: [], associations: {}, labels: [] }, redraw() {},
  } as unknown as AppApi
  const listing = { container: "/w", relative: ".", identity: "", notice: "", rows }
  const list = createBranchList(api, { scope: "local", listing, source: "/w", baseName: "Desk", presetId: "dev" }, { names: true })
  list.open(() => {})
  const app = createTestApp({ view: list.view, keys: list.keys, columns: 130, rows: 30 })
  const type = (query: string) => {
    app.press("ctrl+u")
    app.type(query)
  }
  return {
    app,
    /** The name in the row where the highlight starts. */
    startsOn(query: string): string {
      type(query)
      return highlightedIn(app)!.split(" | ")[0]!
    },
    /** The names in all rows, with what's marked in brackets. */
    marked(query: string): string[] {
      type(query)
      const rows = rowsOf(app)
      while (highlightedIn(app) !== rows[0]) app.press("up")
      return rows.map(() => {
        const { name } = matchesIn(app)
        app.press("down")
        return name
      })
    },
  }
}

// ---- The branch list ------------------------------------------------------------

test("a filter finds what's typed, in order and with / and . as on home; the branches keep their order, and it's marked", () => {
  const { marked } = listOf(["fix/picker", "v1.2-fix", "chore/x/pin", "Fix-menu"])
  // The first row is for a new branch of that name, unless there's a space in it.
  const cases: [query: string, ...expected: string[]][] = [
    ["fix", "fix", "[fix]/picker", "v1.2-[fix]", "[Fix]-menu"],
    ["Fix", "Fix", "[fix]/picker", "v1.2-[fix]", "[Fix]-menu"],
    ["pick", "pick", "fix/[pick]er"],
    ["fxpk", "fxpk"],
    ["/pi", "/pi", "fix[/pi]cker", "chore/x[/pi]n"],
    ["/ick", "/ick"],
    ["ch/p", "ch/p", "[ch]ore/x[/p]in"],
    ["v.2", "v.2", "[v]1[.2]-fix"],
    ["v.fix", "v.fix"],
    ["f pi", "[f]ix/[pi]cker"],
    ["pi f", "pi f"],
  ]
  for (const [query, ...expected] of cases) assert.deepEqual(marked(query), expected, query)
})

test("typing keeps the branches whose name matches in the listed order", async (t) => {
  const { scratch, git, main, open } = fixture(t)
  for (const name of ["topic", "zz-main", "chore/x"]) git("branch", name, main)
  git("worktree", "add", "-q", scratch.path("elsewhere"), "topic")
  const { app, list, rows, highlighted, cancelled } = await open()
  await list()
  const names = (query: string) => {
    app.press("ctrl+u")
    app.type(query)
    return rows().map((row) => row.split(" | ")[0])
  }
  assert.deepEqual(names(""), ["main", "fix/picker", "chore/x", "topic", "zz-main", "Enter branch name…"])
  assert.deepEqual(names("pic"), ["pic", "fix/picker", "topic"], "in the order listed")
  assert.equal(highlighted(), "fix/picker | AGE")
  assert.deepEqual(names(" f pick "), ["fix/picker"], "text with a space is only a filter, if it finds something")
  assert.deepEqual(names("existing"), ["existing"], "what a branch would do isn't searched")
  await cancelled()
})

test("a text that's no branch's name is a new one's, in the first row; the highlight starts there only if no branch has the text", async (t) => {
  const { source, git, main, open } = fixture(t)
  for (const name of ["chore/x", "Release"]) git("branch", name, main)
  const { app, list, rows, highlighted, details, doesOnEnter, cancelled } = await open()
  await list()
  const type = (query: string) => {
    app.press("ctrl+u")
    app.type(query)
    return highlighted()
  }
  assert.equal(type("c/x"), "c/x | new branch", "chore/x is found, but doesn't have all of it in one piece")
  assert.deepEqual(rows(), ["c/x | new branch", "chore/x | AGE"])
  assert.equal(noteOf(app), "1 item")
  assert.equal(type("PICK"), "fix/picker | AGE")
  assert.equal(rows()[0], "PICK | new branch")
  assert.equal(type("release"), "Release | AGE", "a name in other letters is another one, but this is likelier meant")
  assert.equal(rows()[0], "release | new branch")
  assert.equal(type("main"), "main | AGE")
  assert.equal(rows().length, 1, "it's there already")

  type("feat/New-one")
  assert.deepEqual(details(), { Session: "Desk · feat-New-one", Folder: join(source, "feat-New-one"), Layout: LAYOUT,
    Branch: "feat/New-one  new branch", Commit: "looked up next" })
  assert.equal(doesOnEnter(), "Review the new branch feat/New-one")
  assert.deepEqual(railOf(app).slice(-2), ["● Worktree", "feat/New-one"])
  await cancelled()
})

test("of the branches that have the text, the highlight prefers its exact name, then that in other letters, then the first", () => {
  const { app, startsOn } = listOf(["topic-2", "Topic", "topic", "TOPIC", "fix🍎z"]) // no order that Git lists them in
  assert.deepEqual(["topic", "TOPIC", "tOPIC", "opic", "TOPIC-"].map(startsOn), ["topic", "TOPIC", "Topic", "topic-2", "topic-2"])
  assert.equal(rowsOf(app)[0], "TOPIC- | new branch")
  assert.equal(startsOn("X🍎Z"), "fix🍎z")
  const greek = listOf(["άτλας-2", "άτλας"])
  assert.equal(greek.startsOn("ΆΤΛΑΣ"), "άτλας")
  assert.equal(greek.startsOn("ΤΛΑΣ"), "άτλας-2")
})

test("only the space divides a filter: another one can be in a branch's name", () => {
  const { app, startsOn } = listOf(["api", "api2", "api\u00a0x"])
  assert.equal(startsOn("api\u00a0x"), "api\u00a0x")
  assert.equal(rowsOf(app).length, 1, "it's there already")
  startsOn("i\u00a0")
  assert.equal(rowsOf(app).length, 2, "the branch, and the row for a new one")
})

test("an emoji at the start of a branch's name isn't an icon, but part of the name", () => {
  const { marked, startsOn } = listOf(["topic", "🚀launch"])
  assert.deepEqual(marked("🚀launch"), ["[🚀launch]"], "it's there already")
  assert.deepEqual(marked("🚀l"), ["🚀l", "[🚀l]aunch"])
  assert.equal(startsOn("🚀l"), "🚀launch")
  assert.deepEqual(marked("laun"), ["laun", "🚀[laun]ch"])
})

test("text with a space that finds nothing is explained like any other name Git refuses, without asking origin, and stays", async (t) => {
  const { origin, connect, open } = fixture(t)
  connect()
  const { app, waitFor, list, highlighted, enter, cancelled } = await open()
  await list()
  await enter("my new one", "'my new one' is not a valid branch name")
  app.press("escape")
  await waitFor("⚡ my new one")
  assert.equal(highlighted(), "my new one | new branch")
  assert.deepEqual(origin.contacts(), [])
  await cancelled()
})

test("what Git says of a branch stays readable when something else is in the way", async (t) => {
  const { scratch, git, open } = fixture(t)
  const shared = scratch.path("shared")
  git("worktree", "add", "-q", "--lock", "--reason", "paused", shared, "fix/picker")
  const { app, list, details, cancelled } = await open({ running: { "session:1": shared, "session:2": shared } })
  await list()
  app.type("fix/picker")
  assert.equal(details().Branch, "fix/picker  Local branch · has a worktree, locked: paused")
  assert.match(details().why!, /^Unavailable: Multiple running sessions match this worktree\./)
  await cancelled()
})

test("a new branch starts in the source's subdirectory, like the listed ones; a listed name in the field is what it is", async (t) => {
  const { scratch, source, git, working, tip, open } = fixture(t)
  const outside = scratch.path("far away")
  git("worktree", "add", "-q", "-b", "elsewhere", outside, tip)
  const { app, waitFor, list, details, enter, nameField, cancelled } = await open({ from: join(working(), "apps/cli") })
  await list()
  app.type("topic")
  assert.equal(details().Folder, join(source, "topic/apps/cli"))
  await enter("topic", "New branch topic")
  assert.equal(details().Folder, join(source, "topic/apps/cli"))
  app.press("escape")
  await waitFor("⚡ topic")
  app.press("ctrl+u")
  await nameField()
  app.type("elsewhere")
  const { Session, Folder, Branch } = details()
  assert.deepEqual([Session, Folder, Branch], ["Desk · far away", join(outside, "apps/cli"), "elsewhere  Local branch · has a worktree"])
  app.type("s")
  assert.equal(details().Branch, "elsewheres  new branch")
  await cancelled()
})

test("a repository without branches still takes a name; Esc leaves each screen, then the feature", async (t) => {
  const { scratch, open } = fixture(t)
  const empty = scratch.path("empty")
  scratch.bareContainer("empty")
  const { app, screen, waitFor, list, rows, details, doesOnEnter, nameField, enter, answers, exit } = await open({ from: empty })
  await list()
  assert.match(screen(), / No existing local branches\.$/m)
  assert.deepEqual(rows(), ["Enter branch name…"])
  assert.equal(details().Branch, "Choose a branch by exact name")
  assert.equal(doesOnEnter(), "Enter a branch's exact name")
  await nameField()
  await enter("topic", "↵ esc b back") // nothing to start from
  assert.match(screen(), /^! {2}fatal: /m)
  app.press("escape")
  await waitFor("⚡ topic")
  app.press("escape")
  await list()
  app.press("escape")
  await waitFor("Desk  atlas")
  assert.deepEqual(answers, ["back"])
  app.press("escape")
  assert.equal(await exit, 0)
})

test("a repository that takes the listed one's place is refused, and ends the launcher", async (t) => {
  const { scratch, source, open } = fixture(t)
  for (const [key, original] of [["escape", "first"], ["enter", "second"]] as const) { // to the list, or on with a name
    const { app, waitFor, nameField, exit, answers } = await open()
    await nameField()
    app.type("topic")
    renameSync(source, scratch.path(original))
    scratch.bareContainer("atlas")
    app.press(key)
    await waitFor(`Couldn't list branches of ${source}. Repository changed since branch selection: ${source}`)
    app.press("escape")
    assert.equal(await exit, 1)
    assert.deepEqual(answers, [])
  }
})

test("a click on a step of the draft goes back to it, from the list and from every screen after it", async (t) => {
  const { source, children, open } = fixture(t)
  mkdirSync(join(source, "fix-picker"))
  const asked: Step[] = ["folder", "layout", "name"]
  type Ui = Awaited<ReturnType<typeof open>>
  const screens: ((ui: Ui) => Promise<void>)[] = [
    (ui) => ui.list(),
    (ui) => ui.nameField(),
    async (ui) => (await ui.list(), await ui.enter("topic", "New branch topic")),
    async (ui) => (await ui.list(), await ui.enter("fix/picker", directory("fix-picker"))),
  ]
  for (const reach of screens) {
    const ui = await open({ asked })
    await reach(ui)
    clickRail(ui.app, "Layout")
    await ui.waitFor("next group")
    assert.deepEqual(ui.answers, ["layout"])
  }
  assert.deepEqual(children(), ["fix-picker"])
})

test("the list and what follows it can be used and read in panes of any size", async (t) => {
  const { source, open } = fixture(t)
  for (const [columns, rows] of [[120, 40], [80, 24], [40, 20], [20, 10]] as const) {
    const { app, screen, waitFor, list, cancelled } = await open()
    await list()
    app.resize(columns, rows)
    assert.match(screen(), /▌.* main/u)
    const listed = readDetails(app)
    for (const text of ["Desk·main", join(source, "main"), "Defaultbranch·Localbranch", "yearsago·fixture"]) {
      assert.ok(listed.includes(text), `${columns}×${rows}: no ${text} in ${listed}\n${screen()}`)
    }
    app.type("topic")
    app.press("enter")
    await waitFor(/⚡ +New/)
    const reviewed = readDetails(app)
    for (const text of ["Desk·topic", join(source, "topic"), "Noorigin", "Start", "mainat"]) {
      assert.ok(reviewed.includes(text), `${columns}×${rows}: no ${text} in ${reviewed}\n${screen()}`)
    }
    await cancelled()
  }
})

// ---- Literal text -------------------------------------------------------------------

test("names and paths with controls are drawn as text, and used exactly", async (t) => {
  const { scratch, main, seed, open, assertCheckout } = fixture(t)
  const odd = scratch.path("a\tb\x1b[31m $(touch pwned)")
  const bare = scratch.bareContainer(odd)
  const branch = "fix/café\x9b'$HOME"
  scratch.git("-C", seed, "push", "-q", bare, `${main}:refs/heads/main`, `${main}:refs/heads/${branch}`)
  mkdirSync(join(odd, "fix-café\x9b'$HOME"))
  const { app, screen, waitFor, list, nameField, rows, details, enter, launched } = await open({ from: odd })
  const clean = () => assert.doesNotMatch(screen(), /[\x00-\x09\x0b-\x1f\x7f-\x9f]/)
  await nameField()
  await enter("new", "New branch new")
  assert.match(details().Folder!, /a\ufffdb\ufffd\[31m \$\(touch pwned\)\/new$/)
  clean()
  app.press("escape")
  await waitFor("⚡ new")
  app.press("escape")
  await list()
  assert.ok(rows().includes(`fix/café '$HOME | AGE`), rows().join("\n"))
  clean()
  await enter("fix/", /⚡ \S.*\/fix-café.'\$HOME$/m)
  assert.equal(details().Branch, "fix/café '$HOME")
  clean()
  app.press("ctrl+u")
  app.type("$(touch pwned)")
  app.press("enter")
  await launched(join(odd, "$(touch pwned)"))
  assertCheckout(join(odd, "$(touch pwned)"), branch, main)
  assert.equal(existsSync(scratch.path("pwned")), false)
})
