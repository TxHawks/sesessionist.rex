// Edit MRU (A60): every saved launch, most recent first, including those that home doesn't show.
// On the screen it's "History".
import { rankRows } from "../catalog/rank.ts"
import type { Row } from "../catalog/rows.ts"
import { createConfirm } from "./confirm.ts"
import { plural } from "./draw.ts"
import type { Ink } from "./draw.ts"
import { createCatalogLook } from "./home.ts"
import type { CatalogListOptions } from "./home.ts"
import { createList } from "./list.ts"
import type { ListScreen } from "./list.ts"

export function createHistory(options: CatalogListOptions): ListScreen<Row> {
  const { row, about, onOpen, onClose } = createCatalogLook(options)
  const none = "No launch history"
  return createList<Row>({
    ghost: () => options.rows().length > 0 ? "Filter launches" : none,
    rows: (query) => rankRows(options.rows(), query, { grouped: false }),
    rowKey: ({ key }) => key,
    shortcuts: ["escape", "ctrl+d", "ctrl+x", "ctrl+r"],
    empty: () => options.rows().length > 0 ? "No matches" : none,
    frame: {
      row,
      around(view) {
        const { details, ...said } = about(view)
        return {
          ...said,
          rail: [{ heading: "History", entries: [
            { icon: { text: "\u{f1da}", tone: "hot" }, name: "Launches", count: options.rows().length, chosen: true },
          ] }],
          chosen: "History",
          note: [{ text: plural(view.rows.length, "item"), tone: "faint" }],
          details: details && { ...details, facts: [...details.facts, { label: "Kind", ink: kindInk(view.row!) }] },
          hints: [
            { keys: "ctrl+d", does: "remove", keep: 3 }, { keys: "ctrl+x", does: "clear all", keep: 2 },
            { keys: "ctrl+r", does: "refresh", keep: 1 }, { keys: "escape", does: "back", keep: 4 },
          ],
        }
      },
    },
    onOpen, onClose,
  })
}

/** What was launched, and why home doesn't list it. */
const kindInk = ({ category, hidden }: Row): Ink => [
  { text: category === "project" ? "Project" : "Ad-hoc launch", tone: "soft" },
  ...(hidden === undefined ? [] : [{ text: `  Hidden from home: ${hidden}`, tone: "dim" } as const]),
]

/** Resolves to "clear" only if the user chose it; Enter keeps the history. */
export const confirmClear = () =>
  createConfirm("Clear all launch history?", [{ value: "keep", label: "Keep history" }, { value: "clear", label: "Clear history" }])
