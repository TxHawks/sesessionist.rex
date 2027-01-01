// The launcher as the Rex action's pane opens it, with one project, for test/e2e/launch*. Fixture evidence only: no real Rex is
// involved.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import type { Definitions, Origin, StateDoc } from "../../src/types.ts"
import { CLIENT, HOST_SESSION, RETURN_BLOCK, createFixture } from "./fixture.ts"
import type { App, AppOptions } from "./terminal.ts"

export const LIST = ["api", "call", "session.list"]
export const READY = "● running"
export const CREATED = "session:created-1"
export const FOCUS = ["focus", "-s", CREATED, "block:created-1-0-0"]
export const SWITCH = ["do", "session.select", `session_id=${CREATED}`]
export const BLOCKED = "Retry unavailable: the earlier request may still be running."
export const atlas: Origin = { kind: "project", project_id: "atlas" }
export const other: Origin = { kind: "project", project_id: "other" }

export function launcher(t: Parameters<typeof createFixture>[0]) {
  const fx = createFixture(t)
  const work = fx.path("work")
  fs.mkdirSync(work)
  fs.symlinkSync(work, fx.path("home/alias"))
  const definitions: Definitions = {
    version: 1,
    presets: { dev: { label: "Dev", tabs: [
      { label: "Editor", layout: { split: "columns", ratio: 0.7, first: {}, second: { split: "rows", first: { label: "logs" }, second: {} } } },
      { layout: {} },
    ] } },
    projects: { atlas: { preset: "dev", name: "☀ Atlas", root: "alias" } },
  }
  const stateFile = fx.path("state/rex/sesessionist/mru.json")
  const open = (options: Partial<AppOptions> = {}) => fx.spawnApp({
    args: ["--client", CLIENT, "--host-session", HOST_SESSION, "--return-block", RETURN_BLOCK,
      "--definitions", JSON.stringify(definitions)],
    ...options,
  })
  return {
    fx, work, definitions, stateFile, open,
    /** Open the launcher with the project highlighted. */
    async select(options?: Partial<AppOptions>) {
      const app = open(options)
      await app.waitFor(READY)
      // Only the projects: a running ☀ Atlas comes before the project atlas.
      app.press("tab")
      app.press("tab")
      app.write("atlas")
      await app.waitFor(`${definitions.projects.atlas!.name}  atlas`)
      return app
    },
    /** Open the launcher, create this directory on the layout's folder screen, and go on to the name. */
    async createSource(source: string) {
      const app = open()
      await app.waitFor(READY)
      app.write("dev")
      await app.waitFor("Choose a folder for Dev")
      app.press("enter")
      await app.waitFor("Folder")
      app.write(source)
      await app.waitFor("Create and start in")
      app.press("enter")
      await app.waitFor(`Start ${path.basename(source)} in `)
      return app
    },
    writeState(doc: Partial<StateDoc> | string) {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true })
      fs.writeFileSync(stateFile, typeof doc === "string" ? doc : JSON.stringify({ version: 1, entries: [], sessions: {}, ...doc }))
    },
    readState: () => JSON.parse(fs.readFileSync(stateFile, "utf8")) as StateDoc,
    /** The requests so far, without the arguments of session.create. */
    requests: () => fx.calls().map(({ args }) => (args[2] === "session.create" ? "create" : args)),
    creations: () => fx.calls().filter(({ args }) => args[2] === "session.create").map(({ code }) => code),
    target: () => fx.sessions().find(({ session_id }) => session_id === CREATED)!,
  }
}

export const text = (app: App) => app.screen().map((line) => line.trimEnd()).join("\n")
/** The screen as one line, for texts that wrap. */
export const flat = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean).join(" ")
export const says = (what: string) => (lines: string[]) => flat(lines).includes(what)

export async function dismissed(app: App, code = 1) {
  app.press("esc")
  assert.equal(await app.waitExit(), code)
}
