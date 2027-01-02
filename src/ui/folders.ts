// The folder screen: choose a folder, or name a new one, by going through columns or by typing bits of a path. What a typed
// text means is src/folders/'s to say; this draws it, and keeps the highlight. It creates nothing: it ends with what was
// chosen, and its caller does the rest.
//
//   const folders = createFolders({ context: app.context, state: { folder: base, text: "" }, steps, layout: "Coding" })
//   try {
//     for (;;) {
//       const chosen = await app.show(folders)            // as it was left, each time
//       if (chosen.key !== "enter") …                     // "escape", "alt+g", or the step that was clicked
//       … chosen.path, after createDirectory(chosen.create) if there's one …
//     }
//   } finally {
//     folders.leave()                                     // it stops looking for folders
//   }
//
// With `clone`, it chooses where to clone: `path` is then the destination itself, which needn't be there.
import { basename, dirname, join } from "node:path"
import { createSpring, createTextEditing, matchesShortcut, widthOf } from "tui"
import type { Frame, Key, Rect } from "tui"
import type { Screen } from "../app/api.ts"
import { sanitize } from "../catalog/text.ts"
import { isDirectory, isTaken } from "../folders/disk.ts"
import { createFinder, expand } from "../folders/finder.ts"
import type { Creation, FinderOptions, Found, Glance, Search, Spot } from "../folders/finder.ts"
import { printable, safe } from "../folders/names.ts"
import { isWithin, tidy } from "../folders/written.ts"
import { resolveSource } from "../launch/paths.ts"
import type { NewDirectory } from "../launch/paths.ts"
import { ICONS, ICON_COLUMNS, ICON_GAP, drawRow, inkWidth, layPath, markMatches, plural, wrapLine } from "./draw.ts"
import type { Ink, Pen, RowInk, Span, Tone } from "./draw.ts"
import { createPreview } from "./folder-preview.ts"
import type { Subject } from "./folder-preview.ts"
import { DETAILS_FROM, createFrame } from "./frame.ts"
import type { Details, Entry, Fact, Hint, Section } from "./frame.ts"
import { createRows } from "./list.ts"

/** Where the user is on the screen. */
export interface FoldersState extends Spot {
  /** The cursor's place in the text. Default: its end. */
  cursor?: number
  /** Show hidden folders. */
  hidden?: boolean
  /** What the highlight was moved to. Until then, it's on what's likeliest meant. */
  chosen?: Item
  /** The folder that was left to get here. It's listed even if it's hidden. */
  left?: string
}

export interface CloneTarget {
  /** What's cloned: "vercel-labs/tui". */
  repository: string
  /** What its folder is called until another name is typed. */
  name: string
  /** The session's name. */
  session: string
  /**
   * Folders that it was cloned into before. Like one with its name, each is the clone itself, not a folder to clone into.
   */
  made?: ReadonlySet<string>
}

export interface FoldersOptions {
  context: FinderOptions
  /** Where it opens. The screen keeps this up to date, so that another one can open as this one was left. */
  state: FoldersState
  /** The rail's section about the draft (src/ui/draft.ts). `press` ends the screen with that key. */
  steps: (press: (key: string) => void) => Section[]
  /** The layout's name, once it's chosen. */
  layout?: string
  /** Whether to offer ⌥ G. */
  clones?: boolean
  clone?: CloneTarget
}

export type FoldersResult =
  /** `path` is the folder to go on with. If it's a new one, `create` it first. */
  | { key: "enter"; path: string; create?: NewDirectory }
  /** "escape", "alt+g", or what `steps` pressed. */
  | { key: string; path?: undefined }

export interface FoldersScreen extends Screen<FoldersResult> {
  /** It won't be shown again: stop looking for folders. */
  leave(): void
}

/** The folder that the Create line would make. */
type New = Extract<Creation, { state: "new" }>
/** What can be highlighted. */
type Item = New | Found
const isNew = (item: Item): item is New => "state" in item
const pathOf = (item: Item): string => isNew(item) ? join(item.folder, item.name) : item.path
const isSame = (a: Item, b: Item): boolean => pathOf(a) === pathOf(b)
const dim = (text: string): Span => ({ text, tone: "dim" })

