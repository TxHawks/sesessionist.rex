// Handoff policy (B13, A86): given what Rex has acknowledged, what may this
// launcher do next? The UI passes a step and its observed status and renders the
// action; it never decides about retries itself. This module does no I/O.
//
// The rules behind the table:
// - Only a definitive refusal by Rex may be retried. A request whose result is
//   unknown may still take effect, so repeating it could create a second session.
// - An app switch is never retried: the user reopens the launcher instead.
// - A session that's gone is reported, never recreated or replaced by another.
// - After dismissal this launcher sends nothing more; the detached job owns any
//   late history update.

export type Step =
  | "create" // session.create, with its checks
  | "focus" // the new session's first pane
  | "switch" // the app switch after a creation
  | "lookup" // is the target still listed? Before a running-session switch or a focus retry
  | "running-switch" // the app switch to an already running session

export type Status =
  | "accepted"
  | "not-sent" // refused before session.create was submitted
  | "refused" // Rex's definitive refusal
  | "unconfirmed" // submitted; it may still take effect
  | "dismissed" // the user stopped waiting; the request was not cancelled
  | "gone" // the target session no longer exists
  | "worktree-choice" // the source needs an explicit checkout choice; nothing was created
  | "history-unsaved" // the switch was accepted, but its history wasn't saved
  | "failed" // a local failure

export type Action =
  | "proceed" // send the next request, with the same IDs
  | "stop" // dismissed: send nothing more
  | "revalidate" // Back, or Retry through full validation
  | "retry-create" // Retry (through full validation) or Dismiss only
  | "retry-focus" // Retry with the same IDs, once a fresh list still has the session
  | "choose-worktree"
  | "gone" // report it
  | "blocked" // Dismiss only: the earlier request may still run
  | "reopen" // keep the target and warnings; direct the user to reopen the launcher
  | "unsaved" // accepted; show the save warning
  | "failed" // nothing was dispatched for this step; report it

const TABLE: Record<Step, { on: Partial<Record<Status, Action>>; otherwise: Action }> = {
  create: {
    on: {
      accepted: "proceed",
      "not-sent": "revalidate",
      refused: "retry-create",
      unconfirmed: "blocked",
      dismissed: "stop",
      "worktree-choice": "choose-worktree",
    },
    otherwise: "failed",
  },
  focus: {
    on: { accepted: "proceed", refused: "retry-focus", gone: "gone", dismissed: "stop" },
    otherwise: "blocked",
  },
  switch: {
    on: { accepted: "proceed", gone: "gone", dismissed: "stop" },
    otherwise: "reopen",
  },
  lookup: {
    on: { accepted: "proceed", gone: "gone", dismissed: "stop" },
    otherwise: "failed",
  },
  "running-switch": {
    on: { accepted: "proceed", "history-unsaved": "unsaved", dismissed: "stop" },
    otherwise: "reopen",
  },
}

export function decide(step: Step, status: Status): Action {
  const { on, otherwise } = TABLE[step]
  return on[status] ?? otherwise
}
