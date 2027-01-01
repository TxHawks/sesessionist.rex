// Scratch Git repositories for tests.
//
// A ScratchGit owns one tree under the system temp directory and the environment every Git process in it
// runs with: no system or global Git configuration, a private HOME, a fixture identity, and only the local
// file protocol. Nothing is inherited from the runner except the location of the Git binary, so the user's
// repositories, credentials and configuration are out of reach, and so is the network.
//
//   const scratch = ScratchGit.create(t)   // t: the node:test context; the tree is removed afterwards
//   scratch.install(t)                     // scratch.env becomes process.env, for code under test that reads it
//   const bare = scratch.bareContainer("atlas")                // atlas/.bare and atlas/.git ("gitdir: ./.bare")
//   const review = scratch.addCheckout(bare, "review", "review")          // an unborn branch
//   const commit = scratch.commit(review, "first", { "a.txt": "a\n" })
//   const next = scratch.addCheckout(bare, "next", "next", { start: commit })
//   const hosted = scratch.hostedOrigin(bare, "git@github.com:acme/widget.git")   // logs; can fail or hang
//
// A file whose tests begin with the same repositories builds them once, and gives each test a copy, which starts no Git:
//
//   const withSeed = ScratchGit.template((scratch) => ({ seed: scratch.init("seed"), clock: 0 }))   // at the top level
//   const { scratch, seed } = withSeed(t)   // like create(t); seed is the copy's
//
// Paths given to its methods are relative to the scratch root, or absolute ones in it, and are returned absolute. A path
// that leaves the root, by "..", an absolute part or a symlink, throws before it is used. So does one whose symlinks lead
// to a place that can't be told for certain. The arguments of git() and run() are passed on as they are.
import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import type { SpawnSyncReturns } from "node:child_process"
import {
  accessSync, appendFileSync, constants, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, dirname, join, resolve } from "node:path"
import { after } from "node:test"
import { writeProgram } from "./stand-in.ts"
import { copyTree } from "./tree-copy.ts"

/** The part of node:test's TestContext (and of a `describe` block's hooks) that fixtures need. */
export interface Cleanup { after(fn: () => void): void }

export interface RunOptions { cwd?: string; input?: string; check?: boolean; timeoutMs?: number }

const HANG_MS = 20_000   // a hang detector, never a speed check
const MAX_LINKS = 32     // in one path, as on macOS; Linux follows 40
const LOCAL_PROTOCOLS = "file"
const FIXTURE_PROTOCOLS = "ext:file"   // plus the fixture transports' ext:: commands

let realGit: string | undefined

/** The Git binary. On macOS, /usr/bin/git is a stub that starts xcrun first; prefer what it would run. */
export function resolveGit(): string {
  if (realGit) return realGit
  const candidates = (process.env.PATH ?? "").split(delimiter).filter((dir) => dir.startsWith("/"))
    .map((dir) => join(dir, "git")).filter((path) => path !== "/usr/bin/git" || process.platform !== "darwin")
  if (process.platform === "darwin") {
    const found = spawnSync("/usr/bin/xcrun", ["--find", "git"], { encoding: "utf8", timeout: HANG_MS })
    if (found.status === 0) candidates.push(found.stdout.trim())
  }
  for (const path of candidates) {
    try {
      accessSync(path, constants.X_OK)
      return realGit = path
    } catch {
      // Not here.
    }
  }
  throw new Error(`No git on PATH=${process.env.PATH}`)
}

// Logs its argument, then follows $TMPDIR/transport-mode: "serve" (or absent) serves the repository, "fail"
// refuses, "hold" waits. Empty waits too: the file is being rewritten. Each held poll touches transport-held. A
// contact that a killed test left held gives up after 1800 polls, at least 90 seconds.
const HOSTED_TRANSPORT = `printf '%s\\n' "$1" >>"$TMPDIR/transport.log"
held=0
while [ $((held += 1)) -le 1800 ]; do
	mode=serve
	[ ! -e "$TMPDIR/transport-mode" ] || mode=$(cat "$TMPDIR/transport-mode")
	case $mode in
	fail) echo 'fixture authentication refused' >&2; exit 1 ;;
	hold | '') echo $$ >"$TMPDIR/transport-held"; sleep 0.05 ;;
	*) exec git upload-pack "$2" ;;
	esac
done
echo 'fixture transport held for too long' >&2
exit 1
`

/** The one whose environment is this process's, and what that was without any. */
let installed: ScratchGit | undefined
let original: NodeJS.ProcessEnv = {}

