// Entry point of the bundle and of the native build: the launcher in its pane, its detached jobs, and the Startup command.
import { runApp } from "tui"
import { USAGE, parseArgs } from "./app/args.ts"
import type { LauncherArgs } from "./app/args.ts"
import { createContext, toolPath } from "./app/context.ts"
import { createController } from "./app/controller.ts"
import { runJob } from "./jobs/registry.ts"
import { runStartup } from "./startup/main.ts"
import { createMessage } from "./ui/message.ts"
import { cancelAtInputEnd } from "./ui/wait.ts"

// An Esc is the start of another key if a byte follows this soon (A63).
const keyDelays = { escapeDelay: 50 }
const mouse = { motion: false }

/** What runs this program again: a runtime with the bundle, or the native build, where scriptc sets argv[0]. */
const ITSELF = process.argv[0] === "scriptc" ? [process.execPath] : [process.execPath, process.argv[1]!]

async function main(argv: string[]): Promise<void> {
  const command = parseArgs(argv)
  switch (command.kind) {
    case "help":
      process.stdout.write(USAGE)
      break
    case "job":
      process.exitCode = await runJob(command.job, command.payloadPath)
      break
    case "startup":
      process.exitCode = await runStartup(command.argv, process.env)
      break
    // The pane must close now, even if an abandoned request is still open.
    case "refused":
      return process.exit(await refuse([command.message]))
    case "launcher":
      return process.exit(await runLauncher(command.args))
  }
}

async function runLauncher(args: LauncherArgs): Promise<number> {
  process.env.PATH = toolPath(process.env)
  const created = createContext(args, process.env, ITSELF)
  if (!created.ok) return refuse(created.lines)
  process.env.REX_SERVER = created.context.rex.server // the native build gave createContext a copy of process.env
  if (!hasTerminal()) return refuse(["The launcher needs a terminal."])
  const controller = createController(created.context, { terminal: (sequence) => void process.stdout.write(sequence) })
  const stopWatching = cancelAtInputEnd(process.stdin, controller.keys)
  const finished = controller.run() // before the app, so that its first frame has the home screen
  const app = runApp({
    view: controller.view, keys: controller.keys, keyDelays, mouse, onSignal: controller.hangUp,
  })
  const code = await finished
  stopWatching()
  app.stop()
  return code
}

const hasTerminal = () => process.stdin.isTTY && process.stdout.isTTY

/** Why there is no launcher. It stays on display until it's dismissed: the pane closes with this process. */
async function refuse(lines: string[]): Promise<number> {
  if (!hasTerminal()) {
    process.stderr.write(`${lines.join("\n")}\n`)
    return 1
  }
  const message = createMessage(lines, [])
  await new Promise<void>((resolve) => {
    const stopWatching = cancelAtInputEnd(process.stdin, message.keys)
    const app = runApp({ view: message.view, keys: message.keys, keyDelays, mouse })
    message.open(() => {
      stopWatching()
      app.stop()
      resolve()
    })
  })
  return 1
}

await main(process.argv.slice(2))
