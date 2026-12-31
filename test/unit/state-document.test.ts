// The v1 launch history document (src/state/document.ts).
// Covers A65 (path), A66 (schema), A67 (read statuses, reading
// never writes), A68 (other versions), A69 (saving, damage backups), A70 as
// changed by D2 (atomic writes; symbolic links are refused, review-core
// finding 2), A71 (the four operations and their refusals),
// A72 (launch), A73 (switch), A74 (remove, clear), A75 (capacity), A76
// (associations are kept). Also review-final, core finding 2 (a save stays in the
// directory that was checked, or is refused), with what review-round3 found left
// of it: the directory itself must be held, and be the one that was seen. A79 is
// covered as far as this module goes: reading isn't a use, and a refused
// operation saves nothing.
import { afterEach, beforeEach, mock, test } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import fs from "node:fs"
import { homedir, tmpdir } from "node:os"
import { dirname, join } from "node:path"
import {
  applyOp, CAPACITY, defaultStatePath, originsEqual, parseStrictJson, readState, saveOp, validateDocument,
} from "../../src/state/document.ts"
import type { StateOp } from "../../src/state/document.ts"
import type { AdhocOrigin, Association, Origin, ProjectOrigin, StateDoc } from "../../src/types.ts"

let tmp: string
let dir: string
let path: string

beforeEach(() => {
  tmp = fs.mkdtempSync(join(tmpdir(), "sst-state-"))
  path = defaultStatePath({ XDG_STATE_HOME: tmp })
  dir = join(tmp, "rex/sesessionist")
})

afterEach(() => {
  mock.restoreAll()
  fs.rmSync(tmp, { recursive: true, force: true })
})

const project = (project_id: string): ProjectOrigin => ({ kind: "project", project_id })
const adhoc = (preset_id: string, source_dir: string, base_name: string): AdhocOrigin =>
  ({ kind: "adhoc", preset_id, source_dir, base_name })
const record = (root: string, preset_id: string, origin: Origin): Association => ({ origin, preset_id, root })
const launch = (session_id: string, origin: Origin, preset_id = "dev", root = "/workspace"): StateOp =>
  ({ op: "launch", session_id, origin, preset_id, root })
const document = (entries: unknown[] = [], sessions: object = {}): any => ({ version: 1, entries, sessions })

/** `doc` with ordinary objects, for deepEqual. */
const plain = (doc: StateDoc | undefined) => JSON.parse(JSON.stringify(doc))
const saved = () => JSON.parse(fs.readFileSync(path, "utf8"))

function write(file: string, content: unknown): Buffer {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(typeof content === "string" ? content : JSON.stringify(content))
  fs.mkdirSync(join(file, ".."), { recursive: true })
  fs.writeFileSync(file, bytes)
  return bytes
}

/** Every file under the scratch state root with its bytes. */
function tree(): Record<string, string> {
  const files: Record<string, string> = {}
  for (const name of fs.readdirSync(tmp, { recursive: true, encoding: "utf8" }).sort()) {
    const file = join(tmp, name)
    if (fs.statSync(file).isFile()) files[name] = fs.readFileSync(file, "latin1")
  }
  return files
}

/** Everything under the scratch root, links not followed: kind, mode, identity, times and content. Reading changes none of it. */
function snapshot(at = tmp): Record<string, unknown> {
  const { mode, ino, nlink, mtimeNs, ctimeNs } = fs.lstatSync(at, { bigint: true })
  const own = { mode, ino, nlink, mtimeNs, ctimeNs }
  const type = fs.lstatSync(at)
  if (type.isSymbolicLink()) return { [at]: { ...own, to: fs.readlinkSync(at) } }
  if (!type.isDirectory()) return { [at]: { ...own, bytes: fs.readFileSync(at, "latin1") } }
  const names = fs.readdirSync(at).sort()
  return Object.assign({ [at]: { ...own, names } }, ...names.map((name) => snapshot(join(at, name))))
}

const backups = () => fs.readdirSync(dir).filter((name) => name.startsWith("mru.json.damaged.")).map((name) => join(dir, name))

// ---- Paths ----

test("the state lives in the state home", () => {
  assert.equal(defaultStatePath({ XDG_STATE_HOME: "/state", HOME: "/home/me" }), "/state/rex/sesessionist/mru.json")
  for (const XDG_STATE_HOME of [undefined, "", "relative/state"]) {
    assert.equal(defaultStatePath({ XDG_STATE_HOME, HOME: "/home/me" }), "/home/me/.local/state/rex/sesessionist/mru.json")
  }
  assert.equal(defaultStatePath({}), join(homedir(), ".local/state/rex/sesessionist/mru.json"))
})

// ---- Strict JSON ----

test("strict JSON returns what JSON.parse does when every key is unique", () => {
  const text = ' {"a": [1.5, {"a": "x\\"}{,:[]"}, {"a": null}], "b" : {"a": -2e3, "": true}, "c\\\\": "a", "d": []}\n'
  assert.deepEqual(parseStrictJson(text), JSON.parse(text))
  assert.equal(parseStrictJson('"a"'), "a")
})

test("strict JSON rejects a repeated key at any depth, however it is escaped", () => {
  for (const text of [
    '{"a": 1, "a": 1}',
    '{"a": {"x": 1}, "b": 2, "a": 3}',
    '[{"b": [{"a": "a", "c": {}, "a": []}]}]',
    '{"a": 1, "\\u0061": 2}',
  ]) assert.throws(() => parseStrictJson(text), /duplicate key "a"/, text)
  assert.throws(() => parseStrictJson('{"a": 1,}'), SyntaxError)
})

// ---- Schema ----

