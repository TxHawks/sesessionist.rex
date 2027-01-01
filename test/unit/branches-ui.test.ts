// The branch screens in the launcher: the real controller, home and Git on scratch repositories whose origin is a local
// transport that logs its contacts, with a stand-in rex that only lists sessions. The launch and switch features are
// replaced: "launch" starts "Create worktree…" (or a round of Clone repo) at once, and records its answer.
// Covers B30 and B39 (the list, and what Enter does on each kind of branch), B31 (the directory edit, refusals), B32 (a
// prepared checkout launches at once, or asks before a switch), B33 (what Back leaves), B40 (a new name, Origin, the
// review), and how docs/briefs/columns/3-lists.md shows them. Git's side is tested in worktree-create.test.ts and
// git-origin.test.ts.
import assert from "node:assert/strict"
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync } from "node:fs"
import { basename, join } from "node:path"
import { test } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { createTestApp } from "tui"
import type { AppApi } from "../../src/app/api.ts"
import { createController } from "../../src/app/controller.ts"
import type { Hooks } from "../../src/app/hooks/index.ts"
import type { SwitchRequest } from "../../src/app/hooks/switch.ts"
import type { WorktreeChoice } from "../../src/app/hooks/worktree.ts"
import { verifiedBare } from "../../src/clone/repository.ts"
import type { BranchRow, SelectedSnapshot } from "../../src/git/branches.ts"
import { listClonedBranches } from "../../src/git/origin.ts"
import { Refusal } from "../../src/git/run.ts"
import { verifySelectedCheckout } from "../../src/git/worktree-create.ts"
import type { Association } from "../../src/types.ts"
import { createBranchList, gitWork, takeBranch } from "../../src/ui/branches.ts"
import type { TakenBranch } from "../../src/ui/branches.ts"
import type { Step } from "../../src/ui/draft.ts"
import { sessionRoots } from "../../src/worktrees/choices.ts"
import { ScratchGit, isRunning, waitFor as until } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"
import { frontOf } from "../support/sheet.ts"
import {
  CHECKOUT, NEW, clickRail, detailsOf, enterOf, highlightedIn, noteOf, railOf, readDetails, rowsOf, underlinedIn,
} from "../support/screen.ts"

const HOST = "session:host"
const ID = "acme/widget"
const ADDRESS = "git@github.com:acme/widget.git"
const CTRL_C_ONLY = "⌃ C cancel"
/** What an empty field says in the list, and on the screen that asks for an exact name. */
const [LIST, ASKS] = ["⚡ Which branch?", "⚡ Enter the exact branch name"]
/** The field for a checkout's directory: its text goes on from where that is. */
const directory = (name: string) => new RegExp(`⚡ \\S.*/${name.replace(/[.$]/g, "\\$&")}(\\s|$)`, "m")
/** The fixture's commits get older by the year. */
const ageless = (texts: string[]) => texts.map((text) => text.replace(/\d+ years ago/, "AGE"))
const LAYOUT = "dev  1 tab, 1 pane"
const NO_CONTACT = "Couldn't check origin for topic. The remote branch may exist or may have changed since the last fetch."

/**
 * Container "atlas" with the local branches main and, newer and with apps/cli in it, fix/picker. "origin.git" is a copy of
 * its main; `connect` makes that its origin.
 */
