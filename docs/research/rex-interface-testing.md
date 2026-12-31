# Rex interface and testing without a live server

"The reference launcher" is the earlier launcher that this plugin ports. Source files named here are its own unless stated otherwise.
CLI version from `rex version`: **rex 1.1.0-preview.4** (commit 7d21151e, built 2026-12-23). The Rex app has a version of its own, which can differ from the CLI's.
What's said about the CLI comes from help, version and `rex api list|describe` (schema) output only.

## 1. Every Rex interaction the reference launcher makes

### Environment and common CLI prefix
- `REX_SERVER` must be `unix:/...`. The picker refuses anything else (`sesessionist/picker:88-90`). `create-session:203-209,250` does the same. The creation lock is keyed by the socket path (`creation_lock.py:4-23`).
- `REX_BLOCK` identifies the starter pane for Startup (`startup:5`, `startup_session.py:27,33`). The picker sees the float's own REX_BLOCK, so the action passes the *opening* block as an argument instead (`action.lua:88-89`).
- `REX_CLIENT` is unset for Startup (`startup:12`). The client is always passed explicitly with `-C`.
- Common prefix: `rex --autostart=false --server "$REX_SERVER" -C "$CLIENT"`
  - picker: `picker:101`
  - create-session: `create-session:268` (adds `api call`)
  - Startup omits `-C`: `startup_session.py:34`
- Picker argv: `picker CLIENT_ID DEFINITIONS_JSON HOST_SESSION_ID [OPENING_BLOCK_ID] [startup [NOTIFY_SOCKET]]` (`picker:6,77-80`). `SESESSIONIST_CLIENT` and `SESESSIONIST_ASSOCIATIONS` are passed to create-session (`picker:221`, `create-session:4`).

### CLI and API calls

| Purpose | Invocation | Fields used | Where |
|---|---|---|---|
| List sessions | `<prefix> api call session.list` | `.sessions[].session_id` (must be a non-empty string with no control characters), `.label` | `picker:104`; `home-rows:9-27`; `session_list.py:53-75`; `create-session:273-287` |
| Name-collision check | same, case-folded label compare | `label` | `create-session:296-300` |
| Create session | `<prefix> api call session.create '{"label":NAME,"initial_windows":[{"window_label":…,"layout":TREE}]}'` | reply `session_id`, `initial_windows[0].block_ids[0]` (first pane) | `create-session:68-81,303-309`; `launch_response.py:61-73` |
| Layout tree | `{"split":{"direction":AXES[..],"ratio":r,"before":…,"after":…}}` / `{"block":{"flavor":FLAVOR,"options":{"cwd":root},"label"?}}` | – | `create-session:68-81` |
| Definitive rejection | exit>0, empty stdout, stderr matches `Error: … (status=400 code=bad_request\|revision_too_low / 404 not_found\|method_not_found / 409 conflict)` | – | `launch_response.py:21-27` |
| Focus first pane | `<prefix> focus -s SESSION BLOCK` | exit code only | `picker:422` (via `pane_request.py focus`) |
| Return focus on dismiss | `<prefix> focus -s HOST_SESSION RETURN_BLOCK` | ignored | `picker:43` |
| Switch app to session | `<prefix> do session.select session_id=ID` (a client action, so it needs `-C`) | exit code; 404 `session_not_found` | `picker:423`; `switch-response:8` |
| Startup: find session | `rex … session inspect $REX_BLOCK --json` | `session_id` | `startup_session.py:100` |
| Startup: api helper | `rex … api call METHOD JSON`: `session.list`, `session.view` (`windows[].window_id`), `session.list_blocks` (`blocks[].block_id/placement/window_id`), `server.status` (`instance_id`) | | `startup_session.py:40-56,111` |
| Startup: block methods | `rex … block call -s S -b B program_status\|process\|modes\|format '{"format":"vt",…}'` | `records`, `foreground.pid`, `screen`, `content` | `startup_session.py:46-75` |
| Startup: open launcher | `rex … do -s S -b B sesessionist startup=true [startup_notify_socket=…] --json` | `block_id` | `startup_session.py:84-92` |
| Startup: wait | `rex … wait -s S PANE` | exit code | `startup_session.py:94-95` |

### Lua action (`sesessionist/action.lua`)
- `rex.call("server.status",{})` reads `instance_id` (line 62).
- `rex.session.list_blocks{session_id}` (line 68).
- `rex.call("block.close",{session_id,block_id})` toggles the launcher closed (line 73).
- `rex.call("client.list",{session_id,kinds={"app"}})` is used for Startup. It requires exactly one connected `peer` app (lines 44-51). Otherwise the client is `ctx.client_id` (line 81).
- `rex.session.new_layer{session_id,bounds={0.31,0.08,0.38,0.84},focus=true,layout=rex.layout.block{flavor="com.superlogical.terminal.shell",label=title,options={shell="none",command=argv,exit={on_completion=true}}}}` reads `block_ids[1]` (lines 94-108).
- Ownership is tracked per server instance by the `launcher-ownership` shell helper under `$TMPDIR/rex-launcher-panes-$UID` (line 36; `launcher-ownership:11`).
- Alerts use `rex.exec.start({"/usr/bin/osascript",...},{detach=true})` (line 13).

