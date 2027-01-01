# Coding standards

What `pnpm run check` can't catch.

## Tests

- Tautological tests considered harmful. Avoid writing them: every test must be able to fail for a real defect.
- Test what a user sees or gets, at one of these levels:
  - a screen in `createTestApp`: keys and mouse in, text and the screen's result out, at a few telling sizes
  - a feature's flow with a stand-in for the app (`AppApi`)
  - the exported functions of a module that doesn't draw, on real temporary directories
  - the launcher in a pseudo-terminal, with a stand-in `rex` (`test/e2e`)
  - the Lua action with a stub of Rex (`test/lua`)
- Say at the top of a test file, in words, what it covers and where the neighbouring cases are.
- Test what this launcher promises its user, never that it matches another program.
- Starting programs takes most of the tests' time, and one Git command can start several. Use Node or read a file where
  that proves the same. Split a test file by subject once it takes more than about 12 s alone.
- `ScratchGit.template(build)` (`test/support/git-fixture.ts`) builds a file's repositories once and gives each test a
  copy. `build` mustn't commit a path in its own tree, such as an absolute symlink. A test about how a repository comes
  to be builds its own.
- Write stand-in programs with `writeProgram` (`test/support/stand-in.ts`), as macOS examines each new executable for
  0.1 to 0.2 s. It makes a link to a committed file, so call it again to change the program: a write or a chmod would
  change that file. A test about the program's file itself writes its own.
- A made-up home directory that's looked up on disk isn't below `/home`: on macOS an automounter answers there, slowly.

## The interface

- Screens follow `docs/design.md`.
- On screen, a preset of the definitions is a **layout**. Errors about the definitions themselves say preset, as the
  code, the IDs and the history file do.

## What changes together

- `README.md` and `docs/guide/` stay true when keys, texts, options, paths or requirements change. Each fact lives in
  one page, and the messages quoted in `troubleshooting.md` follow the source.
- `THIRD_PARTY_NOTICES.md` covers what the bundle contains. Update it when `tui` is upgraded or another package gets
  bundled.
- The toolchain runs without optional packages. That's why it has `esbuild-wasm` and TypeScript 6: `esbuild` and
  TypeScript 7 ship their binaries as optional packages.

## The native build

`scriptc` compiles `src/` into an executable that isn't Node, and runs some TypeScript differently. The unit tests and
`tsc` don't notice, so run `pnpm run test:e2e:native` once when work in `src/` is done; `scripts/build-native.sh` says
what it needs. These compile, and fail there:

- **An object is copied when its type changes** (warning SC6001), and the copy has only the new type's fields. A
  narrower type, also an inferred one, loses the others: annotate it. `===`, `indexOf` and writes don't see the original.
- The same goes for what a generic function gets when it's in another function or behind an interface. That's why
  `AppApi` and `Display` are classes. Call their methods on the object.
- `process.env` given to a function is a copy. Write to `process.env` itself.
- `spawn` passes on no descriptors above 2.
