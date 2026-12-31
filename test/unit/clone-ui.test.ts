// Clone repo's screens in the launcher: the real controller, home, folder screen and Git, with a stand-in rex that only
// lists sessions. The launch and switch features are replaced by recorders. GitHub's addresses reach only a local bare
// repository, through a transport that logs each contact; Git is allowed no other protocol than it and local files.
// Covers B23 (the steps and Back, as docs/briefs/columns/6-clone-form.md has them), B24 and B25 as the screens use them, B26
// and B27 (what is asked to launch), B28 (the announcement, a failure, Ctrl-C), B29 (the refresh, the branch taken unasked),
// B30-B32 (back to which screen, what is launched) and B33 (what stays on disk). The form's own cases are in
// clone-form.test.ts, the folder screen's in folders-ui.test.ts, the repository's side in clone-repository.test.ts and
// git-origin.test.ts, the branch screens' in branches-ui.test.ts.
import assert from "node:assert/strict"
import fs, {
  chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, rmdirSync, statSync, writeFileSync,
} from "node:fs"
import { syncBuiltinESMExports } from "node:module"
import { basename, dirname, join } from "node:path"
import { test } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { createTestApp } from "tui"
import type { AppApi } from "../../src/app/api.ts"
import { createController } from "../../src/app/controller.ts"
import type { LaunchRequest } from "../../src/app/hooks/launch.ts"
import type { SwitchRequest } from "../../src/app/hooks/switch.ts"
import { ORIGIN_FETCH, verifiedBare } from "../../src/clone/repository.ts"
import { verifySelectedCheckout } from "../../src/git/worktree-create.ts"
import type { Association, Preset } from "../../src/types.ts"
import { ScratchGit, isRunning, waitFor as until } from "../support/git-fixture.ts"
import type { Cleanup } from "../support/git-fixture.ts"
import { frontOf } from "../support/sheet.ts"
import {
  clickRail, detailsOf, enterOf, folderOf, formOf, highlightedIn, markedIn, railOf, rowsOf, settle,
} from "../support/screen.ts"

const HOST = "session:host"
const ID = "acme/widget"
const SSH = "git@github.com:acme/widget.git"
const HTTPS = "https://github.com/acme/widget.git"
const CLONING = `Cloning ${SSH}`
const FETCHING = `Fetching ${ID} from origin… (up to 10 seconds)`
const EXISTS = "Repository already exists"
/** What tells the screens apart: the form's title, the folder screen's step in the rail, and what the branch list asks. */
const [FORM, FOLDER, BRANCHES] = ["Clone from GitHub", "●  Folder", "Which branch?"]
const TABS = [{ layout: {} }]
/** A base directory that's there would be searched for folders, too: "/" all over this computer. */
const PRESETS: Record<string, Preset> = {
  code: { label: "Workspace", tabs: TABS }, dev: { base_dir: "/nowhere", tabs: TABS }, plain: { tabs: TABS },
}

