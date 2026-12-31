# Startup command

Rex can run a command in each new local terminal. The one that comes with SE/SESSION/IST offers
the launcher when that terminal is all there is, and then becomes your login shell. It's
optional, and off until you set it: the plugin never changes this setting.

**It can close the session it started in** after you switch away from it. Read
[When it closes its session](#when-it-closes-its-session) before you set it up.

## Set it up

1. [Install the plugin](../../README.md#install), and check that the launcher opens.
2. Find the command's path and test it, because a wrong one would break every new terminal:

   ```sh
   startup="${XDG_DATA_HOME:-$HOME/.local/share}/rex/plugins/TxHawks/sesessionist.rex/libexec/startup"
   test -x "$startup" && printf '"%s"\n' "$startup" || echo "Not found: $startup"
   ```

   Go on only when this prints the path in quotes. It tests Amber's default location. If the
   plugin's entry has a `path`, set `startup` to the complete path of `libexec/startup` in that
   checkout. If your Amber configuration has a `root`, or Rex's server another `XDG_DATA_HOME`, use
   `TxHawks/sesessionist.rex/libexec/startup` in the plugin directory there.

3. Open **Rex → Settings → Terminal → Shell → Startup command**. Note the old value, then paste
   the printed path with its quotes. A command that was set there before no longer runs; to keep
   it, use [a wrapper](#use-it-from-a-wrapper).

To turn it off, restore the old value. Set it only here, not as your account's login shell.

## When it offers the launcher

It offers the launcher if all of this is true:

- The terminal starts in your home directory, the one that `HOME` names in that terminal. Rex
  takes it from your account, even if the Rex server runs with another `HOME`.
- Its session is the only one on the local Rex server.
- The session has one window and one pane. Detached panes count too.
- Rex lists no program in the pane, the Startup command is in its foreground, and no typed input
  is waiting.

If one of these isn't true, you go straight to your shell, without a message. That also happens:

- if the pane doesn't know its server's address, as is usual with `rex server run`. The
  launcher's key can still work there.
- if there is neither `/usr/bin/perl` nor `python3`: one of them is needed to see whether
  something is typed without taking it away from your shell

If the checks can't be made or the launcher can't be opened, the terminal shows the reason, and
Enter continues to your shell. The checks need Node or Bun, and `rex`, in every new terminal in your
home directory, even while other sessions are open. To open the launcher, exactly one Rex app must be
attached to the session. See [Troubleshooting](troubleshooting.md#startup-command).

When you leave the launcher without switching, the terminal becomes your shell.

## Which shell it runs

It runs the first of these that is an absolute path to a working executable, as a login shell in
the same directory:

1. `$SHELL`
2. your account's shell
3. `/bin/zsh`

If none can be run, the terminal says so and ends when you press Enter.

## When it closes its session

If you use the offered launcher to switch to another session or to start one, the session it was
offered in is usually left empty. The Startup command then closes that session, but only if the
launcher reported that Rex accepted the switch, it ended without an error, and the last checks
find all of this:

- That session and the one you went to are the only ones, and the Rex server hasn't restarted.
- It still has the same single window, with no panes but its own and the launcher's.
- Its pane still meets the last condition for
  [offering the launcher](#when-it-offers-the-launcher).
- Its pane has no scrollback, neither now nor when the launcher was offered, and it isn't being
  resized.

If one of these checks fails or can't be made, the session stays.

> **Warning: work can be lost.**
>
> - **Background jobs, such as those started by a wrapper, may not keep the session open.**
>   Closing it can interrupt them and lose their work.
> - **Work that starts in that session during the last checks can be lost.** They run one after
>   another before the session closes, and one that has passed isn't repeated.
> - **Text that still fits on the screen doesn't keep the session open.** It's gone when the
>   session closes.

The bottom of [home](screens-and-keys.md#home) says what to expect:

| Text | Meaning |
|---|---|
| `Switch closes this host if still empty. Esc keeps it.` | The session closes after a switch if the last checks pass. |
| `Startup host stays open.` | The pane already had scrollback, or that couldn't be determined. The Startup command won't close the session. |

Leaving the launcher while it still waits for Rex to confirm a switch, for example with Esc,
keeps the session, even if the switch succeeds later. After that, leaving doesn't keep it: if the
launcher then shows a warning, such as that the history couldn't be saved, the session can close
as soon as you dismiss it.

## Use it from a wrapper

To do something else in each new terminal too, or to choose the runtime, write a script that ends
by handing over to the Startup command with `exec`:

```bash
#!/usr/bin/env bash
# Your own steps go here. Finish important work before the last line:
# background jobs can be lost when the session closes.

# Only if Node or Bun isn't found without it:
# export SESESSIONIST_RUNTIME="$HOME/.bun/bin/bun"

# The path that you tested when setting it up:
exec "/Users/you/.local/share/rex/plugins/TxHawks/sesessionist.rex/libexec/startup"
```

Make the script executable with `chmod +x`, and put its complete path, in quotes, in the
**Startup command** setting.

- **Keep the `exec`.** It replaces your script, so that the terminal ends up as your shell alone.
  Without it, your script waits behind the shell and goes on when you leave that shell.
- **Print little.** Output that scrolls off the screen keeps the session open after a switch. Don't
  rely on that to protect work: once the scrollback is cleared, it no longer counts.
- **Runtime:** the Startup command doesn't see the plugin's `runtime` option, and the variable set
  here doesn't reach the launcher. If neither finds Node or Bun by itself, set both. See
  [Runtime](configuration.md#runtime).
