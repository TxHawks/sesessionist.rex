// Session names.

export type NameCheck = { ok: true; value: string } | { ok: false; reason: string }

const NAME_LIMIT = 128 // code points, after trimming
const CONTROLS = /[\u0000-\u001f\u007f-\u009f]/
// Unicode White_Space without the controls, which are refused first. Not
// String#trim: that also strips U+FEFF, which the definitions and the state
// document count as part of a name.
const SPACE = "[ \\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]+"
const OUTER_SPACE = new RegExp(`^${SPACE}|${SPACE}$`, "g")

/** The last component of a canonical directory; empty for "/", which needs a typed name. */
export function defaultBaseName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1)
}

/** The trimmed name, or why it can't be one. `what` starts the reason ("Final session name"). */
export function validateName(name: string, what = "Session base name"): NameCheck {
  if (CONTROLS.test(name)) return { ok: false, reason: `${what} contains controls.` }
  const value = name.replace(OUTER_SPACE, "")
  if (!value || [...value].length > NAME_LIMIT) {
    return { ok: false, reason: `${what} must be 1 to ${NAME_LIMIT} characters after trimming.` }
  }
  return { ok: true, value }
}

/**
 * The name a launch gives its session. `worktreeLeaf` is the last component of
 * the chosen checkout's path. The suffix counts towards the limit, so check the
 * result again: `validateName(final, "Final session name")`.
 */
export function finalSessionName(base: string, worktreeLeaf: string): string {
  return `${base} · ${worktreeLeaf}`
}

/**
 * Text without its case (ß = ss, ς = σ), for comparing and sorting names. Folding
 * one code point at a time avoids JavaScript's contextual final sigma.
 */
export function foldCase(text: string): string {
  let folded = ""
  for (const char of text) {
    if (char === "ı") folded += char // it isn't an i, though its capital is I
    else folded += char.toLowerCase().toUpperCase().toLowerCase() // the first step is for ẞ, whose capital is itself
  }
  return folded
}

// The white space around a name that doesn't count when names are compared. String#trim differs: it also strips U+FEFF, which
// is part of a name, but not U+001C to U+001F or U+0085.
const STRIPPED = "[\\t-\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]+"
const OUTER_STRIPPED = new RegExp(`^${STRIPPED}|${STRIPPED}$`, "g")

/** Two sessions can't have names with the same key at the same time. */
export const nameKey = (name: string): string => foldCase(name.replace(OUTER_STRIPPED, ""))
