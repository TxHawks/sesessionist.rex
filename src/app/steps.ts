// The steps of a draft: what the rail says about them, and going back to one by a click on it.
//
// A feature's functions each show one step's screen and call the next step's; returning is Back (src/app/api.ts). So that a
// click can go back several steps, they return the step to go back to, and whoever called them returns that too, unless the
// step is its own:
//
//   const STEPS = ["folder", "layout", "name"] as const
//   type Step = (typeof STEPS)[number]
//
//   async function chooseLayout(app: AppApi, draft: Draft): Promise<Step | "back"> {
//     for (;;) {
//       const { key, row } = await app.show(screen)       // its rail has stepsSection("New session", …, "layout", press),
//       if (key !== "enter") return stepBack(STEPS, "layout", key)      // where press(step) ends the screen with that key
//       draft.layout = row!.id
//       const to = await enterName(app, draft)
//       if (to !== "layout") return to
//     }
//   }
//
// A screen that is made once, outside the loop, is still as it was left. For a list in the frame, `press` is what `around`
// gets (ListView in src/ui/list.ts).
import type { Ink } from "../ui/draw.ts"
import type { Section } from "../ui/frame.ts"

/**
 * The rail's section about a draft's steps, in their order. Those before `now` are done, and can be clicked. The value of
 * `now` is what's highlighted or typed there.
 */
export function stepsSection<Id extends string>(
  heading: string, steps: readonly { id: Id; name: string; value?: Ink; implied?: boolean }[], now: Id, press: (step: Id) => void,
): Section {
  const at = steps.findIndex(({ id }) => id === now)
  return { heading, steps: steps.map(({ id, name, value, implied }, index) =>
    index < at ? { name, value, implied, state: "done", press: () => press(id) }
      : index === at ? { name, value, state: "now" } : { name, state: "next" }) }
}

/** Where a step's screen that ended with `key` goes back to: the step that was clicked, or the one before `now`. */
export function stepBack<Id extends string>(steps: readonly Id[], now: Id, key: string): Id | "back" {
  return steps.find((step) => step === key) ?? steps[steps.indexOf(now) - 1] ?? "back"
}
