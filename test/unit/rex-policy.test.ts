// Covers B13 and A86: the handoff policy's safety rules, not a copy of its table.
import assert from "node:assert/strict"
import { test } from "node:test"
import { decide } from "../../src/rex/policy.ts"
import type { Action, Status, Step } from "../../src/rex/policy.ts"

const STEPS: Step[] = ["create", "focus", "switch", "lookup", "running-switch"]
const STATUSES: Status[] = [
  "accepted", "not-sent", "refused", "unconfirmed", "dismissed", "gone", "worktree-choice", "history-unsaved", "failed",
]

// Every step and status whose action is one of `actions`.
const leadingTo = (...actions: Action[]) =>
  STEPS.flatMap((step) => STATUSES.filter((status) => actions.includes(decide(step, status))).map((status) => `${step} ${status}`))

test("dismissal always stops, and nothing else does", () => {
  assert.deepEqual(leadingTo("stop"), STEPS.map((step) => `${step} dismissed`))
})

test("only an acknowledged step leads to the next request", () => {
  assert.deepEqual(leadingTo("proceed"), STEPS.map((step) => `${step} accepted`))
})

test("a creation is sent again only if Rex never got it or definitively refused it", () => {
  assert.deepEqual(leadingTo("revalidate"), ["create not-sent"])
  assert.deepEqual(leadingTo("retry-create"), ["create refused"])
})

test("a creation without a definite result blocks Retry", () => {
  assert.equal(decide("create", "unconfirmed"), "blocked")
})

test("only a refused focus is retried in place", () => {
  assert.deepEqual(leadingTo("retry-focus"), ["focus refused"])
})

test("a failed app switch directs the user to reopen the launcher", () => {
  for (const step of ["switch", "running-switch"] as const) {
    for (const status of ["refused", "unconfirmed", "failed"] as const) assert.equal(decide(step, status), "reopen", `${step} ${status}`)
  }
})

test("a missing target is reported wherever it can be learned", () => {
  assert.deepEqual(leadingTo("gone"), ["focus gone", "switch gone", "lookup gone"])
})

test("a failed lookup sends nothing, and an unknown focus result is never repeated", () => {
  assert.equal(decide("lookup", "failed"), "failed")
  assert.equal(decide("focus", "unconfirmed"), "blocked")
  assert.equal(decide("focus", "failed"), "blocked")
})

test("an unsaved history and a checkout choice each have their own outcome", () => {
  assert.deepEqual(leadingTo("unsaved"), ["running-switch history-unsaved"])
  assert.deepEqual(leadingTo("choose-worktree"), ["create worktree-choice"])
})