/** Give this process exactly these environment variables. */
function replaceVariables(env: NodeJS.ProcessEnv): void {
  for (const name of Object.keys(process.env)) if (env[name] === undefined) delete process.env[name]
  for (const [name, value] of Object.entries(env)) if (value !== undefined) process.env[name] = value
}

export class ScratchGit {
  readonly root: string
  readonly home: string
  readonly bin: string        // tool wrappers and fixture transports, first on PATH
  env: NodeJS.ProcessEnv
  #removal: (() => void)[] = []

  /** Use root, an existing empty directory under the system temp directory. */
  constructor(root: string) {
    this.root = realpathSync(root)
    // Every repository a test touches must be a scratch one.
    const allowed = [tmpdir(), "/tmp"].map((dir) => realpathSync(dir) + "/")
    assert.ok(allowed.some((dir) => this.root.startsWith(dir)), `not a temp directory: ${this.root}`)
    this.home = join(this.root, "home")
    this.bin = join(this.root, "bin")
    const toolchain = join(this.root, "toolchain")
    for (const dir of [this.home, this.bin, toolchain]) mkdirSync(dir)
    symlinkSync(resolveGit(), join(toolchain, "git"))
    this.env = {
      PATH: [this.bin, toolchain, "/usr/bin", "/bin"].join(delimiter),
      HOME: this.home,
      TMPDIR: this.root,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_ATTR_NOSYSTEM: "1",
      GIT_TEMPLATE_DIR: "",
      GIT_ALLOW_PROTOCOL: LOCAL_PROTOCOLS,
      GIT_AUTHOR_NAME: "Fixture", GIT_AUTHOR_EMAIL: "fixture@example.test",
      GIT_COMMITTER_NAME: "Fixture", GIT_COMMITTER_EMAIL: "fixture@example.test",
    }
  }

  /** A ScratchGit in a new tree that is removed when t ends. */
  static create(t: Cleanup): ScratchGit {
    const root = mkdtempSync(join(tmpdir(), "sst-git-"))
    const scratch = new ScratchGit(root)
    t.after(() => {
      try {
        for (const undo of scratch.#removal.reverse()) undo()
      } finally {
        rmSync(root, { recursive: true, force: true, maxRetries: 5 })
      }
    })
    return scratch
  }

  /**
   * Build a tree once, at the first use, and give each test a copy of it. Call it at the top level of the test file.
   * What `build` returns is given to each test with the paths of its own copy, so it can only be data and HostedOrigins:
   * a function would still know the template. A test about how such a tree comes to be builds its own.
   */
  static template<T extends object>(build: (scratch: ScratchGit) => T): (t: Cleanup) => T & { scratch: ScratchGit } {
    let template: { scratch: ScratchGit; made: T } | undefined
    const trees: string[] = []
    after(() => { for (const root of trees) rmSync(root, { recursive: true, force: true, maxRetries: 5 }) })
    return (t) => {
      if (!template) {
        trees.push(mkdtempSync(join(tmpdir(), "sst-git-")))
        const scratch = new ScratchGit(trees.at(-1)!)
        template = { scratch, made: build(scratch) }
      }
      const scratch = ScratchGit.create(t)
      rmSync(scratch.root, { recursive: true })
      const moved = copyTree(template.scratch.root, scratch.root)
      const own = (value: unknown): unknown => {
        if (typeof value === "string") return moved(value)
        if (value instanceof HostedOrigin) return new HostedOrigin(scratch, value.addresses)
        if (Array.isArray(value)) return value.map(own)
        assert.ok(typeof value !== "function", "a template's function would work on the template")
        if (typeof value !== "object" || value === null) return value
        assert.equal(Object.getPrototypeOf(value), Object.prototype, "a template returns plain data")
        return Object.fromEntries(Object.entries(value).map(([name, part]) => [name, own(part)]))
      }
      scratch.env = own(template.scratch.env) as NodeJS.ProcessEnv
      return { ...own(template.made) as T, scratch }
    }
  }

  /** Run undo (stop a process, restore a mode) before the tree is removed, even when the test fails. */
  beforeRemoval(undo: () => void): void {
    this.#removal.push(undo)
  }

  /**
   * Make the scratch environment this process's whole environment until t ends. Later changes to env apply too.
   * process.env stays the same object, as Node 24 starts programs with the original one's variables whatever replaces it.
   */
  install(t: Cleanup): void {
    if (installed) installed.env = { ...process.env } // a test can install one after another
    else original = { ...process.env }
    replaceVariables(this.env)
    this.env = process.env
    installed = this
    t.after(() => {
      if (installed !== this) return
      this.env = { ...process.env }
      replaceVariables(original)
      installed = undefined
    })
  }

  /** The absolute path of parts, which must be in the scratch tree, both as written and with its symlinks followed. */
  path(...parts: string[]): string {
    const path = resolve(this.root, ...parts)
    for (const place of [path, physical(path)]) {
      assert.ok(place === this.root || place.startsWith(this.root + "/"), `outside the scratch root ${this.root}: ${place}`)
    }
    return path
  }

  /** Run argv in the scratch environment, by default from the scratch root. Throws on failure unless check is false. */
  run(argv: string[], opts: RunOptions = {}): SpawnSyncReturns<string> {
    const done = spawnSync(argv[0]!, argv.slice(1), {
      cwd: opts.cwd ? this.path(opts.cwd) : this.root,
      env: this.env,
      input: opts.input ?? "",
      encoding: "utf8",
      timeout: opts.timeoutMs ?? HANG_MS,
      maxBuffer: 64 * 1024 * 1024,
    })
    if (done.error) throw done.error
    if (opts.check !== false) assert.equal(done.status, 0, `${argv.join(" ")}\n${done.stderr}`)
    return done
  }

  /**
   * The real Git, never an intercepted one; returns its stdout. It doesn't look for maintenance to do after a commit or a
   * fetch, which takes two more processes. The Git of the code under test does, as nothing is configured.
   */
  git(...args: string[]): string {
    return this.run([resolveGit(), "-c", "maintenance.auto=false", ...args]).stdout
  }

  /** Write files ({relative path: text}) under directory. */
  write(directory: string, files: Record<string, string>): void {
    for (const [name, text] of Object.entries(files)) {
      const path = this.path(directory, name)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, text)
    }
  }

