// The order of names on the folder screen (src/folders/names.ts), which the native build can't leave to Intl.Collator.
import assert from "node:assert/strict"
import { test } from "node:test"
import { compareNames } from "../../src/folders/names.ts"

test("ASCII names are in the order of Intl.Collator, with 2 before 10", () => {
  const { compare } = new Intl.Collator("en", { sensitivity: "base", numeric: true })
  const ascii = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).filter((char) => char !== "/")
  const names = [
    "", ...ascii, ...ascii.map((char) => `a${char}b`), ...ascii.map((char) => `a${char}`),
    "a", "ab", "abc", "a2", "a10", "a02", "a2b", "a10b", "a1.2", "a1.10", "2", "10", "010", "9a", "10a",
    "node_modules", "node-modules", "node modules", "nodemodules", "v1.9.0", "v1.10.0", "v1.10.0-rc.2", "v1.10.0-rc.10",
  ].map((name) => name.toLowerCase())
  for (const a of names) {
    for (const b of names) {
      assert.equal(Math.sign(compareNames(a, b)), Math.sign(compare(a, b)), `${JSON.stringify(a)} and ${JSON.stringify(b)}`)
    }
  }
})
