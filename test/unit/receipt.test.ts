// The startup handoff receipt (src/startup/receipt.ts) over a private stream socket.
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs"
import { connect } from "node:net"
import { dirname, join } from "node:path"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { createReceiptListener, sendReceipt } from "../../src/startup/receipt.ts"

const RECEIPT_MODULE = new URL("../../src/startup/receipt.ts", import.meta.url).href
const HANG = { timeout: 30_000 } // a hang detector, never a speed check
const FIRST = { source: "session:host", sender: "block:launcher", target: "session:☀ \n" }
const SECOND = { ...FIRST, target: "session:2" }

async function listen(t: TestContext) {
  const tmp = mkdtempSync("/tmp/sst-rcpt.")
  t.after(() => rmSync(tmp, { recursive: true, force: true }))
  const listener = await createReceiptListener(tmp)
  t.after(() => listener.close())
  return { tmp, listener }
}

/** Send raw text and close the connection. */
const sendRaw = (path: string, text: string | Buffer) =>
  new Promise<void>((resolve, reject) => {
    const socket = connect(path, () => socket.end(text))
    socket.resume().once("error", reject).once("close", () => resolve())
  })

test("receipts arrive exactly, once each, in order", HANG, async (t) => {
  const { listener } = await listen(t)
  assert.equal(await sendReceipt(listener.path, FIRST), true)
  assert.equal(await sendReceipt(listener.path, SECOND), true)
  assert.deepEqual(await listener.next(), FIRST)
  assert.deepEqual(await listener.next(), SECOND)
  assert.equal(await listener.next(), null)
})

test("a receipt survives its sender, even while the listener was busy", HANG, async (t) => {
  const { listener } = await listen(t)
  // spawnSync blocks this process, so nothing is accepted until the sender is gone.
  const script = `import { sendReceipt } from ${JSON.stringify(RECEIPT_MODULE)}
process.exit((await sendReceipt(process.argv[1], ${JSON.stringify(FIRST)})) ? 0 : 1)`
  const sender = spawnSync(process.execPath, ["--input-type=module", "-e", script, listener.path], { encoding: "utf8" })
  assert.equal(sender.status, 0, sender.stderr)
  assert.deepEqual(await listener.next(), FIRST)
})

test("without a timeout, only what was already sent counts", HANG, async (t) => {
  const { listener } = await listen(t)
  assert.equal(await listener.next(), null)
  const waiting = listener.next(20_000)
  assert.equal(await sendReceipt(listener.path, FIRST), true)
  assert.deepEqual(await waiting, FIRST)
  assert.equal(await listener.next(10), null)
})

test("anything but a complete receipt is ignored", HANG, async (t) => {
  const { listener } = await listen(t)
  const whole = JSON.stringify(FIRST)
  for (const text of [
    "", "\n", whole, `${whole.slice(0, -1)}\n`, "null\n", "[]\n", `${JSON.stringify({ ...FIRST, target: undefined })}\n`,
    `${JSON.stringify({ ...FIRST, sender: "" })}\n`, `${JSON.stringify({ ...FIRST, source: 7 })}\n`, `${whole}\n${whole}\n`,
  ]) {
    await sendRaw(listener.path, text)
    assert.equal(await listener.next(), null, JSON.stringify(text))
  }
  await sendReceipt(listener.path, SECOND)
  assert.deepEqual(await listener.next(), SECOND)
})

test("a receipt over 4096 bytes is dropped whole, however few characters it has", HANG, async (t) => {
  const { listener } = await listen(t)
  // A complete receipt of exactly this many bytes, mostly three-byte characters.
  const frame = (bytes: number) => {
    const line = (target: string) => `${JSON.stringify({ ...SECOND, target })}\n`
    const room = bytes - Buffer.byteLength(line(""))
    const target = "☀".repeat(Math.floor(room / 3)) + "x".repeat(room % 3)
    assert.equal(Buffer.byteLength(line(target)), bytes)
    return { target, line: line(target) }
  }
  const largest = frame(4096)
  await sendRaw(listener.path, largest.line)
  assert.deepEqual(await listener.next(), { ...SECOND, target: largest.target })
  for (const bytes of [4097, 9000, 200_000]) {
    // The listener hangs up on it, which the sender may notice while writing.
    await sendRaw(listener.path, frame(bytes).line).catch((error: NodeJS.ErrnoException) => assert.match(error.code!, /^(EPIPE|ECONNRESET)$/))
    assert.equal(await listener.next(), null, `${bytes} bytes`)
  }
  // Nor is a receipt with too much before it, or after it.
  const whole = `${JSON.stringify(FIRST)}\n`
  await sendRaw(listener.path, " ".repeat(5000) + whole).catch(() => {})
  assert.equal(await listener.next(), null)
  const socket = connect(listener.path).on("error", () => {})
  socket.write(whole)
  assert.equal(await listener.next(50), null, "the connection is still open") // and by now it has been read
  socket.end("x".repeat(5000))
  await new Promise((resolve) => socket.resume().once("close", resolve))
  assert.equal(await listener.next(), null)
  assert.equal(await sendReceipt(listener.path, SECOND), true)
  assert.deepEqual(await listener.next(), SECOND)
})

test("a receipt must be one line of valid UTF-8", HANG, async (t) => {
  const { listener } = await listen(t)
  const whole = JSON.stringify(SECOND)
  const invalid = Buffer.from(`${whole}\n`)
  invalid[invalid.indexOf("session:2") + 8] = 0xff
  for (const bytes of [invalid, `${JSON.stringify(SECOND, null, 1)}\n`, `\n${whole}\n`, `\ufeff${whole}\n`]) {
    await sendRaw(listener.path, bytes)
    assert.equal(await listener.next(), null, JSON.stringify(bytes.toString()))
  }
})

test("the socket is in a new private directory, removed on close", HANG, async (t) => {
  const { tmp, listener } = await listen(t)
  assert.equal(dirname(dirname(listener.path)), tmp)
  assert.equal(statSync(dirname(listener.path)).mode & 0o777, 0o700)
  listener.close()
  assert.equal(existsSync(dirname(listener.path)), false)
  assert.equal(await sendReceipt(listener.path, FIRST), false)
})

test("a path too long for a socket is an error and leaves nothing behind", async (t) => {
  const { tmp } = await listen(t)
  const long = join(tmp, "x".repeat(100))
  mkdirSync(long)
  await assert.rejects(createReceiptListener(long), /The startup socket path is too long/)
  assert.deepEqual(readdirSync(long), [])
})
