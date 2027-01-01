// The branch screens, for "Create worktree…" and for Clone repo:
//
//   createBranchList(app, repository, { … })   the list. Its result is the chosen row, or where to go back to
//   takeBranch(app, repository, row)           do what Enter on that row says: use its checkout, switch to the session
//                                              there, create its checkout, or explain why it can't be used
//   takeNewBranch(app, repository, name)       the row for a new name, or "Enter branch name…", which asks for one:
//                                              check the name, review what it stands for, then the same
//   gitWork(app, hint, work, { announced })    wait for Git, until Ctrl-C cancels it
//
// takeBranch and takeNewBranch show every further screen themselves: Origin, the reviews, Worktree directory. They return
// what to launch in, "back" for the branch list, "chooser" for the worktree chooser, or the draft's step that was clicked.
// List the branches again after "back": there can be a new checkout by then.
//
// The listing can be of either kind. One round in Clone repo:
//
//   const listing = await gitWork(app, "Fetching…", (signal) => listClonedBranches(source, identity, { …, signal }),
//     { announced: true })
//   if (listing instanceof Refusal) return app.fail([…, listing.message])
//   const repository = { ...draft, scope: "clone", listing }
//   const row = soleUsableRow(listing.notice, listing.rows) ?? await app.show(createBranchList(app, repository))
//   if (typeof row === "string") return row
//   const taken = await takeBranch(app, repository, row)
//   if (typeof taken !== "string") return taken        // the launch's `destination`
import { basename, join } from "node:path"
import type { AppApi, Screen } from "../app/api.ts"
import type { WorktreeChoice } from "../app/hooks/worktree.ts"
import { lowerCase } from "../catalog/text.ts"
import { verifiedBare } from "../clone/repository.ts"
import { matchPositions } from "../folders/fuzzy.ts"
import { ChildNameConflict, PreflightRefused, checkoutName, listLocalBranches } from "../git/branches.ts"
import type { BranchListing, BranchRow, SelectedSnapshot } from "../git/branches.ts"
import { OriginCheckFailed, createNamedCheckout, previewNamedBranch } from "../git/origin.ts"
import type { NamedBranch, NewBranch } from "../git/origin.ts"
import { Refusal, display } from "../git/run.ts"
import { createClonedCheckout, createLocalCheckout, verifySelectedCheckout } from "../git/worktree-create.ts"
import type { PreparedCheckout } from "../git/worktree-create.ts"
import { finalSessionName } from "../launch/fields.ts"
import { checkoutChoice, sessionRoots } from "../worktrees/choices.ts"
import type { Choice } from "../worktrees/choices.ts"
import { createConfirm } from "./confirm.ts"
import { BACK, viewDraft, wayBack } from "./draft.ts"
import type { Back, Draft, DraftView } from "./draft.ts"
import { ICONS, markMatches, plural } from "./draw.ts"
import type { Ink, RowInk, Span } from "./draw.ts"
import type { Details, Fact } from "./frame.ts"
import { createList } from "./list.ts"
import type { ListScreen } from "./list.ts"
import { restOf, verb, word } from "./outcome.ts"
import { checkoutInk } from "./worktree.ts"

/** A draft whose source is a repository, and the branches there. */
export interface ListedRepository extends Draft {
  /** "local" for listLocalBranches, "clone" for listClonedBranches. */
  scope: "local" | "clone"
  /** Everything is refused once the repository isn't the one with its `identity` any more. */
  listing: BranchListing
}

// ---- The branch list ----------------------------------------------------------

/** A row for a branch that isn't listed: of the name that was typed, or without one, "Enter branch name…". */
export interface NameRow { kind: "new"; name?: string }
type Item = BranchRow | NameRow

/** Neither can be a branch's name: those have no colon. */
const itemKey = (item: Item): string => item.kind !== "new" ? item.name : item.name === undefined ? ":ask" : ":new"

