// The launcher on the branch screens, for test/unit/branches-ui*: the real controller, home and Git on scratch repositories
// whose origin is a local transport that logs its contacts, with a stand-in rex that only lists sessions. The launch and
// switch features are replaced: "launch" starts "Create worktree…" (or a round of Clone repo) at once, and records its answer.
import assert from "node:assert/strict"
import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { createTestApp } from "tui"
import type { AppApi } from "../../src/app/api.ts"
import { createController } from "../../src/app/controller.ts"
import type { Hooks } from "../../src/app/hooks/index.ts"
import type { SwitchRequest } from "../../src/app/hooks/switch.ts"
import type { WorktreeChoice } from "../../src/app/hooks/worktree.ts"
import { verifiedBare } from "../../src/clone/repository.ts"
import type { SelectedSnapshot } from "../../src/git/branches.ts"
import { verifySelectedCheckout } from "../../src/git/worktree-create.ts"
import type { Association } from "../../src/types.ts"
import type { TakenBranch } from "../../src/ui/branches.ts"
import type { Step } from "../../src/ui/draft.ts"
import { ScratchGit, waitFor as until } from "./git-fixture.ts"
import type { Cleanup } from "./git-fixture.ts"
import { frontOf } from "./sheet.ts"
import { detailsOf, enterOf, highlightedIn, rowsOf } from "./screen.ts"

const HOST = "session:host"
export const ADDRESS = "git@github.com:acme/widget.git"
export const CTRL_C_ONLY = "⌃ C cancel"
/** What an empty field says in the list, and on the screen that asks for an exact name. */
export const [LIST, ASKS] = ["⚡ Which branch?", "⚡ Enter the exact branch name"]
/** The field for a checkout's directory: its text goes on from where that is. */
export const directory = (name: string) => new RegExp(`⚡ \\S.*/${name.replace(/[.$]/g, "\\$&")}(\\s|$)`, "m")
/** The fixture's commits get older by the year. */
const ageless = (texts: string[]) => texts.map((text) => text.replace(/\d+ years ago/, "AGE"))
export const LAYOUT = "dev  1 tab, 1 pane"

/** A commit function whose commits are a minute apart, the first one a minute after `clock`. */
function committer(scratch: ScratchGit, clock: number) {
  return (checkout: string, files: Record<string, string> = {}) => {
    scratch.env.GIT_COMMITTER_DATE = `${clock += 60} +0000`
    return scratch.commit(checkout, `fixture ${clock}`, files)
  }
}

const withPicker = ScratchGit.template((scratch) => {
  const commit = committer(scratch, 1_700_000_000)
  const seed = scratch.init("seed")
  const main = commit(seed, { readme: "default" })
  const originPath = scratch.path("origin.git")
  scratch.git("clone", "-q", "--bare", "--", seed, originPath)
  const tip = commit(seed, { "apps/cli/main": "tracked" })
  const bare = scratch.bareContainer("atlas")
  scratch.git("-C", seed, "push", "-q", bare, `${main}:refs/heads/main`, `${tip}:refs/heads/fix/picker`)
  return { seed, main, tip, bare, source: scratch.path("atlas"), origin: scratch.hostedOrigin(originPath, ADDRESS), originPath }
})

/**
 * Container "atlas" with the local branches main and, newer and with apps/cli in it, fix/picker. "origin.git" is a copy of
 * its main; `connect` makes that its origin.
 */
export function fixture(t: Cleanup) {
  const at = withPicker(t)
  const { scratch, seed, main, tip, bare, source, originPath } = at
  scratch.install(t)
  const commit = committer(scratch, 1_700_000_120)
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
    scratch.command("rex", `shift 5\necho "$*" >>"$TMPDIR/calls"\ncat "$TMPDIR/list.json"\n`)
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
    ...at, commit, git, open,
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

export const legendOf = (screen: string) => screen.trimEnd().split("\n").at(-1)?.trim()