## 2. CLI and API surface (from help and schema)
- **List:** `rex ls [--json] [-q]`, or `rex api call session.list`. The schema allows no input and returns `{sessions:[{session_id,label}]}` in creation order.
- **Inspect:** `rex session inspect [SESSION] [--json]`. A block ID resolves to its session, with fallback to REX_BLOCK, then REX_SESSION. `rex block inspect` also exists, as do `session.view`, `session.list_blocks` and `session.describe_block`.
- **Create with tabs and splits in a cwd:** use `rex api call session.create JSON|@file|-`.
  - Input: `label` (≤128 chars), `initial_windows[{window_label, layout}]`, and optional `idempotency_key` (≤128 bytes; makes a retry safe).
  - Output: `session_id` and `initial_windows[{window_id, block_ids (layout order: before then after), revision}]`.
  - The call is atomic: if any window fails, no session is created.
  - Error codes: `bad_request` (malformed layout), `not_found` (unknown flavor), `conflict` (too many sessions).
  - The call does not attach the caller to the new session, and the new blocks are unowned.
  - `idempotency_key` is not used by the reference launcher. It is worth adopting.
  - CLI alternative: `rex new [LABEL] -c DIR --window LABEL --json`. It creates only one window and one terminal, so tabs and splits would need `window new -s S LABEL -c DIR --focus=false --json` plus `split -s S -b BLOCK --split right|left|above|below --ratio PCT -c DIR`. That is non-atomic, so prefer session.create.
- **Naming:** `rex session rename [SESSION] LABEL`, or `session.set_label`, `session.set_window_label`, `session.set_block_label`.
- **Switch the app:** `rex -C CLIENT do session.select session_id=ID`. `session.select` is not in `rex api list`, which means it is an app/client action. Lists of client actions come from `rex -C X actions` (not run: it reads the state of a live client). Also available: `client.perform` and `client.action`.
- **Focus:** `rex focus -s SESSION TARGET` (block or window ID, label, ID suffix, or index), or `rex block focus`, or `session.focus_block`.
- **Close a floating pane:** `rex block close -s S BLOCK...`, or `block.close`. For the whole float, use `session.close_layer {layer_id}`: it rejects the tiled layer, and focus returns to the previous layer. `session.new_layer` returns `layer_id` and `block_ids`. Its `focus` defaults to false, and `bounds` are fractions of the window.
- **Other:** `rex wait TARGET [-s] [--for D] [--json]` (exit 3 means the target was already closed). `rex api describe METHOD` prints schemas.
- **Global flags:** `--autostart` (default true; always pass `=false`), `-C`, `-S/--server`, `--timeout` (default 10s).

