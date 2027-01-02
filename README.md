# SE/SESSION/IST

SE/SESSION/IST is a session launcher for the [Rex](https://www.superlogical.com/rex) terminal. One
key opens it in a floating pane over your work, with a list of your running sessions, your projects
and your layouts. Type a few letters, press Enter, and you're in that session, or in a new one with
its tabs and panes already arranged.

A **layout** is an arrangement of tabs and panes, and a **project** is a folder with a layout and a
session name. You define both in your Rex configuration. The launcher can also start a session in
any other folder, create a Git worktree for a branch, and clone a repository from GitHub.

## Requirements

| Needed | For |
|---|---|
| Rex on macOS, with its [`rex` command](docs/guide/configuration.md#how-external-tools-are-found) | Everything. It has only been used with Rex 1.1.0-preview.4. |
| [Amber](https://github.com/rawnly/amber), a plugin manager for Rex | Installing and loading SE/SESSION/IST |
| Git | Installing with Amber, cloning, and sessions in Git repositories. Listing worktrees and branches needs Git 2.36, and fetching the latest branches after cloning needs 2.41. |
| Node 24 or later, or a Bun that's compatible with it | Running the launcher. See [which one it uses](docs/guide/configuration.md#runtime). A Mac with Apple silicon can do without, with the [native build](docs/guide/configuration.md#native-build). |
| **Remote Control** on, in Rex Settings → General | Switching the app to a session. The launcher never changes this setting. |
| A [Nerd Font](https://www.nerdfonts.com), version 3 | The icons |
| SSH access to GitHub (optional) | [Cloning from GitHub](docs/guide/new-sessions.md#clone-from-github). The launcher gives Git an SSH address even if you enter an HTTPS one. |
| [zoxide](https://github.com/ajeetdsouza/zoxide) (optional) | Finding the folders that you use most |

## Install

1. **Install Amber** as [its README](https://github.com/rawnly/amber#-install) says.
   `amber --version` then prints a version.

2. **Add the plugin** to your Rex configuration, `~/.config/rex/init.lua`. If you already use
   Amber, add only the inner entry to `plugins`. `rex config check` then reports no errors.

   ```lua
   local amber = dofile("/opt/homebrew/opt/amber-rex/libexec/amber.lua")

   amber.setup({
     plugins = {
       {
         "TxHawks/sesessionist.rex",
         opts = {
           key = "cmd+k",
           definitions = {
             version = 1,
             presets = {
               code = {
                 label = "Two terminals",
                 tabs = { { layout = { split = "columns", first = {}, second = {} } } },
               },
             },
             projects = {},
           },
         },
       },
     },
   })
   ```

   - The first line is for Homebrew on Apple silicon. Amber's README has the line for other
     installations.
   - `key` is any key you like. Without it, open the launcher from the command palette.
   - The definitions, one layout with two panes side by side, are enough to start sessions in any
     folder. Add [projects and more layouts](docs/guide/configuration.md#examples) later.

3. **Reload Rex's configuration** with `rex config reload`, so that Amber knows about the new entry.
   `amber list` then lists `TxHawks/sesessionist.rex`, with the status `missing`.

4. **Install the plugin** with `amber install`. Amber downloads it and reloads Rex; there's nothing
   to build. `amber list` then shows the status `loaded`.

5. **Open the launcher** with Cmd-K, or search the command palette for SE/SESSION/IST. It lists the
   layout **Two terminals**. To close it, press Esc, or the same key again in the same session.

If a step gives another result, see
[Installing and opening](docs/guide/troubleshooting.md#installing-and-opening).

## Common use cases

All but the last of these start on **home**, the launcher's first screen. In a list, type to filter,
and choose with ↑ ↓ and Enter. The line at the bottom says what Enter will do.

A filter finds what you type literally and in order, such as `web log` in `web-login`. On home, a name
that you type in full comes first, then the running sessions, then what you use most. Each match says
what it is, such as `project: api`. [Filtering](docs/guide/screens-and-keys.md#filtering) has the rest.

### Switch to a running session

Press Tab once to list only running sessions. Type part of the session's name, and press Enter on
it. The session that you're in isn't listed.

Until you type, the sessions that you used last come first. To go back to the last one without opening
the launcher, set [a key for it](docs/guide/configuration.md#a-key-for-the-last-session).

### Launch a project

[Define the project](docs/guide/configuration.md#projects) first. Then type part of its ID or
its folder's name, and press Enter on it. If its folder belongs to a repository
[set up for worktrees](docs/guide/new-sessions.md#worktree), you choose a worktree before the
session starts.

### Use a layout in any folder

1. Highlight the layout and press Enter. (Or press Alt-F to choose the folder first, then the layout.)
2. Type part of the [folder](docs/guide/new-sessions.md#folder)'s name or path, and press Enter on
   the right one. If nothing fits, you get folders with a similar name. To create a folder, type its name
   and press Alt-N.
3. Keep the suggested session name or edit it, and press Enter.

### Work on a branch in its own worktree

This works in a bare repository and its worktrees, such as one that the launcher cloned. In an
ordinary clone, the session starts directly in the folder.

1. Press Alt-F and choose the repository's folder, a layout and a name. Or press Enter on a project
   in that repository.
2. Choose the branch's worktree if it's listed. Otherwise choose **Create worktree…** (or
   **Create first worktree…**).
3. Choose a local [branch](docs/guide/new-sessions.md#branch). For a new branch, or one that only
   `origin` has, type its exact name, choose the row with the `+`, and press Enter again to confirm.

### Clone a GitHub repository and open it

1. Press Alt-G.
2. Type `owner/repo` in **Repository** and press Enter.
3. Press Enter on **Clone into ~/code/…**, or go to another folder first. On a folder marked
   `already there`, Enter [doesn't make a new clone](docs/guide/new-sessions.md#where-the-clone-goes).
4. If branches are listed, choose one. It gets its own worktree, and the session starts there.

The result is a bare repository with worktrees. Read
[how to work in it](docs/guide/new-sessions.md#working-in-the-clone), such as before you pull or push.

### Launch something again

Launches in folders that you chose are at the end of home, under **Recent**: press Enter on one. For
projects, and launches that home hides, press Alt-M and choose one in the
[history](docs/guide/screens-and-keys.md#history).

### Get the launcher when Rex opens

Set the optional [Startup command](docs/guide/startup-command.md) in Rex's settings. It offers the
launcher in a new, idle terminal in your home directory if that's all there is in Rex. **After you
switch away, it can close the session it started in**, so read its page first.

## Main keys

These work on home:

| Key | Does |
|---|---|
| Enter | Switch to the session, launch the project or recent launch, or choose a folder for the layout |
| Tab, Shift-Tab | Go to the next or the previous group: everything, running, projects, layouts, recent |
| Alt-F | Start from a folder |
| Alt-G | Clone from GitHub |
| Alt-M | Open the history |
| Ctrl-R | Refresh the list |
| Esc | Close the launcher |

[Screens and keys](docs/guide/screens-and-keys.md) has the other screens' keys and the key symbols.

## Documentation

| Page | Read it to |
|---|---|
| [Configuration](docs/guide/configuration.md) | Set the key or the pane's size, define layouts and projects, copy examples, or choose the Node or Bun to use |
| [Screens and keys](docs/guide/screens-and-keys.md) | Look up a key, or what home, the history and the messages show |
| [Starting a session in a new place](docs/guide/new-sessions.md) | Find or create folders, use worktrees and branches, or clone |
| [Startup command](docs/guide/startup-command.md) | Get the launcher when Rex opens |
| [Troubleshooting](docs/guide/troubleshooting.md) | Look up a message or a problem |
| [Files and limits](docs/guide/files-and-limits.md) | See what's written to your disk, clean up leftovers, or learn what the launcher can't do |

## Development

You need Node 24 or later and [pnpm](https://pnpm.io). The tests also need Git 2.41 or later, `python3`
and `luajit`; they use a stand-in for Rex. In a clone of this repository:

```sh
pnpm install --frozen-lockfile --no-optional   # leaves out a 227 MB program that isn't used
pnpm run build                                 # makes dist/sesessionist.mjs from src/
pnpm run check                                 # checks dist/ and the types, then runs all tests
```

`package.json` has the scripts for single checks. **`dist/` is committed**, because Rex runs it as
it is: after any change in `src/` or to `scripts/build.mjs`, build, and commit both together. Install
with pnpm, as npm leads to a different `dist/`.

Every push to `main` is tested and released with a [native build](docs/guide/configuration.md#native-build)
by [GitHub Actions](.github/workflows/release.yml). To make one yourself, see
[scripts/build-native.sh](scripts/build-native.sh).

No environment variable is required. If `luajit` isn't found, set `LUAJIT` to its path. The launcher
itself reads [a few others](docs/guide/configuration.md#environment-variables).

To try your checkout in Rex, give the plugin's entry a `path`, and keep its `opts`:

```lua
{ "TxHawks/sesessionist.rex", path = "~/code/sesessionist.rex",
  opts = { key = "cmd+k" } },
```

Take `build` out of the entry if it's there: Amber refuses an entry that has both, and never updates or
builds a `path` plugin. Run `rex config reload` after changing the entry or anything in `lua/`. After a
build, it's enough to close the launcher and open it again.

If your checkout is on another branch than `main`, its launcher shows the branch and the commit with its
name, such as `filter-frecency 7cad863`, so that you can tell it from the installed one. In a narrow pane
there may be no room for that. Nothing is shown on `main` or for a detached commit, because those are what
Amber installs. `bin/sesessionist --version` says which version it is in any case, whether the native
build or the bundle runs, and in which directory.

[CODING_STANDARDS.md](CODING_STANDARDS.md) has the conventions for code and tests, and
[AGENTS.md](AGENTS.md) the limits for agents while a real Rex is running.

## License

MIT, see [LICENSE](LICENSE). The bundle in `dist/` also contains
[tui](https://github.com/vercel-labs/tui) by Vercel Labs (Apache License 2.0) and data from the
Unicode Character Database. Their terms are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The
native build contains more, whose licences are in its release archive.
