// The worktree chooser in the launcher: the real controller, home and Git on scratch repositories, with a stand-in
// rex that only lists sessions. The launch, switch and creation features are replaced: "launch" discovers the
// project's checkouts and calls the chooser, as the real one does, and records its answer.
// What happens after the choice (creation, history, a vanished session) belongs to the launch and switch tests.
import assert from "node:assert/strict"
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { createTestApp } from "tui"
import type { AppApi } from "../../src/app/api.ts"
import { createController } from "../../src/app/controller.ts"
import type { CreateWorktreeRequest } from "../../src/app/hooks/branches.ts"
import type { Hooks } from "../../src/app/hooks/index.ts"
import type { SwitchRequest } from "../../src/app/hooks/switch.ts"
import type { WorktreeChoice } from "../../src/app/hooks/worktree.ts"
import { verifySelectedCheckout } from "../../src/git/worktree-create.ts"
import type { Association } from "../../src/types.ts"
import type { Back, Step } from "../../src/ui/draft.ts"
import { createWorktreeChooser } from "../../src/ui/worktree.ts"
import type { ChooserRow } from "../../src/worktrees/choices.ts"
import { discover, revalidateEmptySource } from "../../src/worktrees/discover.ts"
import { ScratchGit } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"
import { frontOf } from "../support/sheet.ts"
import { clickRail, detailsOf, enterOf, highlightedIn, markedFact, markedRow, railOf, readDetails, rowsOf } from "../support/screen.ts"

const HOST = "session:host"
const never = () => new Promise<never>(() => {})

/** A container named atlas, and the launcher over it. */
function fixture(t: Cleanup) {
  // Typing also searches the paths. Neither the system's temp directory nor random letters may match what a test types.
  const root = `/tmp/sst-git-${process.pid}-${process.hrtime.bigint()}`
  mkdirSync(root, { mode: 0o700 })
  const git = new ScratchGit(root)
  t.after(() => rmSync(git.root, { recursive: true, force: true, maxRetries: 5 }))
  git.install(t)
  const bare = git.bareContainer("atlas")
  const container = git.path("atlas")

  interface Options {
    /** The project's root. Default: the container. */
    source?: string
    name?: string
    /** Running sessions with a recorded root, by ID. */
    running?: Record<string, string>
    /** Recorded roots of sessions that aren't running. */
    ended?: Record<string, string>
    /** What "Create worktree…" answers, one call after the other. */
    created?: (WorktreeChoice | Back)[]
    /** The steps of the draft that the launch comes from. */
    asked?: Step[]
    /** Called between discovery and the chooser. */
    beforeChooser?: () => void
  }

  /** Open the launcher, and press Enter on the project. */
  async function open(options: Options = {}) {
    const { source = container, name = "Atlas", running = {}, ended = {}, created = [] } = options
    const sessions = [HOST, "session:unknown", ...Object.keys(running).filter((id) => id !== HOST)]
    writeFileSync(git.path("list.json"), JSON.stringify({
      // Labels never identify a checkout's session.
      sessions: sessions.map((session_id) => ({ session_id, label: `${name} · review` })),
    }))
    writeFileSync(git.path("calls"), "")
    git.command("rex", `shift 5\necho "$*" >>"$TMPDIR/calls"\ncat "$TMPDIR/list.json"\n`)
    const associations = Object.fromEntries(Object.entries({ ...running, ...ended }).map(([id, root]): [string, Association] =>
      [id, { root, preset_id: "dev", origin: { kind: "project", project_id: "other" } }]))
    const state = JSON.stringify({ version: 1, entries: [], sessions: associations })
    writeFileSync(git.path("mru.json"), state)

    const choices: (WorktreeChoice | Back)[] = []
    const switches: SwitchRequest[] = []
    const creations: CreateWorktreeRequest[] = []
    const hooks: Partial<Hooks> = {
      async launch(app: AppApi) {
        const destinations = await discover(source)
        assert.ok(destinations, `${source} has no checkouts to choose from`)
        options.beforeChooser?.()
        const choice = await app.hooks.chooseWorktree(app, { source, baseName: name, presetId: "dev", destinations, asked: options.asked })
        choices.push(choice)
        return typeof choice === "string" ? choice : app.exit()
      },
      switchToRunning(_app, request) {
        switches.push(request)
        return never()
      },
      async createWorktree(_app, request) {
        creations.push(request)
        return created.shift() ?? never()
      },
    }
    const controller = createController({
      env: process.env, home: git.home, rex: { server: "unix:///x", client: "client:1", bin: join(git.bin, "rex") },
      definitions: {
        version: 1, presets: { dev: { tabs: [{ layout: {} }] } }, projects: { atlas: { preset: "dev", name, root: source } },
      },
      state: { path: git.path("mru.json") }, jobs: { dir: git.path("jobs"), argv0: [] },
      hostSession: HOST,
    }, { hooks })
    const exit = controller.run()
    const app = createTestApp({ view: controller.view, keys: controller.keys, mouse: true, columns: 230, rows: 40 })
    const screen = () => frontOf(app).join("\n")
    const until = async (check: () => boolean, what: string | RegExp) => {
      const deadline = Date.now() + 20_000 // a hang detector
      while (!check()) {
        if (Date.now() > deadline) throw new Error(`never: ${what}\n${screen()}`)
        await sleep(5)
      }
    }
    const waitFor = (what: string | RegExp) =>
      until(() => typeof what === "string" ? screen().includes(what) : what.test(screen()), what)
    const chooser = () => until(() => /⚡ Which worktree\?/.test(screen()), "the chooser")
    await waitFor("atlas")
    for (const _ of sessions.slice(1)) app.press("down") // past the running sessions
    await waitFor(/↵ +(Start|Choose a worktree of) /)
    app.press("enter")
    return {
      app, screen, until, waitFor, chooser, exit, choices, switches, creations,
      details: () => detailsOf(app),
      rows: () => rowsOf(app),
      highlighted: () => highlightedIn(app),
      enter: () => enterOf(app),
      rail: () => railOf(app),
      /** Nothing was asked of Rex but the opening list, and no history was written. */
      assertNothingDone() {
        assert.deepEqual(readFileSync(git.path("calls"), "utf8"), "api call session.list\n")
        assert.equal(readFileSync(git.path("mru.json"), "utf8"), state)
      },
    }
  }
  return { git, bare, container, open }
}