/** acme/widget on "GitHub", with one commit on main, and a home whose ~/code is empty. */
function fixture(t: Cleanup) {
  const scratch = ScratchGit.create(t)
  scratch.env.GIT_SSH_COMMAND = "/usr/bin/false"
  scratch.install(t)
  const seed = scratch.init("seed")
  const main = scratch.commit(seed, "seed", { readme: "hello\n" })
  const remote = scratch.path("remote.git")
  scratch.git("clone", "-q", "--bare", "--", seed, remote)
  const origin = scratch.hostedOrigin(remote, SSH, HTTPS)
  const code = join(scratch.home, "code")
  mkdirSync(code)
  const destination = join(code, "widget")

  interface Options {
    presets?: Record<string, Preset>
    /** Running sessions with a recorded root, by ID. */
    running?: Record<string, string>
    /** What the launch does: end the launcher, or return because the user went back from a refusal. */
    launch?: "ends" | "back"
    home?: string
  }

  /** Open the launcher on home. */
  async function open({ presets = PRESETS, running = {}, launch = "ends", home = scratch.home }: Options = {}) {
    writeFileSync(scratch.path("list.json"), JSON.stringify({
      sessions: [HOST, "session:other", ...Object.keys(running)].map((session_id) => ({ session_id, label: "unrelated" })),
    }))
    writeFileSync(scratch.path("calls"), "")
    scratch.command("zoxide", "#!/bin/sh\nexit 1\n") // never the user's, on the way through the folder screen
    scratch.command("rex", `#!/bin/sh\nshift 5\necho "$*" >>"$TMPDIR/calls"\ncat "$TMPDIR/list.json"\n`)
    const state = JSON.stringify({ version: 1, entries: [], sessions: Object.fromEntries(Object.entries(running).map(
      ([id, root]): [string, Association] => [id, { root, preset_id: "dev", origin: { kind: "project", project_id: "other" } }])) })
    writeFileSync(scratch.path("mru.json"), state)

    const launches: LaunchRequest[] = []
    const switches: SwitchRequest[] = []
    const controller = createController({
      env: process.env, home, rex: { server: "unix:///x", client: "client:1", bin: join(scratch.bin, "rex") },
      definitions: { version: 1, presets, projects: {} },
      state: { path: scratch.path("mru.json") }, jobs: { dir: scratch.path("jobs"), argv0: [] },
      hostSession: HOST,
    }, { hooks: {
      launch: async (app: AppApi, request) => (launches.push(request), launch === "back" ? "back" : app.exit()),
      switchToRunning: (_app, request) => (switches.push(request), new Promise<never>(() => {})),
    } })
    const exit = controller.run()
    const app = createTestApp({ view: controller.view, keys: controller.keys, mouse: true, columns: 200, rows: 40 })
    const screen = () => frontOf(app).map((line) => line.trimEnd()).join("\n")
    /** The screen as one line, for texts that wrap. */
    const flat = () => frontOf(app).map((line) => line.trim()).filter(Boolean).join(" ")
    const waitFor = async (what: string) => {
      const deadline = Date.now() + 20_000 // a hang detector
      while (!flat().includes(what)) {
        if (Date.now() > deadline) throw new Error(`never shown: ${what}\n${screen()}`)
        await sleep(5)
      }
    }
    const ui = {
      app, screen, flat, waitFor, exit, launches, switches,
      /** The highlighted row of the folder screen, and of the branch list, with what's beside it there. */
      highlighted: () => markedIn(app),
      branch: () => highlightedIn(app)?.slice(2),
      folder: () => folderOf(app),
      form: () => formOf(app),
      legend: () => screen().trimEnd().split("\n").at(-1)?.trim(),
      retype(text: string) {
        app.press("ctrl+u")
        app.type(text)
      },
      async press(key: string, expected: string) {
        app.press(key)
        await waitFor(expected)
        settle(app)
      },
      /** Replace the field's text and press Enter. */
      async enter(text: string, expected: string) {
        ui.retype(text)
        await ui.press("enter", expected)
      },
      /** Through the form, with the suggested name and layout, to the folder screen, which suggests ~/code/widget. */
      async toFolder(address = ID) {
        await ui.press("alt+g", FORM)
        await ui.enter(address, FOLDER)
      },
      async ended(code: number) {
        assert.equal(await Promise.race([exit, sleep(20_000, "still open", { ref: false })]), code, screen()) // a hang detector
      },
      async cancelled() {
        app.press("ctrl+c")
        await ui.ended(0)
      },
      /** Nothing was asked of Rex but the opening list, and no history was written. */
      assertNothingLaunched() {
        assert.deepEqual([launches, switches], [[], []])
        assert.equal(readFileSync(scratch.path("calls"), "utf8"), "api call session.list\n")
        assert.equal(readFileSync(scratch.path("mru.json"), "utf8"), state)
      },
    }
    await waitFor("running  session:other")
    return ui
  }

  /**
   * Every git fetch waits from now on, which leaves time to look at a new clone and to change what the refresh meets.
   * `reached` waits for one and returns its process; `go` lets it continue, and later ones pass.
   */
  function holdRefresh() {
    const [gate, reached] = [scratch.path("hold-fetch"), scratch.path("fetching")]
    rmSync(reached, { force: true })
    writeFileSync(gate, "")
    scratch.interceptGit(`case " $* " in *' fetch '*)
  echo $$ >'${reached}'
  n=0; while [ -e '${gate}' ] && [ $((n += 1)) -le 1200 ]; do sleep 0.05; done ;; # not for good, if the test is gone
esac
exec "$real_git" "$@"`)
    return {
      reached: () => until("the refresh", () => existsSync(reached) && Number(readFileSync(reached, "utf8"))),
      go: () => rmSync(gate),
    }
  }

  return {
    scratch, main, origin, code, destination, open, holdRefresh,
    /** Put a new commit on origin's branch, and return it. */
    publish(branch: string) {
      const published = scratch.commit(seed, `for ${branch}`)
      scratch.git("-C", seed, "push", "-q", remote, `+HEAD:refs/heads/${branch}`)
      return published
    },
    /** Git's answer from the clone, which is at `destination` by default. */
    git: (...args: string[]) => scratch.git("-C", destination, ...args).trim(),
    checkouts: () => scratch.git("-C", destination, "worktree", "list", "--porcelain").match(/^worktree .*/gm)!
      .map((line) => line.slice("worktree ".length)),
  }
}