export interface BranchListOptions {
  /**
   * What was chosen before, to start there. A typed name is still in the field then.
   * Default, and if it's gone: the first row.
   */
  last?: Item
}

/**
 * Text finds branches by their names, in the order listed. With `names`, only for a listing by
 * listLocalBranches, it can also be a new branch's name: that's the first row then, and the highlight starts on
 * it if no branch has the text in its name.
 */
export function createBranchList(app: AppApi, repository: ListedRepository, options: BranchListOptions & { names: true }): Screen<Item | Back>
export function createBranchList(app: AppApi, repository: ListedRepository, options?: BranchListOptions): Screen<BranchRow | Back>
export function createBranchList(app: AppApi, repository: ListedRepository,
                                 { last, names }: BranchListOptions & { names?: true } = {}): Screen<Item | Back> {
  const { notice, rows } = repository.listing
  const view = viewDraft(app, repository)

  function itemsFor(query: string): Item[] {
    const found = rows.filter((row) => matched(row, query) !== undefined)
    const name = withoutSpaces(query)
    if (!names) return found
    if (name === "") return [...found, { kind: "new" }]
    // No branch's name has a space, so text with one that finds something is only a filter.
    if (rows.some((row) => row.name === name) || (name.includes(" ") && found.length > 0)) return found
    return [{ kind: "new", name }, ...found]
  }

  const list = createList<Item>({
    ghost: () => names ? "Which branch? A new name makes a new one" : "Which branch?",
    query: last?.kind === "new" ? last.name ?? "" : "",
    ...(last !== undefined && { highlight: itemKey(last) }),
    rows: itemsFor,
    start(items, query) {
      const text = withoutSpaces(query)
      const lower = lowerCase(text)
      // Of several, the name that was typed, or that in other letters, is likelier meant than one that only has it in it.
      const ways: ((name: string) => boolean)[] =
        [(name) => name === text, (name) => lowerCase(name) === lower, (name) => lowerCase(name).includes(lower)]
      for (const fits of ways) {
        const at = items.findIndex((item) => item.kind !== "new" && fits(item.name))
        if (at >= 0) return at
      }
      return 0
    },
    rowKey: itemKey,
    gapBetween: (above, below) => (above.kind === "new") !== (below.kind === "new"),
    shortcuts: ["escape"],
    frame: {
      row: (item, query) => item.kind === "new" ? nameInk(item) : rowInk(item, matched(item, query)),
      around: ({ row: item, rows: items, query, press }) => ({
        rail: view.rail("worktree", press, item?.name === undefined ? undefined : [{ text: display(item.name), tone: "branch" }]),
        note: [{ text: plural(items.filter(({ kind }) => kind !== "new").length, "item"), tone: "faint" }],
        rest: item?.name === undefined ? undefined : restOf(display(item.name), query),
        notices: notice.split("\n").filter(Boolean).map((line) => [{ text: display(line), tone: "wrong" }]),
        ...(item && (item.kind === "new" ? aboutName(view, repository, item.name) : aboutRow(view, item))),
        hints: BACK,
      }),
    },
  })
  return {
    keys: list.keys, view: list.view, close: list.close,
    open: (done) => list.open(({ key, row }) => done(key === "enter" ? row! : wayBack(key))),
  }
}

/**
 * Where the text is in a branch's name, or undefined if it isn't: its letters in order, with others between them, or all of
 * it in other letters. A capital counts in the first, but `Fix` must find `fix/picker` before it's taken for a new name.
 */
function matched({ name }: BranchRow, query: string): ReadonlySet<number> | undefined {
  const shown = display(name)
  const found = matchPositions([shown], query)?.[0]
  if (found) return found
  const [whole, text] = [lowerCase(shown), lowerCase(withoutSpaces(query))]
  const at = whole.indexOf(text)
  if (at < 0) return undefined
  // A few letters, such as İ, get longer. Then it isn't known where the text is in the name.
  return new Set(whole.length === shown.length ? Array.from({ length: text.length }, (_, offset) => at + offset) : [])
}