function fixture(t: Cleanup) {
  const scratch = ScratchGit.create(t)
  scratch.install(t)
  let clock = 1_700_000_000
  const commit = (checkout: string, files: Record<string, string> = {}) => {
    scratch.env.GIT_COMMITTER_DATE = `${clock += 60} +0000`
    return scratch.commit(checkout, `fixture ${clock}`, files)
  }
  const seed = scratch.init("seed")
  const main = commit(seed, { readme: "default" })
  const originPath = scratch.path("origin.git")
  scratch.git("clone", "-q", "--bare", "--", seed, originPath)
  const tip = commit(seed, { "apps/cli/main": "tracked" })
  const bare = scratch.bareContainer("atlas")
  const source = scratch.path("atlas")
  scratch.git("-C", seed, "push", "-q", bare, `${main}:refs/heads/main`, `${tip}:refs/heads/fix/picker`)
  const origin = scratch.hostedOrigin(originPath, ADDRESS)
  const git = (...args: string[]) => scratch.git("-C", bare, ...args).trim()

  interface Options {
    /** The project's root. Default: the container. */
    from?: string
    /** Running sessions with a recorded root, by ID. */
    running?: Record<string, string>
    /** The steps of the draft that this is for. */
    asked?: Step[]
    /** What runs instead of "Create worktree…". */
    flow?: (app: AppApi) => Promise<TakenBranch>
  }

  /** Open the launcher, and press Enter on the project. */
  async function open({ from = source, running = {}, asked, flow }: Options = {}) {
    writeFileSync(scratch.path("list.json"), JSON.stringify({
      sessions: [HOST, ...Object.keys(running)].map((session_id) => ({ session_id, label: `named ${session_id.slice(8)}` })),
    }))
    writeFileSync(scratch.path("calls"), "")
    scratch.command("rex", `#!/bin/sh\nshift 5\necho "$*" >>"$TMPDIR/calls"\ncat "$TMPDIR/list.json"\n`)
    const state = JSON.stringify({ version: 1, entries: [], sessions: Object.fromEntries(Object.entries(running).map(
      ([id, root]): [string, Association] => [id, { root, preset_id: "dev", origin: { kind: "project", project_id: "other" } }])) })
    writeFileSync(scratch.path("mru.json"), state)

    const answers: TakenBranch[] = []
    const switches: SwitchRequest[] = []
    const hooks: Partial<Hooks> = {
      async launch(app: AppApi) {
        const answer = await (flow ? flow(app) : app.hooks.createWorktree(app, { source: from, presetId: "dev", baseName: "Desk", asked }))
        answers.push(answer)
        return typeof answer === "string" ? "back" : app.exit()
      },
      switchToRunning(_app, request) {
        switches.push(request)
        return new Promise<never>(() => {})
      },
    }
    const controller = createController({
      env: process.env, home: scratch.home, rex: { server: "unix:///x", client: "client:1", bin: join(scratch.bin, "rex") },
      definitions: {
        version: 1, presets: { dev: { tabs: [{ layout: {} }] } }, projects: { atlas: { preset: "dev", name: "Desk", root: from } },
      },
      state: { path: scratch.path("mru.json") }, jobs: { dir: scratch.path("jobs"), argv0: [] },
      hostSession: HOST,
    }, { hooks })
    const exit = controller.run()
    const app = createTestApp({ view: controller.view, keys: controller.keys, mouse: true, columns: 240, rows: 44 })
    const screen = () => frontOf(app).map((line) => line.trimEnd()).join("\n")
    /** The screen as one line, for texts that wrap. */
    const flat = () => frontOf(app).map((line) => line.trim()).filter(Boolean).join(" ")
    /** What waitFor has seen. Work of Git's takes several processes, so nothing shown during it is missed. */
    const frames: string[] = []
    const waitFor = async (what: string | RegExp) => {
      const deadline = Date.now() + 20_000 // a hang detector
      for (;;) {
        frames.push(flat())
        if (typeof what === "string" ? flat().includes(what) : what.test(screen())) return
        if (Date.now() > deadline) throw new Error(`never shown: ${what}\n${screen()}`)
        await sleep(5)
      }
    }
    const enter = async (text: string, expected: string | RegExp) => {
      app.press("ctrl+u")
      app.type(text)
      app.press("enter")
      await waitFor(expected)
    }
    await waitFor("󰾍  atlas")
    app.type("atlas")
    await waitFor("Desk  atlas")
    app.press("enter")
    return {
      app, screen, flat, waitFor, exit, answers, switches, enter,
      seen: (text: string) => frames.some((frame) => frame.includes(text)),
      /** The branch list, without a filter. */
      list: () => waitFor(LIST),
      rows: () => ageless(rowsOf(app)),
      highlighted: () => ageless([highlightedIn(app) ?? ""])[0]!,
      details: () => Object.fromEntries(Object.entries(detailsOf(app)).map(([label, text]) => [label, ageless([text])[0]!])),
      doesOnEnter: () => enterOf(app),
      /** From the list, open the field for a branch's name. Its row is the last one. */
      async nameField() {
        await waitFor(LIST)
        app.press("up")
        app.press("enter")
        await waitFor(ASKS)
      },
      /** The only answer, which must be a checkout to launch in; and that this is where it launches now. */
      async launched(target: string, at = from) {
        assert.equal(await exit, 0)
        assert.equal(answers.length, 1)
        const choice = answers[0] as Extract<WorktreeChoice, { kind: "checkout" }>
        assert.equal(choice.kind, "checkout")
        assert.equal((await verifySelectedCheckout(at, choice.snapshot, { verifyBare: verifiedBare })).target, target)
        return choice.snapshot as SelectedSnapshot
      },
      async switched(sessionId: string) {
        await until("the switch", () => switches.length > 0)
        assert.deepEqual([switches.map((request) => request.sessionId), answers], [[sessionId], []])
        return switches[0]!.verify!
      },
      async cancelled() {
        app.press("ctrl+c")
        assert.equal(await Promise.race([exit, sleep(20_000, "still open", { ref: false })]), 0) // a hang detector
        assert.deepEqual([answers.filter((answer) => answer !== "back"), switches], [[], []])
      },
      /** Nothing was asked of Rex but the opening list, and no history was written. */
      assertNothingLaunched() {
        assert.deepEqual(readFileSync(scratch.path("calls"), "utf8"), "api call session.list\n")
        assert.equal(readFileSync(scratch.path("mru.json"), "utf8"), state)
      },
    }
  }

  return {
    scratch, seed, main, tip, bare, source, origin, originPath, commit, git, open,
    connect() {
      git("remote", "add", "origin", ADDRESS)
    },
    /** Put a new commit on top of `start` on origin's branch, and return it. */
    publish(branch: string, start = main, files: Record<string, string> = {}) {
      scratch.git("-C", seed, "checkout", "-q", "--detach", start)
      const published = commit(seed, files)
      scratch.git("-C", seed, "push", "-q", originPath, `+HEAD:refs/heads/${branch}`)
      return published
    },
    /** A checkout outside the container, on the new branch working at fix/picker's commit. */
    working: () => scratch.addCheckout(bare, "working copy", "working", { start: tip }),
    registry: () => git("worktree", "list", "--porcelain"),
    /** The container's directories: its checkouts, and what else is in the way. */
    children: () => readdirSync(source).filter((name) => !name.startsWith(".")).sort(),
    assertCheckout(path: string, branch: string, commit: string) {
      const there = (...args: string[]) => scratch.git("-C", path, ...args).trim()
      assert.deepEqual([there("symbolic-ref", "HEAD"), there("rev-parse", "HEAD"), there("status", "--porcelain")],
        [`refs/heads/${branch}`, commit, ""])
    },
  }
}

