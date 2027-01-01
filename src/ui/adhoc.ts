// The screens of an ad hoc draft after the folder screen: the layout list and the name field. Clone repo's form
// (src/ui/clone-form.ts) offers the same layouts, and checks a name in the same way.
//
// Each screen is made anew when it's shown, from what the draft remembers. A list opens unfiltered, with the last
// choice highlighted; a field opens with its last text.
import type { AppApi } from "../app/api.ts"
import { matchFilter } from "../catalog/filter.ts"
import { compareCodePoints, sanitize } from "../catalog/text.ts"
import { foldCase, nameKey, validateName } from "../launch/fields.ts"
import type { Preset } from "../types.ts"
import { BACK, viewDraft } from "./draft.ts"
import type { Draft } from "./draft.ts"
import { ICONS, layoutSize, markMatches, plural } from "./draw.ts"
import type { Ink, Span } from "./draw.ts"
import { createList } from "./list.ts"
import type { ListScreen } from "./list.ts"
import { restOf, verb, word } from "./outcome.ts"

// ---- Layout -------------------------------------------------------------------

/** `id` is literal; `name` and `shownId` are for display. `shownId` is there only if it differs from the name. */
export interface PresetRow { id: string; name: string; shownId?: string }

/** The presets by display name, as every screen that offers them has them. */
export function presetRows(presets: Record<string, Preset>): PresetRow[] {
  const nameOf = (id: string) => presets[id]!.label ?? id
  return Object.keys(presets)
    .sort((a, b) => compareCodePoints(foldCase(nameOf(a)), foldCase(nameOf(b))) || compareCodePoints(a, b))
    .map((id) => ({ id, name: sanitize(nameOf(id)), ...(nameOf(id) !== id && { shownId: sanitize(id) }) }))
}

export interface PresetListOptions {
  /** What's decided already. */
  draft: Partial<Draft>
  /** The ID to start at. */
  highlight?: string
}

/**
 * The presets, which the user knows as layouts, by display name. They're found by name or ID. Where they start is up to the
 * draft, so a missing base directory isn't mentioned. Its result has the key "enter", "escape" or a step to go back to.
 */
export function createPresetList(app: AppApi, { draft, highlight }: PresetListOptions): ListScreen<PresetRow> {
  const { presets } = app.context.definitions
  const view = viewDraft(app, draft)
  const rows = presetRows(presets)
  return createList<PresetRow>({
    ghost: () => "Which layout?",
    rows: (query) => rows.filter((row) => matched(row, query) !== undefined),
    rowKey: ({ id }) => id,
    ...(highlight !== undefined && { highlight }),
    shortcuts: ["escape"],
    frame: {
      row(row, query) {
        const { name, shownId } = row
        const { inName, inId } = matched(row, query) ?? {}
        const size: Span = { text: layoutSize(presets[row.id]!.tabs), tone: "dim" }
        return {
          icon: { text: ICONS.layout, tone: "dim" }, name: markMatches<Span>([{ text: name }], inName),
          note: shownId === undefined ? [size]
            : [...markMatches<Span>([{ text: shownId, tone: "dim" }], inId), { text: " · ", tone: "dim" }, size],
        }
      },
      around: ({ row, rows, query, press }) => ({
        rail: view.rail("layout", press, row && [{ text: row.name }]),
        rest: row && restOf(row.name, query),
        note: [{ text: plural(rows.length, "item"), tone: "faint" }],
        details: row && view.details({ presetId: row.id }),
        enter: row && [verb("Use "), { text: row.name, bold: true }, ...view.inFolder()],
        hints: BACK,
      }),
    },
    onOpen: view.open,
    onClose: view.close,
  })
}

/** Where the filter matched, or undefined if it doesn't: in the name, else in the ID. All of it has to be in one of them. */
function matched({ name, shownId }: PresetRow, query: string): { inName?: Set<number>; inId?: Set<number> } | undefined {
  const byName = matchFilter(query, name)
  if (byName !== undefined) return { inName: byName.inName }
  const byId = shownId === undefined ? undefined : matchFilter(query, shownId)
  return byId && { inId: byId.inName }
}

// ---- Name ---------------------------------------------------------------------

/**
 * A typed name as the session would have it, and what's wrong with it, as far as that's known.
 * Enter's checks are the launch's.
 */
export interface TypedName {
  /** Safe to draw. */
  name: string
  /** Why no session can have it. */
  invalid?: string
  /** One that runs has it. That's no problem if a worktree's name gets added to it. */
  taken?: string
}

/** `labels` are the names of the running sessions. */
export function checkName(text: string, labels: readonly string[]): TypedName {
  const checked = validateName(text)
  if (!checked.ok) return { name: sanitize(text).trim(), invalid: checked.reason }
  const key = nameKey(checked.value)
  return { name: sanitize(checked.value), ...(labels.some((label) => nameKey(label) === key) && { taken: "A running session has this name" }) }
}

/** The session's name, taken as it is. Its result has the key "enter", "escape" or a step to go back to, and the text. */
export function createNameField(app: AppApi, { draft, text }: { draft: Partial<Draft>; text: string }): ListScreen<string> {
  const view = viewDraft(app, draft)
  const { labels } = app.snapshot
  return createList<string>({
    query: text,
    ghost: () => "A name for the session",
    shortcuts: ["escape"],
    enterWithoutRow: true,
    frame: {
      around({ query, press }) {
        const { means, refusal } = view.ahead()
        const { name, invalid, taken } = checkName(query, labels)
        const shown: Span = { text: name, bold: true }
        const problem = invalid ?? taken
        let enter: Ink
        if (invalid !== undefined) enter = [verb("Explain"), word("why this can't be a name")]
        else if (means === "choice") enter = [verb("Choose a worktree"), word("for"), shown]
        else enter = [verb(taken ?? refusal ? "Try to start " : "Start "), shown, ...view.inFolder(), ...view.withLayout()]
        return {
          rail: view.rail("name", press, name === "" ? undefined : [{ text: name }]),
          note: problem === undefined ? [{ text: "✓ free", tone: "soft" }]
            : [{ text: problem, tone: invalid === undefined && means === "choice" ? "dim" : "wrong" }],
          details: view.details({ session: name, typed: true, ...(refusal !== undefined && { why: [{ text: refusal, tone: "wrong" }] }) }),
          enter,
          hints: BACK,
        }
      },
    },
    onOpen: view.open,
    onClose: view.close,
  })
}
