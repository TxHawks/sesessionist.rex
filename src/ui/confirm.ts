// A short choice, such as Keep or Clear history (A61): a sheet with a button for each.
import { matchesShortcut } from "tui"
import { SCROLL_KEYS } from "./frame.ts"
import { messageText } from "./message.ts"
import { createSheet } from "./sheet.ts"
import type { Sheet } from "./sheet.ts"

export interface Choice<V extends string> { value: V; label: string }

const FORWARD = ["right", "down", "tab", "ctrl+n"]
const BACKWARD = ["left", "up", "shift+tab", "ctrl+p"]
/** These scroll a long question. Else they move too, as in a list, but not on from the last button to the first. */
const TO_END = ["pagedown", "scroll-down"]
const TO_START = ["pageup", "scroll-up"]

/**
 * Asks `question` (lines) with the first choice highlighted. The result is the chosen value, or
 * undefined for Esc. Put the choice that changes nothing first.
 */
export function createConfirm<V extends string>(question: string | readonly string[], choices: readonly Choice<V>[]): Sheet<V | undefined> {
  let highlighted = 0
  return createSheet<V | undefined>({
    lines: messageText(typeof question === "string" ? [question] : question),
    buttons: choices.map(({ value, label }) => ({ label, result: value })),
    enter: () => highlighted,
    legend: [{ keys: "← →", does: "choose" }, { keys: "escape", does: "back" }, { keys: "ctrl+c", does: "cancel" }],
    scrollKeys: SCROLL_KEYS,
    onKey(key, scrolls, done) {
      const pressed = (name: string) => matchesShortcut(key, name)
      const last = choices.length - 1
      const far = scrolls ? "" : key.mouse?.action ?? key.name
      if (pressed("escape")) done(undefined)
      else if (FORWARD.some(pressed)) highlighted = highlighted === last ? 0 : highlighted + 1
      else if (BACKWARD.some(pressed)) highlighted = highlighted === 0 ? last : highlighted - 1
      else if (TO_END.includes(far)) highlighted = Math.min(last, highlighted + 1)
      else if (TO_START.includes(far)) highlighted = Math.max(0, highlighted - 1)
      else return false
      return true
    },
  })
}