/** The name that was typed. Only a space can't be in one; Git takes others, such as U+00A0. */
const withoutSpaces = (query: string) => query.replace(/^ +| +$/g, "")

const rowInk = ({ name, date, choice: { action } }: BranchRow, hits?: ReadonlySet<number>): RowInk =>
  checkoutInk(display(name), hits, [{ text: age(date), tone: "dim" }], { runs: action === "switch", refused: action === "unavailable", isNew: action === "create" })

const nameInk = ({ name }: NameRow): RowInk => ({
  icon: { text: ICONS.plus, tone: "hot" },
  name: [{ text: name === undefined ? "Enter branch name…" : display(name) }],
  note: name === undefined ? [] : [{ text: "new branch", tone: "dim" }],
})

const UNITS = [["year", 31_556_952], ["month", 2_629_746], ["week", 604_800], ["day", 86_400], ["hour", 3600], ["minute", 60]] as const

/** "3 weeks ago", for a time in Unix seconds; empty if it's unknown. */
function age(date: number): string {
  if (date === 0) return ""
  const seconds = Date.now() / 1000 - date
  const [unit, length] = UNITS.find(([, length]) => seconds >= length) ?? []
  return length === undefined ? "just now" : `${plural(Math.floor(seconds / length), unit!)} ago`
}

const branchInk = (name: string): Span => ({ text: display(name), tone: "branch", bold: true })

/** The branch, and a few words about it. */
const branchFact = (name: string, ...notes: string[]): Fact => ({ label: "Branch", ink: [
  { text: display(name), tone: "branch" }, ...notes.filter(Boolean).map((note): Span => ({ text: `  ${display(note)}`, tone: "dim" })),
] })

/** What a listed branch comes to, its checkout or the one to create, and what Enter does. */
function aboutRow(view: DraftView, row: BranchRow): { details: Details; enter: Ink } {
  const { name, target: folder, sessionName: session, choice, detail, trackingNote, date, subject } = row
  const refusal = choice.action === "unavailable" ? choice.label : undefined
  const enter = (): Ink => {
    switch (choice.action) {
      case "unavailable": return [verb("Explain "), branchInk(name)]
      case "switch": return view.switchTo(choice.sessionId)
      case "launch": return [verb("Open the worktree"), word("of"), branchInk(name), ...view.withLayout()]
      case "create": return [verb("Create a worktree"), word("of"), branchInk(name), ...view.withLayout()]
    }
  }
  return {
    details: view.details({
      ...(choice.action === "switch" ? view.runningSession(choice.sessionId) : { session }), folder, branch: name,
      // Most refusals say it already.
      facts: [branchFact(name, refusal?.includes(detail) ? "" : detail, trackingNote),
        { label: "Commit", ink: [{ text: [age(date), display(subject)].filter(Boolean).join(" · "), tone: "dim" }] }],
      ...(refusal !== undefined && { why: [{ text: refusal, tone: "wrong" }] }),
    }),
    enter: enter(),
  }
}

/** Where a session starts in a new checkout. */
const targetOf = ({ listing: { container, relative } }: ListedRepository, child: string) => join(`${container}/${child}`, relative)

/**
 * What's known of a branch that isn't listed, or before there's a name. Enter looks it up, at
 * origin too, and shows what it found.
 */
function aboutName(view: DraftView, repository: ListedRepository, name = ""): { details: Details; enter: Ink } {
  const next: Fact = { label: "Commit", ink: [{ text: "looked up next", tone: "faint" }] }
  if (name === "") {
    return {
      details: view.details({ session: "", facts: [{ label: "Branch", ink: [{ text: "Choose a branch by exact name", tone: "dim" }] }, next] }),
      enter: [verb("Enter a branch's exact name")],
    }
  }
  const child = checkoutName(name)
  return {
    details: view.details({
      session: finalSessionName(repository.baseName, child), folder: targetOf(repository, child), branch: name,
      facts: [branchFact(name, "new branch"), next],
    }),
    enter: [verb("Review the new branch "), branchInk(name)],
  }
}