  // --- Repositories and checkouts ---

  /** Create a repository whose initial branch is main; returns its path. */
  init(path: string, opts: { bare?: boolean } = {}): string {
    this.git("init", "-q", ...(opts.bare ? ["--bare"] : []), "-b", "main", this.path(path))
    return this.path(path)
  }

  /** Create directory source holding a bare repository (.bare) and a .git file naming it. Returns the bare repository. */
  bareContainer(source: string): string {
    mkdirSync(this.path(source), { recursive: true })
    const bare = this.init(join(source, ".bare"), { bare: true })
    writeFileSync(this.path(source, ".git"), "gitdir: ./.bare\n")
    return bare
  }

  /** The same with a bare clone of address and origin's usual fetch mapping: what Clone repo publishes. */
  clonedContainer(source: string, address: string): string {
    mkdirSync(this.path(source), { recursive: true })
    const bare = this.path(source, ".bare")
    this.git("clone", "-q", "--bare", "--", address, bare)
    writeFileSync(this.path(source, ".git"), "gitdir: ./.bare\n")
    this.git("-C", bare, "config", "remote.origin.fetch", "+refs/heads/*:refs/remotes/origin/*")
    return bare
  }

  worktree(bare: string, ...args: string[]): string {
    return this.git("--git-dir=" + this.path(bare), "worktree", ...args)
  }

  /** Register checkout path on a new branch, unborn unless start names a commit; returns the checkout's path. */
  addCheckout(bare: string, path: string, branch: string, opts: { start?: string } = {}): string {
    const checkout = this.path(path)
    if (opts.start === undefined) this.worktree(bare, "add", "-q", "--orphan", "-b", branch, checkout)
    else this.worktree(bare, "add", "-q", "-b", branch, checkout, opts.start)
    return checkout
  }

  detachedCheckout(bare: string, path: string, start: string): string {
    this.worktree(bare, "add", "-q", "--detach", this.path(path), start)
    return this.path(path)
  }

  /** Write and commit files, or an empty commit without them; returns the new commit. */
  commit(checkout: string, message: string, files: Record<string, string> = {}): string {
    const directory = this.path(checkout)
    this.write(checkout, files)
    const names = Object.keys(files)
    if (names.length > 0) this.git("-C", directory, "add", "--", ...names)
    this.git("-C", directory, "commit", "-q", "--allow-empty", "-m", message)
    return this.git("-C", directory, "rev-parse", "HEAD").trim()
  }

  // --- Environment ---

  /** Set a global Git option, in a file of the scratch HOME. */
  configureGlobally(key: string, value: string): void {
    this.env.GIT_CONFIG_GLOBAL = join(this.home, ".gitconfig")
    this.git("config", "--global", "--add", key, value)
  }

