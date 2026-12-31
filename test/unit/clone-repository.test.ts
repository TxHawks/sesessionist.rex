// Clone repo's repository preparation (src/clone/repository.ts) with the real Git and scratch repositories.
// Covers B24 (addresses), B26 (destination inspection), B27's recheck of the repository, B28 (clone without hooks,
// publication without replacing anything (D6), failure, cancellation, cleanup of what is ours only) and the part of
// B33 that is Git's.
// Branch listing and refresh are W2b's. GitHub's addresses reach only a local bare repository, through a transport
// that logs each contact. Git is allowed no other protocol than it and local files, so an address that isn't
// rewritten is refused, not contacted. Publication has two ways (see the module's header). Off macOS both variants
// of a test take the fallback.
import { test } from "node:test"
import type { TestContext } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import fs, {
  chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync,
  symlinkSync, writeFileSync,
} from "node:fs"
import { syncBuiltinESMExports } from "node:module"
import { basename, dirname, join } from "node:path"
import { pathToFileURL } from "node:url"
import { ORIGIN_FETCH, inspectDestination, parseAddress, prepareClone, verifiedBare } from "../../src/clone/repository.ts"
import { Refusal } from "../../src/git/run.ts"
import { ScratchGit, isRunning, waitFor } from "../support/git-fixture.ts"

const ID = "acme/widget"
const SSH = "git@github.com:acme/widget.git"
const HTTPS = "https://github.com/acme/widget.git"
const WAYS = [["the native rename", {}], ["the fallback", { perl: "/nonexistent/perl" }]] as const
const MACOS_ONLY = { skip: process.platform !== "darwin" && "the native rename is macOS's" }

/** A scratch home with ~/code, and acme/widget on "GitHub" with one commit on main. */
function setUp(t: TestContext) {
  const scratch = ScratchGit.create(t)
  scratch.env.GIT_SSH_COMMAND = "/usr/bin/false"
  scratch.install(t)
  const seed = scratch.init("seed")
  scratch.commit(seed, "seed", { "readme": "hello\n" })
  const remote = scratch.path("remote.git")
  scratch.git("clone", "-q", "--bare", "--", seed, remote)
  const origin = scratch.hostedOrigin(remote, SSH, HTTPS)
  const code = join(scratch.home, "code")
  mkdirSync(code)
  const destination = join(code, "widget")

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
  const perl = (script: string) => ({ perl: scratch.command("fixture-perl", `#!/bin/sh\n${script}\n`) })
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
  return { scratch, seed, remote, origin, code, destination, bareAt, inspect, refused, held, perl, stageIn, foreignAt }
}

