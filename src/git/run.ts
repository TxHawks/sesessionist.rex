// Safe Git runner.
//
//   git(args, opts)          run Git; resolves with a GitResult whatever Git did, never rejects for a failure
//   gitChecked(args, opts)   the same, but throws a Refusal with Git's explanation unless Git exited 0
//   gitDialog(args)          a Git that reads commands and answers them, such as `update-ref --stdin`
//   gitEnvironment(env)      the environment for a Git process that a caller has to spawn itself
//   Refusal                  an Error whose message is written for the user
//
// Git runs with an argv array (never a shell), from "/" unless `cwd` is given, without a
// controlling terminal, with stdin closed, and without the inherited variables that would point
// it at another repository. Transports are denied unless `allowTransport` is set; reading a local
// ref can otherwise start a fetch in a partial clone. The user's Git configuration, credential
// helpers and ssh command are kept, but nothing may prompt.
//
// Git leads its own process group. A timeout, an abort or the end of this process ends the group,
// so ssh and credential helpers don't outlive it. A timeout or an abort is a SIGTERM first: on
// that, Git removes its lock files, which would otherwise block every later change of the same
// ref, index or configuration. SIGKILL follows if it isn't enough.
import { spawn } from "node:child_process"
import type { ChildProcess } from "node:child_process"
import { constants } from "node:os"

export interface GitResult {
  code: number            // exit status; 128 + signal number if killed; -1 if Git never started
  stdout: string          // UTF-8, invalid bytes replaced by U+FFFD
  stderr: string
  stdoutBytes: Buffer     // exact output
  timedOut?: boolean      // ended after timeoutMs, or its output was cut off then
  aborted?: boolean       // the same because of the signal, or never started
  spawnError?: string     // why Git couldn't be started, for the user
}

export interface GitOptions {
  cwd?: string                 // default "/"
  cwdIdentity?: string         // "DEV:INO" of cwd; if cwd is another directory by then, Git isn't started
  timeoutMs?: number           // default: none
  allowTransport?: boolean     // default false: no remote, not even a local path
  env?: NodeJS.ProcessEnv      // the environment to derive Git's from; default process.env
  signal?: AbortSignal
}

export class Refusal extends Error {
  override name = "Refusal"
}

// Repository-selection variables (`git rev-parse --local-env-vars`, minus the config overrides
// GIT_CONFIG_PARAMETERS and GIT_CONFIG_COUNT) plus discovery controls. GIT_CONFIG redirects
// `git config` itself, including writes.
const REDIRECTS = [
  "GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY",
  "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_IMPLICIT_WORK_TREE", "GIT_GRAFT_FILE", "GIT_NO_REPLACE_OBJECTS",
  "GIT_REPLACE_REF_BASE", "GIT_PREFIX", "GIT_SHALLOW_FILE", "GIT_NAMESPACE", "GIT_CEILING_DIRECTORIES",
  "GIT_DISCOVERY_ACROSS_FILESYSTEM", "GIT_CONFIG",
]

// `git --config-env=KEY=NAME` (unlike -c) can override a filter or hook whose name contains "=".
// gitEnvironment sets these NAMEs to "", "true" and "false".
export const CONFIG_ENV = {
  empty: "SESESSIONIST_GIT_EMPTY",
  true: "SESESSIONIST_GIT_TRUE",
  false: "SESESSIONIST_GIT_FALSE",
} as const

export function gitEnvironment(base: NodeJS.ProcessEnv, opts: { allowTransport?: boolean } = {}): NodeJS.ProcessEnv {
  const env = { ...base }
  for (const name of REDIRECTS) delete env[name]
  Object.assign(env, {
    GIT_OPTIONAL_LOCKS: "0",
    // No askpass fallback: ssh and Git can't ask for a passphrase, a password or an unknown host.
    GIT_TERMINAL_PROMPT: "0",
    GIT_ASKPASS: "/usr/bin/false",
    SSH_ASKPASS: "/usr/bin/false",
    SSH_ASKPASS_REQUIRE: "never",
    GCM_INTERACTIVE: "never",
    [CONFIG_ENV.empty]: "",
    [CONFIG_ENV.true]: "true",
    [CONFIG_ENV.false]: "false",
  })
  if (!opts.allowTransport) {
    Object.assign(env, {
      // A promised object can trigger a fetch even while reading a local ref. Deny the
      // transports too, for Git versions without GIT_NO_LAZY_FETCH.
      GIT_NO_LAZY_FETCH: "1",
      GIT_ALLOW_PROTOCOL: "",
    })
  }
  return env
}

const MISSING_GIT = "Git wasn't found on PATH; it's needed to check Git repositories."

// After Git exits, a process it left behind (ssh ControlPersist, a daemon) can hold the pipes
// open. Stop reading once nothing has arrived for DRAIN_MS, and after DRAIN_LIMIT_MS even if that
// process keeps writing: what Git itself wrote came first and has been read by then.
const DRAIN_MS = 1000
const DRAIN_LIMIT_MS = 3000

/** After an abort or a timeout: from SIGTERM to SIGKILL, and from killing leftovers to closed pipes. */
const TERM_MS = 1000
const CLOSE_MS = 250

