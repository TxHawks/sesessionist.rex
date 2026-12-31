// Switch the app to a running session (A81–A90). Implemented in src/switch/flow.ts.
export interface SwitchRequest {
  /** The exact ID. Labels aren't unique. */
  sessionId: string
  /**
   * For a checkout's "Running → Switch": check again, after the session was found to be still running and
   * before the switch is sent, that the displayed checkout is unchanged. Rejects with a Refusal if it isn't.
   */
  verify?: (signal: AbortSignal) => Promise<void>
}

/**
 * Called by home for Enter on a running session, and by the worktree, branch and clone screens for a checkout
 * that a running session already uses.
 *
 * Never returns: it ends in app.exit(), app.dismiss() or app.fail(). An accepted switch promotes the launch origin
 * in `app.snapshot.associations`; a session without one there leaves history as it is (A85, A90).
 */
export { switchToRunning } from "../../switch/flow.ts"