/** Import the module in a process of its own, start a clone, and end as the terminal library does on SIGTERM. */
function cloningApp(scratch: ScratchGit, destination: string) {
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

/** Run swap on each new staging directory in code once mkdtemp has made it, before it's opened by its name. */
function beforeOpening(t: TestContext, code: string, swap: (stage: string) => void): void {
  const make = fs.mkdtempSync
  const mocked = t.mock.method(fs, "mkdtempSync", (prefix: string) => {
    const made = make(prefix)
    if (basename(prefix) === ".rex-clone-") swap(join(code, basename(made)))
    return made
  })
  syncBuiltinESMExports()   // for the module's named import
  t.after(() => {
    mocked.mock.restore()
    syncBuiltinESMExports()
  })
}

test("each address form gives the identity, the SSH address and ~/code/REPO", () => {
  const widget = { identity: ID, ssh: SSH, destination: "/home/me/code/widget" }
  for (const input of [
    "acme/widget", "  acme/widget.git\n", "acme/widget/", "acme/widget.git/",
    HTTPS, "https://github.com/acme/widget", "https://github.com:443/acme/widget", "HTTPS://GitHub.com/acme/widget",
    "ssh://git@github.com/acme/widget.git", "ssh://git@github.com:22/acme/widget",
    SSH, "git@github.com:acme/widget", "git@GITHUB.com:acme/widget",
  ]) assert.deepEqual(parseAddress(input, "/home/me"), widget, input)
  for (const repo of ["My.Repo_2-x", "widget.GIT"]) {   // the suffix is .git, in lower case
    assert.deepEqual(parseAddress(`Ac-me_1/${repo}.git`, "/home/me"),
      { identity: `Ac-me_1/${repo}`, ssh: `git@github.com:Ac-me_1/${repo}.git`, destination: `/home/me/code/${repo}` })
  }
  assert.equal(parseAddress("acme/widget.GIT", "/home/me").identity, "acme/widget.GIT")
})

test("anything else is refused as an address", () => {
  for (const input of [
    "", "widget", "acme/", "/widget", "acme/widget/tree/main", "acme//widget",
    "https://other.invalid/acme/widget", "https://github.com.other.invalid/acme/widget",
    "https://githubXcom/acme/widget", "ssh://git@github.com:2222/acme/widget", "http://github.com/acme/widget",
    "https://me:secret@github.com/acme/widget", "https://github.com:8443/acme/widget", "ssh://github.com/acme/widget",
    "other@github.com:acme/widget", "github.com/acme/widget", "https://github.com/acme/widget?tab=readme",
    "acme/.", "acme/..", "acme/.git", "acme/.GIT", "acme/..git", "-acme/widget", "acme/wid get", "acme/widget\nx", "acme/wídget",
    "https://gıthub.com/acme/widget", "--upload-pack=touch pwned", "ext::sh -c id",
  ]) {
    // "acme/..git" is a lone "." once its .git suffix is gone.
    assert.throws(() => parseAddress(input, "/home/me"),
      new Refusal("Enter a GitHub.com HTTPS or SSH clone address, or owner/repo."), JSON.stringify(input))
  }
})

test("a suggestion needs an absolute HOME", () => {
  assert.throws(() => parseAddress(ID, "me"), new Refusal("HOME is not an absolute path"))
})

test("a destination is resolved from HOME, and its parents need not exist", async (t) => {
  const { scratch, code, inspect, origin } = setUp(t)
  mkdirSync(scratch.path("elsewhere"))
  symlinkSync(scratch.path("elsewhere"), join(code, "link"))
  for (const [typed, source] of [
    ["~/code/widget", join(code, "widget")], ["${HOME}/code/widget//", join(code, "widget")],
    ["code//new/deep/widget", join(code, "new/deep/widget")], [scratch.path("widget"), scratch.path("widget")],
    ["~/code/link/widget", scratch.path("elsewhere/widget")], ["~/code/link/../widget", scratch.path("widget")],
    ["~/code/widget/.", join(code, "widget")], ["~/~/widget", join(scratch.home, "~/widget")],
  ] as const) assert.deepEqual(await inspect(typed), { source, action: "clone" }, typed)
  assert.deepEqual(readdirSync(code), ["link"], "inspection created something")
  await assert.rejects(inspect(""), new Refusal("Enter a directory."))
  await assert.rejects(inspectDestination(ID, "code/widget", "me"),
    new Refusal("Relative paths need an absolute layout base directory or HOME."))
  await assert.rejects(inspect("widget", "acme"), /^Refusal: Enter a GitHub/)
  assert.deepEqual(origin.contacts(), [])
})

test("an occupied destination that isn't a directory is refused, even a dangling symlink", async (t) => {
  const { code, destination, bareAt, refused } = setUp(t)
  const occupied = (path: string) => `Destination is occupied and is not a repository directory: ${path}`
  writeFileSync(destination, "keep")
  await refused(occupied(destination))
  await refused(`Destination parent is not a directory: ${destination}`, `${destination}//new/widget`)
  symlinkSync("nowhere", join(code, "dangling"))
  await refused(occupied(join(code, "dangling")), join(code, "dangling"))
  await refused(`Destination parent is not a directory: ${join(code, "dangling")}`, join(code, "dangling/widget"))
  symlinkSync(bareAt(join(code, "real"), SSH), join(code, "alias"))
  await refused(occupied(join(code, "alias")), join(code, "alias/"))
  assert.equal(readFileSync(destination, "utf8"), "keep")
})

test("an unrelated directory isn't adopted, even empty or inside a matching repository", async (t) => {
  const { scratch, code, destination, refused } = setUp(t)
  scratch.git("init", "-q", "-b", "main", code)
  scratch.git("-C", code, "config", "remote.origin.url", SSH)
  mkdirSync(destination)
  const message = `Destination is occupied and is not a bare repository: ${destination}`
  await refused(message)
  writeFileSync(join(destination, "work"), "keep")
  await refused(message)
  assert.deepEqual(readdirSync(destination), ["work"])
})

test("a matching checkout isn't converted", async (t) => {
  const { scratch, seed, destination, refused } = setUp(t)
  scratch.git("clone", "-q", "--", seed, destination)
  scratch.git("-C", destination, "config", "remote.origin.url", HTTPS)
  writeFileSync(join(destination, "uncommitted"), "keep")
  const status = scratch.git("-C", destination, "status", "--porcelain")
  await refused("Clone from GitHub needs a bare repository and won't convert this checkout. " +
    "Open the checkout from the folder screen instead.")
  assert.equal(scratch.git("-C", destination, "status", "--porcelain"), status)
  assert.match(status, /uncommitted/)
})

test("a bare repository with another, missing, ambiguous or foreign origin is refused unchanged", async (t) => {
  const { scratch, destination, bareAt, refused } = setUp(t)
  bareAt(destination, "git@github.com:others/widget.git")
  const config = (...args: string[]) => scratch.git("-C", destination, "config", ...args)
  const refusedUnchanged = async (message: string | RegExp) => {
    const before = readFileSync(join(destination, "config"))
    await refused(message)
    assert.deepEqual(readFileSync(join(destination, "config")), before)
  }
  await refusedUnchanged("Requested acme/widget, but the destination origin identifies others/widget.")

  config("remote.origin.url", SSH)
  config("--add", "remote.origin.url", "git@github.com:others/widget.git")
  await refusedUnchanged("Couldn't verify a single GitHub origin URL.")

  config("--unset-all", "remote.origin.url")
  config("remote.upstream.url", SSH)   // no fallback to another remote
  await refusedUnchanged(/^Couldn't verify the GitHub origin \(missing or unreadable\): /)

  // The shorthand isn't an address to Git, and a rewritten one isn't GitHub's.
  for (const url of [ID, "https://me:secret@github.com/acme/widget", "https://other.invalid/acme/widget", "https://github.com/acme"]) {
    config("--replace-all", "remote.origin.url", url)
    await refusedUnchanged("Couldn't verify origin as a GitHub.com HTTPS or SSH address.")   // no secret shown
  }
})

test("a matching bare repository or container is opened, without a contact or a change", async (t) => {
  const { scratch, code, destination, bareAt, inspect, origin } = setUp(t)
  const direct = bareAt(join(code, "direct.git"), HTTPS)
  mkdirSync(destination)
  const inner = bareAt(join(destination, ".bare"), "ssh://git@github.com/Acme/Widget")
  writeFileSync(join(destination, ".git"), "gitdir: ./.bare\n")
  for (const [source, common] of [[direct, direct], [destination, inner]] as const) {
    const before = readFileSync(join(common, "config"))
    assert.deepEqual(await inspect(source), { source, action: "open" })
    assert.deepEqual(await inspect(source, "ACME/widget"), { source, action: "open" })
    assert.equal(await verifiedBare(source, ID), common)
    assert.deepEqual(readFileSync(join(common, "config")), before)
  }
  symlinkSync(code, scratch.path("alias"))   // an ancestor's symlink is resolved
  assert.deepEqual(await inspect(scratch.path("alias/widget")), { source: destination, action: "open" })
  assert.deepEqual(origin.contacts(), [])
})

test("launching at an existing repository rechecks it each time", async (t) => {
  const { scratch, code, destination, bareAt } = setUp(t)
  bareAt(destination, SSH)
  await verifiedBare(destination, ID)
  scratch.git("-C", destination, "config", "remote.origin.url", "git@github.com:others/widget.git")
  await assert.rejects(verifiedBare(destination, ID),
    new Refusal("Requested acme/widget, but the destination origin identifies others/widget."))
  scratch.git("-C", destination, "config", "remote.origin.url", SSH)
  await verifiedBare(destination, ID)
  renameSync(destination, join(code, "moved"))
  await assert.rejects(verifiedBare(destination, ID), new Refusal(`Directory not found: ${destination}`))
  symlinkSync("moved", destination)
  await assert.rejects(verifiedBare(destination, ID), new Refusal(`Selected directory changed: ${destination}`))
})

for (const [way, options] of WAYS) test(`a new clone is a private bare container with GitHub's address and a fetch mapping (${way})`, async (t) => {
  const { scratch, remote, origin, code, inspect } = setUp(t)
  // The user's preferred remote name must not hide the origin that every later check reads.
  scratch.configureGlobally("clone.defaultRemoteName", "upstream")
  const leaf = `-my wídget $(touch pwned) '"\\ $0 @ARGV\n`   // for a shell and for perl
  const { source } = await inspect(`~/code/new/${leaf}`)
  const listeners = process.listenerCount("exit")
  await prepareClone(ID, source, undefined, options)
  assert.equal(process.listenerCount("exit"), listeners)
  assert.deepEqual(origin.contacts(), [SSH])
  assert.deepEqual(readdirSync(join(code, "new")), [leaf], "staging directory left behind")
  assert.deepEqual(readdirSync(source).sort(), [".bare", ".git"])
  assert.equal(readFileSync(join(source, ".git"), "utf8"), "gitdir: ./.bare\n")
  assert.equal(statSync(source).mode & 0o777, 0o700)

  const git = (...args: string[]) => scratch.git("-C", source, ...args).trim()
  assert.equal(git("rev-parse", "--is-bare-repository"), "true")
  assert.equal(git("config", "--local", "--get-all", "remote.origin.url"), SSH)
  assert.equal(git("config", "--local", "--default=no", "--get", "remote.origin.mirror"), "no")   // a push isn't a mirror's
  assert.equal(git("config", "--local", "--get-all", "remote.origin.fetch"), "+refs/heads/*:refs/remotes/origin/*")
  const tip = scratch.git("-C", remote, "rev-parse", "main").trim()
  assert.equal(git("rev-parse", "refs/heads/main"), tip)
  assert.deepEqual(git("worktree", "list", "--porcelain", "-z").split("\0").filter((line) => line.startsWith("worktree ")),
    [`worktree ${join(source, ".bare")}`])
  git("fetch", "-q", "origin")
  assert.equal(git("rev-parse", "refs/remotes/origin/main"), tip)
  assert.equal(ORIGIN_FETCH, git("config", "remote.origin.fetch"))

  assert.deepEqual(await inspect(source), { source, action: "open" })
})

test("a destination that is no longer free is refused before any contact", async (t) => {
  const { scratch, code, destination, bareAt, origin } = setUp(t)
  bareAt(destination, SSH)
  const changed = new Refusal("Destination changed; inspect it again before continuing.")
  await assert.rejects(prepareClone(ID, destination), changed)
  symlinkSync(code, scratch.path("alias"))
  await assert.rejects(prepareClone(ID, scratch.path("alias/new")), changed)   // not the inspected, canonical path
  assert.deepEqual(readdirSync(code), ["widget"])
  assert.deepEqual(origin.contacts(), [])
})

test("a failed clone is explained and leaves nothing", async (t) => {
  const { code, destination, origin } = setUp(t)
  origin.mode("fail")
  await assert.rejects(prepareClone(ID, destination), (error) => {
    assert.ok(error instanceof Refusal)
    assert.match(error.message, /^Couldn't clone acme\/widget from github\.com: /)
    assert.match(error.message, /fixture authentication refused/)
    return true
  })
  assert.deepEqual(readdirSync(code), [])
})

test("a parent that can't be created or written is explained", async (t) => {
  const { scratch, code, destination, origin } = setUp(t)
  scratch.beforeRemoval(() => chmodSync(code, 0o700))
  chmodSync(code, 0o500)
  await assert.rejects(prepareClone(ID, destination), new Refusal(`Permission denied: ${code}`))
  await assert.rejects(prepareClone(ID, join(code, "new/widget")), new Refusal(`Permission denied: ${join(code, "new")}`))
  assert.deepEqual(origin.contacts(), [])
})

test("cancelling stops the transport and removes only the private staging directory", async (t) => {
  const { code, held, origin } = setUp(t)
  mkdirSync(join(code, ".existing"))
  const cancel = new AbortController()
  const { clone, transport } = await held(cancel.signal)
  const [stage, ...others] = readdirSync(code).filter((name) => name !== ".existing")
  assert.match(stage!, /^\.rex-clone-/)
  assert.deepEqual(others, [])
  assert.equal(statSync(join(code, stage!)).mode & 0o077, 0, "the temporary clone isn't private")
  const reason = new Error("dismissed")
  cancel.abort(reason)
  await assert.rejects(clone, (error) => error === reason)
  await waitFor("the transport's end", () => !isRunning(transport))
  assert.deepEqual(readdirSync(code), [".existing"])

  const contacts = origin.contacts().length
  await assert.rejects(prepareClone(ID, join(code, "new/widget"), cancel.signal), (error) => error === reason)
  assert.deepEqual(readdirSync(code), [".existing"], "a cancelled call created a directory")
  assert.equal(origin.contacts().length, contacts)
})

test("a cancellation after the transport finished doesn't publish", async (t) => {
  const { scratch, code, destination } = setUp(t)
  const cancel = new AbortController()
  scratch.interceptGit(`case "$*" in *remote.origin.fetch*) : >"$TMPDIR/configuring"; sleep 60 ;; esac; exec "$real_git" "$@"`)
  const clone = prepareClone(ID, destination, cancel.signal)
  clone.catch(() => {})
  await waitFor("the last Git step", () => existsSync(scratch.path("configuring")))
  cancel.abort()
  await assert.rejects(clone, { name: "AbortError" })
  assert.deepEqual(readdirSync(code), [])
})

test("the end of the process stops Git and removes the staging directory", async (t) => {
  const { scratch, code, destination } = setUp(t)
  // Git keeps adding files, so its directory can't be emptied before Git is stopped.
  scratch.interceptGit(`case " $* " in *' clone '*) ;; *) exec "$real_git" "$@" ;; esac
    for bare; do :; done
    echo $$ >"$TMPDIR/writer"
    mkdir -p "$bare"
    n=0; while [ $((n += 1)) -le 500000 ]; do : >"$bare/$n"; done`) // ends if the test is gone
  const { app, ended } = cloningApp(scratch, destination)
  const stage = await waitFor("a staging directory in use", () => {
    const [name] = readdirSync(code)
    return name !== undefined && existsSync(join(code, name, "container/.bare/3")) && name
  })
  assert.match(stage, /^\.rex-clone-/)
  const writer = Number(readFileSync(scratch.path("writer"), "utf8"))
  app.kill("SIGTERM")
  assert.deepEqual(await ended, { code: 143, stderr: "" })
  await waitFor("Git's end", () => !isRunning(writer))
  assert.deepEqual(readdirSync(code), [])
})

for (const [way, options] of WAYS) test(`whatever appears at the destination while cloning is left alone (${way})`, async (t) => {
  const { scratch, code, destination, held, origin } = setUp(t)
  const target = scratch.path("target")
  mkdirSync(target)
  const appearances: Record<string, () => void> = {
    "an empty directory": () => mkdirSync(destination),
    "a directory in use": () => { mkdirSync(destination); writeFileSync(join(destination, "work"), "keep") },
    "a file": () => writeFileSync(destination, "keep"),
    "a symlink to an empty directory": () => symlinkSync(target, destination),
    "a dangling symlink": () => symlinkSync("nowhere", destination),
  }
  for (const [what, appear] of Object.entries(appearances)) {
    const { clone } = await held(undefined, options)
    appear()
    const before = lstatSync(destination, { bigint: true })
    const entries = before.isDirectory() ? readdirSync(destination) : []
    origin.mode("serve")
    await assert.rejects(clone, new Refusal(`Destination appeared while cloning and was left as it is: ${destination}`), what)
    const after = lstatSync(destination, { bigint: true })
    assert.deepEqual([after.ino, after.mtimeNs, after.mode], [before.ino, before.mtimeNs, before.mode], what)
    if (before.isDirectory()) assert.deepEqual(readdirSync(destination), entries, what)
    assert.deepEqual(readdirSync(target), [], what)
    assert.deepEqual(readdirSync(code), ["widget"], what)
    rmSync(destination, { recursive: true })
    rmSync(scratch.path("transport-held"))
  }
})

for (const [way, options] of WAYS) test(`of two clones to one destination, one is published whole and the other refused (${way})`, async (t) => {
  const { scratch, code, destination } = setUp(t)
  const outcomes = await Promise.allSettled([1, 2].map(() => prepareClone(ID, destination, undefined, options)))
  assert.deepEqual(outcomes.map((outcome) => outcome.status).sort(), ["fulfilled", "rejected"])
  const failure = outcomes.find((outcome) => outcome.status === "rejected")!
  assert.match(String(failure.reason), /^Refusal: Destination appeared while cloning/)
  assert.deepEqual(readdirSync(code), ["widget"])
  scratch.git("-C", destination, "fsck", "--strict")
  assert.equal(await verifiedBare(destination, ID), join(destination, ".bare"))
})

test("on macOS the native rename itself publishes, whatever perl's environment", MACOS_ONLY, async (t) => {
  const { scratch, destination, perl } = setUp(t)
  Object.assign(scratch.env, { PERL5OPT: "-MNo::Such::Module", LC_ALL: "xx_XX" })
  // The fallback would hide a failed call, so look at the destination between the two.
  await prepareClone(ID, destination, undefined, perl(`/usr/bin/perl "$@"
    [ ! -e '${destination}/.bare/HEAD' ] || : >'${scratch.path("published")}'`))
  assert.ok(existsSync(scratch.path("published")))
  assert.equal(await verifiedBare(destination, ID), join(destination, ".bare"))
})

test("an empty directory made just before the native rename is kept", MACOS_ONLY, async (t) => {
  const { code, destination, perl } = setUp(t)
  await assert.rejects(prepareClone(ID, destination, undefined, perl(`/bin/mkdir '${destination}'; exec /usr/bin/perl "$@"`)),
    new Refusal(`Destination appeared while cloning and was left as it is: ${destination}`))
  assert.deepEqual(readdirSync(destination), [])
  assert.deepEqual(readdirSync(code), ["widget"])
})

test("a file system without the native rename, and a perl that fails, use the fallback", MACOS_ONLY, async (t) => {
  const { scratch, code, destination, perl } = setUp(t)
  for (const script of ["echo called >>LOG; printf '45 Operation not supported'", "echo called >>LOG; exit 2"]) {
    await prepareClone(ID, destination, undefined, perl(script.replace("LOG", `'${scratch.path("perl.log")}'`)))
    assert.equal(await verifiedBare(destination, ID), join(destination, ".bare"))
    assert.deepEqual(readdirSync(code), ["widget"])
    rmSync(destination, { recursive: true })
  }
  assert.equal(readFileSync(scratch.path("perl.log"), "utf8"), "called\ncalled\n")
})

/** Everything at path, itself included, as it can be told apart from a changed or replaced one. */
function contentsOf(path: string): unknown[] {
  const info = lstatSync(path, { bigint: true })
  const content = info.isDirectory() ? readdirSync(path).sort().map((name) => [name, contentsOf(join(path, name))])
    : info.isFile() ? readFileSync(path, "base64") : ""
  return [info.ino, info.mode, info.mtimeNs, content]
}

for (const [way, options] of [["held", {}], ["by name", { perl: "/nonexistent/perl", pinnable: false }]] as const) {
  test(`what isn't the new staging directory when it's first opened is neither used nor removed, and named (${way})`, async (t) => {
    const { scratch, code, destination, origin, foreignAt } = setUp(t)
    const elsewhere = scratch.path("elsewhere")
    mkdirSync(elsewhere, { mode: 0o700 })
    const cases: [what: string, reason: string | RegExp, put: (path: string) => void][] = [
      ["a directory in use", "It isn't empty.", (path) => { foreignAt(path); chmodSync(path, 0o700) }],
      ["a directory with only an empty one in it", "It isn't empty.",
        (path) => { mkdirSync(path, { mode: 0o700 }); mkdirSync(join(path, "container")) }],
      ["an empty directory that others can read", "Its permissions aren't 0700.", (path) => mkdirSync(path, { mode: 0o755 })],
      ["a file", /^Not a directory: /, (path) => writeFileSync(path, "keep")],
      ["a link to an empty directory", /^(?:Not a directory|Too many symbolic links encountered): /,
        (path) => symlinkSync(elsewhere, path)],
    ]
    let swap = (_stage: string) => {}
    beforeOpening(t, code, (stage) => swap(stage))
    for (const [what, reason, put] of cases) {
      const moved = scratch.path("moved")
      let stage = ""
      let before: unknown[] = []
      swap = (path) => {
        stage = path
        renameSync(stage, moved)
        put(stage)
        before = contentsOf(stage)
      }
      await assert.rejects(prepareClone(ID, destination, undefined, options), (error) => {
        assert.ok(error instanceof Refusal, String(error))
        const said = /^Couldn't verify the new temporary directory\. (.*)\nIt was left at (.*)$/.exec(error.message)
        assert.ok(said, error.message)
        if (typeof reason === "string") assert.equal(said[1], reason, what)
        else assert.match(said[1]!, reason, what)
        assert.equal(said[2], stage, what)
        return true
      })
      assert.deepEqual(contentsOf(stage), before, `${what} was changed`)
      assert.deepEqual(readdirSync(code), [basename(stage)], `${what}: something was published`)
      assert.deepEqual(readdirSync(moved), [], what)
      rmSync(moved, { recursive: true })
      rmSync(stage, { recursive: true })
    }
    assert.deepEqual(readdirSync(elsewhere), [])
    assert.deepEqual(origin.contacts(), [])
  })
}

test("a new staging directory that belongs to another user, or is gone when it's first opened, is refused", async (t) => {
  const { scratch, code, destination, origin } = setUp(t)
  let stage = ""
  let gone = false
  beforeOpening(t, code, (path) => {
    stage = path
    if (gone) renameSync(path, scratch.path("moved"))
  })
  // Only root can make another user's directory, so this process poses as another user instead.
  const user = t.mock.method(process as { geteuid(): number }, "geteuid", () => process.getuid!() + 1)
  await assert.rejects(prepareClone(ID, destination), (error) => {
    assert.deepEqual(error, new Refusal("Couldn't verify the new temporary directory. It belongs to another user.\n" +
      `It was left at ${stage}`))
    return true
  })
  assert.deepEqual(readdirSync(code), [basename(stage)])
  rmSync(stage, { recursive: true })

  user.mock.restore()
  gone = true
  await assert.rejects(prepareClone(ID, destination), (error) => {
    assert.deepEqual(error, new Refusal(
      `Couldn't verify the new temporary directory. No such file or directory: ${stage}`))
    return true
  })
  assert.deepEqual(readdirSync(code), [])
  assert.deepEqual(origin.contacts(), [])
})

test("a parent replaced while cloning is refused, and the staging directory removed", async (t) => {
  const { scratch, code, destination, held, origin } = setUp(t)
  const { clone } = await held()
  const moved = scratch.path("moved")
  renameSync(code, moved)
  symlinkSync(moved, code)
  origin.mode("serve")
  await assert.rejects(clone, new Refusal(`Selected directory changed: ${dirname(destination)}`))
  assert.deepEqual(readdirSync(moved), [])
})

for (const [way, options] of WAYS) test(`a clone that can't be moved leaves the destination free, and a kept staging directory is named (${way})`, async (t) => {
  const { scratch, code, destination } = setUp(t)
  // After the last Git step, make the staging directory read-only: neither the rename nor the cleanup can work.
  scratch.interceptGit(`"$real_git" "$@"; status=$?
    case "$*" in *remote.origin.fetch*) chmod 500 .. ;; esac
    exit $status`)
  let stage = ""
  scratch.beforeRemoval(() => { if (stage) chmodSync(stage, 0o700) })
  await assert.rejects(prepareClone(ID, destination, undefined, options), (error) => {
    stage = join(code, readdirSync(code)[0]!)
    assert.ok(error instanceof Refusal)
    const [moving, cleanup, ...rest] = error.message.split("\n")
    assert.equal(moving, `Couldn't move the finished clone into place. Permission denied: ${destination}`)
    assert.ok(cleanup!.startsWith("Couldn't remove the temporary clone. ") && cleanup!.endsWith(`: ${stage}`), cleanup)
    assert.deepEqual(rest, [])
    return true
  })
  assert.ok(!existsSync(destination), "the claimed name was kept")
})

// The ways out of a clone. Each runs swap while the clone is under way, at the last moment that can still matter.
const OUTCOMES = ["cancelled", "failed", "cloned"] as const

/** Run a clone to the given outcome with swap on the way, and return what it rejects with. */
async function outcomeAfter(
  { scratch, destination, held, origin }: ReturnType<typeof setUp>, outcome: typeof OUTCOMES[number], swap: () => void,
): Promise<{ error: Error; reason: Error }> {
  const reason = new Error("dismissed")
  const rejection = (clone: Promise<void>) => clone.then(() => assert.fail("the clone wasn't refused"), (error: Error) => error)
  if (outcome === "cloned") {   // the pointer and the fetch mapping are still to be written
    scratch.interceptGit(`"$real_git" "$@"; status=$?
      case " $* " in *' clone '*) : >"$TMPDIR/cloned"; n=0; until [ -e "$TMPDIR/swapped" ] || [ $((n += 1)) -gt 3000 ]; do sleep 0.02; done ;; esac
      exit $status`)
    const error = rejection(prepareClone(ID, destination))
    await waitFor("the end of git clone", () => existsSync(scratch.path("cloned")))
    swap()
    writeFileSync(scratch.path("swapped"), "")
    return { error: await error, reason }
  }
  const cancel = new AbortController()
  const { clone } = await held(cancel.signal)
  swap()
  if (outcome === "cancelled") cancel.abort(reason)
  else origin.mode("fail")
  return { error: await rejection(clone), reason }
}

for (const outcome of OUTCOMES) test(`a relocated staging directory is reported, and what took its name left alone (${outcome})`, async (t) => {
  const fixture = setUp(t)
  const { scratch, code, destination, stageIn, foreignAt } = fixture
  const moved = scratch.path("moved")
  let stage = ""
  let unchanged = () => {}
  const { error } = await outcomeAfter(fixture, outcome, () => {
    stage = stageIn(code)
    renameSync(stage, moved)
    unchanged = foreignAt(stage)
  })
  unchanged()
  assert.ok(error instanceof Refusal, String(error))
  const lines = error.message.split("\n")
  assert.equal(lines.at(-1), `Couldn't remove the temporary clone. It was moved or replaced: ${moved}`)
  assert.match(lines[0]!, {
    cancelled: /^The clone was cancelled\.$/,
    failed: /^Couldn't clone acme\/widget from github\.com: /,
    cloned: /^The temporary clone was moved or replaced while cloning\.$/,
  }[outcome])
  assert.deepEqual(readdirSync(code), [basename(stage)], "the clone was published")
  assert.ok(!existsSync(destination))
  assert.ok(existsSync(join(moved, "container")))
  if (outcome === "cloned") {   // the last writes went to the clone, wherever it is
    assert.ok(existsSync(join(moved, "container/.git")))
    assert.match(readFileSync(join(moved, "container/.bare/config"), "utf8"), /refs\/remotes\/origin/)
  }
})

for (const outcome of OUTCOMES) test(`a replaced parent is refused, its replacement left alone and the clone removed (${outcome})`, async (t) => {
  const fixture = setUp(t)
  const { scratch, code, stageIn, foreignAt } = fixture
  const moved = scratch.path("moved")
  let name = ""
  let unchanged = () => {}
  const { error, reason } = await outcomeAfter(fixture, outcome, () => {
    name = basename(stageIn(code))
    renameSync(code, moved)
    mkdirSync(code)
    unchanged = foreignAt(join(code, name))
  })
  unchanged()
  assert.deepEqual(readdirSync(code), [name])
  assert.deepEqual(readdirSync(moved), [], "the clone was left behind or published")
  if (outcome === "cancelled") assert.equal(error, reason)
  else if (outcome === "cloned") assert.deepEqual(error, new Refusal(`Selected directory changed: ${code}`))
  else assert.match(String(error), /^Refusal: Couldn't clone acme\/widget from github\.com: [^]*fixture authentication refused/)
})

test("a staging directory that moves during the transfer takes Git's result with it", async (t) => {
  const { scratch, code, held, origin, stageIn } = setUp(t)
  const { clone } = await held()
  const stage = stageIn(code)
  renameSync(stage, scratch.path("moved"))
  mkdirSync(stage)
  writeFileSync(join(stage, "work"), "keep")
  origin.mode("serve")
  await assert.rejects(clone, /It was moved or replaced: .*\/moved$/)
  assert.deepEqual(readdirSync(code), [basename(stage)])
  assert.deepEqual(readdirSync(stage), ["work"])
})

test("a staging directory that is moved before the clone starts is refused without a contact", async (t) => {
  const { scratch, code, destination, origin } = setUp(t)
  const moved = scratch.path("moved")
  scratch.interceptGit(`case " $* " in *' config --null --list '*) mv '${code}'/.rex-clone-* '${moved}' ;; esac
    exec "$real_git" "$@"`)
  await assert.rejects(prepareClone(ID, destination), new Refusal(
    "Couldn't clone acme/widget from github.com: The temporary clone was moved or replaced while cloning.\n" +
    `Couldn't remove the temporary clone. It was moved or replaced: ${moved}`))
  assert.deepEqual(origin.contacts(), [])
  assert.deepEqual(readdirSync(code), [])
})

test("a staging directory that someone deleted isn't reported as left behind", async (t) => {
  const { code, held, origin, stageIn } = setUp(t)
  const { clone } = await held()
  rmSync(stageIn(code), { recursive: true })
  origin.mode("serve")
  await assert.rejects(clone, (error: Error) => {
    assert.match(String(error), /^Refusal: Couldn't clone acme\/widget from github\.com: /)
    assert.doesNotMatch(error.message, /temporary clone/)
    return true
  })
  assert.deepEqual(readdirSync(code), [])
})

test("the end of the process leaves what took the staging directory's name, and says where the clone is", async (t) => {
  const { scratch, code, destination, origin, stageIn, foreignAt } = setUp(t)
  origin.mode("hold")
  const { app, ended } = cloningApp(scratch, destination)
  const transport = await waitFor("a held transport", () => origin.held())
  const stage = stageIn(code)
  const moved = scratch.path("moved")
  renameSync(stage, moved)
  const unchanged = foreignAt(stage)
  app.kill("SIGTERM")
  assert.deepEqual(await ended,
    { code: 143, stderr: `Couldn't remove the temporary clone. It was moved or replaced: ${moved}\n` })
  await waitFor("the transport's end", () => !isRunning(transport))
  unchanged()
  assert.ok(existsSync(moved))
})

for (const [way, rename] of [["the native rename", `exec /usr/bin/perl "$@"`], ["the fallback", "exit 2"]] as const) {
  test(`a parent replaced at the rename itself keeps the clone, and the message says where (${way})`, MACOS_ONLY, async (t) => {
    const { scratch, code, destination, perl } = setUp(t)
    const moved = scratch.path("moved")
    await assert.rejects(prepareClone(ID, destination, undefined, perl(`/bin/mv '${code}' '${moved}'; /bin/mkdir '${code}'; ${rename}`)),
      new Refusal(`Destination changed as the finished clone was moved into place: ${destination}\n` +
        `The clone is at ${join(moved, "widget")}`))
    assert.deepEqual(readdirSync(code), [])
    assert.deepEqual(readdirSync(moved), ["widget"])
    assert.equal(await verifiedBare(join(moved, "widget"), ID), join(moved, "widget/.bare"))
  })
}

test("without paths to held directories, a clone is published or removed, but no file is removed by name", async (t) => {
  const { scratch, code, destination, held, origin, stageIn, foreignAt } = setUp(t)
  const options = { perl: "/nonexistent/perl", pinnable: false }
  await prepareClone(ID, destination, undefined, options)
  assert.equal(await verifiedBare(destination, ID), join(destination, ".bare"))
  assert.deepEqual(readdirSync(code), ["widget"])
  rmSync(destination, { recursive: true })

  origin.mode("fail")   // Git removes its own files
  await assert.rejects(prepareClone(ID, destination, undefined, options), /^Refusal: Couldn't clone acme\/widget/)
  assert.deepEqual(readdirSync(code), [])

  // A file that isn't Git's, and then another directory with the staging directory's name.
  for (const replaced of [false, true]) {
    rmSync(scratch.path("transport-held"), { force: true })
    const { clone } = await held(undefined, options)
    const stage = stageIn(code)
    if (replaced) renameSync(stage, scratch.path("moved"))
    else writeFileSync(join(stage, "container/work"), "keep")
    const unchanged = replaced ? foreignAt(stage)
      : () => assert.deepEqual(readdirSync(join(stage, "container")), ["work"])
    origin.mode("fail")
    const why = replaced ? "It was moved or replaced" : "Directory not empty"
    await assert.rejects(clone, (error: Error) => {
      assert.equal(error.message.split("\n").at(-1), `Couldn't remove the temporary clone. ${why}: ${stage}`)
      return true
    })
    unchanged()
    rmSync(stage, { recursive: true })
  }
})

test("the clone runs no hook, whether from a template or the configuration", async (t) => {
  const reference = "reference-transaction"   // the hook that a clone's ref updates run
  const sources: Record<string, (scratch: ScratchGit, hook: string, code: string) => void> = {
    "a template": (scratch, hook) => {
      mkdirSync(scratch.path("template/hooks"), { recursive: true })
      copyFileSync(hook, scratch.path("template/hooks", reference))
      scratch.env.GIT_TEMPLATE_DIR = scratch.path("template")
    },
    "core.hooksPath": (scratch, hook) => {
      mkdirSync(scratch.path("hooks"))
      copyFileSync(hook, scratch.path("hooks", reference))
      scratch.configureGlobally("core.hooksPath", scratch.path("hooks"))
    },
    "a configured hook": (scratch, hook) => {
      scratch.configureGlobally("hook.fixture.event", reference)
      scratch.configureGlobally("hook.fixture.command", hook)
    },
    "one for this directory only": (scratch, hook, code) => {
      writeFileSync(scratch.path("included"), `[hook "fix.ture"]\n\tevent = ${reference}\n\tcommand = ${hook}\n`)
      scratch.configureGlobally(`includeIf.gitdir:${code}/.path`, scratch.path("included"))
    },
    "one for this remote only": (scratch, hook) => {
      writeFileSync(scratch.path("included"), `[hook "fixture"]\n\tevent = ${reference}\n\tcommand = ${hook}\n`)
      scratch.configureGlobally("includeIf.hasconfig:remote.*.url:git@github.com:acme/**.path", scratch.path("included"))
    },
  }
  for (const [what, configure] of Object.entries(sources)) await t.test(what, async (t) => {
    const { scratch, code, destination, origin } = setUp(t)
    const log = scratch.path("hook.log")
    configure(scratch, scratch.command("fixture-hook", `#!/bin/sh\necho "$*" >>'${log}'\ncat >/dev/null\n`), code)
    scratch.git("clone", "-q", "--bare", "--", SSH, join(code, "control"))
    if (!existsSync(log)) return t.skip("this Git doesn't have such hooks")
    rmSync(log)

    await prepareClone(ID, destination)
    assert.ok(!existsSync(log), "a hook ran")
    assert.deepEqual(origin.contacts(), [SSH, SSH])
    assert.ok(!existsSync(join(destination, ".bare/hooks")), "the template's hooks were installed")
    // Suppressed for the clone only: the repository doesn't keep the setting.
    assert.doesNotMatch(readFileSync(join(destination, ".bare/config"), "utf8"), /hook/i)
  })
})

test("configuration for the destination's directory applies to the clone", async (t) => {
  const { scratch, code, destination, origin } = setUp(t)
  // As with a core.sshCommand for one directory. Without the rewriting in it, GitHub's address is refused.
  renameSync(scratch.env.GIT_CONFIG_GLOBAL!, scratch.path("included"))
  scratch.configureGlobally(`includeIf.gitdir:${code}/.path`, scratch.path("included"))
  await prepareClone(ID, destination)
  assert.deepEqual(origin.contacts(), [SSH])
})
