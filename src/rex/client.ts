// The rex CLI: argv, running it, and reading its session list (A29, A33, A34).
//
// Every request is an argv array handed to the kernel, never a shell line, so
// labels, paths and IDs can't be evaluated.
import { spawn } from "node:child_process"
import { constants } from "node:os"
import { getSystemErrorMap } from "node:util"
import type { RunningSession, RunResult } from "../types.ts"

export interface RexEnv {
  /** REX_SERVER, already accepted by checkServer. */
  server: string
  /** The client that opened the launcher (rex -C). */
  client: string
  /** Path of the rex executable, or its name to look up on PATH. */
  bin: string
}

/**
 * What happened to one command.
 *
 * `code` is the exit status, or minus the signal number if a signal ended it
 * (never a positive status that could pass for Rex's answer).
 */
export interface RexResult extends RunResult {
  /** The command never ran, for this reason, so nothing was requested. `code` is 127. */
  spawnError?: string
  /** `timeoutMs` passed and the command was killed. The request may still take effect. */
  timedOut?: boolean
  /** stdout or stderr wasn't valid UTF-8 (shown with U+FFFD). */
  undecodable?: boolean
}

export const UNEXPECTED_LIST = "Rex returned an unexpected session list."

export function checkServer(server: string | undefined): { ok: true; server: string } | { ok: false; message: string } {
  if (server?.startsWith("unix:")) return { ok: true, server }
  return { ok: false, message: `REX_SERVER must name the local unix server (got: '${server ?? ""}').` }
}

/** The full command, `rex` included, for a request made as the client that opened the launcher. */
export function rexArgv(env: RexEnv, args: string[]): string[] {
  // An empty -C would let rex pick a client itself.
  if (!env.client) throw new Error("No Rex client ID.")
  return [env.bin, "--autostart=false", "--server", env.server, "-C", env.client, ...args]
}

/** The same without a client, for the Startup command, which runs before any launcher is opened. */
export function rexServerArgv(env: Pick<RexEnv, "server" | "bin">, args: string[]): string[] {
  return [env.bin, "--autostart=false", "--server", env.server, ...args]
}

export function runRex(env: RexEnv, args: string[], opts: { timeoutMs?: number } = {}): Promise<RexResult> {
  return runArgv(rexArgv(env, args), opts)
}

/** Run a command with no stdin and collect its output. Never rejects. */
export function runArgv(argv: string[], opts: { timeoutMs?: number } = {}): Promise<RexResult> {
  const [file = "", ...args] = argv
  return new Promise((resolve) => {
    const stdout: Buffer[] = []
    const stderr: Buffer[] = []
    let timedOut = false
    let timer: NodeJS.Timeout | undefined

    const notRun = (error: unknown) => {
      clearTimeout(timer)
      const spawnError = systemReason(error)
      resolve({ code: 127, stdout: "", stderr: `Couldn't run ${file}: ${spawnError}`, spawnError })
    }

    let child
    try {
      child = spawn(file, args, { stdio: ["ignore", "pipe", "pipe"], shell: false })
    } catch (error) {
      notRun(error)
      return
    }
    child.once("error", (error) => {
      if (child.pid === undefined) notRun(error)
    })
    child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk))
    child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk))
    child.once("close", (code, signal) => {
      clearTimeout(timer)
      if (child.pid === undefined) return
      const out = decode(stdout)
      const err = decode(stderr)
      const result: RexResult = {
        code: code ?? -(signal ? constants.signals[signal] : 1),
        stdout: out.text,
        stderr: err.text,
      }
      if (timedOut) result.timedOut = true
      if (!out.valid || !err.valid) result.undecodable = true
      resolve(result)
    })
    if (opts.timeoutMs !== undefined) {
      timer = setTimeout(() => {
        timedOut = true
        child.kill("SIGKILL")
        // A grandchild could still hold the pipes open; don't wait for it.
        child.stdout.destroy()
        child.stderr.destroy()
      }, opts.timeoutMs)
    }
  })
}

function decode(chunks: Buffer[]): { text: string; valid: boolean } {
  const bytes = Buffer.concat(chunks)
  // ignoreBOM keeps a byte order mark in the text; parseSessionList allows one.
  const options = { ignoreBOM: true }
  try {
    return { text: new TextDecoder("utf-8", { ...options, fatal: true }).decode(bytes), valid: true }
  } catch {
    return { text: new TextDecoder("utf-8", options).decode(bytes), valid: false }
  }
}