## 3. How the reference launcher's tests stand in for Rex
- **Stand-in executable:** `tests/fixtures/rex`, a Python script placed first on PATH (`test_picker_acceptance.py:63`). It never contacts a server.
  - State lives in `$TMPDIR` (the test's scratch tree): `rex-sessions.json` is read and written on every call (lines 17-25).
  - It matches argv **exactly**, against the expected prefix `--autostart=false --server $REX_SERVER -C client:fixture` (line 19). Branches:
    - Startup requests, enabled by `startup.json` (108; `startup_reply` 56-104)
    - `session.create`, with `create-error` (110) or success (114-135; it synthesizes block IDs per leaf)
    - `focus -s` (136)
    - `session.list` (148)
    - `do session.select` (157)
  - Any other call exits **2** with "call not allowed" (171). Tests assert that no exit-2 calls happened (`fixture_rex.py:70-75`).
  - Every call is appended to `rex-calls.log` as `{argv, code, home, zoxide_data_dir}` (174-178).
  - Fault and timing knobs are flag files: `list-error`, `list-reply` (exact bytes), `create-error`, `slow-create`, `omit-session-id`, `deny-focus`, `switch-error`, `vanish-before-switch`.
  - Holds: `hold-*` gates make the script block until the test removes them, and `*.pending` records the process group so the test can drain it (34-47). This proves ordering without timing guesses.
- **Python helpers** (`tests/fixture_rex.py`):
  - `set_sessions`, `set_list_reply`, `refuse_list`
  - `calls()` strips the shared flags (lines 50-56)
  - `assert_at_most_listed`, `assert_nothing_launched`, `assert_no_unsafe_effects`
  - Hostile label `TWIN_LABEL` holds shell metacharacters, to prove labels are never evaluated (lines 17-18)
- **Lua action:** `tests/manual_action.lua` loads the real `action.lua` against a fake `rex` table (stubs for `exec`, `json`, `action`, `call`, `session`…). The stand-in reaches it through `FIXTURE_ACTION_DRIVER` (`fixtures/rex:85-94`).
- **PTY:** `tests/fixture_terminal.py`
  - `pty.fork` with a 120x40 `TIOCSWINSZ`, default signal handling, and a chosen env and cwd (31-47).
  - It keeps **no screen model**: it strips ANSI with a regex and matches text (`screen()`, line 76). It answers the DSR cursor-position request `ESC[6n` with `ESC[1;1R` (fzf needs that).
  - Assertions: `expect`, `expect_latest(label, value)` (the newest rendering), `expect_new_screen`, which keys off the last `ESC[?1049h` alternate-screen entry, and `resize`.
- **Waits:** `tests/fixture_wait.py`. `HANG_TIMEOUT=20` is a hang detector, never a speed check. The per-test `SIGALRM` is 60s and kills descendants. `wait_for` polls.
- **Setup** (`LauncherFixture.setUp`, `test_picker_acceptance.py:44-75`):
  - temp scratch dir, then copy the launcher into an isolated `XDG_CONFIG_HOME/rex`
  - PATH contains only the fixture bin plus fzf, lua and jq symlinks (so there is no real rex)
  - set `HOME`, `TMPDIR`, `XDG_STATE_HOME` and `XDG_DATA_HOME`
  - `REX_SERVER=unix://$tmp/fixture.sock`, `REX_BLOCK=block:fixture-launcher`
  - clean up the lock file
- **What to mirror** (re-implement in TS; don't import):
  - A stand-in that is strict about argv and refuses unmodeled calls with a distinct exit code.
  - A JSONL call log plus a mutable session file.
  - Flag-file fault injection.
  - Hold gates for dismissal-during-request tests.
  - Hostile labels.
  - An isolated env: XDG dirs, HOME, PATH with no real rex, and a fake `REX_SERVER`/`REX_BLOCK`.
  - Text assertions on the newest frame.
  - A hang-only timeout policy.

## 4. Recommended strategy

Tools to build on: Node 26 or Bun 1.4, python3 (`pty` is in its standard library; `pyte` and `pexpect` are not), and macOS's `/usr/bin/script` and `/usr/bin/expect`.

**Fixture evidence:** `Bun.spawn(..., {terminal:{cols,rows,data}})` works. In a test run, the command had a terminal of 100 columns and ended with exit code 0, so a native PTY is available with no node-pty build.

1. **Unit tests (`bun test`)** for pure logic:
   - building the layout and session.create request from presets
   - name collision (casefold)
   - parsing session.list strictly (reject a missing or non-string `session_id` and control characters)
   - classifying replies (definitive rejection vs unknown, using the regex above)
   - building argv
   Keep all Rex I/O behind one `RexClient` module that spawns `rex` with an argv array (never a shell) and always passes `--autostart=false --server $REX_SERVER -C $CLIENT`.
2. **Fake `rex` on PATH:** a small Bun or Python script in the repo's `test/fixtures/bin/rex`.
   - Exact-argv matching for: `api call session.list`, `api call session.create <json>`, `focus -s S B`, `do session.select session_id=…`, and optionally `block close`.
   - JSONL log; exit 2 for anything else; flag-file faults and hold gates as described in section 3.
   - Run it with `REX_SERVER=unix://$tmp/fixture.sock` and a scratch `TMPDIR`/`HOME`/`XDG_*`.
3. **End-to-end PTY tests** using Bun's built-in terminal option.
   - Feed keys and assert ANSI-stripped text on the newest frame.
   - Answer `ESC[6n` if the TUI library queries the cursor.
   - A screen emulator would need a local dependency; for example `@xterm/headless` in devDependencies. Python's `pyte` is a package that would have to be installed too.
   - Fallbacks: node-pty (native build), `script -q /dev/null cmd`, or python `pty`.
4. **Lua plugin:** stub the `rex` global in plain `lua`, as `manual_action.lua` does. Assert the `session.new_layer` arguments (bounds, `shell="none"`, `exit.on_completion`) and the toggle via `block.close`.
5. **Native verification:** label all of the above as fixture evidence. A real smoke test needs a live Rex session.

## Residual risks
- The CLI and the app can be different versions, so flag and method behaviour may differ.
- I did not confirm from the CLI that `session.select` is a client action or what its schema is: `rex -C X actions` was not run.
- `rex api list` and `rex api describe` do contact the server. They return schema only, not session state.
- The fake rex validates only what the stand-in models. Exact native error strings come from the reference launcher's regex, not from observation.
