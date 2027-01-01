// The detached half of a switch, started with startJob("switch", payload, app.context.jobs).
//
// It runs in its own process, without a terminal, and may outlive the launcher: it makes the one request and
// records what an accepted switch earns, however late Rex replies: a use of the session, and its launch's place in the
// history. It never retries or asks for focus.
import { handoffStatus, switchArgs } from "../rex/create.ts"
import { runRex } from "../rex/client.ts"
import type { RexEnv } from "../rex/client.ts"
import type { Status } from "../rex/policy.ts"
import { saveOp } from "../state/document.ts"
import { recordArrivals } from "../state/uses.ts"
import type { Launch } from "../state/uses.ts"

export interface SwitchPayload {
  rex: RexEnv
  sessionId: string
  /** The session that the app leaves. */
  hostSession: string
  /** What the session was started from, if it's known. Without it, history doesn't change. */
  launch?: Launch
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
  const { rex, sessionId, hostSession, launch, state } = payload as SwitchPayload
  const reply = await runRex(rex, switchArgs(sessionId))
  const status = handoffStatus(reply)
  if (status !== "accepted") {
    const ended = reply.code < 0 ? `signal ${-reply.code}` : `exit ${reply.code}`
    return { status, error: `${reply.stderr.trim()}\nrex ${ended}; the switch was not retried.`.trim() }
  }
  recordArrivals(state.path, Date.now() / 1000, hostSession, { sessionId, launch })
  if (launch === undefined) return { status }
  const { ok, doc: _, ...said } = saveOp(state.path, { op: "switch", session_id: sessionId, origin: launch.origin })
  return { status: ok ? "accepted" : "history-unsaved", ...said }
}