/** The only answer, which must be a choice of that kind. */
function chosen<K extends WorktreeChoice["kind"]>(choices: readonly (WorktreeChoice | Back)[], kind: K) {
  assert.equal(choices.length, 1)
  const choice = choices[0]!
  assert.ok(typeof choice !== "string" && choice.kind === kind)
  return choice as Extract<WorktreeChoice, { kind: K }>
}

test("a single checkout still needs a choice, which binds the directory on display", async (t) => {
  const { git, bare, container, open } = fixture(t)
  const review = git.addCheckout(bare, "review", "topic")
  const { app, screen, chooser, details, rows, highlighted, enter, rail, choices, exit, assertNothingDone } = await open()
  await chooser()
  assert.deepEqual(rail(), ["New session", "✓ Folder", `…${container.slice(container.lastIndexOf("/"))}`, "✓ Layout", "dev", "✓ Name", "Atlas",
    "● Worktree", "review"])
  assert.match(app.screen()[1]!, /⚡ Which worktree\? +2 items$/)
  assert.doesNotMatch(screen(), /usable/, "nothing stands out")
  assert.deepEqual(rows(), ["review | topic", "Create worktree… | from a branch"])
  assert.equal(highlighted(), "review | topic")
  assert.deepEqual(details(), { Session: "Atlas · review", Folder: review, Layout: "dev  1 tab, 1 pane", Git: "branch topic, unborn" })
  assert.equal(enter(), "Start Atlas on topic with dev")
  assert.match(screen(), new RegExp(`${review}  topic`), "in the picture's prompt")
  assert.deepEqual(choices, [])
  assertNothingDone()

  app.press("enter")
  assert.equal(await exit, 0)
  const choice = chosen(choices, "checkout")
  assert.equal((await verifySelectedCheckout(container, choice.snapshot)).target, review)
  renameSync(review, git.path("moved"))
  mkdirSync(review)
  await assert.rejects(verifySelectedCheckout(container, choice.snapshot), { name: "Refusal" })
})

