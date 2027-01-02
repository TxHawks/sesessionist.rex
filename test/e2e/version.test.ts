// Which version the launcher says it is, when it runs from a copy of the plugin's directory with Git files of its own: on its
// screens, as the Rex action and the startup picker open it, and with --version. How Git's files are read is in
// test/unit/version.test.ts, and where there's room for it in test/unit/frame.test.ts.
// Fixture evidence only: no real Rex is involved.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { CLIENT, HOST_SESSION, createFixture, runsNative } from "../support/fixture.ts"
import type { Fixture } from "../support/fixture.ts"
import { REPO } from "../support/startup.ts"

const COMMIT = "7cad8631e0f0c5a3b2d4968877665544332211ff"
const LAUNCHER = ["--client", CLIENT, "--host-session", HOST_SESSION, "--definitions", '{"version":1,"presets":{},"projects":{}}']
const READY = "● running" // the first row's details: the sessions are there

/** The plugin's directory with `branch` checked out, or without Git's files. Returns the launcher's command. */
function checkout(fx: Fixture, name: string, branch?: string) {
  const root = fx.path(name)
  for (const part of ["bin", "libexec", "dist"]) {
    fs.cpSync(path.join(REPO, part), path.join(root, part), { recursive: true, verbatimSymlinks: true, preserveTimestamps: true })
  }
  if (branch !== undefined) {
    fs.mkdirSync(path.join(root, ".git/refs/heads"), { recursive: true })
    fs.writeFileSync(path.join(root, ".git/HEAD"), `ref: refs/heads/${branch}\n`)
    fs.writeFileSync(path.join(root, ".git/refs/heads", branch), `${COMMIT}\n`)
  }
  return { root, command: ["/bin/sh", path.join(root, "bin/sesessionist")] }
}

test("a launcher from another branch than main says so on every screen, also for the startup picker", async (t) => {
  const fx = createFixture(t)
  const { command } = checkout(fx, "tried", "filter-frecency")
  const cue = /SE\/SESSION\/IST +filter-frecency 7cad863 /
  const app = fx.spawnApp({ command, args: LAUNCHER, cols: 100 })
  await app.waitFor(READY)
  assert.match(app.screen()[1]!, cue)
  app.press("alt+f")
  assert.match((await app.waitFor("Folder"))[1]!, cue)

  const picker = fx.spawnApp({ command, args: [...LAUNCHER, "--startup"], cols: 100 })
  await picker.waitFor(READY)
  assert.match((await picker.waitFor("Startup host stays open."))[1]!, cue)
})

test("the installed version's launcher, or one without Git's files, says nothing of it", async (t) => {
  const fx = createFixture(t)
  for (const branch of ["main", undefined]) {
    const app = fx.spawnApp({ command: checkout(fx, `on-${branch}`, branch).command, args: LAUNCHER, cols: 100 })
    await app.waitFor(READY)
    assert.match(app.screen()[1]!, /^ +SE\/SESSION\/IST +⌥ F folder/)
  }
})

test("--version says the version, the build and the plugin's directory, on main, too, and asks nothing of Rex", async (t) => {
  const fx = createFixture(t)
  const answer = async (branch?: string, runtime = "") => {
    const { root, command } = checkout(fx, `on-${branch}`, branch)
    const ran = await fx.run(["/usr/bin/env", "-u", "REX_SERVER", `SESESSIONIST_RUNTIME=${runtime}`, ...command, "--version"])
    assert.deepEqual([ran.code, ran.stderr], [0, ""])
    return ran.stdout.replace(root, "ROOT")
  }
  const build = runsNative() ? "native build" : "bundle"
  assert.equal(await answer("filter-frecency"), `sesessionist filter-frecency 7cad863, ${build}\nROOT\n`)
  assert.equal(await answer("main", "node"), "sesessionist main 7cad863, bundle\nROOT\n")
  assert.equal(await answer(), `sesessionist, ${build}\nROOT\n`)
  assert.deepEqual(fx.calls(), [])
})
