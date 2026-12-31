// The session.create request (B8) and what Rex's replies mean (B9, B12, B13).
//
// Only Rex's documented server error suffix, "(status=NNN code=…)", proves that
// a request had no effect. An exit status, a timeout or any other text doesn't.
import type { LayoutNode, Preset, RunResult } from "../types.ts"
import { usableId } from "./client.ts"
import type { RexResult } from "./client.ts"
import type { Status } from "./policy.ts"

const TERMINAL = "com.superlogical.terminal.shell"
// A semantic split names what it lays out; Rex names the axis the divider moves on.
const DIRECTION = { columns: "horizontal", rows: "vertical" } as const

type RexLayout =
  | { split: { direction: "horizontal" | "vertical"; ratio: number; before: RexLayout; after: RexLayout } }
  | { block: { flavor: string; options: { cwd: string }; label?: string } }

export interface SessionCreateRequest {
  label: string
  initial_windows: { window_label: string; layout: RexLayout }[]
  idempotency_key?: string
}

/** One atomic request for every tab and pane of the preset, all starting in `root`. */
export function sessionCreateRequest(name: string, preset: Preset, root: string, idempotencyKey?: string): SessionCreateRequest {
  const request: SessionCreateRequest = {
    label: name,
    initial_windows: preset.tabs.map((tab, index) => ({
      window_label: tab.label ?? `Tab ${index + 1}`,
      layout: rexLayout(tab.layout, root),
    })),
  }
  if (idempotencyKey !== undefined) request.idempotency_key = idempotencyKey
  return request
}

function rexLayout(node: LayoutNode, root: string): RexLayout {
  if ("split" in node) {
    return {
      split: {
        direction: DIRECTION[node.split],
        ratio: node.ratio ?? 0.5,
        before: rexLayout(node.first, root),
        after: rexLayout(node.second, root),
      },
    }
  }
  const block = { flavor: TERMINAL, options: { cwd: root } }
  return { block: node.label === undefined ? block : { ...block, label: node.label } }
}

export const createArgs = (request: SessionCreateRequest): string[] => ["api", "call", "session.create", JSON.stringify(request)]
export const focusArgs = (session: string, block: string): string[] => ["focus", "-s", session, block]
export const switchArgs = (session: string): string[] => ["do", "session.select", `session_id=${session}`]

export type CreateReply =
  | { kind: "created"; session_id: string; first_block?: string }
  | { kind: "rejected"; message: string }
  | { kind: "unknown"; message: string }
  /** rex itself couldn't be started, so nothing was requested. */
  | { kind: "not-sent"; message: string }

/** The policy status of each creation reply. */
export const CREATE_STATUS: Record<CreateReply["kind"], Status> = {
  created: "accepted",
  rejected: "refused",
  unknown: "unconfirmed",
  "not-sent": "not-sent",
}

const REJECTION =
  /^Error: [^\r\n]+ \(status=(?:400 code=(?:bad_request|revision_too_low)|404 code=(?:not_found|method_not_found)|409 code=conflict)\)\n?$/

/**
 * What a direct session.create call told us. Not valid for a creation wrapped
 * in another action. `launch` completes the messages with the session's name
 * and directory.
 */
export function classifyCreateReply(r: RexResult, launch?: { name: string; root: string }): CreateReply {
  if (r.spawnError !== undefined) return { kind: "not-sent", message: r.stderr }
  if (r.undecodable) return { kind: "unknown", message: "Couldn't read the session creation response: it isn't valid UTF-8." }
  const diagnostic = r.stderr.trim()
  if (r.code > 0 && r.stdout.trim() === "" && REJECTION.test(r.stderr) && !r.stderr.includes("\uFFFD")) {
    return {
      kind: "rejected",
      message: launch ? `Session creation rejected for "${launch.name}" at ${launch.root}.\n${diagnostic}` : diagnostic,
    }
  }
  const reply = r.code === 0 ? parseObject(r.stdout) : undefined
  if (!reply || !usableId(reply.session_id)) {
    const status = launch ? `Session ${launch.name} at ${launch.root} (rex exit ${r.code}).` : `rex exit ${r.code}.`
    return { kind: "unknown", message: `${status}\n${diagnostic}`.trimEnd() }
  }
  const block = firstBlock(reply.initial_windows)
  return { kind: "created", session_id: reply.session_id, ...(block === undefined ? {} : { first_block: block }) }
}

function parseObject(text: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(text)
    return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...value } : undefined
  } catch {
    return undefined
  }
}

function firstBlock(windows: unknown): string | undefined {
  const blocks: unknown = Array.isArray(windows) ? windows[0]?.block_ids : undefined
  const first: unknown = Array.isArray(blocks) ? blocks[0] : undefined
  return usableId(first) ? first : undefined
}

/** Classify the diagnostic of a failed focus or switch request. */
export function classifyHandoffError(stderr: string): "gone" | "refused" | "unconfirmed" {
  const code = /^Error: [^\r\n]+ \(status=[45][0-9]{2} code=([a-z_]+)\)\n?$/.exec(stderr)?.[1]
  if (code === undefined || stderr.includes("\uFFFD")) return "unconfirmed"
  if (code === "session_not_found") return "gone"
  return code === "bad_request" || code === "not_found" ? "refused" : "unconfirmed"
}

/**
 * The policy status of a whole focus or switch reply. A refusal counts only if
 * rex itself exited with an error and printed no result.
 */
export function handoffStatus(r: RunResult): "accepted" | "gone" | "refused" | "unconfirmed" {
  if (r.code === 0) return "accepted"
  if (r.code < 0 || r.stdout.trim() !== "") return "unconfirmed"
  return classifyHandoffError(r.stderr)
}
