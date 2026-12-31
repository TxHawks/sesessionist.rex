// The detached jobs' dispatch (B9, A83): a job's result reaches waitJob, and one that fails leaves none.
import assert from "node:assert/strict"
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { JobLostError, startJob, waitJob } from "../../src/jobs/detached.ts"
import { runJob } from "../../src/jobs/registry.ts"

function scratch(t: { after(fn: () => void): void }): string {
  const dir = mkdtempSync("/tmp/sst-registry-")
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test("a job gets its payload, and its result is published", async (t) => {
  const dir = scratch(t)
  const payloadPath = join(dir, "payload.json")
  writeFileSync(payloadPath, '{"n":20}')
  const code = await runJob("double", payloadPath, { double: async (payload) => (payload as { n: number }).n * 2 })
  assert.equal(code, 0)
  assert.equal(await waitJob(join(dir, "result.json")), 40)
})

test("an unknown or failing job has no result, and says why", async (t) => {
  const payloadPath = join(scratch(t), "payload.json")
  writeFileSync(payloadPath, "{}")
  const said: string[] = []
  t.mock.method(process.stderr, "write", (text: string) => said.push(text) > 0)
  assert.equal(await runJob("toString", payloadPath), 1)
  assert.equal(await runJob("bad", payloadPath, { bad: async () => { throw new Error("no luck") } }), 1)
  t.mock.restoreAll()
  assert.deepEqual(said, ["Unknown job: toString\n", "no luck\n"])
  assert.equal(existsSync(join(payloadPath, "../result.json")), false)
})

test("the program runs a job for startJob, and a lost one is reported with its diagnostic", async (t) => {
  const main = new URL("../../src/main.ts", import.meta.url).pathname
  const { resultPath } = startJob("no-such-job", null, { dir: scratch(t), argv0: [process.execPath, main] })
  await assert.rejects(waitJob(resultPath), (error: Error) => error instanceof JobLostError && /Unknown job: no-such-job/.test(error.message))
})