// ---- What a branch leads to ---------------------------------------------------

/** `chooser`: the source's directory isn't in that branch, so choose another worktree. Never for Clone repo. */
export type TakenBranch = WorktreeChoice | Back | "chooser"

/** Do what Enter on a listed branch says. It doesn't return after a switch, or if Git couldn't create the checkout. */
export async function takeBranch(app: AppApi, repository: ListedRepository, row: BranchRow): Promise<TakenBranch> {
  const { name: branch, path, kind, trackingNote: note, choice, snapshot } = row
  if (choice.action !== "create") return accept(app, repository, choice, snapshot)
  const { scope, source, listing: { identity } } = repository
  return createCheckout(app, repository, { branch, note, child: basename(path) }, (child, signal) => scope === "local"
    ? createLocalCheckout(source, identity, branch, child, signal)
    : createClonedCheckout(source, identity, branch, child, { verifyBare: verifiedBare, kind, signal }))
}

/**
 * Take a branch by its exact `name`, or ask for one. A local branch is used as its row in the list would be; for any other
 * name, the new branch's starting commit is reviewed first. Only a repository of scope "local" takes names.
 *
 * Esc returns to where the name was typed: the list, or the field, and from there to the list. Once a branch is confirmed,
 * Back is the list too.
 */
export async function takeNewBranch(app: AppApi, repository: ListedRepository, name?: string): Promise<TakenBranch> {
  if (name !== undefined) {
    const taken = await takeName(app, repository, name)
    return taken === "again" ? "back" : taken
  }
  let text = ""
  for (;;) {
    const { key, query } = await app.show(createBranchField(app, repository, text))
    if (key !== "enter") return wayBack(key)
    text = query
    const taken = await takeName(app, repository, query)
    if (taken !== "again") return taken
  }
}

/** Review what the name stands for, and take that. "again" is for another name. */
async function takeName(app: AppApi, repository: ListedRepository, branch: string): Promise<TakenBranch | "again"> {
  const { source, listing: { identity } } = repository
  const found = await preview(app, repository, branch)
  if (found === undefined) return "again"
  if (found.kind === "listed") {
    const { row } = found
    if (row.choice.action === "unavailable") {
      await app.explain(row.choice.explanation)
      return "again"
    }
    const answer = await app.show(createReview(app, repository, branch, (view) =>
      ({ lead: [{ text: "Existing local branch " }, branchInk(branch)], ...aboutRow(view, row) })))
    return answer === "enter" ? takeBranch(app, repository, row) : answer === "back" ? "again" : answer
  }
  const { proposal } = found
  const answer = await app.show(createReview(app, repository, branch, (view) => ({
    lead: [{ text: "New branch " }, branchInk(branch)], details: proposalDetails(view, repository, proposal),
    enter: [verb("Create branch "), branchInk(branch), { text: " and its worktree", tone: "dim" }, ...view.withLayout()],
  })))
  if (answer !== "enter") return answer === "back" ? "again" : answer
  // The same proposal through every edit of the directory name: its commit is what was confirmed.
  return createCheckout(app, repository, { branch, note: proposal.trackingNote, child: basename(proposal.path) },
    (child, signal) => createNamedCheckout(source, identity, proposal, child, signal))
}