/** Each running child, and the signal that ends it if this process exits. */
const live = new Map<ChildProcess, NodeJS.Signals>()

function signalGroup(child: ChildProcess, signal: NodeJS.Signals): void {
  if (child.pid === undefined) return
  try {
    process.kill(-child.pid, signal)
  } catch {
    // Already gone.
  }
}

/**
 * Call done once nothing is left of the group of a Git that has ended after a SIGTERM; the rest gets TERM_MS too, and
 * then a SIGKILL. If `git` is a wrapper that dies first, the real Git may still be removing its lock files.
 */
function afterGroup(child: ChildProcess, done: () => void): void {
  const deadline = performance.now() + TERM_MS
  const check = () => {
    try {
      process.kill(-child.pid!, 0)
    } catch {
      return done()
    }
    if (performance.now() < deadline) return void setTimeout(check, 10)
    signalGroup(child, "SIGKILL")
    done()
  }
  check()
}

function track(child: ChildProcess, atExit: NodeJS.Signals): void {
  if (live.size === 0) process.on("exit", endLive)
  live.set(child, atExit)
}

function untrack(child: ChildProcess): void {
  live.delete(child)
  if (live.size === 0) process.off("exit", endLive)
}

function endLive(): void {
  for (const [child, signal] of live) signalGroup(child, signal)
}

// Run Git only if the working directory is the expected one. A process keeps its working directory, whatever
// takes the directory's name later, so nothing can come between this check and Git.
const CHECK_CWD = `[ "$(/usr/bin/stat ${process.platform === "darwin" ? "-f %d:%i" : "-c %d:%i"} .)" = "$1" ] ||
  { echo 'The working directory was replaced.' >&2; exit 1; }
shift
exec git "$@"`

function notStarted(extra: Partial<GitResult>): GitResult {
  return { code: -1, stdout: "", stderr: "", stdoutBytes: Buffer.alloc(0), ...extra }
}

function spawnError(error: NodeJS.ErrnoException, cwd: string): string {
  // ENOENT also means that cwd doesn't exist; only the default is certain to.
  if (error.code === "ENOENT" && cwd === "/") return MISSING_GIT
  return `Couldn't run Git: ${error.message}`
}

export function git(args: string[], opts: GitOptions = {}): Promise<GitResult> {
  const { cwd = "/", cwdIdentity, timeoutMs, allowTransport = false, env = process.env, signal } = opts
  if (signal?.aborted) return Promise.resolve(notStarted({ aborted: true }))
  const gitArgs = allowTransport ? ["-c", "credential.interactive=false", ...args] : args
  const [command, argv] = cwdIdentity === undefined ? ["git", gitArgs]
    : ["/bin/sh", ["-c", CHECK_CWD, "sh", cwdIdentity, ...gitArgs]]

  return new Promise((resolve) => {
    const start = () => spawn(command, argv, {
      cwd,
      env: gitEnvironment(env, { allowTransport }),
      detached: true,   // a new session: no controlling terminal, and a group to kill
      stdio: ["ignore", "pipe", "pipe"],
    })
    let child: ReturnType<typeof start>
    try {
      child = start()
    } catch (error) {
      resolve(notStarted({ spawnError: spawnError(error as NodeJS.ErrnoException, cwd) }))
      return
    }

    const out: Buffer[] = []
    const err: Buffer[] = []
    let stopped: "timedOut" | "aborted" | undefined
    let exit: { code: number; signal: NodeJS.Signals | null } | undefined
    let drain: NodeJS.Timeout | undefined
    let last: NodeJS.Timeout | undefined   // the next step if Git, or its output, hasn't ended by then
    let settled = false

    const settle = (result: GitResult) => {
      if (settled) return
      settled = true
      for (const pending of [timer, drain, last]) clearTimeout(pending)
      signal?.removeEventListener("abort", onAbort)
      untrack(child)
      child.stdout.destroy()
      child.stderr.destroy()
      resolve(result)
    }
    const finish = ({ cutOff = false } = {}) => {
      if (!exit) return
      const stdoutBytes = Buffer.concat(out)
      settle({
        code: exit.code,
        stdout: stdoutBytes.toString("utf8"),
        stderr: Buffer.concat(err).toString("utf8"),
        stdoutBytes,
        // Git may have finished by itself just before it was stopped.
        ...(stopped && (exit.code !== 0 || cutOff) ? { [stopped]: true } : {}),
      })
    }
    // setImmediate runs after pending reads, so a busy event loop doesn't lose output.
    const awaitDrain = () => {
      clearTimeout(drain)
      drain = setTimeout(() => { drain = undefined; setImmediate(() => { if (!drain) finish() }) }, DRAIN_MS)
    }
    const stop = (why: "timedOut" | "aborted") => {
      if (stopped) return
      stopped = why
      clearTimeout(last)
      if (!exit) {
        signalGroup(child, "SIGTERM")
        last = setTimeout(() => signalGroup(child, "SIGKILL"), TERM_MS)
        return
      }
      endLeftovers()
    }
    // Git has finished by itself. Once the pipes close, its output is known to be complete.
    const endLeftovers = () => {
      signalGroup(child, "SIGKILL")
      last = setTimeout(() => finish({ cutOff: true }), CLOSE_MS)
    }
    const onAbort = () => stop("aborted")
    const collect = (chunks: Buffer[]) => (chunk: Buffer) => {
      chunks.push(chunk)
      if (exit) awaitDrain()
    }

    const timer = timeoutMs === undefined ? undefined : setTimeout(() => stop("timedOut"), timeoutMs)
    signal?.addEventListener("abort", onAbort)
    track(child, "SIGKILL")
    child.stdout.on("data", collect(out))
    child.stderr.on("data", collect(err))
    child.on("error", (error) => {
      if (child.pid === undefined) settle(notStarted({ spawnError: spawnError(error, cwd) }))
    })
    child.on("exit", (code, sig) => {
      exit = { code: code ?? 128 + (sig ? constants.signals[sig] : 0), signal: sig }
      clearTimeout(last)
      if (stopped) {
        if (exit.code === 0) endLeftovers()
        else afterGroup(child, finish)
        return
      }
      awaitDrain()
      last = setTimeout(() => setImmediate(finish), DRAIN_LIMIT_MS)
    })
    child.on("close", () => finish())
  })
}

