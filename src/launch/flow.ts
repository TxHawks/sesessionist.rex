// The launch flow: checks, one session.create, then focus and app switch.
//
// An attempt has two parts. The checks send nothing, so Back and Retry are always safe after a refusal; every Retry
// repeats them all. Then a detached job (job.ts) sends the one session.create and records what it returned. What may
// follow an answer, or the lack of one, is policy.ts's decision; this file renders it.
//
// The launcher itself holds the creation lock from the checks until Rex has replied or the user has stopped waiting.
// It's not the job's: a launcher opened after a dismissal must be able to launch under another name.
import { basename } from "node:path"
import type { AppApi, AppContext } from "../app/api.ts"
import type { LaunchRequest } from "../app/hooks/launch.ts"
import type { WorktreeChoice } from "../app/hooks/worktree.ts"
import { verifiedBare } from "../clone/repository.ts"
import { Refusal } from "../git/run.ts"
import { verifySelectedCheckout } from "../git/worktree-create.ts"
import { startJob, waitJob } from "../jobs/detached.ts"
import { listSessions } from "../rex/client.ts"
import { CREATE_STATUS, focusArgs, handoffStatus, sessionCreateRequest, switchArgs } from "../rex/create.ts"
import { decide } from "../rex/policy.ts"
import type { Status } from "../rex/policy.ts"
import type { Arrival } from "../state/uses.ts"
import { SWITCH_GUIDANCE, completeHandoff, lookUp } from "../switch/flow.ts"
import type { Origin, RunningSession, RunResult } from "../types.ts"
import type { Back } from "../ui/draft.ts"
import { discover, revalidateEmptySource } from "../worktrees/discover.ts"
import type { Destination } from "../worktrees/discover.ts"
import { finalSessionName, nameKey, validateName } from "./fields.ts"
import type { CreatePayload, CreateResult, Created, HandoffPayload } from "./job.ts"
import { withCreationLock } from "./lock.ts"
import { displayPath, pinCreatedDirectory, projectRoot, unchangedDirectory } from "./paths.ts"
import type { PinnedDirectory } from "./paths.ts"

const RETRY_BLOCKED = "Retry unavailable: the earlier request may still be running."
const UNKNOWN_CREATION = ["New session state unknown; Retry if needed.", RETRY_BLOCKED]

/** Launch until it's done or given up. Going back is the user's choice, after a refusal or in the worktree chooser. */
export async function launchSession(app: AppApi, request: LaunchRequest): Promise<Back> {
  if (request.kind === "project" || !request.created) return (await untilSettled(app, request))()

  // The user should know about a directory that's there now, whatever becomes of the session.
  const notice = `Directory created: ${displayPath(request.sourceDir)}`
  // Held open through every Retry, so that no replacement can pass for it.
  const opened = pinCreatedDirectory(request.sourceDir, request.created)
  if (!opened.ok) return app.fail([request.heading, notice, opened.reason])
  let end
  try {
    end = await untilSettled(app, request, { notice, pin: opened.pin })
  } finally {
    opened.pin.close()
  }
  return end()
}

/** The directory that the draft created for this launch. */
interface CreatedDirectory {
  notice: string
  pin: PinnedDirectory
}

/** Attempt the launch until nothing is left to retry. Returns the last step: going back, the handoff or a final message. */
async function untilSettled(app: AppApi, request: LaunchRequest, created?: CreatedDirectory): Promise<() => Promise<Back>> {
  const { heading } = request
  const directory = created?.notice
  const back = async () => "back" as const
  // Once chosen, a checkout is verified on every attempt, and never replaced by another one or by the source.
  let chosen: Chosen | undefined = request.destination && { choice: request.destination }
  for (;;) {
    const outcome = await attempt(app, request, chosen, created)
    if (outcome.status === "accepted") return () => handOff(app, outcome, directory)
    if (outcome.status === "worktree-choice") {
      const { draft: { source, baseName, presetId }, destinations } = outcome
      const asked = request.kind === "adhoc" ? request.asked : undefined
      const choice = await app.hooks.chooseWorktree(app, { source, baseName, presetId, asked, destinations })
      if (typeof choice === "string") return async () => choice
      chosen = { choice, source }
      continue
    }
    const { status, reason } = outcome
    switch (decide("create", status)) {
      case "revalidate":
        if (await app.error([heading, directory, reason], ["back", "retry"]) === "back") return back
        break
      case "retry-create":
        await app.error([directory, reason], ["retry"])
        break
      case "blocked":
        return () => app.fail([...UNKNOWN_CREATION, directory, reason])
      case "stop":
        return () => app.dismiss()
      default:
        return () => app.fail([heading, directory, reason])
    }
  }
}