/** What the draft came to, as the launch is asked for it. */
const request = (sourceDir: string, baseName: string, presetId = "code") =>
  ({ kind: "adhoc", heading: `Couldn't launch from ${sourceDir} with layout ${presetId}.`, presetId, sourceDir, baseName })

/** The one launch, which must be in a checkout of `source`; and that this is where it launches now. */
async function assertLaunched(launches: LaunchRequest[], expected: ReturnType<typeof request>, target: string) {
  assert.equal(launches.length, 1)
  const { destination, ...launch } = launches[0]!
  assert.deepEqual(launch, expected)
  assert.ok(destination?.kind === "checkout")
  const verified = await verifySelectedCheckout(expected.sourceDir, destination.snapshot, { verifyBare: verifiedBare })
  assert.equal(verified.target, target)
}

// ---- The draft --------------------------------------------------------------------

test("Back returns to the form and the folder as they were left; another repository starts over with the folder only", async (t) => {
  const { scratch, code, origin, open } = fixture(t)
  mkdirSync(join(scratch.home, "work"))
  const { app, form, folder, highlighted, legend, press, enter, cancelled, assertNothingLaunched } = await open()
  await press("alt+g", FORM)
  const LAYOUTS = ["Layout | 1 tab, 1 pane", "dev | plain | Workspace"]
  assert.deepEqual(form(), ["Repository", "▎github.com/owner/repo", ...LAYOUTS, "Session name", "the repository's"])
  app.type(HTTPS)
  app.press("tab")
  app.type("plain")
  app.press("tab")
  await enter("  My review ", FOLDER)
  assert.deepEqual([folder(), highlighted()], ["~/code/", "Clone into ~/code/widget"])
  assert.deepEqual(railOf(app).slice(0, 9),
    ["New clone", "✓ Repository", ID, "✓ Layout", "plain", "✓ Name", "My review", "● Folder", "○ Worktree"])
  assert.match(legend()!, /Clone into ~\/code\/widget as My review with plain /)
  app.type("~/work/other")
  assert.equal(highlighted(), "Clone into ~/work/other")

  await press("escape", FORM)
  assert.deepEqual(form().slice(1), ["github.com/acme/widget.git", ...LAYOUTS, "Session name | ✓ free", "▎My review"])
  await enter("Another", FOLDER)
  assert.deepEqual([folder(), highlighted()], ["~/work/other", "Clone into ~/work/other"])
  assert.match(legend()!, / as Another with plain /)

  await press("escape", FORM)
  app.press("tab")
  await enter(SSH, FOLDER) // the same repository
  assert.deepEqual([folder(), highlighted()], ["~/work/other", "Clone into ~/work/other"])

  await press("escape", FORM)
  await enter("acme/gadget", FOLDER)
  assert.deepEqual([folder(), highlighted()], ["~/code/", "Clone into ~/code/gadget"])
  assert.match(legend()!, / as Another with plain /, "the name was the user's own, and the layout isn't the repository's")

  await press("escape", FORM)
  await press("escape", "running  session:other")
  await press("alt+g", FORM) // starts over
  assert.deepEqual([form()[1], form()[5]], ["▎github.com/owner/repo", "the repository's"])
  await cancelled()
  assert.deepEqual([origin.contacts(), readdirSync(code), readdirSync(join(scratch.home, "work"))], [[], [], []])
  assertNothingLaunched()
})

test("the layout is the one chosen before on home, else the one whose ID is exactly code, else the first", async (t) => {
  const { scratch, open } = fixture(t)
  const lookalikes = { '"code"': { tabs: TABS }, Code: { label: "Alpha", tabs: TABS }, "code ": { label: "Beta", tabs: TABS } }
  const presets = { ...lookalikes, ...PRESETS, dev: { base_dir: scratch.home, tabs: TABS } }
  const browsed = await open({ presets })
  browsed.app.type("dev")
  await browsed.waitFor("Choose a folder for dev")
  await browsed.press("enter", FOLDER)
  await browsed.press("alt+g", FORM)
  assert.equal(detailsOf(browsed.app).Layout, "dev  1 tab, 1 pane")
  await browsed.enter(ID, FOLDER)
  assert.equal(enterOf(browsed.app), "Clone into ~/code/widget with dev")
  await browsed.press("escape", FORM)
  await browsed.press("escape", "New session")
  await browsed.cancelled()

  for (const [defined, layout] of [[presets, "Workspace (code)"], [lookalikes, '"code"']] as const) {
    const { app, press, cancelled } = await open({ presets: defined })
    await press("alt+g", FORM)
    assert.equal(detailsOf(app).Layout, `${layout}  1 tab, 1 pane`)
    await cancelled()
  }
})

