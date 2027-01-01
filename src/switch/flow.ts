// Switch the app to a running session, and end the launcher after an accepted switch.
//
// lookUp, completeHandoff and SWITCH_GUIDANCE are for the launch flow too, which hands the app over to the session it made.
import type { AppApi, MessageLines } from "../app/api.ts"
import type { SwitchRequest } from "../app/hooks/switch.ts"
import { startJob, waitJob } from "../jobs/detached.ts"
import { listSessions } from "../rex/client.ts"
import type { RexEnv } from "../rex/client.ts"
import { decide } from "../rex/policy.ts"
import type { Status } from "../rex/policy.ts"
import { sendReceipt } from "../startup/receipt.ts"
import type { SwitchPayload, SwitchResult } from "./job.ts"

export const SWITCH_GUIDANCE = "Check that Remote Control is on in Rex Settings → General. " +
  "Press Esc to close, then reopen the launcher and select the running session."

/** The contract is in src/app/hooks/switch.ts. */
export async function switchToRunning(app: AppApi, { sessionId, verify }: SwitchRequest): Promise<never> {
  const { rex, state, hostSession } = app.context
  const launched = app.snapshot.associations[sessionId]

  const checked = await app.wait({
    hint: `Checking running session ${sessionId}.`,
    async task(signal) {
      const found = await lookUp(rex, sessionId)
      if (verify === undefined || found.status !== "accepted") return found
      try {
        await verify(signal)
        return found
      } catch (error) {
        return { status: "failed" as const, lines: ["Couldn't switch to the selected directory.", errorText(error)] }
      }
    },
  })
  if (checked.dismissed) return app.dismiss()
  if (decide("lookup", checked.value.status) !== "proceed") return app.fail(checked.value.lines)

  const payload: SwitchPayload = {
    rex, sessionId, hostSession, state, ...(launched !== undefined && { launch: { origin: launched.origin, root: launched.root } }),
  }
  const answer = await app.wait({
    hint: `Waiting for app switch to ${sessionId}.`,
    task: (signal) => requestSwitch(app, payload, signal),
  })
  // The job records a late acceptance.
  if (answer.dismissed) return app.dismiss()
  const { status, notice, damaged, error, leftover } = answer.value
  if (damaged) app.notifyDamage()
  switch (decide("running-switch", status)) {
    case "proceed":
      return completeHandoff(app, sessionId, notice === undefined && leftover === undefined ? []
        : [`Switch request accepted for ${sessionId}.`, notice, leftover])
    case "unsaved":
      return completeHandoff(app, sessionId,
        [`Switch request accepted for ${sessionId}; history could not be saved.`, notice, error, leftover])
    default:
      return app.fail([`Couldn't switch to session ${sessionId}.`, error, SWITCH_GUIDANCE, leftover])
  }
}

/** `leftover`: what to say about the job's own files, if they couldn't all be removed. It has no bearing on the switch. */
async function requestSwitch(app: AppApi, payload: SwitchPayload, signal: AbortSignal): Promise<SwitchResult & { leftover?: string }> {
  let leftover: string | undefined
  try {
    const { resultPath } = startJob("switch", payload, app.context.jobs)
    app.releaseFocus() // only now: if the job couldn't start, a dismissal still returns to the opening block
    const result = await waitJob(resultPath, signal, (warning) => void (leftover = warning)) as SwitchResult
    return { ...result, leftover }
  } catch (error) {
    // It didn't start, or its result is lost. Either way the switch isn't known to be accepted, or repeated.
    return { status: "unconfirmed", error: errorText(error) }
  }
}

/** Whether a fresh list still has the session, as the policy's "lookup" status, and what to say if it doesn't. */
export async function lookUp(rex: RexEnv, sessionId: string): Promise<{ status: Status; lines: string[] }> {
  const listed = await listSessions(rex)
  if (!listed.ok) return { status: "failed", lines: [`Couldn't check session ${sessionId}.`, listed.message] }
  if (listed.sessions.some(({ session_id }) => session_id === sessionId)) return { status: "accepted", lines: [] }
  return { status: "gone", lines: [`That session is no longer running (${sessionId}).`, "Nothing was recreated or substituted."] }
}

/**
 * End the launcher after an accepted switch to `target`, once `retained` lines, if any, were dismissed.
 *
 * In startup mode, the Startup command learns of a switch to another session through its socket. It then closes its
 * own session if the launcher exits with 0, so a retained warning doesn't change the exit code there.
 */
export async function completeHandoff(app: AppApi, target: string, retained: MessageLines = []): Promise<never> {
  const { startup, hostSession: source, launcherBlock: sender } = app.context
  const socket = target === source ? undefined : startup?.notifySocket
  if (socket !== undefined) {
    const sent = sender !== undefined && (await sendReceipt(socket, { source, sender, target }))
    if (!sent) return app.fail(["Switch accepted; could not notify the startup host. It will stay open.", ...retained])
  }
  if (retained.length > 0) return app.fail(retained, { exitCode: socket === undefined ? 1 : 0 })
  return app.exit()
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))
