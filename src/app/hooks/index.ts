// The launcher's features, as the controller and the features call them: `app.hooks.launch(app, request)`.
// Each is implemented in its own file, next to a description of its request and result.
import { startAdhoc } from "./adhoc.ts"
import { createWorktree } from "./branches.ts"
import { startClone } from "./clone.ts"
import { launch } from "./launch.ts"
import { switchToRunning } from "./switch.ts"
import { chooseWorktree } from "./worktree.ts"

export const hooks = { switchToRunning, launch, startAdhoc, chooseWorktree, createWorktree, startClone }

export type Hooks = typeof hooks
