// A scratch home for the folder finder's tests: real temporary directories, and never the host's zoxide.
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import type { TestContext } from "node:test"
import { createFinder } from "../../src/folders/finder.ts"
import type { Finder, FinderOptions, Search } from "../../src/folders/finder.ts"
import { writeProgram } from "./stand-in.ts"

export interface Scratch {
  home: string
  /** An empty folder that isn't in home: what's found from there is elsewhere. */
  outside: string
  /** A path in home. */
  at: (path: string) => string
  /** Make these folders; a path that doesn't end in "/" is an empty file. */
  make: (...paths: string[]) => void
  write: (path: string, text: string) => void
  /** Make a folder unreadable until the test is over. */
  lock: (path: string) => void
  /** Put a zoxide on PATH that prints these paths, or runs this script. */
  zoxide: (answer: string[] | string) => void
  /** What the launcher would know, with this home and this PATH. */
  context: (definitions?: Partial<FinderOptions["definitions"]>) => FinderOptions
  finder: (definitions?: Partial<FinderOptions["definitions"]>) => Finder
}

export function scratch(t: TestContext): Scratch {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "sst-folders-")))
  const locked: string[] = []
  t.after(() => {
    for (const path of locked) chmodSync(path, 0o700)
    rmSync(root, { recursive: true, force: true })
  })
  const [home, bin, outside] = [join(root, "home"), join(root, "bin"), join(root, "outside")]
  for (const path of [home, bin, outside]) mkdirSync(path)
  const at = (path: string) => join(home, path)
  const write = (path: string, text: string) => {
    mkdirSync(dirname(at(path)), { recursive: true })
    writeFileSync(at(path), text)
  }
  const context: Scratch["context"] = (definitions = {}) =>
    ({ home, env: { PATH: bin }, definitions: { version: 1, presets: {}, projects: {}, ...definitions } })
  return {
    home, outside, at, write, context,
    lock(path) {
      chmodSync(at(path), 0)
      locked.push(at(path))
    },
    make(...paths) {
      for (const path of paths) path.endsWith("/") ? mkdirSync(at(path), { recursive: true }) : write(path, "")
    },
    zoxide(answer) {
      if (typeof answer !== "string") writeFileSync(join(bin, "answer"), answer.map((path) => `${path}\n`).join(""))
      const script = typeof answer === "string" ? answer : `/bin/cat '${join(bin, "answer")}'`
      writeProgram(join(bin, "zoxide"), `[ "$*" = "query --list" ] || exit 9\n${script}\n`)
    },
    finder: (definitions) => createFinder(context(definitions)),
  }
}

/** The found folders as they're shown. */
export const shown = ({ folders }: Search): string[] => folders.map((folder) => folder.shown)
