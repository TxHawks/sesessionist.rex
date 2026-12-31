// The startup handoff receipt (B49, D5): proof that the launcher pane opened for
// this Startup command had its switch to another session accepted. The Startup
// command listens on a private socket, passes its path to the launcher, and
// closes its own session only after a matching receipt.
//
// The launcher sends one JSON line and exits; the kernel keeps what it sent, so
// the listener may be busy, or still waiting for the pane to close, meanwhile.
import { mkdtempSync, rmSync } from "node:fs"
import { connect, createServer } from "node:net"
import type { Socket } from "node:net"
import { join } from "node:path"

export interface Receipt {
  /** The Startup command's session. */
  source: string
  /** The launcher pane's block ID. */
  sender: string
  /** The session the app was switched to. */
  target: string
}

export interface ReceiptListener {
  path: string
  /**
   * The next receipt. Without a timeout, only one that was already sent counts:
   * null means that none was. With one, wait that long for it.
   */
  next(timeoutMs?: number): Promise<Receipt | null>
  close(): void
}

const MAX_SOCKET_PATH = 103 // bytes; macOS's sun_path is 104 with its NUL
const MAX_LINE = 4096 // bytes, with the newline
const SEND_TIMEOUT_MS = 2000
const FENCE = "fence\n"

/** Listen in a new private directory (0700) inside `dir`. Use a short `dir`, such as /tmp. */
export async function createReceiptListener(dir: string): Promise<ReceiptListener> {
  const privateDir = mkdtempSync(join(dir, "sesessionist."))
  const path = join(privateDir, "handoff")
  const receipts: Receipt[] = []
  const open = new Set<Socket>()
  const waiting = new Set<() => void>()
  let fences = 0

  const server = createServer((socket) => {
    const chunks: Buffer[] = []
    let received = 0
    open.add(socket)
    socket.on("data", (chunk: Buffer) => {
      received += chunk.length
      if (received <= MAX_LINE) chunks.push(chunk)
      else socket.destroy()
    })
    socket.on("error", () => {})
    socket.on("close", (failed) => {
      open.delete(socket)
      // What came before an error or the limit is no message, even if it looks like one.
      const line = failed || received > MAX_LINE ? undefined : readLine(Buffer.concat(chunks))
      if (line === FENCE) fences++
      const receipt = line === undefined ? undefined : parseReceipt(line)
      if (receipt) receipts.push(receipt)
      for (const wake of [...waiting]) wake()
    })
  })
  const close = () => {
    server.close()
    for (const socket of open) socket.destroy()
    rmSync(privateDir, { recursive: true, force: true })
  }

  try {
    if (Buffer.byteLength(path) > MAX_SOCKET_PATH) throw new Error(`The startup socket path is too long: ${path}`)
    await new Promise<void>((resolve, reject) => {
      server.on("error", reject)
      server.listen(path, resolve)
    })
  } catch (error) {
    close()
    throw error
  }

  // Resolves once done() holds; checked whenever a connection ends.
  const until = (done: () => boolean, timeoutMs: number) =>
    new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer)
        waiting.delete(check)
        resolve()
      }
      const check = () => {
        if (done()) finish()
      }
      const timer = setTimeout(finish, timeoutMs)
      waiting.add(check)
      check()
    })

  return {
    path,
    async next(timeoutMs) {
      if (receipts.length === 0 && timeoutMs === undefined) {
        // Connections are accepted in order, so once ours has come and gone and
        // no other is still open, everything sent before this call has arrived.
        const seen = fences
        if (await sendLine(path, FENCE)) await until(() => receipts.length > 0 || (fences > seen && open.size === 0), SEND_TIMEOUT_MS)
      } else if (receipts.length === 0) {
        await until(() => receipts.length > 0, timeoutMs ?? 0)
      }
      return receipts.shift() ?? null
    },
    close,
  }
}

/** Send the receipt. False if nobody is listening at `path` or it couldn't be sent in full. */
export function sendReceipt(path: string, receipt: Receipt): Promise<boolean> {
  const { source, sender, target } = receipt
  return sendLine(path, `${JSON.stringify({ source, sender, target })}\n`)
}

function sendLine(path: string, line: string): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect(path)
    const done = (sent: boolean) => {
      clearTimeout(timer)
      socket.destroy()
      resolve(sent)
    }
    const timer = setTimeout(done, SEND_TIMEOUT_MS, false)
    socket.once("error", () => done(false))
    socket.end(line, () => done(true)) // the kernel has all of it
  })
}

/** The one line of valid UTF-8, with its newline, that `bytes` must be. One cut short has no newline. */
function readLine(bytes: Buffer): string | undefined {
  if (bytes.length === 0 || bytes.indexOf("\n") !== bytes.length - 1) return undefined
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    return undefined
  }
}

function parseReceipt(line: string): Receipt | undefined {
  let value: unknown
  try {
    value = JSON.parse(line)
  } catch {
    return undefined
  }
  if (typeof value !== "object" || value === null) return undefined
  const { source, sender, target } = value as Record<string, unknown>
  const isId = (id: unknown): id is string => typeof id === "string" && id !== ""
  return isId(source) && isId(sender) && isId(target) ? { source, sender, target } : undefined
}
