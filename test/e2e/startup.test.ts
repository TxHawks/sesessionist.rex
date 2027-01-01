// Covers B43-B51: bin/sesessionist-startup as Rex's Startup command, in a real pseudo-terminal with
// the stand-in rex. The test plays the launcher pane: it sends the receipt and ends the pane. How it comes to the shell when
// it's interrupted or something fails is in startup-shell.test.ts. The session checks in detail:
// test/unit/startup-session.test.ts. Fixture evidence, not native Rex.
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { HOST_KEPT } from "../../src/startup/session.ts"
import { until } from "../support/fixture.ts"
import {
  HOST, REPO, SHELL_PROMPT, STARTER_BLOCK, TARGET, startupFixture, ids, assertShell, switchAway,
} from "../support/startup.ts"
import { writeProgram } from "../support/stand-in.ts"

test("a quiet home terminal offers the launcher; dismissing it leaves the login shell", async (t) => {
  const host = startupFixture(t)
  const starter = host.start({ env: { ...host.fx.env, REX_SESSION: TARGET.session_id, REX_CLIENT: "client:inherited" } })
  const { pane, socket } = await host.launcher(starter)
  assert.equal(pane, "block:launcher")
  assert.ok(fs.statSync(path.dirname(socket!)).isDirectory())
  assert.equal(fs.statSync(path.dirname(socket!)).mode & 0o777, 0o700)
  host.endLauncher()
  await assertShell(starter, host.fx.env.HOME!)
  assert.deepEqual(ids(host), [HOST.session_id])
  assert.equal(fs.existsSync(path.dirname(socket!)), false)
})

test("after a switch, the empty host's session is closed", async (t) => {
  const host = startupFixture(t)
  const starter = host.start()
  await switchAway(host, await host.launcher(starter))
  await assertShell(starter, host.fx.env.HOME!) // Rex would have hung up this terminal
  assert.deepEqual(ids(host), [TARGET.session_id])
})

test("work that appeared in the host while the launcher was open keeps it", async (t) => {
  const host = startupFixture(t)
  const starter = host.start()
  const launcher = await host.launcher(starter)
  host.setHost({ blocks: [STARTER_BLOCK, { block_id: "block:work", placement: "detached" }] })
  await switchAway(host, launcher)
  await starter.waitFor(`SE/SESSION/IST: ${HOST_KEPT}`)
  await assertShell(starter, host.fx.env.HOME!, { silent: false })
  assert.deepEqual(ids(host), [HOST.session_id, TARGET.session_id])
})

test("a command typed into the starter while the launcher is open keeps the host and reaches the shell", async (t) => {
  const host = startupFixture(t)
  const starter = host.start()
  const launcher = await host.launcher(starter)
  starter.write("echo ty")
  await starter.waitFor("echo ty")
  await switchAway(host, launcher)
  await starter.waitFor(HOST_KEPT)
  await starter.waitFor(`${SHELL_PROMPT}echo ty`)
  starter.write("ped\r")
  await starter.waitFor(/^typed$/m)
  assert.deepEqual(ids(host), [HOST.session_id, TARGET.session_id])
})

test("a change of width alone while Rex captures the screen: the launcher opens without a receipt socket", async (t) => {
  const host = startupFixture(t)
  const rex = host.fx.path("tools/rex")
  const capturing = host.fx.path("capturing")
  fs.renameSync(rex, host.fx.path("tools/model"))
  writeProgram(rex, `case " $* " in *" format "*)
  : >'${capturing}'
  while [ "$(/bin/stty size </dev/tty)" = "40 120" ]; do /bin/sleep .01; done
esac
exec '${host.fx.path("tools/model")}' "$@"
`)
  const starter = host.start()
  await until(() => fs.existsSync(capturing), "the capture")
  starter.resize(119, 40)
  assert.deepEqual(await host.launcher(starter), { pane: "block:launcher" })
  host.fx.setSessions([HOST, TARGET])
  host.endLauncher()
  await assertShell(starter, host.fx.env.HOME!)
  assert.deepEqual(ids(host), [HOST.session_id, TARGET.session_id])
})

test("closing the pane while the launcher is open leaves no process or socket behind", async (t) => {
  const host = startupFixture(t)
  const starter = host.start()
  const { socket } = await host.launcher(starter)
  assert.equal(await starter.kill("SIGHUP"), 129)
  await until(() => !fs.existsSync(path.dirname(socket!)), "the receipt socket's directory to go")
  const left = () => spawnSync("/bin/ps", ["-axo", "command="], { encoding: "utf8" }).stdout.split("\n").filter((line) => line.includes(host.fx.root))
  await until(() => left().length === 0, "the processes to end")
})

// A wrapper as in the README: exec keeps the terminal's process, and libexec/startup keeps
// the name */startup while the launcher is open (B43).
test("a wrapper can exec it, and still recognises it while the launcher is open", async (t) => {
  const host = startupFixture(t)
  const log = host.fx.path("watched")
  host.fx.writeTool("startup", `#!/bin/bash
(
  while command=$(/bin/ps -o command= -p "$$") && [[ $command == */startup ]]; do echo "$command" >>'${log}'; /bin/sleep .05; done
  echo "then $command" >>'${log}'
) </dev/null >/dev/null 2>&1 &
exec '${REPO}/libexec/startup'
`)
  const starter = host.start({ command: [host.fx.path("bin/startup")] })
  const launcher = await host.launcher(starter)
  const watched = () => fs.readFileSync(log, "utf8").trimEnd().split("\n")
  await until(() => watched().at(-1) === `bash ${REPO}/libexec/startup`, "the wrapper's job to see the Startup command")
  assert.deepEqual(watched().filter((line) => line.startsWith("then")), [])
  await switchAway(host, launcher)
  await until(() => watched().at(-1)!.startsWith("then "), "the wrapper's job to see the shell")
  await assertShell(starter, host.fx.env.HOME!)
  assert.deepEqual(ids(host), [TARGET.session_id])
})
