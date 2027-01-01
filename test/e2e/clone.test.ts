// Clone repo in the bundled launcher, in a PTY, from home to the launched session. The screens' own cases are in
// test/unit/clone-ui.test.ts. Fixture evidence only: the stand-in rex, and scratch repositories. GitHub's address reaches
// only a local bare repository, through a transport that logs each contact; Git is allowed no other protocol than it and
// local files. The suggested ~/code/widget is in the fixture's HOME.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { readUses } from "../../src/state/uses.ts"
import type { Definitions, Origin, StateDoc } from "../../src/types.ts"
import { CLIENT, HOST_SESSION, RETURN_BLOCK, SESSIONS, createFixture } from "../support/fixture.ts"
import { ScratchGit, isRunning, waitFor as until } from "../support/git-fixture.ts"
import type { App } from "../support/terminal.ts"

const SSH = "git@github.com:acme/widget.git"
const CREATED = "session:created-1"
const LIST = ["api", "call", "session.list"]
const FOCUS_BACK = ["focus", "-s", HOST_SESSION, RETURN_BLOCK]
const REFUSED = "↵ b back | r retry | esc dismiss"
const OTHER_ORIGIN = "Requested acme/widget, but the destination origin identifies other/widget."

function launcher(t: Parameters<typeof createFixture>[0]) {
  const fx = createFixture(t)
  // In the launcher's TMPDIR, where the transport keeps its log and finds its mode. The fixture removes it all.
  const scratch = new ScratchGit(fx.path("tmp"))
  const seed = scratch.init("seed")
  const main = scratch.commit(seed, "seed", { readme: "hello\n" })
  const remote = scratch.path("remote.git")
  scratch.git("clone", "-q", "--bare", "--", seed, remote)
  const origin = scratch.hostedOrigin(remote, SSH)
  const { GIT_CONFIG_GLOBAL, GIT_ALLOW_PROTOCOL } = scratch.env as Record<string, string>
  fx.env.PATH += `:${scratch.env.PATH}`
  fx.env.SESESSIONIST_PATH = fx.env.PATH! // without Homebrew's directory
  Object.assign(fx.env, { GIT_CONFIG_GLOBAL, GIT_ALLOW_PROTOCOL, GIT_SSH_COMMAND: "/usr/bin/false" })

  const definitions: Definitions = { version: 1, projects: {}, presets: {
    code: { label: "Workspace", tabs: [{ label: "Code tab", layout: {} }] },
    dev: { tabs: [{ label: "Editor", layout: { split: "columns", first: {}, second: {} } }, { label: "Shell", layout: {} }] },
  } }
  const stateFile = fx.path("state/rex/sesessionist/mru.json")
  const destination = fx.path("home/code/widget")
  return {
    fx, scratch, main, origin, destination, stateFile,
    git: (...args: string[]) => scratch.git("-C", destination, ...args).trim(),
    readState: () => JSON.parse(fs.readFileSync(stateFile, "utf8")) as StateDoc,
    writeState(doc: StateDoc) {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true })
      fs.writeFileSync(stateFile, JSON.stringify(doc))
    },
    /** The label of the session that was created, its tabs, and the directory of each pane. */
    launched() {
      const { label, request } = fx.sessions().find(({ session_id }) => session_id === CREATED)!
      const text = JSON.stringify(request)
      return { label, tabs: [...text.matchAll(/"window_label":"([^"]*)"/g)].map(([, tab]) => tab),
        directories: [...text.matchAll(/"cwd":"([^"]*)"/g)].map(([, cwd]) => cwd) }
    },
    creations: () => fx.calls().filter(({ args }) => args[2] === "session.create").length,
    /** From home through the form to the folder screen, which suggests ~/code/widget, or has it already. */
    async toFolder({ address = "acme/widget", name, preset }: { address?: string; name?: string; preset?: string } = {}): Promise<App> {
      const app = fx.spawnApp({ cols: 160, args: ["--client", CLIENT, "--host-session", HOST_SESSION,
        "--return-block", RETURN_BLOCK, "--definitions", JSON.stringify(definitions)] })
      await app.waitFor("● running")
      app.press("alt+g")
      await app.waitFor("Clone from GitHub")
      app.write(address)
      await app.waitFor(typed("github.com/acme/widget"))
      app.press("tab")
      if (preset !== undefined) app.write(preset)
      await app.waitFor(preset === undefined ? "Workspace (code)" : `Layout    ${preset}  `)
      app.press("tab")
      if (name !== undefined) {
        app.press("ctrl+u")
        app.write(name)
      }
      await app.waitFor(typed(name ?? "widget"))
      app.press("enter")
      await app.waitFor(/● +Folder/)
      return app
    },
  }
}

