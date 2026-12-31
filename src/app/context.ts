// What the launcher knows before its first screen: tools, server, definitions and state paths (A29, A30).
import { homedir } from "node:os"
import { parseDefinitionsJson } from "../definitions.ts"
import { privateDirectory } from "../launch/lock.ts"
import { checkServer } from "../rex/client.ts"
import { defaultStatePath } from "../state/document.ts"
import type { AppContext } from "./api.ts"
import type { LauncherArgs } from "./args.ts"

/**
 * The PATH to search for rex, git and zoxide. A server started by the macOS app may not have Homebrew on its PATH;
 * the server's own entries stay first (A30). SESESSIONIST_PATH replaces it all.
 */
export function toolPath(env: NodeJS.ProcessEnv): string {
  return env.SESESSIONIST_PATH || `${env.PATH || "/usr/bin:/bin"}:/opt/homebrew/bin:/usr/local/bin`
}

/**
 * `env` is process.env, whose PATH must already be toolPath's: the helpers that start a tool read it there.
 * `argv0` runs this program again, for detached jobs.
 *
 * The server is `--server`, else REX_SERVER, which not every Rex server sets in its panes (A29). The one in use is put
 * back into `env` as REX_SERVER, for the tools and jobs that inherit it.
 */
export function createContext(args: LauncherArgs, env: NodeJS.ProcessEnv, argv0: string[]):
  { ok: true; context: AppContext } | { ok: false; lines: string[] } {
  const checked = checkServer(args.server ?? env.REX_SERVER)
  if (!checked.ok) return { ok: false, lines: [checked.message] }
  let definitions
  try {
    definitions = parseDefinitionsJson(args.definitions)
  } catch (error) {
    return { ok: false, lines: ["Couldn't read the opening definitions.", (error as Error).message] }
  }
  env.REX_SERVER = checked.server
  return {
    ok: true,
    context: {
      env,
      home: env.HOME || homedir(),
      rex: { server: checked.server, client: args.client, bin: "rex" },
      definitions,
      state: { path: defaultStatePath(env) },
      // It must outlive the launcher: a job may still be writing its result there.
      jobs: { dir: privateDirectory(env), argv0 },
      hostSession: args.hostSession,
      ...(args.returnBlock !== undefined && { returnBlock: args.returnBlock }),
      ...(env.REX_BLOCK !== undefined && env.REX_BLOCK !== "" && { launcherBlock: env.REX_BLOCK }),
      ...(args.startup !== undefined && { startup: args.startup }),
    },
  }
}