test("a source inside a checkout highlights its owner, and keeps its whole path in another checkout", async (t) => {
  const { git, bare, open } = fixture(t)
  const earlier = join(git.addCheckout(bare, "earlier", "feature"), "apps/cli")
  const source = join(git.addCheckout(bare, "review", "topic"), "apps/cli")
  for (const directory of [earlier, source]) mkdirSync(directory, { recursive: true })
  const { app, chooser, details, choices, exit } = await open({ source })
  await chooser()
  assert.deepEqual([details().Session, details().Folder], ["Atlas · review", source])
  app.type("earlier")
  assert.deepEqual([details().Session, details().Folder], ["Atlas · earlier", earlier])
  app.press("enter")
  await exit
  const choice = chosen(choices, "checkout")
  assert.equal((await verifySelectedCheckout(source, choice.snapshot)).target, earlier)
})

test("the details and the footer follow the highlight, without a choice; a running session has its own name", async (t) => {
  const { git, bare, container, open } = fixture(t)
  const first = git.addCheckout(bare, "first", "topic")
  const second = git.addCheckout(bare, "second", "review")
  const { app, chooser, details, rows, enter, rail, choices, switches, exit, assertNothingDone } =
    await open({ running: { "session:2": second } })
  await chooser()
  const Layout = "dev  1 tab, 1 pane"
  assert.deepEqual(rows(), ["first | topic", "second | review", "Create worktree… | from a branch"])
  assert.deepEqual(details(), { Session: "Atlas · first", Folder: first, Layout, Git: "branch topic, unborn" })
  app.press("ctrl+n")
  assert.deepEqual(details(), { Session: "Atlas · review  ● running  session:2", Folder: second, Layout, Git: "branch review, unborn" })
  assert.deepEqual([enter(), rail().at(-1)], ["Switch to Atlas · review", "second"])
  app.press("ctrl+n")
  assert.deepEqual(details(), { Session: "—", Folder: container, Layout, Git: "from a branch" })
  assert.deepEqual([enter(), rail().at(-1)], ["Choose a branch for Atlas", "● Worktree"])
  app.press("ctrl+c")
  assert.equal(await exit, 0)
  assert.deepEqual([choices, switches], [[], []])
  assertNothingDone()
})

test("an unavailable checkout explains itself, and Back lists all of them again with it highlighted", async (t) => {
  const { git, bare, open } = fixture(t)
  const source = join(git.addCheckout(bare, "review", "topic"), "apps/cli")
  mkdirSync(source, { recursive: true })
  const missing = join(git.addCheckout(bare, "feature", "feature"), "apps/cli")
  const { app, screen, waitFor, chooser, details, highlighted, enter, choices, switches, exit, assertNothingDone } =
    await open({ source, running: { "session:1": missing } })
  await chooser()
  assert.match(screen(), /Choose a worktree · 1 of 2 usable/)
  app.type("feature")
  assert.equal(highlighted(), "feature | feature ✕")
  assert.deepEqual([details().Session, details().why], ["Atlas · feature", `Unavailable: Directory not found: ${missing}`])
  assert.equal(enter(), "Explain feature")
  app.press("enter")
  await waitFor("↵ esc b back")
  assert.ok(screen().includes(`!  Unavailable: ${git.path("feature")}\n\nDirectory not found: ${missing}\n`), screen())
  app.press("escape")
  await chooser()
  assert.equal(details().Session, "Atlas · feature")
  app.type("review")
  assert.equal(details().Session, "Atlas · review")
  assert.deepEqual([choices, switches, existsSync(missing)], [[], [], false])
  assertNothingDone()
  app.press("enter")
  assert.equal(await exit, 0)
  assert.equal(choices.length, 1)
})

