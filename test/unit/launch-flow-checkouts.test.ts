// The launch flow in a checkout or a repository, with a scripted user instead of screens.
// Fixture evidence only: no real Rex is involved.
import assert from "node:assert/strict"
import { mkdirSync, renameSync, rmSync, symlinkSync } from "node:fs"
import { basename, join } from "node:path"
import { test } from "node:test"
import type { TestContext } from "node:test"
import type { WorktreeChoice, WorktreeRequest } from "../../src/app/hooks/worktree.ts"
import { withCreationLock } from "../../src/launch/lock.ts"
import { switchToRunning } from "../../src/switch/flow.ts"
import { destinationSnapshot, directoryIdentity } from "../../src/worktrees/discover.ts"
import type { Destination } from "../../src/worktrees/discover.ts"
import { SESSIONS } from "../support/fixture.ts"
import { ScratchGit } from "../support/git-fixture.ts"
import { CREATED, scratch, launched } from "../support/launch-flow.ts"

/** A repository `atlas` with one checkout, `review`. */
const withReview = ScratchGit.template((git) => {
  git.addCheckout(git.bareContainer("atlas"), "review", "review")
  return {}
})
const scratchWithReview = (t: TestContext) => scratch(t, withReview(t).scratch)

const checkout = (destinations: Destination[], leaf: string): WorktreeChoice =>
  ({ kind: "checkout", snapshot: destinationSnapshot(destinations.find(({ path }) => basename(path) === leaf)!) })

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

test("a checkout that a running session uses leads to that session, which has a use, but the layout has none", async (t) => {
  const { fx, git, run, adhoc, creations, uses } = scratchWithReview(t)
  const sessionId = SESSIONS[3]!.session_id
  const { ending } = await run(adhoc(git.path("atlas")), [], (_asked, app) => switchToRunning(app, { sessionId }))
  assert.deepEqual([ending, creations(), fx.selected()], [launched, [], sessionId])
  assert.deepEqual(uses(), [{ sessionId }])
})

test("Back in the chooser leaves the launch, with nothing created; a click on a step of the draft leads to that", async (t) => {
  const { git, run, adhoc, creations } = scratchWithReview(t)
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
  const { git, run, adhoc, creations } = scratchWithReview(t)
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