test("an address that isn't GitHub's, or no layout at all, goes no further than the form", async (t) => {
  const { code, origin, open } = fixture(t)
  const { form, press, enter, cancelled, assertNothingLaunched } = await open()
  await press("alt+g", FORM)
  await enter("https://other.invalid/acme/widget", "Enter a GitHub.com HTTPS or SSH clone address, or owner/repo.")
  assert.deepEqual(form().slice(0, 2), ["Repository | Not a GitHub address", "▎github.com/https://other.invalid/acme/widget"])
  await cancelled()
  assertNothingLaunched()

  const none = await open({ presets: {} })
  await none.press("alt+g", FORM)
  assert.ok(none.flat().includes("No layouts are defined. Clone from GitHub needs a layout to launch."))
  await none.enter(ID, "●  Layout")
  assert.match(none.screen(), new RegExp(FORM))
  await none.cancelled()
  assert.deepEqual([origin.contacts(), readdirSync(code)], [[], []])
})

test("a click on a step that's done goes back to it, or to its field, from the folders and from the branches", async (t) => {
  const { publish, open } = fixture(t)
  publish("topic")
  const { app, form, waitFor, press, folder, highlighted, toFolder, cancelled } = await open()
  await toFolder()
  clickRail(app, "Name")
  await waitFor(FORM)
  app.type("-2")
  assert.equal(form()[5], "▎widget-2")
  await press("enter", FOLDER)
  clickRail(app, "acme/widget")
  await waitFor(FORM)
  assert.equal(form()[1], "▎github.com/acme/widget")
  await press("enter", FOLDER)
  app.type("again")
  await press("enter", BRANCHES)
  clickRail(app, "Layout")
  await waitFor(FORM)
  assert.equal(form()[3], "▎dev | plain | Workspace")
  app.press("right")
  await press("enter", FOLDER)
  assert.deepEqual([folder(), highlighted(), enterOf(app)], ["~/code/again", "again", "Use the one in ~/code/again as widget-2 with dev"])
  await press("enter", EXISTS)
  await cancelled()
})

test("a click on the folder's step in the branch list goes back to it", async (t) => {
  const { publish, open } = fixture(t)
  publish("topic")
  const { app, waitFor, press, highlighted, toFolder, cancelled } = await open()
  await toFolder()
  await press("enter", BRANCHES)
  clickRail(app, "~/code/widget")
  await waitFor(FOLDER)
  assert.equal(highlighted(), "widget")
  await cancelled()
})

test("without a rail, the top line has what's decided so far, and the session's name only if it isn't the repository's", async (t) => {
  const { open } = fixture(t)
  const { app, press, toFolder, waitFor, cancelled } = await open()
  await toFolder()
  app.resize(100, 40)
  const top = () => app.screen()[1]!.trim().split(/ {3,}/).at(-1)
  assert.equal(top(), "acme/widget › Workspace › Folder")
  await press("escape", FORM)
  assert.equal(app.screen()[1]!.trim(), "SE/SESSION/IST", "the form says it all itself")
  app.press("up")
  app.type("-2")
  await press("enter", "› Folder")
  assert.equal(top(), "acme/widget › Workspace › widget-2 › Folder")
  const at = app.find("widget-2 ›")!
  app.click(at.x, at.y)
  await waitFor(FORM)
  assert.match(app.screen().find((line) => line.includes("▎"))!, /▎ widget-2/)
  await cancelled()
})

// ---- An occupied destination ----------------------------------------------------------

test("a destination that's something else is explained and left alone, and another one can be named", async (t) => {
  const { scratch, code, destination, origin, open } = fixture(t)
  scratch.git("init", "-q", "--bare", destination)
  scratch.git("-C", destination, "remote", "add", "origin", "git@github.com:others/widget.git")
  const config = readFileSync(join(destination, "config"))
  const { app, folder, highlighted, flat, screen, press, enter, toFolder, cancelled, assertNothingLaunched } = await open()
  await toFolder()
  assert.equal(highlighted(), "widget")
  assert.match(screen(), /widget +already there/)
  await press("enter", "↵ esc b back")
  assert.ok(flat().includes(
    "Requested acme/widget, but the destination origin identifies others/widget. Choose another destination."), flat())
  await press("enter", FOLDER)
  assert.equal(highlighted(), "widget")
  app.type("other")
  assert.equal(highlighted(), "Clone into ~/code/other")
  await press("escape", FORM)
  writeFileSync(join(code, "gadget"), "")
  await enter("acme/gadget", FOLDER)
  await press("enter", `Destination is occupied and is not a repository directory: ${join(code, "gadget")}`)
  await press("escape", FOLDER)
  assert.equal(folder(), "~/code/")
  await cancelled()
  assert.deepEqual(readFileSync(join(destination, "config")), config)
  assert.deepEqual([origin.contacts(), readdirSync(code).sort()], [[], ["gadget", "widget"]])
  assertNothingLaunched()
})

