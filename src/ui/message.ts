// Messages that stay until a key closes them (A62): errors with Back and Retry, retained warnings, and
// a draft's explanations.
import type { MessageLines } from "../app/api.ts"
import { createSheet } from "./sheet.ts"
import type { Button, Sheet } from "./sheet.ts"

export type MessageAction = "back" | "retry"
export type MessageResult = MessageAction | "dismiss"

/**
 * Text from Rex, Git or a helper, made safe to display: without escape sequences or controls, except line breaks
 * and tabs. A sequence such as a colour goes whole.
 */
export function plainText(text: string): string {
  return text
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, "")
}

/** The lines to display. Empty and missing ones are left out, but blank lines inside a text are kept. */
export function messageText(lines: MessageLines): string[] {
  return lines.filter((line) => line !== undefined && line.trim() !== "")
    .flatMap((line) => plainText(line!).replace(/\n+$/, "").split("\n"))
}

/**
 * An error or a retained warning. Esc and Ctrl-C dismiss it, b and r choose the actions it offers. Enter goes back if it
 * offers that, so that it throws nothing away, and else dismisses it. With `explains`, Esc, Enter and b all mean "back", and
 * Ctrl-C is left to the controller; a click on "cancel" is a "dismiss".
 */
export function createMessage(lines: MessageLines, actions: readonly MessageAction[], opts: { explains?: boolean } = {}): Sheet<MessageResult> {
  const buttons: Button<MessageResult>[] = opts.explains
    ? [{ label: "back", keys: ["escape", "b"], result: "back" }, { label: "cancel", shown: ["ctrl+c"], result: "dismiss" }]
    : [...actions.map((action) => ACTIONS[action]), { label: "dismiss", keys: ["escape", "ctrl+c"], shown: ["escape"], result: "dismiss" }]
  const back = buttons.findIndex(({ result }) => result === "back")
  return createSheet({
    lines: messageText(lines),
    // A warning can be about something that worked, so only what can be tried again or left has certainly failed.
    mark: () => ({ text: actions.length > 0 ? "✕" : "!", tone: "hot", bold: true }),
    buttons,
    enter: () => back >= 0 ? back : buttons.length - 1,
    ignoresTypeAhead: true,
  })
}

const ACTIONS: Record<MessageAction, Button<MessageAction>> = {
  back: { label: "back", keys: ["b"], result: "back" },
  retry: { label: "retry", keys: ["r"], result: "retry" },
}
