# Packaging a Rex plugin with Amber: research for sesessionist-tui

Researched 2026-12-30, from the output of read-only commands (`amber --help`, `amber --version`, `amber build --help`, `amber init --help`, `rex version`, `rex --help`, `rex run --help`, `rex config --help`, `rex api --help`, `rex api describe session.new_layer` and `rex skill show`) and from upstream sources. Nothing was installed, built or reloaded. The sources:
- `rawnly/amber` @ `3c7c148`, release v0.2.5
- `xeind/rex-fingers` @ `b5b9628`
- `devert/rex-fzf-url` @ `a410d1f`
- the Rex Lua reference, `lua.md` below: https://www.superlogical.com/rex/docs/reference/lua.md

## 1. Amber

### CLI (`amber --help`, v0.2.5)
- Commands: `build, clean, completion, doctor, init, install, list, outdated, restore, self-update, update`.
- Flags: `--plain`, `--no-reload`, `--server`, `-j`.
- Running `amber` with no command opens the plugin window.
- `amber build [plugin]`: "Run the build step of plugins that declare one, even if it already ran for the locked commit."
- `amber init <shell>`: prints shell code that puts `<root>/.amber/bin` on PATH. The default root is `$XDG_DATA_HOME/rex/plugins` or `~/.local/share/rex/plugins`.
- `amber list` shows the plugins and their states; `--plain` and `--json` are for scripts.

### Where things live
- **Install:** Homebrew `amber-rex` at `/opt/homebrew/opt/amber-rex/`.
  - Lua library: `libexec/amber.lua` plus `libexec/amber/{actions,build,git,import,loader,lock,spec,util}.lua`.
  - Type stubs: `libexec/types/{amber,rex}.lua`.
  - CLI binary: `libexec/bin/amber`.
  - The formula installs the README, but not `docs/`: that's only in the repository.
- **Checkouts:** `~/.local/share/rex/plugins/<owner>/<repo>`.
  - Shared prefix: `~/.local/share/rex/plugins/.amber`.
  - Its bin directory, `.amber/bin`, is `$AMBER_BIN_DIR`.
- **PATH of builds:** the Rex palette starts Amber's CLI without a shell, on the server's bare PATH, where plugin builds can't find tools that only the login PATH has, such as Homebrew's. The `cli` option names another command to start Amber with, which can set the PATH for builds.

### How the user declares plugins
```lua
local amber = dofile("/opt/homebrew/opt/amber-rex/libexec/amber.lua")
amber.setup({
  plugins = {
    "owner/simple.rex",
    { "owner/repo", main = "…", build = "…", opts = { … } }, -- only the name is required
  },
})
```
- Options beside `plugins` include `cli`, `auto_update` and `native_notifications`.
- Lua modules that the config loads itself with `require` are not Amber plugins, and Amber does not manage them. The reference launcher is such a module (`require("sesessionist/action")`).

### Lockfile (`amber-lock.json`)
```json
{ "format": 1, "plugins": {
  "owner/repo": { "built": "1111111…", "commit": "1111111…" } } }
```
- Without a build, an entry has only `commit`.
- **What triggers a build:** the user's spec contains `build = …`. The plugin repo has no manifest that declares a build.
- **The `built` field:** after a successful build, Amber writes the commit it built into `built`. The check is in `lock.lua:46-50`, which requires a 40- or 64-character hex string.
- **When a build runs:** `install`, `update` and `restore` build whenever the locked commit differs from `built`, and `amber build` always forces one (`docs/configuration.md:270`).
- **Unbuilt plugins:** until a build succeeds for the locked commit, Amber does not call the plugin's `setup` and reports the plugin as `unbuilt` (`configuration.md:271`, `plugin-authoring.md`).
- **Stale entries:** the lockfile keeps the entries of removed plugins until `amber clean --lock`.

### What a plugin repo needs (`docs/plugin-authoring.md`, README "Writing a plugin")
There is **no manifest file** (no JSON or TOML) and no metadata fields. The structure alone defines the plugin:
- **Module tree:** Amber loads from `rex/lua/` if it exists, otherwise `lua/`, otherwise `rex/`.
- **Entry module:** `main` defaults to the repo name with a trailing `.rex` removed. Amber looks for `<main>.lua`, then `<main>/init.lua`.
  - For a repo named `sesessionist-tui.rex`, the default `main` is `sesessionist-tui`, which resolves to `lua/sesessionist-tui/init.lua` (or the same path under `rex/lua/`).
