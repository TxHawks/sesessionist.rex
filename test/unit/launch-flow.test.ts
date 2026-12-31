// The launch flow against the stand-in rex, real directories, Git repositories and state files, with a scripted user
// instead of screens. The keys and the waiting are in test/e2e/launch.test.ts.
// Covers B2, B3, B5-B8, B10, B12, B20, B21, B27, B34, B35, B37, B42 and B49. Fixture evidence only: no real Rex is
// involved.
import assert from "node:assert/strict"
import {
  fstatSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs"
import { basename, dirname, join } from "node:path"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { fileURLToPath } from "node:url"
import type { AppApi, AppContext, MessageLines } from "../../src/app/api.ts"
import { launch } from "../../src/app/hooks/launch.ts"
import type { LaunchRequest } from "../../src/app/hooks/launch.ts"
import type { WorktreeChoice, WorktreeRequest } from "../../src/app/hooks/worktree.ts"
import { withCreationLock } from "../../src/launch/lock.ts"
import { createReceiptListener } from "../../src/startup/receipt.ts"
import type { Back } from "../../src/ui/draft.ts"
import type { Definitions, Origin, StateDoc } from "../../src/types.ts"
import { destinationSnapshot, directoryIdentity } from "../../src/worktrees/discover.ts"
import type { Destination } from "../../src/worktrees/discover.ts"
import { CLIENT, HOST_SESSION, SESSIONS, createFixture } from "../support/fixture.ts"
import { ScratchGit } from "../support/git-fixture.ts"
import { movedDuringSave } from "../support/state.ts"

const REX = fileURLToPath(new URL("../fixtures/bin/rex", import.meta.url))
const MAIN = fileURLToPath(new URL("../../src/main.ts", import.meta.url))
const CREATED = "session:created-1"
const project = (project_id: string): Origin => ({ kind: "project", project_id })

type Answer = "back" | "retry" | "dismiss"
type Ending = { end: Back } | { end: "exit" | "dismiss" | "fail"; code: number; text: string }

class Ended {
  ending: Ending
  constructor(ending: Ending) { this.ending = ending }
}

/** What the draft records of a directory it creates. */
function createdDirectory(path: string) {
  mkdirSync(path)
  const { dev, ino, birthtimeMs } = lstatSync(path)
  return { dev, ino, birthtimeMs }
}

/** How many descriptors of this process hold the directory open. */
function handles({ dev, ino }: { dev: number; ino: number }): number {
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

function scratch(t: TestContext) {
  const fx = createFixture(t)
  const git = ScratchGit.create(t)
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

  /** Whether home had warned of a damaged state, and how often a launch reported one. */
  const damage = { warned: false, reports: 0 }

  /**
   * Launch for a user who gives these answers to the errors, one each. An answer can also be a function, which changes
   * something first. `choose` stands for the worktree chooser. The user dismisses the first wait once `dismissal` resolves.
   */
  async function run(request: LaunchRequest, answers: (Answer | (() => Answer))[] = [],
                     choose?: (request: WorktreeRequest) => WorktreeChoice | Back | Promise<WorktreeChoice | Back>,
                     dismissal: Promise<void> = new Promise(() => {})) {
    const errors: { text: string; actions: readonly string[] }[] = []
    const text = (lines: MessageLines) => lines.filter(Boolean).join("\n")
    const made = request.kind === "adhoc" && request.created ? { ...request.created } : undefined
    const assertClosed = () => {
      if (made) assert.equal(handles(made), 0, "the created directory is still held open")
    }
    const end = async (ending: "exit" | "dismiss" | "fail", code: number, lines: MessageLines = []): Promise<never> => {
      assertClosed() // here, not later: the real ones never return
      throw new Ended({ end: ending, code, text: text(lines) })
    }
    let chosen = 0
    const hints: string[] = []
    /** The dismissed task: it may still be at work. */
    let abandoned: Promise<unknown> | undefined
    const app = {
      context,
      hooks: {
        async chooseWorktree(_app: AppApi, asked: WorktreeRequest) {
          chosen++
          assert.ok(choose, "asked for a worktree")
          return choose(asked)
        },
      },
      async wait({ hint, task }: { hint: string | string[]; task: (signal: AbortSignal) => Promise<unknown> }) {
        hints.push([hint].flat().join("\n"))
        const abort = new AbortController()
        const work = task(abort.signal)
        return Promise.race([work.then((value) => ({ dismissed: false, value })), dismissal.then(() => {
          abandoned = work
          abort.abort()
          return { dismissed: true }
        })])
      },
      async error(lines: MessageLines, actions: readonly string[]) {
        errors.push({ text: text(lines), actions })
        const next = answers.shift()
        const answer = typeof next === "function" ? next() : next
        if (answer === undefined || answer === "dismiss") return end("dismiss", 1)
        assert.ok(actions.includes(answer), `no ${answer} was offered: ${text(lines)}`)
        return answer
      },
      fail: (lines: MessageLines, { exitCode = 1 } = {}) => end("fail", exitCode, lines),
      exit: (code = 0) => end("exit", code),
      dismiss: (code = 0) => end("dismiss", code),
      releaseFocus() {},
      notifyDamage() {
        damage.reports++
        return !damage.warned
      },
    } as unknown as AppApi
    const ending = await launch(app, request).then((end): Ending => ({ end }), (error: unknown) => {
      if (error instanceof Ended) return error.ending
      throw error
    })
    assertClosed()
    return { ending, errors, chosen, hints, abandoned }
  }

  return {
    fx, git, work, definitions, context, damage, run,
    atlas: { kind: "project", projectId: "atlas", heading: "Couldn't launch project atlas." } as LaunchRequest,
    adhoc: (sourceDir: string, more: object = {}): LaunchRequest =>
      ({ kind: "adhoc", presetId: "dev", sourceDir, baseName: "One off", heading: "Couldn't launch One off.", ...more }),
    readState: () => JSON.parse(readFileSync(context.state.path, "utf8")) as StateDoc,
    /** The names and working directories of the sessions created so far. */
    created: () => fx.sessions().filter(({ request }) => request).map(({ label, request }) => {
      const [{ layout }] = request!.initial_windows as [{ layout: { block: { options: { cwd: string } } } }]
      return [label, layout.block.options.cwd]
    }),
    creations: () => fx.calls().filter(({ args }) => args[2] === "session.create").map(({ code }) => code),
  }
}

const launched = { end: "exit", code: 0, text: "" }
const checkout = (destinations: Destination[], leaf: string): WorktreeChoice =>
  ({ kind: "checkout", snapshot: destinationSnapshot(destinations.find(({ path }) => basename(path) === leaf)!) })

// ---- Projects -----------------------------------------------------------------

test("a project's session is created, recorded, focused and switched to, by its returned ID", async (t) => {
  const { fx, work, run, atlas, readState, created } = scratch(t)
  assert.deepEqual((await run(atlas)).ending, launched)
  assert.deepEqual(created(), [["The Atlas", work]])
  assert.deepEqual(fx.calls().map(({ args }) => args.slice(0, args[2] === "session.create" ? 3 : undefined)), [
    ["api", "call", "session.list"], ["api", "call", "session.create"],
    ["focus", "-s", CREATED, "block:created-1-0-0"], ["do", "session.select", `session_id=${CREATED}`],
  ])
  assert.deepEqual(readState(), {
    version: 1, entries: [project("atlas")], sessions: { [CREATED]: { root: work, preset_id: "dev", origin: project("atlas") } },
  })
})

test("a project that can't be launched says why, and Back leaves it", async (t) => {
  const { fx, definitions, run } = scratch(t)
  definitions.projects.orphan = { preset: "gone", name: "Orphan", root: "/" }
  definitions.projects.moved = { preset: "dev", name: "Moved", root: "missing" }
  const reasons = {
    toString: "Unknown project: toString", orphan: "Project orphan uses a missing layout: gone",
    moved: `Directory not found: ${fx.path("work/missing")}`,
  }
  for (const [projectId, reason] of Object.entries(reasons)) {
    const { ending, errors } = await run({ kind: "project", projectId, heading: "Couldn't launch it." }, ["back"])
    assert.deepEqual(ending, { end: "back" })
    assert.deepEqual(errors, [{ text: `Couldn't launch it.\n${reason}`, actions: ["back", "retry"] }])
  }
  assert.deepEqual(fx.calls(), [], "Rex was asked something")
})

test("a project's directory that starts to lead elsewhere during the checks isn't launched", async (t) => {
  const { fx, definitions, run, atlas, creations } = scratch(t)
  for (const name of ["one", "two"]) mkdirSync(fx.path(name))
  symlinkSync(fx.path("one"), fx.path("alias"))
  definitions.projects.atlas!.root = fx.path("alias")
  const listing = fx.hold("list")
  const running = run(atlas, ["back"])
  await listing.reached()
  symlinkSync(fx.path("two"), fx.path("next"))
  renameSync(fx.path("next"), fx.path("alias"))
  await listing.release()
  const { errors } = await running
  assert.match(errors[0]!.text, new RegExp(`Directory changed during launch: ${fx.path("one")}`))
  assert.deepEqual(creations(), [])
})

test("a running session's name is taken in any letter case, and Retry checks again", async (t) => {
  const { fx, run, atlas, adhoc, work, created } = scratch(t)
  fx.setSessions([{ session_id: HOST_SESSION, label: " the ATLAS " }, { session_id: "session:2", label: "STRASSE" }])
  const taken = (name: string, correction: string) =>
    `A session named "${name}" is already running; no session was created.\n` +
    `To switch, use the native session picker. To launch, rename that session or ${correction}.`
  const adhocRun = await run(adhoc(work, { baseName: "straße" }), ["back"])
  assert.ok(adhocRun.errors[0]!.text.endsWith(taken("straße", "enter a different session base name")), adhocRun.errors[0]!.text)
  const { ending, errors } = await run(atlas, [() => {
    fx.setSessions([{ session_id: HOST_SESSION, label: "renamed" }])
    return "retry"
  }])
  assert.deepEqual(errors, [{
    text: `Couldn't launch project atlas.\n${taken("The Atlas", "change project atlas's name")}`, actions: ["back", "retry"],
  }])
  assert.deepEqual(ending, launched)
  assert.deepEqual(created(), [["The Atlas", work]])
})

test("names are compared without the space around them, but U+FEFF is part of a name", async (t) => {
  const { fx, run, adhoc, work, created, creations } = scratch(t)
  for (const [running, baseName, taken] of [
    ["\ufeffAtlas\ufeff", "\ufeffAtlas\ufeff", "\ufeffAtlas\ufeff"],
    ["\u2003\ufeffATLAS\n", " \ufeffatlas", "\ufeffatlas"],
    ["\x1c\x1f\x85\t Atlas\u3000\x1d\x1e", "atlas\xa0", "atlas"], // spaces to Python, controls to String#trim
  ] as const) {
    fx.setSessions([{ session_id: "session:2", label: running }])
    const { ending, errors } = await run(adhoc(work, { baseName }), ["back"])
    assert.deepEqual(ending, { end: "back" }, JSON.stringify(running))
    assert.ok(errors[0]!.text.startsWith(
      `Couldn't launch One off.\nA session named "${taken}" is already running; no session was created.`), errors[0]!.text)
  }
  assert.deepEqual(creations(), [])

  fx.setSessions([{ session_id: "session:2", label: "\ufeffAtlas" }, { session_id: "session:3", label: "\u200bAtlas" }])
  assert.deepEqual((await run(adhoc(work, { baseName: "Atlas" }))).ending, launched)
  assert.deepEqual(created(), [["Atlas", work]])
})

test("dismissing the checks lets go of the creation lock while Rex still hasn't replied", async (t) => {
  const { fx, context, run, atlas, creations } = scratch(t)
  const listing = fx.hold("list")
  const { ending } = await run(atlas, [], undefined, listing.reached())
  assert.deepEqual(ending, { end: "dismiss", code: 0, text: "" })
  // The list is still held, and this would time out.
  const next = await withCreationLock(context.rex.server, async () => "free", { timeoutMs: 1000 })
  assert.deepEqual(next, { ok: true, value: "free" })
  await listing.release()
  assert.deepEqual(creations(), [])
})

test("dismissing the checks stops waiting for another launch's lock", async (t) => {
  const { fx, context, run, atlas } = scratch(t)
  await withCreationLock(context.rex.server, async () => {
    const { ending, abandoned } = await run(atlas, [], undefined, sleep(300))
    assert.deepEqual(ending, { end: "dismiss", code: 0, text: "" })
    // On its own it would give up after 5 seconds.
    assert.equal(await Promise.race([abandoned!.then(() => "stopped"), sleep(3000, "still waiting")]), "stopped")
  })
  assert.deepEqual(fx.calls(), [])
})

test("a session list that can't be trusted stops the launch", async (t) => {
  const { fx, context, run, atlas, creations } = scratch(t)
  fx.setFlag("list-error", "Error: server is busy")
  assert.match((await run(atlas, ["back"])).errors[0]!.text, /Couldn't list running sessions \(rex exit 1\)\.\n\nError: server is busy$/)
  fx.clearFlag("list-error")
  // Without its label, a session's name could be the one to be launched.
  fx.setFlag("list-reply", '{"sessions":[{"session_id":"session:1"}]}')
  assert.match((await run(atlas, ["back"])).errors[0]!.text, /Rex returned an unexpected session list\.$/)
  context.rex.bin = "no-such-rex"
  assert.match((await run(atlas, ["back"])).errors[0]!.text, /Required tool not found: no-such-rex\nPATH=/)
  assert.deepEqual(creations(), [])
})

// ---- Ad hoc launches and replays ------------------------------------------------

test("an ad hoc launch uses the trimmed name, and records its own inputs", async (t) => {
  const { fx, context, run, adhoc, readState, created } = scratch(t)
  const source = fx.path("work/line\nbreak")
  mkdirSync(source)
  writeFileSync(context.state.path, JSON.stringify({ version: 1, entries: [project("old")], sessions: {} }))
  assert.deepEqual((await run(adhoc(source, { baseName: "  Näme \"$(touch pwned)\" " }))).ending, launched)
  assert.deepEqual(created(), [['Näme "$(touch pwned)"', source]])
  const origin = { kind: "adhoc", preset_id: "dev", source_dir: source, base_name: 'Näme "$(touch pwned)"' }
  assert.deepEqual(readState().entries, [origin, project("old")])
  assert.deepEqual(readState().sessions[CREATED], { root: source, preset_id: "dev", origin })
})

test("a replay is refused if its preset or directory isn't what it was", async (t) => {
  const { fx, run, adhoc, work } = scratch(t)
  const source = fx.path("source")
  symlinkSync(work, source)
  for (const [request, reason] of [
    [adhoc(source), `Selected directory changed: ${source}`],
    [adhoc(work, { presetId: "gone" }), "Unknown layout: gone"],
    [adhoc(work, { baseName: "a\tb" }), "Session base name contains controls."],
  ] as const) {
    const { ending, errors } = await run(request, ["back"])
    assert.deepEqual(ending, { end: "back" })
    assert.equal(errors[0]!.text, `Couldn't launch One off.\n${reason}`)
  }
  assert.deepEqual(fx.calls(), [])
})

test("a directory created for the launch is named in every refusal, and used only while it's the same one", async (t) => {
  const { fx, run, adhoc, creations, created } = scratch(t)
  const source = fx.path("work/new")
  const identity = createdDirectory(source)
  const request = adhoc(source, { created: identity })
  const notice = `Directory created: ${source}`

  fx.setFlag("create-error", "Error: session limit reached (status=409 code=conflict)\n")
  const kept = await run(request, [() => {
    assert.equal(handles(identity), 1, "the created directory isn't held open")
    fx.clearFlag("create-error")
    fx.setSessions([{ session_id: "session:2", label: "ONE OFF" }])
    return "retry"
  }, () => {
    fx.setFlag("create-error", "Error: connection lost\n")
    fx.setSessions(SESSIONS)
    return "retry"
  }])
  const rejection = `Session creation rejected for "One off" at ${source}.\nError: session limit reached (status=409 code=conflict)`
  assert.deepEqual(kept.errors[0], { text: `${notice}\n${rejection}`, actions: ["retry"] })
  assert.match(kept.errors[1]!.text, /^Couldn't launch One off\.\nDirectory created: .*\nA session named "One off" is already running/)
  assert.ok(kept.ending.end === "fail" && kept.ending.text.startsWith("New session state unknown; Retry if needed.\n" +
    `Retry unavailable: the earlier request may still be running.\n${notice}\nSession One off at ${source} (rex exit 1).`))
  assert.deepEqual(creations(), [1, 1])
  assert.equal(kept.hints[1], `${notice}\nNew session state unknown; Retry if needed.\n` +
    "Retry unavailable: the earlier request may still be running.")

  // Another directory took its place: it's neither used nor removed, and Retry can't help.
  fx.setFlag("create-error", "Error: session limit reached (status=409 code=conflict)\n")
  const replaced = await run(request, [() => {
    fx.clearFlag("create-error")
    renameSync(source, `${source}.old`)
    mkdirSync(source)
    writeFileSync(join(source, "theirs"), "untouched")
    // Without a birth time, one with a recycled inode would match what was recorded.
    const { dev, ino } = lstatSync(source)
    Object.assign(identity, { dev, ino, birthtimeMs: undefined })
    return "retry"
  }])
  assert.deepEqual(replaced.ending, { end: "fail", code: 1, text: `Couldn't launch One off.\n${notice}\n` +
    `Created directory was replaced: ${source}\nNo session creation was requested this time.` })
  assert.deepEqual(readdirSync(source), ["theirs"])
  rmSync(source, { recursive: true })
  const gone = await run(request)
  assert.deepEqual(gone.ending, { end: "fail", code: 1,
    text: `Couldn't launch One off.\n${notice}\nCreated directory is no longer at this path: ${source}` })
  assert.deepEqual(created(), [])
})

test("a directory created for the launch is named in whatever is said about the handoff too", async (t) => {
  const { fx, context, run, adhoc, created } = scratch(t)
  let count = 0
  /** Launch in a directory of its own. */
  const launchNew = async (answers?: (Answer | (() => Answer))[]) => {
    const source = fx.path(`work/new ${++count}`)
    const result = await run(adhoc(source, { created: createdDirectory(source), baseName: `New ${count}` }), answers)
    const at = `Session created (session:created-${count} at ${source})`
    return { ...result, source, at, notice: `Directory created: ${source}` }
  }
  const failed = (text: string) => ({ end: "fail", code: 1, text })

  fx.setFlag("deny-focus")
  const refused = await launchNew([() => {
    fx.clearFlag("deny-focus")
    return "retry"
  }])
  assert.deepEqual(refused.errors, [{ actions: ["retry"], text: `${refused.at}; couldn't focus its first pane.\n` +
    `Error: block not available (status=404 code=not_found)\n\n${refused.notice}` }])
  assert.deepEqual(refused.ending, launched, "the notice alone isn't worth stopping for")
  assert.deepEqual(created(), [["New 1", refused.source]])
  assert.ok(refused.hints.slice(1).every((hint) => hint.includes(refused.notice) || hint.startsWith("Checking running session")),
    refused.hints.join("\n\n"))

  fx.setFlag("deny-focus")
  const gone = await launchNew([() => {
    fx.setSessions(SESSIONS)
    return "retry"
  }])
  assert.deepEqual(gone.ending, failed(`${gone.at}; couldn't focus its first pane.\n` +
    `That session is no longer running (session:created-2).\nNothing was recreated or substituted.\n${gone.notice}`))
  fx.clearFlag("deny-focus")

  fx.setFlag("vanish-before-switch")
  const ended = await launchNew()
  assert.deepEqual(ended.ending, failed(`${ended.at}; couldn't switch to it.\n` +
    `That session is no longer running (session:created-3). Nothing was recreated or substituted.\n${ended.notice}`))
  fx.clearFlag("vanish-before-switch")

  fx.setFlag("switch-error", "Error: client timed out (status=504 code=timeout)\n")
  const unanswered = (await launchNew()).ending
  assert.ok(unanswered.end === "fail" && unanswered.text.endsWith(`\nDirectory created: ${fx.path("work/new 4")}`), JSON.stringify(unanswered))
  assert.match(unanswered.text, /switch request not confirmed\./)
  fx.clearFlag("switch-error")

  rmSync(context.state.path)
  mkdirSync(context.state.path)
  const unsaved = await launchNew()
  assert.ok(unsaved.ending.end === "fail" && unsaved.ending.text.startsWith(
    `${unsaved.notice}\nSession created; history could not be saved.\n`), JSON.stringify(unsaved.ending))
  assert.match(unsaved.ending.text, /\nFocus and app-switch requests accepted for session:created-5 at .*\.$/)

  context.state.path = fx.path("state/other.json")
  fx.setFlag("create-unknown", { code: 0, stdout: JSON.stringify({ session_id: "session:bare", initial_windows: [] }) })
  const bare = await launchNew()
  assert.deepEqual(bare.ending,
    failed(`Session created (session:bare at ${bare.source}); no first pane ID returned for focus.\n${bare.notice}`))
})

// ---- Checkouts ------------------------------------------------------------------

test("a source with checkouts is launched in the chosen one, under its name, and recorded without it", async (t) => {
  const { fx, git, run, adhoc, context, readState, created } = scratch(t)
  const bare = git.bareContainer("atlas")
  const review = git.addCheckout(bare, "trees/review", "review")
  git.addCheckout(bare, "trees/next", "next")
  for (const tree of [review, git.path("trees/next")]) mkdirSync(join(tree, "apps/cli"), { recursive: true })
  const source = join(review, "apps/cli")
  const { ending, chosen } = await run(adhoc(source), [], async (asked) => {
    const { destinations, ...draft } = asked
    assert.deepEqual(draft, { source, baseName: "One off", presetId: "dev", asked: undefined })
    // Other launches don't wait for this choice.
    assert.deepEqual(await withCreationLock(context.rex.server, async () => "free", { timeoutMs: 0 }), { ok: true, value: "free" })
    return checkout(destinations, "next")
  })
  assert.deepEqual({ ending, chosen }, { ending: launched, chosen: 1 })
  assert.deepEqual(created(), [["One off · next", git.path("trees/next/apps/cli")]])
  assert.deepEqual(readState().entries, [{ kind: "adhoc", preset_id: "dev", source_dir: source, base_name: "One off" }])
  assert.equal(readState().sessions[CREATED]!.root, git.path("trees/next/apps/cli"))
  assert.equal(fx.selected(), CREATED)
})

test("Back in the chooser leaves the launch, with nothing created; a click on a step of the draft leads to that", async (t) => {
  const { git, run, adhoc, creations } = scratch(t)
  git.addCheckout(git.bareContainer("atlas"), "only", "only")
  assert.deepEqual((await run(adhoc(git.path("atlas")), [], () => "back")).ending, { end: "back" })
  const asked = ["layout", "folder", "name"] as const
  const { ending } = await run(adhoc(git.path("atlas"), { asked }), [], (request) => {
    assert.deepEqual(request.asked, asked)
    return "folder"
  })
  assert.deepEqual(ending, { end: "folder" })
  assert.deepEqual(creations(), [])
})

test("Retry verifies the chosen checkout again, and never chooses another or the source", async (t) => {
  const { fx, git, definitions, run, atlas, created } = scratch(t)
  const bare = git.bareContainer("atlas")
  git.addCheckout(bare, "other", "other")
  const review = git.addCheckout(bare, "review", "review")
  definitions.projects.atlas!.root = git.path("atlas")
  fx.setSessions([{ session_id: "session:2", label: "The Atlas · REVIEW" }, { session_id: "session:3", label: "The Atlas" }])
  const { ending, errors, chosen } = await run(atlas, [() => {
    fx.setSessions([{ session_id: "session:3", label: "The Atlas" }])
    renameSync(review, `${review}.away`)
    return "retry"
  }, () => {
    renameSync(`${review}.away`, review)
    return "retry"
  }], ({ destinations }) => checkout(destinations, "review"))
  assert.match(errors[0]!.text, /A session named "The Atlas · review" is already running/)
  assert.match(errors[1]!.text, new RegExp(`Checkout unavailable: ${review}`))
  assert.deepEqual([ending, errors.length, chosen], [launched, 2, 1])
  assert.deepEqual(created(), [["The Atlas · review", review]])
})

test("a choice doesn't carry over to another directory that the project leads to by then", async (t) => {
  const { fx, git, definitions, run, atlas, creations } = scratch(t)
  for (const name of ["one", "two"]) git.bareContainer(name)
  git.addCheckout("one/.bare", "review", "review")
  symlinkSync(git.path("one"), fx.path("alias"))
  definitions.projects.atlas!.root = fx.path("alias")
  const { errors } = await run(atlas, ["back"], ({ destinations }) => {
    rmSync(fx.path("alias"))
    symlinkSync(git.path("two"), fx.path("alias"))
    return checkout(destinations, "review")
  })
  assert.equal(errors[0]!.text, `Couldn't launch project atlas.\nSource changed since worktree selection: ${git.path("one")}`)
  assert.deepEqual(creations(), [])
})

test("an empty repository is opened directly only by choice, and while it's still empty", async (t) => {
  const { git, run, adhoc, created } = scratch(t)
  const bare = git.bareContainer("empty")
  const source = git.path("empty")
  const directly = ({ destinations }: WorktreeRequest): WorktreeChoice => {
    assert.deepEqual(destinations, [])
    return { kind: "source", snapshot: { source, identity: directoryIdentity(source) } }
  }
  assert.deepEqual((await run(adhoc(source), [], directly)).ending, launched)
  assert.deepEqual(created(), [["One off", source]])
  const { errors } = await run(adhoc(source, { baseName: "Again" }), ["back"], (asked) => {
    const choice = directly(asked)
    git.addCheckout(bare, "first", "first")
    return choice
  })
  assert.match(errors[0]!.text, new RegExp(`The source is no longer a bare repository with no checkouts: ${source}$`))
})

test("the checkout's suffix counts towards the name's limit", async (t) => {
  const { git, run, adhoc, creations } = scratch(t)
  git.addCheckout(git.bareContainer("atlas"), "review", "review")
  const { errors } = await run(adhoc(git.path("atlas"), { baseName: "x".repeat(120) }), ["back"],
    ({ destinations }) => checkout(destinations, "review"))
  assert.match(errors[0]!.text, /Final session name must be 1 to 128 characters after trimming\.$/)
  assert.deepEqual(creations(), [])
})

test("a cloned repository is launched in directly, whatever its checkouts, while its origin is the same", async (t) => {
  const { git, run, adhoc, created } = scratch(t)
  const bare = git.bareContainer("widget")
  const main = git.addCheckout(bare, "main", "main")
  git.git("-C", bare, "remote", "add", "origin", "git@github.com:acme/widget.git")
  const source = git.path("widget")
  assert.deepEqual((await run(adhoc(source, { repository: "Acme/Widget" }))).ending, launched)
  assert.deepEqual(created(), [["One off", source]])

  // The clone screens' checkout is bound to the repository too.
  const identity = directoryIdentity(main)
  const destination = { kind: "checkout", snapshot: { path: main, target: main, identity, cloneRepository: "acme/widget" } }
  git.git("-C", bare, "remote", "set-url", "origin", "git@github.com:other/widget.git")
  for (const request of [adhoc(source, { repository: "acme/widget" }), adhoc(source, { destination })]) {
    const { errors } = await run(request, ["back"])
    assert.match(errors[0]!.text, /Requested acme\/widget, but the destination origin identifies other\/widget\.$/)
  }
  git.git("-C", bare, "remote", "set-url", "origin", "git@github.com:acme/widget.git")
  assert.deepEqual((await run(adhoc(source, { destination }))).ending, launched)
  assert.deepEqual(created()[1], ["One off · main", main])
})

// ---- What Rex answers -------------------------------------------------------------

test("without the creation lock, Rex isn't asked anything", async (t) => {
  const { fx, context, run, atlas } = scratch(t)
  context.rex.server = "tcp://elsewhere" // the stand-in would refuse it too, but it would have been asked
  const { errors } = await run(atlas, ["back"])
  assert.match(errors[0]!.text, /^Couldn't launch project atlas\.\nREX_SERVER must name the local unix server/)
  assert.deepEqual(errors[0]!.actions, ["back", "retry"])
  assert.deepEqual(fx.calls(), [])
})

test("a job that couldn't start requested nothing; one that got lost may have", async (t) => {
  const { fx, context, run, atlas } = scratch(t)
  context.jobs.argv0 = ["/no/such/runtime"]
  const { errors, ending } = await run(atlas, ["back"])
  assert.deepEqual([errors[0]!.text, errors[0]!.actions, ending.end],
    ["Couldn't launch project atlas.\nCouldn't run /no/such/runtime.", ["back", "retry"], "back"])
  context.jobs.argv0 = ["/bin/sh", "-c", "echo crashed >&2; exit 3"]
  const lost = (await run(atlas)).ending
  assert.ok(lost.end === "fail" && /^New session state unknown;[^]*\(exit 3\)\.\ncrashed$/.test(lost.text), JSON.stringify(lost))
  assert.deepEqual(fx.calls().map(({ args }) => args[2]), ["session.list", "session.list"])
})

/**
 * A job (its payload file is $2) whose directory is replaced by one with this answer in it, and only then removed. It
 * runs on while `running` exists, for a minute or two at most.
 */
const usurped = (answer: object, running: string) => `
d=\${2%/*}
/bin/mkdir -m 700 '${running}.new' && printf %s '${JSON.stringify(answer)}' >'${running}.new/result.json' || exit
/bin/mv "$d" '${running}.old' && /bin/mv '${running}.new' "$d" && /bin/rm -r '${running}.old' || exit
n=0; while [ -e '${running}' ] && [ $((n += 1)) -le 3000 ]; do /bin/sleep 0.02; done
`

test("a result in a directory that replaced the job's isn't believed: the outcome is unknown", async (t) => {
  const { fx, context, run, atlas } = scratch(t)
  const { argv0 } = context.jobs
  const running = fx.path("running")
  const planted = () => {
    const [name, ...others] = readdirSync(context.jobs.dir)
    assert.deepEqual(others, [])
    const dir = fx.path("jobs", name!)
    assert.deepEqual(readdirSync(dir), ["result.json"])
    return dir
  }
  const lost = (dir: string) => `The job directory was removed or replaced: ${dir}\nThe request may or may not have been carried out.`

  writeFileSync(running, "")
  const created = { kind: "created", session_id: "session:planted", first_block: "block:planted", saved: {} }
  context.jobs.argv0 = ["/bin/sh", "-c", usurped(created, running)]
  const creation = await run(atlas)
  assert.deepEqual(creation.ending, { end: "fail", code: 1, text: "New session state unknown; Retry if needed.\n" +
    `Retry unavailable: the earlier request may still be running.\n${lost(planted())}` })
  assert.deepEqual(creation.errors, [], "a Retry was offered")
  assert.deepEqual(fx.calls().map(({ args }) => args[2]), ["session.list"])

  // The same for the focus request of a session that was really created: no Retry, and no switch.
  rmSync(context.jobs.dir, { recursive: true })
  const job = argv0.map((part) => `'${part}'`).join(" ")
  context.jobs.argv0 = ["/bin/sh", "-c", `if /usr/bin/grep -q '"kind":"create"' "$2"; then exec ${job} job "$1" "$2"; fi` +
    usurped({ code: 0, stdout: "", stderr: "" }, running)]
  const focus = await run(atlas)
  assert.ok(focus.ending.end === "fail", JSON.stringify(focus.ending))
  assert.equal(focus.ending.text, `Session created (${CREATED} at ${fx.path("work")}); focus request acceptance unconfirmed.\n` +
    `${lost(planted())}\nRetry unavailable: the earlier request may still be running.`)
  assert.deepEqual(focus.errors, [], "a Retry was offered")
  assert.deepEqual(fx.calls().map(({ args }) => args[2]), ["session.list", "session.list", "session.create"])
  rmSync(running)
})

test("a session without a first pane is recorded and reported, not handed off", async (t) => {
  const { fx, work, run, atlas, readState } = scratch(t)
  fx.setFlag("create-unknown", { code: 0, stdout: JSON.stringify({ session_id: "session:bare", initial_windows: [] }) })
  assert.deepEqual((await run(atlas)).ending,
    { end: "fail", code: 1, text: `Session created (session:bare at ${work}); no first pane ID returned for focus.` })
  assert.deepEqual(Object.keys(readState().sessions), ["session:bare"])
  assert.deepEqual(fx.calls().map(({ args }) => args[0]), ["api", "api"])
})

test("a session that ended before the switch is reported with its unsaved history", async (t) => {
  const { fx, context, work, run, atlas } = scratch(t)
  mkdirSync(context.state.path)
  fx.setFlag("vanish-before-switch")
  const { ending } = await run(atlas)
  assert.ok(ending.end === "fail" && ending.code === 1, JSON.stringify(ending))
  assert.ok(ending.text.startsWith(`Session created (${CREATED} at ${work}); couldn't switch to it.\n` +
    `That session is no longer running (${CREATED}). Nothing was recreated or substituted.\nSession created; history could not be saved.`), ending.text)
})

test("whatever a save has to say stops the launcher and isn't called damage; damage only stops it if home hadn't warned", async (t) => {
  const { context, damage, work, run, adhoc } = scratch(t)
  const { path } = context.state
  let count = 0
  const launchAfter = async (warned: boolean) => {
    Object.assign(damage, { warned, reports: 0 })
    const { ending } = await run(adhoc(work, { baseName: `Take ${++count}` }))
    return { ending, reports: damage.reports, accepted: `Focus and app-switch requests accepted for session:created-${count} at ${work}.` }
  }

  const [state, moved] = [dirname(path), `${dirname(path)}-moved`]
  const { argv0 } = context.jobs
  context.jobs.argv0 = [process.execPath, "--import", movedDuringSave(state, moved), MAIN]
  writeFileSync(path, JSON.stringify({ version: 1, entries: [], sessions: {} }))
  for (const warned of [false, true]) {
    const { ending, reports, accepted } = await launchAfter(warned)
    assert.deepEqual(ending, { end: "fail", code: 1, text: `${state} was moved or replaced during the save. ` +
      `This change is in the directory that was there before.\n${accepted}` })
    assert.equal(reports, 0, "it was reported as damage")
    renameSync(moved, state)
  }

  context.jobs.argv0 = argv0
  for (const warned of [false, true]) {
    writeFileSync(path, "{damaged")
    const { ending, reports, accepted } = await launchAfter(warned)
    assert.equal(reports, 1)
    if (warned) assert.deepEqual(ending, launched)
    else assert.ok(ending.end === "fail" && ending.text.startsWith("Previous session state was damaged or incompatible.\nBackup: ")
      && ending.text.endsWith(`\n${accepted}`), JSON.stringify(ending))
  }
})

test("the Startup command hears of the switch, and a retained warning doesn't undo it", async (t) => {
  const { fx, context, work, run, atlas, adhoc } = scratch(t)
  const listener = await createReceiptListener("/tmp")
  t.after(() => listener.close())
  context.startup = { notifySocket: listener.path }
  assert.deepEqual((await run(atlas)).ending, launched)
  const receipt = { source: HOST_SESSION, sender: "block:fixture-launcher", target: CREATED }
  assert.deepEqual(await listener.next(), receipt)

  mkdirSync(fx.path("not-a-file"))
  context.state.path = fx.path("not-a-file")
  const { ending: unsaved, hints } = await run(adhoc(work))
  assert.match(hints.at(-1)!, /^Session created \(session:created-2 at .*\)\.\nWaiting for app switch\.\nSession created; history could not be saved\./)
  assert.ok(unsaved.end === "fail" && unsaved.code === 0, JSON.stringify(unsaved))
  assert.match(unsaved.text, new RegExp("^Session created; history could not be saved\\.\nIts session metadata could not be saved either\\.\n" +
    `Ad-hoc launch: One off from ${work}\nLayout: dev\n[^]*\nFocus and app-switch requests accepted for session:created-2 at ${work}\\.$`))
  assert.deepEqual(await listener.next(), { ...receipt, target: "session:created-2" })

  listener.close()
  const unheard = (await run(adhoc(work, { baseName: "Third" }))).ending
  assert.ok(unheard.end === "fail" && unheard.code === 1, JSON.stringify(unheard))
  assert.match(unheard.text, /^Switch accepted; could not notify the startup host\. It will stay open\.\nSession created; history/)
  assert.equal(fx.selected(), "session:created-3")
})