const adhoc = (preset_id: string, source_dir: string, base_name: string): Origin =>
  ({ kind: "adhoc", preset_id, source_dir, base_name })
/** The form's field that takes the keys starts with this. The emulator gives ⚡ one cell, tui two: see home.test.ts. */
const typed = (text: string) => (lines: string[]) => lines.some((line) => line.split(/⚡.? +/)[1]?.startsWith(text))
/** The screen as one line, for texts that wrap. */
const flat = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean).join(" ")
const says = (what: string) => (lines: string[]) => flat(lines).includes(what)

test("a new clone's only branch is launched under the draft's name, with the code preset; history has the draft", async (t) => {
  const { fx, main, origin, destination, git, stateFile, toFolder, launched, readState } = launcher(t)
  const app = await toFolder({ address: "https://github.com/acme/widget.git", name: "Review" })
  await app.waitFor("Clone into ~/code/widget as Review with Workspace")
  assert.deepEqual(origin.contacts(), [])
  assert.equal(fs.existsSync(path.dirname(destination)), false)
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  const checkout = path.join(destination, "main")
  assert.deepEqual(launched(), { label: "Review · main", tabs: ["Code tab"], directories: [checkout] })
  assert.deepEqual([git("-C", "main", "symbolic-ref", "HEAD"), git("-C", "main", "rev-parse", "HEAD")], ["refs/heads/main", main])
  assert.deepEqual(fs.readdirSync(destination).sort(), [".bare", ".git", "main"])
  assert.deepEqual(fs.readdirSync(path.dirname(destination)), ["widget"])
  assert.deepEqual(origin.contacts(), [SSH, SSH])
  const draft = adhoc("code", destination, "Review")
  assert.deepEqual(readState(), { version: 1, entries: [draft], sessions: { [CREATED]: { root: checkout, preset_id: "code", origin: draft } } })
  assert.deepEqual(readUses(stateFile).uses.map(({ presetId }) => presetId), ["code", undefined, undefined])
  assert.equal(fx.selected(), CREATED)
})

test("a refused launch keeps the clone, its checkout and the history; Retry checks the origin again", async (t) => {
  const { fx, destination, stateFile, git, writeState, toFolder, creations } = launcher(t)
  const previous: StateDoc = { version: 1, entries: [{ kind: "project", project_id: "previous" }], sessions: {} }
  writeState(previous)
  fx.setSessions([...SESSIONS, { session_id: "session:twin", label: "widget · main" }])
  const app = await toFolder()
  app.press("enter")
  await app.waitFor(REFUSED)
  assert.ok(says(`Couldn't launch from ${destination} with layout code. A session named "widget · main" is already running`)(app.screen()), flat(app.screen()))
  fx.setSessions(SESSIONS)
  git("remote", "set-url", "origin", "git@github.com:other/widget.git")
  app.press("r")
  await app.waitFor(says(OTHER_ORIGIN))
  app.press("b")
  await app.waitFor("already there")
  app.press("enter")
  await app.waitFor(says(`${OTHER_ORIGIN} Choose another destination.`))
  app.press("ctrl+c")
  assert.equal(await app.waitExit(), 0)
  assert.equal(git("-C", "main", "symbolic-ref", "HEAD"), "refs/heads/main")
  assert.deepEqual([creations(), JSON.parse(fs.readFileSync(stateFile, "utf8"))], [0, previous])
  assert.deepEqual(fx.calls().at(-1)!.args, FOCUS_BACK)
})

