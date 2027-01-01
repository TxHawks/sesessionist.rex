// The worktree chooser in the bundled launcher, in a PTY (B34-B38, B42, B10). Fixture evidence only.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import type { Association, Origin } from "../../src/types.ts"
import { CLIENT, HOST_SESSION, RETURN_BLOCK, SESSIONS, createFixture } from "../support/fixture.ts"

const BETA = SESSIONS[3]!.session_id
const atlas: Origin = { kind: "project", project_id: "atlas" }

function launcher(t: Parameters<typeof createFixture>[0]) {
  const fx = createFixture(t)
  const git = fx.useGit()
  const container = fx.path("atlas")
  git("init", "-q", "--bare", path.join(container, ".bare"))
  fs.writeFileSync(path.join(container, ".git"), "gitdir: ./.bare\n")
  const checkout = (leaf: string) => {
    git("-C", container, "worktree", "add", "-q", "--orphan", "-b", leaf, fx.path(leaf))
    return fx.path(leaf)
  }
  const stateFile = fx.path("state/rex/sesessionist/mru.json")
  const writeState = (sessions: Record<string, Association>) => {
    fs.mkdirSync(path.dirname(stateFile), { recursive: true })
    fs.writeFileSync(stateFile, JSON.stringify({ version: 1, entries: [], sessions }))
  }
  /** Home, with the project highlighted. */
  const open = async (root = container) => {
    const definitions = { version: 1, presets: { dev: { tabs: [{ layout: {} }] } }, projects: { atlas: { preset: "dev", name: "Atlas", root } } }
    const app = fx.spawnApp({ args: ["--client", CLIENT, "--host-session", HOST_SESSION, "--return-block", RETURN_BLOCK,
      "--definitions", JSON.stringify(definitions)] })
    await app.waitFor("● running")
    app.write("atlas")
    await app.waitFor("Atlas  atlas")
    return app
  }
  const select = async (root?: string) => {
    const app = await open(root)
    app.press("enter")
    await app.waitFor("Which worktree?")
    return app
  }
  const creations = () => fx.calls().filter(({ args }) => args[2] === "session.create")
  const readState = () => JSON.parse(fs.readFileSync(stateFile, "utf8"))
  return { fx, container, checkout, writeState, readState, open, select, creations }
}

test("launches in the chosen checkout's subdirectory, under its name, and records the project", async (t) => {
  const { fx, checkout, open, readState } = launcher(t)
  const source = path.join(checkout("review"), "apps/cli")
  const target = path.join(checkout("feature"), "apps/cli")
  for (const directory of [source, target]) fs.mkdirSync(directory, { recursive: true })
  checkout("docs") // without the subdirectory
  const app = await open(source)
  await app.waitFor("chosen after Enter · 2 of 3 usable")
  app.press("enter")
  await app.waitFor("Which worktree?")
  await app.waitFor("Session   Atlas · review")
  app.write("feature")
  await app.waitFor("Session   Atlas · feature")
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  const made = fx.sessions().find(({ session_id }) => session_id === "session:created-1")!
  assert.equal(made.label, "Atlas · feature")
  assert.match(JSON.stringify(made.request), new RegExp(`"cwd":"${target}"`))
  assert.deepEqual(readState().entries, [atlas])
  assert.equal(readState().sessions["session:created-1"].root, target)
  fx.assertNoUnsafeCalls()
})

test("`create` typed while the worktrees are looked up highlights Create worktree…, which waits for an Enter of its own", async (t) => {
  const { fx, checkout, open, creations } = launcher(t)
  checkout("review")
  const app = await open()
  const reply = fx.hold("list")
  app.press("enter")
  await reply.reached()
  app.write("create\r")
  await app.waitFor("No session has been requested yet.") // the wait's hint, long after the keys
  await reply.release()
  const chooser = (await app.waitFor("Create worktree…")).join("\n")
  assert.match(chooser, /⚡ +create/)
  assert.match(chooser, /▎.*Create worktree…/)
  app.press("enter")
  await app.waitFor("Which branch?")
  assert.deepEqual(creations(), [])
})

test("switches to the session that runs in the chosen checkout, creating nothing", async (t) => {
  const { fx, checkout, writeState, select, creations, readState } = launcher(t)
  const review = checkout("review")
  writeState({ [BETA]: { root: review, preset_id: "dev", origin: { kind: "project", project_id: "original" } } })
  const app = await select()
  await app.waitFor("Switch to beta")
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual(fx.calls().at(-1)!.args, ["do", "session.select", `session_id=${BETA}`])
  assert.deepEqual(creations(), [])
  assert.deepEqual(readState().entries, [{ kind: "project", project_id: "original" }])
})

test("refuses a switch once the displayed directory is gone, and sends nothing", async (t) => {
  const { fx, checkout, writeState, select } = launcher(t)
  const source = path.join(checkout("review"), "apps")
  const target = path.join(checkout("feature"), "apps")
  for (const directory of [source, target]) fs.mkdirSync(directory)
  writeState({ [BETA]: { root: target, preset_id: "dev", origin: atlas } })
  const app = await select(source)
  app.write("feature")
  await app.waitFor("Switch to beta")
  fs.rmdirSync(target)
  app.press("enter")
  await app.waitFor("Couldn't switch to the selected directory.")
  assert.match(app.screen().join("\n"), /Directory not found:/)
  app.press("esc")
  assert.equal(await app.waitExit(), 1)
  assert.equal(fx.calls().some(({ args }) => args[0] === "do"), false)
})

test("without checkouts, the container opens under the unsuffixed name; Back from the chooser returns to home", async (t) => {
  const { fx, container, select } = launcher(t)
  const app = await select()
  app.press("esc")
  await app.waitFor("Atlas  atlas")
  app.press("enter")
  await app.waitFor("Create first worktree…")
  app.press("down")
  await app.waitFor("Git       No checkouts")
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  const made = fx.sessions().find(({ session_id }) => session_id === "session:created-1")!
  assert.equal(made.label, "Atlas")
  assert.match(JSON.stringify(made.request), new RegExp(`"cwd":"${container}"`))
})