test("a full valid document is accepted unchanged", () => {
  const value = document(
    [project("atlas"), adhoc("dev", "/src/bare", "topic · one"), adhoc("dev", "/src/bare", "x".repeat(127) + "🦀")],
    { "session:1": record("/src/atlas", "base", project("atlas")), "session:2": record("/w", "dev", adhoc("dev", "/w", "w")) },
  )
  assert.deepEqual(plain(validateDocument(value)), value)
})

test("anything but the exact v1 schema is refused, with a reason", () => {
  const good = record("/src", "dev", project("a"))
  const cases: Array<[unknown, RegExp]> = [
    [null, /exactly version, entries and sessions/],
    [[], /exactly version, entries and sessions/],
    [{ version: 1, entries: [] }, /exactly version, entries and sessions/],
    [{ ...document(), future: true }, /exactly version, entries and sessions/],
    [{ ...document(), version: true }, /^version:/],
    [{ ...document(), version: "1" }, /^version:/],
    [{ ...document(), version: 2 }, /^version:/],
    [{ ...document(), entries: {} }, /^entries: expected a list/],
    [document(Array.from({ length: 16 }, (_, i) => project(String(i)))), /^entries: more than 15/],
    [document([project("a"), adhoc("p", "/s", "n"), { project_id: "a", kind: "project" }]), /^entries\[2\]: duplicate/],
    [document([], []), /^sessions: expected an object/],
    [document([], { "session:1": { ...good, name: "x" } }), /^sessions\["session:1"\]/],
    [document([], { "session:1": { root: "/src", preset_id: "dev" } }), /^sessions\["session:1"\]/],
    [document([], { "session:1": { ...good, root: "src" } }), /^sessions\["session:1"\]/],
    [document([], { "session:1": { ...good, preset_id: "" } }), /^sessions\["session:1"\]/],
    [document([], { "session:1": { ...good, origin: project("") } }), /^sessions\["session:1"\]/],
  ]
  for (const [value, reason] of cases) assert.throws(() => validateDocument(value), { message: reason }, JSON.stringify(value))
})

test("origins need exact keys and replayable values", () => {
  const good = adhoc("dev", "/src", "name")
  for (const entry of [
    "project", null, {}, { kind: "project" }, { kind: "session", project_id: "a" }, { ...project("a"), name: "a" },
    project(""), project("a\0b"), project("\ud800"), { kind: "project", project_id: 7 },
    { ...good, kind: "project" }, { ...good, root: "/src" }, { ...good, preset_id: "" },
    { ...good, source_dir: "src" }, { ...good, source_dir: "/a\0b" }, { ...good, source_dir: ["/src"] },
    ...["", " name", "name ", "name\u00a0", "bad\tname", "bad\u0085name", "x".repeat(129), "\udc00"]
      .map((base_name) => ({ ...good, base_name })),
  ]) assert.throws(() => validateDocument(document([entry])), /^Error: entries\[0\]: not a valid launch origin/, JSON.stringify(entry))
})

test("a zero-width no-break space isn't whitespace", () => {
  const entry = adhoc("dev", "/src", "\ufeffname\ufeff")
  assert.deepEqual(validateDocument(document([entry])).entries, [entry])
})

test("session IDs must be visible text without controls", () => {
  const association = record("/src", "dev", project("a"))
  for (const id of ["", " \u3000", "a\nb", "a\u009bb", "a\0", "\ud800"]) {
    assert.throws(() => validateDocument(document([], { [id]: association })), /unusable session ID/, JSON.stringify(id))
  }
  const doc = validateDocument(document([], { " session 1": association }))
  assert.deepEqual(Object.keys(doc.sessions), [" session 1"])
})

test("session IDs never collide with Object.prototype members", () => {
  write(path, `{"version":1,"entries":[],"sessions":{"__proto__":${JSON.stringify(record("/src", "dev", project("a")))}}}`)
  const result = saveOp(path, launch("constructor", project("b")))
  assert.equal(result.ok, true)
  assert.deepEqual(Object.keys(readState(path).doc.sessions), ["__proto__", "constructor"])
  assert.equal(readState(path).doc.sessions["toString"], undefined)
})

test("origins are compared by every field", () => {
  const twin = adhoc("dev", "/src", "twins")
  assert.equal(originsEqual(twin, { base_name: "twins", source_dir: "/src", preset_id: "dev", kind: "adhoc" }), true)
  assert.equal(originsEqual(project("a"), project("a")), true)
  for (const other of [adhoc("gone", "/src", "twins"), adhoc("dev", "/src2", "twins"), adhoc("dev", "/src", "twin"), project("dev")]) {
    assert.equal(originsEqual(twin, other), false, JSON.stringify(other))
    assert.equal(originsEqual(other, twin), false, JSON.stringify(other))
  }
  assert.equal(originsEqual(project("a"), project("b")), false)
})

// ---- Reading ----

test("a missing file or directory is absent, and reading creates nothing", () => {
  const read = readState(path)
  assert.equal(read.status, "absent")
  assert.equal(read.path, path)
  assert.deepEqual(plain(read.doc), document())
  assert.deepEqual(fs.readdirSync(tmp), [])
})