/** What the name stands for, or undefined to edit it. If origin can't be asked, the user decides how to go on. */
async function preview(app: AppApi, { source, baseName, listing: { identity } }: ListedRepository,
                       name: string): Promise<NamedBranch | undefined> {
  const at = { identity, baseName, roots: rootsOf(app) }
  // A local branch wins, even one that appeared since the list was shown. It has no starting point to announce.
  const local = await gitWork(app, `Listing branches of ${source}…`, (signal) => listLocalBranches(source, { ...at, signal }))
  if (local instanceof Refusal) return app.fail([`Couldn't list branches of ${source}.`, local.message])
  const row = local.rows.find((branch) => branch.name === name)
  if (row) return { kind: "listed", row }

  let offline = false
  for (let attempt = 1; ; attempt++) {
    const found = await gitWork(app, `Checking starting point for ${name}…`,
      (signal) => previewNamedBranch(source, name, { ...at, offline, signal }), { announced: true })
    if (!(found instanceof Refusal)) return found
    if (!(found instanceof OriginCheckFailed)) {
      await app.explain(found.message)
      return undefined
    }
    const next = await app.show(createConfirm([found.message, `Failed attempt: ${attempt}`],
      [{ value: "retry", label: "Retry" }, { value: "offline", label: "Continue offline" }]))
    if (next === undefined) return undefined
    offline = next === "offline"
  }
}

/** `child` is the name of its directory. The `note` is what the user should know about its upstream. */
interface NewCheckout { branch: string; note: string; child: string }

/** Create the branch's checkout, in another directory if `child` can't be used. Nothing else can be corrected here. */
async function createCheckout(app: AppApi, repository: ListedRepository, at: NewCheckout,
                              create: (child: string, signal: AbortSignal) => Promise<PreparedCheckout>): Promise<TakenBranch> {
  const { branch } = at
  let { child } = at
  for (;;) {
    const made = await gitWork(app, `Preparing worktree for ${branch}…`, (signal) => create(child, signal))
    if (!(made instanceof Refusal)) return acceptPrepared(app, repository, branch, made)
    if (made instanceof PreflightRefused) {
      await app.explain(made.message)
      return "chooser"
    }
    if (!(made instanceof ChildNameConflict)) return app.fail([`Couldn't prepare worktree for ${branch}.`, made.message])
    const { key, query } = await app.show(createDirectoryField(app, repository, { ...at, child, problem: made.message }))
    if (key !== "enter") return wayBack(key)
    child = query
  }
}

/** A new checkout launches at once. If a session already runs there, the list didn't say so: ask before switching. */
async function acceptPrepared(app: AppApi, repository: ListedRepository, branch: string,
                              { destination, snapshot }: PreparedCheckout): Promise<TakenBranch> {
  const choice = checkoutChoice(destination, rootsOf(app))
  if (choice.action === "switch") {
    const { sessionId: id } = choice
    const answer = await app.show(createReview(app, repository, branch, (view) => ({
      lead: [{ text: "Prepared " }, branchInk(branch), { text: ", where a session already runs" }],
      details: view.details({ ...view.runningSession(id), folder: destination.target, branch, facts: [branchFact(branch)] }),
      enter: view.switchTo(id),
    })))
    if (answer !== "enter") return answer
  }
  return accept(app, repository, choice, snapshot)
}

async function accept(app: AppApi, { source }: ListedRepository, choice: Choice,
                      snapshot: SelectedSnapshot | undefined): Promise<TakenBranch> {
  if (choice.action === "unavailable") {
    await app.explain(choice.explanation)
    return "back"
  }
  const bound = snapshot! // a launch or a switch has one
  if (choice.action === "launch") return { kind: "checkout", snapshot: bound }
  return app.hooks.switchToRunning(app, {
    sessionId: choice.sessionId,
    verify: async (signal) => void (await verifySelectedCheckout(source, bound, { verifyBare: verifiedBare, signal })),
  })
}

const rootsOf = ({ snapshot }: AppApi) => sessionRoots(snapshot.associations, snapshot.running)

/**
 * Wait for Git and return its result, or its Refusal. Ctrl-C cancels the launcher once Git has been stopped and has
 * cleaned up; Esc does nothing. The hint shows once it takes a while, or at once if it's `announced`: for what asks origin.
 */