test("a repository that's already there is launched in only by choice: in its own directory, under the plain name", async (t) => {
  const { scratch, destination, origin, open, checkouts } = fixture(t)
  const bare = scratch.clonedContainer("home/code/widget", HTTPS)
  scratch.addCheckout(bare, "elsewhere", "topic", { start: "main" })
  const [config, contacts, registered] = [readFileSync(join(bare, "config")), origin.contacts(), checkouts()]
  const { app, screen, folder, highlighted, legend, launches, press, toFolder, cancelled } = await open({ launch: "back" })
  await toFolder(SSH)
  assert.equal(enterOf(app), "Use the one in ~/code/widget with Workspace")
  await press("enter", EXISTS)
  assert.match(screen(), new RegExp(`^${EXISTS}\n\n${destination}$`, "m"))
  assert.match(screen(), /^↵ Use this folder \| Go back$/m)
  assert.equal(legend(), "← → choose | esc back | ⌃ C cancel")
  await press("escape", FOLDER)
  await press("enter", EXISTS)
  app.press("down")
  assert.match(screen(), /^Use this folder \| ↵ Go back$/m)
  await press("enter", FOLDER)
  assert.equal(highlighted(), "widget")
  assert.deepEqual(launches, [])

  app.type("wid")
  await press("enter", EXISTS)
  await press("enter", FOLDER) // the launch was refused, and the user went back
  assert.deepEqual(launches, [{ ...request(destination, "widget"), repository: ID }])
  assert.deepEqual([folder(), highlighted()], ["~/code/wid", "widget"])
  app.press("ctrl+u")
  app.input("\x1b[200~~/code//widget/\x1b[201~")
  await press("enter", EXISTS)
  assert.match(screen(), new RegExp(`^${destination}$`, "m"))
  await press("escape", FOLDER)
  assert.equal(folder(), "~/code/widget/")
  await cancelled()
  assert.deepEqual([origin.contacts(), checkouts()], [contacts, registered], "no refresh, no new checkout")
  assert.deepEqual(readFileSync(join(bare, "config")), config)
})

// ---- A new clone ------------------------------------------------------------------------

test("a new clone's only branch is launched in its new checkout, without another question", async (t) => {
  const { scratch, main, origin, code, open, holdRefresh } = fixture(t)
  const refresh = holdRefresh()
  rmdirSync(code) // the clone makes it
  const source = join(code, "my widget")
  const { app, screen, legend, press, retype, waitFor, launches, ended } = await open()
  await press("alt+g", FORM)
  app.type(HTTPS)
  app.press("tab")
  app.type("dev")
  app.press("tab")
  retype(" Review ")
  await press("enter", FOLDER)
  app.type("my widget")
  await waitFor("Clone into ~/code/my widget")
  assert.deepEqual([origin.contacts(), existsSync(code)], [[], false])
  origin.mode("hold")
  app.press("enter")
  await waitFor(CLONING)
  assert.equal(legend(), "⌃ C cancel")
  assert.equal(existsSync(source), false)
  origin.mode("serve")
  await refresh.reached()
  await waitFor(FETCHING)
  assert.equal(legend(), "⌃ C cancel")
  assert.deepEqual(readdirSync(source).sort(), [".bare", ".git"])
  assert.equal(readFileSync(join(source, ".git"), "utf8"), "gitdir: ./.bare\n")
  refresh.go()
  await ended(0)
  assert.doesNotMatch(screen(), /Which branch/)
  await assertLaunched(launches, request(source, "Review", "dev"), join(source, "main"))
  const git = (...args: string[]) => scratch.git("-C", join(source, "main"), ...args).trim()
  assert.deepEqual([git("symbolic-ref", "HEAD"), git("rev-parse", "HEAD")], ["refs/heads/main", main])
  assert.equal(git("config", "--get-all", "remote.origin.fetch"), ORIGIN_FETCH)
  assert.deepEqual(origin.contacts(), [SSH, SSH], "the clone and the refresh, both over SSH")
})

