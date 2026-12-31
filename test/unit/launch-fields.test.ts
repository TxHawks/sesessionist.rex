// Covers B7 (name rules, worktree suffix), B19 (default name) and the case
// folding B6 and B16 share.

import assert from "node:assert/strict"
import { test } from "node:test"
import { defaultBaseName, finalSessionName, foldCase, nameKey, validateName } from "../../src/launch/fields.ts"

const TOO_LONG_OR_EMPTY = "Session base name must be 1 to 128 characters after trimming."

test("the default name is the source's last component, and / has none", () => {
  assert.equal(defaultBaseName("/home/me/my project"), "my project")
  assert.equal(defaultBaseName("/home/me/bad\nname"), "bad\nname")
  assert.equal(defaultBaseName("/"), "")
  assert.deepEqual(validateName(defaultBaseName("/")), { ok: false, reason: TOO_LONG_OR_EMPTY })
})

test("a name is trimmed of Unicode white space, inner spaces kept", () => {
  assert.deepEqual(validateName("\u3000 actual · edited\u00a0\u2003"), { ok: true, value: "actual · edited" })
  // Neither the definitions nor the state document treats U+FEFF as white space.
  assert.deepEqual(validateName("\ufeffname"), { ok: true, value: "\ufeffname" })
})

test("the limit is 128 code points after trimming", () => {
  for (const char of ["☀", "😀"]) { // one and two UTF-16 units
    assert.deepEqual(validateName(`\u3000${char.repeat(128)}\u3000`), { ok: true, value: char.repeat(128) })
    assert.deepEqual(validateName(char.repeat(129)), { ok: false, reason: TOO_LONG_OR_EMPTY })
  }
  assert.deepEqual(validateName("\u3000 "), { ok: false, reason: TOO_LONG_OR_EMPTY })
})

test("controls are refused anywhere, even where trimming would remove them", () => {
  for (const name of ["bad\u0085name", "bad\nname", "name\n", "\tname", "\u007fname", "\u0000"]) {
    assert.deepEqual(validateName(name), { ok: false, reason: "Session base name contains controls." }, JSON.stringify(name))
  }
})

test("a worktree suffix counts towards the final name's limit", () => {
  assert.equal(finalSessionName("atlas"), "atlas")
  assert.equal(finalSessionName("atlas", "review"), "atlas · review")
  const base = "a".repeat(120)
  assert.equal(validateName(base).ok, true)
  assert.deepEqual(validateName(finalSessionName(base, "review"), "Final session name"), {
    ok: false, reason: "Final session name must be 1 to 128 characters after trimming.",
  })
})

test("folding matches names Python's casefold treats as equal", () => {
  for (const [a, b] of [["ATLAS", "atlas"], ["Straße", "STRASSE"], ["ΟΔΟΣ", "οδος"], ["ΟΔΟΣ", "οδοσ"], ["ſ", "S"], ["ẞ", "ß"]] as const) {
    assert.equal(foldCase(a), foldCase(b), `${a} ${b}`)
  }
  for (const [a, b] of [["ı", "i"], ["é", "e"], ["atlas", "atlas "]] as const) {
    assert.notEqual(foldCase(a), foldCase(b), `${a} ${b}`)
  }
})

test("two names are the same whatever their case and the space around them", () => {
  for (const [a, b] of [[" Straße\u3000", "STRASSE"], ["\u001c\u0085desk\t", "Desk"]] as const) assert.equal(nameKey(a), nameKey(b))
  assert.notEqual(nameKey("\ufeffdesk"), nameKey("desk"))
})