const damaged: Record<string, string | Buffer> = {
  "future version": '{"version":29,"future":true}\n',
  "version 2": '{"version":2,"entries":[],"sessions":{}}',
  "boolean version": '{"version":true,"entries":[],"sessions":{}}',
  "float version": '{"version":1.0,"entries":[],"sessions":{}}',
  "exponent version": '{"version":1e0,"entries":[],"sessions":{}}',
  "malformed number": '{"version":01,"sessions":{},"entries":[]}\n',
  "invalid UTF-8": Buffer.from('{"version":1,"sessions":{},"entries":[{"kind":"project","project_id":"\xff"}]}\r\n', "latin1"),
  "byte order mark": '\ufeff{"version":1,"entries":[],"sessions":{}}',
  "duplicate key": '{"version":1,"entries":[],"sessions":{},"entries":[]}',
  "duplicate origin": JSON.stringify(document([project("example"), project("example")])),
  "escaped lone surrogate": '{"version":1,"entries":[{"kind":"project","project_id":"\\ud800"}],"sessions":{}}',
  "deep nesting": "[".repeat(200_000) + "]".repeat(200_000),
  "truncated": "{truncated",
  "empty file": "",
}

test("damaged or incompatible content reads as damaged and is left alone", () => {
  for (const [damage, content] of Object.entries(damaged)) {
    write(path, content)
    const before = tree()
    const read = readState(path)
    assert.equal(read.status, "damaged", damage)
    assert.deepEqual(plain(read.doc), document(), damage)
    assert.deepEqual(tree(), before, damage)
  }
})

test("what can't be read is unreadable, never absent, and is not replaced", (t) => {
  const cases: Record<string, () => void> = {
    "a directory": () => fs.mkdirSync(path, { recursive: true }),
    "a dangling symlink": () => { fs.mkdirSync(dir, { recursive: true }); fs.symlinkSync("nowhere", path) },
    "a parent that is a file": () => write(dir, "not a directory"),
  }
  if (process.getuid?.() !== 0) {
    cases["a file without read permission"] = () => { write(path, document([project("a")])); fs.chmodSync(path, 0o000) }
  } else t.diagnostic("running as root: skipped the permission case")
  for (const [what, arrange] of Object.entries(cases)) {
    fs.rmSync(dir, { recursive: true, force: true })
    arrange()
    const read = readState(path)
    assert.equal(read.status, "unreadable", what)
    assert.deepEqual(plain(read.doc), document(), what)
    const shape = () => [fs.lstatSync(dir).mode, fs.lstatSync(dir).isDirectory() ? fs.readdirSync(dir) : fs.readFileSync(dir, "utf8")]
    const before = shape()
    const result = saveOp(path, { op: "clear" })
    assert.equal(result.ok, false, what)
    assert.equal(result.error, `Couldn't read or verify the existing session state, so it was left untouched.\n${path}\n${read.error}`)
    assert.deepEqual(shape(), before, what)
  }
})

// ---- Operations ----

test("a launch promotes its origin and records the session, without changing its input", () => {
  const before = document([project("a"), project("b")], { old: record("/old", "p", project("a")) })
  const doc = validateDocument(structuredClone(before))
  const after = applyOp(doc, launch("new", project("b"), "base", "/b"))
  assert.deepEqual(plain(after), document([project("b"), project("a")],
    { old: record("/old", "p", project("a")), new: record("/b", "base", project("b")) }))
  assert.deepEqual(plain(doc), before)
})

test("a switch only promotes, and can bring back an evicted origin", () => {
  const newer = Array.from({ length: CAPACITY }, (_, i) => project(String(i)))
  const sessions = { beta: record("/src/atlas", "base", project("atlas")) }
  const after = applyOp(validateDocument(document(newer, sessions)), { op: "switch", session_id: "beta", origin: project("atlas") })
  assert.deepEqual(plain(after), document([project("atlas"), ...newer.slice(0, -1)], sessions))
})

test("a sixteenth launch evicts only the least recently used entry and no association", () => {
  for (let i = 0; i < CAPACITY; i++) assert.equal(saveOp(path, launch(`s${i}`, project(String(i)))).ok, true)
  saveOp(path, launch("again", project("0"))) // now 1 is the oldest
  saveOp(path, launch("s15", project("15")))
  const doc = readState(path).doc
  assert.deepEqual(doc.entries, ["15", "0", "14", "13", "12", "11", "10", "9", "8", "7", "6", "5", "4", "3", "2"].map(project))
  assert.equal(Object.keys(doc.sessions).length, 17)
  assert.deepEqual(doc.sessions.s1, record("/workspace", "dev", project("1")))
})

test("remove deletes the exact origin and clear only the entries, both keeping associations", () => {
  const keep = adhoc("dev", "/base", "twins")
  const remove = adhoc("gone", "/base", "twins")
  const sessions = { other: record("/base", "gone", remove) }
  write(path, document([keep, remove, project("oldest")], sessions))
  assert.equal(saveOp(path, { op: "remove", origin: remove }).ok, true)
  assert.deepEqual(saved(), document([keep, project("oldest")], sessions))
  assert.equal(saveOp(path, { op: "clear" }).ok, true)
  assert.deepEqual(saved(), document([], sessions))
})

// ---- Saving ----

test("a save starts from the file as it is now, not as it was read before", () => {
  write(path, document([project("archived")]))
  readState(path)
  const newest = project("newest")
  const sessions = { current: record("/home", "dev", newest) }
  write(path, document([newest, project("archived")], sessions))
  const result = saveOp(path, { op: "remove", origin: project("archived") })
  assert.deepEqual(plain(result.doc), document([newest], sessions))
  assert.deepEqual(saved(), document([newest], sessions))
})

