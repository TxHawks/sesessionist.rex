// Whole flows that only the final review had checked (docs/review-final.md), each across parts whose own cases are
// elsewhere: a launch from the Startup command with a save warning, a named branch taken offline, and what a dismissed
// creation leaves in history.
// Covers B8-B12 with A13 (late replies), B33 (Retry, Continue offline) and B49-B51 (receipt after a launch).
// Fixture evidence only: the bundle in a PTY, scratch repositories with a local origin, and the stand-in rex, which
// removes a session from its list where Rex would also hang up its terminal.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import type { Origin, StateDoc } from "../../src/types.ts"
import { CLIENT, HOST_SESSION, RETURN_BLOCK, createFixture, until } from "../support/fixture.ts"
import type { Fixture } from "../support/fixture.ts"
import { SHELL_PROMPT, startupFixture } from "../support/startup.ts"

const LIST = ["api", "call", "session.list"]
const CREATED = "session:created-1"
const atlas: Origin = { kind: "project", project_id: "atlas" }

/** A launcher whose only project is Atlas, at `root`. */
function launcher(fx: Fixture, root: string) {
  const definitions = { version: 1, presets: { dev: { tabs: [{ layout: {} }] } },
    projects: { atlas: { preset: "dev", name: "Atlas", root } } }
  return {
    stateFile: fx.path("state/rex/sesessionist/mru.json"),
    /** Open it, and highlight the project. */
    async select(args: string[] = [], env = fx.env) {
      const app = fx.spawnApp({ env, args: ["--client", CLIENT, "--host-session", HOST_SESSION, "--return-block", RETURN_BLOCK,
        "--definitions", JSON.stringify(definitions), ...args] })
      await app.waitFor(/● running|Atlas {2}atlas/) // home; its own session isn't listed, so there may be only the project
      app.write("atlas")
      await app.waitFor("Atlas  atlas")
      return app
    },
    /** The requests so far, without the arguments of session.create. */
    requests: () => fx.calls().map(({ args }) => (args[2] === "session.create" ? "create" : args)),
  }
}

test("a project launched from the Startup command closes only the empty session it started from, after a save warning", async (t) => {
  const host = startupFixture(t)
  const { fx } = host
  const ids = () => fx.sessions().map(({ session_id }) => session_id)
  const starter = host.start()
  const { pane, socket } = await host.launcher(starter)
  assert.ok(socket, "the launcher was told where to send its receipt")
  const { stateFile, select } = launcher(fx, fx.env.HOME!)
  const app = await select(["--startup", "--notify-socket", socket], { ...fx.env, REX_BLOCK: pane })
  fs.mkdirSync(stateFile, { recursive: true }) // nothing can be saved in its place
  app.press("enter")
  await app.waitFor("Session created; history could not be saved.")
  const shown = (await app.waitFor(`Focus and app-switch requests accepted for ${CREATED}`)).join("\n")
  assert.doesNotMatch(shown, /could not notify the startup host/)
  assert.equal(fx.selected(), CREATED)
  assert.deepEqual(ids(), [HOST_SESSION, CREATED], "closed while the warning was still to be read")

  app.press("esc")
  const code = await app.waitExit()
  assert.equal(code, 0, "the Startup command closes its session only after a 0")
  host.endLauncher(code)
  // The stand-in removes a session before it logs the call and answers it, so the list alone comes too early. The Startup
  // command waits for each answer, and becomes the shell last, because no terminal is hung up here: then the log is complete.
  // Without the launcher's own receipt, it would become the shell too, but keep its session.
  await starter.waitFor(SHELL_PROMPT)
  const destroyed = fx.calls().filter(({ args }) => args[2] === "session.destroy").map(({ args }) => JSON.parse(args[3]!))
  assert.deepEqual(destroyed, [{ session_id: HOST_SESSION }])
  assert.deepEqual(ids(), [CREATED])
  assert.equal(fx.selected(), CREATED)
  assert.deepEqual(fs.readdirSync(stateFile), [])
})