export async function gitWork<T>(app: AppApi, hint: string, work: (signal: AbortSignal) => Promise<T>,
                                 { announced = false }: { announced?: boolean } = {}): Promise<T | Refusal> {
  const waited = await app.wait({
    hint: display(hint),
    ...(announced && { delayMs: 0 }),
    unwinds: true,
    task: (signal) => work(signal).catch((error: unknown) => {
      if (error instanceof Refusal) return error
      throw error
    }),
  })
  if (waited.dismissed) return app.dismiss()
  return waited.value
}

// ---- Their screens ------------------------------------------------------------

/** What a new branch would be, and exactly where it starts. */
function proposalDetails(view: DraftView, repository: ListedRepository, proposal: NewBranch): Details {
  const { name, path, basis, commit, detail, trackingNote } = proposal
  const child = basename(path)
  return view.details({
    session: finalSessionName(repository.baseName, child), folder: targetOf(repository, child), branch: name,
    facts: [branchFact(name, detail, trackingNote), { label: "Start", ink: [{ text: display(`${basis} at ${commit}`), tone: "dim" }] }],
  })
}

/** Something to read before Enter does it: a title, and what it comes to. */
function createReview(app: AppApi, repository: ListedRepository, branch: string,
                      says: (view: DraftView) => { lead: Ink; details: Details; enter: Ink }): Screen<"enter" | Back> {
  const view = viewDraft(app, repository)
  const { lead, ...said } = says(view)
  const list = createList<string>({
    shortcuts: ["escape"],
    enterWithoutRow: true,
    frame: { field: false, around: ({ press }) =>
      ({ rail: view.rail("worktree", press, [{ text: display(branch), tone: "branch" }]), lead, ...said, hints: BACK }) },
  })
  return {
    keys: list.keys, view: list.view, close: list.close,
    open: (done) => list.open(({ key }) => done(key === "enter" ? key : wayBack(key))),
  }
}

/** An exact name, which Enter looks up: of any branch, also one that isn't listed. */
function createBranchField(app: AppApi, repository: ListedRepository, text: string): ListScreen<string> {
  const view = viewDraft(app, repository)
  return createList<string>({
    query: text,
    ghost: () => "Enter the exact branch name",
    shortcuts: ["escape"],
    enterWithoutRow: true,
    frame: { around({ query, press }) {
      const row = repository.listing.rows.find(({ name }) => name === query)
      return {
        rail: view.rail("worktree", press, query ? [{ text: display(query), tone: "branch" }] : undefined),
        details: (row ? aboutRow(view, row) : aboutName(view, repository, query)).details,
        enter: query ? [verb("Look up "), branchInk(query)] : [verb("Explain"), word("what a branch's name can be")],
        hints: BACK,
      }
    } },
  })
}

/** Another name for the checkout's directory, after a `problem` with `child`. */
function createDirectoryField(app: AppApi, repository: ListedRepository,
                              { branch, note, child, problem }: NewCheckout & { problem: string }): ListScreen<string> {
  const view = viewDraft(app, repository)
  const { baseName, listing: { container } } = repository
  return createList<string>({
    query: child,
    ghost: () => "A name for the worktree's folder",
    shortcuts: ["escape"],
    enterWithoutRow: true,
    frame: { around({ query, press }) {
      const folder = targetOf(repository, query)
      return {
        rail: view.rail("worktree", press, [{ text: display(branch), tone: "branch" }]),
        lead: [{ text: `${view.shortPath(container)}/`, tone: "dim", path: true }],
        notices: problem.split("\n").map((line) => [{ text: display(line), tone: "wrong" }]),
        details: view.details({ session: query && finalSessionName(baseName, query), folder, branch, facts: [branchFact(branch, note)] }),
        enter: [verb("Create a worktree"), word("of"), branchInk(branch), ...view.inFolder(folder), ...view.withLayout()],
        hints: BACK,
      }
    } },
  })
}
