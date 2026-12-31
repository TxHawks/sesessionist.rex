// Checkout choices: what Enter on a displayed checkout does (B36, B42).
//
//   chooserRows(destinations, baseName, associations, running, source)   the worktree chooser's rows
//   checkoutChoice(destination, roots)   one destination's choice, for the branch and clone screens too
//   sessionRoots(associations, running)  the running sessions' recorded roots
//
// A choice binds one destination: a registered checkout and its session root (target). It launches there,
// switches to the one running session whose recorded root is that target, or explains why it can't. The
// match is on the session root, never on the displayed branch or directory name.
//
// Difference from the plan's interface sketch: chooserRows takes the source, which the "Create worktree…" and
// "Open this folder directly" rows show. The latter binds the directory that discover() listed.
import { basename } from "node:path"
import type { Association, RunningSession } from "../types.ts"
import { display } from "../git/run.ts"
import { destinationSnapshot, emptySourceIdentity } from "./discover.ts"
import type { Destination, DestinationSnapshot } from "./discover.ts"

export const SEVERAL_RUNNING =
  "Multiple running sessions match this worktree. Choose a running session on the home screen."

export type Choice =
  | { action: "launch"; label: string }
  | { action: "switch"; label: string; sessionId: string }
  | { action: "unavailable"; label: string; explanation: string }

/** What "Open this folder directly" binds; check it with revalidateEmptySource. */
export interface EmptySourceSnapshot { source: string; identity: string }

interface RowText {
  leaf: string          // the checkout's directory name, or the action's title
  state: string
  branch?: string       // of a checkout that's on one
  commit?: string       // of one that isn't, abbreviated
  label: string         // checkouts: Launch, Running → Switch, or Unavailable: REASON
  target: string        // the session root, or the source
  sessionName: string   // the final session name
  status: string
  selected: boolean     // highlighted when the chooser opens: exactly one row
}

/**
 * RowText is display text: each control is a space. snapshot, runningSessionId and `unavailable`'s presence
 * decide what Enter does; the literal path and target are in the snapshot. `unavailable` is the explanation
 * (display text, two lines) and excludes both others.
 */
export type ChooserRow = RowText & (
  | { kind: "checkout"; snapshot: DestinationSnapshot; runningSessionId?: string; unavailable?: undefined }
  | { kind: "checkout"; unavailable: string; snapshot?: undefined; runningSessionId?: undefined }
  | { kind: "create"; snapshot?: undefined; runningSessionId?: undefined; unavailable?: undefined }
  | { kind: "open-directly"; snapshot: EmptySourceSnapshot; runningSessionId?: undefined; unavailable?: undefined }
)

/** {session ID: session root} of the running sessions with an association. Leave the current session out of `running`. */
export function sessionRoots(associations: Record<string, Association>, running: RunningSession[]): Map<string, string> {
  const roots = new Map<string, string>()
  for (const { session_id } of running) {
    if (Object.hasOwn(associations, session_id)) roots.set(session_id, associations[session_id]!.root)
  }
  return roots
}

export function checkoutChoice(dest: { path: string; target: string; reason?: string },
                               roots: ReadonlyMap<string, string>): Choice {
  const unavailable = (reason: string): Choice => ({
    action: "unavailable",
    label: "Unavailable: " + display(reason),
    explanation: `Unavailable: ${display(dest.path)}\n${display(reason)}`,
  })
  if (dest.reason !== undefined) return unavailable(dest.reason)
  const ids = [...roots].filter(([, root]) => root === dest.target).map(([id]) => id)
  if (ids.length === 0) return { action: "launch", label: "Launch" }
  if (ids.length === 1) return { action: "switch", label: "Running → Switch", sessionId: ids[0]! }
  return unavailable(SEVERAL_RUNNING)
}

function checkoutRow(dest: Destination, choice: Choice, baseName: string, selected: boolean): ChooserRow {
  const leaf = basename(dest.path)
  const text: RowText & { kind: "checkout" } = {
    kind: "checkout",
    leaf: display(leaf || dest.path),
    state: display(dest.checkout.state),
    ...(dest.checkout.branch !== undefined ? { branch: display(dest.checkout.branch) }
      : dest.checkout.head !== undefined && { commit: dest.checkout.head.slice(0, 7) }),
    label: choice.label,
    target: display(dest.target),
    sessionName: display(`${baseName} · ${leaf}`.trim()),
    status: choice.action === "switch" ? `${choice.label} · ${display(choice.sessionId)}` : choice.label,
    selected,
  }
  if (choice.action === "unavailable") return { ...text, unavailable: choice.explanation }
  const snapshot = destinationSnapshot(dest)
  return choice.action === "switch" ? { ...text, snapshot, runningSessionId: choice.sessionId } : { ...text, snapshot }
}

/**
 * One row per checkout, in Git's order, then creation, and a direct launch only when there are no checkouts.
 * `destinations` must be what discover(source) returned, not a copy. Nothing is read again here.
 */
export function chooserRows(destinations: Destination[], baseName: string, associations: Record<string, Association>,
                            running: RunningSession[], source: string): { rows: ChooserRow[]; summary: string } {
  const roots = sessionRoots(associations, running)
  const highlighted = Math.max(0, destinations.findIndex((dest) => dest.selected))
  const rows = destinations.map((dest, index) =>
    checkoutRow(dest, checkoutChoice(dest, roots), baseName, index === highlighted))
  const usable = rows.filter((row) => row.unavailable === undefined).length
  const total = destinations.length

  const title = total > 0 ? "Create worktree…" : "Create first worktree…"
  rows.push({
    kind: "create", leaf: title, state: "Local branch", label: title, target: display(source),
    sessionName: "—", status: "Select branch", selected: total === 0,
  })
  if (total === 0) {
    rows.push({
      kind: "open-directly", leaf: "Open this folder directly", state: "No checkouts",
      label: "Open this folder directly", target: display(source), sessionName: display(baseName),
      status: "Launch", selected: false, snapshot: { source, identity: emptySourceIdentity(destinations) },
    })
  }

  let summary = "No usable checkouts. Select one to see why, or create a worktree."
  if (usable > 0) summary = `Choose a worktree · ${usable} of ${total} usable`
  else if (total === 0) summary = "No checkout worktrees. Create one or open the source itself."
  return { rows, summary }
}