const legendOf = (screen: string) => screen.trimEnd().split("\n").at(-1)?.trim()

// ---- The branch list ------------------------------------------------------------

test("a branch without a checkout gets one at its local tip, and launches there without another question", async (t) => {
  const { source, bare, tip, origin, connect, open, assertCheckout, children } = fixture(t)
  connect()
  const { app, screen, list, rows, details, doesOnEnter, launched, assertNothingLaunched } = await open({ from: bare })
  await list()
  assert.deepEqual(railOf(app), ["New session", "✓ Folder", "…/atlas/.bare", "✓ Layout", "dev", "✓ Name", "Desk", "● Worktree", "main"])
  assert.match(screen(), /⚡ Which branch\? A new name makes a new one +2 items$/m)
  assert.deepEqual(rows(), [`${CHECKOUT} main | AGE`, `${CHECKOUT} fix/picker | AGE`, `${NEW} Enter branch name…`])
  assert.deepEqual(details(), { Session: "Desk · main", Folder: join(source, "main"), Layout: LAYOUT,
    Branch: "main  Default branch · Local branch", Commit: "AGE · fixture 1700000060" })
  assert.match(screen(), /…\S*\/atlas\/main {2}main/, "in the picture's prompt")
  app.type("fix/picker")
  assert.deepEqual(details(), { Session: "Desk · fix-picker", Folder: join(source, "fix-picker"), Layout: LAYOUT,
    Branch: "fix/picker  Local branch", Commit: "AGE · fixture 1700000120" })
  assert.equal(doesOnEnter(), "Create a worktree of fix/picker with dev")
  assert.deepEqual(children(), [])
  app.press("enter")
  const snapshot = await launched(join(source, "fix-picker"))
  assert.equal(snapshot.branch, "fix/picker")
  assert.ok(snapshot.localRepository, "a launch checks the repository again")
  assertCheckout(join(source, "fix-picker"), "fix/picker", tip)
  assert.deepEqual(origin.contacts(), [])
  assertNothingLaunched()
})

test("from inside a checkout, the new one is entered at the same directory; a branch without it creates nothing", async (t) => {
  const { source, git, main, working, registry, children, open } = fixture(t)
  const from = join(working(), "apps/cli")
  git("branch", "plain", main)
  const before = registry()
  const refused = await open({ from })
  await refused.list()
  await refused.enter("plain", "↵ esc b back")
  assert.ok(refused.flat().includes("apps/cli is not a directory in the starting commit for plain. No worktree created."), refused.screen())
  refused.app.press("escape")
  await refused.waitFor("Desk  atlas") // the caller's screen, not the branch list
  assert.deepEqual([refused.answers, children(), registry()], [["back"], [], before])
  await refused.cancelled()
  refused.assertNothingLaunched()

  const { app, list, details, launched } = await open({ from })
  await list()
  app.type("fix/picker")
  assert.equal(details().Folder, join(source, "fix-picker/apps/cli"))
  app.press("enter")
  await launched(join(source, "fix-picker/apps/cli"))
})

test("a branch's existing checkout is reused as it is, wherever it is, and stays bound to what was displayed", async (t) => {
  const { scratch, git, source, bare, tip, children, registry, open } = fixture(t)
  const outside = scratch.path("custom name")
  git("worktree", "add", "-q", outside, "fix/picker")
  writeFileSync(join(outside, "apps/cli/main"), "unfinished work")
  const before = registry()
  const { app, list, details, doesOnEnter, launched } = await open()
  await list()
  app.type("fix/picker")
  assert.equal(doesOnEnter(), "Open the worktree of fix/picker with dev")
  const { Session, Folder, Branch } = details()
  assert.deepEqual([Session, Folder, Branch], ["Desk · custom name", outside, "fix/picker  Local branch · has a worktree"])
  app.press("enter")
  const snapshot = await launched(outside)
  assert.deepEqual([children(), registry()], [[], before])
  assert.equal(readFileSync(join(outside, "apps/cli/main"), "utf8"), "unfinished work")

  scratch.worktree(bare, "move", outside, scratch.path("original"))
  scratch.git("-C", scratch.path("original"), "switch", "-q", "--detach", tip)
  git("worktree", "add", "-q", outside, "fix/picker")
  await assert.rejects(verifySelectedCheckout(source, snapshot), { name: "Refusal", message: `Selected directory was replaced: ${outside}` })
})

test("a running session in the same directory of the branch's checkout is switched to, after checking it again", async (t) => {
  const { scratch, git, working, open } = fixture(t)
  const from = join(working(), "apps/cli")
  const outside = scratch.path("review")
  git("worktree", "add", "-q", outside, "fix/picker")
  const { app, list, highlighted, details, doesOnEnter, switched } = await open({
    from, running: { "session:root": outside, "session:cli": join(outside, "apps/cli") },
  })
  await list()
  app.type("fix/picker")
  assert.equal(highlighted(), "● fix/picker | AGE")
  assert.deepEqual([details().Session, details().Folder], ["named cli  ● running  session:cli", join(outside, "apps/cli")])
  assert.equal(doesOnEnter(), "Switch to named cli")
  app.press("enter")
  const verify = await switched("session:cli")
  await verify(new AbortController().signal)
  await assert.rejects(verify(AbortSignal.abort(new Error("dismissed"))), /dismissed/)
  scratch.git("-C", outside, "switch", "-q", "-c", "other")
  await assert.rejects(verify(new AbortController().signal), { name: "Refusal", message: /no longer on the selected branch fix\/picker/ })
})