- **The `setup` contract:** the module returns `{ setup = function(opts, ctx) … end }`.
  - `setup` runs on every load, reload and `rex config check`.
  - It must have no side effects such as network calls, installs or unrequested writes.
  - Errors in it are caught, and the plugin's status becomes `error`.
- **`ctx` fields:** `name`, `dir` (the checkout), `module_dir`, `commit`, and `data_dir`.
  - `data_dir` is `$XDG_STATE_HOME/rex/amber/<owner>/<repo>`. Amber does not create it.
  - Amber does not pass the path of the `rex` binary.
- **Loading** (`amber/loader.lua`):
  - A custom searcher is inserted at `package.loaders[2]` (`:23-42`). It resolves only `main` and its dotted submodules.
  - The plugin's module tree is appended to `package.path` only while the plugin loads (`:88-126`). That is for `rex.plugin` block modules.
  - Use distinctive module names, because `package.loaded` is shared.
- **Runtime constraints:**
  - `os.execute` and `io.popen` are unavailable. Use `rex.exec` with an argv list.
  - Actions have a short deadline.
- **Updates:**
  - `amber update [owner/repo]` moves to the newest commit or semver tag (`version = "^1.2.0"` with `vX.Y.Z` tags), rebuilds if a build is declared, and reloads Rex.
  - `update` and `restore` **refuse checkouts with untracked or modified files**. Build output must be gitignored or written to `data_dir`/`$AMBER_PREFIX`.
  - `auto_update = true` only shows a banner or notification. Config load never installs.
- **Local development:** `{ "owner/repo", path = "/abs/path" }`. Path plugins are never installed, locked or built.

## 2. Prior art

| Plugin | Layout | Entry point | How it finds its files or executable |
|---|---|---|---|
| `xeind/rex-fingers` | Go repo: `lua/rex-fingers/init.lua`, `main.go`, `bin/` (gitignored: `.gitignore` lists `bin/ dist/ local/`), `scripts/install.sh`, `scripts/build_release.sh` | `M.setup(user)` (`init.lua:772`) | Option `binary`, defaulting to `"rex-fingers"` on PATH (`:36-40`, `:309-310`). The user passes an absolute path, because "the PATH here may not be the one the runs…" (`:787`). `setup` probes the binary with `rex.exec({binary,"protocol"},{timeout=2})` (`:790`). |
| `devert/rex-fzf-url` | `init.lua` at the repo root, plus `lib/` and `bin/*.sh, *.pl` | Not Amber-shaped. It has no `lua/` or `rex/` directory, and its header says to clone it into `~/.config/rex/plugins/rex-fzf-url` and `require("plugins.rex-fzf-url")`. | Finds its own directory with `debug.getinfo(1,"S").source:gsub("^@",""):match("^(.*)/[^/]*$")` (`init.lua:16`). Runs `bash plugin_dir.."/bin/picker.sh"`. |

A plugin can share its repo with one for another program: Amber takes `rex/lua/<main>/` before `lua/<main>/`, and the user sets `main`.

**How rex-fzf-url opens its floating pane** (`init.lua:217-227`, called at `:438-455`):
```lua
rex.session.new_layer{ window_id = where.window_id, bounds = bounds, focus = true,
  layout = rex.layout.block{ flavor = "com.superlogical.terminal.shell",
                             options = { command = command } } }
```
- `command` is an argv list that begins with `env`, `VAR=…` because terminal options have no env setting (comment at `:432`).
- It gets `window_id` from `rex.session.view{}` (`:160-179`).
- **The reference launcher** (`sesessionist/action.lua:94-106`) uses `session_id` and a fixed `bounds = {0.31,0.08,0.38,0.84}`, plus:
  - `label = title`
  - `options = { shell = "none", command = {...}, exit = { on_completion = true } }`
  - it reads `layer.block_ids[1]` from the result

## 3. Rex Lua API (rex 1.1.0-preview.4, commit 7d21151; Lua reference `lua.md`)
- **`rex.action{name,title,run,description,category,keywords,args,repeats}`** (`lua.md:153-178`)
  - `name` may contain only lowercase letters, digits and `_`.
  - `run(ctx,args)` receives `ctx` with `session_id`, `block_id`, `client_id`, `origin` and `server`.