test("several branches are listed, and Back from the list or the launch leads to a repository that now exists", async (t) => {
  const { scratch, destination, checkouts, publish, origin, open } = fixture(t)
  const topic = publish("feature/login")
  const { app, folder, highlighted, branch, legend, press, waitFor, enter, toFolder, launches, cancelled } = await open({ launch: "back" })
  await toFolder()
  await press("enter", FETCHING) // however quick it is
  assert.equal(legend(), "⌃ C cancel")
  await waitFor(BRANCHES)
  assert.deepEqual(railOf(app), ["New clone", "✓ Repository", ID, "✓ Layout", "Workspace", "✓ Name", "widget", "✓ Folder", "~/code/widget",
    "● Worktree", "main"])
  const { Clone, Session, Folder } = detailsOf(app)
  assert.deepEqual([Clone, Session, Folder], ["github.com/acme/widget", "widget · main", "~/code/widget/main"])
  assert.equal(enterOf(app), "Create a worktree of main with Workspace")
  await press("escape", FOLDER)
  assert.deepEqual([folder(), highlighted()], ["~/code/", "widget"])
  assert.deepEqual(checkouts(), [join(destination, ".bare")], "the clone stays, without a checkout")
  await press("enter", EXISTS)
  await press("escape", FOLDER)

  const other = join(dirname(destination), "again")
  await enter("again", BRANCHES)
  app.type("feature/login")
  assert.match(branch()!, /^feature\/login /)
  await press("enter", FOLDER) // the launch was refused, and the user went back
  await assertLaunched(launches, request(other, "widget"), join(other, "feature-login"))
  assert.deepEqual([folder(), highlighted()], ["~/code/again", "again"])
  app.press("enter")
  await waitFor(EXISTS)
  await cancelled()
  assert.equal(scratch.git("-C", join(other, "feature-login"), "rev-parse", "HEAD").trim(), topic)
  assert.equal(origin.contacts().length, 4, "two clones, each with a refresh")
})

test("a branch that can't be used is explained; then the branches are refreshed, with it still highlighted", async (t) => {
  const { scratch, destination, publish, git, open, holdRefresh } = fixture(t)
  const refresh = holdRefresh()
  publish("one")
  publish("two")
  const { app, flat, branch, press, waitFor, toFolder, ended, assertNothingLaunched } = await open()
  await toFolder()
  app.press("enter")
  await refresh.reached()
  git("worktree", "add", "-q", "--lock", scratch.path("registered"), "two")
  renameSync(scratch.path("registered"), scratch.path("moved"))
  refresh.go()
  await waitFor(BRANCHES)
  app.type("two")
  assert.match(branch()!, /^two .*✕$/)
  await press("enter", "↵ esc b back")
  assert.ok(flat().includes(scratch.path("registered")), flat())
  publish("three")
  await press("escape", BRANCHES)
  assert.match(branch()!, /^two /)
  assert.ok(rowsOf(app).some((row) => / three /.test(row)), "asked origin again")

  await press("enter", "↵ esc b back")
  git("remote", "set-url", "origin", "git@github.com:other/widget.git")
  await press("escape", `Couldn't list branches of ${destination}.`)
  assert.ok(flat().includes("Requested acme/widget, but the destination origin identifies other/widget."), flat())
  app.press("escape")
  await ended(1)
  assertNothingLaunched()
})

test("after a failed refresh even an only branch is shown, with the reason", async (t) => {
  const { destination, origin, open, holdRefresh } = fixture(t)
  const refresh = holdRefresh()
  const { app, flat, branch, waitFor, toFolder, launches, ended } = await open()
  await toFolder()
  app.press("enter")
  await refresh.reached()
  origin.mode("fail")
  refresh.go()
  await waitFor(BRANCHES)
  assert.match(flat(), /Fetch from origin failed: fixture authentication refused.* Showing local branches and last known .*\(cached\) origin refs\./)
  assert.match(branch()!, /^main /)
  assert.deepEqual(launches, [])
  app.press("enter")
  await ended(0)
  await assertLaunched(launches, request(destination, "widget"), join(destination, "main"))
})

test("an only branch's taken directory can be corrected, or given up for another destination", async (t) => {
  const { destination, checkouts, open, holdRefresh } = fixture(t)
  const taken = async (ui: Awaited<ReturnType<typeof open>>, source: string, refresh: ReturnType<typeof holdRefresh>) => {
    ui.app.press("enter")
    await refresh.reached()
    mkdirSync(join(source, "main"))
    refresh.go()
    await ui.waitFor(`Path already exists: ${join(source, "main")}`)
  }
  const ui = await open()
  await ui.toFolder()
  await taken(ui, destination, holdRefresh())
  await ui.press("escape", FOLDER)
  assert.deepEqual(checkouts(), [join(destination, ".bare")])

  const other = join(dirname(destination), "again")
  ui.app.type("again")
  await taken(ui, other, holdRefresh())
  ui.retype("mine")
  ui.app.press("enter")
  await ui.ended(0)
  await assertLaunched(ui.launches, request(other, "widget"), join(other, "mine"))
})