test("a branch that can't be used explains itself, and the list comes back with it highlighted", async (t) => {
  const { scratch, git, main, open, children } = fixture(t)
  const outside = scratch.path("outside")
  git("worktree", "add", "-q", outside, "fix/picker")
  renameSync(outside, scratch.path("moved"))
  git("branch", "second", main)
  const shared = scratch.path("shared")
  git("worktree", "add", "-q", shared, "second")
  const { app, flat, waitFor, list, rows, highlighted, details, doesOnEnter, cancelled } =
    await open({ running: { "session:1": shared, "session:2": shared } })
  await list()
  app.type("fix/picker")
  assert.equal(highlighted(), `${CHECKOUT} fix/picker | AGE ✕`)
  assert.match(details().why!, /^Unavailable: Local branch · Stale: /)
  assert.equal(doesOnEnter(), "Explain fix/picker")
  app.press("enter")
  await waitFor("↵ esc b back")
  assert.match(flat(), new RegExp(`Unavailable: ${outside} Local branch · Stale: `))
  git("branch", "newer", main) // meanwhile
  app.press("escape")
  await list()
  assert.equal(highlighted(), `${CHECKOUT} fix/picker | AGE ✕`)
  assert.ok(rows().some((row) => row.startsWith(`${CHECKOUT} newer `)), "the branches are listed again")
  app.type("second")
  app.press("enter")
  await waitFor("Multiple running sessions match this worktree. Choose a running session on the home screen.")
  assert.deepEqual(children(), [])
  await cancelled()
})

test("typing keeps the branches whose name matches in the listed order, and marks what matched", async (t) => {
  const { scratch, git, main, open } = fixture(t)
  for (const name of ["topic", "zz-main", "chore/x"]) git("branch", name, main)
  git("worktree", "add", "-q", scratch.path("elsewhere"), "topic")
  const { app, list, rows, highlighted, cancelled } = await open()
  await list()
  const names = (query: string) => {
    app.press("ctrl+u")
    app.type(query)
    return rows().map((row) => row.slice(2).split(" | ")[0])
  }
  assert.deepEqual(names(""), ["main", "fix/picker", "chore/x", "topic", "zz-main", "Enter branch name…"])
  assert.deepEqual(underlinedIn(app), [])
  assert.deepEqual(names("pic"), ["pic", "fix/picker", "topic"], "in the order listed")
  assert.deepEqual(underlinedIn(app), ["pic", "pic"])
  assert.equal(highlighted(), `${CHECKOUT} fix/picker | AGE`)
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
  assert.equal(type("core"), `${NEW} core | new branch`, "chore/x only has its letters")
  assert.deepEqual(rows(), [`${NEW} core | new branch`, `${CHECKOUT} chore/x | AGE`])
  assert.equal(noteOf(app), "1 item")
  assert.equal(type("PICK"), `${CHECKOUT} fix/picker | AGE`)
  assert.equal(rows()[0], `${NEW} PICK | new branch`)
  assert.equal(type("release"), `${CHECKOUT} Release | AGE`, "a name in other letters is another one, but this is likelier meant")
  assert.equal(rows()[0], `${NEW} release | new branch`)
  assert.equal(type("main"), `${CHECKOUT} main | AGE`)
  assert.equal(rows().length, 1, "it's there already")

  type("feat/New-one")
  assert.deepEqual(details(), { Session: "Desk · feat-New-one", Folder: join(source, "feat-New-one"), Layout: LAYOUT,
    Branch: "feat/New-one  new branch", Commit: "looked up next" })
  assert.equal(doesOnEnter(), "Review the new branch feat/New-one")
  assert.deepEqual(railOf(app).slice(-2), ["● Worktree", "feat/New-one"])
  await cancelled()
})

test("of the branches that have the text, the highlight prefers its exact name, then that in other letters, then the first", () => {
  const names = ["topic-2", "Topic", "topic", "TOPIC", "fix🍎z"] // no order that Git lists them in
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
    return highlightedIn(app)!.slice(2).split(" | ")[0]
  }
  assert.deepEqual(["topic", "TOPIC", "tOPIC", "opic", "TOPIC-"].map(type), ["topic", "TOPIC", "Topic", "topic-2", "topic-2"])
  assert.equal(rowsOf(app)[0], `${NEW} TOPIC- | new branch`)
  assert.equal(type("X🍎Z"), "fix🍎z")
  assert.deepEqual(underlinedIn(app), ["x🍎z"])
})

