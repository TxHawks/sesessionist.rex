# Configuration

This page describes the plugin's options, the definitions of your layouts and projects, and how the
launcher finds Node or Bun and the other programs it needs. To start from something that works, copy
one of the [examples](#examples).

## Options

Options go in the `opts` table of the plugin's entry in your Amber configuration. All of them are
optional.

| Option        | Default                  | Meaning                                                                                                                                                             |
| ------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`         | `false`                  | The key that opens and closes the launcher, such as `"cmd+k"`. `false` [binds no key](#another-key-or-none).                                                        |
| `last_key`    | `false`                  | The key that goes back to the [last session](#a-key-for-the-last-session), such as `"cmd+l"`. `false` binds no key.                                                 |
| `bounds`      | `{ 0.1, 0.1, 0.8, 0.8 }` | The position and [size of the launcher's pane](#size-of-the-pane), as `{ x, y, width, height }`.                                                                    |
| `runtime`     | none                     | The absolute path of the Node or Bun that runs the launcher. Write it out in full: `~` isn't expanded. Without this option, the launcher [looks for one](#runtime). |
| `definitions` | none                     | Your layouts and projects. See [Definitions](#definitions). Without them, you can only [switch to running sessions](#only-running-sessions).                        |

An unknown option or a value of the wrong kind is an error, which Amber shows as the plugin's
status. The plugin then has no actions and no keys until you correct the option and reload the
configuration. It doesn't check whether Rex can bind `key` and `last_key`, and whether the program in
`runtime` works is only checked when you open the launcher. Mistakes in `definitions`
[behave differently](#checking-definitions).

### Size of the pane

The four numbers in `bounds` are fractions of the window, from 0 to 1. The width and height must be
more than 0, and the pane must fit inside the window: `x + width` and `y + height` can't be more
than 1. For example, `bounds = { 0, 0, 1, 1 }` fills the window.

In a narrower pane, the screens show less: see
[Screens and keys](screens-and-keys.md#size-of-the-pane).

## Definitions

The definitions are the Lua table in the option `definitions`. They describe your **layouts**, which
are arrangements of tabs and panes, and your **projects**, each a folder with a layout and a session
name. You can write the table in `init.lua` or in
[a file of its own](#definitions-in-a-file-of-their-own).

| Field      | Type   | Required | Meaning                                                                              |
| ---------- | ------ | -------- | ------------------------------------------------------------------------------------ |
| `version`  | number | yes      | Always `1`.                                                                          |
| `presets`  | table  | yes      | Your [layouts](#layouts), with their IDs as keys. May be empty: `{}`.                |
| `projects` | table  | yes      | Your [projects](#projects), as a list or with their IDs as keys. May be empty: `{}`. |

These rules apply to layouts and projects alike:

- **IDs** can be any nonempty UTF-8 text without NUL characters. The launch history finds a
  project by its ID, and the layout of a launch from a folder by the layout's ID. If you change an
  ID, those entries can't be launched again. If you change a layout's ID, change it in your
  projects too; their history still works.
- **Labels and session names** have at most 128 characters and no control characters such as line
  breaks. Spaces around them are removed.
- **Paths** are nonempty UTF-8 text without NUL characters, too. They can start with `~` or
  `${HOME}`, alone or followed by `/`. Neither is expanded anywhere else in a path, and other
  variables aren't expanded at all.

A change takes effect when Rex reads its configuration again:

```sh
rex config reload
```

A launcher that's already open keeps the definitions it was opened with, also after Ctrl-R. Close it
and open it again. Sessions that are already running never change.

### Layouts

Each entry of `presets` is one layout, and its key is the layout's ID.

| Field      | Type   | Required | Meaning                                                                                                                                                                      |
| ---------- | ------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tabs`     | list   | yes      | The tabs, in order. At least one.                                                                                                                                            |
| `label`    | string | no       | The name shown in the launcher. Default: the ID.                                                                                                                             |
| `base_dir` | string | no       | The folder where browsing starts when you choose this layout first, and where a project's relative `root` starts. It can't be relative itself. Default: your home directory. |

Each tab has these fields:

| Field    | Type   | Required | Meaning                                                           |
| -------- | ------ | -------- | ----------------------------------------------------------------- |
| `layout` | table  | yes      | The tab's panes: one pane or a split.                             |
| `label`  | string | no       | The tab's name. Default: `Tab 1`, `Tab 2` and so on, by position. |

A pane is `{}`, or `{ label = "editor" }` to give it a name; `label` is its only field. A split
divides its space in two:

| Field    | Type   | Required | Meaning                                                                                |
| -------- | ------ | -------- | -------------------------------------------------------------------------------------- |
| `split`  | string | yes      | `"columns"` puts the two parts side by side, `"rows"` one above the other.             |
| `first`  | table  | yes      | The left or upper part: a pane or another split.                                       |
| `second` | table  | yes      | The right or lower part: a pane or another split.                                      |
| `ratio`  | number | no       | The share of the space that `first` gets: more than 0 and less than 1. Default: `0.5`. |

For three or more panes, put a split inside a split. A split has no `label`; its panes do.

- Every pane is an ordinary terminal that starts in the session's folder. A layout can't run
  commands or give a pane a folder of its own.
- An empty label counts as none.
- Layouts are listed alphabetically by the name shown, not in the order you wrote them.
- A layout whose `base_dir` doesn't exist has a red ✕, but you can still use it in another folder.
- The ID `code` is special. When you choose the folder before the layout (Alt-Z), browsing starts in
  the `base_dir` of the layout `code`, or in your home directory if there's none. When you clone from
  GitHub without choosing a layout first, `code` is preselected if it exists.

### Projects

Write `projects` as a list to choose their order in the launcher:

```lua
projects = {
  { id = "web", preset = "code", name = "Website", root = "website" },
  { id = "notes", preset = "code", name = "Notes", root = "~/notes" },
}
```

Or use the IDs as keys. The projects are then listed alphabetically by ID:

```lua
projects = {
  web = { preset = "code", name = "Website", root = "website" },
  notes = { preset = "code", name = "Notes", root = "~/notes" },
}
```

Use one form for the whole table.

| Field    | Type   | Required         | Meaning                                                                                                                                                |
| -------- | ------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`     | string | in the list form | The project's ID, which is also the name shown in the launcher. Each ID only once. In the other form, the key is the ID and an `id` field is an error. |
| `preset` | string | yes              | The ID of the project's layout.                                                                                                                        |
| `name`   | string | yes              | The session's name. It can't be empty.                                                                                                                 |
| `root`   | string | yes              | The project's folder. A relative path starts at the layout's `base_dir`; `.` is that folder itself.                                                    |

- The launcher doesn't start a session whose name a running session already has, whatever the
  capitals. Give each project its own `name`.
- If you choose or create a [worktree](new-sessions.md#worktree) when you launch a project, the
  worktree's folder name is added to the session's name, as in `Website · fix-login`. The limit of
  128 characters applies to the whole name.
- A project whose layout or folder doesn't exist isn't an error. Unless [home hides
  it](screens-and-keys.md#rows-that-home-hides), it has a red ✕ and the reason why it can't be
  launched.

### Checking definitions

All definitions are checked each time Rex loads its configuration, including those you don't use. An
unknown field, a missing required field or a wrong value makes the whole table invalid. The check
stops at the first mistake, so after you fix one, there may be another.

The message names the place and the reason. Tabs and projects in a list are counted from 1:

```text
presets.code.tabs[1].layout: split must be rows or columns
projects[2].id: duplicate project ID web
```

Amber shows the message as the plugin's error. The launcher's key and its entry in the command palette
still exist, but they only report the same message until you've fixed the definitions and reloaded the
configuration. Going to the last session still works.

The messages and what to do about them are in
[Troubleshooting](troubleshooting.md#definitions-and-options).

## Examples

Each plugin entry below goes in the `plugins` list of `amber.setup` in Rex's configuration
file, `~/.config/rex/init.lua`. [Install](../../README.md#install) shows the whole file. Use
one entry for this plugin: if you have one already, replace it. Change the folders to your own,
then [reload the configuration](#definitions).

### A key, a layout and two projects

Everything is in `init.lua`. Cmd-K opens the launcher. The layout has two tabs: one with two
terminals side by side, labelled `editor` and `terminal`, and one with a single terminal. The
labels are only names: you start your editor yourself. The projects are the folders
`~/code/website` and `~/notes`.

```lua
{
  "TxHawks/sesessionist.rex",
  opts = {
    key = "cmd+k",
    definitions = {
      version = 1,
      presets = {
        code = {
          label = "Code",
          base_dir = "~/code",
          tabs = {
            {
              label = "Edit",
              layout = {
                split = "columns",
                ratio = 0.7,
                first = { label = "editor" },
                second = { label = "terminal" },
              },
            },
            { label = "Git", layout = {} },
          },
        },
      },
      projects = {
        { id = "web", preset = "code", name = "Website", root = "website" },
        { id = "notes", preset = "code", name = "Notes", root = "~/notes" },
      },
    },
  },
},
```

### Definitions in a file of their own

This keeps `init.lua` short. The plugin entry reads the file with `dofile`; the launcher doesn't
look for one by itself:

```lua
{
  "TxHawks/sesessionist.rex",
  opts = {
    key = "cmd+k",
    definitions = dofile(os.getenv("HOME") .. "/.config/rex/my-sessions.lua"),
  },
},
```

Save the definitions as `~/.config/rex/my-sessions.lua`. You can choose another name or place
if you change the path above. This file has two layouts. `code` has three terminals: a
wide one labelled `editor` on the left, and `terminal` above `server` on the right. You start the
editor and the server yourself. `simple` has one terminal.

```lua
return {
  version = 1,
  presets = {
    code = {
      label = "Three terminals",
      base_dir = "~/code",
      tabs = {
        {
          label = "Work",
          layout = {
            split = "columns",
            ratio = 0.65,
            first = { label = "editor" },
            second = {
              split = "rows",
              first = { label = "terminal" },
              second = { label = "server" },
            },
          },
        },
      },
    },
    simple = {
      label = "One terminal",
      tabs = {
        { label = "Terminal", layout = {} },
      },
    },
  },
  projects = {
    { id = "web", preset = "code", name = "Website", root = "website" },
    { id = "notes", preset = "simple", name = "Notes", root = "~/notes" },
  },
}
```

The file must return its table. If it only assigns the table to a variable, the launcher
behaves as if you had no definitions and shows no error. If the file is missing or has a syntax
error, the error is one in your `init.lua`, not in the plugin.

### Layouts without projects

With this definitions file, you choose a folder for each new session. It goes with the plugin entry
from the previous example.

```lua
return {
  version = 1,
  presets = {
    code = {
      label = "Two terminals",
      base_dir = "~/code",
      tabs = {
        { layout = { split = "columns", first = {}, second = {} } },
      },
    },
  },
  projects = {},
}
```

### Only running sessions

Without definitions, the launcher lists your running sessions and switches between them. It has no
layouts, so it can't start a new session or clone a repository.

```lua
{
  "TxHawks/sesessionist.rex",
  opts = { key = "cmd+k" },
},
```

### Another key, or none

`key` takes any key that Rex can bind. For Cmd-Shift-K, write `key = "cmd+shift+k"` in the `opts` of
any plugin entry above.

Your key can still do something else in two cases:

- You recorded a shortcut for the same key in the Rex app's own settings. It wins over `key`.
- Your Rex configuration binds the same key for one type of block. That binding wins while such a
  block has the focus.

`rex keymap` lists what your configuration binds, but not the shortcuts from the app's settings.

To bind no key, leave `key` out or set it to `false`. Then open the launcher from Rex's command
palette: search for SE/SESSION/IST.

### A key for the last session

`last_key` switches to the session that you used before this one, without opening the launcher. Press
it again to go back. It takes the same keys as `key`, but not the same one:

```lua
opts = { key = "cmd+k", last_key = "cmd+l" },
```

Of the other sessions that are still running, it goes to the one that last
[counted as used](screens-and-keys.md#when-a-session-counts-as-used). So it goes back after a switch
with the launcher or with this key, but **it doesn't know where you were before a switch in Rex's
sidebar**. It records where it goes only once you've opened the launcher, which makes the
[record of uses](files-and-limits.md#record-of-uses).

Without a key, search Rex's command palette for SE/SESSION/IST: Go to Last Session.

## Runtime

The launcher runs on Node 24 or later, or on a Bun that is compatible with Node 24 or later. It uses
the first of these that is new enough:

1. `node` on the pane's `PATH`
2. `/opt/homebrew/bin/node`
3. `/usr/local/bin/node`
4. `bun` on the pane's `PATH`
5. `/opt/homebrew/bin/bun`

To choose one yourself, set the [`runtime` option](#options). The launcher then uses only that one:
if it doesn't work, you get an error instead of the next one in the list.

Set `runtime` if your Node or Bun comes from a version manager or is in a place such as
`~/.bun/bin`. The pane's `PATH` often lacks such directories, because it comes
[from Rex's server](#environment-variables).

To check whether a Node or Bun is new enough, run this with its path. It must print 24 or more:

```sh
/path/to/node -e 'process.stdout.write(process.versions.node.split(".")[0])'
```

For Bun, this prints the version of Node that it's compatible with, not Bun's own version.

The [Startup command](startup-command.md) runs before the launcher and needs Node or Bun too, but it
doesn't know the `runtime` option. If it can't find one by itself, set `SESESSIONIST_RUNTIME` in
a [wrapper](startup-command.md#use-it-from-a-wrapper). A variable set there doesn't reach the
launcher: if that can't find one either, set the `runtime` option too.

### Native build

On a Mac with Apple silicon and macOS 14 or later, the launcher can also run without Node and Bun, as
a program of its own that opens faster. Add this `build` to the plugin's entry, next to `opts`:

```lua
{ "TxHawks/sesessionist.rex", build = "libexec/fetch-native", opts = { … } }
```

Then run `rex config reload` and `amber build TxHawks/sesessionist.rex`. From then on, Amber downloads
the build that belongs to the installed version whenever it updates the plugin.

Each version's build is released a few minutes after the version itself. If it isn't there yet, or can't
be used, `amber build` says so and the launcher runs with Node or Bun. Run the same command again later.

With the `runtime` option or `SESESSIONIST_RUNTIME`, the launcher always uses the Node or Bun you chose.
To go back without either, remove `build` from the entry, and `dist/sesessionist` from the plugin's
directory.

## Environment variables

The launcher reads these from its pane's environment, which comes from Rex's server, not from your
shell. An `export` in your shell's startup files, such as `~/.zshrc`, usually doesn't reach it.

| Variable               | Meaning                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SESESSIONIST_RUNTIME` | The Node or Bun to use, as an absolute path or a command name. As with the `runtime` option, there is no fallback. If both are set, the launcher uses the option.                                                                                                                                                                                                                              |
| `SESESSIONIST_PATH`    | The directories to search for external tools, in place of the [usual ones](#how-external-tools-are-found).                                                                                                                                                                                                                                                                                     |
| `XDG_STATE_HOME`       | Where the [history](files-and-limits.md#history-file) and the [record of uses](files-and-limits.md#record-of-uses) go: `rex/sesessionist/` in this directory. If it isn't set or isn't an absolute path, `~/.local/state` is used.                                                                                                                                                             |
| `TMPDIR`               | Where most [temporary files](files-and-limits.md#files) go, as an absolute path. If it isn't set, `/tmp` is used. If it's a relative path in the environment of Rex's server, the launcher doesn't open.                                                                                                                                                                                       |
| `HOME`                 | What `~` means in the launcher, and where the default history location is. In the definitions, `~` and `${HOME}` use the `HOME` of Rex's server instead. So does the key for the last session, to find the [record of uses](files-and-limits.md#record-of-uses). Rex gives panes your account's home directory, so the two differ if the server was started with another `HOME`.               |
| `SHELL`                | Only for the Startup command: the first choice for [the shell it runs](startup-command.md#which-shell-it-runs).                                                                                                                                                                                                                                                                                |

### How external tools are found

The launcher looks for `rex`, `git` and `zoxide` on the pane's `PATH`, and only then in
`/opt/homebrew/bin` and `/usr/local/bin`. If that `PATH` has `/usr/bin` but not Homebrew's directory,
macOS's own Git is used, even if you've installed a newer one with Homebrew.
[Requirements](../../README.md#requirements) says which version you need.

`SESESSIONIST_PATH` replaces that whole list, including the pane's `PATH`. The programs that the
launcher and Git use themselves, such as `ps` and `ssh`, are searched for there too, so keep
`/usr/bin` and `/bin` in it. For example, to put Homebrew's Git before macOS's, set it to
`/opt/homebrew/bin:/usr/bin:/bin` in the environment that Rex's server is started with.

The variable doesn't change where the launcher looks for Node or Bun. Only the Startup command
searches it for those as well.