// ---- One attempt ------------------------------------------------------------

/** What will be launched, from the request and the opening definitions. */
interface Draft {
  presetId: string
  baseName: string
  /** The canonical directory. */
  source: string
  /** For history: the request's own inputs, never the checkout or the suffixed name. */
  origin: Origin
  /** Whether arriving in the session is a use of the layout, too: only if the user chose it for this launch. */
  layoutChosen: boolean
}

interface Chosen {
  choice: WorktreeChoice
  /** The source it was chosen for: a project's root can lead elsewhere by the next Retry. */
  source?: string
}

type NeedsChoice = { status: "worktree-choice"; draft: Draft; destinations: Destination[] }
type Failed = { status: Exclude<Status, "accepted" | "worktree-choice">; reason?: string }
type Ready = { status: "ready"; draft: Draft; root: string; name: string; release: () => Promise<void> }
type Launched = { status: "accepted"; draft: Draft; root: string; session: Created; leftovers: string[] }

async function attempt(app: AppApi, request: LaunchRequest, chosen: Chosen | undefined,
                       created: CreatedDirectory | undefined): Promise<Launched | NeedsChoice | Failed> {
  const { context } = app
  const checked = await app.wait({
    hint: "Checking the directory and the running sessions. No session has been requested yet.",
    task: (signal) => check(context, request, chosen, created?.pin, signal),
  })
  if (checked.dismissed) return { status: "dismissed" }
  if (checked.value.status !== "ready") return checked.value

  const { draft, root, name, release } = checked.value
  try {
    const payload: CreatePayload = {
      kind: "create", rex: context.rex, state: context.state, root, origin: draft.origin, presetId: draft.presetId,
      request: sessionCreateRequest(name, context.definitions.presets[draft.presetId], root),
    }
    const leftovers: string[] = []
    const reply = await app.wait({
      hint: [...(created ? [created.notice] : []), ...UNKNOWN_CREATION],
      task: (signal) => create(context, payload, signal, leftovers),
    })
    if (reply.dismissed) return { status: "dismissed" }
    if (reply.value.kind === "created") return { status: "accepted", draft, root, session: reply.value, leftovers }
    return { status: CREATE_STATUS[reply.value.kind], reason: [reply.value.message, ...leftovers].join("\n") } as Failed
  } finally {
    await release()
  }
}

/** `leftovers` gets what to say about the job's own files, if they couldn't all be removed. */
async function create({ jobs }: AppContext, payload: CreatePayload, signal: AbortSignal, leftovers: string[]): Promise<CreateResult> {
  let job
  try {
    job = startJob("launch", payload, jobs)
  } catch (error) {
    return { kind: "not-sent", message: errorText(error) }
  }
  try {
    return await waitJob(job.resultPath, signal, (warning) => void leftovers.push(warning)) as CreateResult
  } catch (error) {
    return { kind: "unknown", message: errorText(error) } // the job may have sent it before it ended
  }
}

/** The directory that this draft created is gone or isn't the same one, so no Retry can launch in it. */
class LostDirectory extends Refusal {}

/** Everything that must hold before a session is requested. `ready` keeps the creation lock; release it afterwards. */
async function check(context: AppContext, request: LaunchRequest, chosen: Chosen | undefined,
                     pin: PinnedDirectory | undefined, signal: AbortSignal): Promise<Ready | NeedsChoice | Failed> {
  let release: (() => Promise<void>) | undefined
  try {
    const draft = resolveDraft(context, request, pin)
    release = await takeCreationLock(context, signal)
    signal.throwIfAborted()
    const listed = await unlessAborted(listSessions(context.rex, { requireLabels: true }), signal)
    if (!listed.ok) throw new Refusal(listed.message)
    if (resolveDraft(context, request, pin).source !== draft.source) {
      throw new Refusal(`Directory changed during launch: ${displayPath(draft.source)}`)
    }
    const target = await launchTarget(draft, request, chosen, signal)
    signal.throwIfAborted()
    if ("destinations" in target) {
      await release() // don't hold up other launches while the user chooses
      return { status: "worktree-choice", draft, ...target }
    }
    refuseTakenName(target.name, listed.sessions, draft.origin)
    return { status: "ready", draft, ...target, release }
  } catch (error) {
    await release?.()
    return { status: error instanceof LostDirectory ? "failed" : "not-sent", reason: errorText(error) }
  }
}

