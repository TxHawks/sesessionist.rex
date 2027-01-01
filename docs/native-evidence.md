# Checking against a real Rex server

The tests use a stand-in `rex`. This is how to see the launcher in a real server, with no app, and without touching the Rex
in use. An agent starts one only when the user asks for it. It worked with Rex 1.1.0-preview.4 on macOS.

## Starting one

`$S` is a new scratch directory. Every `rex` command runs from this environment, so that none of it reaches the Rex in use:

```sh
env -i PATH="<Rex Server.app>/Contents/MacOS:<Node's folder>:/usr/bin:/bin:/usr/sbin:/sbin" \
  USER="$USER" LOGNAME="$USER" LANG=en_US.UTF-8 SHELL=/bin/sh TMPDIR=$S/tmp HOME=$S/home ZDOTDIR=$S/zdot \
  XDG_CONFIG_HOME=$S/config XDG_STATE_HOME=$S/xdg-state XDG_DATA_HOME=$S/xdg-data XDG_CACHE_HOME=$S/xdg-cache \
  GIT_CONFIG_GLOBAL=$S/gitconfig GIT_CONFIG_NOSYSTEM=1 GIT_ALLOW_PROTOCOL=file GIT_SSH_COMMAND=/usr/bin/false \
  REX_SERVER=unix://$S/rex.sock \
  rex server run --listen unix://$S/rex.sock --state-dir $S/state --config $S/config/rex/init.lua --restore=false
```

- `Rex Server.app` is in `~/Library/Application Support/com.superlogical.rex/RexServer/Versions/Current/`.
- `init.lua` loads the checkout through Amber's `path`, with definitions that have absolute paths below `$S`.
- `$S/zdot` has an empty `.zshrc`, or zsh starts its setup for new users.
- To try Clone from GitHub, map an address to a local repository in `$S/gitconfig`:
  `url."$S/remotes/app.git".insteadOf = git@github.com:acme/app.git`.
- The clients are `rex --autostart=false --server unix://$S/rex.sock …`: `do -s SESSION sesessionist` opens the launcher,
  `send-key` and `send` type in it, and `capture --trim` shows its screen.
- SIGTERM stops the server.

## What its panes get

- **`HOME` and `SHELL` are the account's**, not the server's, because Rex starts each pane through `/usr/bin/login`. So:
  - Only `ZDOTDIR` keeps zsh away from the account's own configuration.
  - Clone from GitHub suggests a folder in the real home directory. Replace it before pressing Enter.
  - The Startup command needs `/usr/bin/env HOME=$S/home …/libexec/startup`.
- `ZDOTDIR`, `TMPDIR`, `XDG_*` and `GIT_*` are the server's.
- **`REX_SERVER` is there only because the server's environment has it.** `rex server run` doesn't set it. The launcher
  gets the address from the action, but the Startup command can't do without.

Without an app, a launch ends with `client target "client:…" not found` after creating its session, and the Startup command
with `Cannot identify one Rex app attached to the startup session.`
