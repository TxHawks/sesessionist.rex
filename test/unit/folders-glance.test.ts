// The folder finder's glance: what a folder is, from its files alone, and what macOS guards. It's new, and beside home's
// Worktree line (A44), which asks Git; a container is what B34 calls one. Real Git repositories and temporary directories
// only; the home whose folders are guarded is a temporary one, too.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs, { mkdirSync, readFileSync, symlinkSync, truncateSync, writeFileSync } from "node:fs"
import { syncBuiltinESMExports } from "node:module"
import { test } from "node:test"
import type { TestContext } from "node:test"
import type { Preset } from "../../src/types.ts"
import { scratch, shown } from "../support/folders.ts"

const preset = (base_dir: string): Preset => ({ base_dir, tabs: [] })

function withGit(t: TestContext) {
  const fx = scratch(t)
  const git = (path: string, ...args: string[]) => execFileSync("git", ["-C", fx.at(path), ...args], {
    encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
    env: { PATH: process.env.PATH, HOME: fx.home, GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "a", GIT_AUTHOR_EMAIL: "a@b", GIT_COMMITTER_NAME: "a", GIT_COMMITTER_EMAIL: "a@b" },
  })
  return { ...fx, git }
}

test("a glance says what a folder is a project of, and what's in it", (t) => {
  const { home, at, make, finder } = scratch(t)
  make("app/tsconfig.json", "app/package.json", "app/src/", "app/.github/", "app/Assets/", "app/.DS_Store", "app/a10.txt", "app/a9.txt", "plain/x/")
  const { glance } = finder()
  const { kind, ...rest } = glance(at("app"))
  assert.equal(kind?.name, "TypeScript")
  assert.deepEqual(rest, { folders: ["Assets", "src", ".github"], files: ["a9.txt", "a10.txt", "package.json", "tsconfig.json"] })
  assert.deepEqual(glance(at("plain")), { folders: ["x"], files: [] })
  assert.deepEqual(glance(at("gone")), { folders: [], files: [] })
  assert.equal(glance(home).folders.length, 2)
})

test("a repository and a linked worktree say their branch, a container how many worktrees it has", (t) => {
  const { at, make, git, finder } = withGit(t)
  make("plain/", "repo/", "box/")
  git("repo", "init", "-q", "-b", "feature/login")
  git("repo", "commit", "-q", "--allow-empty", "-m", "x")
  git("box", "clone", "-q", "--bare", at("repo"), ".bare")
  writeFileSync(at("box/.git"), "gitdir: ./.bare\n")
  const state = (path: string) => finder().git(at(path))
  assert.deepEqual(state("box"), { kind: "container", label: "0 worktrees" })
  git("box", "worktree", "add", "-q", "main", "-b", "main")
  assert.deepEqual(state("box"), { kind: "container", label: "1 worktree" })
  git("box", "worktree", "add", "-q", "--detach", "loose")
  make("box/loose/Cargo.toml")

  const found = finder()
  assert.equal(found.git(at("plain")), undefined)
  assert.deepEqual(found.git(at("repo")), { kind: "repository", label: "feature/login" })
  assert.deepEqual(found.git(at("box")), { kind: "container", label: "2 worktrees" })
  assert.deepEqual(found.git(at("box/main")), { kind: "worktree", label: "main" })
  assert.deepEqual(found.git(at("box/loose")), { kind: "worktree", label: git("repo", "rev-parse", "HEAD").slice(0, 7) })
  assert.deepEqual(found.glance(at("box")).git, { kind: "container", label: "2 worktrees" })
  assert.equal(found.glance(at("box")).kind?.name, "Rust", "a container is what its first checkout is")
})

test("Git's own ways to say that a repository is bare count, another section's setting doesn't", (t) => {
  const { at, make, git, finder } = withGit(t)
  make("yes/", "comment/", "windows/", "submodule/")
  for (const [path, value] of [["yes", "yes"], ["comment", "true # local"], ["windows", "true\r"]] as const) {
    git(path, "init", "-q", "--bare", ".bare")
    writeFileSync(at(`${path}/.git`), "gitdir: ./.bare\n")
    const config = at(`${path}/.bare/config`)
    writeFileSync(config, readFileSync(config, "utf8").replace("bare = true", `bare = ${value}`))
    assert.equal(git(path, "rev-parse", "--is-bare-repository"), "true\n", `${path}: Git takes it`)
    assert.deepEqual(finder().git(at(path)), { kind: "container", label: "0 worktrees" }, path)
  }
  git("submodule", "init", "-q", "-b", "sub", `--separate-git-dir=${at("modules")}`)
  git("submodule", "config", "custom.bare", "true")
  assert.deepEqual(finder().git(at("submodule")), { kind: "repository", label: "sub" })
})

