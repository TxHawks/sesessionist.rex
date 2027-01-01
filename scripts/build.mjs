// Bundle src/main.ts into dist/sesessionist.mjs: one ESM file that runs on
// Node >= 24 or Bun with no node_modules.
//
//   node scripts/build.mjs           write the bundle
//   node scripts/build.mjs --check   rebuild in memory with the same options and
//                                    byte-compare with the committed bundle
//
// The output must be deterministic: dist/ is committed and checked. Paths in
// the bundle's comments are relative to the repository root, and esbuild adds
// no timestamps.
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { build, formatMessages } from "esbuild-wasm"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const OUTFILE = "dist/sesessionist.mjs"

// The notices that tui's licence asks for don't survive bundling, so point to them. Constant text: see above.
const BANNER = `// SE/SESSION/IST (MIT, see LICENSE). Generated from src/ by scripts/build.mjs; don't edit.
// Includes tui, Copyright 2026 Vercel, Inc. (Apache-2.0), and Unicode data: see THIRD_PARTY_NOTICES.md.`

const options = {
  absWorkingDir: ROOT,
  entryPoints: ["src/main.ts"],
  outfile: OUTFILE,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  charset: "utf8",
  banner: { js: BANNER },
  // What esbuild prints goes through esbuild-wasm's launcher. If stderr is a file, that calls itself until it crashes: it
  // takes seconds, and a build that has a warning fails. So report() prints instead.
  logLevel: "silent",
}

/** Print esbuild's warnings and errors. */
async function report({ warnings, errors }) {
  const color = process.stderr.hasColors?.() ?? false
  for (const [kind, messages] of [["warning", warnings], ["error", errors]]) {
    for (const text of await formatMessages(messages, { kind, color })) process.stderr.write(text)
  }
}

const args = process.argv.slice(2)
const check = args.includes("--check")
if (args.some((arg) => arg !== "--check")) {
  console.error("usage: node scripts/build.mjs [--check]")
  process.exit(2)
}

try {
  if (!check) {
    await report(await build(options))
    console.log(`Built ${OUTFILE}`)
  } else {
    const result = await build({ ...options, write: false })
    await report(result)
    if (result.outputFiles.length !== 1) throw new Error(`expected exactly one output file, ${OUTFILE}`)
    const built = result.outputFiles[0]
    let committed
    try {
      committed = readFileSync(new URL(`../${OUTFILE}`, import.meta.url))
    } catch {
      console.error(`${OUTFILE} is missing; run pnpm run build`)
      process.exit(1)
    }
    if (!Buffer.from(built.contents).equals(committed)) {
      console.error(`${OUTFILE} is out of date; run pnpm run build`)
      process.exit(1)
    }
    console.log(`${OUTFILE} is up to date`)
  }
} catch (error) {
  if (error && Array.isArray(error.errors)) await report(error)
  else console.error(error)
  process.exit(1)
}
