// Covers B43-B51: bin/sesessionist-startup as Rex's Startup command, in a real pseudo-terminal with
// the stand-in rex. The test plays the launcher pane: it sends the receipt and ends the pane. The
// session checks in detail: test/unit/startup-session.test.ts. Fixture evidence, not native Rex.
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { sendReceipt } from "../../src/startup/receipt.ts"
import { HOST_KEPT } from "../../src/startup/session.ts"
import { until } from "../support/fixture.ts"
import { HOST, REPO, SHELL_PROMPT, STARTER_BLOCK, STARTUP, TARGET, startupFixture } from "../support/startup.ts"
import type { StartupFixture } from "../support/startup.ts"
import type { App } from "../support/terminal.ts"

const CONTINUE = "SE/SESSION/IST: Startup could not finish. Continue to your shell [enter]"
const ids = (host: StartupFixture) => host.fx.sessions().map((session) => session.session_id)

/** The user's login shell, in `cwd`, with nothing said before it. */
async function assertShell(starter: App, cwd: string, { silent = true } = {}) {
  const lines = await starter.waitFor(SHELL_PROMPT)
  if (silent) assert.equal(lines[0], SHELL_PROMPT, "nothing is printed before the shell")
  starter.write('echo "[$0] [$(pwd -P)]"\r')
  await starter.waitFor(`[-/bin/sh] [${cwd}]`)
  starter.write("exit 5\r")
  assert.equal(await starter.waitExit(), 5)
}

/** Report a switch to TARGET, as the launcher does, and end its pane. */
async function switchAway(host: StartupFixture, { pane, socket }: { pane: string; socket?: string }) {
  host.fx.setSessions([HOST, TARGET])
  assert.ok(socket, "the launcher was told where to send its receipt")
  assert.equal(await sendReceipt(socket, { source: HOST.session_id, sender: pane, target: TARGET.session_id }), true)
  host.endLauncher()
}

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

test("a command typed during the first checks goes to the shell, without a launcher", async (t) => {
  const host = startupFixture(t)
  const list = host.fx.hold("list")
  const starter = host.start()
  await list.reached()
  starter.write("echo ty")
  await starter.waitFor("echo ty")
  await list.release()
  await starter.waitFor(`${SHELL_PROMPT}echo ty`)
  starter.write("ped\r")
  await starter.waitFor(/^typed$/m)
  assert.equal(host.offered(), false)
})

test("scrollback above the screen: the launcher opens without a receipt socket", async (t) => {
  const host = startupFixture(t)
  host.setHost({ capture: { content: "\r\n".repeat(40) } })
  const starter = host.start()
  assert.deepEqual(await host.launcher(starter), { pane: "block:launcher" })
  host.setHost()
  host.fx.setSessions([HOST, TARGET])
  host.endLauncher()
  await assertShell(starter, host.fx.env.HOME!)
  assert.deepEqual(ids(host), [HOST.session_id, TARGET.session_id])
})

test("a change of width alone while Rex captures the screen: the launcher opens without a receipt socket", async (t) => {
  const host = startupFixture(t)
  const rex = host.fx.path("tools/rex")
  const capturing = host.fx.path("capturing")
  fs.renameSync(rex, host.fx.path("tools/model"))
  fs.writeFileSync(rex, `#!/bin/sh
case " $* " in *" format "*)
  : >'${capturing}'
  while [ "$(/bin/stty size </dev/tty)" = "40 120" ]; do /bin/sleep .01; done
esac
exec '${host.fx.path("tools/model")}' "$@"
`, { mode: 0o755 })
  const starter = host.start()
  await until(() => fs.existsSync(capturing), "the capture")
  starter.resize(119, 40)
  assert.deepEqual(await host.launcher(starter), { pane: "block:launcher" })
  host.fx.setSessions([HOST, TARGET])
  host.endLauncher()
  await assertShell(starter, host.fx.env.HOME!)
  assert.deepEqual(ids(host), [HOST.session_id, TARGET.session_id])
})