/** What the text finds, or what's in the folder. */
interface Listed {
  /** Only while something is typed. */
  search?: Search
  rows: readonly Found[]
  /** What the Create line says. */
  creation?: Creation
  /**
   * All that can be highlighted, from the top, and what's likeliest meant. That's nothing if there's nothing to
   * highlight, if the search still holds back what it has, and for a clone also if Enter goes on with this folder: see
   * `isMeant`.
   */
  items: readonly Item[]
  best?: Item
  /** This folder is the clone's own, which is there already. */
  own: boolean
  /** Why nothing's in the folder. */
  problem?: string
}

const PLACE_ICONS = { home: "\u{f015}", base: ICONS.folder, often: "\u{f017}" }
const OPEN_ICON = "\u{f07c}"
/** What the bar needs besides the folder's path: some room to type in, and the longest note. */
const BAR_REST = 42
/** Looking at the folders in view may take this long in a frame. The rest get their icons and branches in the next ones. */
const GLANCES_MS = 6
/** With this many rows left for the list, there's a blank line under the Create line. */
const LOOSE_FROM = 4
/** The Create line says why there's nothing to create in as many lines as it takes, but leaves the list this many. */
const LIST_LEAST = 3
/** What the margins and an icon take of a narrow pane's columns. */
const NARROW_REST = 6 + ICON_COLUMNS
const NOWHERE: Rect = { x: 0, y: 0, columns: 0, rows: 0 }