test("text with a space that finds nothing is explained like any other name Git refuses, without asking origin, and stays", async (t) => {
  const { origin, connect, open } = fixture(t)
  connect()
  const { app, waitFor, list, highlighted, enter, cancelled } = await open()
  await list()
  await enter("my new one", "'my new one' is not a valid branch name")
  app.press("escape")
  await waitFor("⚡ my new one")
  assert.equal(highlighted(), `${NEW} my new one | new branch`)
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
  assert.deepEqual(rows(), [`${NEW} Enter branch name…`])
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
    assert.match(screen(), /▎.* {2}main/u)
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

// ---- Creation -------------------------------------------------------------------

test("a directory name that's taken is corrected before anything is created, or given up", async (t) => {
  const { source, tip, git, children, registry, open, assertCheckout } = fixture(t)
  mkdirSync(join(source, "fix-picker"))
  const before = registry()
  const { app, screen, waitFor, list, highlighted, details, doesOnEnter, enter, launched } = await open()
  await list()
  app.type("fix/picker")
  assert.equal(details().Branch, `fix/picker  Local branch · Path already exists: ${join(source, "fix-picker")}; edit the directory name`)
  app.press("enter")
  await waitFor(directory("fix-picker"))
  assert.match(screen(), new RegExp(` Path already exists: ${join(source, "fix-picker")}$`, "m"))
  app.press("escape")
  await list()
  assert.equal(highlighted(), `${CHECKOUT} fix/picker | AGE`)
  app.press("enter")
  await waitFor(directory("fix-picker"))
  await enter("../review", "Enter one unused child directory name (not a path).")
  await waitFor(directory("../review")) // kept, to be corrected
  assert.deepEqual([children(), registry()], [["fix-picker"], before])
  app.press("ctrl+u")
  app.type("review")
  assert.deepEqual(details(), { Session: "Desk · review", Folder: join(source, "review"), Layout: LAYOUT, Branch: "fix/picker" })
  assert.match(doesOnEnter()!, /^Create a worktree of fix\/picker in .*atlas\/review with dev$/)
  app.press("enter")
  await launched(join(source, "review"))
  assertCheckout(join(source, "review"), "fix/picker", tip)
  assert.deepEqual(readdirSync(join(source, "fix-picker")), [])
  assert.equal(git("rev-parse", "fix/picker"), tip)
})

test("a session that already runs where the checkout was prepared needs a confirmed switch", async (t) => {
  const { source, main, tip, open, assertCheckout } = fixture(t)
  const checkout = join(source, "fix-picker")
  const { screen, app, list, highlighted, details, doesOnEnter, enter, switches, switched, assertNothingLaunched } =
    await open({ running: { "session:1": checkout, "session:2": join(source, "main") } })
  await list()
  await enter("fix/picker", "Switch to named 1")
  assert.match(screen(), /⚡ Prepared fix\/picker, where a session already runs$/m)
  assert.deepEqual(details(), { Session: "named 1  ● running  session:1", Folder: checkout, Layout: LAYOUT, Branch: "fix/picker" })
  assertCheckout(checkout, "fix/picker", tip)
  app.press("escape")
  await list()
  assert.equal(highlighted(), "● fix/picker | AGE", "the prepared checkout stays, and is listed")
  assert.equal(doesOnEnter(), "Switch to named 1")
  await enter("main", "⚡ Prepared main")
  assert.deepEqual(switches, [])
  app.press("enter")
  const verify = await switched("session:2")
  await verify(new AbortController().signal)
  assertCheckout(join(source, "main"), "main", main)
  assertNothingLaunched()
})

test("a failure of Git's ends the launcher, and says what is left", async (t) => {
  const { source, bare, git, origin, connect, open } = fixture(t)
  connect()
  git("config", "remote.origin.promisor", "true")
  const blob = git("rev-parse", "fix/picker:apps/cli/main")
  unlinkSync(join(bare, "objects", blob.slice(0, 2), blob.slice(2)))
  const { app, screen, flat, list, enter, exit, answers, assertNothingLaunched } = await open()
  await list()
  await enter("fix/picker", "Couldn't prepare worktree for fix/picker. ")
  assert.equal(legendOf(screen()), "↵ esc dismiss")
  assert.ok(flat().includes(`Checkout worktree left at ${join(source, "fix-picker")}`), flat())
  app.press("escape")
  assert.equal(await exit, 1)
  assert.deepEqual([answers, origin.contacts()], [[], []])
  assertNothingLaunched()
})

test("Ctrl-C during the creation stops Git and leaves no empty directory", async (t) => {
  const { scratch, children, registry, open } = fixture(t)
  const before = registry()
  scratch.interceptGit(`case " $* " in *' worktree add '*) echo $$ >"$TMPDIR/adding"; exec sleep 60 ;; esac\nexec "$real_git" "$@"`)
  const { app, screen, list, enter, cancelled, assertNothingLaunched } = await open()
  await list()
  await enter("fix/picker", "Preparing worktree for fix/picker…")
  assert.equal(legendOf(screen()), CTRL_C_ONLY)
  const adding = await until("Git", () => existsSync(scratch.path("adding")) && Number(readFileSync(scratch.path("adding"), "utf8")))
  assert.deepEqual(children(), ["fix-picker"])
  app.press("escape")
  app.press("enter")
  assert.match(screen(), /Preparing worktree/, "only Ctrl-C stops it")
  await cancelled()
  assert.equal(isRunning(adding), false)
  assert.deepEqual([children(), registry()], [[], before])
  assertNothingLaunched()
})

// ---- A new name -------------------------------------------------------------------

test("the name of a local branch offers what the list does, without asking origin", async (t) => {
  const { scratch, git, source, tip, origin, connect, open, assertCheckout, children } = fixture(t)
  connect()
  const outside = scratch.path("outside")
  git("branch", "stale", tip)
  git("worktree", "add", "-q", outside, "stale")
  renameSync(outside, scratch.path("moved"))
  const { app, screen, waitFor, nameField, details, doesOnEnter, enter, seen, launched } = await open()
  await nameField()
  assert.equal(doesOnEnter(), "Explain what a branch's name can be")
  app.type("stale")
  assert.equal(doesOnEnter(), "Look up stale")
  await enter("stale", "↵ esc b back")
  assert.match(screen(), new RegExp(`Unavailable:\\s${outside}\n`))
  app.press("b")
  await waitFor("⚡ stale")
  await enter("fix/picker", "Existing local branch fix/picker")
  assert.deepEqual(details(), { Session: "Desk · fix-picker", Folder: join(source, "fix-picker"), Layout: LAYOUT,
    Branch: "fix/picker  Local branch", Commit: "AGE · fixture 1700000120" })
  assert.equal(doesOnEnter(), "Create a worktree of fix/picker with dev")
  app.press("escape")
  await waitFor("⚡ fix/picker")
  assert.deepEqual(children(), [])
  app.press("enter")
  await waitFor("Existing local branch")
  app.press("enter")
  await launched(join(source, "fix-picker"))
  assertCheckout(join(source, "fix-picker"), "fix/picker", tip)
  assert.deepEqual(origin.contacts(), [])
  assert.equal(seen("Checking starting point"), false, "that's announced only for a new branch")
})

test("a new branch is created only at the commit that was reviewed", async (t) => {
  const { source, git, main, commit, seed, bare, scratch, open, children, assertCheckout } = fixture(t)
  const { app, screen, waitFor, nameField, details, doesOnEnter, enter, launched, assertNothingLaunched } = await open()
  await nameField()
  await enter("fix/menu", "Checking starting point for fix/menu…") // however quick it is
  assert.equal(legendOf(screen()), CTRL_C_ONLY)
  await waitFor("New branch fix/menu")
  assert.deepEqual(details(), { Session: "Desk · fix-menu", Folder: join(source, "fix-menu"), Layout: LAYOUT,
    Branch: "fix/menu  No origin configured; creating a local branch.", Start: `main at ${main}` })
  assert.equal(doesOnEnter(), "Create branch fix/menu and its worktree with dev")
  app.press("escape")
  await waitFor("⚡ fix/menu")
  app.press("enter")
  await waitFor("New branch fix/menu")
  assert.deepEqual([git("branch", "--list", "fix/menu"), children()], ["", []])
  scratch.git("-C", seed, "push", "-q", bare, `${commit(seed)}:refs/heads/main`) // main moves on meanwhile
  app.press("enter")
  await launched(join(source, "fix-menu"))
  assertCheckout(join(source, "fix-menu"), "fix/menu", main)
  assertNothingLaunched()
})

test("a new name typed in the list is looked up and reviewed like one in the field, and Back returns to that text", async (t) => {
  const { source, git, main, origin, connect, open, children, assertCheckout } = fixture(t)
  connect()
  const { app, waitFor, list, highlighted, enter, seen, launched } = await open()
  await list()
  await enter("a..b", "'a..b' is not a valid branch name")
  app.press("escape")
  await waitFor("⚡ a..b")
  assert.equal(highlighted(), `${NEW} a..b | new branch`)
  assert.deepEqual(origin.contacts(), [])
  await enter("fix/menu", "New branch fix/menu")
  assert.ok(seen("Checking starting point for fix/menu…"))
  assert.equal(origin.contacts().length, 1)
  app.press("escape")
  await waitFor("⚡ fix/menu")
  assert.equal(highlighted(), `${NEW} fix/menu | new branch`)
  assert.deepEqual([git("branch", "--list", "fix/menu"), children()], ["", []])
  app.press("enter")
  await waitFor("New branch fix/menu")
  app.press("enter")
  await launched(join(source, "fix-menu"))
  assertCheckout(join(source, "fix-menu"), "fix/menu", main)
})

test("names Git doesn't take are explained, and stay in the field", async (t) => {
  const { origin, connect, open } = fixture(t)
  connect()
  const { app, waitFor, nameField, enter, cancelled } = await open()
  await nameField()
  await enter("a..b", "'a..b' is not a valid branch name")
  app.press("enter")
  await waitFor("⚡ a..b")
  await enter("", "'' is not a valid branch name")
  await cancelled()
  assert.deepEqual(origin.contacts(), [])
})

test("an unreachable origin leaves the choice to the user: Retry asks again, and takes the tip it has then", async (t) => {
  const { source, git, connect, publish, origin, open, children, assertCheckout } = fixture(t)
  connect()
  const cached = publish("topic")
  git("fetch", "-q", "origin")
  const fresh = publish("topic", cached)
  origin.mode("fail")
  const { app, screen, flat, waitFor, details, nameField, enter, launched } = await open()
  await nameField()
  const before = origin.contacts().length
  await enter("topic", "Failed attempt: 1")
  assert.ok(flat().includes(NO_CONTACT), screen())
  assert.match(screen(), /^↵ Retry \| Continue offline$/m)
  assert.equal(legendOf(screen()), "← → choose | esc back | ⌃ C cancel")
  assert.equal(origin.contacts().length, before + 1)
  app.press("enter")
  await waitFor("Failed attempt: 2")
  assert.match(screen(), /^↵ Retry \| Continue offline$/m)
  assert.equal(origin.contacts().length, before + 2)
  app.press("escape")
  await waitFor("⚡ topic")
  app.press("enter")
  await waitFor("Failed attempt: 1")
  origin.mode("serve")
  app.press("enter")
  await waitFor("New branch topic")
  assert.deepEqual([details().Branch, details().Start], ["topic  Create local tracking branch.", `origin/topic at ${fresh}`])
  assert.deepEqual([git("branch", "--list", "topic"), children()], ["", []])
  app.press("enter")
  await launched(join(source, "topic"))
  assertCheckout(join(source, "topic"), "topic", fresh)
  assert.equal(git("for-each-ref", "--format=%(upstream)", "refs/heads/topic"), "refs/remotes/origin/topic")
})

test("Continue offline keeps the last fetched commit, through a moving ref and another directory name", async (t) => {
  const { source, git, connect, publish, origin, originPath, open, assertCheckout } = fixture(t)
  connect()
  const cached = publish("topic")
  git("fetch", "-q", "origin")
  git("config", "--unset", "remote.origin.fetch") // so that the tracking note has something to say
  publish("topic", cached)
  origin.mode("fail")
  const { app, waitFor, details, nameField, enter, launched } = await open()
  await nameField()
  await enter("topic", "Continue offline")
  const contacts = origin.contacts().length
  app.press("down")
  app.press("enter")
  await waitFor("New branch topic")
  assert.equal(details().Start, `origin/topic (last fetched) at ${cached}`)
  assert.match(details().Branch!, /does not map this branch to its origin ref, so plain Git @\{upstream\} may not resolve\.$/)
  mkdirSync(join(source, "topic"))
  app.press("enter")
  await waitFor(directory("topic"))
  assert.match(details().Branch!, /does not map this branch to its origin ref, so plain Git @\{upstream\} may not resolve\.$/)
  git("fetch", "-q", originPath, "refs/heads/topic:refs/remotes/origin/topic")
  app.press("ctrl+u")
  app.type("review")
  app.press("enter")
  await launched(join(source, "review"))
  assertCheckout(join(source, "review"), "topic", cached)
  assert.equal(origin.contacts().length, contacts, "no further contact")
})

test("Ctrl-C stops the check of origin; other keys pressed meanwhile neither stop it nor confirm what it finds", async (t) => {
  const { scratch, git, connect, publish, origin, open, children } = fixture(t)
  connect()
  publish("topic")
  origin.mode("hold")
  const held = () => until("a held contact", () => origin.held())
  const first = await open()
  await first.nameField()
  await first.enter("topic", "Checking starting point for topic…")
  assert.equal(legendOf(first.screen()), CTRL_C_ONLY)
  await held()
  for (const key of ["escape", "enter", "enter"]) first.app.press(key)
  origin.mode("serve")
  await first.waitFor("New branch topic")
  assert.deepEqual([git("branch", "--list", "topic"), children()], ["", []])
  await first.cancelled()

  origin.mode("hold")
  rmSync(scratch.path("transport-held"))
  const second = await open()
  await second.nameField()
  const asked = Date.now()
  await second.enter("topic", "Checking starting point for topic…")
  const transport = await held()
  await second.cancelled()
  assert.ok(Date.now() - asked < 10_000, "Ctrl-C stopped it, not the time limit for origin")
  assert.equal(isRunning(transport), false)
  assert.deepEqual([git("branch", "--list", "topic"), children()], ["", []])
  assert.deepEqual(readdirSync(scratch.root).filter((name) => name.startsWith("rex-")), [])
  second.assertNothingLaunched()
})

test("a new branch whose commit lacks the source's directory leads back to the worktree chooser", async (t) => {
  const { git, main, working, connect, publish, open, children, registry } = fixture(t)
  const from = join(working(), "apps/cli")
  connect()
  const fresh = publish("elsewhere", main, { "apps/other/main": "the parent is there" })
  const before = registry()
  const { app, waitFor, nameField, details, enter, answers, cancelled } = await open({ from })
  await nameField()
  await enter("elsewhere", "New branch elsewhere")
  assert.equal(details().Start, `origin/elsewhere at ${fresh}`)
  app.press("enter")
  await waitFor("apps/cli is not a directory in the starting commit for elsewhere. No worktree created.")
  app.press("enter")
  await waitFor("Desk  atlas")
  assert.deepEqual([answers, git("branch", "--list", "elsewhere"), children(), registry()], [["back"], "", [], before])
  await cancelled()
})

test("a new branch where a session already runs needs a confirmed switch; Back lists the branch", async (t) => {
  const { source, open } = fixture(t)
  const checkout = join(source, "topic")
  const { app, waitFor, list, rows, highlighted, doesOnEnter, nameField, enter, switches, switched } = await open({ running: { "session:1": checkout } })
  await nameField()
  await enter("topic", "New branch topic")
  app.press("enter")
  await waitFor("Prepared topic")
  app.press("escape")
  await list()
  assert.equal(highlighted(), `${NEW} Enter branch name…`)
  assert.ok(rows().some((row) => row.startsWith("● topic |")), rows().join("\n"))
  assert.deepEqual(switches, [])
  app.press("enter")
  await waitFor(ASKS)
  await enter("topic", "Existing local branch topic")
  assert.equal(doesOnEnter(), "Switch to named 1")
  app.press("enter")
  const verify = await switched("session:1")
  await verify(new AbortController().signal)
})

// ---- A listing of Clone repo's ------------------------------------------------------

/** One round of Clone repo's branch step, on a container cloned from acme/widget. */
function cloned(t: Cleanup) {
  const at = fixture(t)
  const source = at.scratch.path("widget")
  const bare = at.scratch.clonedContainer("widget", ADDRESS)
  const flow = async (app: AppApi): Promise<TakenBranch> => {
    const listing = await gitWork(app, "Fetching…", (signal) =>
      listClonedBranches(source, ID, { baseName: "widget", roots: sessionRoots(app.snapshot.associations, app.snapshot.running), signal }))
    if (listing instanceof Refusal) return app.fail([listing.message])
    const repository = { scope: "clone", listing, source, baseName: "widget", presetId: "dev", repository: ID } as const
    const row = await app.show(createBranchList(app, repository))
    return typeof row === "string" ? row : takeBranch(app, repository, row)
  }
  return { ...at, source, bare, git: (...args: string[]) => at.scratch.git("-C", bare, ...args).trim(),
    open: (options: { running?: Record<string, string> } = {}) => at.open({ from: source, flow, ...options }) }
}

test("in a clone, a branch only origin has becomes a tracking branch, in another directory if its own is taken", async (t) => {
  const { source, git, publish, open, assertCheckout } = cloned(t)
  const fresh = publish("feature/login")
  mkdirSync(join(source, "feature-login"))
  const { app, waitFor, rows, enter, launched } = await open()
  await waitFor(LIST)
  assert.deepEqual(railOf(app), ["New clone", "✓ Folder", `…/${basename(source)}`, "✓ Layout", "dev", "✓ Name", "widget", "● Worktree", "main"])
  assert.match(app.screen().join("\n"), / Clone {5}github\.com\/acme\/widget$/m)
  assert.deepEqual(rows().map((row) => row.split(" | ")[0]), [`${CHECKOUT} main`, `${CHECKOUT} feature/login`], "no names to enter")
  app.type("zzz")
  assert.match(app.screen().join("\n"), / No matches$/m)
  app.press("enter")
  assert.deepEqual([rows(), enterOf(app)], [[], undefined], "Enter without a match chooses nothing")
  await enter("feature/login", directory("feature-login"))
  assert.equal(git("branch", "--list", "feature/login"), "")
  app.press("ctrl+u")
  app.type("login checkout")
  app.press("enter")
  const snapshot = await launched(join(source, "login checkout"), source)
  assert.equal(snapshot.cloneRepository, ID)
  assertCheckout(join(source, "login checkout"), "feature/login", fresh)
  assert.equal(git("for-each-ref", "--format=%(upstream)", "refs/heads/feature/login"), "refs/remotes/origin/feature/login")
})

test("in a clone, a local branch keeps its tip, and one that changed kind since the listing is refused", async (t) => {
  const { source, git, main, publish, open, assertCheckout } = cloned(t)
  publish("review")
  const stale = await open()
  await stale.waitFor(LIST)
  git("branch", "--no-track", "review", main) // was origin's only
  await stale.enter("review", "Branch changed since selection: review is now local")
  stale.app.press("escape")
  assert.equal(await stale.exit, 1)
  const { app, waitFor, details, launched } = await open()
  await waitFor(LIST)
  app.type("review")
  assert.equal(details().Branch, "review  Local tip differs from origin/review; keeping local branch as-is")
  app.press("enter")
  await launched(join(source, "review"), source)
  assertCheckout(join(source, "review"), "review", main)
})

test("in a clone, a switch checks origin's address again", async (t) => {
  const { source, git, open } = cloned(t)
  const main = join(source, "main")
  git("worktree", "add", "-q", main, "main")
  const { app, waitFor, doesOnEnter, switched } = await open({ running: { "session:1": main } })
  await waitFor(LIST)
  assert.equal(doesOnEnter(), "Switch to named 1")
  app.press("enter")
  const verify = await switched("session:1")
  await verify(new AbortController().signal)
  git("config", "remote.origin.url", "git@github.com:other/widget.git")
  await assert.rejects(verify(new AbortController().signal), { name: "Refusal", message: /other\/widget/ })
})

test("in a clone, Ctrl-C during the creation stops Git too", async (t) => {
  const { scratch, source, git, open } = cloned(t)
  scratch.interceptGit(`case " $* " in *' worktree add '*) echo $$ >"$TMPDIR/adding"; exec sleep 60 ;; esac\nexec "$real_git" "$@"`)
  const { waitFor, enter, cancelled } = await open()
  await waitFor(LIST)
  await enter("main", "Preparing worktree for main…")
  const adding = await until("Git", () => existsSync(scratch.path("adding")) && Number(readFileSync(scratch.path("adding"), "utf8")))
  await cancelled()
  assert.equal(isRunning(adding), false)
  assert.equal(existsSync(join(source, "main")), false)
  assert.equal(git("worktree", "list", "--porcelain").match(/^worktree /gm)?.length, 1)
})

test("in a clone, a failed refresh and an unusual fetch mapping are pointed out", async (t) => {
  const { source, git, publish, origin, open } = cloned(t)
  publish("login")
  git("fetch", "-q", "origin")
  git("config", "--unset", "remote.origin.fetch")
  origin.mode("fail")
  mkdirSync(join(source, "login"))
  const { app, screen, waitFor, details, cancelled } = await open()
  await waitFor(LIST)
  const lines = screen().split("\n").map((line) => line.slice(28).trim())
  assert.ok(lines.some((line) => /^Fetch from origin failed: fixture authentication refused/.test(line)), screen())
  assert.match(lines.join(" "), /Showing local branches and last known \(cached\) origin refs\./)
  app.type("login")
  assert.match(details().Branch!, /^login {2}Last known \(cached\) origin\/login · Create local tracking branch/)
  assert.match(details().Branch!, /does not map this branch to its origin ref, so plain Git @\{upstream\} may not resolve\.$/)
  app.press("enter")
  await waitFor(directory("login"))
  assert.match(details().Branch!, /does not map this branch to its origin ref, so plain Git @\{upstream\} may not resolve\.$/)
  await cancelled()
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
  assert.ok(rows().includes(`${CHECKOUT} fix/café '$HOME | AGE`), rows().join("\n"))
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