  /** Serve repo, a local repository, at each hosted address through a transport that logs and can be controlled. */
  hostedOrigin(repo: string, ...addresses: string[]): HostedOrigin {
    this.command("fixture-hosted", HOSTED_TRANSPORT)
    // Exactly these protocols: without ext:: a no-contact check would prove nothing, and more could reach a network.
    this.env.GIT_ALLOW_PROTOCOL = FIXTURE_PROTOCOLS
    const hosted = new HostedOrigin(this, addresses)
    appendFileSync(hosted.log, "")
    for (const address of addresses) {
      this.configureGlobally(`url.ext::fixture-hosted ${address} ${this.path(repo).replace(/[% ]/g, "%$&")}.insteadOf`, address)
    }
    return hosted
  }

  /** Install script (sh) as command name, first on PATH. It's a stand-in: see writeProgram. */
  command(name: string, script: string): string {
    const path = join(this.bin, name)
    assert.equal(dirname(path), this.bin, `not a command name: ${name}`)
    return writeProgram(path, script)
  }

  /** Run script (sh) for every git the code under test starts; it runs the real Git as "$real_git". */
  interceptGit(script: string): void {
    this.command("git", `real_git='${resolveGit().replaceAll("'", "'\\''")}'\n${script}\n`)
  }

  /** Record every git the code under test starts, one line of arguments each; returns a reader of the lines. */
  recordGit(): () => string[] {
    const log = this.path("git.log")
    writeFileSync(log, "")
    this.interceptGit(`printf '%s\\n' "$*" >>'${log}'\nexec "$real_git" "$@"`)
    return () => readFileSync(log, "utf8").split("\n").filter(Boolean)
  }
}

/**
 * Where path, absolute and without "..", leads once its symlinks are followed: part by part, as the kernel does, so a
 * ".." in a link's target leaves the directory that the parts before it really lead to. The end may not exist yet.
 * Throws if the answer isn't certain: a part can't be looked up, links go in circles, or a ".." follows what isn't a
 * directory (yet).
 */
function physical(path: string): string {
  const parts = path.split("/")
  let place = "/"
  let directory = true   // whether place is one now
  let links = 0
  for (let part = parts.shift(); part !== undefined; part = parts.shift()) {
    if (part === "" || part === ".") continue
    if (part === "..") {
      assert.ok(directory, `can't tell where ${path} leads: ".." after ${place}, which is no directory`)
      place = dirname(place)
      continue
    }
    const next = join(place, part)
    const found = lstatSync(next, { throwIfNoEntry: false })   // undefined for ENOENT only
    if (found?.isSymbolicLink()) {
      assert.ok(++links <= MAX_LINKS, `can't tell where ${path} leads: too many symlinks`)
      const target = readlinkSync(next)
      if (target.startsWith("/")) place = "/"
      parts.unshift(...target.split("/"))
    } else {
      place = next
      directory = found?.isDirectory() ?? false
    }
  }
  return place
}

/** The controls of ScratchGit.hostedOrigin's transport. One per scratch tree. */
export class HostedOrigin {
  readonly addresses: string[]
  readonly log: string
  #scratch: ScratchGit

  constructor(scratch: ScratchGit, addresses: string[]) {
    this.#scratch = scratch
    this.addresses = addresses
    this.log = scratch.path("transport.log")
  }

  /** The address of each contact so far. */
  contacts(): string[] {
    return readFileSync(this.log, "utf8").split("\n").filter(Boolean)
  }

  /** "serve", "fail" (refuse) or "hold" (wait until the mode changes); applies to held contacts too. */
  mode(mode: "serve" | "fail" | "hold"): void {
    writeFileSync(this.#scratch.path("transport-mode"), mode)
  }

  /** The process ID of a held contact, or undefined if none has been held. */
  held(): number | undefined {
    const path = this.#scratch.path("transport-held")
    const pid = existsSync(path) ? Number(readFileSync(path, "utf8")) : 0
    return pid || undefined   // empty while being rewritten
  }
}

/** Wait until check returns something other than undefined or false. */
export async function waitFor<T>(what: string, check: () => T | undefined | false): Promise<T> {
  const deadline = Date.now() + HANG_MS
  for (;;) {
    const value = check()
    if (value !== undefined && value !== false) return value
    assert.ok(Date.now() < deadline, `Timed out waiting for ${what}`)
    await new Promise((resume) => setTimeout(resume, 20))
  }
}

export function isRunning(pid: number): boolean {
  try {
    // A killed process whose parent hasn't reaped it is still signalable; ask ps for its state.
    process.kill(pid, 0)
    return !/^Z/.test(execFileSync("/bin/ps", ["-o", "state=", "-p", String(pid)], { encoding: "utf8" }).trim())
  } catch {
    return false
  }
}

/** Kill a process, or with a negative ID its group. It may have ended by itself, also just now. */
export function kill(pid: number): void {
  try {
    process.kill(pid, "SIGKILL")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error
  }
}
