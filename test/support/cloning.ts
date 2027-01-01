// A scratch home and "GitHub", for the tests of src/clone/repository.ts (test/unit/clone-repository*). GitHub's addresses
// reach only a local bare repository, through a transport that logs each contact. Git is allowed no other protocol than it
// and local files, so an address that isn't rewritten is refused, not contacted.
import type { TestContext } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { inspectDestination, prepareClone } from "../../src/clone/repository.ts"
import { Refusal } from "../../src/git/run.ts"
import { ScratchGit, waitFor } from "./git-fixture.ts"

export const ID = "acme/widget"
export const SSH = "git@github.com:acme/widget.git"
export const HTTPS = "https://github.com/acme/widget.git"
export const WAYS = [["the native rename", {}], ["the fallback", { perl: "/nonexistent/perl" }]] as const
export const MACOS_ONLY = { skip: process.platform !== "darwin" && "the native rename is macOS's" }

const onGitHub = ScratchGit.template((scratch) => {
  scratch.env.GIT_SSH_COMMAND = "/usr/bin/false"
  const seed = scratch.init("seed")
  scratch.commit(seed, "seed", { "readme": "hello\n" })
  const remote = scratch.path("remote.git")
  scratch.git("clone", "-q", "--bare", "--", seed, remote)
  const origin = scratch.hostedOrigin(remote, SSH, HTTPS)
  const code = join(scratch.home, "code")
  mkdirSync(code)
  return { seed, remote, origin, code, destination: join(code, "widget") }
})

/** A scratch home with ~/code, and acme/widget on "GitHub" with one commit on main. */
export function setUp(t: TestContext) {
  const at = onGitHub(t)
  const { scratch, seed, origin, code, destination } = at
  scratch.install(t)

  /** A bare repository at path whose origin is url. */
  const bareAt = (path: string, url: string) => {
    scratch.git("clone", "-q", "--bare", "--", seed, path)
    scratch.git("-C", path, "config", "remote.origin.url", url)
    return path
  }
  const inspect = (path: string, identity = ID) => inspectDestination(identity, path, scratch.home)
  /** Inspection refuses path with message, changes nothing beside it and contacts nobody. */
  const refused = async (message: string | RegExp, path = destination) => {
    const beside = readdirSync(code).sort()
    await assert.rejects(inspect(path), (error) => {
      assert.ok(error instanceof Refusal, String(error))
      if (typeof message === "string") assert.equal(error.message, message)
      else assert.match(error.message, message)
      return true
    })
    assert.deepEqual(readdirSync(code).sort(), beside)
    assert.deepEqual(origin.contacts(), [])
  }
  /** Start a clone and wait until its transport is held; returns its outcome and the transport's process. */
  const held = async (signal?: AbortSignal, options?: { perl?: string; pinnable?: boolean }) => {
    origin.mode("hold")
    const clone = prepareClone(ID, destination, signal, options)
    clone.catch(() => {})   // observed by the test later
    const transport = await waitFor("a held transport", () => origin.held())
    assert.ok(!existsSync(destination), "a partial clone was published")
    return { clone, transport }
  }
  /** A stand-in for perl (sh, without PATH); it runs the real one as /usr/bin/perl "$@". */
  const perl = (script: string) => ({ perl: scratch.command("fixture-perl", `${script}\n`) })
  /** The only staging directory there is. */
  const stageIn = (directory: string) => {
    const names = readdirSync(directory).filter((name) => name.startsWith(".rex-clone-"))
    assert.equal(names.length, 1)
    return join(directory, names[0]!)
  }
  /** Someone else's directory at path, shaped like a staging directory in use; returns a check that it's unchanged. */
  const foreignAt = (path: string) => {
    mkdirSync(join(path, "container"), { recursive: true })
    bareAt(join(path, "container/.bare"), "git@github.com:others/widget.git")
    writeFileSync(join(path, "work"), "keep")
    const state = () => (readdirSync(path, { recursive: true }) as string[]).sort().map((name) => {
      const info = lstatSync(join(path, name))
      return [name, info.ino, info.isFile() ? readFileSync(join(path, name), "base64") : ""]
    })
    const before = state()
    return () => assert.deepEqual(state(), before, "another's directory was changed")
  }
  return { ...at, bareAt, inspect, refused, held, perl, stageIn, foreignAt }
}

/** Import the module in a process of its own, start a clone, and end as the terminal library does on SIGTERM. */
export function cloningApp(scratch: ScratchGit, destination: string) {
  const module = pathToFileURL(join(import.meta.dirname, "../../src/clone/repository.ts")).href
  const script = `process.on("SIGTERM", () => process.exit(143))
    const { prepareClone } = await import(${JSON.stringify(module)})
    await prepareClone(${JSON.stringify(ID)}, ${JSON.stringify(destination)})`
  const app = spawn(process.execPath, ["--input-type=module", "-e", script],
    { env: scratch.env, stdio: ["ignore", "ignore", "pipe"] })
  scratch.beforeRemoval(() => app.kill("SIGKILL"))
  let stderr = ""
  app.stderr.setEncoding("utf8").on("data", (chunk: string) => { stderr += chunk })
  const ended = new Promise<{ code: number | null; stderr: string }>((resolve) => {
    app.on("close", (code) => resolve({ code, stderr }))
  })
  return { app, ended }
}
