// The launcher on Clone repo's screens, for test/unit/clone-ui*: the real controller, home, folder screen and Git, with a
// stand-in rex that only lists sessions. The launch and switch features are replaced by recorders. GitHub's addresses reach
// only a local bare repository, through a transport that logs each contact; Git is allowed no other protocol than it and
// local files.
import assert from "node:assert/strict"
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { createTestApp } from "tui"
import type { AppApi } from "../../src/app/api.ts"
import { createController } from "../../src/app/controller.ts"
import type { LaunchRequest } from "../../src/app/hooks/launch.ts"
import type { SwitchRequest } from "../../src/app/hooks/switch.ts"
import type { Association, Preset } from "../../src/types.ts"
import { ScratchGit, waitFor as until } from "./git-fixture.ts"
import type { Cleanup } from "./git-fixture.ts"
import { frontOf } from "./sheet.ts"
import { folderOf, formOf, highlightedIn, markedIn, settle } from "./screen.ts"

const HOST = "session:host"
export const ID = "acme/widget"
export const SSH = "git@github.com:acme/widget.git"
export const HTTPS = "https://github.com/acme/widget.git"
export const CLONING = `Cloning ${SSH}`
export const FETCHING = `Fetching ${ID} from origin… (up to 10 seconds)`
export const EXISTS = "Repository already exists"
/** What tells the screens apart: the form's title, the folder screen's step in the rail, and what the branch list asks. */
export const [FORM, FOLDER, BRANCHES] = ["Clone from GitHub", /● +Folder/, "Which branch?"] as const
export const TABS = [{ layout: {} }]
/** A base directory that's there would be searched for folders, too: "/" all over this computer. */
export const PRESETS: Record<string, Preset> = {
  code: { label: "Workspace", tabs: TABS }, dev: { base_dir: "/nowhere", tabs: TABS }, plain: { tabs: TABS },
}

const onGitHub = ScratchGit.template((scratch) => {
  scratch.env.GIT_SSH_COMMAND = "/usr/bin/false"
  const seed = scratch.init("seed")
  const main = scratch.commit(seed, "seed", { readme: "hello\n" })
  const remote = scratch.path("remote.git")
  scratch.git("clone", "-q", "--bare", "--", seed, remote)
  const origin = scratch.hostedOrigin(remote, SSH, HTTPS)
  const code = join(scratch.home, "code")
  mkdirSync(code)
  return { seed, main, remote, origin, code, destination: join(code, "widget") }
})

/** acme/widget on "GitHub", with one commit on main, and a home whose ~/code is empty. */
export function fixture(t: Cleanup) {
  const { scratch, seed, main, remote, origin, code, destination } = onGitHub(t)
  scratch.install(t)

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
    scratch.command("zoxide", "exit 1\n") // never the user's, on the way through the folder screen
    scratch.command("rex", `shift 5\necho "$*" >>"$TMPDIR/calls"\ncat "$TMPDIR/list.json"\n`)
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
    const waitFor = async (what: string | RegExp) => {
      const deadline = Date.now() + 20_000 // a hang detector
      while (typeof what === "string" ? !flat().includes(what) : !what.test(flat())) {
        if (Date.now() > deadline) throw new Error(`never shown: ${what}\n${screen()}`)
        await sleep(5)
      }
    }
    const ui = {
      app, screen, flat, waitFor, exit, launches, switches,
      /** The highlighted row of the folder screen, and of the branch list, with what's beside it there. */
      highlighted: () => markedIn(app),
      branch: () => highlightedIn(app),
      folder: () => folderOf(app),
      form: () => formOf(app),
      legend: () => screen().trimEnd().split("\n").at(-1)?.trim(),
      retype(text: string) {
        app.press("ctrl+u")
        app.type(text)
      },
      async press(key: string, expected: string | RegExp) {
        app.press(key)
        await waitFor(expected)
        settle(app)
      },
      /** Replace the field's text and press Enter. */
      async enter(text: string, expected: string | RegExp) {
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
export const request = (sourceDir: string, baseName: string, presetId = "code") =>
  ({ kind: "adhoc", heading: `Couldn't launch from ${sourceDir} with layout ${presetId}.`, presetId, sourceDir, baseName, layoutChosen: true })