test("Enter on a running checkout switches by session ID, after checking the displayed directory again", async (t) => {
  const { git, bare, open } = fixture(t)
  const source = join(git.addCheckout(bare, "review", "topic"), "apps/cli")
  const target = join(git.addCheckout(bare, "feature", "feature"), "apps/cli")
  for (const directory of [source, target]) mkdirSync(directory, { recursive: true })
  const { app, until, chooser, details, enter, choices, switches } = await open({
    source, running: { "session:twin": target, "session:owner": git.path("review") }, ended: { "session:gone": target },
  })
  await chooser()
  assert.equal(enter(), "Start Atlas on topic with dev", "a session at the checkout's own root isn't at this directory")
  app.type("feature")
  assert.match(details().Session!, /● running {2}session:twin$/)
  app.press("enter")
  await until(() => switches.length > 0, "a switch")
  assert.deepEqual([switches.map(({ sessionId }) => sessionId), choices], [["session:twin"], []])

  const { verify } = switches[0]!
  assert.ok(verify)
  await verify(new AbortController().signal)
  await assert.rejects(verify(AbortSignal.abort(new Error("dismissed"))), /dismissed/)
  rmSync(target, { recursive: true })
  await assert.rejects(verify(new AbortController().signal), { name: "Refusal", message: `Directory not found: ${target}` })
  mkdirSync(target)
  await assert.rejects(verify(new AbortController().signal), { name: "Refusal", message: `Selected directory was replaced: ${target}` })
})

test("checkouts with the same directory name are told apart by their paths", async (t) => {
  const { git, bare, open } = fixture(t)
  for (const parent of ["one", "two"]) mkdirSync(git.path(parent))
  const first = git.addCheckout(bare, "one/inspection", "first")
  const second = git.addCheckout(bare, "two/inspection", "second")
  const { app, chooser, details, switches, choices, exit } = await open({ source: second, running: { "session:1": first } })
  await chooser()
  assert.deepEqual([details().Session, details().Folder, details().Git], ["Atlas · inspection", second, "branch second, unborn"])
  app.type("inspection")
  assert.equal(details().Folder, first)
  assert.match(details().Session!, / {2}session:1$/)
  app.press("down")
  app.press("enter")
  await exit
  assert.equal(chosen(choices, "checkout").snapshot.target, second)
  assert.deepEqual(switches, [])
})

test("several sessions in one directory send the user to home; the launcher's own session doesn't count", async (t) => {
  const { git, bare, open } = fixture(t)
  const review = git.addCheckout(bare, "review", "topic")
  const both = await open({ running: { "session:1": review, "session:2": review } })
  await both.waitFor("No usable checkouts. Select one to see why, or create a worktree.")
  both.app.press("enter")
  await both.waitFor(/Multiple running sessions match this worktree\. Choose a running session on the home screen\. *\n/)
  both.app.press("b")
  await both.chooser()
  both.app.press("escape")
  await both.waitFor("next group")
  assert.deepEqual([both.choices, both.switches], [["back"], []])
  both.assertNothingDone()

  const own = await open({ running: { [HOST]: review } })
  await own.chooser()
  assert.equal(own.enter(), "Start Atlas on topic with dev")
})

test("Create worktree… hands over the draft; Back shows the chooser again", async (t) => {
  const { git, bare, container, open } = fixture(t)
  git.addCheckout(bare, "review", "topic")
  const prepared: WorktreeChoice = { kind: "checkout", snapshot: { path: "/made", target: "/made/apps", identity: "1:2:3", branch: "x" } }
  const { app, until, waitFor, chooser, details, rows, choices, creations, exit } = await open({ created: ["back", prepared] })
  await chooser()
  app.type("create worktree…") // no path has a "…"
  app.press("enter")
  await until(() => creations.length > 0, "a creation")
  await waitFor("2 items")
  assert.equal(details().Session, "Atlas · review", "Back highlights the checkout it opened with")
  assert.equal(rows().length, 2)
  app.press("down")
  app.press("enter")
  assert.equal(await exit, 0)
  const request = { source: container, baseName: "Atlas", presetId: "dev", asked: undefined }
  assert.deepEqual(creations, [request, request])
  assert.deepEqual(choices, [prepared])
})