/** A running Git that answers what it's sent. */
export interface GitDialog {
  send(text: string): void
  /** Whether exactly `reply` comes next, within timeoutMs. False too if Git ends or the signal aborts first. */
  answers(reply: string, timeoutMs: number, signal?: AbortSignal): Promise<boolean>
  /**
   * End its input, on which Git ends, or if `now` Git too. Force follows if that isn't enough. Resolves when Git is
   * gone. Only the first call counts.
   */
  end(now?: boolean): Promise<void>
}

/** Start a Git that reads commands from its input. It makes no remote contact. Always end it. */
export function gitDialog(args: string[]): GitDialog {
  const child = spawn("git", args, {
    cwd: "/", env: gitEnvironment(process.env), detached: true, stdio: ["pipe", "pipe", "ignore"],
  })
  let output = ""
  let closed = false
  let wake = () => {}
  // If this process exits, SIGTERM and the end of its input still let Git remove its lock files.
  track(child, "SIGTERM")
  const gone = new Promise<void>((resolve) => {
    child.on("exit", () => resolve())
    child.on("error", () => { if (child.pid === undefined) resolve() })
  })
  const close = () => { closed = true; wake() }
  child.on("error", close)
  child.on("close", close)
  child.stdin.on("error", () => {})   // Git ended early; its missing answer says so
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => { output += chunk; wake() })

  let ended: Promise<void> | undefined
  const end = async (now: boolean) => {
    child.stdin.end()
    let force: NodeJS.Timeout
    let forced = false
    const terminate = () => {
      forced = true
      signalGroup(child, "SIGTERM")
      force = setTimeout(() => signalGroup(child, "SIGKILL"), TERM_MS)
    }
    if (now) terminate()
    else force = setTimeout(terminate, TERM_MS)
    await gone
    clearTimeout(force!)
    if (forced && child.pid !== undefined) await new Promise<void>((resolve) => afterGroup(child, resolve))
    untrack(child)
    child.stdout.destroy()
  }
  return {
    send: (text) => void child.stdin.write(text),
    async answers(reply, timeoutMs, signal) {
      let given = false
      const giveUp = () => { given = true; wake() }
      const timer = setTimeout(giveUp, timeoutMs)
      signal?.addEventListener("abort", giveUp)
      try {
        while (output.length < reply.length && !closed && !given && !signal?.aborted) {
          await new Promise<void>((resolve) => { wake = resolve })
        }
      } finally {
        clearTimeout(timer)
        signal?.removeEventListener("abort", giveUp)
      }
      if (!output.startsWith(reply)) return false
      output = output.slice(reply.length)
      return true
    },
    end: (now = false) => ended ??= end(now),
  }
}

/** Text as one screen line shows it: each control (C0, DEL, C1) a space, a lone surrogate U+FFFD. */
export function display(text: string): string {
  return text.replace(/[\x00-\x1f\x7f-\x9f]/g, " ").toWellFormed()
}

/** Git's own explanation of a failure: the nonblank ends trimmed, controls removed, lines kept. */
export function gitDetail(stderr: string): string {
  return stderr.trim().split(/\r\n|\n|\r/).map(display).join("\n")
}

/** Run Git and require success. Throws a Refusal, or the signal's reason when aborted. */
export async function gitChecked(args: string[], opts: GitOptions = {}): Promise<GitResult> {
  const result = await git(args, opts)
  if (result.aborted) throw opts.signal?.reason
  if (result.spawnError !== undefined) throw new Refusal(result.spawnError)
  const detail = gitDetail(result.stderr)
  if (result.timedOut) {
    throw new Refusal(`Git timed out after ${(opts.timeoutMs ?? 0) / 1000} seconds.` + (detail ? "\n" + detail : ""))
  }
  if (result.code !== 0) throw new Refusal(detail || `Git exited with status ${result.code}.`)
  return result
}
