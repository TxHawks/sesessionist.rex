// The launch flow against the stand-in rex, real directories, Git repositories and state files, with a scripted user instead of
// screens: for test/unit/launch-flow*. Fixture evidence only: no real Rex is involved.
import assert from "node:assert/strict"
import { fstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import type { TestContext } from "node:test"
import { fileURLToPath } from "node:url"
import type { AppApi, AppContext } from "../../src/app/api.ts"
import { launch } from "../../src/app/hooks/launch.ts"
import type { LaunchRequest } from "../../src/app/hooks/launch.ts"
import type { WorktreeChoice, WorktreeRequest } from "../../src/app/hooks/worktree.ts"
import { readUses } from "../../src/state/uses.ts"
import type { Back } from "../../src/ui/draft.ts"
import type { Definitions, StateDoc } from "../../src/types.ts"
import { runFeature } from "./app.ts"
import type { Answer } from "./app.ts"
import { CLIENT, HOST_SESSION, createFixture } from "./fixture.ts"
import { ScratchGit } from "./git-fixture.ts"

export const REX = fileURLToPath(new URL("../fixtures/bin/rex", import.meta.url))
export const MAIN = fileURLToPath(new URL("../../src/main.ts", import.meta.url))
export const CREATED = "session:created-1"

/** How many descriptors of this process hold the directory open. */
export function handles({ dev, ino }: { dev: number; ino: number }): number {
  let count = 0
  for (let fd = 0; fd < 256; fd++) {
    try {
      const info = fstatSync(fd)
      if (info.dev === dev && info.ino === ino) count++
    } catch {
      // not open
    }
  }
  return count
}

/** `git` is for a test that starts with a copy of a template's repositories. */
export function scratch(t: TestContext, git = ScratchGit.create(t)) {
  const fx = createFixture(t)
  const { FIXTURE_DIR, REX_SERVER } = fx.env
  Object.assign(git.env, { FIXTURE_DIR, REX_SERVER, PATH: `${git.env.PATH}:${fx.path("bin")}` }) // node, for the stand-in
  git.install(t)
  const work = fx.path("work")
  mkdirSync(work)
  const definitions: Definitions = {
    version: 1,
    presets: { dev: { base_dir: work, tabs: [{ label: "Main", layout: {} }] } },
    projects: { atlas: { preset: "dev", name: "The Atlas", root: work } },
  }
  const context: AppContext = {
    env: git.env, home: fx.env.HOME!, rex: { server: fx.env.REX_SERVER!, client: CLIENT, bin: REX }, definitions,
    state: { path: fx.path("state/mru.json") },
    jobs: { dir: fx.path("jobs"), argv0: [process.execPath, MAIN] },
    hostSession: HOST_SESSION, returnBlock: "block:work", launcherBlock: "block:fixture-launcher",
  }

  writeFileSync(fx.path("state/uses"), `${HOST_SESSION}\n`) // the launcher was opened there

  /** Whether home had warned of a damaged state, and how often a launch reported one. */
  const damage = { warned: false, reports: 0 }

  /**
   * Launch for a user who gives these answers and dismisses the first wait once `dismissal` resolves. `choose` stands for
   * the worktree chooser.
   */
  async function run(request: LaunchRequest, answers: (Answer | (() => Answer))[] = [],
                     choose?: (request: WorktreeRequest, app: AppApi) => WorktreeChoice | Back | Promise<WorktreeChoice | Back>,
                     dismissal?: Promise<void>) {
    const made = request.kind === "adhoc" && request.created ? { ...request.created } : undefined
    const assertClosed = () => {
      if (made) assert.equal(handles(made), 0, "the created directory is still held open")
    }
    let chosen = 0
    const result = await runFeature(context, (app) => launch(app, request), {
      answers, dismissal,
      hooks: {
        async chooseWorktree(app, asked) {
          chosen++
          assert.ok(choose, "asked for a worktree")
          return choose(asked, app)
        },
      },
      notifyDamage() {
        damage.reports++
        return !damage.warned
      },
      onEnd: assertClosed, // then, not later: the real ones never return
    })
    assertClosed()
    return { ...result, chosen }
  }

  return {
    fx, git, work, definitions, context, damage, run,
    atlas: { kind: "project", projectId: "atlas", heading: "Couldn't launch project atlas." } as LaunchRequest,
    /** What a draft asks for. A replay has `layoutChosen: false`. */
    adhoc: (sourceDir: string, more: object = {}): LaunchRequest =>
      ({ kind: "adhoc", presetId: "dev", sourceDir, baseName: "One off", layoutChosen: true, heading: "Couldn't launch One off.", ...more }),
    readState: () => JSON.parse(readFileSync(context.state.path, "utf8")) as StateDoc,
    /** The uses recorded so far, the last one first, without their times. */
    uses: () => readUses(context.state.path).uses.map(({ time: _, ...use }) => use),
    /** The names and working directories of the sessions created so far. */
    created: () => fx.sessions().filter(({ request }) => request).map(({ label, request }) => {
      const [{ layout }] = request!.initial_windows as [{ layout: { block: { options: { cwd: string } } } }]
      return [label, layout.block.options.cwd]
    }),
    creations: () => fx.calls().filter(({ args }) => args[2] === "session.create").map(({ code }) => code),
  }
}

export const launched = { end: "exit", code: 0, text: "" }