test("a session that already runs in the only branch's new checkout is switched to only if that's confirmed", async (t) => {
  const { destination, checkouts, open } = fixture(t)
  const again = join(dirname(destination), "again")
  const { app, highlighted, press, enter, toFolder, launches, switches } = await open({
    running: { "session:1": join(destination, "main"), "session:2": join(again, "main") },
  })
  await toFolder()
  await press("enter", "Prepared main, where a session already runs")
  assert.deepEqual([detailsOf(app).Folder, detailsOf(app).Session], ["~/code/widget/main", "unrelated  ● running  session:1"])
  await press("escape", FOLDER)
  assert.equal(highlighted(), "widget")
  assert.deepEqual(checkouts(), [join(destination, ".bare"), join(destination, "main")], "the checkout stays")
  assert.deepEqual(switches, [])
  await enter("again", "Prepared main, where a session already runs")
  app.press("enter")
  await until("the switch", () => switches.length > 0)
  assert.deepEqual([switches.map(({ sessionId }) => sessionId), launches], [["session:2"], []])
})

test("an only branch that got a checkout meanwhile is used there; a session known to run in it is switched to at once", async (t) => {
  const { scratch, destination, git, checkouts, open, holdRefresh } = fixture(t)
  const refresh = holdRefresh()
  const outside = scratch.path("outside")
  const { app, toFolder, launches, switches } = await open({ running: { "session:1": outside } })
  await toFolder()
  app.press("enter")
  await refresh.reached()
  git("worktree", "add", "-q", outside, "main")
  refresh.go()
  await until("the switch", () => switches.length > 0)
  assert.deepEqual([switches.map(({ sessionId }) => sessionId), launches], [["session:1"], []])
  await switches[0]!.verify!(new AbortController().signal)
  assert.deepEqual(checkouts(), [join(destination, ".bare"), outside])
})

// ---- A clone that fails or is cancelled -----------------------------------------------------

test("a failed clone says why and where to look, leaves nothing, and ends the launcher", async (t) => {
  const { code, origin, open } = fixture(t)
  origin.mode("fail")
  const { app, flat, legend, press, toFolder, ended, assertNothingLaunched } = await open()
  await toFolder()
  await press("enter", `Couldn't clone ${SSH}.`)
  assert.equal(legend(), "↵ esc dismiss")
  assert.match(flat(), new RegExp(`Couldn't clone ${SSH}\\. Couldn't clone acme/widget from github\\.com: .*` +
    "fixture authentication refused.* For access or host verification errors, check your GitHub SSH setup outside the launcher\\."))
  assert.deepEqual(readdirSync(code), [])
  app.press("escape")
  await ended(1)
  assertNothingLaunched()
})

test("only Ctrl-C cancels a clone; the launcher closes once the transport and the unfinished clone are gone", async (t) => {
  const { code, origin, open } = fixture(t)
  mkdirSync(join(code, ".rex-clone-other")) // another launcher's
  origin.mode("hold")
  const { app, flat, toFolder, cancelled, assertNothingLaunched } = await open()
  await toFolder()
  app.press("enter")
  const transport = await until("a held transport", () => origin.held())
  assert.ok(flat().includes(CLONING), "it's announced at once")
  assert.equal(readdirSync(code).length, 2)
  app.press("escape")
  app.press("enter")
  await sleep(20)
  assert.ok(flat().includes(CLONING), flat())
  assert.ok(isRunning(transport))
  await cancelled()
  assert.equal(isRunning(transport), false)
  assert.deepEqual(readdirSync(code), [".rex-clone-other"])
  assertNothingLaunched()
})

test("Ctrl-C during the refresh stops Git and keeps the finished clone", async (t) => {
  const { destination, checkouts, open, holdRefresh } = fixture(t)
  const refresh = holdRefresh()
  const { app, toFolder, waitFor, cancelled, assertNothingLaunched } = await open()
  await toFolder()
  app.press("enter")
  const fetching = await refresh.reached()
  const asked = Date.now()
  await waitFor(FETCHING)
  await cancelled()
  assert.ok(Date.now() - asked < 10_000, "Ctrl-C stopped it, not the time limit for origin")
  assert.equal(isRunning(fetching), false)
  assert.deepEqual(checkouts(), [join(destination, ".bare")])
  assertNothingLaunched()

  const later = await open()
  await later.toFolder()
  await later.press("enter", EXISTS)
  await later.cancelled()
})

