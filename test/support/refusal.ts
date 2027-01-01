// What the Git tests check a refusal with, for assert.throws and assert.rejects.
import assert from "node:assert/strict"
import type { Refusal } from "../../src/git/run.ts"

export function refusal(type: typeof Refusal, message: string | RegExp) {
  return (error: unknown) => {
    assert.ok(error instanceof type, String(error))
    if (typeof message === "string") assert.equal(error.message, message)
    else assert.match(error.message, message)
    return true
  }
}
