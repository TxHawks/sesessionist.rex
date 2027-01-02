// An isolated scratch tree with the stand-in rex, for tests that run the
// launcher or its helpers as processes. Each fixture owns its tree, environment
// and stand-in state, so test files can run in parallel.
//
//   test("…", async (t) => {
//     const fx = createFixture(t)            // cleaned up after the test
//     const app = fx.spawnApp({ args })      // the picker in a PTY
//     await app.waitFor("refresh")
//     …
//     assert.deepEqual(fx.calls().map((call) => call.args), […])
//   })
//
// The tools on PATH are only the stand-in rex, node, and the two that
// bin/sesessionist needs. Add others with linkTool, writeTool or useGit.
// There is no real rex, git or zoxide unless a test adds it: SESESSIONIST_PATH
// keeps the launcher from adding Homebrew's directory, where there may be real ones.
import assert from "node:assert/strict"
import { execFile, execFileSync } from "node:child_process"
import fs from "node:fs"
import { constants } from "node:os"
import path from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { fileURLToPath } from "node:url"
import type { RunResult } from "../../src/types.ts"
import { writeProgram } from "./stand-in.ts"
import { HANG_TIMEOUT_MS, spawnApp } from "./terminal.ts"
import type { App, AppOptions } from "./terminal.ts"

const FIXTURE_BIN = fileURLToPath(new URL("../fixtures/bin", import.meta.url))

/** Whether the launcher runs the native build, by the rule of libexec/runtime.sh: it's there, and no older than the bundle. */
export function runsNative(): boolean {
  const [native, bundle] = ["sesessionist", "sesessionist.mjs"].map((name) =>
    fs.statSync(new URL(`../../dist/${name}`, import.meta.url), { throwIfNoEntry: false }))
  return native !== undefined && !(bundle && bundle.mtimeMs > native.mtimeMs)
}

export const CLIENT = "client:fixture"
/** The session the launcher pane belongs to, and the block that opened it. */
export const HOST_SESSION = "session:0000aaaa"
export const RETURN_BLOCK = "block:work"
/** Creates files named pwned* if anything evaluates it as shell, with no tool on PATH. */
export const HOSTILE_LABEL = "dup $(: >pwned) `: >pwned2` 'q' \"q\" {1} ; true"

export interface FixtureSession {
  session_id: string
  label: string
  /** Blocks `focus` accepts, besides those session.create made. */
  blocks?: string[]
}

/** The stand-in's record of a session, with what the calls did to it. */
export interface StandInSession extends FixtureSession {
  windows?: { window_id: string; block_ids: string[]; revision: number }[]
  /** The session.create request that made it. */
  request?: Record<string, unknown>
  /** The block last focused in it. */
  focus?: string
}

/** The sessions a fixture starts with. Two share a hostile label. */
export const SESSIONS: FixtureSession[] = [
  { session_id: HOST_SESSION, label: "alpha", blocks: [RETURN_BLOCK] },
  { session_id: "session:0000bbbb", label: HOSTILE_LABEL },
  { session_id: "session:0000cccc", label: HOSTILE_LABEL },
  { session_id: "session:0000dddd", label: "beta" },
]

export interface Call {
  argv: string[]
  /** argv without the shared connection flags. */
  args: string[]
  code: number
}

/** A fault's reply. Code 2 is reserved for calls that aren't allowed. */
export interface Fault {
  code?: number
  stdout?: string
  stderr?: string
}

export interface Hold {
  /** Wait until count calls have had their effect and wait to reply. */
  reached(count?: number): Promise<void>
  /** Let the replies go, and wait until those calls have ended. */
  release(): Promise<void>
}

export interface Fixture {
  readonly root: string
  readonly env: Record<string, string>
  /** A path in the scratch tree. */
  path(...parts: string[]): string
  /** Replace the running sessions. */
  setSessions(sessions: FixtureSession[]): void
  sessions(): StandInSession[]
  /** The session the app was last switched to. */
  selected(): string | undefined
  /** The calls the stand-in has answered, in order. */
  calls(): Call[]
  /** No call the stand-in refused as not allowed, and no label evaluated as shell. */
  assertNoUnsafeCalls(): void
  /** Set a fault flag (see test/fixtures/bin/rex). */
  setFlag(name: string, content?: string | Uint8Array | Fault): void
  clearFlag(name: string): void
  /** Hold the replies to op: "list", "create", "focus" or "switch". */
  hold(op: string): Hold
  /** Put a tool on PATH: a link to an existing one, or a script starting with "#!". For sh, writeProgram starts faster. */
  linkTool(name: string, target: string): void
  writeTool(name: string, script: string): void
  /** Put the real git on PATH, and return a function that runs it on scratch repositories, from the scratch root. */
  useGit(): (...args: string[]) => string
  /**
   * Record every publication of `file` by the commands started from now on: each time one of their node processes, a
   * detached job included, has put a complete new version in place with a rename or a link. Returns what the file held
   * after each one, oldest first. The file is recognised by its directory's identity, because the state is written
   * through a held directory (/.vol, /proc/self/fd), not by its path. A write in place isn't a publication, and wouldn't
   * be listed.
   *
   * The native build loads no recorder. With it, this only says what the file holds, if that's something else than now:
   * it doesn't tell one publication from more. That is what the same test with the bundle is for.
   */
  recordPublications(file: string): () => string[]
  /** Run the command in the fixture's environment, without a terminal. */
  run(argv: string[], opts?: { cwd?: string }): Promise<RunResult>
  /** spawnApp in the fixture's environment; killed after the test. */
  spawnApp(options?: Partial<AppOptions>): App
}

