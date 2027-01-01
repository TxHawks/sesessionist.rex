// Which build the launcher runs (libexec/runtime.sh), and how the native one gets there (libexec/fetch-native). In a
// copy of the plugin's directory, with stand-ins for both builds and for curl: nothing is downloaded.
import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import fs from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { fileURLToPath } from "node:url"
import { writeProgram } from "../support/stand-in.ts"

const REPOSITORY = fileURLToPath(new URL("../..", import.meta.url))
const NATIVE = "#!/bin/sh\necho native \"$@\"\n"
const OLDER = new Date(Date.now() - 60_000)

/** The plugin as Amber has it, in a repository with one commit. */
function plugin(t: TestContext) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(), "sst-native-")))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const at = (...names: string[]) => path.join(root, ...names)
  for (const name of ["dist", "tools"]) fs.mkdirSync(at(name))
  for (const name of ["bin", "libexec"]) fs.cpSync(path.join(REPOSITORY, name), at(name), { recursive: true, verbatimSymlinks: true })
  fs.writeFileSync(at("dist/sesessionist.mjs"), "console.log('bundle', ...process.argv.slice(2))\n")
  const git = (...args: string[]) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t", ...args], { encoding: "utf8" }).trim()
  git("init", "-q")
  git("commit", "-q", "--allow-empty", "-m", "one")
  const env = { ...process.env, PATH: `${at("tools")}:${path.dirname(process.execPath)}:${process.env.PATH}`, SESESSIONIST_RUNTIME: "" }
  return {
    at, commit: git("rev-parse", "HEAD"),
    program: (name: string, text: string) => fs.writeFileSync(at(name), text, { mode: 0o755 }),
    launch: (runtime = "") => execFileSync(at("bin/sesessionist"), ["--help"], { env: { ...env, SESESSIONIST_RUNTIME: runtime }, encoding: "utf8" }).trim(),
    fetch: () => spawnSync(at("libexec/fetch-native"), [], { env, encoding: "utf8" }),
  }
}

test("the launcher runs the native build, but not one from before the bundle, nor if a runtime is chosen", (t) => {
  const { at, program, launch } = plugin(t)
  assert.equal(launch(), "bundle --help")
  program("dist/sesessionist", NATIVE)
  assert.equal(launch(), "native --help")
  assert.equal(launch(process.execPath), "bundle --help")
  fs.utimesSync(at("dist/sesessionist"), OLDER, OLDER) // Amber has updated the plugin since
  assert.equal(launch(), "bundle --help")
})

const elsewhere = process.platform !== "darwin" || process.arch !== "arm64"

test("the build of the installed commit is downloaded, and used from then on", { skip: elsewhere }, (t) => {
  const { at, commit, program, launch, fetch } = plugin(t)
  program("tools/sesessionist", NATIVE)
  fs.utimesSync(at("tools/sesessionist"), OLDER, OLDER) // it's older than the checkout only if the archive's time stays
  execFileSync("tar", ["-czf", at("release.tar.gz"), "-C", at("tools"), "sesessionist"])
  writeProgram(at("tools/curl"), `for last; do :; done\necho "$last" >'${at("asked")}'\nwhile [ "$1" != -o ]; do shift; done\ncp '${at("release.tar.gz")}' "$2"\n`)
  const { status, stdout } = fetch()
  assert.deepEqual([status, stdout], [0, `Installed the native build of ${commit}.\n`])
  assert.equal(fs.readFileSync(at("asked"), "utf8").trim(),
    `https://github.com/TxHawks/sesessionist.rex/releases/download/build-${commit}/sesessionist-macos-arm64.tar.gz`)
  assert.equal(launch(), "native --help")
  assert.deepEqual(fs.readdirSync(at("dist")).sort(), ["sesessionist", "sesessionist.mjs"])
})

test("without a build that runs, the bundle stays in use and Amber isn't told of a failure", { skip: elsewhere }, (t) => {
  const { at, program, launch, fetch } = plugin(t)
  const archive = (build: string) => {
    program("tools/sesessionist", build)
    execFileSync("tar", ["-czf", at("release.tar.gz"), "-C", at("tools"), "sesessionist"])
    return `while [ "$1" != -o ]; do shift; done; cp '${at("release.tar.gz")}' "$2"`
  }
  for (const [curl, message] of [
    ["exit 22", /Couldn't download the native build of .* run `amber build TxHawks\/sesessionist\.rex` in a few minutes/],
    [`while [ "$1" != -o ]; do shift; done; echo damaged >"$2"`, /The downloaded native build is damaged/],
    [archive("#!/bin/sh\nexit 1\n"), /The native build doesn't run here/],
  ] as const) {
    writeProgram(at("tools/curl"), `${curl}\n`)
    const { status, stderr } = fetch()
    assert.equal(status, 0)
    assert.match(stderr, message)
    assert.match(stderr, /The launcher runs with Node or Bun instead\.\n$/)
    assert.equal(launch(), "bundle --help")
    assert.deepEqual(fs.readdirSync(at("dist")), ["sesessionist.mjs"])
  }
})
