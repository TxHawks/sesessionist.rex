# Native evidence

> The checks that were blocked here were finished later: see [Run 2](#run-2-strict-isolation) below. The final commit was
> checked in [Run 3](#run-3-final-commit).

**NATIVE evidence from one private, headless Rex server, with no app attached.** Everything else in this repo's
tests is fixture evidence. Run on 2026-12-30.

**Incomplete.** The plugin loads through Amber, and its action opens, toggles and closes the floating pane. The app
then refused to start its home screen, because panes of this server have no `REX_SERVER` (N1). Everything behind the
home screen is **BLOCKED**, not passed. The run was stopped there.

## Results

| # | Check | Verdict |
|---|---|---|
| 1 | Server starts, config loads, `session.list` is empty | PASS |
| 2 | Action registered with title `SE/SESSION/IST · TUI` | PASS |
| 3 | Host session created | PASS |
| 4a | The action opens a floating pane that runs the app | PASS |
| 4b | The app draws the home screen (projects, presets, glyph widths) | BLOCKED by N1 |
| 5 | Running the action again closes only that pane | PASS (with the app on its error screen) |
| 6 | Esc closes the pane | PASS (with the app on its error screen) |
| 7 | Launching a project: session, tabs, split, labels, history, import | BLOCKED by N1 |
| 8 | Reopening in the new session lists the previous host | BLOCKED by N1 |
| 9 | Startup executable | BLOCKED by N1 (not run) |
| 10 | Evidence for what failed natively | Recorded below: N1 to N3 |

## Setup

- macOS, Node 26, Amber 0.2.5.
- `rex version`: `rex 1.1.0-preview.4`, commit `7d21151e83b8e4add3ca8c690a676058c9d47a90`, API revision 69.
- Plugin: commit `4a57dbb` plus a rebuilt `dist/sesessionist-tui.mjs`
  (SHA-256 `36117035829e7729706560646a622933e5538c3aaf8b465e8fc8e4e1205c76f8`).
- `S` is a new scratch directory, written here and below as `/tmp/sst-native-XXXX`. The server command, run in `$S/home`:

  ```
  rex server run --listen unix://$S/rex.sock --state-dir $S/state --config $S/config/rex/init.lua --restore=false
  ```

- Server environment, built with `env -i`: `HOME=$S/home`, `XDG_CONFIG_HOME=$S/config`, `XDG_STATE_HOME=$S/xdg-state`,
  `XDG_DATA_HOME=$S/xdg-data`, `XDG_CACHE_HOME=$S/xdg-cache`, `TMPDIR=$S/tmp`, `USER`/`LOGNAME=me`, `SHELL=/bin/zsh`,
  `LANG=en_US.UTF-8`, and
  `PATH=<Rex Server.app>/Contents/MacOS:<Node's folder>:/usr/bin:/bin:/usr/sbin:/sbin`. No `REX_*` variable. (`Rex Server.app` is in
  `~/Library/Application Support/com.superlogical.rex/RexServer/Versions/Current/`.)
- Every client command went through a function `R` that unsets `REX_SERVER`, `REX_SESSION`, `REX_BLOCK`, `REX_CLIENT`
  and `REX_CONFIG`, uses the scratch `HOME`/XDG/`TMPDIR`, and runs
  `rex --autostart=false --server unix://$S/rex.sock …`.
- `init.lua` loaded the plugin through **Amber's `path` spec**, with `definitions = dofile(…/rex/defs.lua)`. That worked, so
  the `package.path` fallback wasn't needed.
- `defs.lua`: preset `dev` (`base_dir = "~/code"`; tab `Edit` with a 0.7 `columns` split labelled `editor`/`side`, tab
  `Logs`), project `alpha` (relative root, name with U+F07B) and project `beta` (absolute root).
- An old-launcher history file with one ad hoc entry was seeded at `$S/xdg-state/rex/sesessionist/mru.json`.

## Checks

### 1. Server and config: PASS

```
INFO  Rex server ready command="rex server run" endpoint=unix:///tmp/sst-native-XXXX/rex.sock instance_id=…
$ R api call session.list
{"sessions":[]}
```

The log has no warning or error from loading the config. A table loaded with `dofile` passes the definitions validator
(Q2's open point). Amber wrote nothing: no lockfile in `$S/config/rex`, no plugin directory in `$S/xdg-data`.

### 2. Action: PASS

```
$ R actions
sesessionist_tui      SE/SESSION/IST · TUI      startup?, startup_notify_socket?
```

`--json` gives the description "Switch to a running local session or launch a project.", `startup` as boolean and
`startup_notify_socket` as string.

### 3. Host session: PASS

`R api call session.create` with one terminal block in `$S/home` returned a session ("Host one") and its block.

Run before any session existed, `R do -s "" sesessionist_tui` failed as designed:
`Error: Open the launcher from a working session`.

### 4. Opening: pane PASS, home screen BLOCKED

`R do -s "$H" sesessionist_tui` exited with 0 after 0.84 s. `session.list_blocks` then showed a second block in the same
window, in a new layer:

```
"block_id": "block:00000000-0000-7000-8000-000000000001",
"label": "SE/SESSION/IST · TUI",
"placement": "placed",
"window_id": "window:00000000-0000-7000-8000-000000000002",   (the host's window)
"layer_id": "layer:00000000-0000-7000-8000-000000000003"      (the host pane is in …000000000004)
```

The launcher script found Node and started the bundle. The whole screen (`R capture --trim`):

```
                              SE/SESSION/IST · TUI

  REX_SERVER must name the local unix server (got: '').

  Dismiss [esc]
```

So the banner and the message screen draw natively. Rows, glyph widths and the legend were never drawn.

### 5. Toggle: PASS

Before, `$TMPDIR/rex-sesessionist-tui-panes-UID/` (mode 0700) held one record, `<instance>.<session>.<block>`, naming the
launcher's block. `R do -s "$H" sesessionist_tui` exited with 0. Afterwards only the host block was left and the record
was gone.

### 6. Esc: PASS

A new pane opened. `R send-key -s "$H" -b "$B" escape` exited with 0, and the block was gone 1.5 s
later. The host pane was the focused block. The ownership record stays after Esc; by design the next run of the action
clears it, which was not checked here.

### 7, 8, 9: BLOCKED

All three need the app, or the Startup script, to reach the server. Not run. The seeded history file still had its
original SHA-256 (`86601ff8…7650da`), modification time and size at the end, but the import was never exercised.

## Findings

### N1. Bug: the launcher is unusable on a server started with `rex server run`

The app takes the server address only from `REX_SERVER`. Panes of this server don't have it. Seen in two ways:

- the app's own message above, `got: ''`;
- the environment of the pane's Node process (`ps eww`). Its only `REX_*` variables were `REX_BLOCK` and `REX_BIN_DIR`.

Rex's API help (text inside the `rex` binary) limits the variable to some servers: "A server that a `rex` command started
also puts it in the `REX_SERVER` environment variable of each of its terminals." The public page
<https://www.superlogical.com/rex/docs/automate/cli> says instead that Rex sets it in every terminal. An ordinary Rex
server was seen to set it, so this doesn't affect an ordinary setup.

The address is available to the Lua action, which already calls `server.status` for the instance ID. Verbatim, from
`R api call server.status '{}'`:

```json
"listeners": [
  {
   "endpoint": "unix:///tmp/sst-native-XXXX/rex.sock",
   "addresses": [
    "/tmp/sst-native-XXXX/rex.sock"
   ],
   "transport": "unix",
   "admission": "peer_credentials",
   "primary": true
  }
 ]
```

Suggested fix: the action passes the `endpoint` of the `unix` listener to the app as an argument, and the app prefers it to
`REX_SERVER`. Open points for whoever does it:

- Only one listener was seen. A server with `--extra-listen` has several; choose by `transport` and `primary`.
- Whether `endpoint` is percent-encoded like `REX_SERVER` (`Application%20Support`) wasn't seen, as this path has no space.
- The Startup script can't use this: it runs before the action and has only `REX_BLOCK`. Without `REX_SERVER` its first
  test fails and it goes straight to the login shell (from reading the script).

### N2. Outdated comment: terminal blocks do have an `env` option

`lua/sesessionist_tui/init.lua:148` says "A terminal block has no environment option". In 1.1.0-preview.4,
`block_creator.list` lists `env` for `com.superlogical.terminal.shell`: "Environment variables to set or remove for the
program. […] The changes apply to the server's environment, and then Rex sets TERM, PWD, SHELL and the REX_ variables".
The `/usr/bin/env` prefix for `runtime` still works, so this is a cleanup. Whether a `REX_SERVER` set this way survives was
not tried.

### N3. Panes don't get the server's `HOME`

Rex on macOS starts every pane, also with `shell = "none"`, through `/usr/bin/login`:

```
/usr/bin/login -q -flp me /bin/bash --noprofile --norc -c name=$1; shift; exec -a "-$name" -- "$@" rex-login sh /bin/sh /path/to/sesessionist-tui.rex/bin/sesessionist-tui --client client:…
```

The server had `HOME=/tmp/sst-native-XXXX/home`. The launcher's Node process had `HOME=/Users/me`, while its
`XDG_*` and `TMPDIR` were still the scratch ones. Two consequences:

- A scratch `HOME` on the server does **not** isolate its panes. A login shell in one reads the account's real shell configuration, and
  can write there.
- If the server's `HOME` differs from the account's, `~` in the definitions (expanded in Lua) and `~` in the app name
  different directories. This follows from the code; it wasn't observed.

## Stopping the server

SIGTERM to the `rex server run` process ended it: the server log ends with `Rex server stopped`, and its exit status was 0. No
process naming the scratch directory was left.

## For a continuation

- Proposed, not tried: the same server command with two more variables in the server's environment,
  `REX_SERVER=unix://$S/rex.sock` (expected to reach the panes) and `ZDOTDIR=$S/zdot` (so that zsh panes, including those
  of launched projects, don't read the account's shell configuration). Check both in the first pane before opening more.
- Check 9 needs the pane's directory to be its `HOME`, so run it as `/usr/bin/env HOME=$S/home …/libexec/startup`.
- Unknown until the app gets further: through `rex do`, the action passes the ID of the short-lived CLI client to the app.
  Whether `rex -C <that ID> api call …` still works once that client has gone decides checks 4b, 7 and 8 without an app.
- Not covered by any check: the behaviour with invalid definitions (D1), reopening after Esc, several listeners.

---

# Run 2 (strict isolation)

**NATIVE evidence from one new private, headless Rex server, with no app attached.** 2026-12-30.
It finishes the checks that N1 blocked in run 1.

## Results

| # | Check | Verdict |
|---|---|---|
| 1, 2, 3 | Server and config, action, host session (repeated) | PASS |
| 4b | The app draws the home screen; glyph widths | PASS |
| 5 | Running the action again closes only that pane, now with home drawn | PASS |
| 6 | Esc closes the pane, now with home drawn; reopening after Esc | PASS |
| 7 | Launching a project: session, tabs, split, labels, directory, focus, history, import | PASS |
| 7 | …and the app switch at its end | NOT VERIFIABLE without an app |
| 8 | The new session lists the previous host and leaves itself out | PASS |
| 9 | Startup executable without an app: says so, then becomes the shell | PASS |
| 9 | Startup executable offering the launcher and closing its host | NOT VERIFIABLE without an app |
| N1 | Fix F1: the app works in a pane without `REX_SERVER` | PASS |

**Still NOT VERIFIED:** real app switching, and the visual layout in an app (position, size, fonts, colours). No app was
attached.

## Setup

- The same Node, Amber and `rex` (1.1.0-preview.4) as run 1.
- Plugin: commit `507a2b0` plus a rebuilt `dist/sesessionist-tui.mjs` (SHA-256
  `ca79e7de3fef52f5ccb7ef448e1f16f971cd78a333e89d488bbcdb574c93408d`, the same after the run). Loaded through Amber's
  `path` spec.
- The same server command as in run 1, with a new `$S`, but its whole environment was this:

  ```
  env -i
    PATH=<Rex Server.app>/Contents/MacOS:<Node's folder>:/usr/bin:/bin:/usr/sbin:/sbin
    USER=me  LOGNAME=me  LANG=en_US.UTF-8  SHELL=/bin/sh
    TMPDIR=$S/tmp  HOME=$S/home  ZDOTDIR=$S/zdot
    XDG_CONFIG_HOME=$S/config  XDG_STATE_HOME=$S/xdg-state  XDG_DATA_HOME=$S/xdg-data  XDG_CACHE_HOME=$S/xdg-cache
    REX_SERVER=unix://$S/rex.sock
  ```

- Every client command (`R`) ran `rex --autostart=false --server unix://$S/rex.sock …` from the same `env -i`.
- `$S/zdot` had two files: an empty `.zshrc`, so that zsh doesn't start its new-user setup, and a `.zshenv` that logs
  which zsh read it.
- `defs.lua` as in run 1, with absolute paths under `$S`; the preset's label also has U+F07B. The old launcher's
  history file was seeded with one ad hoc entry.

## What reaches the panes

From inside the first pane, before any other was opened:

```
Z=/tmp/sst-native-XXXX/zdot H=/Users/me SH=/bin/zsh HF=/tmp/sst-native-XXXX/zdot/.zsh_history
REX_SERVER=unix:///tmp/sst-native-XXXX/rex.sock
TMPDIR=/tmp/sst-native-XXXX/tmp
XDG_STATE_HOME=/tmp/sst-native-XXXX/xdg-state      (the other XDG_* likewise)
```

So `ZDOTDIR`, `XDG_*`, `TMPDIR` and `REX_SERVER` reach the panes. Two do not: `HOME` is reset (N3), and with
`SHELL=/bin/sh` Rex still starts the account's login shell, here `/bin/zsh`. The six zsh processes up to check 9 logged that they
read the scratch `.zshenv`; the log wasn't read again for the three that the replay under check 7 started later. Listings of the
account's own shell and Rex configuration were identical before, during and after the run.

## Checks

### 1, 2, 3. PASS

`{"sessions":[]}`; no warning or error in the log from loading the config; `R actions` lists `sesessionist_tui`,
`SE/SESSION/IST · TUI`, `startup?, startup_notify_socket?`. "Host one" was created with one default-shell pane.

### 4b. Home screen: PASS

`R do -s "$H" sesessionist_tui` exited with 0 after 0.08 s. The launcher's command starts with
`/bin/sh /path/to/sesessionist-tui.rex/bin/sesessionist-tui --server unix:///tmp/sst-native-XXXX/rex.sock --client client:…`.
`R capture --trim`:

```
                              SE/SESSION/IST · TUI
╭──────────────────────────────────────────────────────────────────────────────╮
│⚡  Pick a session, any session...                                            │
╰──────────────────────────────────────────────────────────────────────────────╯
╭──────────────────────────────────────────────────────────────────────────────╮
│❯ 󰾍 alpha  /private/tmp/sst-native-XXXX/home/code/alpha-app                   │
│  󰾍 beta  /private/tmp/sst-native-XXXX/home/beta                              │
│                                                                              │
│  Ⲗ Dev  a·b  Create a new session  /tmp/sst-native-XXXX/home/code           │
│                                                                              │
│   Old adhoc   /private/tmp/sst-native-XXXX/home/adhoc-src                  │
│                                                                              │
╰──────────────────────────────────────────────────────────────────────────────╯
╭ details ─────────────────────────────────────────────────────────────────────╮
│alpha                                                                         │
│󰾍  Project · Alpha  x·y                                                      │
│Preset    Dev  a·b                                                           │
│Path      /private/tmp/sst-native-XXXX/home/code/alpha-app                    │
│Worktree  —                                                                   │
│ID        alpha                                                               │
│                                                                              │
╰──────────────────────────────────────────────────────────────────────────────╯
 Clone repo [alt+g] · Zoxide [alt+z] · Edit MRU [alt+m] · Refresh [ctrl+r]
 Cancel [esc]
```

- Every border and row is 80 cells wide, also those with U+F07B and the row glyphs.
- Rex counts the same. A script in the host pane printed each character followed by `b` and asked for the cursor column:
  U+F07B, U+F0F8D, U+2C96, U+EBC8 and U+F017 are one cell each.
- "Old adhoc" is the entry from the old launcher's file. Drawing home wrote nothing below `XDG_STATE_HOME`.

### 5 and 6. Toggle, Esc, reopening: PASS

- Esc (`R send-key … escape`): the block was gone at the first look, about 0.1 s later. The host pane had the focus.
- The ownership record stayed. The next run of the action cleared it, opened a new pane with the home screen and recorded
  that one (not checked in run 1).
- The action once more: only that pane closed, and its record was gone.

### 7. Launch: PASS up to the app switch

`R send … "alp"` left one row, `alpha`; then `R send-key … enter`. From `session.view` and `session.list_blocks`:

```
session …000000000005  "Alpha <U+F07B> x·y"            active window: Edit, focused block: editor
  window "Edit": split horizontal, ratio 0.7           blocks "editor" (0–0.7), "side" (0.7–1)
  window "Logs": one block "shell" (the preset gives no label)
```

- All three shells have the working directory `/private/tmp/sst-native-XXXX/home/code/alpha-app` (`lsof`).
- The focus request took effect: by Rex's API help, `session.create` leaves the *last* window active, and here it's the first.
- History: `$S/xdg-state/rex/sesessionist-tui/mru.json` has the entries `project alpha` and then the imported ad hoc one, and
  the session with its origin, preset and root. The marker file `imported` was created.
- The old file kept its SHA-256 (`33dff092…5ff1c2`), modification time, size and inode.
- The app switch can't work here, because the client that opened the launcher was the `rex do` command, which has ended. The
  launcher reported it and stayed open until Esc:

```
  Session created (session:00000000-0000-7000-8000-000000000005 at
  /private/tmp/sst-native-XXXX/home/code/alpha-app); switch request not
  confirmed.
  Error: client target "client:00000000-0000-7000-8000-000000000006" not found
  Check that Remote Control is on in Rex Settings → General. Press Esc to
  close, then reopen the picker and select the running session.

  Dismiss [esc]
```

Also tried, after check 9: replaying the imported "Old adhoc" entry. It created a session in its directory and moved the entry to the top
of the history, then ended on the same switch message.

### 8. Reopening in the new session: PASS

```
╭──────────────────────────────────────────────────────────────────────────────╮
│❯  Host one                                                                  │
│                                                                              │
│  󰾍 alpha  /private/tmp/sst-native-XXXX/home/code/alpha-app                   │
│  󰾍 beta  /private/tmp/sst-native-XXXX/home/beta                              │
│                                                                              │
│  Ⲗ Dev  a·b  Create a new session  /tmp/sst-native-XXXX/home/code           │
│                                                                              │
╰──────────────────────────────────────────────────────────────────────────────╯
╭ details ─────────────────────────────────────────────────────────────────────╮
```

"Host one" is listed as running and the new session itself is not. Opened from "Host one" instead, the list starts with the
running session "Alpha …" and its path, and the project `alpha` is hidden, as designed. Edit MRU showed both entries.
Enter on the running session gave `Couldn't switch to session …`, with the same `client target … not found`, and created
no session.

### 9. Startup executable: PASS without an app

Each time a new session with one block: `shell = "none"`, directory `$S/home`, command
`/usr/bin/env HOME=$S/home /path/to/sesessionist-tui.rex/libexec/startup`. (`HOME` has to be set there because of N3.)

- **With other sessions running:** it went straight to the login shell, without a message.
- **As the only session:** it asked for the launcher, and the action refused because no app is attached:

  ```
  Error: Cannot identify one Rex app attached to the startup session.
  SE/SESSION/IST: Rex request failed (exit 1).

  SE/SESSION/IST: Startup could not finish. Continue to your shell [enter]
  ```

  No launcher pane was opened. After Enter, the same process was `-/bin/zsh`, a login shell in the same directory.
- By the server log, all its checks passed with Rex's real replies before that: sole session, one idle pane, nothing scrolled
  off. The request for the instance ID, which only follows those, is there. It left no socket directory in `/tmp`.

### N1. Fix F1: PASS

The panes of this run have `REX_SERVER`, which could hide a broken fix. So the launcher also ran twice as a session's own
command under `/usr/bin/env -u REX_SERVER` (`ps eww`: only `REX_BLOCK` and `REX_BIN_DIR`):

- with `--server unix://$S/rex.sock`: the home screen, with the running sessions;
- without it: `REX_SERVER must name the local unix server (got: '').`, as in run 1.

## Findings of run 2

No bug that blocks anything. N1 is fixed; N3 still holds.

- **N4. Misleading advice (minor).** If the client that opened the launcher is gone, the switch fails with
  `client target "client:…" not found`, but the launcher says to check Remote Control in Rex Settings. The rest of the advice
  (reopen and select the running session) is right. Whether an app can lose its client ID while a launcher is open wasn't
  tested.
- **N5. Left-over ownership records (minor).** If the launcher was closed with Esc and its session is then closed, its empty
  record directory in `$TMPDIR/rex-sesessionist-tui-panes-UID/` is never removed, as only a later run of the action in the same
  session does that. Two had been left after check 9. They're harmless, because the names contain the server's instance ID.

The server log has two errors, both from the refused Startup request in check 9, and one warning, from a call of an API
method that doesn't exist (`block.call`).

SIGTERM ended the server as in run 1, with `Rex server stopped` and exit status 0.

---

# Run 3 (final commit)

**NATIVE evidence from one new private, headless Rex server, with no app attached.** 2026-12-30:
one server, one pass, no restart. It repeats run 2's checks on the final commit and adds the directory, worktree, branch
and clone screens.

| | |
|---|---|
| Commit | `42fed7fec18f3c6dd0e18fadafda518881494603`, in a detached `git worktree` at `$S/plugin`. Nothing was built or installed |
| Bundle | `dist/sesessionist-tui.mjs`, blob `60b4f59898ba5ad398780b5721be56d5fc75fc7b` |
| Its SHA-256 | `49d1db1a72bb139ed91edcf863933fa168fd5df51268b7960b1cac289fed622e`, the same before and after the run, and in the commit |

## Results

| # | Check | Verdict |
|---|---|---|
| 1, 2, 3 | Server and config, action, host session | PASS |
| 4b | Home screen; glyph widths | PASS |
| 5 | Running the action again closes only that pane | PASS |
| 6 | Esc; reopening after Esc | PASS |
| 7 | Launching a project: tabs, split, labels, directory, focus, history, import | PASS |
| 8 | Reopening in the new session | PASS |
| 9 | Startup executable without an app | PASS |
| F1 | The app without `REX_SERVER` in its pane, with `--server` | PASS |
| **A** | Ad hoc launch with **Create directory** | PASS |
| **B** | Worktree chooser: open an existing linked worktree | PASS |
| **C1** | New branch from `main`, with its checkout | PASS |
| **C2** | Checkout of `topic`, which only origin had, with its upstream | PASS |
| **D** | Clone repo, through a rewritten GitHub address | PASS |
| 7, 8, A–D | The app switch at the end of each launch | NOT VERIFIABLE without an app |
| 9 | Startup offering the launcher and closing its host | NOT VERIFIABLE without an app |

**Still NOT VERIFIED:** real app switching, and the visual layout in an app. Not run natively at all: the Zoxide screen, Edit MRU
(on this commit), the "repository already exists" and offline paths, failures of Git, and a reload with invalid definitions.

No bug was found. One [observation](#observations-of-run-3) is about the upstream of cloned branches.

## Setup

- `rex` 1.1.0-preview.4 (`7d21151e…`), Node 26, Amber's `path` spec, and run 2's server command, with a new `$S`.
- The server's whole environment. Every client command ran from the same one:

  ```
  env -i
    PATH=<Rex Server.app>/Contents/MacOS:/bin:/usr/bin:<Node's folder>:/usr/sbin:/sbin
    USER=me  LOGNAME=me  LANG=en_US.UTF-8  SHELL=/bin/sh
    TMPDIR=$S/tmp  HOME=$S/home  ZDOTDIR=$S/zdot
    XDG_CONFIG_HOME=$S/config  XDG_STATE_HOME=$S/xdg-state  XDG_DATA_HOME=$S/xdg-data  XDG_CACHE_HOME=$S/xdg-cache
    GIT_CONFIG_GLOBAL=$S/gitconfig  GIT_CONFIG_NOSYSTEM=1  GIT_ALLOW_PROTOCOL=file
    GIT_SSH_COMMAND=/usr/bin/false  GIT_TERMINAL_PROMPT=0
    REX_SERVER=unix://$S/rex.sock
  ```

- `git` is `/usr/bin/git`, newer than the 2.41 that the clone refresh needs.
- `$S/gitconfig`: a scratch `user.name` and `user.email`, `init.defaultBranch=main`, and
  `url."$S/remotes/widget.git".insteadOf = git@github.com:acme/widget.git`.
- `defs.lua`, with absolute paths under `$S` only: preset `code` (`base_dir = $S/code`; run 2's tabs and glyphs), project `alpha`
  (`$S/projects/alpha-app`) and project `beta` (relative root, so `$S/code/beta`).
- `$S/code/container`: `.bare` from `git clone --bare`, a `.git` file, origin `$S/remotes/origin.git`, and one linked worktree
  `existing` with a commit of its own. `topic` was added to the origin afterwards, so the container had no ref for it.
- `$S/remotes/widget.git`: a bare repository with `main` and `feature/search`.

**Dry run of the Git isolation, before the server was started.** From the same `env -i`:

```
$ git ls-remote git@github.com:acme/widget.git
47a4c17a2a6cf7bba1decaf55b2afa5d78829e7b	HEAD
ad3e546af901dc43c1ac240ff217d4426dba8764	refs/heads/feature/search
47a4c17a2a6cf7bba1decaf55b2afa5d78829e7b	refs/heads/main
exit 0
$ git clone --bare git@github.com:acme/widget.git $S/dry
exit 0        (same two branches; `git remote get-url origin` gives $S/remotes/widget.git; removed again)
```

## Isolation

**From inside the first pane**, before any other was opened:

```
zsh=/bin/zsh Z=/tmp/sst-native-XXXX/zdot H=/Users/me SH=/bin/zsh HF=/tmp/sst-native-XXXX/zdot/.zsh_history
/usr/bin/git
$ git config --show-origin --list
file:/tmp/sst-native-XXXX/gitconfig	user.name=scratch
file:/tmp/sst-native-XXXX/gitconfig	user.email=scratch@example.invalid
file:/tmp/sst-native-XXXX/gitconfig	init.defaultbranch=main
file:/tmp/sst-native-XXXX/gitconfig	url./tmp/sst-native-XXXX/remotes/widget.git.insteadof=git@github.com:acme/widget.git
```

No file under `/Users/me` or `/etc`. `git ls-remote` of the GitHub address gave the scratch branches there too. The launcher's own
Node process had all five `GIT_*` variables, `ZDOTDIR` and the scratch `XDG_*` (`ps -E`); its `HOME` was `/Users/me` (N3).

All 25 zsh processes that the run started were children of `/usr/bin/login`, itself a child of the server, and logged that they read
the scratch `.zshenv`, with `ZDOTDIR=$S/zdot`. They are: the two host panes, 21 panes of the seven launched sessions, and the two login
shells of check 9. As in run 2, listings of the account's own shell and Rex configuration didn't change.

## Checks 1 to 9 and F1, repeated

**1, 2, 3.** `{"sessions":[]}`, no warning or error in the log, and `R actions` lists `sesessionist_tui`, `SE/SESSION/IST · TUI`,
`startup?, startup_notify_socket?`. Amber wrote nothing below `$S/config/rex` or `$S/xdg-data`.

**4b.** Every row and border is 80 cells wide (⚡ counts as two), also with U+F07B:

```
│❯ 󰾍 alpha  /private/tmp/sst-native-XXXX/projects/alpha-app                    │
│  󰾍 beta  /private/tmp/sst-native-XXXX/code/beta                              │
│                                                                              │
│  Ⲗ Code  a·b  Create a new session  /tmp/sst-native-XXXX/code               │
│                                                                              │
│   Old adhoc   /private/tmp/sst-native-XXXX/home/adhoc-src                  │
```

**5, 6.** After Esc, and after running the action again, the launcher's block was gone at the first look. Only the host pane was
left, with the focus after Esc. Reopening after Esc drew home and replaced the ownership record.

**7.** `alp`, Enter. From `session.view` and `lsof`:

```
"Alpha <U+F07B> x·y"
 window Edit (active)      split horizontal, ratio 0.7: editor (focused), side
 window Logs               shell
all three shells: cwd=/private/tmp/sst-native-XXXX/projects/alpha-app
```

History got `project alpha`, then the imported entry, and the session's origin and root; the marker `imported` was made. The older
file kept its SHA-256 (`09c34cd8…35516c`), mtime, size and inode. The launch ended on `switch request not confirmed` and
`client target "client:…" not found`, as in run 2: there was no app.

**8.** In the new session, "Host one" is listed as running and the session itself isn't. In "Host one", the list starts with the
running "Alpha …" and its path, and the project is hidden. Enter on it gave `Couldn't switch to session …` with the same reason,
and created nothing.

**F1.** The launcher as a session's own command, under `/usr/bin/env -u REX_SERVER` (`ps -E`: only `REX_BLOCK` and `REX_BIN_DIR`):
with `--server` it drew home with the running sessions; without it, `REX_SERVER must name the local unix server (got: '').`

**9.** `/usr/bin/env HOME=$S/home $S/plugin/libexec/startup` as the only block of a session:

- With other sessions running: straight to a login shell (`0=-/bin/zsh`) in the same directory, without a message.
- As the only session: `Error: Cannot identify one Rex app attached to the startup session.`, then
  `Startup could not finish. Continue to your shell [enter]`. No launcher pane was opened. Enter gave the login shell. No new socket
  directory was left in `/tmp`.

## New checks A to D

Each used the launcher in a new session, "Host two", starting with Enter on the preset `code`. Every launch gave the preset's two
tabs, the 0.7 split and the focus on the first pane, and ended on the same `switch request not confirmed` screen. "cwd" is what `lsof`
reports for all three shells of the session.

### A. Create directory: PASS

`fresh dir` typed after the preset's directory. The screen before Enter:

```
 Relative to: /tmp/sst-native-XXXX/code
│Directory › /tmp/sst-native-XXXX/code/fresh dir                             1 │
│❯ Create directory /private/tmp/sst-native-XXXX/code/fresh dir                │
```

- Enter created it (it wasn't there before) and went into it: **Use this directory** and `../`.
- Enter, then the name changed from `fresh dir` to `Fresh one`, then Enter: session "Fresh one", cwd
  `/private/tmp/sst-native-XXXX/code/fresh dir`.
- First history entry: `adhoc`, preset `code`, that directory, base name `Fresh one`. The final screen also says
  `Directory created: /private/tmp/sst-native-XXXX/code/fresh dir`.

### B. Worktree chooser: PASS

Source `$S/code/container`, name `container`:

```
 Source: /private/tmp/sst-native-XXXX/code/container
 Choose a worktree · 1 of 1 usable
│❯ existing  branch existing  Launch  /private/tmp/sst-native-XXXX/code/contai…│
│  Create worktree…                                                            │
```

Enter: session `container · existing`, cwd `/private/tmp/sst-native-XXXX/code/container/existing`. `git worktree list` and all refs
were the same as before. Opened again, the row says **Running → Switch**.

### C1. A new branch from main: PASS

**Create worktree…** listed `main` (Create worktree…), `existing` (Running → Switch) and **Enter branch name…**. For
`feature/new-thing`:

```
 Branch: feature/new-thing
 No exact branch on origin; creating a local branch.
 Start: main at 19e5eca7ffbc1a28b795e0f6662ad6b813ba6b53
 Checkout: /private/tmp/sst-native-XXXX/code/container/feature-new-thing
```

Nothing existed there before Enter. Afterwards, from outside:

```
worktree /private/tmp/sst-native-XXXX/code/container/feature-new-thing
HEAD 19e5eca7ffbc1a28b795e0f6662ad6b813ba6b53        (= main)
branch refs/heads/feature/new-thing                  (no upstream, clean)
```

Session `container · feature-new-thing`, cwd in that checkout. `main` and `existing` didn't move.

### C2. A branch that only origin has: PASS

`topic` wasn't in the branch list. Entered by name:

```
 Branch: topic
 Create local tracking branch.
 Start: origin/topic at 80ccec81157ebedabab9f2045a7dbfbe38e408cc
 Checkout: /private/tmp/sst-native-XXXX/code/container/topic
```

```
$ git -C …/container/topic rev-parse HEAD                      80ccec81157ebedabab9f2045a7dbfbe38e408cc
$ git -C …/container/topic rev-parse --abbrev-ref @{upstream}  origin/topic   (80ccec81…408cc)
$ git -C …/remotes/origin.git rev-parse topic                  80ccec81157ebedabab9f2045a7dbfbe38e408cc
branch.topic.remote origin, branch.topic.merge refs/heads/topic
```

Session `container · topic`, cwd in that checkout, clean, with `topic.txt`. No temporary fetch directory was left in `$S/tmp`.

### D. Clone repo: PASS

Alt-G in the directory browser → `git@github.com:acme/widget.git` → name `widget` → preset `code` (highlighted). **The Destination field
opened with `/Users/me/code/widget`**, as expected from N3. It was cleared with Ctrl-U, filled in again, and Enter was only sent once
the captured field was exactly this:

```
 SSH: git@github.com:acme/widget.git
│Destination › /tmp/sst-native-XXXX/code/widget                                │
```

The clone, and then the branch list:

```
│❯ main            Create worktree…  Default branch · origin/main              │
│  feature/search  Create worktree…  origin/feature/search                     │
```

```
$S/code/widget/.git           gitdir: ./.bare
remote.origin.url             git@github.com:acme/widget.git
remote.origin.fetch           +refs/heads/*:refs/remotes/origin/*
heads and origin/ refs        main 47a4c17a…29e7b, feature/search ad3e546a…a8764   (as in $S/remotes/widget.git)
```

Enter on `feature/search`: the checkout `$S/code/widget/feature-search` at `ad3e546a…a8764` on that branch, clean, and session
`widget · feature-search` with its cwd there. First history entry: `adhoc`, preset `code`, `…/code/widget`, `widget`. No
`.rex-clone-*` was left, the scratch remote didn't change, and `/Users/me/code/widget` was never created.

## Observations of run 3

- **N6. A branch checked out through Clone repo has no upstream (by design, not a regression).** After D,
  `git rev-parse @{upstream}` in the new checkout says `no upstream configured for branch 'feature/search'`, although the list calls the
  branch `origin/feature/search`. `git clone --bare` makes every branch a local one, and the launcher sets an upstream only for a branch
  that it creates itself (`src/git/worktree-create.ts:286`). The older launcher has the same rule (`clone_branches.py:601`). A plain
  `git pull` or `git push` there needs the upstream set first. The README doesn't mention it.
- **N3, N4 and N5 still hold.** N3 is why Destination starts under the account's home.
- The server log's only two errors are from the refused Startup request in check 9.

**Also seen, outside the checks:**

- With an incomplete `--definitions`, the app says `Couldn't read the opening definitions.`
- Launching the project `beta` made a session "Beta" in `$S/code/beta`, and a history entry: a relative project root works.
- SIGTERM ended the server as in run 1, with `Rex server stopped` and exit status 0.