export interface FixtureOptions {
  /** Fail the test at its end unless assertNoUnsafeCalls() passes. Default true. */
  checkCalls?: boolean
}

export function createFixture(
  t: { after(cleanup: () => Promise<void>): void },
  { checkCalls = true }: FixtureOptions = {},
): Fixture {
  // Directly under /tmp: a Unix socket path in the tree must fit in 104 bytes on macOS.
  const root = fs.mkdtempSync(path.join(fs.realpathSync("/tmp"), "sst-"))
  const inRoot = (...parts: string[]) => path.join(root, ...parts)
  const dirs = { HOME: "home", TMPDIR: "tmp", XDG_CONFIG_HOME: "config", XDG_STATE_HOME: "state", XDG_DATA_HOME: "data", FIXTURE_DIR: "rex" }
  for (const name of [...Object.values(dirs), "bin"]) fs.mkdirSync(inRoot(name), { mode: 0o700 })

  const tools = `${FIXTURE_BIN}:${inRoot("bin")}`
  const env: Record<string, string> = {
    ...Object.fromEntries(Object.entries(dirs).map(([name, dir]) => [name, inRoot(dir)])),
    PATH: tools,
    SESESSIONIST_PATH: tools,
    TERM: "xterm-256color",
    COLORTERM: "truecolor", // terminal.ts finds a sheet by its exact colour
    LANG: "en_US.UTF-8",
    LC_ALL: "en_US.UTF-8",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    REX_SERVER: `unix://${inRoot("fixture.sock")}`,
    REX_BLOCK: "block:fixture-launcher",
  }

  const flag = (name: string) => inRoot("rex", name)
  const stateFile = flag("rex-sessions.json")
  const readState = () =>
    JSON.parse(fs.readFileSync(stateFile, "utf8")) as { sessions: StandInSession[]; selected?: string }
  const heldCalls = () => readLines<{ op: string; pid: number }>(flag("rex-held.jsonl"))
  const connection = ["--autostart=false", "--server", env.REX_SERVER!]
  const apps: App[] = []

  const fixture: Fixture = {
    root,
    env,
    path: inRoot,
    setSessions(sessions) {
      const state = fs.existsSync(stateFile) ? readState() : {}
      fs.writeFileSync(`${stateFile}.test`, JSON.stringify({ ...state, sessions }))
      fs.renameSync(`${stateFile}.test`, stateFile)
    },
    sessions: () => readState().sessions,
    selected: () => readState().selected,
    calls: () =>
      readLines<{ argv: string[]; code: number }>(flag("rex-calls.jsonl")).map(({ argv, code }) => {
        const shared = connection.every((word, at) => argv[at] === word) ? (argv[3] === "-C" ? 5 : 3) : 0
        return { argv, args: argv.slice(shared), code }
      }),
    assertNoUnsafeCalls() {
      const refused = fixture.calls().filter((call) => call.code === 2)
      assert.deepEqual(refused.map((call) => call.argv), [], "made calls the stand-in rex does not allow")
      const evaluated = listTree(root)
        .filter((name) => path.basename(name).startsWith("pwned"))
      assert.deepEqual(evaluated, [], "evaluated a session label as shell")
    },
    setFlag(name, content = "") {
      const fault = typeof content === "string" || content instanceof Uint8Array ? undefined : content
      assert.notEqual(fault?.code, 2, "exit 2 is reserved for calls that aren't allowed")
      fs.writeFileSync(flag(name), fault ? JSON.stringify(fault) : (content as string | Uint8Array))
    },
    clearFlag: (name) => fs.rmSync(flag(name), { force: true }),
    hold(op) {
      const earlier = heldCalls().length
      const held = () => heldCalls().slice(earlier).filter((call) => call.op === op)
      fixture.setFlag(`hold-${op}`)
      return {
        async reached(count = 1) {
          await until(() => held().length >= count, `${count} held ${op} call(s)`)
        },
        async release() {
          fixture.clearFlag(`hold-${op}`)
          await until(() => !held().some((call) => running(call.pid)), `the held ${op} calls to end`)
        },
      }
    },
    linkTool(name, target) {
      // Git looks for its helpers, such as git-upload-pack, near the path it was started with, so a link won't do.
      if (name === "git") writeProgram(inRoot("bin", name), `exec '${target}' "$@"\n`)
      else fs.symlinkSync(target, inRoot("bin", name))
    },
    writeTool(name, script) {
      assert.match(script, /^#!/)
      fs.writeFileSync(inRoot("bin", name), script, { mode: 0o755 })
    },
    useGit() {
      // On macOS, /usr/bin/git is a stub that needs developer tools on PATH; use what it would run.
      const git = (...args: string[]) => execFileSync("/usr/bin/git", args, { cwd: root, env, encoding: "utf8" }).trim()
      fixture.linkTool("git", path.join(git("--exec-path"), "git"))
      return git
    },
    recordPublications(target) {
      if (runsNative()) {
        const held = () => fs.statSync(target, { throwIfNoEntry: false })?.isFile() ? fs.readFileSync(target, "utf8") : undefined
        const before = held()
        return () => {
          const now = held()
          return now === undefined || now === before ? [] : [now]
        }
      }
      const [recorder, log] = [inRoot("publications.mjs"), inRoot("publications.jsonl")]
      fs.writeFileSync(recorder, `import fs from "node:fs"
import path from "node:path"
import { syncBuiltinESMExports } from "node:module"
const target = ${JSON.stringify(target)}
const directory = (file) => {
  const found = fs.statSync(path.dirname(file), { bigint: true, throwIfNoEntry: false })
  return found && found.dev + ":" + found.ino
}
for (const name of ["renameSync", "linkSync"]) {
  const publish = fs[name]
  fs[name] = (from, to) => {
    publish(from, to)
    if (path.basename(String(to)) !== path.basename(target) || directory(String(to)) !== directory(target)) return
    fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify(fs.readFileSync(to, "utf8")) + "\\n")
  }
}
syncBuiltinESMExports() // for "import { renameSync }" too
`)
      env.NODE_OPTIONS = `--import=${recorder}`
      return () => readLines<string>(log)
    },
    run: ([command, ...args], opts) =>
      new Promise((resolve, reject) => {
        const child = execFile(command!, args, { env, cwd: opts?.cwd ?? env.HOME, timeout: HANG_TIMEOUT_MS }, (error, stdout, stderr) => {
          if (typeof error?.code === "string") reject(error) // it never ran
          else if (error?.killed) reject(new Error(`hung: ${command} ${args.join(" ")}\n${stderr}`))
          else resolve({ code: error?.signal ? 128 + constants.signals[error.signal] : Number(error?.code ?? 0), stdout, stderr })
        })
        child.stdin?.end()
      }),
    spawnApp(options) {
      const given = options?.env ?? env
      // A test that changes only PATH means the launcher's too.
      const same = given.SESESSIONIST_PATH === tools && given.PATH
      const app = spawnApp({ ...options, env: { ...given, ...(same && { SESESSIONIST_PATH: same }) } })
      apps.push(app)
      return app
    },
  }

  t.after(async () => {
    try {
      await Promise.allSettled(apps.map((app) => app.kill()))
      // A detached job outlives its app; let its held request finish before its tree goes.
      for (const name of fs.readdirSync(inRoot("rex"))) if (name.startsWith("hold-")) fixture.clearFlag(name)
      await until(() => !heldCalls().some((call) => running(call.pid)), "held calls to end")
      if (checkCalls) fixture.assertNoUnsafeCalls()
    } finally {
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 })
    }
  })

  fixture.linkTool("node", process.execPath)
  for (const tool of ["dirname", "readlink"]) fixture.linkTool(tool, `/usr/bin/${tool}`)
  fixture.setSessions(SESSIONS)
  return fixture
}

/** Every path below root. A detached job may remove its directory while it's listed; then the list is made again. */
function listTree(root: string): string[] {
  const deadline = Date.now() + HANG_TIMEOUT_MS
  for (;;) {
    try {
      return fs.readdirSync(root, { recursive: true, encoding: "utf8" })
    } catch (error) {
      const { code, path: gone } = error as NodeJS.ErrnoException
      if (code !== "ENOENT" || gone === undefined || gone === root || fs.existsSync(gone) || Date.now() > deadline) throw error
    }
  }
}

/** Poll until check returns a true value, and return it. Only for what shows on no screen: files and processes. */
export async function until<T>(check: () => T, what: string): Promise<T> {
  const deadline = Date.now() + HANG_TIMEOUT_MS
  for (;;) {
    const value = check()
    if (value) return value
    if (Date.now() > deadline) throw new Error(`${HANG_TIMEOUT_MS} ms passed waiting for ${what}`)
    await sleep(10)
  }
}

function running(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function readLines<T>(file: string): T[] {
  if (!fs.existsSync(file)) return []
  return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as T)
}
