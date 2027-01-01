// The detached half of a switch, started with startJob("switch", payload, app.context.jobs).
//
// It runs in its own process, without a terminal, and may outlive the launcher: it makes the one request and
// records what an accepted switch earns, however late Rex replies: the use of both sessions, and that of the launch origin.
// It never retries or asks for focus.
import { handoffStatus, switchArgs } from "../rex/create.ts"
import { runRex } from "../rex/client.ts"
import type { RexEnv } from "../rex/client.ts"
import type { Status } from "../rex/policy.ts"
import { saveOp } from "../state/document.ts"
import { recordRecent } from "../state/recent.ts"
import type { Origin } from "../types.ts"

export interface SwitchPayload {
  rex: RexEnv
  sessionId: string
  /** The session that the app leaves. */
  hostSession: string
  /** What launched the session, if it's known. Without it, history doesn't change. */
  origin?: Origin
  state: { path: string }
}

export interface SwitchResult {
  /** For the policy's "running-switch" step. Accepted means that rex exited with 0, not that the app was seen to switch. */
  status: Status
  /** What the save had to say. */
  notice?: string
  /** The notice is about a damaged state file. */
  damaged?: true
  /** The notice (also) says something else. */
  otherNotice?: true
  /** Why the switch wasn't accepted, or its history wasn't saved. */
  error?: string
}

export async function runSwitchJob(payload: unknown): Promise<SwitchResult> {
  const { rex, sessionId, hostSession, origin, state } = payload as SwitchPayload
  const reply = await runRex(rex, switchArgs(sessionId))
  const status = handoffStatus(reply)
  if (status !== "accepted") {
    const ended = reply.code < 0 ? `signal ${-reply.code}` : `exit ${reply.code}`
    return { status, error: `${reply.stderr.trim()}\nrex ${ended}; the switch was not retried.`.trim() }
  }
  recordRecent(state.path, [sessionId, hostSession])
  if (origin === undefined) return { status }
  const { ok, doc: _, ...said } = saveOp(state.path, { op: "switch", session_id: sessionId, origin })
  return { status: ok ? "accepted" : "history-unsaved", ...said }
}
