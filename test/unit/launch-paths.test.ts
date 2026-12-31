// Covers A25 and B3 (project roots), B16 (creating a directory), B17 (zoxide),
// B20 (created-directory identity) and B21's source recheck. Temp directories and a
// stand-in zoxide only.

import assert from "node:assert/strict"
import {
  chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync,
  rmdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test, type TestContext } from "node:test"
import { createFinder } from "../../src/folders/finder.ts"
import {
  createDirectory, displayPath, expandHome, parseZoxide, pinCreatedDirectory, projectRoot, queryZoxide, resolveSource,
  sameDirectory, unchangedDirectory, verifyCreatedDirectory, type NewDirectory,
} from "../../src/launch/paths.ts"
import type { Preset, Project } from "../../src/types.ts"

function scratch(t: TestContext): { home: string; base: string } {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "sst-paths-")))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const base = join(home, "sources")
  mkdirSync(base)
  return { home, base }
}

const project = (root: string): Project => ({ preset: "dev", name: "Atlas", root })
const preset = (base_dir?: string): Preset => ({ tabs: [], ...(base_dir === undefined ? {} : { base_dir }) })

/** A new directory as the folder screen shows it before it's created. */
function reviewed(home: string, folder: string, name: string): NewDirectory {
  const finder = createFinder({ home, env: {}, definitions: { version: 1, presets: {}, projects: {} } })
  const { creation } = finder.search({ folder, text: name })
  assert.equal(creation?.state, "new")
  return (creation as typeof creation & { state: "new" }).row
}

// --- Roots and typed paths

test("only a leading ~ or ${HOME} component expands", () => {
  assert.equal(expandHome("~", "/h"), "/h")
  assert.equal(expandHome("~/a", "/h"), "/h/a")
  assert.equal(expandHome("${HOME}/a", "/h"), "/h/a")
  for (const literal of ["~other/a", "${HOME}x", "$HOME/a", "a/~/b", "/~"]) assert.equal(expandHome(literal, "/h"), literal)
  assert.throws(() => expandHome("~/a", ""), /HOME is not an absolute path/) // never "/a"
})

test("a relative project root uses the preset's base directory, or HOME without one", (t) => {
  const { home, base } = scratch(t)
  mkdirSync(join(base, "my project"))
  mkdirSync(join(home, "my project"))
  assert.deepEqual(projectRoot(project("my project"), preset(base), home), { ok: true, path: join(base, "my project") })
  assert.deepEqual(projectRoot(project("my project"), preset(), home), { ok: true, path: join(home, "my project") })
})

test("a relative root can't traverse a missing base, and .. follows a linked one", (t) => {
  const { home } = scratch(t)
  const missing = join(home, "missing")
  mkdirSync(join(home, "exists"))
  assert.deepEqual(projectRoot(project("../exists"), preset(missing), home), {
    ok: false, reason: `Directory not found: ${missing}/../exists`, path: `${missing}/../exists`,
  })
  mkdirSync(join(home, "nested/base"), { recursive: true })
  mkdirSync(join(home, "nested/exists"))
  symlinkSync("nested/base", missing)
  assert.deepEqual(projectRoot(project("../exists"), preset(missing), home), {
    ok: true, path: join(home, "nested/exists"),
  })
})

test("only a relative root needs its preset", (t) => {
  const { home, base } = scratch(t)
  assert.deepEqual(projectRoot(project(base), undefined, home), { ok: true, path: base })
  assert.deepEqual(projectRoot(project("sources"), undefined, home), {
    ok: false, reason: "Missing layout: dev", path: "sources",
  })
})

test("a missing base allows absolute and leading-home paths, not relative ones", (t) => {
  const { home } = scratch(t)
  const base = join(home, "gone")
  mkdirSync(join(home, "work"))
  for (const typed of [join(home, "work"), "~/work", "${HOME}/work", "~/work/"]) {
    assert.deepEqual(resolveSource(typed, base, home), { ok: true, path: join(home, "work") }, typed)
  }
  assert.deepEqual(resolveSource("work", base, home), { ok: false, reason: `Directory not found: ${base}/work` })
})

