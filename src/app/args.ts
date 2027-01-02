// The command line: what the Lua action, a detached job and the Startup command pass.

export const USAGE = `Usage: sesessionist --client ID --host-session ID [--return-block ID] --definitions JSON
                        [--server ENDPOINT] [--startup [--notify-socket PATH]]
       sesessionist startup

SE/SESSION/IST, a session launcher for Rex. The Rex action
sesessionist opens it in a floating pane; it is not meant to be run by hand.

Options:
  --server ENDPOINT     the local Rex server, unix:PATH (default: $REX_SERVER)
  --client ID           the Rex client that every request is made as (rex -C ID)
  --host-session ID     the session the launcher pane belongs to
  --return-block ID     the block to focus again when the launcher is dismissed
  --definitions JSON    the presets and projects, as the Lua action validated them
  --startup             opened by the Startup command
  --notify-socket PATH  where to report a switch to another session (with --startup)
  -h, --help            show this help and exit
  --version             show the version, the build and the plugin's directory, and exit
`

export interface LauncherArgs {
  /** The server's address, unchecked. Without it, REX_SERVER names the server. */
  server?: string
  client: string
  hostSession: string
  returnBlock?: string
  /** JSON text; see src/definitions.ts. */
  definitions: string
  startup?: { notifySocket?: string }
}

export type Command =
  | { kind: "launcher"; args: LauncherArgs }
  | { kind: "job"; job: string; payloadPath: string }
  | { kind: "startup"; argv: string[] }
  | { kind: "help" }
  | { kind: "version" }
  | { kind: "refused"; message: string }

const INCOMPLETE = "Open the launcher from the Rex app to supply its client, definitions and session."
const UNKNOWN = "Unknown launcher entry. Close this pane and reopen the launcher."

/** The options that take a value. */
const VALUED = ["--server", "--client", "--host-session", "--return-block", "--definitions", "--notify-socket"]

const refused = (message: string): Command => ({ kind: "refused", message })

export function parseArgs(argv: readonly string[]): Command {
  if (argv[0] === "startup") return { kind: "startup", argv: argv.slice(1) }
  if (argv[0] === "job") {
    const [, job, payloadPath, ...rest] = argv
    if (!job || !payloadPath || rest.length > 0) return refused(UNKNOWN)
    return { kind: "job", job, payloadPath }
  }

  const values = new Map<string, string>()
  let startup = false
  // Read in order, because a value can look like an option.
  for (let at = 0; at < argv.length; at++) {
    const option = argv[at]!
    if (option === "--help" || option === "-h") return { kind: "help" }
    if (option === "--version") return { kind: "version" }
    if (option === "--startup") {
      startup = true
      continue
    }
    if (!VALUED.includes(option)) return refused(UNKNOWN)
    const value = argv[++at]
    if (value === undefined || values.has(option)) return refused(UNKNOWN)
    values.set(option, value)
  }

  const server = values.get("--server")
  const client = values.get("--client")
  const hostSession = values.get("--host-session")
  const definitions = values.get("--definitions")
  const returnBlock = values.get("--return-block")
  const notifySocket = values.get("--notify-socket")
  if (!client || !definitions || !hostSession || !/^session:./s.test(hostSession)) return refused(INCOMPLETE)
  if (returnBlock !== undefined && !/^block:./s.test(returnBlock)) return refused(UNKNOWN)
  if (notifySocket !== undefined && (!startup || notifySocket === "")) return refused(UNKNOWN)
  return {
    kind: "launcher",
    args: {
      client, hostSession, definitions,
      ...(server !== undefined && { server }),
      ...(returnBlock !== undefined && { returnBlock }),
      ...(startup && { startup: notifySocket === undefined ? {} : { notifySocket } }),
    },
  }
}
