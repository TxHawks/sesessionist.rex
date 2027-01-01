// Build the bundle, then run every test: test/unit and test/e2e in one `node --test`, and test/lua beside it, whose output
// follows when both are done. Exits 1 if any of them fails, and the last line says which.
import { spawn } from "node:child_process"
import { globSync } from "node:fs"
import { availableParallelism } from "node:os"
import { fileURLToPath } from "node:url"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const PATTERNS = ["test/unit/**/*.test.ts", "test/e2e/**/*.test.ts"]

// Test files at once. They wait for programs to start more than for a core, and macOS starts only some 400 a second: with 17
// on 18 cores it takes 2 s longer than with 12, and each test takes longer, so it comes nearer to its time limits.
const CONCURRENCY = Math.min(12, Math.max(1, availableParallelism() - 1))

/** The programs that run now, each with a process group of its own, so that ending the run ends all that they started. */
const children = new Set()
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => {
    for (const child of children) {
      try {
        process.kill(-child.pid, "SIGTERM")
      } catch {} // it has just ended
    }
    process.exit(1)
  })
}

/** Run a program from the repository's root. Resolves to whether it exited 0, and what it wrote unless that's shown already. */
function run(command, args, stdio = "inherit") {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: ROOT, detached: true, stdio: ["ignore", stdio, stdio] })
    children.add(child)
    let output = ""
    for (const stream of [child.stdout, child.stderr]) stream?.setEncoding("utf8").on("data", (text) => { output += text })
    child.on("error", reject)
    child.on("close", (code) => {
      children.delete(child)
      resolve({ passed: code === 0, output })
    })
  })
}

// Node says that all passed when there are no test files.
for (const pattern of PATTERNS) {
  if (globSync(pattern, { cwd: ROOT }).length === 0) {
    console.error(`test:all: no test files match ${pattern}`)
    process.exit(1)
  }
}
if (!(await run(process.execPath, ["scripts/build.mjs"])).passed) process.exit(1)
const [node, lua] = await Promise.all([
  run(process.execPath, ["--test", `--test-concurrency=${CONCURRENCY}`, ...PATTERNS]),
  run("sh", ["test/lua/run.sh"], "pipe"),
])
process.stdout.write(`\n${lua.output}`)
const said = ({ passed }) => (passed ? "passed" : "FAILED")
console.log(`test:all: unit and e2e ${said(node)}, Lua ${said(lua)}`)
process.exitCode = node.passed && lua.passed ? 0 : 1
