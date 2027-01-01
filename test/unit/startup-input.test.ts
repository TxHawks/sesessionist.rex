// The Startup command's own terminal (src/startup/input.ts), in a real pseudo-terminal: whether it's idle, its size, and that
// Ctrl-C doesn't reach the commands it runs.
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { PERL_PROBE, PYTHON_PROBE, ignoringInterrupts, starterIsIdle } from "../../src/startup/input.ts"
import { createFixture } from "../support/fixture.ts"

const INPUT_MODULE = new URL("../../src/startup/input.ts", import.meta.url).href
const PROBES = { perl: PERL_PROBE, python: PYTHON_PROBE }

// In a terminal: wait for the file GO, check for this process's own group and
// for another one, then read one line normally.
const CHECK = `
import { execFileSync, spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import { starterIsIdle } from ${JSON.stringify(INPUT_MODULE)}
console.log("ready")
for (const deadline = Date.now() + 60_000; !existsSync(process.env.GO);) {
  if (Date.now() > deadline) process.exit(1) // the test is gone
  await new Promise((resolve) => setTimeout(resolve, 5))
}
const own = Number(execFileSync("/bin/ps", ["-o", "pgid=", "-p", String(process.pid)]))
const probe = JSON.parse(process.env.PROBE)
console.log("\\nown " + starterIsIdle(own, [probe]) + ", other " + starterIsIdle(own + 1, [probe]))
if (!process.env.BACKGROUND) console.log("line " + JSON.stringify(spawnSync("/bin/sh", ["-c", 'IFS= read -r line; printf %s "$line"'], { stdio: ["inherit", "pipe", "inherit"] }).stdout.toString()))
`

function checkTerminal(t: TestContext, probe: readonly string[], { background = false } = {}) {
  const fx = createFixture(t)
  fx.linkTool("python3", spawnSync("python3", ["-c", "import sys; print(sys.executable)"], { encoding: "utf8" }).stdout.trim())
  const check = ["node", "--input-type=module", "-e", CHECK]
  const app = fx.spawnApp({
    command: background ? ["/bin/bash", "-c", 'set -m; "$@" & wait', "bash", ...check] : check,
    env: { ...fx.env, GO: fx.path("go"), PROBE: JSON.stringify(probe), ...(background ? { BACKGROUND: "1" } : {}) },
  })
  return { app, go: () => writeFileSync(fx.path("go"), "") }
}

for (const [name, probe] of Object.entries(PROBES)) {
  test(`${name}: an untouched terminal is idle, but only for the group in its foreground`, async (t) => {
    const { app, go } = checkTerminal(t, probe)
    await app.waitFor("ready")
    go()
    await app.waitFor("own true, other false")
    app.write("next\r")
    await app.waitFor('line "next"')
    assert.equal(await app.waitExit(), 0)
  })

  test(`${name}: an unfinished line is found, and stays for whoever reads next`, async (t) => {
    const { app, go } = checkTerminal(t, probe)
    await app.waitFor("ready")
    app.write("git sta")
    await app.waitFor("git sta") // the terminal's echo: it has the input
    go()
    await app.waitFor("own false, other false")
    app.write("tus\r")
    await app.waitFor('line "git status"')
    assert.equal(await app.waitExit(), 0)
  })

  test(`${name}: a background process leaves the terminal alone`, async (t) => {
    const { app, go } = checkTerminal(t, probe, { background: true })
    await app.waitFor("ready")
    go()
    await app.waitFor("own false, other false") // changing its modes would have stopped the probe
    assert.equal(await app.waitExit(), 0)
  })
}

test("without a terminal, or a probe that can tell, the starter is not idle", () => {
  // The test runner's stdin may be a terminal, but its group isn't 1.
  assert.equal(starterIsIdle(1), false)
  assert.equal(starterIsIdle(1, [["/nonexistent/perl"]]), false)
  assert.equal(starterIsIdle(1, []), false)
})

test("a probe that can't run is replaced by the next one", () => {
  const idle = ["/bin/sh", "-c", "exit 0"]
  const busy = ["/bin/sh", "-c", "exit 1"]
  const broken = ["/bin/sh", "-c", "exit 2"] // e.g. a Perl without its POSIX module
  assert.equal(starterIsIdle(1, [["/nonexistent/perl"], broken, idle]), true)
  assert.equal(starterIsIdle(1, [busy, idle]), false)
})

test("the terminal's size is what it is now, before Node has handled the resize", async (t) => {
  const fx = createFixture(t)
  // The loop never returns to Node's event loop, where it would learn of a resize.
  const script = `import { terminalSize } from ${JSON.stringify(INPUT_MODULE)}
const first = terminalSize()
console.log("first " + JSON.stringify(first))
let now = first
while (now.columns === first.columns) now = terminalSize()
console.log("then " + JSON.stringify(now))`
  const app = fx.spawnApp({ command: ["node", "--input-type=module", "-e", script], cols: 100, rows: 30 })
  await app.waitFor('first {"rows":30,"columns":100}')
  app.resize(90, 30)
  await app.waitFor('then {"rows":30,"columns":90}')
  assert.equal(await app.waitExit(), 0)
})

test("without a terminal there is no size", () => {
  const script = `import { terminalSize } from ${JSON.stringify(INPUT_MODULE)}; console.log(terminalSize())`
  const { stdout } = spawnSync(process.execPath, ["--input-type=module", "-e", script], { input: "", encoding: "utf8" })
  assert.equal(stdout, "undefined\n")
})

test("a command ignores Ctrl-C, keeps its status, and gets its words unevaluated", () => {
  const words = ["$(echo no)", "a b", "", "'"]
  const script = 'kill -INT $$; printf "%s|" "$@"; exit 7'
  const [file, ...args] = ignoringInterrupts(["/bin/bash", "-c", script, "bash", ...words])
  const { status, stdout } = spawnSync(file!, args, { encoding: "utf8" })
  assert.equal(stdout, "$(echo no)|a b||'|")
  assert.equal(status, 7)
})
