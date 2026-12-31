// The `startup` subcommand, run by bin/sesessionist-startup in a terminal
// that Rex has just started (B44-B51). That script decides whether to run this
// and always ends as the user's shell; this offers the launcher in between.
import { rexServerArgv, checkServer, runArgv } from "../rex/client.ts"
import { ignoringInterrupts, starterIsIdle, terminalSize } from "./input.ts"
import { createReceiptListener } from "./receipt.ts"
import type { ReceiptListener } from "./receipt.ts"
import { offerLauncher } from "./session.ts"

/**
 * Offer the launcher if this terminal is a quiet, sole home terminal, and wait
 * for it. Resolves to the exit status: 0 when the shell can follow at once (also
 * when nothing was offered), 1 after printing a message the user should read
 * first. It takes no arguments and ignores any.
 *
 * rex inherits process.env, from which the script has removed REX_CLIENT.
 * Nothing may read stdin: what the user has typed belongs to their shell.
 */
export async function runStartup(_argv: string[], env: NodeJS.ProcessEnv): Promise<number> {
  // Ctrl-C here must not abandon an open launcher. Stays until the process ends.
  process.on("SIGINT", () => {})
  try {
    const checked = checkServer(env.REX_SERVER)
    if (!checked.ok) throw new Error(checked.message)
    if (!env.REX_BLOCK) throw new Error("REX_BLOCK must name the starter pane.")
    const { server } = checked
    await offerLauncher(env.REX_BLOCK, {
      async rex(args) {
        const result = await runArgv(ignoringInterrupts(rexServerArgv({ server, bin: "rex" }, args)))
        process.stderr.write(result.stderr) // Rex's own reason, before ours
        return result
      },
      size: terminalSize,
      starterIsIdle,
      listen,
      warn: say,
    })
    return 0
  } catch (error) {
    say(error instanceof Error ? error.message : String(error))
    return 1
  }
}

const say = (message: string) => void process.stderr.write(`SE/SESSION/IST: ${message}\n`)

async function listen(): Promise<ReceiptListener> {
  const listener = await createReceiptListener("/tmp") // short: socket paths have a limit
  // Closing the pane mustn't leave the socket's directory behind. It can send
  // SIGHUP more than once, so keep handling it until the directory is gone.
  for (const signal of ["SIGHUP", "SIGTERM"] as const) {
    const end = () => {
      listener.close()
      process.off(signal, end)
      process.kill(process.pid, signal)
    }
    process.on(signal, end)
  }
  return listener
}