function resolveDraft({ definitions: { presets, projects }, home }: AppContext, request: LaunchRequest,
                      pin: PinnedDirectory | undefined): Draft {
  if (request.kind === "project") {
    const { projectId } = request
    if (!Object.hasOwn(projects, projectId)) throw new Refusal(`Unknown project: ${projectId}`)
    const project = projects[projectId]
    const { preset: presetId, name: baseName } = project
    if (!Object.hasOwn(presets, presetId)) throw new Refusal(`Project ${projectId} uses a missing layout: ${presetId}`)
    const root = projectRoot(project, presets[presetId], home)
    if (!root.ok) throw new Refusal(root.reason)
    return { presetId, baseName, source: root.path, origin: { kind: "project", project_id: projectId }, layoutChosen: false }
  }

  const { presetId, sourceDir, layoutChosen } = request
  const name = validateName(request.baseName)
  if (!name.ok) throw new Refusal(name.reason)
  if (!Object.hasOwn(presets, presetId)) throw new Refusal(`Unknown layout: ${presetId}`)
  const same = pin?.verify()
  if (same?.ok === false) throw new LostDirectory(same.reason)
  const source = unchangedDirectory(sourceDir)
  if (!source.ok) throw new Refusal(source.reason)
  return {
    presetId, baseName: name.value, source: source.path,
    origin: { kind: "adhoc", preset_id: presetId, source_dir: sourceDir, base_name: name.value }, layoutChosen,
  }
}

/** Where the session starts and what it's called, or the checkouts to choose from first. */
async function launchTarget({ source, baseName }: Draft, request: LaunchRequest, chosen: Chosen | undefined,
                            signal: AbortSignal): Promise<{ root: string; name: string } | { destinations: Destination[] }> {
  const repository = request.kind === "adhoc" ? request.repository : undefined
  if (repository !== undefined) await verifiedBare(source, repository, signal)
  if (chosen) {
    if (chosen.source !== undefined && chosen.source !== source) {
      throw new Refusal(`Source changed since worktree selection: ${displayPath(chosen.source)}`)
    }
    const { choice } = chosen
    if (choice.kind === "checkout") {
      const { path, target } = await verifySelectedCheckout(source, choice.snapshot, { verifyBare: verifiedBare, signal })
      const name = validateName(finalSessionName(baseName, basename(path)), "Final session name")
      if (!name.ok) throw new Refusal(name.reason)
      return { root: target, name: name.value }
    }
    await revalidateEmptySource(source, choice.snapshot.identity, signal)
  } else if (repository === undefined) { // "Use this folder" was the choice for a repository
    const destinations = await discover(source, signal)
    if (destinations) return { destinations }
  }
  return { root: source, name: baseName }
}

/** Names are unique whatever their letter case, the launcher's own session included. */
function refuseTakenName(name: string, sessions: RunningSession[], origin: Origin): void {
  const key = nameKey(name)
  if (!sessions.some(({ label }) => nameKey(label) === key)) return
  const correction = origin.kind === "project" ? `change project ${origin.project_id}'s name` : "enter a different session base name"
  throw new Refusal(`A session named "${name}" is already running; no session was created.\n` +
    `To switch, use the native session picker. To launch, rename that session or ${correction}.`)
}

/**
 * Take the creation lock and keep it until the returned function is called. Throws a Refusal if it's not to be had, or
 * once the signal aborts the waiting.
 */
function takeCreationLock({ rex }: AppContext, signal: AbortSignal): Promise<() => Promise<void>> {
  return new Promise((resolve, reject) => {
    const held = withCreationLock(rex.server, () => new Promise<void>((free) => {
      resolve(async () => {
        free()
        await held
      })
    }), { signal })
    held.then((lock) => {
      if (!lock.ok) reject(new Refusal(lock.message))
    }, reject)
  })
}

/** Wait for work that can't be cancelled, but no longer than until the signal, not aborted yet, aborts. */
async function unlessAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  let stop = () => {}
  const aborted = new Promise<never>((_resolve, reject) => {
    stop = () => reject(signal.reason)
    signal.addEventListener("abort", stop)
  })
  try {
    return await Promise.race([work, aborted])
  } finally {
    signal.removeEventListener("abort", stop)
  }
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

// ---- Handoff ----------------------------------------------------------------

