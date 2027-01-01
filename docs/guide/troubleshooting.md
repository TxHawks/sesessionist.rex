# Troubleshooting

To look up a message, search this page for a few words of it: `…` stands for the parts that vary,
such as names. Messages that already say what to do aren't listed.

## Installing and opening

### See Amber's status

Run `amber list`. `loaded` is good. After `error`, run `amber list --json` and read `load_error`:
it's usually a mistake in [Definitions and options](#definitions-and-options). After each change to
your Rex configuration, run `rex config reload` and look again.

| Message or symptom | Cause | What to do |
|---|---|---|
| `amber install` or `amber list` leaves out SE/SESSION/IST | Rex's server hasn't read your new entry yet, or Amber rejected it: Rex's log then says why. | Run `rex config reload` and fix any error. If the entry is still missing, compare it with [Install](../../README.md#install). Then run `amber install`. |
| Status `missing`, `module sesessionist not found in …` | The plugin isn't installed yet, or a `path` entry names the wrong directory. | Run `amber install`, or correct `path`. |

### The key does nothing

1. Look for SE/SESSION/IST in Rex's command palette. If it isn't there, check
   [Amber's status](#see-ambers-status).
2. If it's there, check the `key` option, or `last_key` for the last session. No key is bound unless you
   set one, and a change needs `rex config reload`.
3. If it's set, run `rex keymap` to see what the key is bound to. A shortcut for the same key in
   the Rex app's own settings wins over your configuration.

### The key for the last session goes nowhere, or to another session

| Message or symptom | Cause | What to do |
|---|---|---|
| `No other recently used session is running` | No other running session [counts as used](screens-and-keys.md#when-a-session-counts-as-used) yet. | Switch with the launcher once. |
| It skips a session that you were just in | You went there in another way, such as with Rex's sidebar, which Rex doesn't tell plugins about. | Nothing helps yet. Switches with the launcher or this key are known. |
| `Couldn't list the running sessions: …` | Rex failed the request. | Try again. |

### The launcher doesn't open, or shows an error

Messages about Node or Bun appear in the launcher's pane, which closes when you press Enter.

| Message or symptom | Cause | What to do |
|---|---|---|
| `No usable JavaScript runtime: this needs Node 24 or later, or Bun. …` | None was found, or those after `Found:` are too old or don't run. Rex's server can have a short `PATH`, without version managers or `~/.bun/bin`. | Install Node 24 or later, or set the `runtime` option to the absolute path of yours. See [Runtime](configuration.md#runtime). |
| `SESESSIONIST_RUNTIME=… it needs Node 24 or later, or Bun.` | The `runtime` option, or the environment variable, names a file that can't be used. Nothing else is tried then. | Correct the path, or remove both to have a runtime looked up. |
| `Couldn't download the native build of …`, from `amber build` or an update | The version is only minutes old and its build isn't released yet, or GitHub can't be reached. The launcher runs with Node or Bun meanwhile. | Run `amber build TxHawks/sesessionist.rex` later. See [Native build](configuration.md#native-build). |
| `There's a native build only for Macs with Apple silicon.` or `The native build doesn't run here; it needs macOS 14 or later.` | The [native build](configuration.md#native-build) isn't for this Mac. | Remove `build` from the plugin's entry. The launcher runs with Node or Bun. |
| `The bundle is missing: …`, `can't find libexec/runtime.sh next to …` or `Couldn't read the launcher script: …` | The plugin's directory is incomplete, moved, deleted or unreadable. | Check that you can read it. If files are missing and Amber installed it, move the rest elsewhere and run `amber install`. |
| `Couldn't prepare Home.` | Often Rex couldn't list its sessions. The reason is below the message. | Fix the reason, then open the launcher again. |
| `Required tool not found: rex` | `rex` couldn't be started from any of the directories shown after `PATH=`. | Install Rex's command line tool in one of them, make sure that it's executable, or set `SESESSIONIST_PATH`: see [Environment variables](configuration.md#environment-variables). |
| `REX_SERVER must name the local unix server …` | The launcher only works with a Rex server on the same machine. | Open it in a local session. |
| Icons are boxes, question marks or blank | The font has no Nerd Font icons, or only old ones. | Choose a font from [Nerd Fonts](https://www.nerdfonts.com) version 3 in Rex. |

### Errors about the launcher's pane

The plugin records which pane is the launcher's, so that its key can close it. See
[Files](files-and-limits.md#files).

| Message or symptom | Cause | What to do |
|---|---|---|
| `Couldn't verify launcher ownership; no pane was changed: The launcher needs an absolute temporary directory` | `TMPDIR` is a relative path in the environment of Rex's server. | Start the server with an absolute `TMPDIR`, or without one. |
| `Couldn't verify launcher ownership; no pane was changed: …` with another reason, or `Couldn't clear the record of …` | The directory or a record can't be made, read or deleted, for example because the directory is a link, isn't yours or is open to others (`Not a private launcher pane directory: …`). | Close any open launcher with Esc and look at the directory with `ls -ld 'PATH'`. If it's yours and not a link, run `chmod 700 'PATH'`. Remove an old record in it with `rmdir 'FULL-PATH'`, which only deletes empty directories. |
| `Pane opened but couldn't record its ownership; dismiss it manually: …` | The launcher opened, but its key can't close it. | Close it with Esc. If it happens again, fix the reason given. |
| `Rex did not identify the new launcher pane; …`, or `Couldn't check …`, `Couldn't close …` or `Couldn't open the launcher pane: …` | Rex failed the request, or gave no usable answer. | Close the launcher with Esc if it's open, then try again. |

## Definitions and options

### The launcher shows old definitions

1. Run `rex config reload`, also when the definitions are in a file of their own, and fix any
   error it reports.
2. Close the launcher and open it again. Ctrl-R doesn't reload the definitions.

If none of your projects and layouts appear, and there's no error, check that the entry has
`opts.definitions` with `presets` and `projects` filled in, and that a file read with `dofile`
starts its table with `return`: a file that returns nothing counts as no definitions.

### Mistakes in options

With one of these mistakes, the plugin doesn't load: Amber's status is `error`, and its keys and
entries in the command palette are missing. Fix the option and run `rex config reload`.

| Message or symptom | Cause | What to do |
|---|---|---|
| `unknown option … (known: bounds, definitions, key, last_key, runtime)` | The name is misspelt, or the field belongs elsewhere. | Correct it. `presets` and `projects` go inside `definitions`. |
| `option bounds must be four fractions { x, y, w, h } that fit inside the window` | There aren't four numbers, one is outside 0 to 1, `w` or `h` is 0, or `x + w` or `y + h` is more than 1. | Correct the numbers. |
| `option runtime must be an absolute path to Node or Bun` | It isn't a text that starts with `/`. `~` isn't expanded here. | Write the path in full. |

### Mistakes in definitions

With a mistake in the definitions, the key and the command palette show the error instead of
opening the launcher. Amber's status is `error` with the same message. The first mistake found is
reported with its place:

```text
Invalid SE/SESSION/IST definitions: presets.code.tabs[1].layout: split must be rows or columns
```

Here it's the first tab of the layout `code`. Fix it and reload, which may show the next mistake.
[Definitions](configuration.md#definitions) describes every field.

| Message or symptom | Cause | What to do |
|---|---|---|
| `presets: expected a table` or `projects: expected a table` | Both are required, as plain tables. | Add or correct it. It can be empty: `{}`. |
| `….layout: expected a table`, or the same for `first` or `second` | A tab has no `layout`, a split lacks one of its two parts, or it isn't a table. | Add or correct it. A single pane is `{}`. |
| `unsupported field …` | The field is misspelt or in the wrong place. | Use `first`, `second` and `ratio` only next to `split`, `label` only on a layout, a tab or a pane without `split`, and `id` only when `projects` is a list. |
| `preset ID: expected a nonempty string` | Layouts are written as a list, or an ID is empty. | Write each with its ID as the key: `code = { … }`. |
| `unexpected project key …`, `missing project …` or `missing tab …` | `projects` mixes a list with IDs as keys, or a list isn't numbered 1, 2, 3 …, for example because of a `nil` entry. | Use one form for all projects, and lists without numbers or gaps. |
| `expected a nonempty string` or `expected a string` elsewhere | The field is missing, empty or not a text. | Fill it in. A project needs `preset`, `name` and `root`, and in a list also `id`. |
| `HOME must be an absolute path` | Rex's server has no usable `HOME`. | Write paths in full, without `~` or `${HOME}`. |

If Rex can't read `init.lua` or a file it loads, because of a missing file or a Lua syntax error,
`rex config check` shows why.

### A project has a red ✕

Its folder or its layout can't be used. Everything else works.

| Message or symptom | Cause | What to do |
|---|---|---|
| `Missing layout: …` | `presets` has no layout with the ID in the project's `preset`. Capitals matter. | Correct `preset`, or add the layout. |
| `Directory not found: …` or `Directory not accessible: …` | `root` names no folder, or one you may not enter. A relative one starts at the layout's `base_dir`, or at home if it has none. | Correct `root`, or create the folder. For access, see [Finding and creating folders](#finding-and-creating-folders). |

## Launching and switching

A launch first checks the folder, the name and the running sessions. Only then does it ask Rex for
the session, with all its tabs and panes in one request. Then it saves the history, focuses the
first pane and switches the app, in that order.

### Does the session exist, and is Retry safe?

The first lines of the message tell you. Retry is left out when the launcher knows that it could
create a second session. **Before you retry a launch, look in Rex for a session with that name.**

| Message or symptom | Cause: does the session exist? | What to do |
|---|---|---|
| `Couldn't launch …` or `Couldn't replay …` with a reason, and both **back** and **retry** | **Normally not:** the launcher stopped before the request. | Fix the [reason](#reasons-for-a-refused-launch) and press R, which repeats every check, or B to go back. |
| `Session creation rejected for "…" at …` | **No.** Rex refused to create it. | Read Rex's reason and press R. If that fails, compare your Rex version with the [requirements](../../README.md#requirements). |
| `New session state unknown; Retry if needed.` with `Retry unavailable: the earlier request may still be running.` | **Perhaps, or it may still appear.** Rex's answer was unusable or got lost. | There's no Retry. See [below](#new-session-state-unknown). |
| `Session created (…); couldn't focus its first pane.` with **retry** | **Yes.** | Press R. It repeats the focus if the session still runs, then switches the app. It never creates another session. |
| Any other message that starts with `Session created (…)`, such as `…; switch request not confirmed.` or `…; focus request acceptance unconfirmed.` | **Yes,** unless the message adds that it's no longer running. | If it still runs, don't launch it again: open the launcher anew and select the session. |
| `Couldn't switch to session ….` | **It did** at the last check, but can have ended since. A switch never creates a session. | See [The app doesn't switch](#the-app-doesnt-switch). Selecting the session again is safe. |
| `That session is no longer running (…).` | **No,** it has ended. | Open the launcher again and launch the project or folder anew. |

`Directory created: …` in any of these messages means that the launcher made the new folder you
asked for. Retry uses it again, and it stays if you close the launcher.

### New session state unknown

The launcher also shows this text while it waits for Rex. Closing the launcher then doesn't cancel
the request: the session can still be created and saved in the history. The text appears half a
second late. **So even if you closed the launcher while it showed nothing, or `… No session has
been requested yet.`, check before you launch again:**

1. Close the launcher, open it again and look for the session's name among the running sessions.
2. If it's there, select it.
3. If it isn't, wait a moment and press Ctrl-R. Launch again only once you're satisfied that it
   won't appear, or you could get a second session.

### The app doesn't switch

If the message says `Check that Remote Control is on in Rex Settings → General.`, check that
setting, open the launcher again and select the running session. The message is the same if the app
that opened the launcher has disconnected. An unconfirmed switch can still happen.

Do the same if the launcher closed without a message but the app stayed where it was.

### Reasons for a refused launch

Except where the table says otherwise, you can go back or retry.

| Message or symptom | Cause | What to do |
|---|---|---|
| `A session named "…" is already running; no session was created.` | A running session has this name, whatever the capitals. The one you opened the launcher from counts too. | Switch to the running session, or close the launcher if you're in it. To launch another, change the name [as below](#changing-the-name), or rename the running session in Rex. |
| `Final session name must be 1 to 128 characters after trimming.` | In a worktree, its folder's name is added to the session's. | [Shorten the name](#changing-the-name). |
| `Directory not found: …` or `Directory not accessible: …` | The folder was moved or deleted, or you may not enter it. | Restore it and press R, or go back and choose another. |
| `Checkout no longer registered: …`, `Checkout unavailable: …` or `Checkout is no longer on the selected branch …` | The worktree you chose was removed, can't be used or has another branch now. Retry checks the same one. | Go back and choose from the new list. See also [Worktrees that can't be used](#worktrees-that-cant-be-used). |
| `Selected directory changed: …`, `Repository changed since branch selection: …`, or another message that something `changed`, `was replaced` or `no longer exists` | The folder, repository or branch changed while you were choosing, or part of the path is now a link. | Go back or reopen the launcher, and choose anew. |
| `Created directory is no longer at this path: …`, `Created directory was replaced: …` or `Cannot verify the created directory: …` | The folder that the launcher made for this launch was moved, deleted or replaced, or can't be read. There's no Retry. | Look at what's there, then start again with the folder you want. |
| `Couldn't list running sessions (…).` or `Rex returned an unexpected session list.` | Rex didn't answer properly. | Press R if it's offered. After `Session created (…)`, open the launcher again and select the session. |
| `Unsafe launch lock directory … (needs a private directory owned by you).`, or the same with `job` | The launcher's [temporary directory](files-and-limits.md#files) isn't yours, is open to others, or isn't a real directory. | Check it with `ls -ld 'PATH'`. If it's yours and not a link, run `chmod 700 'PATH'` and press R. |

Under a message that starts with `Session created (…)` or `Couldn't switch to session …`, the
`job` variant means only that the focus or the switch wasn't requested.

#### Changing the name

In a new launch, go back and enter another name. For a project, change `name` in the definitions,
reload and reopen the launcher. A folder launch repeated from home or the history keeps its name:
start anew from its folder instead.

### Other messages about a switch

| Message or symptom | Cause | What to do |
|---|---|---|
| `Couldn't check session ….` or `Couldn't switch to the selected directory.` | Rex couldn't list its sessions, or the worktree you chose has changed. No switch was requested. After `Session created (…)`, **the session was still created.** | Open the launcher again and choose from the new list. |
| `Couldn't clean up the job directory …` | Temporary files may be left there, or wherever the directory was moved. The rest of the message still holds. | Close the message. See [Files](files-and-limits.md#files). |

## History

A problem with the [history file](files-and-limits.md#history-file) never undoes a launch or a
switch.

| Message or symptom | Cause | What to do |
|---|---|---|
| `Ignoring damaged or incompatible session state; origins are unknown.` | The history file isn't valid, for example after an edit by hand. | **To keep your history, close the launcher and repair `mru.json` before you launch, switch or clear anything.** Otherwise go on: see [Damaged history](files-and-limits.md#damaged-history). |
| `Couldn't back up …`, `Couldn't create the session state directory.`, `Couldn't create the session state file.` or `Couldn't write the session state, …` | Saving failed, often because the directory isn't writable or the disk is full. | Fix the reason below the message. |
| `Couldn't read or verify session state; origins are unknown.`, or `… the existing session state, so it was left untouched.` | The file or its directory can't be read, or is a symbolic link. **Nothing is saved until that's fixed.** | Check the permissions of the path shown. Replace a link with a real directory and file; directories further up may be links. |
| `Session created; history could not be saved.` | **The session was created,** but saving the launch failed. | Unless the message says that it's no longer running, don't launch it again: select the session if the app hasn't switched. Then fix the reason in the message. |
| `Switch request accepted for …; history could not be saved.` | Rex accepted the switch, but saving the history failed. | Fix the reason. Don't repeat the switch. |
| `Couldn't save the session state safely, so it was left untouched.` | The history can't be kept on this file system. | See [History file](files-and-limits.md#history-file). |
| `Unavailable: …: Project no longer defined` or `Unavailable: …: Missing layout: …` | Your definitions no longer have it. | Define it again under the same ID, or remove the launch with Ctrl-D. |
| `Unavailable: …` with a reason about a directory | The folder is gone or closed to you, or its path leads elsewhere. | Restore the folder and press Ctrl-R, or launch from its new place and remove this launch. |
| A launch is in the history, but not on home | [Home](screens-and-keys.md#home) leaves out some launches, such as those that are running. | See `Hidden from home:` in its details in the history. |
| An earlier launch is missing | Only the last 15 are kept, or the launcher ran with another [`XDG_STATE_HOME`](configuration.md#environment-variables). | Launch it again. |

## Folders, worktrees and Git

### Finding and creating folders

| Message or symptom | Cause | What to do |
|---|---|---|
| `No folder like that`, though the folder exists | Only some places are searched, without hidden folders and those such as `node_modules` and `Library`. See [Finding folders](files-and-limits.md#finding-folders). | Type its path from `~/` or `/`, or go to it with ← and →. Alt-. shows hidden folders. |
| A message about `zoxide` | It's missing, failed, or hasn't recorded a folder yet. Your projects' folders are searched instead. | Go on, or set up zoxide in your shell. If it's installed but not found, see [Environment variables](configuration.md#environment-variables). |
| `macOS asks before this is read. Open it to look inside.` | macOS guards folders such as Desktop, Documents and Downloads. | Press → to go into the folder, and allow access if macOS asks. |
| A guarded folder looks empty, or `Directory not accessible: …` | macOS or the folder's permissions deny access. | For a guarded folder, allow Rex in System Settings → Privacy & Security → Files and Folders. For another one, check its permissions with `ls -ld 'PATH'`. |
| ``No `…` folder to create `…` in`` | Only the last part of a typed path can be new. | Create the parent folder first, or type its path in full. |

### Git itself

| Message or symptom | Cause | What to do |
|---|---|---|
| `Git wasn't found on PATH; it's needed to check Git repositories.` | Git isn't where the launcher looks. Only folders outside Git repositories launch then. | Install Git. If it's installed, see [Environment variables](configuration.md#environment-variables). |
| A message with `xcode-select` in it | macOS's own `git` needs the Command Line Tools. | Run `xcode-select --install`. |
| ``Couldn't list the worktrees of …: error: unknown switch `z'`` | Git is older than 2.36. | Update Git. If you have, macOS's own may come first on the `PATH`: see [Environment variables](configuration.md#environment-variables). |
| `Couldn't classify the Git repository ….` or `Couldn't identify the checkout of ….`, without a reason | Git is probably older than 2.31. | Update Git, as above. |
| The same with `fatal: detected dubious ownership …` | The repository belongs to another user. | If you trust the repository, run `git config --global --add safe.directory 'PATH'`. |
| The same with another reason | Git can't read the repository. Often its `.git` file points to something that was moved or deleted. | Run `git rev-parse --absolute-git-dir` in that folder and fix what it reports. |

### Worktrees that can't be used

A red ✕ marks a worktree or branch that can't be used. The details say why, and so does Enter. Run
the commands below in the repository: its container, the bare repository or a worktree that works.
Replace the names in capitals and keep the quotes.

| Message or symptom | Cause | What to do |
|---|---|---|
| The worktree chooser doesn't open | The folder isn't part of a bare repository: ordinary clones launch directly, as they [should](new-sessions.md#worktree). Or it's a worktree that was moved without Git. | [Reconnect](#reconnecting-a-worktree) a moved worktree. |
| `Stale: …` or `Missing.` | Its folder was moved or deleted, is on a drive that isn't connected, or lost its `.git` file. Its branch can't get a new worktree meanwhile. | Connect the drive. If the folder still exists, [reconnect it](#reconnecting-a-worktree). If it's gone for good, [remove its registration](#removing-a-lost-worktrees-registration). |
| `Missing (locked; it may be on unavailable media).` | The same, and the worktree is locked. | As above. |
| `Not linked to this repository.` or `Its registry entry points elsewhere.` | The worktree and the repository don't point to each other, usually because one of them was moved. | Look at the file `.git` in the worktree. **If it names a different repository, leave it.** Otherwise [reconnect it](#reconnecting-a-worktree). |
| `Directory not found: …` in the chooser | You started in a subfolder that this worktree doesn't have. | Choose another, or start in the worktree's top folder. |

#### Reconnecting a worktree

**Copy the worktree's folder first.** Then check every folder in `git worktree list`: the repair can
rewrite the `.git` file in any of them, not only in the one you name. **If one belongs to another
repository by now, don't run it.** `PATH` is the absolute path where the worktree is now:

```sh
git worktree repair 'PATH'   # if the worktree was moved
git worktree repair          # if it wasn't: its .git file is missing or wrong
```

If it was moved and also lost its `.git` file, first move the folder back to its path in
`git worktree list`, provided nothing is there now. Then run the second command.

#### Removing a lost worktree's registration

**Do this only if the folder is gone for good:** what was staged in it is lost with the
registration. A branch and its commits stay. **If `git worktree list` shows `(detached HEAD)`
instead of a branch, commits can be lost too:** first keep them with
`git branch 'NEW-NAME' 'COMMIT'`, with the commit shown there. `PATH` is the path in that list:

```sh
git worktree unlock 'PATH'   # only if it's locked
git worktree remove 'PATH'
```

Avoid `git worktree prune`: it does this to all missing worktrees that aren't locked, moved ones
included.

### Creating a worktree

| Message or symptom | Cause | What to do |
|---|---|---|
| `Couldn't check origin for …. The remote branch may exist or may have changed since the last fetch.` | Listing or fetching the branch failed, took too long, or needed a password or passphrase, which the launcher can't ask for. | Run `git ls-remote origin` and `git fetch --dry-run origin` in the repository. If both work, check that the temporary directory is writable. See also [SSH setup for GitHub](#ssh-setup-for-github). Then choose **Retry**. Before you choose **Continue offline**, see [When origin can't be reached](new-sessions.md#when-origin-cant-be-reached). |
| `… is not a directory in the starting commit for …. No worktree created.` | You started in a subfolder that the branch doesn't have. | Start again from the worktree's top folder, or choose another branch. |
| `fatal: …: smudge filter … failed` | The branch needs an external filter such as Git LFS, which the launcher doesn't run. The branch and an incomplete worktree stay on disk. | [Fill in the worktree](#filling-in-an-incomplete-worktree) yourself. |
| Another message with `Checkout worktree left at …` | Creation failed after Git had registered the worktree. It can be incomplete. | See [Leftover checkouts](files-and-limits.md#leftover-checkouts) **before you remove it**. |

#### Filling in an incomplete worktree

**Do this only before any work in the worktree:** `git reset` discards what was staged there. With
the filter installed, run this in its top folder, at the path in the message:

```sh
git reset
git checkout-index --all
```

This runs the filter and writes the missing files. Files on disk are kept: Git may say
`already exists`. If the branch came from `origin`,
[set its upstream](new-sessions.md#working-in-the-clone) too. Then choose the worktree in the
launcher.

## Cloning

| Message or symptom | Cause | What to do |
|---|---|---|
| `Not a GitHub address` | It isn't the address of a repository at GitHub.com, or leads to a page inside one. | Enter `owner/repo`. For another host, clone with Git and open the folder in the launcher. |
| `Couldn't clone git@github.com:….` | See the reason below it. | For `Host key verification failed`, `Permission denied` or `Repository not found`, see [SSH setup for GitHub](#ssh-setup-for-github). For a local folder, see [below](#the-destination-is-refused). Otherwise check your connection and try again. |
| `Fetch from origin failed: ….` above the branch list | The branches of the clone couldn't be refreshed. With `` unknown option `porcelain' ``, Git is older than 2.41. | Choose a branch: a new clone has them all. |
| `No usable branch refs.` | Every branch is unavailable, or the repository is empty. | If it's empty, push a first commit. Then open the clone's folder with a layout, choose **Create first worktree…** and type the branch's name. |
| After going back, the clone only offers **Use this folder** | The clone stayed on disk. **Use this folder** starts there, not in a branch. | For a branch, choose a layout on home and open the clone's folder. |
| `git pull` says `There is no tracking information for the current branch` | Branches of a fresh clone have no upstream. | Set it once per branch: see [Working in the clone](new-sessions.md#working-in-the-clone). |

### SSH setup for GitHub

The launcher always gives Git an SSH address, also when you enter an HTTPS one. SSH must work
without asking for a passphrase or about an unknown host. Run `ssh -T git@github.com` in a terminal:
it's ready when GitHub greets you by your user name and SSH asked for nothing.

| Message or symptom | Cause | What to do |
|---|---|---|
| SSH asks whether to continue connecting (`Host key verification failed` in the launcher) | SSH doesn't know GitHub yet. | Compare the fingerprint with the ones that GitHub publishes, then answer `yes`. |
| `Permission denied (publickey)` | SSH offered no key that GitHub knows. | Add your public key to your GitHub account, and make SSH use that key. |
| SSH asks for the key's passphrase | The key isn't in the SSH agent. | Run `ssh-add ~/.ssh/YOUR_KEY`. On macOS, `/usr/bin/ssh-add --apple-use-keychain ~/.ssh/YOUR_KEY` also saves the passphrase. |
| It works in your terminal, but not in the launcher | The launcher's pane probably lacks your shell's `SSH_AUTH_SOCK`. | Set `IdentityAgent` for `github.com` in `~/.ssh/config` to the path of your agent's socket. |
| GitHub greets you, but the clone says `Repository not found` | The name is wrong, or that account may not read the repository. | Check both. |

If you can't use SSH, clone the repository yourself over HTTPS and open its folder in the launcher.

### The destination is refused

An occupied destination is used only if it's a bare repository of the same GitHub repository.
Anything else is left as it is, also if it appears during the clone, with
[one rare exception](files-and-limits.md#clones). Choose another folder or name, or:

| Message or symptom | Cause | What to do |
|---|---|---|
| `Clone from GitHub needs a bare repository and won't convert this checkout. …` | It's an ordinary clone of the same repository. | Choose a layout on home, then open the folder. |
| `Requested …, but the destination origin identifies ….` | It's a clone of another repository, or of this one under an earlier name or owner. | If the repository was renamed, update the address with `git remote set-url origin …` in the clone. |
| `Couldn't verify the GitHub origin …`, `Couldn't verify a single GitHub origin URL.` or `Couldn't verify origin as a GitHub.com …` | The repository there has no `origin`, several addresses for it, or one that isn't at GitHub.com. An SSH host alias counts as another host. | Check it with `git config --get-all remote.origin.url`, or open the folder without cloning. |

### A temporary clone was left behind

**Before you delete a `.rex-clone-…` folder, check what's in it and that it's yours:** something
else may have that name by now. See [Files](files-and-limits.md#files).

| Message or symptom | Cause | What to do |
|---|---|---|
| `Couldn't verify the new temporary directory. …` | The new folder couldn't be opened, or isn't empty, yours and private, as on some external and network drives. Nothing was cloned. | Fix the reason given, or clone to another disk. Each attempt can leave a folder. |
| `Couldn't remove the temporary clone. …` | The folder was moved or replaced, or couldn't be deleted. After `Cloned to …`, the clone is usable. | Check the folder that the message names, then delete it. |

## Startup command

[Startup command](startup-command.md) describes how it should work. If the terminal shows
`Startup could not finish. Continue to your shell`, the reason is above it. Enter starts your shell.

| Message or symptom | Cause | What to do |
|---|---|---|
| New terminals show an error or close at once | The path in Rex's **Startup command** setting may be wrong or gone. | Correct or empty it: see [Set it up](startup-command.md#set-it-up). |
| A new terminal goes straight to the shell, without a message | Intended if anything else is open in Rex, such as another session. | Compare with [When it offers the launcher](startup-command.md#when-it-offers-the-launcher). |
| It never offers the launcher when run from your own script | The script changes to another directory first, or doesn't run it in the terminal's foreground. | End the script with `exec …/libexec/startup`, still in the home directory. See [Use it from a wrapper](startup-command.md#use-it-from-a-wrapper). |
| `No usable JavaScript runtime: …`, though the launcher opens with its key | The Startup command doesn't see the plugin's options, so not `runtime` either. | Set `SESESSIONIST_RUNTIME` in [a wrapper](startup-command.md#use-it-from-a-wrapper). |
| `Cannot identify one Rex app attached to the startup session.` | No Rex app, or more than one, was connected to this session. | Open the launcher with its key. |
| `Rex request failed (exit …).` | A request to Rex failed. Rex's own message is above it. | If it doesn't know the action `sesessionist`, check [Amber's status](#see-ambers-status). Exit status 127 means that `rex` is missing or can't be run: see [Environment variables](configuration.md#environment-variables). |
| `Rex sent invalid …`, `Rex's reply has no …` or `Rex did not identify …` | Rex's answer wasn't understood. | Open the launcher with its key. Compare your Rex version with the [requirements](../../README.md#requirements). |
| `No login shell can be run: …` | Neither `$SHELL`, your account's shell nor `/bin/zsh` can be run. | Correct your account's shell, and `SHELL` if you set it. |

### The first session stays open after a switch

It does whenever [something might be lost](startup-command.md#when-it-closes-its-session). Look at
what's in it, then close it yourself.

| Message or symptom | Cause | What to do |
|---|---|---|
| `Startup host stays open.` at the bottom of home | When the launcher was offered, text had, or may have, scrolled off the terminal's screen. | Make a wrapper that prints a lot print less. |
| `Startup host kept; its work or session state changed.` in the terminal | Something else was in the session, another session had started or ended, Rex had restarted, or the last check was inconclusive, as after a resize. | Look at what's in it. |
| `Switch accepted; could not notify the startup host. It will stay open.` | The Startup command couldn't be told about the switch. | Close the message. Don't repeat the switch. |