- **`rex.exec(argv,opts)`** (`:674-723`)
  - Options: `cwd`, `env`, `clear_env`, `stdin`, `timeout`.
  - Returns `{code,signal,stdout,stderr,timed_out,ok}`.
  - PATH lookup uses the command's PATH.
- **`rex.exec.start`** (`:725-752`)
  - Takes the same arguments plus `stdin=true`, stdout/stderr callbacks and `detach`.
  - The handle has `wait`, `write`, `kill`, `running` and `pid`.
  - Commands it starts are killed when the action returns, unless `detach = true`.
- **`session.new_layer` schema** (`rex api describe session.new_layer`):
  - Fields: `bounds` (`[x,y,w,h]` fractions), `focus`, `idempotency_key`, `layout`, `session_id`, `window_id`.
  - Lua: `rex.session.new_layer{…}` with `rex.layout.block{flavor, options}` (`lua.md:510-514`).
- **Finding the plugin's own directory:** prefer Amber's `ctx.dir` or `ctx.module_dir`, captured in `setup`. `debug.getinfo` works as a fallback (fzf-url).
- **No Rex docs on disk:** Rex installs only `Rex Server.app` in the RexServer `Versions/Current` directory, and I found no `.md` or `.lua` stub files in it. Amber's `libexec/types/rex.lua` covers only part of the API.

## 4. Shipping the TUI executable

| Option | What Amber supports | Pros | Cons |
|---|---|---|---|
| (a) Commit a prebuilt bundled JS file (`dist/sesessionist-tui.js`, run as `{node_or_bun, ctx.dir.."/dist/…js"}`) | Works with no build: a plain checkout is enough | No `unbuilt` state. `amber update` just works. Reproducible from the lock commit. | Generated artifact in git. Needs node or bun at runtime, and the server's PATH is bare (see "PATH of builds"), so resolve an absolute runtime path or take it from `opts`. Native npm deps can't be bundled. |
| (b) Build on install: the user spec sets `build = "bun install --frozen-lockfile && bun run build"` | Yes. Shell steps run in `module_dir` with `AMBER_*` env, a 30-minute limit, and the PATH that the command in `cli` sets, if the user gives one. | Keeps git clean. | Build is user-declared, not plugin-declared: the README must tell users to add it. `node_modules/` and `dist/` must be gitignored, or `update` refuses. Needs bun/node on the user's machine at install. Adding `build` later requires a manual `amber build`. |
| (c) `bun build --compile` standalone binary | Either committed (≈50–100 MB per platform, bad for git) or produced by a build step into `$AMBER_BIN_DIR` or `bin/` (gitignored) | No runtime dependency at launch. Fast start. | Platform-specific. Build-time bun required. Large. |

**Recommendation:** use (b) with the output in a gitignored `dist/`, and make (a) the fallback. The Lua finds the entry with `ctx.dir` and takes `opts.runtime` (an absolute path to bun or node) because the server PATH is bare. Mirror rex-fingers: probe the runtime in `setup` with a short `rex.exec` and fail clearly. Run the app in the float with `shell = "none"` and an argv command.

## 5. Naming
- **Action names:** the reference launcher's is `sesessionist`. Plugins prefix theirs with their own name, such as `rex_fingers*`.
- **Conventions:**
  - repos are named `rex-<thing>` or `<thing>.rex` (Amber strips `.rex` to form `main`)
  - action names are snake_case with a plugin prefix
  - block or plugin names are `owner.repo`
- **Suggestion:**
  - repo `sesessionist-tui.rex`
  - `main = "sesessionist_tui"`, set explicitly with a `lua/sesessionist_tui/init.lua` module dir (a hyphenated module also works but is awkward to require)
  - actions `sesessionist_tui*`
  - executable `sesessionist-tui`
  - state in `ctx.data_dir`, never `~/.local/state/rex/sesessionist`
  - Check the exact prefix for collisions with `sesessionist`, the reference launcher's action.

## Residual risks
- I did not test anything live. In particular, I did not exercise build or update flows or floating-pane behaviour. Everything comes from docs and source.
- Amber is alpha (v0.2.5), so the spec and loader may change.
- The Rex Lua reference was fetched from the web and may differ slightly from preview.4.
- I did not read Amber's `build.lua` in full.