test("a relative path uses HOME without a base, never the launcher's directory", (t) => {
  const { home } = scratch(t)
  assert.ok(existsSync("test/unit"), "the tests run from the repository root")
  assert.deepEqual(resolveSource("test/unit", undefined, home), {
    ok: false, reason: `Directory not found: ${home}/test/unit`,
  })
  assert.deepEqual(resolveSource("test/unit", undefined, ""), {
    ok: false, reason: "Relative paths need an absolute layout base directory or HOME.",
  })
})

test("a source must be a usable directory; a link resolves to its target", (t) => {
  const { home, base } = scratch(t)
  writeFileSync(join(home, "file"), "")
  symlinkSync(base, join(home, "$(touch pwned)"))
  assert.deepEqual(resolveSource("$(touch pwned)", undefined, home), { ok: true, path: base })
  assert.deepEqual(resolveSource("", base, home), { ok: false, reason: "Enter a directory." })
  assert.deepEqual(resolveSource("file", undefined, home), { ok: false, reason: `Directory not found: ${home}/file` })
  if (process.getuid?.() === 0) return // root can read anything
  chmodSync(base, 0o300)
  const refused = resolveSource("sources", undefined, home)
  chmodSync(base, 0o700)
  assert.deepEqual(refused, { ok: false, reason: `Directory not accessible: ${base}` })
})

test("a recorded source stays valid until the path leads elsewhere", (t) => {
  const { home, base } = scratch(t)
  const source = join(base, "original")
  mkdirSync(source)
  assert.deepEqual(unchangedDirectory(source), { ok: true, path: source })
  rmdirSync(source)
  symlinkSync(home, source)
  assert.deepEqual(unchangedDirectory(source), { ok: false, reason: `Selected directory changed: ${source}` })
  unlinkSync(source)
  assert.deepEqual(unchangedDirectory(source), { ok: false, reason: `Directory not found: ${source}` })
})

test("a source typed in another case keeps the form it was typed in", (t) => {
  const { home, base } = scratch(t)
  const typed = join(home, "SOURCES")
  if (!existsSync(typed)) return t.skip("case-sensitive filesystem")
  assert.notEqual(typed, base)
  assert.deepEqual(resolveSource("SOURCES", undefined, home), { ok: true, path: typed })
  assert.deepEqual(unchangedDirectory(typed), { ok: true, path: typed })
})

test("a dangling link, what's in a file, and the way through a missing directory aren't sources", (t) => {
  const { home, base } = scratch(t)
  symlinkSync("nowhere", join(base, "link"))
  writeFileSync(join(base, "file"), "")
  for (const path of ["link", "link/", "file/child", "gone/.."]) {
    assert.deepEqual(resolveSource(path, base, home), { ok: false, reason: `Directory not found: ${base}/${path}` })
  }
})

test("a path with unprintable characters is shown escaped, and quoted", () => {
  assert.equal(displayPath("/bad\u202ename"), "'/bad\\u202ename'")
  assert.equal(displayPath("/bad\nname"), "'/bad\\nname'")
  assert.equal(displayPath("/it's plain · \u{f0f8d}"), "'/it\\'s plain · \\U000f0f8d'") // private-use glyph
  assert.equal(displayPath("/it's plain"), "/it's plain")
})

// --- Creating a directory

test("create goes through a linked parent and takes one level at a time", (t) => {
  const { home, base } = scratch(t)
  symlinkSync(home, join(base, "alias"))
  const parent = join(home, "parent $(touch pwned)")
  const created = createDirectory(reviewed(home, join(base, "alias"), "parent $(touch pwned)"))
  assert.ok(created.ok)
  assert.equal(created.path, parent)
  const inner = createDirectory(reviewed(home, created.path, "nested"))
  assert.ok(inner.ok)
  assert.deepEqual(readdirSync(parent), ["nested"])
})