export function createFolders({ context, state, steps, layout, clones = false, clone }: FoldersOptions): FoldersScreen {
  const { home } = context
  const finder = createFinder(context)
  const editing = createTextEditing()
  const pane = createFrame()
  const preview = createPreview(finder, home)
  const [listRows, siblingRows] = [createRows(), createRows()]

  let done: ((result: FoldersResult) => void) | undefined
  let looking: AbortController | undefined
  let frame: Frame | undefined

  let listed: Listed | undefined // asked for when first needed
  let siblings: readonly Found[] | undefined
  /** The new folder as it was first shown. Creating it checks that its parent is still the one that was there then. */
  let reviewed: New | undefined
  /** The highlight was clicked, so its row stays where it is for a second click. */
  let still = false

  // How the last frame drew it.
  let beside = true
  let listArea: Rect = { ...NOWHERE, rows: 10 }
  let previewArea = NOWHERE
  /** Which way the columns go next: 1 into a folder, -1 out of it. */
  let travel = 0
  const slide = createSpring(0, { stiffness: 380, damping: 36 })
  /** How far the column on the left has made way for what's found: 1 is all of it. */
  const fold = createSpring(state.text === "" ? 0 : 1, { stiffness: 460, damping: 42 })

  // ---- What's there ----

  function list(): Listed {
    if (listed) return listed
    const { folder, text, chosen, left } = state
    const search = text.trim() === "" ? undefined : finder.search(state)
    // What the user went to stays, though better matches push it out, or it's hidden now.
    const stays = (found: Found) => found.path === left || (chosen !== undefined && isSame(found, chosen)) || isThere(found)
    const rows = search ? [...search.folders] : childrenOf(folder, stays)
    const own = !search && isOwn(folder)
    // A clone's folder has a name before one is typed.
    let creation = search ? search.creation : clone && !own ? finder.search({ folder, text: clone.name }).creation : undefined
    if (chosen && !rows.some((row) => isSame(row, chosen))) {
      if (isNew(chosen)) creation = isTaken(pathOf(chosen)) ? creation : chosen
      // A similar one only among others, not beside what fits by the rules, or before it's sure that nothing does.
      else if ((!chosen.similar || search?.similar) && isDirectory(chosen.path)) rows.splice(endOfGroup(rows, chosen), 0, chosen)
    }
    if (creation?.state === "new") {
      if (reviewed && isSame(reviewed, creation)) creation = { ...creation, row: reviewed.row }
      reviewed = creation
    }
    if (!search) {
      const there = rows.findIndex(isNamed)
      if (there > 0) rows.unshift(...rows.splice(there, 1))
    }
    const [items, likely] = creation?.state === "new" ? [[creation, ...rows], !search || creation.likely] : [rows, false]
    // While folders are held back, one that fits better may still be found, so a new one isn't likelier either.
    // If what has the clone's name is no folder, that doesn't make another one likelier.
    const none = own || search?.held === true ||
      (clone !== undefined && !search && creation?.state !== "new" && !rows.some(isNamed))
    // A clone makes the folders above its own.
    const found = search || clone || rows.length > 0 ? undefined : resolveSource(folder, "/", home)
    listed = {
      search, rows, creation, items, own, best: none ? undefined : likely ? items[0] : rows[0] ?? items[0],
      problem: found?.ok === false ? found.reason : undefined,
    }
    return listed
  }

  /** The folders in one, but hidden ones only if they're shown, or if they stay. */
  function childrenOf(folder: string, stays: (found: Found) => boolean): Found[] {
    return finder.search({ folder, text: "", hidden: true }).folders
      .filter((found) => state.hidden || !basename(found.path).startsWith(".") || stays(found))
  }

  /** Whether the clone's folder would be this one, by the name that's suggested. */
  const hasName = (path: string): boolean => basename(path).toLowerCase() === clone?.name.toLowerCase()
  const isNamed = (found: Found): boolean => hasName(found.path)
  const isMade = (path: string): boolean => clone?.made?.has(path) === true
  const isThere = (found: Found): boolean => isNamed(found) || isMade(found.path)
  /**
   * The same for the folder that the user is in. By its name alone, `~/code` would be the
   * clone of a repository called code.
   */
  const isOwn = (folder: string): boolean => isMade(folder) || (hasName(folder) && isRepository(folder))
  const isRepository = (folder: string): boolean =>
    finder.git(folder) !== undefined || (isDirectory(join(folder, "objects")) && isTaken(join(folder, "HEAD"))) // a bare one

  /**
   * What Enter goes on with: the item, or without one this folder. For a clone, the folder to
   * make in it, unless it's there.
   */
  function goesTo(item: Item | undefined): string {
    const path = item ? pathOf(item) : state.folder
    return clone && !(item && isNew(item)) && !isUsed(item) ? join(path, clone.name) : path
  }

  /** Whether Enter goes on with a clone that's there already. */
  const isUsed = (item: Item | undefined): boolean => item ? !isNew(item) && isThere(item) : list().own

  function highlighted(): Item | undefined {
    const { items, best } = list()
    const { chosen } = state
    return (chosen && items.find((item) => isSame(item, chosen))) ?? best
  }

  /** What Tab makes of the text. */
  function written(): Spot | undefined {
    const { search } = list()
    const { chosen } = state
    const item = highlighted()
    return search && expand(search, chosen && item && isSame(item, chosen) ? item : undefined)
  }

  // ---- Moving, typing, choosing ----

  /** Be somewhere else, or show it differently. */
  function change(next: Partial<FoldersState>) {
    Object.assign(state, next)
    state.folder = finder.written(tidy(state.folder))
    ;[listed, siblings, reviewed, still] = [undefined, undefined, undefined, false]
  }

  function select(item: Item | undefined, clicked = false) {
    state.chosen = item
    still = clicked
  }

  function move(by: number, wraps: boolean) {
    const { items } = list()
    const item = highlighted()
    if (items.length === 0) return
    const to = (item ? items.indexOf(item) : by > 0 ? -1 : items.length) + by
    select(items[wraps ? (to + items.length) % items.length : Math.max(0, Math.min(items.length - 1, to))]!)
  }

  function type(text: string, cursor: number) {
    if (text === state.text) return void (state.cursor = cursor)
    const spot = finder.follow({ folder: state.folder, text })
    change({ ...spot, cursor: Math.max(0, cursor - (text.length - spot.text.length)), chosen: undefined, left: undefined })
  }

  /** Go to a folder. If it's from one in it, `left`, that one is highlighted there. */
  function go(folder: string, left?: string) {
    travel = state.text !== "" ? 0 : left !== undefined ? -1 : dirname(folder) === state.folder ? 1 : 0
    change({ folder, text: "", cursor: 0, chosen: undefined, left })
    if (left !== undefined) select(find(list().rows, left))
  }

  function out(levels = 1) {
    let [folder, left] = [state.folder, state.folder]
    for (; levels > 0; levels--) [folder, left] = [dirname(folder), folder]
    if (folder !== left) go(folder, left)
  }

  /** The next place, or with -1 the one before. */
  function toPlace(by: number) {
    const places = finder.places()
    const at = places.findIndex(({ path }) => path === state.folder)
    go(places[at < 0 ? 0 : (at + by + places.length) % places.length]!.path)
  }

  function writeOut() {
    const spot = written()
    if (spot) change({ ...spot, cursor: spot.text.length, chosen: undefined, left: undefined })
  }

  function end(result: FoldersResult) {
    const item = highlighted()
    // The next screen may not have found it yet. The Create line stays highlighted only if the user chose it.
    if (item && !isNew(item)) state.chosen = item
    const resolve = done
    done = undefined
    resolve?.(result)
  }

  function choose(item: Item | undefined) {
    if (item === undefined && list().search) return
    select(item)
    end({ key: "enter", path: goesTo(item), ...(item && isNew(item) && !clone && { create: item.row }) })
  }

  /** Whether a key that elsewhere moves the cursor or deletes goes out of the folder, as there's no text. */
  const goesOut = (key: Key) => state.text === "" && ["left", "backspace"].some((name) => matchesShortcut(key, name))

  function keys(key: Key): boolean {
    const is = (name: string) => matchesShortcut(key, name)
    const { mouse } = key
    const wheel = mouse?.action === "scroll-down" ? 1 : mouse?.action === "scroll-up" ? -1 : 0
    if (is("ctrl+c")) return false
    if (beside) {
      const { x, y, rows } = previewArea
      const over = mouse !== undefined && mouse.x >= x && mouse.y >= y && mouse.y < y + rows
      const by = is("shift+down") ? 1 : is("shift+up") ? -1 : over ? wheel : 0
      if (by !== 0) return preview.scroll(by), true
    }
    if (pane.keys(key)) return true
    if (mouse) {
      if (wheel !== 0) move(wheel, false)
      return wheel !== 0
    }
    if (is("escape")) end({ key: "escape" })
    else if (is("alt+g") && clones) end({ key: "alt+g" })
    else if (key.name === "enter") choose(highlighted())
    else if (is("alt+n")) {
      const { creation } = list()
      if (creation?.state === "new") choose(creation)
    } else if (is("tab")) writeOut()
    // Without the kitty keyboard protocol, Shift is only in the letter.
    else if (is("alt+shift+p") || (is("alt+p") && key.text === "P")) toPlace(-1)
    else if (is("alt+p")) toPlace(1)
    else if (is("alt+.")) change({ hidden: !state.hidden })
    else if (is("down") || is("ctrl+n")) move(1, true)
    else if (is("up") || is("ctrl+p")) move(-1, true)
    else if (key.name === "pagedown") move(Math.max(1, listArea.rows - 1), false)
    else if (key.name === "pageup") move(-Math.max(1, listArea.rows - 1), false)
    else if (is("right")) {
      const item = highlighted()
      if (item && !isNew(item)) go(item.path)
    } else if (goesOut(key)) out()
    else if (is("left")) type("", 0)
    else {
      const edited = editing.edit({ value: state.text, cursor: state.cursor ?? state.text.length }, key)
      if (edited === null) return false
      type(edited.value, edited.cursor)
    }
    return true
  }

  // ---- What it says ----

  function rail(): Section[] {
    const places = finder.places().map(({ path, name, often }): Entry & { often: boolean } => {
      const chosen = path === state.folder
      const icon = often ? PLACE_ICONS.often : path === home ? PLACE_ICONS.home : PLACE_ICONS.base
      return { often, name, icon: { text: icon, tone: chosen ? "hot" : "dim" }, chosen, press: () => go(path) }
    })
    const often = places.filter((place) => place.often)
    return [
      ...steps((key) => end({ key })), { heading: "Places", entries: places.filter((place) => !place.often) },
      ...(often.length > 0 ? [{ heading: "Often", entries: often }] : []),
    ]
  }

  /** The folder that typing goes on from. It recedes while what's typed leads out of it. */
  function lead(): Ink {
    const to = state.text.includes("/") ? written() : undefined
    const outside = to !== undefined && !isWithin(to.folder, state.folder)
    const tone: Tone = outside ? "dim" : "place"
    const shown = finder.show(state.folder)
    if (shown === "/") return [{ text: shown, tone }]
    const names = shown.split("/")
    return [...names.map((name, index): Span => {
      const levels = names.length - 1 - index
      if (levels === 0) return { text: name, tone, path: true, bold: !outside }
      return { text: `${name}/`, tone, path: true, press: () => out(levels) }
    }), { text: "/", tone }]
  }

  /** What Tab makes of the text: the rest of a name, or all of the path if that's more than its end. */
  function rest(item: Item | undefined): Ink {
    const to = written()
    if (to === undefined) return []
    const typed = state.text.toLowerCase()
    if (item && !isNew(item) && item.path === to.folder && item.shown.toLowerCase().startsWith(typed)) {
      return [{ text: item.shown.slice(typed.length), tone: "faint" }]
    }
    const path = join(to.folder, to.text)
    if (path === join(state.folder, state.text)) return []
    return [{ text: "  ⇥ ", tone: "faint" }, { text: finder.show(path), tone: "place", path: true }]
  }

  function note(): Ink {
    const { search, rows } = list()
    const { folders, done } = finder.index()
    const count = (number: number) => String(number).replace(/\B(?=(\d{3})+$)/g, ",")
    const text = !search ? plural(rows.length, "item") : done ? `${count(search.total)} of ${count(folders)} folders` : "still looking…"
    return [{ text, tone: "faint" }]
  }

  /** Whether this folder is what Enter goes on with, as long as nothing in it is highlighted. */
  function isMeant(): boolean {
    const { search, best, problem } = list()
    return !search && best === undefined && problem === undefined
  }

  /** What Enter does. */
  function sentence(item: Item | undefined): Ink {
    if (item === undefined && !isMeant()) return []
    const path = goesTo(item)
    const verb = clone ? (isUsed(item) ? "Use the one in" : "Clone into")
      : item && isNew(item) ? "Create and start in" : "Start in"
    return [
      { text: `${verb} `, tone: "soft" }, { text: finder.show(path), path: true },
      ...(clone && clone.session !== basename(path) ? [dim(" as "), { text: sanitize(clone.session) }] : []),
      ...(layout !== undefined ? [dim(" with "), { text: sanitize(layout) }] : []),
    ]
  }

  function hints(): Hint[] {
    const back = { keys: "escape", does: "back", keep: 4 }
    if (list().search) {
      const tab = { keys: "tab", does: "expand", keep: 3 }
      return [...(written() ? [tab] : []), { keys: "←", does: "clear", keep: 1 }, back]
    }
    return [
      { keys: "← →", does: "out, in", keep: 3 }, { keys: "alt+p", does: "places", keep: 2 },
      { keys: "alt+.", does: state.hidden ? "hide dots" : "hidden", keep: 1 },
      ...(clones ? [{ keys: "alt+g", does: "GitHub", keep: 0 }] : []), back,
    ]
  }

  /** What the Create line says when there's nothing to create. */
  function nothingNew(creation: Exclude<Creation, New>): Ink {
    const about = (folder: string): Span => ({ text: finder.show(folder), tone: "soft", path: true })
    switch (creation.state) {
      case "exists": return creation.folder === state.folder ? [dim(`${safe(creation.name)} is already here`)]
        : [dim(`${safe(creation.name)} is already in `), about(creation.folder)]
      case "unnamed": return [dim("Name a new one in "), about(creation.folder)]
      case "nowhere": {
        const missing = `No \`${safe(creation.typed)}\` folder`
        return [dim(creation.name === "" ? missing : `${missing} to create \`${safe(creation.name)}\` in`)]
      }
    }
  }

  function aboutClone({ repository }: CloneTarget, item: Item | undefined): Ink[] {
    if (item && isNew(item)) {
      const branches = dim("Every branch you open gets a worktree of its own in it.")
      return [[dim("New folder for "), { text: sanitize(repository), tone: "soft" }], [dim("")], [branches]]
    }
    return isUsed(item) ? [] : [[dim("Clones into "), { text: finder.show(goesTo(item)), tone: "soft", path: true }]]
  }

  /** What the preview is about: the highlighted folder, or without one this folder, if that's meant. */
  function subject(item: Item | undefined, cut = false): Subject | undefined {
    if (item === undefined && !isMeant()) return undefined
    const path = item ? pathOf(item) : state.folder
    const fresh = item !== undefined && isNew(item)
    return {
      path, isNew: fresh, cut, hidden: state.hidden === true,
      more: clone ? aboutClone(clone, item) : fresh ? [[dim("Created when you choose it")]] : [],
      enter(name, nth) {
        go(path)
        select(list().rows.filter(({ shown }) => shown === name)[nth])
      },
    }
  }

  // ---- Drawing ----

  const glanced = new Set<string>()
  /** Of this frame's first new glance. */
  let glancesFrom: number | undefined
  let unseen = false

  /** A folder's glance, unless this frame has had enough new ones: a key mustn't wait for all the folders in view. */
  function glanceAt(path: string): Glance | undefined {
    if (!glanced.has(path)) {
      glancesFrom ??= performance.now()
      unseen ||= performance.now() - glancesFrom > GLANCES_MS
      if (unseen) return undefined
      glanced.add(path)
    }
    return finder.glance(path)
  }

  function view(at: Frame) {
    frame = at
    beside = at.rect.columns >= DETAILS_FROM
    const item = highlighted()
    ;[glancesFrom, unseen] = [undefined, false]
    pane.draw(at, {
      rail: rail(),
      bar: {
        lead: lead(), note: note(),
        field: {
          text: printable(state.text), cursor: state.cursor ?? state.text.length, rest: rest(item),
          ghost: clone ? "name its folder, or find another place: v/fe" : "find a folder: v/fe, or name a new one",
        },
      },
      body: (pen, area) => drawBody(at, pen, area, item),
      details: beside ? undefined : detailsOf(item, at.rect.columns),
      remark: finder.index().problem,
      enter: sentence(item), hints: hints(),
    })
    if (unseen && done) setImmediate(at.redraw)
  }

  /** The look into a folder, for a pane without room beside the list, and what the list had to cut of what it says. */
  function detailsOf(item: Item | undefined, columns: number): Details {
    const about = subject(item)
    const { creation, problem } = list()
    const facts: Fact[] = about ? preview.facts(about) : ["Folder", "Git", "Inside"].map((label) => ({ label }))
    const why: Ink = problem !== undefined ? [{ text: problem, tone: "wrong" }]
      : creation && creation.state !== "new" ? nothingNew(creation) : []
    const lines = problem !== undefined ? 2 : 1 // that the list surely has for it
    return { of: about?.path, facts, ...(inkWidth(why) > lines * (columns - NARROW_REST) && { why }) }
  }

  function drawBody(at: Frame, whole: Pen, area: Rect, item: Item | undefined) {
    const pen = whole.within(area)
    const folded = list().search ? 1 : 0
    fold.to(folded)
    if (!beside) {
      fold.set(folded)
      slide.set(0)
      return drawMiddle(pen, area, item)
    }
    const columns = area.columns - 2
    const side = Math.max(16, Math.floor(columns * 0.22))
    const right = columns - side - Math.max(28, Math.floor(columns * 0.38)) - 4
    if (travel !== 0) {
      slide.set(travel * side)
      slide.to(0)
      travel = 0
    }
    const x = area.x + Math.round(slide.update(at))
    // What's found are paths, which need the room. The preview stays put.
    const left = Math.round((side + 2) * (1 - fold.update(at))) - 2
    if (left > 3) drawSiblings(pen, { ...area, x, columns: left })
    const middle = { ...area, x: x + left + 2, columns: columns - right - 4 - left }
    drawMiddle(pen, middle, item)
    previewArea = { ...area, x: x + columns - right + 2, columns: right - 1 }
    const about = subject(item, isCut(item, columns, middle.columns - 2 - ICON_COLUMNS))
    if (about) preview.draw(pen, previewArea, about)
  }

  /** Whether neither the item's row, with this room, nor the bar, with the folder it's in, has all of its path. */
  function isCut(item: Item | undefined, bar: number, row: number): boolean {
    if (item && isNew(item)) return widthOf(finder.show(pathOf(item))) + (clone ? 16 : 12) > row
    if (item && list().search && widthOf(item.shown) > row) return true
    return (item === undefined || item.from !== undefined) && widthOf(finder.show(state.folder)) > bar - BAR_REST
  }

  /** The folders beside the one that the user is in. */
  function drawSiblings(pen: Pen, area: Rect) {
    const { folder } = state
    siblings ??= folder === "/" ? [] : childrenOf(dirname(folder), ({ path }) => path === folder)
    const here = find(siblings, folder)
    const scrolled = siblingRows.draw(pen, area, {
      rows: siblings, at: here ? siblings.indexOf(here) : -1,
      drawRow({ path, shown }, rect, index) {
        const on = siblings![index] === here
        const bg = on ? pen.look.grey(0.1) : pen.look.ground
        pen.fill(rect, bg)
        const icon: Span = on ? { text: OPEN_ICON, tone: "hot" } : { text: ICONS.folder, tone: "faint" }
        const name: Span = { text: ICON_GAP + shown, tone: on ? "text" : "dim", bold: on }
        pen.put(rect.x + 1, rect.y, [icon, name], { bg, width: rect.columns - 2 })
        if (!on) pen.hit(rect, () => go(path))
      },
    })
    drawThumb(pen, area, scrolled)
  }

  /** What's in the folder, or what was found, under the line about a new folder. */
  function drawMiddle(pen: Pen, area: Rect, item: Item | undefined) {
    const { search, rows, creation, problem } = list()
    // While something is typed, it keeps its place. Before that, a clone's is there unless its folder is, first in the list.
    if (search || (creation && !rows.some(isNamed))) {
      const taken = creation ? drawCreate(pen, area, creation, item) : Math.min(1, area.rows - 1)
      const gap = area.rows - taken >= LOOSE_FROM ? 1 : 0
      area = { ...area, y: area.y + taken + gap, rows: area.rows - taken - gap }
    }
    listArea = area
    if (area.rows <= 0) return
    if (rows.length === 0) {
      const said: Span = problem !== undefined ? { text: problem, tone: "wrong" }
        : dim(!search ? "No folders in here" : finder.index().done ? "No folder like that" : "Still looking…")
      const width = area.columns - 2
      const lines = wrapLine([said], width).slice(0, area.rows)
      return lines.forEach((line, row) => pen.put(area.x + 1, area.y + row, line, { width }))
    }
    const isPath = /^(~|\/|\.\.)/.test(state.text.trim())
    const here = finder.show(state.folder)
    const [near, far] = search?.similar ? [isPath ? "Similar folders" : `Similar in ${here}`, "Similar elsewhere"]
      : [isPath ? "Folders" : `In ${here}`, "Elsewhere"]
    const at = item && !isNew(item) ? rows.indexOf(item) : -1
    const scrolled = listRows.draw(pen, area, {
      rows, at, still, heading: search === undefined ? undefined : ({ from }: Found) => from === undefined ? far : near,
      drawRow(row, rect, index) {
        drawRow(pen, rect, rowInk(row), index === at)
        pen.hit(rect, () => select(row, true), { of: row.path, press: () => choose(row) })
      },
    })
    if (!search) drawThumb(pen, area, scrolled)
  }

  function rowInk(row: Found): RowInk {
    const { kind, git, folders = [] } = glanceAt(row.path) ?? {}
    const name = markMatches<Span>([{ text: row.shown, path: true }], row.matched())
    const opens = folders.some((folder) => state.hidden || !folder.startsWith("."))
    return {
      icon: kind ? { text: kind.glyph, hue: kind.hue } : { text: ICONS.folder, tone: "dim" }, name,
      note: isThere(row) ? [dim("already there")] : [{ text: git?.label ?? "", tone: "branch" }],
      noteWhole: git?.kind === "container",
      ...(!list().search && { mark: { text: opens ? "›" : " ", tone: "faint" } }),
    }
  }

  /**
   * The new folder that the text would make, or why there's none, at the top of `area`. Returns how many rows it took: none
   * if there's only one, and something else is highlighted.
   */
  function drawCreate(pen: Pen, area: Rect, creation: Creation, item: Item | undefined): number {
    if (area.rows <= 1 && !(item && isNew(item))) return 0
    if (creation.state !== "new") {
      const width = area.columns - 2 - ICON_COLUMNS
      const ink = nothingNew(creation)
      // In a narrow pane, the details have what's cut.
      const lines = beside ? wrapLine(layPath(ink), width).slice(0, Math.max(1, area.rows - LIST_LEAST)) : [ink]
      pen.put(area.x + 1, area.y, [{ text: ICONS.plus, tone: "faint" }])
      lines.forEach((line, row) => pen.put(area.x + 1 + ICON_COLUMNS, area.y + row, line, { width }))
      return lines.length
    }
    const rect = { ...area, rows: 1 }
    const path: Span = { text: finder.show(pathOf(creation)), path: true, bold: true }
    drawRow(pen, rect, {
      icon: { text: ICONS.plus, tone: "hot" }, name: [{ text: clone ? "Clone into " : "Create ", tone: "soft" }, path], note: [dim("⌥ N")], fresh: true,
    }, item === creation)
    pen.hit(rect, () => select(creation, true), { of: pathOf(creation), press: () => choose(creation) })
    return 1
  }

  return {
    view, keys,
    decides: (key) => goesOut(key) || matchesShortcut(key, "right"),
    open(resolve) {
      done = resolve
      change({}) // folders come and go
      const { chosen } = state
      if (chosen && isNew(chosen)) {
        // It's shown again, so it's reviewed again.
        const { creation } = finder.search({ folder: chosen.folder, text: chosen.name })
        if (creation?.state === "new") state.chosen = creation
      }
      if (looking) return
      looking = new AbortController()
      void finder.look(() => {
        listed = undefined
        if (done) frame?.redraw()
      }, looking.signal)
    },
    close: () => void (done = undefined),
    leave: () => looking?.abort(),
  }
}

/** Where the rows from here, or those from elsewhere, end: wherever this one belongs. */
function endOfGroup(rows: readonly Found[], { from }: Found): number {
  const last = rows.findLastIndex((row) => (row.from === undefined) === (from === undefined))
  return last < 0 ? rows.length : last + 1
}

/** A folder's row, though its path was typed in another case. */
const find = (rows: readonly Found[], path: string): Found | undefined =>
  rows.find((row) => row.path === path) ?? rows.find((row) => row.path.toLowerCase() === path.toLowerCase())

/** Beside a column that's longer than its room: which part of it this is. */
function drawThumb(pen: Pen, { x, y, columns, rows }: Rect, { above, lines }: { above: number; lines: number }) {
  if (lines <= rows) return
  const size = Math.max(1, Math.round(rows ** 2 / lines))
  const top = y + Math.round((above / (lines - rows)) * (rows - size))
  for (let row = 0; row < size; row++) pen.put(x + columns, top + row, [{ text: "▕", tone: "faint" }])
}