test("an existing repository is launched in at its own directory, every pane, whatever its checkouts", async (t) => {
  const { fx, scratch, origin, destination, git, toFolder, launched, creations, readState } = launcher(t)
  scratch.git("clone", "-q", "--bare", "--", scratch.path("seed"), destination)
  git("remote", "set-url", "origin", "https://github.com/Acme/widget")
  git("worktree", "add", "-q", fx.path("elsewhere"), "main")
  fx.setSessions([...SESSIONS, { session_id: "session:twin", label: "REVIEW" }])
  const app = await toFolder({ name: "Review", preset: "dev" })
  app.press("enter")
  await app.waitFor("Repository already exists")
  app.press("enter")
  await app.waitFor(REFUSED)
  fx.setSessions(SESSIONS)
  git("remote", "set-url", "origin", "git@github.com:other/widget.git")
  app.press("r")
  await app.waitFor(says(OTHER_ORIGIN))
  assert.equal(creations(), 0)
  git("remote", "set-url", "origin", SSH)
  app.press("r")
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual(launched(), { label: "Review", tabs: ["Editor", "Shell"], directories: [destination, destination, destination] })
  const draft = adhoc("dev", destination, "Review")
  assert.deepEqual(readState(), { version: 1, entries: [draft], sessions: { [CREATED]: { root: destination, preset_id: "dev", origin: draft } } })
  assert.deepEqual(origin.contacts(), [])
})

test("a session that already runs in the new checkout is switched to, and its own origin promoted", async (t) => {
  const { fx, destination, git, writeState, readState, toFolder, creations } = launcher(t)
  const running = SESSIONS[3]!.session_id
  const [original, recent]: Origin[] = [{ kind: "project", project_id: "original" }, { kind: "project", project_id: "recent" }]
  const sessions = { [running]: { root: path.join(destination, "main"), preset_id: "dev", origin: original! } }
  writeState({ version: 1, entries: [recent!, original!], sessions })
  const app = await toFolder()
  app.press("enter")
  await app.waitFor(`running  ${running}`)
  assert.equal(fx.selected(), undefined)
  app.press("enter")
  assert.equal(await app.waitExit(), 0)
  assert.deepEqual([fx.selected(), creations()], [running, 0])
  assert.deepEqual(readState(), { version: 1, entries: [original, recent], sessions })
  assert.equal(git("-C", "main", "symbolic-ref", "HEAD"), "refs/heads/main")
})

for (const [how, end] of [
  ["Ctrl-C", async (app: App) => (app.press("ctrl+c"), assert.equal(await app.waitExit(), 0))],
  ["closing the pane", async (app: App) => void (await app.kill("SIGHUP"))],
] as const) test(`${how} during a clone ends the transport and leaves only the directory that holds the clones`, async (t) => {
  const { fx, origin, destination, toFolder, stateFile } = launcher(t)
  origin.mode("hold")
  const app = await toFolder()
  app.press("enter")
  await app.waitFor(`Cloning ${SSH}`)
  const transport = await until("a held transport", () => origin.held())
  const [stage] = fs.readdirSync(path.dirname(destination))
  assert.match(stage!, /^\.rex-clone-/)
  await end(app)
  assert.equal(isRunning(transport), false)
  assert.deepEqual(fs.readdirSync(path.dirname(destination)), [])
  assert.deepEqual(fx.calls().map(({ args }) => args), how === "Ctrl-C" ? [LIST, FOCUS_BACK] : [LIST])
  assert.equal(fs.existsSync(stateFile), false)
})