test("a submodule or a repository kept elsewhere isn't a container, and a broken link is nothing", (t) => {
  const { at, make, git, finder } = withGit(t)
  make("apart/", "moved/", "strange/", "odd/.git/")
  git("apart", "init", "-q", "-b", "trunk", `--separate-git-dir=${at("store")}`)
  writeFileSync(at("moved/.git"), `gitdir: ${at("gone")}\n`)
  writeFileSync(at("strange/.git"), "not a link")
  const found = finder()
  assert.deepEqual(found.git(at("apart")), { kind: "repository", label: "trunk" })
  for (const path of ["moved", "strange", "odd"]) assert.equal(found.git(at(path)), undefined, path)
})

test("the README's first lines are there as plain text", (t) => {
  const { at, make, write, finder } = scratch(t)
  write("app/ReadMe.md", [
    "<h1 align='center'>App</h1>", "", "[![ci](https://x/y.svg)](https://x)", "# The `app`", "=====", "It *does* [things](https://x).\u001b[31m",
    "one", "two", "three", "four", "five", "six",
  ].join("\n"))
  write("long/README", `${"é".repeat(5000)}\n`)
  write("binary/README.md", "\u0000\u0001\u0002")
  make("none/", "folder/README.md/")
  const { readme } = finder()
  assert.deepEqual(readme(at("app")), ["App", "# The app", "It does things.", "one", "two", "three", "four", "five"])
  assert.match(readme(at("long")).join(""), /^é+$/, "not cut in a character")
  for (const path of ["binary", "none", "folder", "gone"]) assert.deepEqual(readme(at(path)), [], path)
})

test("huge folders and files, FIFOs and devices do no harm", { timeout: 20_000 }, (t) => {
  const { at, make, finder } = scratch(t)
  make("huge/", "big/", "pipes/.git/", "pipe/", "device/", "zero/")
  for (let nth = 0; nth < 6000; nth++) mkdirSync(at(`huge/d${nth}`))
  writeFileSync(at("big/README.md"), `# Big\n${"text ".repeat(5000)}`)
  truncateSync(at("big/README.md"), 2 ** 40) // sparse
  for (const path of ["pipes/README.md", "pipes/.git/HEAD", "pipe/.git", "pipe/readme"]) execFileSync("mkfifo", [at(path)])
  symlinkSync("/dev/zero", at("zero/README.md"))
  symlinkSync("/dev/tty", at("device/.git"))
  const { glance, readme, search } = finder()
  const huge = glance(at("huge"))
  assert.deepEqual([huge.folders.length, huge.more], [5000, true])
  assert.equal(search({ folder: at("huge"), text: "" }).total, 6000, "the folder that the user is in is read whole")
  assert.equal(readme(at("big"))[0], "# Big")
  for (const path of ["pipes", "pipe", "zero", "device"]) {
    assert.equal(glance(at(path)).git, undefined, path)
    assert.deepEqual(readme(at(path)), [], path)
  }
})

// --- What macOS guards