test("a click on a step that led here goes back to it, also from the branches; Esc goes back to the last one", async (t) => {
  const { git, bare, open } = fixture(t)
  git.addCheckout(bare, "review", "topic")
  const asked: Step[] = ["layout", "folder", "name"]
  const clicked = await open({ asked, created: ["folder"] })
  await clicked.chooser()
  assert.deepEqual(clicked.rail().filter((line) => /^[✓●]/.test(line)), ["✓ Layout", "✓ Folder", "✓ Name", "● Worktree"])
  clickRail(clicked.app, "Layout")
  await clicked.waitFor("next group")
  assert.deepEqual(clicked.choices, ["layout"])

  for (const [presses, step] of [[["down", "enter"], "folder"], [["escape"], "name"]] as const) {
    const ui = await open({ asked, created: ["folder"] })
    await ui.chooser()
    for (const key of presses) ui.app.press(key)
    await ui.waitFor("next group")
    assert.deepEqual(ui.choices, [step])
  }

  const whole = await open()
  await whole.chooser()
  clickRail(whole.app, "Layout")
  await sleep(20)
  assert.deepEqual(whole.choices, [], "a project was never asked for its layout")
  whole.app.press("enter")
  assert.equal(await whole.exit, 0)
  chosen(whole.choices, "checkout")
})

test("without checkouts, creation is highlighted, and a container or bare repository opens itself", async (t) => {
  const { bare, container, open } = fixture(t)
  for (const source of [container, bare]) {
    const { app, waitFor, details, rows, highlighted, enter, choices, creations, exit } = await open({ source })
    await waitFor("No checkout worktrees. Create one or open the source itself.")
    assert.deepEqual(rows(), ["Create first worktree… | from a branch", "Open this folder directly | No checkouts"])
    assert.match(highlighted()!, /Create first worktree…/)
    app.press("down")
    assert.deepEqual(details(), { Session: "Atlas", Folder: source, Layout: "dev  1 tab, 1 pane", Git: "No checkouts" })
    assert.match(enter()!, /^Start Atlas in .*atlas(\/\.bare)? with dev$/)
    app.press("enter")
    assert.equal(await exit, 0)
    const choice = chosen(choices, "source")
    assert.equal(choice.snapshot.source, source)
    await revalidateEmptySource(source, choice.snapshot.identity)
    assert.deepEqual(creations, [])
  }
})

/** The chooser on its own, for checkouts that are made up. */
function alone(rows: ChooserRow[], size = { columns: 130, rows: 24 }, layout = "dev") {
  const associations = { "session:1": { root: "/w/review/beta", preset_id: layout, origin: { kind: "project", project_id: "x" } } }
  const api = {
    context: { home: "/home", env: {}, definitions: { version: 1, projects: {},
      presets: { dev: { tabs: [{ layout: {} }] }, wide: { tabs: [{ label: "left", layout: {} }, { label: "right", layout: {} }] } } } },
    snapshot: { running: [{ session_id: "session:1", label: "Second" }], associations, labels: [] }, redraw() {},
  } as unknown as AppApi
  const chooser = createWorktreeChooser(api, { source: "/w/atlas", presetId: "dev", baseName: "Atlas" }, { rows, summary: "Choose a worktree · 3 of 3 usable" })
  const results: (ChooserRow | Back)[] = []
  const show = () => chooser.open((row) => results.push(row))
  show()
  const app = createTestApp({ view: chooser.view, keys: chooser.keys, ...size })
  return { app, results, show }
}

const checkout = (leaf: string, target: string, branch: string | undefined, runningSessionId?: string): ChooserRow => ({
  kind: "checkout", leaf, state: branch === undefined ? "detached" : `branch ${branch}, unborn`, ...(branch !== undefined && { branch }),
  target, sessionName: `Atlas · ${leaf}`, selected: leaf === "alpha",
  label: runningSessionId ? "Running → Switch" : "Launch", status: "", ...(runningSessionId && { runningSessionId }),
  snapshot: { path: target, target, identity: "1:2:3", branch: "" },
})
const MADE_UP: ChooserRow[] = [
  checkout("alpha", "/w/review/alpha", "topic"), checkout("beta", "/w/review/beta", "other", "session:1"),
  checkout("gamma-review", "/w/gamma-review", undefined),
  { kind: "create", leaf: "Create worktree…", state: "Local branch", label: "Create worktree…", target: "/w/atlas",
    sessionName: "—", status: "Select branch", selected: false },
]

const nameOf = (row: string) => row.split(" | ")[0]!

/** Type a filter in place of the last one, and say which rows it finds. */
function find(app: ReturnType<typeof createTestApp>, query: string): string[] {
  app.press("ctrl+u")
  app.type(query)
  return rowsOf(app).map(nameOf)
}