test("a temporary clone that can't be removed is named, whether the clone was cancelled or finished", async (t) => {
  const { scratch, code, destination, origin, open } = fixture(t)
  /** Put something in the held clone's staging directory that the launcher can't remove. */
  const spoil = (existing: string[]) => {
    const [name] = readdirSync(code).filter((entry) => !existing.includes(entry))
    const stuck = join(code, name!, "stuck")
    mkdirSync(stuck)
    writeFileSync(join(stuck, "file"), "")
    chmodSync(stuck, 0o500)
    scratch.beforeRemoval(() => chmodSync(stuck, 0o700))
    return dirname(stuck)
  }
  const LEFT = "Couldn't remove the temporary clone."
  origin.mode("hold")
  const cancelled = await open()
  await cancelled.toFolder()
  await cancelled.press("enter", CLONING)
  await until("a held transport", () => origin.held())
  const first = spoil([])
  await cancelled.press("ctrl+c", LEFT)
  assert.ok(cancelled.flat().includes("The clone was cancelled."), cancelled.flat())
  assert.ok(cancelled.flat().includes(first), cancelled.flat())
  assert.doesNotMatch(cancelled.flat(), /Couldn't clone/)
  cancelled.app.press("escape")
  await cancelled.ended(1)
  assert.equal(existsSync(destination), false)

  rmSync(scratch.path("transport-held"))
  const finished = await open()
  await finished.toFolder()
  await finished.press("enter", CLONING)
  await until("a held transport", () => origin.held())
  const second = spoil([basename(first)])
  origin.mode("serve")
  await finished.waitFor(LEFT)
  assert.ok(finished.flat().includes(`Cloned to ${destination}.`), finished.flat())
  assert.ok(finished.flat().includes(second), finished.flat())
  assert.doesNotMatch(finished.flat(), /Couldn't clone/)
  finished.app.press("escape")
  await finished.ended(1)
  assert.ok(statSync(join(destination, ".bare")).isDirectory())
  finished.assertNothingLaunched()
})

test("what isn't the clone's new temporary directory when it's first opened is left alone, and named", async (t) => {
  const { scratch, code, origin, open } = fixture(t)
  const moved = scratch.path("moved")
  const make = fs.mkdtempSync
  let stage = ""
  const mocked = t.mock.method(fs, "mkdtempSync", (prefix: string) => {
    const made = make(prefix)
    if (basename(prefix) === ".rex-clone-") {   // another directory takes its name before it's opened by that name
      stage = join(code, basename(made))
      renameSync(stage, moved)
      mkdirSync(join(stage, "container"), { recursive: true, mode: 0o700 })
      writeFileSync(join(stage, "container/work"), "keep")
    }
    return made
  })
  syncBuiltinESMExports()   // for the module's named import
  t.after(() => {
    mocked.mock.restore()
    syncBuiltinESMExports()
  })
  const { app, flat, toFolder, press, ended, assertNothingLaunched } = await open()
  await toFolder()
  await press("enter", `Couldn't clone ${SSH}.`)
  assert.ok(flat().includes(`Couldn't verify the new temporary directory. It isn't empty. It was left at ${stage}`), flat())
  assert.deepEqual(readdirSync(code), [basename(stage)])
  assert.deepEqual(readdirSync(stage, { recursive: true }).sort(), ["container", "container/work"])
  assert.equal(readFileSync(join(stage, "container/work"), "utf8"), "keep")
  assert.deepEqual(readdirSync(moved), [])
  assert.deepEqual(origin.contacts(), [])
  app.press("escape")
  await ended(1)
  assertNothingLaunched()
})

// ---- Literal text -----------------------------------------------------------------------------

test("a home with controls and shell syntax in its path is drawn as text, and used exactly", async (t) => {
  const { scratch, open } = fixture(t)
  const home = scratch.path("a\tb\x1b[31m $(touch pwned)")
  const source = join(home, "code/widget")
  const clean = (screen: string) => assert.doesNotMatch(screen, /[\x00-\x09\x0b-\x1f\x7f-\x9f]/)
  const { app, screen, flat, press, toFolder, waitFor, launches, cancelled } = await open({ home, launch: "back" })
  await toFolder()
  clean(screen())
  app.press("enter")
  await until("the launch", () => launches.length > 0)
  await waitFor(FOLDER)
  const shown = `'${scratch.path("a\\tb\\x1b[31m $(touch pwned)")}/code/widget'`
  const { destination, ...launch } = launches[0]!
  assert.deepEqual(launch, { ...request(source, "widget"), heading: `Couldn't launch from ${shown} with layout code.` })
  assert.ok(destination?.kind === "checkout" && destination.snapshot.path === join(source, "main"))
  await press("enter", EXISTS)
  assert.ok(flat().includes(` ${shown} `), flat())
  clean(screen())
  await cancelled()
  assert.equal(existsSync(scratch.path("pwned")), false)
})
