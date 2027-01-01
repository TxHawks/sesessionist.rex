// Clone repo's staging directory (src/clone/repository.ts) when others move, replace or delete it or its parent.
// Covers B28 (cleanup of what is ours only (D6)) and the part of B33 that is Git's: where a kept clone is. Publication has two
// ways (see the module's header). Off macOS both variants of a test take the fallback.
import { test } from "node:test"
import type { TestContext } from "node:test"
import assert from "node:assert/strict"
import fs, {
  chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync,
  writeFileSync,
} from "node:fs"
import { syncBuiltinESMExports } from "node:module"
import { basename, dirname, join } from "node:path"
import { prepareClone, verifiedBare } from "../../src/clone/repository.ts"
import { Refusal } from "../../src/git/run.ts"
import { isRunning, waitFor } from "../support/git-fixture.ts"
import { ID, WAYS, MACOS_ONLY, setUp, cloningApp } from "../support/cloning.ts"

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