test("Ctrl-C in the starter abandons neither the checks nor the open launcher", async (t) => {
  const host = startupFixture(t)
  const list = host.fx.hold("list")
  const starter = host.start()
  const interrupt = async (times: number) => {
    starter.press("ctrl+c")
    await starter.waitFor("^C".repeat(times))
  }
  await list.reached()
  await interrupt(1)
  await list.release()
  const launcher = await host.launcher(starter)
  await interrupt(2)
  await switchAway(host, launcher)
  await assertShell(starter, host.fx.env.HOME!, { silent: false })
  assert.deepEqual(ids(host), [TARGET.session_id])
})

test("Ctrl-C before Node runs our code starts it again, but not forever", async (t) => {
  const interrupted = (host: StartupFixture, times: number) => {
    host.fx.writeTool("interrupted", `#!/bin/sh
if [ "$1" != -e ]; then
  echo x >>'${host.fx.path("starts")}'
  [ "$(/usr/bin/wc -l <'${host.fx.path("starts")}')" -gt ${times} ] || exec /usr/bin/perl -e '$SIG{INT} = "DEFAULT"; kill INT => 0; sleep 9'
fi
exec node "$@"
`)
    return { ...host.fx.env, SESESSIONIST_RUNTIME: host.fx.path("bin/interrupted") }
  }
  const once = startupFixture(t)
  const starter = once.start({ env: interrupted(once, 1) })
  await once.launcher(starter)
  once.endLauncher()
  await assertShell(starter, once.fx.env.HOME!)

  const always = startupFixture(t)
  const stuck = always.start({ env: interrupted(always, 99) })
  await stuck.waitFor(CONTINUE)
  stuck.press("ctrl+c") // nor does it end the terminal here
  stuck.press("enter")
  await assertShell(stuck, always.fx.env.HOME!, { silent: false })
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

test("a starter block Rex doesn't know is reported, and never adopts the only session", async (t) => {
  const host = startupFixture(t)
  const starter = host.start({ env: { ...host.fx.env, REX_BLOCK: "block:gone", REX_SESSION: HOST.session_id } })
  const lines = await starter.waitFor(CONTINUE)
  assert.deepEqual(lines.slice(0, 2), [
    "Error: no session contains that block (status=404 code=not_found)",
    "SE/SESSION/IST: Rex request failed (exit 1).",
  ])
  assert.deepEqual(host.fx.calls().map((call) => call.args), [["session", "inspect", "block:gone", "--json"]])
  starter.press("enter")
  await assertShell(starter, host.fx.env.HOME!, { silent: false })
})

test("an action that can't open the launcher is reported before the shell", async (t) => {
  const host = startupFixture(t)
  host.fx.setFlag("action-error", "Error: Couldn't read the launcher script: gone\n")
  const starter = host.start()
  await starter.waitFor(CONTINUE)
  assert.match(starter.screen().join("\n"), /^Error: Couldn't read the launcher script: gone\nSE\/SESSION\/IST: Rex request failed \(exit 1\)\.\n/)
  starter.press("enter")
  await assertShell(starter, host.fx.env.HOME!, { silent: false })
})

test("without a usable runtime the reason is shown once, before the shell", async (t) => {
  const host = startupFixture(t)
  const starter = host.start({ env: { ...host.fx.env, SESESSIONIST_RUNTIME: "/nonexistent/node" } })
  const lines = await starter.waitFor(CONTINUE)
  assert.match(lines.join(""), /SESESSIONIST_RUNTIME=\/nonexistent\/node is not an executable file/)
  assert.doesNotMatch(lines.join("\n"), /Press Enter to close/)
  starter.press("enter")
  await assertShell(starter, host.fx.env.HOME!, { silent: false })
})

test("other terminals become the shell at once, in their directory and environment", async (t) => {
  const host = startupFixture(t)
  const elsewhere = host.fx.path("tmp")
  const { env } = host.fx
  await assertShell(host.start({ cwd: elsewhere }), elsewhere)
  await assertShell(host.start({ env: { ...env, REX_SERVER: "tcp://remote:1" } }), env.HOME!)
  await assertShell(host.start({ env: { ...env, REX_BLOCK: "" } }), env.HOME!)
  assert.deepEqual(host.fx.calls(), [])
})

test("the shell gets the terminal's own environment, not the launcher's tool path", async (t) => {
  const host = startupFixture(t)
  host.fx.writeTool("shell", '#!/bin/sh\nexport -p >"$FIXTURE_DIR/shell-env"\n')
  const env: Record<string, string> = { ...host.fx.env, SHELL: host.fx.path("bin/shell"), REX_CLIENT: "client:inherited", CDPATH: "/", sst_root: "mine" }
  const starter = host.start({ env })
  await host.launcher(starter)
  host.endLauncher()
  assert.equal(await starter.waitExit(), 0)
  const got = fs.readFileSync(host.fx.path("rex/shell-env"), "utf8")
  for (const name of ["PATH", "REX_CLIENT", "CDPATH", "sst_root", "REX_BLOCK"]) {
    assert.ok(got.includes(`export ${name}="${env[name]}"\n`), `${name} in:\n${got}`)
  }
})

/** Run it without a terminal and ask the shell that follows for its name; $SHELL is `shell`. */
function shellAfter(host: StartupFixture, shell?: string) {
  const { SHELL: _, ...env } = host.fx.env
  if (shell !== undefined) env.SHELL = shell
  return spawnSync(STARTUP, { env, cwd: host.fx.root, input: 'echo "[$0]"\n', encoding: "utf8" })
}

test("an unset or unusable $SHELL gives way to the account's shell", (t) => {
  const host = startupFixture(t)
  const account = spawnSync("/usr/bin/id", ["-P"], { encoding: "utf8" }).stdout.trim().split(":").at(-1) || "/bin/zsh"
  if (!/\/(zsh|bash|sh|dash|ksh)$/.test(account)) return t.skip(`can't ask ${account} for its name this way`)
  host.fx.writeTool("wrong", '#!/bin/sh\necho "wrong"\n')
  fs.writeFileSync(host.fx.path("not-executable"), "#!/bin/sh\necho wrong\n", { mode: 0o644 })
  const cases: Record<string, string | undefined> = {
    unset: undefined,
    empty: "",
    uninstalled: "/nonexistent/fish",
    "a bare name": "wrong",
    "a relative path": "bin/wrong",
    "a directory": host.fx.root,
    "not executable": host.fx.path("not-executable"),
  }
  for (const [name, shell] of Object.entries(cases)) {
    const { status, stdout, stderr } = shellAfter(host, shell)
    assert.deepEqual([status, stdout, stderr], [0, `[-${account}]\n`, ""], name)
  }
  // Looks usable until the kernel refuses it; bash says why.
  host.fx.writeTool("stale", "#!/nonexistent/interpreter\n")
  const { status, stdout, stderr } = shellAfter(host, host.fx.path("bin/stale"))
  assert.deepEqual([status, stdout], [0, `[-${account}]\n`])
  assert.match(stderr, /\/nonexistent\/interpreter: bad interpreter/)
})

test("a usable $SHELL comes before the account's, and its own status is the terminal's", (t) => {
  const host = startupFixture(t)
  host.fx.writeTool("mine", '#!/bin/sh\necho "mine"\nexit 126\n') // the status of a command that can't be run
  const { status, stdout, stderr } = shellAfter(host, host.fx.path("bin/mine"))
  assert.deepEqual([status, stdout, stderr], [126, "mine\n", ""])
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

test("the link for wrappers is the Startup command itself", () => {
  assert.equal(fs.realpathSync(path.join(REPO, "libexec/startup")), STARTUP)
})
