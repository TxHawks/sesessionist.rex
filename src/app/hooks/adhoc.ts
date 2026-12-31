// The ad hoc draft: folder, layout and name, then a launch (B15–B22).
import type { AppApi } from "../api.ts"

export type AdhocRequest = {
  /**
   * Where the draft lives between calls. The controller hands over the same slot as long as the user keeps choosing
   * the same thing on home, and an empty one after they chose anything else, so Back to home and Enter resume the
   * draft (B15). Its contents are private to this file.
   */
  slot: { draft?: unknown }
} & (
  /** Enter on a layout: Folder, then Name. */
  | { route: "preset"; presetId: string }
  /** Alt-Z: Folder, then Layout, then Name. Also called without any preset defined, to explain that. */
  | { route: "directory-first" }
)

/** Called by home. Returns "back" when the user leaves the first screen. */
export async function startAdhoc(app: AppApi, _request: AdhocRequest): Promise<"back"> {
  await app.explain("Starting a session in another folder isn't available yet.")
  return "back"
}
