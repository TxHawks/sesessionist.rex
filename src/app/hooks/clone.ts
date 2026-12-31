// Clone repo's draft (B23–B27, B32): what to clone, the layout and the session's name, and then where.
import type { AppApi } from "../api.ts"

/** Called by home for Alt-G, and by the folder screen of a layout that was chosen first, with its ID. */
export async function startClone(app: AppApi, _presetId?: string): Promise<"back"> {
  await app.explain("Cloning isn't available yet.")
  return "back"
}