test("the file is written as indented JSON, with its text unescaped", () => {
  // Expected text from Python's json.dumps(..., ensure_ascii=False, indent=2) + "\n".
  assert.equal(saveOp(path, launch("session:1", adhoc("dev", "/src/é\u007f\u2028", 'a "b" \\ 🦀'), "dev", "/w\t")).ok, true)
  assert.equal(fs.readFileSync(path, "utf8"), `{
  "version": 1,
  "entries": [
    {
      "kind": "adhoc",
      "preset_id": "dev",
      "source_dir": "/src/é\u007f\u2028",
      "base_name": "a \\"b\\" \\\\ 🦀"
    }
  ],
  "sessions": {
    "session:1": {
      "origin": {
        "kind": "adhoc",
        "preset_id": "dev",
        "source_dir": "/src/é\u007f\u2028",
        "base_name": "a \\"b\\" \\\\ 🦀"
      },
      "preset_id": "dev",
      "root": "/w\\t"
    }
  }
}
`)
  fs.rmSync(path)
  saveOp(path, { op: "clear" })
  assert.equal(fs.readFileSync(path, "utf8"), '{\n  "version": 1,\n  "entries": [],\n  "sessions": {}\n}\n')
})

test("successive saves keep a backup of each damaged document", () => {
  const kept: Record<string, string> = {}
  for (const [index, [damage, content]] of Object.entries(damaged).entries()) {
    const original = write(path, content)
    const result = saveOp(path, launch(`session-${index}`, project("example")))
    assert.equal(result.ok, true, damage)
    const added = backups().filter((file) => !(file in kept))
    assert.equal(added.length, 1, damage)
    assert.equal(result.notice, `Previous session state was damaged or incompatible.\nBackup: ${added[0]}`)
    assert.deepEqual([result.damaged, result.otherNotice], [true, undefined], damage)
    kept[added[0]!] = original.toString("latin1")
    for (const [file, bytes] of Object.entries(kept)) assert.equal(fs.readFileSync(file, "latin1"), bytes, damage)
    assert.deepEqual(saved(), document([project("example")], { [`session-${index}`]: record("/workspace", "dev", project("example")) }))
  }
})

test("a save without damage has no notice and leaves only the state file", () => {
  const first = saveOp(path, launch("s1", project("a")))
  const second = saveOp(path, launch("s2", project("b")))
  assert.deepEqual([first.notice, first.error, second.notice, second.error], [undefined, undefined, undefined, undefined])
  assert.deepEqual(fs.readdirSync(dir).sort(), ["mru.json"])
})

