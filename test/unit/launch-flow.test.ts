// The launch flow of projects and ad hoc launches, with a scripted user instead of screens. The keys and the waiting are in
// test/e2e/launch.test.ts, checkouts in launch-flow-checkouts.test.ts, and answers of Rex's in launch-flow-answers.test.ts.
// Fixture evidence only: no real Rex is involved.
import assert from "node:assert/strict"
import { lstatSync, mkdirSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { setTimeout as sleep } from "node:timers/promises"
import { withCreationLock } from "../../src/launch/lock.ts"
import { SWITCH_GUIDANCE } from "../../src/switch/flow.ts"
import type { Origin } from "../../src/types.ts"
import { HOST_SESSION, SESSIONS, until } from "../support/fixture.ts"
import type { Fixture } from "../support/fixture.ts"
import { CREATED, handles, scratch, launched } from "../support/launch-flow.ts"

const project = (project_id: string): Origin => ({ kind: "project", project_id })

/** What the draft records of a directory it creates. */
function createdDirectory(path: string) {
  mkdirSync(path)
  const { dev, ino, birthtimeMs } = lstatSync(path)
  return { dev, ino, birthtimeMs }
}
const LIMIT = "Error: session limit reached (status=409 code=conflict)\n"

// ---- Projects -----------------------------------------------------------------

test("a project's session is created, recorded, focused and switched to, by its returned ID", async (t) => {
  const { fx, work, run, atlas, readState, uses, created } = scratch(t)
  assert.deepEqual((await run(atlas)).ending, launched)
  assert.deepEqual(created(), [["The Atlas", work]])
  assert.deepEqual(fx.calls().map(({ args }) => args.slice(0, args[2] === "session.create" ? 3 : undefined)), [
    ["api", "call", "session.list"], ["api", "call", "session.create"],
    ["focus", "-s", CREATED, "block:created-1-0-0"], ["do", "session.select", `session_id=${CREATED}`],
  ])
  assert.deepEqual(readState(), {
    version: 1, entries: [project("atlas")], sessions: { [CREATED]: { root: work, preset_id: "dev", origin: project("atlas") } },
  })
  assert.deepEqual(uses(), [{ sessionId: CREATED, launch: { origin: project("atlas"), root: work } }])
})

test("a switch to the new session that Rex accepts only after the launcher has closed is a use, too", async (t) => {
  const { fx, work, run, atlas, uses } = scratch(t)
  const switching = fx.hold("switch")
  const { ending } = await run(atlas, [], undefined, switching.reached())
  assert.deepEqual(ending, launched)
  assert.deepEqual(uses(), [])
  await switching.release()
  await until(() => uses().length > 0, "the use to be recorded")
  assert.deepEqual(uses(), [{ sessionId: CREATED, launch: { origin: project("atlas"), root: work } }])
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
    ["\t Atlas\u3000", "atlas\xa0", "atlas"],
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

test("choosing a layout for a folder is a use of the layout, too, along with that of the session; replaying such a launch isn't", async (t) => {
  const { run, adhoc, work, uses } = scratch(t)
  const origin = { kind: "adhoc", preset_id: "dev", source_dir: work, base_name: "One off" }
  const session = { sessionId: CREATED, launch: { origin, root: work } }
  assert.deepEqual((await run(adhoc(work, { layoutChosen: false }))).ending, launched)
  assert.deepEqual(uses(), [session])
  assert.deepEqual((await run(adhoc(work, { baseName: "Another" }))).ending, launched)
  assert.deepEqual(uses().slice(0, 2), [{ sessionId: "session:created-2", presetId: "dev" },
    { sessionId: "session:created-2", launch: { origin: { ...origin, base_name: "Another" }, root: work } }])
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

test("a directory created for the launch is held open and named in every refusal", async (t) => {
  const { fx, run, adhoc, creations, created } = scratch(t)
  const source = fx.path("work/new")
  const identity = createdDirectory(source)
  const notice = `Directory created: ${source}`
  fx.setFlag("create-error", LIMIT)
  const { ending, errors, hints } = await run(adhoc(source, { created: identity }), [() => {
    assert.equal(handles(identity), 1, "the created directory isn't held open")
    fx.clearFlag("create-error")
    fx.setSessions([{ session_id: "session:2", label: "ONE OFF" }])
    return "retry"
  }, () => {
    fx.setFlag("create-error", "Error: connection lost\n")
    fx.setSessions(SESSIONS)
    return "retry"
  }])
  assert.deepEqual(errors[0], { text: `${notice}\nSession creation rejected for "One off" at ${source}.\n${LIMIT.trimEnd()}`, actions: ["retry"] })
  assert.match(errors[1]!.text, /^Couldn't launch One off\.\nDirectory created: .*\nA session named "One off" is already running/)
  assert.ok(ending.end === "fail" && ending.text.startsWith("New session state unknown; Retry if needed.\n" +
    `Retry unavailable: the earlier request may still be running.\n${notice}\nSession One off at ${source} (rex exit 1).`))
  assert.deepEqual(creations(), [1, 1])
  assert.equal(hints[1], `${notice}\nNew session state unknown; Retry if needed.\n` +
    "Retry unavailable: the earlier request may still be running.")
  assert.deepEqual(created(), [])
})

test("another directory in the place of the one created for the launch is neither used nor removed, and Retry can't help", async (t) => {
  const { fx, run, adhoc, created } = scratch(t)
  const source = fx.path("work/new")
  const identity = createdDirectory(source)
  fx.setFlag("create-error", LIMIT)
  const { ending } = await run(adhoc(source, { created: identity }), [() => {
    fx.clearFlag("create-error")
    renameSync(source, `${source}.old`)
    mkdirSync(source)
    writeFileSync(join(source, "theirs"), "untouched")
    // Without a birth time, one with a recycled inode would match what was recorded.
    const { dev, ino } = lstatSync(source)
    Object.assign(identity, { dev, ino, birthtimeMs: undefined })
    return "retry"
  }])
  assert.deepEqual(ending, { end: "fail", code: 1, text: `Couldn't launch One off.\nDirectory created: ${source}\n` +
    `Created directory was replaced: ${source}\nNo session creation was requested this time.` })
  assert.deepEqual(readdirSync(source), ["theirs"])
  assert.deepEqual(created(), [])
})

test("nothing is launched once the directory created for it is gone", async (t) => {
  const { fx, run, adhoc } = scratch(t)
  const source = fx.path("work/new")
  const request = adhoc(source, { created: createdDirectory(source) })
  rmSync(source, { recursive: true })
  assert.deepEqual((await run(request)).ending, { end: "fail", code: 1,
    text: `Couldn't launch One off.\nDirectory created: ${source}\nCreated directory is no longer at this path: ${source}` })
  assert.deepEqual(fx.calls(), [])
})

/** A launch in a directory that was created for it, once its session exists. */
interface Handoff {
  arrange(launch: ReturnType<typeof scratch>): void
  /** What changes before the user's Retry, if the focus is refused. */
  beforeRetry?(fx: Fixture): void
  /** What the launch fails with. Without it, it goes through: `notice` alone isn't worth stopping for. */
  failure?(source: string, notice: string): string | RegExp
  /** The switch isn't accepted, or its uses can't be recorded. */
  unused?: true
}
const handoffs: Record<string, Handoff> = {
  "a refused focus": {
    arrange: ({ fx }) => fx.setFlag("deny-focus"),
    beforeRetry: (fx) => fx.clearFlag("deny-focus"),
  },
  "a session that's gone on Retry": {
    arrange: ({ fx }) => fx.setFlag("deny-focus"),
    beforeRetry: (fx) => fx.setSessions(SESSIONS),
    unused: true,
    failure: (source, notice) => `Session created (${CREATED} at ${source}); couldn't focus its first pane.\n` +
      `That session is no longer running (${CREATED}).\nNothing was recreated or substituted.\n${notice}`,
  },
  "a session that's gone before the switch": {
    arrange: ({ fx }) => fx.setFlag("vanish-before-switch"),
    unused: true,
    failure: (source, notice) => `Session created (${CREATED} at ${source}); couldn't switch to it.\n` +
      `That session is no longer running (${CREATED}). Nothing was recreated or substituted.\n${notice}`,
  },
  "an unconfirmed switch": {
    arrange: ({ fx }) => fx.setFlag("switch-error", "Error: client timed out (status=504 code=timeout)\n"),
    unused: true,
    failure: (source, notice) => `Session created (${CREATED} at ${source}); switch request not confirmed.\n` +
      `Error: client timed out (status=504 code=timeout)\n\n${SWITCH_GUIDANCE}\n${notice}`,
  },
  "a history that can't be saved": {
    arrange: ({ context }) => mkdirSync(context.state.path),
    failure: (source, notice) => new RegExp(`^${notice}\nSession created; history could not be saved\\.\n[^]*\n` +
      `Focus and app-switch requests accepted for ${CREATED} at ${source}\\.$`),
  },
  "a record of uses that can't be read or saved": {
    arrange({ fx }) {
      rmSync(fx.path("state/uses"))
      mkdirSync(fx.path("state/uses"))
    },
    unused: true,
  },
  "a session without a first pane": {
    arrange: ({ fx }) => fx.setFlag("create-unknown", { code: 0, stdout: JSON.stringify({ session_id: "session:bare", initial_windows: [] }) }),
    unused: true,
    failure: (source, notice) => `Session created (session:bare at ${source}); no first pane ID returned for focus.\n${notice}`,
  },
}
for (const [name, { arrange, beforeRetry, failure, unused }] of Object.entries(handoffs)) {
  test(`a directory created for the launch is named in what is said about the handoff too: ${name}`, async (t) => {
    const launch = scratch(t)
    const { fx, run, adhoc, uses, created } = launch
    const source = fx.path("work/new")
    const notice = `Directory created: ${source}`
    arrange(launch)
    const { ending, errors, hints } = await run(adhoc(source, { created: createdDirectory(source) }), beforeRetry && [() => {
      beforeRetry(fx)
      return "retry"
    }])
    assert.deepEqual(errors, beforeRetry ? [{ actions: ["retry"], text: `Session created (${CREATED} at ${source}); ` +
      `couldn't focus its first pane.\nError: block not available (status=404 code=not_found)\n\n${notice}` }] : [])
    const origin = { kind: "adhoc", preset_id: "dev", source_dir: source, base_name: "One off" }
    assert.deepEqual(uses(), unused ? [] : [{ sessionId: CREATED, presetId: "dev" }, { sessionId: CREATED, launch: { origin, root: source } }])
    assert.ok(hints.slice(1).every((hint) => hint.includes(notice) || hint.startsWith("Checking running session")), hints.join("\n\n"))
    if (failure === undefined) {
      assert.deepEqual(ending, launched)
      assert.deepEqual(created(), [["One off", source]])
      return
    }
    assert.ok(ending.end === "fail" && ending.code === 1, JSON.stringify(ending))
    const expected = failure(source, notice)
    if (typeof expected === "string") assert.equal(ending.text, expected)
    else assert.match(ending.text, expected)
  })
}
