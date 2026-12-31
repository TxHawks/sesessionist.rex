// A scratch home terminal running the Startup command, and the launcher pane it
// opens. Fixture evidence: the stand-in rex answers, and the session it removes
// has no real terminal that would hang up.
//
//   const host = startupFixture(t)
//   const starter = host.start()                 // the pane's PTY
//   const { pane, socket } = await host.launcher(starter)
//   …the launcher (or the test, with sendReceipt) reports a switch…
//   host.endLauncher(0)                          // `rex wait` returns
//   await starter.waitFor(SHELL_PROMPT)
import fs from "node:fs"
import path from "node:path"
import type { TestContext } from "node:test"
import { fileURLToPath } from "node:url"
import { HOST_SESSION, createFixture, until } from "./fixture.ts"
import type { Fixture, FixtureSession } from "./fixture.ts"
import type { App, AppOptions } from "./terminal.ts"

export const REPO = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "")
export const STARTUP = path.join(REPO, "bin/sesessionist-startup")
const STARTER = "block:starter"
export const SHELL_PROMPT = "ordinary-shell> "
export const HOST: FixtureSession = { session_id: HOST_SESSION, label: "alpha" }
export const TARGET: FixtureSession = { session_id: "session:0000dddd", label: "beta" }

export interface Block {
  block_id: string
  window_id?: string
  placement: string
}

/** What the stand-in says about the starter's session; see startupModel in fixtures/bin/rex. */
export interface HostState {
  session: string
  starter: string
  windows: { window_id: string }[]
  blocks: Block[]
  records: unknown[]
  foreground?: number
  screen?: string
  capture?: { id?: number; content?: string }
  instance?: string
}

export const STARTER_BLOCK: Block = { block_id: STARTER, window_id: "window:one", placement: "placed" }
export const QUIET: HostState = {
  session: HOST_SESSION,
  starter: STARTER,
  windows: [{ window_id: "window:one" }],
  blocks: [STARTER_BLOCK],
  records: [],
}

export interface StartupFixture {
  fx: Fixture
  /** Replace what Rex says about the host: QUIET with these changes. */
  setHost(changes?: Partial<HostState>): void
  /** Run the Startup command in a new home terminal, 120x40. */
  start(options?: Partial<AppOptions>): App
  /** Whether a launcher has been opened. */
  offered(): boolean
  /** Wait until the launcher is open and the Startup command waits for it. */
  launcher(starter: App): Promise<{ pane: string; socket?: string }>
  /** End the launcher pane with this status. */
  endLauncher(code?: number): void
}

export function startupFixture(t: TestContext): StartupFixture {
  const fx = createFixture(t)
  const file = (name: string) => fx.path("rex", name)
  const offered = () => fs.existsSync(file("launcher.json"))
  const waiting = () => fs.existsSync(file("rex-held.jsonl")) && fs.readFileSync(file("rex-held.jsonl"), "utf8").includes('"wait"')

  // The account shell: a login /bin/sh with a prompt to recognise.
  fs.writeFileSync(path.join(fx.env.HOME!, ".profile"), `PS1='${SHELL_PROMPT}'\n`)
  fx.linkTool("bash", "/bin/bash")
  // See FIXTURE_IGNORES_INT in fixtures/bin/rex.
  fs.mkdirSync(fx.path("tools"))
  fs.writeFileSync(fx.path("tools/rex"), `#!/usr/bin/perl
$ENV{FIXTURE_IGNORES_INT} = 1 if ($SIG{INT} // "") eq "IGNORE";
exec "${REPO}/test/fixtures/bin/rex", @ARGV;
`, { mode: 0o755 })
  Object.assign(fx.env, {
    SHELL: "/bin/sh",
    REX_BLOCK: STARTER,
    SESESSIONIST_PATH: `${fx.path("tools")}:${fx.env.PATH}`, // no Homebrew: nothing real may be found
  })
  fx.setSessions([HOST])

  const setHost: StartupFixture["setHost"] = (changes) => fx.setFlag("startup.json", JSON.stringify({ ...QUIET, ...changes }))
  setHost()
  return {
    fx,
    setHost,
    start: (options) => fx.spawnApp({ command: [STARTUP], ...options }),
    offered,
    async launcher(starter) {
      await until(() => waiting() || /ordinary-shell>|Continue to your shell/.test(starter.screen().join("\n")), "the launcher or a shell")
      if (!waiting()) throw new Error(`no launcher was offered; screen:\n${starter.screen().join("\n").trimEnd()}`)
      return JSON.parse(fs.readFileSync(file("launcher.json"), "utf8")) as { pane: string; socket?: string }
    },
    endLauncher: (code = 0) => fx.setFlag("launcher-exit", String(code)),
  }
}