test("nothing looks into a guarded folder before the user opens it", async (t) => {
  const { home, at, make, write, zoxide, finder } = scratch(t)
  make("Documents/work/secret/", "Documents/work/.git/", "Documents/package.json", "Movies/film/", "code/")
  write("Documents/work/.git/HEAD", "ref: refs/heads/main\n")
  write("Documents/work/README.md", "# Secret\n")
  symlinkSync("../Documents/work", at("code/link"))
  mkdirSync(at("code/tree"))
  writeFileSync(at("code/tree/.git"), `gitdir: ${at("Documents/work/.git")}\n`)
  zoxide([at("Documents/work"), home, at("code")])
  const found = finder({ presets: { code: preset(at("code")), any: { tabs: [] }, docs: preset(at("Documents")) } })
  await found.look(() => {})
  const { search, glance, readme, git, follow } = found
  const closed = { folders: [], files: [], guarded: true }

  assert.ok(shown(search({ folder: home, text: "" })).includes("Documents"), "it's listed")
  assert.deepEqual(glance(at("Documents")), closed)
  assert.deepEqual(glance(at("Documents/work")), closed)
  assert.deepEqual(glance(at("documents/work")), closed)
  assert.deepEqual(glance(at("code/link")), closed)
  assert.equal(git(at("Documents/work")), undefined)
  assert.equal(git(at("code/tree")), undefined, "its repository is in there")
  assert.deepEqual(readme(at("Documents/work")), [])
  assert.deepEqual(shown(search({ folder: home, text: "doc/work" })), ["~/Documents/work"]) // zoxide's
  assert.deepEqual(shown(search({ folder: home, text: "doc/w/sec" })), [])
  assert.deepEqual(shown(search({ folder: home, text: "secret" })), [])
  assert.deepEqual(shown(search({ folder: home, text: "doc/" })), ["Documents", "~/Documents/work"])

  assert.deepEqual(follow({ folder: home, text: "documents/" }), { folder: at("Documents"), text: "" })
  assert.deepEqual(shown(search({ folder: at("Documents"), text: "" })), ["work"])
  assert.deepEqual(shown(search({ folder: home, text: "doc/w/sec" })), ["Documents/work/secret"])
  assert.deepEqual(glance(at("Documents/work")), { folders: ["secret", ".git"], files: ["README.md"], git: { kind: "repository", label: "main" } })
  assert.deepEqual(git(at("code/tree")), { kind: "repository", label: "main" })
  assert.deepEqual(readme(at("Documents/work")), ["# Secret"])
  assert.equal(glance(at("Movies")).guarded, true, "the others are still guarded")
})

test("asking for a folder's branch touches nothing that macOS guards, whether the folder or its repository is in there", (t) => {
  const { home, at, make, write, finder } = scratch(t)
  make("Documents/work/.git/", "Documents/tree/", "code/tree/")
  write("Documents/work/.git/HEAD", "ref: refs/heads/main\n")
  writeFileSync(at("Documents/tree/.git"), "gitdir: ../work/.git\n")
  writeFileSync(at("code/tree/.git"), `gitdir: ${at("Documents/work/.git")}\n`)
  symlinkSync("../Documents/work", at("code/link"))
  // Its repository is outside, but the way there isn't.
  write("code/apart/HEAD", "ref: refs/heads/main\n")
  make("Documents/led/")
  symlinkSync(at("code/apart"), at("Documents/led/.git"))
  symlinkSync("../Documents/led", at("code/led"))
  const touched: string[] = []
  const watched = (["statSync", "openSync", "opendirSync", "readFileSync"] as const).map((name) => {
    const original = fs[name] as (...args: unknown[]) => unknown
    return t.mock.method(fs, name, ((path: unknown, ...rest: unknown[]) => {
      if (["Documents", "code/link", "code/led"].some((guarded) => String(path).startsWith(at(guarded)))) touched.push(String(path))
      return original(path, ...rest)
    }) as never)
  })
  syncBuiltinESMExports() // for the named imports
  t.after(() => {
    for (const { mock } of watched) mock.restore()
    syncBuiltinESMExports()
  })
  const { git, search } = finder()
  for (const path of ["Documents", "Documents/work", "Documents/tree", "code/tree", "code/link", "code/led"]) {
    assert.equal(git(at(path)), undefined, path)
  }
  assert.deepEqual(touched, [])
  search({ folder: at("Documents"), text: "" }) // the user opens it
  assert.ok(home.length > 0 && touched.length > 0, "the watch sees what's read")
  for (const path of ["Documents/work", "code/tree", "code/link", "code/led"]) assert.equal(git(at(path))?.label, "main", path)
})

test("a link from one guarded folder into another opens neither by the other", (t) => {
  const { home, at, write, make, finder } = scratch(t)
  write("Documents/work/README.md", "# Secret\n")
  make("Desktop/")
  symlinkSync("../Documents/work", at("Desktop/alias"))
  const { search, glance, readme } = finder()
  assert.equal(search({ folder: home, text: "doc/work" }).creation?.state, "new", "whether it's there isn't looked up")
  assert.deepEqual(shown(search({ folder: at("Desktop"), text: "" })), ["alias"])
  assert.equal(glance(at("Desktop/alias")).guarded, true)
  assert.deepEqual(readme(at("Desktop/alias")), [])
  search({ folder: at("Desktop/alias"), text: "" })
  assert.deepEqual(readme(at("Desktop/alias")), ["# Secret"])
  assert.equal(search({ folder: home, text: "doc/work" }).creation?.state, "exists")
})
