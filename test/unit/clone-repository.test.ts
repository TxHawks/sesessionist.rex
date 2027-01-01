// Clone repo's address and destination (src/clone/repository.ts) with the real Git and scratch repositories.
// Covers B24 (addresses), B26 (destination inspection) and B27's recheck of the repository. The clone itself is in
// clone-repository-publish.test.ts, and what others do to its directories meanwhile in clone-repository-staging.test.ts. Branch
// listing and refresh are W2b's.
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, readFileSync, readdirSync, renameSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { inspectDestination, parseAddress, verifiedBare } from "../../src/clone/repository.ts"
import { Refusal } from "../../src/git/run.ts"
import { ID, SSH, HTTPS, setUp } from "../support/cloning.ts"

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