/** Focus the new session's first pane, then switch the app to it. The session is there to stay, whatever happens now. */
async function handOff(app: AppApi, { draft: { presetId, origin, layoutChosen }, root, session, leftovers }: Launched,
                       directory?: string): Promise<never> {
  const { session_id: id, first_block: block, saved } = session
  const at = displayPath(root)
  const created = `Session created (${id} at ${at})`
  const warning = directory === undefined ? [] : [directory]
  if (saved.error !== undefined) {
    const launched = origin.kind === "project" ? `Project: ${origin.project_id}`
      : `Ad-hoc launch: ${origin.base_name} from ${displayPath(origin.source_dir)}`
    warning.push("Session created; history could not be saved.", "Its session metadata could not be saved either.",
      launched, `Layout: ${presetId}`, saved.error)
  }
  // Whatever a save has to say is worth stopping for, except the backup of a damaged state if home had warned of the damage.
  let retain = saved.error !== undefined
  if (saved.notice !== undefined) {
    const told = saved.damaged === true && app.notifyDamage()
    if (told || saved.damaged !== true || saved.otherNotice === true) retain = true
    warning.push(saved.notice)
  }
  const saidBefore = warning.length
  warning.push(...leftovers) // and those of the next steps
  if (block === undefined) return app.fail([`${created}; no first pane ID returned for focus.`, ...warning])

  app.releaseFocus() // from here on the handoff owns the focus, late replies included
  await handOffStep(app, { step: "focus", args: focusArgs(id, block), id, created, warning })
  const arrival: Arrival = { sessionId: id, launch: { origin, root }, ...(layoutChosen && { presetId }) }
  await handOffStep(app, { step: "switch", args: switchArgs(id), arrival, id, created, warning })
  if (warning.length > saidBefore) retain = true
  return completeHandoff(app, id, retain ? [...warning, `Focus and app-switch requests accepted for ${id} at ${at}.`] : [])
}

interface HandoffStep {
  step: "focus" | "switch"
  args: string[]
  arrival?: Arrival
  id: string
  /**
   * Say these with whatever goes wrong: the session and maybe its directory exist, and history may not have been saved.
   * A step adds a warning if its job's own files couldn't all be removed.
   */
  created: string
  warning: string[]
}

const STEPS = {
  focus: { waiting: "Waiting for first-pane focus.", failed: "couldn't focus its first pane." },
  switch: { waiting: "Waiting for app switch.", failed: "couldn't switch to it." },
}

/** Returns once Rex has accepted the request. */
async function handOffStep(app: AppApi, { step, args, arrival, id, created, warning }: HandoffStep): Promise<void> {
  const failure = `${created}; ${STEPS[step].failed}`
  for (;;) {
    const reply = await app.wait({
      hint: [`${created}.`, STEPS[step].waiting, ...warning, RETRY_BLOCKED],
      task: (signal) => sendHandoff(app.context, { args, arrival }, signal, warning),
    })
    const { status, diagnostic } = reply.dismissed ? { status: "dismissed" as const }
      : { status: handoffStatus(reply.value), diagnostic: reply.value.stderr }
    switch (decide(step, status)) {
      case "proceed":
        return
      case "stop":
        return app.exit()
      case "gone":
        return app.fail([failure, `That session is no longer running (${id}). Nothing was recreated or substituted.`, ...warning])
      case "retry-focus":
        await app.error([failure, diagnostic, ...warning], ["retry"])
        break
      case "reopen":
        return app.fail([`${created}; switch request not confirmed.`, diagnostic, SWITCH_GUIDANCE, ...warning])
      default:
        return app.fail([`${created}; ${step} request acceptance unconfirmed.`, diagnostic, RETRY_BLOCKED, ...warning])
    }
    await requireRunning(app, id, failure, warning)
  }
}

async function sendHandoff({ rex, state, hostSession, jobs }: AppContext, { args, arrival }: Pick<HandoffPayload, "args" | "arrival">,
                           signal: AbortSignal, leftovers: string[]): Promise<RunResult> {
  try {
    const payload: HandoffPayload = { kind: "handoff", rex, state, hostSession, args, ...(arrival !== undefined && { arrival }) }
    const { resultPath } = startJob("launch", payload, jobs)
    return await waitJob(resultPath, signal, (warning) => void leftovers.push(warning)) as RunResult
  } catch (error) {
    return { code: -1, stdout: "", stderr: errorText(error) } // no answer, so unconfirmed
  }
}

/** Focus is retried only for the very session that was created, so check that it's still there. */
async function requireRunning(app: AppApi, id: string, failure: string, warning: string[]): Promise<void> {
  const reply = await app.wait({ hint: `Checking running session ${id}.`, task: () => lookUp(app.context.rex, id) })
  const { status, lines } = reply.dismissed ? { status: "dismissed" as const, lines: [] } : reply.value
  switch (decide("lookup", status)) {
    case "proceed":
      return
    case "stop":
      return app.exit()
    default:
      return app.fail([failure, ...lines, ...warning])
  }
}