test("a named branch whose origin stays away through a Retry continues offline, at the commit last fetched", async (t) => {
  const fx = createFixture(t)
  fx.env.GIT_ALLOW_PROTOCOL = "file"
  const git = fx.useGit()
  const [seed, origin, container] = [fx.path("seed"), fx.path("origin.git"), fx.path("atlas")]
  const [bare, checkout] = [path.join(container, ".bare"), path.join(container, "topic")]
  const commit = (message: string) => {
    git("-C", seed, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "commit", "-q", "--allow-empty", "-m", message)
    return git("-C", seed, "rev-parse", "HEAD")
  }
  git("init", "-q", "-b", "main", seed)
  for (const repository of [origin, bare]) git("init", "-q", "--bare", "-b", "main", repository)
  fs.writeFileSync(path.join(container, ".git"), "gitdir: ./.bare\n")
  commit("local")
  git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/main")
  const cached = commit("fetched")
  git("-C", seed, "push", "-q", origin, "HEAD:refs/heads/topic")
  git("-C", bare, "remote", "add", "origin", origin)
  git("-C", bare, "fetch", "-q", "origin")
  commit("not fetched") // so neither main nor origin's present tip can pass for the cached one
  git("-C", seed, "push", "-q", origin, "HEAD:refs/heads/topic")
  fs.renameSync(origin, fx.path("away.git"))

  const { select, requests } = launcher(fx, container)
  const app = await select()
  app.press("enter")
  await app.waitFor("Create first worktree…")
  app.press("enter")
  await app.waitFor("Which branch?")
  app.press("up")
  await app.waitFor("Choose a branch by exact name")
  app.press("enter")
  await app.waitFor("Enter the exact branch name")
  app.write("topic")
  await app.waitFor("Look up topic")
  app.press("enter")
  await app.waitFor("Failed attempt: 1")
  app.press("enter") // Retry
  await app.waitFor("Failed attempt: 2")
  app.press("down")
  await app.waitFor("↵ Continue offline")
  app.press("enter")
  await app.waitFor((lines) => lines.join(" ").replace(/\s+/g, " ").includes(`origin/topic (last fetched) at ${cached}`))
  assert.equal(fs.existsSync(checkout), false, "prepared before it was confirmed")
  app.press("enter")
  assert.equal(await app.waitExit(), 0)

  assert.equal(git("-C", checkout, "symbolic-ref", "HEAD"), "refs/heads/topic")
  assert.equal(git("-C", checkout, "rev-parse", "HEAD"), cached)
  assert.equal(git("-C", checkout, "rev-parse", "--symbolic-full-name", "@{upstream}"), "refs/remotes/origin/topic")
  const created = fx.sessions().filter(({ label }) => label === "Atlas · topic")
  assert.deepEqual(created.map(({ session_id }) => session_id), [CREATED])
  assert.match(JSON.stringify(created[0]!.request), new RegExp(`"cwd":"${checkout}"`))
  assert.equal(fx.selected(), CREATED)
  assert.equal(requests().filter((request) => request === "create").length, 1)
})

test("a creation dismissed before Rex replies is published once, after the reply, and nothing is handed off", async (t) => {
  const fx = createFixture(t)
  const { stateFile, select, requests } = launcher(fx, fx.env.HOME!)
  const publications = fx.recordPublications(stateFile)
  /** Which file is there, and when it was written: every publication changes it. */
  const version = () => {
    const found = fs.statSync(stateFile, { bigint: true, throwIfNoEntry: false })
    return found && `${found.ino} ${found.mtimeNs}`
  }
  const app = await select()
  const reply = fx.hold("create")
  app.press("enter")
  await reply.reached()
  await app.waitFor("New session state unknown")
  app.press("esc")
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual([version(), publications()], [undefined, []], "published before Rex replied")

  await reply.release()
  const first = await until(version, "the late reply to be recorded")
  const jobs = fx.path("tmp", `rex-sesessionist-${process.getuid!()}`)
  await until(() => !fs.readdirSync(jobs).some((name) => name.startsWith("job-")), "the job to end")
  assert.equal(version(), first, "published again")
  const recorded = publications().map((bytes) => JSON.parse(bytes) as StateDoc)
  assert.deepEqual(recorded, [{ version: 1, entries: [atlas],
    sessions: { [CREATED]: { root: fx.env.HOME, preset_id: "dev", origin: atlas } } }])
  assert.deepEqual(JSON.parse(fs.readFileSync(stateFile, "utf8")), recorded[0])
  // A call is listed once it's answered, so the held creation comes last: nothing was asked of Rex after its reply.
  assert.deepEqual(requests(), [LIST, LIST, ["focus", "-s", HOST_SESSION, RETURN_BLOCK], "create"])
  assert.equal(fx.selected(), undefined)
})