test("typing keeps the rows with all of it in the path and name, in the Git state or in what Enter does, in the listed order", () => {
  const { app, results, show } = alone(MADE_UP)
  const all = ["alpha", "beta", "gamma-review", "Create worktree…"]
  const cases: [query: string, found: string[]][] = [
    ["", all],
    ["review", ["gamma-review"]],
    ["review/", ["alpha", "beta", "gamma-review"]], // the one whose name matches isn't moved up
    ["rev/al", ["alpha"]],
    ["w alp", ["alpha"]],
    ["branch ot", ["beta"]],
    ["unborn", ["alpha", "beta"]],
    ["detached", ["gamma-review"]],
    ["launch", ["alpha", "gamma-review"]],
    ["run swi", ["beta"]],
    ["create", ["Create worktree…"]],
    ["cr work", ["Create worktree…"]],
    // In another order, and scattered letters
    ["alpha rev", []],
    ["gmrv", []],
    // In two of the texts
    ["alpha topic", []],
    ["beta switch", []],
    ["detached launch", []],
    // Where a worktree would be created
    ["atlas", []],
  ]
  for (const [query, found] of cases) assert.deepEqual(find(app, query), found, query)
  assert.match(app.screen().join("\n"), /No matches$/m)
  app.press("enter")
  assert.deepEqual(results, [], "Enter without a match chose something")
  assert.deepEqual(find(app, "switch"), ["beta"])
  app.press("enter")
  assert.deepEqual(results, [MADE_UP[1]])
  show()
  assert.deepEqual(rowsOf(app).map(nameOf), all, "the filter is still on")
})

test("the rows of a repository without worktrees are found by their text", () => {
  const [create, open] = ["Create first worktree…", "Open this folder directly"]
  const { app } = alone([{ ...MADE_UP[3]!, leaf: create, label: create, selected: true }, {
    kind: "open-directly", leaf: open, state: "No checkouts", label: open, target: "/w/atlas", sessionName: "Atlas",
    status: "Launch", selected: false, snapshot: { source: "/w/atlas", identity: "1:2:3" },
  }])
  assert.deepEqual(find(app, "first wo"), [create])
  assert.deepEqual(find(app, "open dir"), [open])
  assert.equal(markedRow(app)[0], "[Open] this folder [dir]ectly")
})

test("a worktree that can't be used is found as unavailable, but not by the path in the reason", () => {
  const label = "Unavailable: Directory not found: /w/old/gone/apps"
  const gone = { kind: "checkout", leaf: "gone", state: "branch topic", branch: "topic", label, target: "/w/old/gone/apps",
    sessionName: "Atlas · gone", status: label, selected: false, unavailable: label } as const
  const { app } = alone([gone, ...MADE_UP])
  assert.deepEqual(find(app, "unavail"), ["gone"])
  assert.deepEqual(find(app, "old"), [], "a folder above it, which finds no other row either")
  assert.deepEqual(find(app, "old/"), ["gone"])
})

test("what the filter matched is marked: in the name and the path, or else in the Git state, but not in what Enter does", () => {
  const { app } = alone(MADE_UP)
  const cases: [query: string, name: string, branch: string, folder: string, git: string][] = [
    ["rev/al", "[al]pha", "topic", "/w/[rev]iew/alpha", "branch topic, unborn"],
    ["to unb", "alpha", "[to]pic", "/w/review/alpha", "branch [to]pic, [unb]orn"],
    ["branch ot", "beta", "[ot]her", "/w/review/beta", "[branch] [ot]her, unborn"],
    ["switch", "beta", "other", "/w/review/beta", "branch other, unborn"],
  ]
  for (const [query, name, branch, folder, git] of cases) {
    find(app, query)
    assert.deepEqual([...markedRow(app), markedFact(app, "Folder"), markedFact(app, "Git")], [name, branch, folder, git], query)
  }
})