/** The system's description of a failed call ("No such file or directory"-style), without the path or call name. */
export function systemReason(error: unknown): string {
  const errno = (error as NodeJS.ErrnoException | null)?.errno
  const known = typeof errno === "number" ? getSystemErrorMap().get(errno) : undefined
  return known?.[1] ?? (error instanceof Error ? error.message : String(error))
}

export function hasControls(text: string): boolean {
  // C0, DEL and C1.
  return /[\u0000-\u001f\u007f-\u009f]/.test(text)
}

/** Whether Rex's ID can be used for a request and stored: visible, control-free, valid Unicode. */
export function usableId(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "" && value.isWellFormed() && !hasControls(value)
}

/**
 * The sessions in a session.list reply, in Rex's order, with labels as Rex sent
 * them (not yet safe to display). Throws UNEXPECTED_LIST unless the reply is
 * exactly one JSON object whose sessions all have a nonempty, control-free ID.
 * IDs are never cleaned into other identities.
 *
 * A session without a label is listed with an empty one. The creation name
 * check (B6) can't work that way: `requireLabels` refuses the reply instead.
 */
export function parseSessionList(stdout: string, opts: { requireLabels?: boolean } = {}): RunningSession[] {
  const text = stdout.startsWith("\uFEFF") ? stdout.slice(1) : stdout
  let reply: unknown
  try {
    reply = JSON.parse(text)
  } catch {
    throw new Error(UNEXPECTED_LIST)
  }
  const sessions = isObject(reply) ? reply.sessions : undefined
  if (!Array.isArray(sessions) || hasLoneHighSurrogate(text)) throw new Error(UNEXPECTED_LIST)
  return sessions.map((session: unknown) => {
    if (!isObject(session)) throw new Error(UNEXPECTED_LIST)
    const { session_id: id, label } = session
    if (typeof id !== "string" || id === "" || hasControls(id)) throw new Error(UNEXPECTED_LIST)
    if (opts.requireLabels && (typeof label !== "string" || !usableId(id))) throw new Error(UNEXPECTED_LIST)
    return { session_id: id.toWellFormed(), label: labelText(label).toWellFormed() }
  })
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function labelText(label: unknown): string {
  if (typeof label === "string") return label
  return label === undefined || label === null || label === false ? "" : JSON.stringify(label)
}

// An escaped high surrogate without its low half means a damaged reply. Look at
// the text, not the parsed value: it may sit in a value that a duplicate key
// replaced. In valid JSON, a backslash only ever starts an escape in a string.
function hasLoneHighSurrogate(json: string): boolean {
  if (!json.isWellFormed()) return true
  for (const escape of json.matchAll(/\\(?:u([0-9a-fA-F]{4})|[^u])/g)) {
    if (escape[1] === undefined || !/^d[89ab]/i.test(escape[1])) continue
    if (!/^\\ud[c-f]/i.test(json.slice(escape.index + 6, escape.index + 10))) return true
  }
  return false
}

export const listArgs: readonly string[] = ["api", "call", "session.list"]

export async function listSessions(
  env: RexEnv,
  opts: { timeoutMs?: number; requireLabels?: boolean } = {},
): Promise<{ ok: true; sessions: RunningSession[] } | { ok: false; message: string }> {
  const result = await runRex(env, [...listArgs], opts)
  if (result.spawnError !== undefined) return { ok: false, message: missingRexMessage(env, result.spawnError) }
  if (result.code !== 0) {
    const status = result.timedOut ? "no reply in time" : `rex exit ${result.code}`
    return { ok: false, message: withDiagnostic(`Couldn't list running sessions (${status}).`, result.stderr) }
  }
  if (opts.requireLabels && result.undecodable) return { ok: false, message: UNEXPECTED_LIST }
  try {
    return { ok: true, sessions: parseSessionList(result.stdout, opts) }
  } catch {
    return { ok: false, message: UNEXPECTED_LIST }
  }
}

/** Why rex couldn't be started, with the PATH that was searched for a bare name (B4). */
export function missingRexMessage(env: Pick<RexEnv, "bin">, spawnError: string): string {
  if (env.bin.includes("/")) return `Couldn't run ${env.bin}: ${spawnError}`
  return `Required tool not found: ${env.bin}\nPATH=${process.env.PATH ?? ""}`
}

function withDiagnostic(message: string, stderr: string): string {
  const diagnostic = stderr.trim()
  return diagnostic ? `${message}\n\n${diagnostic}` : message
}