test("if the damaged file can't be backed up, it stays and nothing is saved", () => {
  const original = write(path, "{truncated")
  mock.method(fs, "writeFileSync", () => { throw new Error("ENOSPC: no space left on device") })
  const result = saveOp(path, launch("s", project("a")))
  mock.restoreAll()
  assert.equal(result.ok, false)
  assert.match(result.error!, /^Couldn't back up damaged or incompatible session state, so it was left untouched\.\n.*\nENOSPC/)
  assert.deepEqual(fs.readFileSync(path), original)
  assert.deepEqual(fs.readdirSync(dir), ["mru.json"])
})

test("a write that fails halfway leaves the previous document whole and no temporary file", () => {
  const original = write(path, document([project("a")]))
  const real = fs.writeFileSync
  mock.method(fs, "writeFileSync", (file: fs.PathOrFileDescriptor, data: Uint8Array) => {
    real(file, data.subarray(0, 10))
    throw new Error("ENOSPC: no space left on device")
  })
  const result = saveOp(path, { op: "clear" })
  mock.restoreAll()
  assert.equal(result.ok, false)
  assert.match(result.error!, /^Couldn't write the session state, so it was left untouched\.\n.*\nENOSPC/)
  assert.deepEqual(fs.readFileSync(path), original)
  assert.deepEqual(fs.readdirSync(dir), ["mru.json"])
})

test("a read-only state file is refused, although a rename could replace it", (t) => {
  if (process.getuid?.() === 0) return t.skip("root can write read-only files")
  const original = write(path, document([project("archived")]))
  fs.chmodSync(path, 0o444)
  const result = saveOp(path, { op: "remove", origin: project("archived") })
  assert.equal(result.ok, false)
  assert.ok(result.error!.includes(path))
  assert.deepEqual(fs.readFileSync(path), original)
  assert.deepEqual(fs.readdirSync(dir), ["mru.json"])
})

test("replacing the file keeps its mode", () => {
  write(path, document([project("a")]))
  fs.chmodSync(path, 0o640)
  assert.equal(saveOp(path, launch("s", project("b"))).ok, true)
  assert.equal(fs.statSync(path).mode & 0o777, 0o640)
  assert.deepEqual(saved().entries, [project("b"), project("a")])
})

test("a file that appears between the read and the write isn't overwritten", () => {
  const rival = Buffer.from(JSON.stringify(document([project("rival")])))
  const link = fs.linkSync
  let raced = false
  mock.method(fs, "linkSync", (from: string, to: string) => {
    if (to.endsWith("/mru.json")) {
      raced = true
      fs.writeFileSync(path, rival)
    }
    link(from, to)
  })
  const result = saveOp(path, launch("s", project("mine")))
  mock.restoreAll()
  assert.equal(raced, true)
  assert.equal(result.ok, false)
  assert.match(result.error!, /^Couldn't create the session state file\. Another launcher may have just created it\.\n/)
  assert.deepEqual(fs.readFileSync(path), rival)
  assert.deepEqual(fs.readdirSync(dir).sort(), ["mru.json"])
})

test("a first save that can't be made leaves nothing behind, and a later one works", () => {
  mock.method(fs, "linkSync", () => { throw failure("EPERM") })
  const result = saveOp(path, launch("s", project("a")))
  mock.restoreAll()
  assert.equal(result.ok, false)
  assert.equal(result.error, `Couldn't create the session state file.\n${path}\nEPERM: made to fail`)
  assert.deepEqual(fs.readdirSync(dir), [])
  assert.equal(readState(path).status, "absent")
  assert.equal(saveOp(path, launch("s", project("a"))).ok, true)
  assert.deepEqual([saved().entries, fs.readdirSync(dir)], [[project("a")], ["mru.json"]])
})

test("concurrent processes never leave an incomplete document or a stray file", async () => {
  // Fixture for the real race: several processes saving at once, while this one reads.
  const module = new URL("../../src/state/document.ts", import.meta.url).href
  const script = `
    const { saveOp } = await import(${JSON.stringify(module)})
    const [path, name] = process.argv.slice(1)
    for (let i = 0; i < 20; i++) {
      saveOp(path, { op: "launch", session_id: name + i, origin: { kind: "project", project_id: name + i }, preset_id: "p", root: "/" + "x".repeat(20000) })
    }`
  let running = 4
  const codes = Promise.all(["a", "b", "c", "d"].map((name) => new Promise<number | null>((resolve, reject) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", script, path, name], { stdio: ["ignore", "ignore", "inherit"] })
    child.on("error", reject)
    child.on("exit", (status) => { running--; resolve(status) })
  })))
  const seen = new Set<string>()
  while (running > 0) {
    seen.add(readState(path).status)
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.deepEqual(await codes, [0, 0, 0, 0])
  seen.delete("absent")
  assert.deepEqual([...seen], ["valid"])
  assert.equal(readState(path).doc.entries.length, CAPACITY)
  assert.deepEqual(fs.readdirSync(dir).sort(), ["mru.json"])
})

test("incomplete or invalid operations save nothing", () => {
  const original = write(path, '{ "version":1, "entries":[], "sessions":{} }\n')
  const details = /^The history update details were incomplete or invalid \(session 'sid'/
  const cases: Array<[unknown, RegExp]> = [
    [launch("sid", adhoc("dev", "/src", "bad\tname")), details],
    [launch("sid", project("a"), "dev", "relative"), details],
    [launch("sid", project("a"), ""), details],
    [{ op: "switch", session_id: "sid", origin: { kind: "project" } }, details],
    [{ op: "switch", session_id: " ", origin: project("a") }, /^The history update details were incomplete or invalid \(session ' '/],
    [{ op: "launch", session_id: "sid" }, details],
    [{ op: "remove" }, /^Couldn't update launch history\./],
    [{ op: "forget" }, /^Invalid history update\./],
  ]
  for (const [op, reason] of cases) {
    const result = saveOp(path, op as StateOp)
    assert.equal(result.ok, false, JSON.stringify(op))
    assert.match(result.error!, reason)
    assert.ok(result.error!.endsWith(`\n${path}`))
    assert.deepEqual(fs.readFileSync(path), original)
  }
  assert.deepEqual(fs.readdirSync(dir), ["mru.json"])
})

test("a state directory that can't be created is reported", () => {
  // A dangling symlink on the way: the state file is absent, but mkdir fails.
  fs.symlinkSync("nowhere", join(tmp, "rex"))
  assert.equal(readState(path).status, "absent")
  const result = saveOp(path, { op: "clear" })
  assert.equal(result.ok, false)
  assert.ok(result.error!.startsWith(`Couldn't create the session state directory.\n${path}\n`), result.error)
  assert.deepEqual(fs.readdirSync(tmp), ["rex"])
})

// ---- Only our own files ----

const OPS: StateOp[] = [launch("s", project("mine")), { op: "switch", session_id: "s", origin: project("mine") },
  { op: "remove", origin: project("old") }, { op: "clear" }]

const failure = (code: string) => Object.assign(new Error(`${code}: made to fail`), { code })

/** Neither reading nor any operation changes anything under the scratch root. */
function assertRefused(what: string, reason: RegExp) {
  const before = snapshot()
  const read = readState(path)
  assert.equal(read.status, "unreadable", what)
  assert.match(read.error!, reason, what)
  assert.deepEqual(plain(read.doc), document(), what)
  for (const op of OPS) {
    assert.deepEqual(saveOp(path, op), {
      ok: false, error: `Couldn't read or verify the existing session state, so it was left untouched.\n${path}\n${read.error}`,
    }, `${what}: ${op.op}`)
  }
  assert.deepEqual(snapshot(), before, what)
}

test("a state file or directory that is a link is refused, and nothing changes", () => {
  const elsewhere = join(tmp, "elsewhere")
  const link = (to: string, at: string) => { fs.mkdirSync(dirname(at), { recursive: true }); fs.symlinkSync(to, at) }
  const cases: Record<string, () => void> = {
    "our directory is a link": () => link(elsewhere, dir),
    "our directory is a dangling link": () => link("nowhere", dir),
    "our file is a link": () => link(join(elsewhere, "mru.json"), path),
    "our file is a relative link": () => link("../../elsewhere/mru.json", path),
  }
  for (const content of [JSON.stringify(document([project("theirs")])), "{truncated"]) {
    for (const [what, arrange] of Object.entries(cases)) {
      for (const name of fs.readdirSync(tmp)) fs.rmSync(join(tmp, name), { recursive: true })
      write(join(elsewhere, "mru.json"), content)
      arrange()
      assertRefused(`${what} (${content.slice(0, 10)})`, /is a symbolic link\./)
    }
  }
})

test("links above our directory are fine: a state home can be moved", () => {
  fs.mkdirSync(join(tmp, "disk/rex-state"), { recursive: true })
  fs.symlinkSync("disk", join(tmp, "home"))
  fs.symlinkSync("rex-state", join(tmp, "disk/rex"))
  const moved = defaultStatePath({ XDG_STATE_HOME: join(tmp, "home") })
  assert.equal(saveOp(moved, launch("s", project("new"))).ok, true)
  fs.writeFileSync(moved, "{truncated")
  const result = saveOp(moved, { op: "clear" })
  assert.equal(result.ok, true)
  assert.ok(result.notice!.includes(`\nBackup: ${moved}.damaged.`), result.notice)
  assert.deepEqual(fs.readdirSync(join(tmp, "disk/rex-state/sesessionist")).map((name) => name.replace(/\.\w{12}$/, "")).sort(),
    ["mru.json", "mru.json.damaged"])
})

test("a link that appears while our directory is being made is refused", () => {
  const elsewhere = join(tmp, "elsewhere")
  write(join(elsewhere, "mru.json"), document([project("theirs")]))
  fs.mkdirSync(dirname(dir))
  const before = snapshot(elsewhere)
  mock.method(fs, "mkdirSync", () => { fs.symlinkSync(elsewhere, dir) })
  const result = saveOp(path, { op: "clear" })
  mock.restoreAll()
  assert.equal(result.ok, false)
  assert.match(result.error!, /^Couldn't create the session state directory\.\n.*\n.* is a symbolic link\./)
  assert.deepEqual(snapshot(elsewhere), before)
})

// ---- The held directory ----

/** Run `act` just before the `count`th call that changes the file system. Returns whether there was one, so far. */
function beforeChange(count: number, act: () => void): () => boolean {
  let seen = 0
  const step = () => { if (++seen === count) act() }
  for (const name of ["linkSync", "renameSync", "unlinkSync", "chmodSync", "fsyncSync", "mkdirSync"] as const) {
    const real = fs[name] as (...args: unknown[]) => unknown
    mock.method(fs, name, (...args: unknown[]) => { step(); return real(...args) })
  }
  const open = fs.openSync
  mock.method(fs, "openSync", (file: string, flags: fs.OpenMode, mode?: fs.Mode) => {
    if (flags === "wx") step()
    return open(file, flags, mode)
  })
  return () => seen >= count
}

test("a directory that is replaced at any point of a save gets nothing: the save stays in the one that was checked", () => {
  const moved = join(tmp, "moved")
  const stranger = join(tmp, "stranger")
  const starts: Record<string, () => StateDoc> = {
    "a first save": () => { fs.mkdirSync(dir, { recursive: true }); return document() },
    "a later save": () => { write(path, document([project("a")])); return document([project("a")]) },
    "a damaged document": () => { write(path, "{truncated"); return document() },
  }
  const replacements: Record<string, () => void> = {
    "a directory with a history": () => fs.renameSync(stranger, dir),
    "a link to one": () => fs.symlinkSync(stranger, dir),
    "an empty directory": () => fs.mkdirSync(dir),
    "nothing": () => {},
  }
  for (const [start, arrange] of Object.entries(starts)) {
    for (const [replacement, replace] of Object.entries(replacements)) {
      let count = 1
      for (; ; count++) {
        const what = `${start}, ${replacement}, change ${count}`
        for (const name of fs.readdirSync(tmp)) fs.rmSync(join(tmp, name), { recursive: true })
        write(join(stranger, "mru.json"), document([project("stranger")]))
        const before = arrange()
        const now = () => [dir, stranger].map((at) => fs.lstatSync(at, { throwIfNoEntry: false }) && snapshot(at))
        let replaced: unknown
        const reached = beforeChange(count, () => {
          fs.renameSync(dir, moved)
          replace()
          replaced = now()
        })
        const result = saveOp(path, launch("s", project("new")))
        mock.restoreAll()
        if (!reached()) break
        assert.equal(result.ok, true, `${what}: ${result.error}`)
        assert.match(result.notice!, /sesessionist was moved or replaced during the save\. This change is in the directory that was there before\.$/, what)
        assert.deepEqual(now(), replaced, what)
        const after = document([project("new"), ...before.entries], { ...before.sessions, s: record("/workspace", "dev", project("new")) })
        assert.deepEqual(JSON.parse(fs.readFileSync(join(moved, "mru.json"), "utf8")), after, what)
        assert.deepEqual(fs.readdirSync(moved).map((name) => name.replace(/\.\w{12}$/, "")).sort(),
          ["mru.json", ...(start === "a damaged document" ? ["mru.json.damaged"] : [])], what)
      }
      assert.ok(count > 4, `${start}: ${count - 1} changes`)
    }
  }
})

/** Another state home, and a step that makes its `rex` directory a link to one with a history of its own. */
function otherHome() {
  const [rex, stranger] = [join(tmp, "other/rex"), join(tmp, "stranger")]
  fs.mkdirSync(rex, { recursive: true })
  write(join(stranger, "sesessionist/mru.json"), document([project("theirs")]))
  const lead = () => {
    fs.renameSync(rex, join(tmp, "other/moved"))
    fs.symlinkSync(stranger, rex)
  }
  return { own: join(rex, "sesessionist"), moved: join(tmp, "other/moved/sesessionist"), stranger, lead }
}

test("a directory that is replaced just before it's opened is checked again", () => {
  for (const save of [true, false]) {
    fs.rmSync(join(tmp, "other"), { recursive: true, force: true })
    const { own, moved, stranger, lead } = otherHome()
    write(join(own, "mru.json"), document([project("a")]))
    const [ours, theirs] = [fs.readFileSync(join(own, "mru.json"), "utf8"), snapshot(stranger)]
    const swapped = beforeHolding(lead)
    const file = join(own, "mru.json")
    const { error } = save ? saveOp(file, { op: "clear" }) : readState(file)
    mock.restoreAll()
    assert.equal(swapped(), true)
    assert.match(error!, /sesessionist was replaced while it was being opened\.$/)
    assert.deepEqual(snapshot(stranger), theirs)
    assert.deepEqual([fs.readdirSync(moved), fs.readFileSync(join(moved, "mru.json"), "utf8")], [["mru.json"], ours])
  }
})

test("our directory is made inside the parent that was there, not in what replaces it", () => {
  const { own, moved, stranger, lead } = otherHome()
  const theirs = snapshot(stranger)
  const reached = beforeChange(1, lead)
  const result = saveOp(join(own, "mru.json"), { op: "clear" })
  mock.restoreAll()
  assert.equal(reached(), true)
  assert.equal(result.ok, false)
  assert.match(result.error!, /^Couldn't create the session state directory\.\n/)
  assert.deepEqual(snapshot(stranger), theirs)
  assert.deepEqual(fs.readdirSync(moved), [])
})

/** Run `act` just before the first directory is opened. Returns whether one was. */
function beforeHolding(act: () => void): () => boolean {
  const open = fs.openSync
  let done = false
  mock.method(fs, "openSync", (file: string, flags: number, mode?: fs.Mode) => {
    if (!done && flags & fs.constants.O_DIRECTORY) {
      done = true
      act()
    }
    return open(file, flags, mode)
  })
  return () => done
}

test("a directory that isn't the one that was seen is refused, however ordinary it is, and neither changes", () => {
  const moved = join(tmp, "moved")
  const stranger = join(tmp, "stranger")
  // What is replaced: our directory, or without it the nearest one, in which it would be made.
  const cases: Record<string, [replaced: string, arrange: () => void]> = {
    "our directory": [dir, () => write(path, document([project("a")]))],
    "our directory, still empty": [dir, () => fs.mkdirSync(dir, { recursive: true })],
    "the one above": [join(tmp, "rex"), () => fs.mkdirSync(join(tmp, "rex"))],
    "one further up": [join(tmp, "home"), () => fs.mkdirSync(join(tmp, "home"))],
  }
  for (const [what, [replaced, arrange]] of Object.entries(cases)) {
    for (const how of ["replaced", "said to be another", "said to be another at the first look only"]) {
      for (const name of fs.readdirSync(tmp)) fs.rmSync(join(tmp, name), { recursive: true })
      arrange()
      const file = what === "one further up" ? join(replaced, "rex/sesessionist/mru.json") : path
      fs.cpSync(replaced, stranger, { recursive: true }) // the same names and bytes
      const physical = fs.realpathSync(replaced) // on macOS, the scratch root's own path has a link in it
      const [ours, theirs] = [contents(replaced), contents(stranger)]
      let reached = () => true
      if (how === "replaced") {
        reached = beforeHolding(() => {
          fs.renameSync(replaced, moved)
          fs.renameSync(stranger, replaced)
        })
      } else {
        // Nothing changes hands; only what the first look at it says does.
        // At the first look only: a save that has to make the directory looks again before making it (review-round3b 1).
        const lstat = fs.lstatSync as (...args: unknown[]) => fs.BigIntStats
        let looks = 0
        mock.method(fs, "lstatSync", (...args: unknown[]) => {
          const stats = lstat(...args)
          const once = how.endsWith("first look only")
          if (args[0] === replaced && typeof stats?.ino === "bigint" && (!once || looks++ === 0)) stats.ino += 1n
          return stats
        })
      }
      const result = saveOp(file, launch("s", project("new")))
      mock.restoreAll()
      assert.equal(reached(), true, `${what}, ${how}`)
      assert.deepEqual([result.ok, result.notice], [false, undefined], `${what}, ${how}`)
      assert.ok(result.error!.endsWith(`\n${physical} was replaced while it was being opened.`), `${what}, ${how}: ${result.error}`)
      assert.deepEqual(contents(replaced), theirs, `${what}, ${how}`)
      if (how === "replaced") assert.deepEqual(contents(moved), ours, what)
    }
  }
})

/** Every name under `at`, with a file's bytes: what a save there would change. */
function contents(at: string): Record<string, string | null> {
  return Object.fromEntries(fs.readdirSync(at, { recursive: true, encoding: "utf8" }).sort()
    .map((name) => [name, fs.statSync(join(at, name)).isFile() ? fs.readFileSync(join(at, name), "latin1") : null]))
}

/**
 * Act as a file system without paths to an open directory, or only without one to those that `without` accepts. `look`
 * runs before each other look at a path.
 */
function withoutHeldPaths(look = (_: unknown) => {}, without = (_: fs.BigIntStats) => true) {
  const stat = fs.statSync as (...args: unknown[]) => fs.BigIntStats
  mock.method(fs, "statSync", (...args: unknown[]) => {
    const held = /^\/(\.vol|proc)\//.test(String(args[0]))
    if (!held) look(args[0])
    const stats = stat(...args)
    if (held && without(stats)) throw failure("ENOENT")
    return stats
  })
}

test("a path to the directory above isn't enough: without one to our own, nothing is written in it, new or not", () => {
  const cases: Record<string, [arrange: () => void, made: string[]]> = {
    "a history": [() => write(path, document([project("a")])), []],
    "an empty directory": [() => fs.mkdirSync(dir, { recursive: true }), []],
    "no directory": [() => fs.mkdirSync(dirname(dir)), [dir]],
    "no directory above it either": [() => {}, [dirname(dir), dir]],
  }
  for (const [what, [arrange, made]] of Object.entries(cases)) {
    for (const op of OPS) {
      fs.rmSync(join(tmp, "rex"), { recursive: true, force: true })
      arrange()
      const before = contents(tmp)
      withoutHeldPaths(undefined, ({ ino }) => ino === fs.lstatSync(dir, { bigint: true, throwIfNoEntry: false })?.ino)
      const result = saveOp(path, op)
      mock.restoreAll()
      const physical = fs.realpathSync(dir)
      assert.deepEqual(result, {
        ok: false, error: `Couldn't save the session state safely, so it was left untouched.\n${path}\n` +
          `This system has no path to the open directory ${physical} itself (/.vol on macOS, /proc on Linux), so a save might end up in another one.` +
          (made.length > 0 ? `\nMade for this save, and left without any files: ${made.map((one) => fs.realpathSync(one)).join(", ")}` : ""),
      }, what)
      assert.deepEqual(contents(tmp), { ...before, ...Object.fromEntries(made.map((one) => [one.slice(tmp.length + 1), null])) }, what)
    }
  }
})

test("where a directory can't be held, the history is shown but nothing is saved", () => {
  const cases: Record<string, [arrange: () => void, status: string, reason: RegExp]> = {
    "a history": [() => write(path, document([project("a")])), "valid", /^Couldn't save the session state safely, so it was left untouched\./],
    "a damaged one": [() => write(path, "{truncated"), "damaged", /^Couldn't save the session state safely/],
    "an empty directory": [() => fs.mkdirSync(dir, { recursive: true }), "absent", /^Couldn't save the session state safely/],
    "no directory": [() => fs.mkdirSync(dirname(dir)), "absent", /^Couldn't create the session state directory\./],
    "no directory above it either": [() => {}, "absent", /^Couldn't create the session state directory\./],
  }
  for (const [what, [arrange, status, reason]] of Object.entries(cases)) {
    fs.rmSync(join(tmp, "rex"), { recursive: true, force: true })
    arrange()
    const before = snapshot()
    withoutHeldPaths()
    assert.equal(readState(path).status, status, what)
    for (const op of OPS) {
      const result = saveOp(path, op)
      assert.equal(result.ok, false, what)
      assert.match(result.error!, reason, what)
      assert.match(result.error!, /\nThis system has no path to the open directory \/.* itself \(\/\.vol on macOS, \/proc on Linux\)/, what)
    }
    mock.restoreAll()
    assert.deepEqual(snapshot(), before, what)
  }
})

test("a directory that can only be read by its name isn't read once that is another directory's", () => {
  // Replaced after it's opened: before it's checked again, and before its file is read.
  for (const count of [1, 2]) {
    fs.rmSync(join(tmp, "moved"), { recursive: true, force: true })
    fs.rmSync(dir, { recursive: true, force: true })
    write(path, document([project("a")]))
    write(join(tmp, "stranger/mru.json"), document([project("stranger")]))
    const own = fs.realpathSync(dir)
    let seen = 0
    withoutHeldPaths((looked) => {
      if (looked !== own || ++seen !== count) return
      fs.renameSync(dir, join(tmp, "moved"))
      fs.renameSync(join(tmp, "stranger"), dir)
    })
    const read = readState(path)
    mock.restoreAll()
    assert.ok(seen >= count)
    assert.deepEqual([read.status, plain(read.doc)], ["unreadable", document()], String(count))
    assert.match(read.error!, /sesessionist was replaced/, String(count))
  }
})

/** Run `act` once, just before the file `name` in the held directory is opened. */
function beforeOpen(name: string, act: () => void) {
  const open = fs.openSync
  let done = false
  mock.method(fs, "openSync", (file: string, flags: fs.OpenMode, mode?: fs.Mode) => {
    if (!done && /^\/(\.vol|proc)\//.test(file) && file.endsWith(`/${name}`)) {
      done = true
      act()
    }
    return open(file, flags, mode)
  })
}

test("a link that takes the state file's name while it's being read isn't followed", () => {
  const elsewhere = join(tmp, "elsewhere")
  write(join(elsewhere, "mru.json"), document([project("theirs")]))
  write(path, document([project("a")]))
  const theirs = snapshot(elsewhere)
  beforeOpen("mru.json", () => {
    fs.unlinkSync(path)
    fs.symlinkSync(join(elsewhere, "mru.json"), path)
  })
  const result = saveOp(path, { op: "clear" })
  mock.restoreAll()
  assert.equal(result.ok, false)
  assert.match(result.error!, /^Couldn't read or verify the existing session state, so it was left untouched\.\n.*\nELOOP/)
  assert.equal(fs.readlinkSync(path), join(elsewhere, "mru.json"))
  assert.deepEqual(snapshot(elsewhere), theirs)
})

test("a directory that can't be made is reported by its name", (t) => {
  if (process.getuid?.() === 0) return t.skip("root can write anywhere")
  fs.mkdirSync(join(tmp, "rex"), { mode: 0o500 })
  const result = saveOp(path, { op: "clear" })
  assert.equal(result.error, `Couldn't create the session state directory.\n${path}\nEACCES: permission denied, mkdir '${fs.realpathSync(tmp)}/rex/sesessionist'`)
})

test("no read or save leaves a file open", () => {
  const open = () => fs.readdirSync("/dev/fd").length
  const elsewhere = join(tmp, "elsewhere")
  fs.mkdirSync(elsewhere)
  const before = open()
  for (const arrange of [() => {}, () => write(path, "{truncated"), () => fs.rmSync(path), () => fs.rmSync(dir, { recursive: true }),
    () => { fs.rmSync(dir, { recursive: true }); fs.symlinkSync(elsewhere, dir) }]) {
    arrange()
    readState(path)
    for (const op of OPS) saveOp(path, op)
  }
  withoutHeldPaths()
  fs.unlinkSync(dir)
  saveOp(path, { op: "clear" })
  mock.restoreAll()
  assert.equal(open(), before)
})
