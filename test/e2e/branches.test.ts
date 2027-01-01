// Create worktree… in the bundled launcher, in a PTY, from home to the launched session. The screens' own cases are in
// test/unit/branches-ui.test.ts. Covers B31–B33, B39 and B40 with B10 and B42. Fixture evidence only: scratch
// repositories with a local origin, and the stand-in rex.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import type { Origin } from "../../src/types.ts"
import { CLIENT, HOST_SESSION, RETURN_BLOCK, SESSIONS, createFixture, until } from "../support/fixture.ts"
import { writeProgram } from "../support/stand-in.ts"

const CREATED = "session:created-1"
const atlas: Origin = { kind: "project", project_id: "atlas" }

/** Container "atlas" with the branch fix/picker, and "origin.git", which also has topic, one commit further. */
function launcher(t: Parameters<typeof createFixture>[0]) {
  const fx = createFixture(t)
  fx.env.GIT_ALLOW_PROTOCOL = "file"
  const git = fx.useGit()
  const [seed, origin, container] = [fx.path("seed"), fx.path("origin.git"), fx.path("atlas")]
  const bare = path.join(container, ".bare")
  git("init", "-q", seed)
  const commit = (message: string) => {
    git("-C", seed, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "commit", "-q", "--allow-empty", "-m", message)
    return git("-C", seed, "rev-parse", "HEAD")
  }
  for (const repository of [origin, bare]) git("init", "-q", "--bare", repository)
  fs.writeFileSync(path.join(container, ".git"), "gitdir: ./.bare\n")
  const local = commit("local")
  git("-C", seed, "push", "-q", bare, "HEAD:refs/heads/fix/picker")
  const published = commit("published")
  git("-C", seed, "push", "-q", origin, "HEAD:refs/heads/topic")
  git("-C", bare, "remote", "add", "origin", origin)

  const stateFile = fx.path("state/rex/sesessionist/mru.json")
  return {
    fx, git, container, local, published, stateFile,
    head: (checkout: string) => [git("-C", checkout, "symbolic-ref", "--short", "HEAD"), git("-C", checkout, "rev-parse", "HEAD")],
    readState: () => JSON.parse(fs.readFileSync(stateFile, "utf8")),
    launched: () => fx.sessions().find(({ session_id }) => session_id === CREATED)!,
    /** From home, through the worktree chooser, to the branch list. */
    async branches() {
      const definitions = { version: 1, presets: { dev: { tabs: [{ layout: {} }] } },
        projects: { atlas: { preset: "dev", name: "Atlas", root: container } } }
      const app = fx.spawnApp({ args: ["--client", CLIENT, "--host-session", HOST_SESSION, "--return-block", RETURN_BLOCK,
        "--definitions", JSON.stringify(definitions)] })
      await app.waitFor("● running")
      app.write("atlas")
      await app.waitFor("Atlas  atlas")
      app.press("enter")
      await app.waitFor("Create first worktree…")
      app.press("enter")
      await app.waitFor("Which branch?")
      return app
    },
  }
}

test("a local branch's new checkout becomes the session's directory and name, and the project its origin", async (t) => {
  const { fx, container, local, branches, head, launched, readState } = launcher(t)
  const checkout = path.join(container, "fix-picker")
  const app = await branches()
  await app.waitFor("Session   Atlas · fix-picker")
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual(head(checkout), ["fix/picker", local])
  assert.equal(launched().label, "Atlas · fix-picker")
  assert.match(JSON.stringify(launched().request), new RegExp(`"cwd":"${checkout}"`))
  assert.deepEqual(readState(), { version: 1, entries: [atlas], sessions: { [CREATED]: { root: checkout, preset_id: "dev", origin: atlas } } })
  assert.equal(fx.selected(), CREATED)
})

test("a name on origin becomes a tracking branch; a refused launch keeps its checkout, which Back then lists", async (t) => {
  const { fx, git, container, published, stateFile, branches, head, launched } = launcher(t)
  fx.setSessions([...SESSIONS, { session_id: "session:twin", label: "Atlas · topic" }])
  const checkout = path.join(container, "topic")
  const app = await branches()
  app.write("topic")
  await app.waitFor("Review the new branch topic")
  app.press("enter")
  await app.waitFor(`origin/topic at ${published}`)
  assert.equal(fs.existsSync(checkout), false)
  app.press("enter")
  await app.waitFor("already running")
  assert.deepEqual(head(checkout), ["topic", published])
  assert.equal(git("-C", checkout, "rev-parse", "--symbolic-full-name", "@{upstream}"), "refs/remotes/origin/topic")
  assert.equal(fs.existsSync(stateFile), false, "preparing a checkout isn't a launch")
  fx.setSessions(SESSIONS)
  app.press("b")
  await app.waitFor("Atlas  atlas")
  app.press("enter")
  await app.waitFor("Session   Atlas · topic") // the chooser has it now
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  assert.equal(launched().label, "Atlas · topic")
})

test("closing the pane during a creation stops Git and leaves no empty directory", async (t) => {
  const { fx, git, container, branches } = launcher(t)
  const adding = fx.path("adding")
  writeProgram(fx.path("bin/git"), `case " $* " in *' worktree add '*) echo $$ >'${adding}'; exec /bin/sleep 60 ;; esac
exec '${path.join(git("--exec-path"), "git")}' "$@"
`)
  const app = await branches()
  app.press("enter")
  const pid = Number(await until(() => fs.existsSync(adding) && fs.readFileSync(adding, "utf8"), "git worktree add"))
  assert.ok(fs.existsSync(path.join(container, "fix-picker")))
  await app.kill("SIGHUP")
  assert.throws(() => process.kill(pid, 0), { code: "ESRCH" })
  assert.deepEqual(fs.readdirSync(container).sort(), [".bare", ".git"])
  assert.equal(fx.calls().some(({ args }) => args[2] === "session.create"), false)
})