test("a running session is shown in its own layout, which may be another one, or not be defined any more", () => {
  const seen = ["wide", "gone"].map((layout) => {
    const { app } = alone(MADE_UP, { columns: 200, rows: 40 }, layout)
    app.press("down")
    return [detailsOf(app).Session, detailsOf(app).Layout, Boolean(app.find(" 2 right ")), app.screen().join("\n")]
  })
  assert.deepEqual(seen.map((shown) => shown.slice(0, 3)),
    [["Second  ● running  session:1", "wide  2 tabs, 2 panes", true], ["Second  ● running  session:1", "gone", false]])
  assert.match(String(seen[1]![3]), /Its layout isn't defined any more\./)
})

test("a checkout without a branch says at which commit it is", async (t) => {
  const { git, bare, open } = fixture(t)
  const seed = git.init("seed")
  const commit = git.commit(seed, "one")
  git.git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/main")
  git.worktree(bare, "add", "-q", "--detach", git.path("loose"), "main")
  const { chooser, rows, details, enter } = await open()
  await chooser()
  assert.equal(rows()[0], "loose | detached")
  assert.equal(details().Git, `detached at ${commit.slice(0, 7)}`)
  assert.equal(enter(), "Start Atlas in loose with dev")
})

test("a name that's too long for its row is cut, and the next row is still whole", () => {
  const { app } = alone([checkout("a-checkout-with-a-rather-long-name", "/w/long", "topic"), checkout("short", "/w/short", "other")], { columns: 34, rows: 30 })
  const rows = app.screen().filter((line) => /a-checkout|short/.test(line)).map((line) => line.trim())
  assert.match(rows[0]!, /a-checkout-with-a-rather-lon.*…$/)
  assert.match(rows[1]!, /short +other$/)
})

test("a name with controls or shell syntax is drawn as text, and chosen exactly", async (t) => {
  const { git, bare, open } = fixture(t)
  const odd = git.addCheckout(bare, "a\tb\x1b[31m $(touch pwned)", "topic")
  git.worktree(bare, "lock", "--reason", "off\x1b[2Jline", odd)
  const { app, screen, chooser, details, choices, exit } = await open({ source: odd })
  await chooser()
  assert.doesNotMatch(screen(), /[\x00-\x09\x0b-\x1f]/)
  assert.match(details().Folder!, /\/a\ufffdb\ufffd\[31m \$\(touch pwned\)$/)
  assert.deepEqual([details().Session, details().Git],
    ["Atlas · a b [31m $(touch pwned)", "branch topic, unborn, locked: off [2Jline"])
  app.press("enter")
  await exit
  const choice = chosen(choices, "checkout")
  assert.equal(choice.snapshot.path, odd)
  assert.equal((await verifySelectedCheckout(odd, choice.snapshot)).target, odd)
  assert.equal(existsSync(git.path("pwned")), false)
})

test("a pane of any size has the highlighted checkout, and all that the details say about it", () => {
  const long = `/w/${"a-rather-long-directory/".repeat(4)}alpha`
  const reason = `Unavailable: Directory not found: ${long}`
  const { kind, leaf, state, label, sessionName, selected } = checkout("alpha", long, "topic")
  const rows: ChooserRow[] = [{ kind: kind as "checkout", leaf, state, branch: "topic", label, sessionName, selected, target: long, status: reason,
    unavailable: `Unavailable: ${long}\nDirectory not found` }, ...MADE_UP.slice(1)]
  for (const [columns, height] of [[170, 56], [96, 44], [80, 24], [40, 20], [20, 10]] as const) {
    const { app } = alone(rows, { columns, rows: height })
    const screen = app.screen().join("\n")
    assert.match(screen, /▌.*alpha/u)
    const read = readDetails(app)
    for (const text of ["Atlas·alpha", `Folder${long}`, "branchtopic,unborn", reason.replaceAll(" ", "")]) {
      assert.ok(read.includes(text), `${columns}×${height}: no ${text} in ${read}\n${screen}`)
    }
  }
})

test("opening a source directly binds the directory that was listed, though another took its place before the choices were shown", async (t) => {
  const { git, container, open } = fixture(t)
  const { app, waitFor, details, choices, exit, assertNothingDone } = await open({ beforeChooser: () => {
    renameSync(container, git.path("away"))
    git.bareContainer("atlas")
  } })
  await waitFor("Create first worktree…")
  app.press("down")
  assert.equal(details().Folder, container)
  app.press("enter")
  assert.equal(await exit, 0)
  const { snapshot } = chosen(choices, "source")
  await assert.rejects(revalidateEmptySource(container, snapshot.identity),
    { name: "Refusal", message: `Selected directory was replaced: ${container}` })
  assertNothingDone()
})
