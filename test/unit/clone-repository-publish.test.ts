// Clone repo's clone (src/clone/repository.ts) with the real Git and scratch repositories.
// Covers B28 (clone without hooks, publication without replacing anything (D6), failure, cancellation) and the part of B33
// that is Git's. Publication has two ways (see the module's header). Off macOS both variants of a test take the fallback.
import { test } from "node:test"
import assert from "node:assert/strict"
import {
  chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync,
  symlinkSync, writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { prepareClone, verifiedBare } from "../../src/clone/repository.ts"
import { Refusal } from "../../src/git/run.ts"
import { ScratchGit, isRunning, waitFor } from "../support/git-fixture.ts"
import { ID, SSH, WAYS, MACOS_ONLY, setUp, cloningApp } from "../support/cloning.ts"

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
    const hook = scratch.path("bin/fixture-hook")   // a file of its own, as it's copied
    writeFileSync(hook, `#!/bin/sh\necho "$*" >>'${log}'\ncat >/dev/null\n`, { mode: 0o755 })
    configure(scratch, hook, code)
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
