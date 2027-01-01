// A new clone's branches in the launcher: the only one is taken, several are listed, and what is launched.
// Covers B29 (the refresh, the branch taken unasked), B30-B32 (back to which screen, what is launched) and B33 (what stays on
// disk). The branch screens' own cases are in branches-ui.test.ts.
import assert from "node:assert/strict"
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { test } from "node:test"
import type { LaunchRequest } from "../../src/app/hooks/launch.ts"
import { ORIGIN_FETCH, verifiedBare } from "../../src/clone/repository.ts"
import { verifySelectedCheckout } from "../../src/git/worktree-create.ts"
import { waitFor as until } from "../support/git-fixture.ts"
import { detailsOf, enterOf, railOf, rowsOf } from "../support/screen.ts"
import {
  ID, SSH, HTTPS, CLONING, FETCHING, EXISTS, FORM, FOLDER, BRANCHES, fixture, request,
} from "../support/clone-screens.ts"

/** The one launch, which must be in a checkout of `source`; and that this is where it launches now. */
async function assertLaunched(launches: LaunchRequest[], expected: ReturnType<typeof request>, target: string) {
  assert.equal(launches.length, 1)
  const { destination, ...launch } = launches[0]!
  assert.deepEqual(launch, expected)
  assert.ok(destination?.kind === "checkout")
  const verified = await verifySelectedCheckout(expected.sourceDir, destination.snapshot, { verifyBare: verifiedBare })
  assert.equal(verified.target, target)
}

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