for (const change of ["replaced", "vanished", "retargeted", "moved"] as const) {
  test(`create stops if the reviewed parent was ${change}`, (t) => {
    const { home, base } = scratch(t)
    const parent = join(base, "parent")
    const other = join(base, "other")
    const alias = join(home, "alias")
    mkdirSync(parent)
    symlinkSync(parent, alias)
    const row = reviewed(home, alias, "new")
    assert.equal(row.path, join(parent, "new"))
    if (change === "retargeted") {
      mkdirSync(other)
      unlinkSync(alias)
      symlinkSync(other, alias)
    } else {
      renameSync(parent, other)
      if (change === "replaced") mkdirSync(parent)
      if (change === "moved") symlinkSync(other, parent) // same directory, no longer where it was shown
    }
    assert.deepEqual(createDirectory(row), {
      ok: false,
      reason: change === "vanished"
        ? `No such file or directory: ${alias}/`
        : `Parent directory changed; review the path before creating: ${parent}/new`,
    })
    for (const directory of [parent, other]) assert.equal(existsSync(join(directory, "new")), false)
  })
}

test("create never adopts an entry someone else made first", (t) => {
  const { home, base } = scratch(t)
  const row = reviewed(home, base, "claimed")
  writeFileSync(join(base, "claimed"), "another creator")
  assert.deepEqual(createDirectory(row), { ok: false, reason: `File already exists: ${base}/claimed` })
  assert.equal(readFileSync(join(base, "claimed"), "utf8"), "another creator")
  unlinkSync(join(base, "claimed"))
  mkdirSync(join(base, "claimed")) // a directory would be usable, but it isn't ours
  assert.deepEqual(createDirectory(row), { ok: false, reason: `File already exists: ${base}/claimed` })
})

test("a created directory is recognised after use, and not once it is gone or replaced", (t) => {
  const { home, base } = scratch(t)
  const created = createDirectory(reviewed(home, base, "new project"))
  assert.ok(created.ok)
  const { path } = created
  const identity = JSON.parse(JSON.stringify(created.identity)) // as it reaches the creation job
  writeFileSync(join(path, "user work"), "keep me")
  assert.deepEqual(verifyCreatedDirectory(path, identity), { ok: true })
  assert.equal(sameDirectory(path, identity), true)

  rmSync(path, { recursive: true })
  assert.equal(sameDirectory(path, identity), false)
  assert.deepEqual(verifyCreatedDirectory(path, identity), {
    ok: false, reason: `Created directory is no longer at this path: ${path}`,
  })

  const replaced = {
    ok: false, reason: `Created directory was replaced: ${path}\nNo session creation was requested this time.`,
  }
  mkdirSync(path)
  assert.deepEqual(verifyCreatedDirectory(path, identity), replaced)
  assert.equal(sameDirectory(path, identity), false)
  assert.ok(existsSync(path), "the replacement is left alone")
})

test("a link to the created directory, or its recycled inode, is a replacement", (t) => {
  const { home, base } = scratch(t)
  const created = createDirectory(reviewed(home, base, "new"))
  assert.ok(created.ok)
  const { path, identity } = created
  assert.equal(sameDirectory(path, { ...identity, birthtimeMs: identity.birthtimeMs! - 1 }), false)
  renameSync(path, join(base, "moved"))
  symlinkSync("moved", path)
  assert.equal(sameDirectory(path, identity), false)
  assert.equal(sameDirectory(join(base, "moved"), identity), true)
})

test('a pinned directory is told from a replacement that the recorded numbers would match', (t) => {
  const { home, base } = scratch(t)
  const created = createDirectory(reviewed(home, base, "new"))
  assert.ok(created.ok)
  const { path, identity } = created
  const opened = pinCreatedDirectory(path, identity)
  assert.ok(opened.ok)
  const { pin } = opened
  t.after(() => pin.close())
  writeFileSync(join(path, "user work"), "keep me")
  assert.deepEqual(pin.verify(), { ok: true })

  const replaced = {
    ok: false, reason: `Created directory was replaced: ${path}\nNo session creation was requested this time.`,
  }
  renameSync(path, join(base, "moved"))
  assert.deepEqual(pin.verify(), { ok: false, reason: `Created directory is no longer at this path: ${path}` })
  symlinkSync("moved", path)
  assert.deepEqual(pin.verify(), replaced)
  unlinkSync(path)
  mkdirSync(path)
  // As with a recycled inode and no birth time.
  const { dev, ino } = lstatSync(path)
  Object.assign(identity, { dev, ino, birthtimeMs: undefined })
  assert.deepEqual(verifyCreatedDirectory(path, identity), { ok: true })
  assert.deepEqual(pin.verify(), replaced)
  rmdirSync(path)
  renameSync(join(base, "moved"), path)
  assert.deepEqual(pin.verify(), { ok: true })
})

