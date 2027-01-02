// Entry point of the bundle and of the native build: the launcher in its pane, its detached jobs, and the Startup command.
import { homedir } from "node:os"
import { resolve } from "node:path"
import { runApp } from "tui"
import { USAGE, parseArgs } from "./app/args.ts"
import type { LauncherArgs } from "./app/args.ts"
import { createContext, toolPath } from "./app/context.ts"
import { createController } from "./app/controller.ts"
import { cueOf, readVersion } from "./app/version.ts"
import { runJob } from "./jobs/registry.ts"
import { runStartup } from "./startup/main.ts"
import { showCue } from "./ui/frame.ts"
import { createMessage } from "./ui/message.ts"
import { cancelAtInputEnd } from "./ui/wait.ts"

// An Esc is the start of another key if a byte follows this soon.
const keyDelays = { escapeDelay: 50 }
const mouse = { motion: false }

const NATIVE = process.argv[0] === "scriptc" // it sets that in the native build
/** What runs this program again: a runtime with the bundle, or the native build. */
const ITSELF = NATIVE ? [process.execPath] : [process.execPath, process.argv[1]!]
/** The plugin's directory: both builds are in its dist/. */
const ROOT = resolve(ITSELF.at(-1)!, "../..")

async function main(argv: string[]): Promise<void> {
  const command = parseArgs(argv)
  switch (command.kind) {
    case "help":
      process.stdout.write(USAGE)
      break
    case "version":
      process.stdout.write(versionText())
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

const checkedOut = () => readVersion(ROOT, process.env.HOME || homedir())

/** Which launcher this is. Without Git's files, that's only its build and where it is. */
function versionText(): string {
  const version = checkedOut()
  const name = ["sesessionist", version?.branch, version?.commit].filter((part) => part !== undefined).join(" ")
  return `${name}, ${NATIVE ? "native build" : "bundle"}\n${ROOT}\n`
}

async function runLauncher(args: LauncherArgs): Promise<number> {
  showCue(cueOf(checkedOut()))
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
