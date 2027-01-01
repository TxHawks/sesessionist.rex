// A stand-in for the app that the controller gives to features (src/app/api.ts), for tests of their flows: a scripted
// user instead of screens, and a record of what that user was told.
import assert from "node:assert/strict"
import type { AppApi, AppContext, MessageLines } from "../../src/app/api.ts"
import type { Hooks } from "../../src/app/hooks/index.ts"
import type { Back } from "../../src/ui/draft.ts"

export type Answer = "back" | "retry" | "dismiss"
/** How a feature ended: it went back, or it ended the launcher. */
export type Ending = { end: Back } | { end: "exit" | "dismiss" | "fail"; code: number; text: string }

class Ended {
  ending: Ending
  constructor(ending: Ending) { this.ending = ending }
}

export interface Script {
  /** What the user answers to the errors, one each, and dismisses the rest. A function changes something first. */
  answers?: (Answer | (() => Answer))[]
  /** The user dismisses the first wait once this resolves. */
  dismissal?: Promise<void>
  hooks?: Partial<Hooks>
  notifyDamage?: () => boolean
  /** Called when the feature ends the launcher. The real app never returns to it. */
  onEnd?: () => void
}

/** Run a feature for the scripted user until it ends. */
export async function runFeature(context: AppContext, feature: (app: AppApi) => Promise<Back>, {
  answers = [], dismissal = new Promise(() => {}), hooks = {}, notifyDamage = () => true, onEnd = () => {},
}: Script = {}) {
  const errors: { text: string; actions: readonly string[] }[] = []
  const hints: string[] = []
  /** The dismissed task: it may still be at work. */
  let abandoned: Promise<unknown> | undefined
  const text = (lines: MessageLines) => lines.filter(Boolean).join("\n")
  const end = async (ending: "exit" | "dismiss" | "fail", code: number, lines: MessageLines = []): Promise<never> => {
    onEnd()
    throw new Ended({ end: ending, code, text: text(lines) })
  }
  const app = {
    context, hooks, notifyDamage,
    snapshot: { running: [], associations: {}, labels: [] },
    async wait({ hint, task }: { hint: string | string[]; task: (signal: AbortSignal) => Promise<unknown> }) {
      hints.push([hint].flat().join("\n"))
      const abort = new AbortController()
      const work = task(abort.signal)
      return Promise.race([work.then((value) => ({ dismissed: false, value })), dismissal.then(() => {
        abandoned = work
        abort.abort()
        return { dismissed: true }
      })])
    },
    async error(lines: MessageLines, actions: readonly string[]) {
      errors.push({ text: text(lines), actions })
      const next = answers.shift()
      const answer = typeof next === "function" ? next() : next
      if (answer === undefined || answer === "dismiss") return end("dismiss", 1)
      assert.ok(actions.includes(answer), `no ${answer} was offered: ${text(lines)}`)
      return answer
    },
    fail: (lines: MessageLines, { exitCode = 1 } = {}) => end("fail", exitCode, lines),
    exit: (code = 0) => end("exit", code),
    dismiss: (code = 0) => end("dismiss", code),
    releaseFocus() {},
  } as unknown as AppApi
  const ending = await feature(app).then((end): Ending => ({ end }), (error: unknown) => {
    if (error instanceof Ended) return error.ending
    throw error
  })
  return { ending, errors, hints, abandoned }
}