test("a created directory that isn't at its path any more, or can't be opened, can't be pinned", (t) => {
  const { home, base } = scratch(t)
  const created = createDirectory(reviewed(home, base, "new"))
  assert.ok(created.ok)
  const { path, identity } = created
  if (process.getuid?.() !== 0) { // root can read anything
    chmodSync(path, 0o300)
    assert.deepEqual(pinCreatedDirectory(path, identity), {
      ok: false, reason: `Cannot verify the created directory: ${path}\nPermission denied: ${path}`,
    })
    chmodSync(path, 0o700)
  }
  renameSync(path, join(base, "moved"))
  assert.deepEqual(pinCreatedDirectory(path, identity), {
    ok: false, reason: `Created directory is no longer at this path: ${path}`,
  })
  for (const replace of [() => mkdirSync(path), () => symlinkSync("moved", path), () => writeFileSync(path, "")]) {
    replace()
    assert.deepEqual(pinCreatedDirectory(path, identity), {
      ok: false, reason: `Created directory was replaced: ${path}\nNo session creation was requested this time.`,
    })
    rmSync(path, { recursive: true })
  }
})

// --- zoxide

function standIn(t: TestContext, script?: string): NodeJS.ProcessEnv {
  const { home } = scratch(t)
  if (script !== undefined) {
    writeFileSync(join(home, "zoxide"), `#!/bin/sh\n[ "$*" = "query --list" ] || exit 9\n${script}\n`, { mode: 0o755 })
  }
  return { PATH: home } // never the host's zoxide or its database
}

for (const [script, message] of [
  [undefined, "zoxide not found on PATH."],
  ["echo /partial; exit 7", "zoxide query failed (exit 7)."],
  [":", "zoxide returned no directories."],
  ["echo relative/path", "zoxide returned no directories."],
  ["kill -TERM $$", "zoxide query failed (exit 143)."],
] as const) {
  test(`an unsuccessful zoxide query offers no directories: ${script ?? "not installed"}`, async (t) => {
    assert.deepEqual(parseZoxide(await queryZoxide({ env: standIn(t, script) })), { ok: false, message })
  })
}

test("a zoxide file that can't be executed counts as missing", async (t) => {
  const env = standIn(t, "echo /a")
  chmodSync(join(env.PATH!, "zoxide"), 0o644)
  assert.deepEqual(parseZoxide(await queryZoxide({ env })), { ok: false, message: "zoxide not found on PATH." })
})

test("zoxide's absolute paths are kept literally and in order", async (t) => {
  const env = standIn(t, "printf '%s\\n' '/b $(touch pwned)' relative '' '/a  '; printf /unterminated")
  assert.deepEqual(parseZoxide(await queryZoxide({ env })), { ok: true, dirs: ["/b $(touch pwned)", "/a  ", "/unterminated"] })
})

test("a failure adds only the first line of zoxide's error, cut and without escapes", () => {
  const failed = (stderr: string) => parseZoxide({ code: 1, stdout: "/partial\n", stderr })
  assert.deepEqual(failed("\u001b[31mdatabase\u0007 locked\u001b[0m\nsecond line\n"), {
    ok: false, message: "zoxide query failed (exit 1).\ndatabase  locked",
  })
  assert.deepEqual(failed("😀".repeat(300)), {
    ok: false, message: `zoxide query failed (exit 1).\n${"😀".repeat(240)}`,
  })
})

test("a spawn failure other than a missing command keeps its reason", () => {
  assert.deepEqual(parseZoxide({ spawnError: "spawn zoxide EMFILE" }), {
    ok: false, message: "Couldn't run zoxide.\nspawn zoxide EMFILE",
  })
  assert.deepEqual(parseZoxide({ spawnError: "ENOENT" }), { ok: false, message: "zoxide not found on PATH." })
})
