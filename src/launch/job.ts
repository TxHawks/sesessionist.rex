// The detached half of a launch, started with startJob("launch", payload, app.context.jobs).
//
// It runs in its own process, without a terminal, and may outlive the launcher: a request that was sent takes its
// course, and a session that Rex reports late is still recorded, once. It never decides what comes next: the launcher
// does that with the result (flow.ts), and a launcher that's gone sends nothing more.
//
// If a job throws, waitJob rejects with a JobLostError and the outcome counts as unknown.
import { classifyCreateReply, createArgs, handoffStatus } from "../rex/create.ts"
import type { CreateReply, SessionCreateRequest } from "../rex/create.ts"
import { runRex } from "../rex/client.ts"
import type { RexEnv, RexResult } from "../rex/client.ts"
import { saveOp } from "../state/document.ts"
import type { SaveResult } from "../state/document.ts"
import { recordArrivals } from "../state/uses.ts"
import type { Arrival } from "../state/uses.ts"
import type { Origin } from "../types.ts"

/** Create the session. If Rex returns its ID, record the launch before anything else happens to it. */
export interface CreatePayload {
  kind: "create"
  rex: RexEnv
  request: SessionCreateRequest
  origin: Origin
  presetId: string
  root: string
  state: { path: string }
}

/** Send a request to the session just created: focus or switch. It doesn't change history. */
export interface HandoffPayload {
  kind: "handoff"
  rex: RexEnv
  args: string[]
  /** The session that a switch leaves. */
  hostSession: string
  /** A switch: where it goes, which is recorded once it's accepted. */
  arrival?: Arrival
  state: { path: string }
}

/** A created session, with what saving its history had to say. */
export type Created = Extract<CreateReply, { kind: "created" }> & { saved: Pick<SaveResult, "error" | "notice" | "damaged" | "otherNotice"> }
export type CreateResult = Created | Exclude<CreateReply, { kind: "created" }>

export async function runLaunchJob(payload: unknown): Promise<CreateResult | RexResult> {
  const job = payload as CreatePayload | HandoffPayload
  return job.kind === "create" ? create(job) : handOff(job)
}

async function handOff({ rex, args, hostSession, arrival, state }: HandoffPayload): Promise<RexResult> {
  const reply = await runRex(rex, args)
  if (arrival !== undefined && handoffStatus(reply) === "accepted") recordArrivals(state.path, Date.now() / 1000, hostSession, arrival)
  return reply
}

async function create({ rex, request, origin, presetId, root, state }: CreatePayload): Promise<CreateResult> {
  const reply = classifyCreateReply(await runRex(rex, createArgs(request)), { name: request.label, root })
  if (reply.kind !== "created") return reply
  const launch = { op: "launch", session_id: reply.session_id, origin, preset_id: presetId, root } as const
  const { error, notice, damaged, otherNotice } = saveOp(state.path, launch)
  return { ...reply, saved: { error, notice, damaged, otherNotice } }
}
