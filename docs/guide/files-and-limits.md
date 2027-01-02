# Files and limits

This page lists what SE/SESSION/IST writes to disk and what you can delete, how to clean up a
checkout that wasn't finished, and what the launcher can't do. For an error message, start with
[Troubleshooting](troubleshooting.md).

## Files

`UID` is your numeric user ID. Where `TMPDIR` isn't set, `/tmp` is used.

| Path | What it's for |
|---|---|
| `${XDG_STATE_HOME:-~/.local/state}/rex/sesessionist/` | The [history file](#history-file) and copies of damaged ones, and the [record of uses](#record-of-uses). To delete them, see [below](#start-with-an-empty-history) |
| `$TMPDIR/rex-sesessionist-UID/` | Requests to Rex. **They continue after you close the launcher.** A leftover can contain session names, paths and pane labels |
| `$TMPDIR/rex-sesessionist-panes-UID/` | Which pane is the launcher's, so that its key closes only that one. The records are empty directories, and some stay behind |
| `/tmp/rex-sesessionist-UID/` | The lock that keeps launches on one Rex server from creating sessions at the same moment. A lock left by a crash is taken over |
| `$TMPDIR/rex-sesessionist-fetch-*` | Asking `origin` for a branch. Normally removed afterwards |
| `/tmp/sesessionist.*` | The [Startup command](startup-command.md)'s connection to its launcher. Normally removed afterwards |
| `.rex-clone-*` beside a clone's destination | A [clone](new-sessions.md#clone-from-github) in progress. It can stay if the launcher is killed, or can't verify or remove it |

The three temporary directories with `UID` in their name must be real directories that belong to
you, with mode 0700. The launcher refuses links and directories that others can use.

### Deleting temporary files

**A closed launcher doesn't mean that they're unused:** a launch, a switch or Git can still be
running. Close every launcher, then run:

```sh
pgrep -fl 'sesessionist\.mjs|sesessionist-fetch|clone --bare'
```

Wait until it prints nothing. Then you can delete the temporary files above. Don't open the launcher
until you're done.

Delete them by their full names, not with a pattern: a name alone doesn't prove that the launcher
made something. **Look inside a `.rex-clone-*` directory first.** The launcher's own is empty or has
only `container` in it, with nothing but `.bare` and `.git` inside. Keep anything else.

## History file

`mru.json` in the state directory above holds:

- the last 15 different launches, which the [history screen](screens-and-keys.md#history) shows
- the folder, layout and origin of each session that the launcher started

It's written after a launch, after a switch to a session whose origin is known, and when you
remove or clear launches. Opening the launcher never writes it.

Each save reads the file again first, so launchers that are open at the same time keep each other's
changes. **But two saves at the same moment aren't merged:** the last one wins, and the other change
can be lost. If there was no history file yet, one of them can be refused, and its launcher says so.
Clearing the history also removes launches that were added since you opened the screen.

**After a power failure,** the history can be the one from before the last save. It's never half a
file.

### Damaged history

The launcher shows a warning and starts with an empty history. **To keep yours, close the launcher
and repair `mru.json` before you launch, switch or clear anything.** Otherwise the next save copies
the damaged file to `mru.json.damaged.*` beside it (`Backup: …`) and replaces it. If the file
can't be read or copied, nothing is saved and it stays as it is. You can delete the copies when you
no longer need them.

### Where history can't be saved

- **Some file systems,** such as certain network and external volumes, don't let the launcher make
  sure that it writes to the right directory. It then shows the history but refuses to save. Set
  [`XDG_STATE_HOME`](configuration.md#environment-variables) to a directory on a local disk.
- **Symbolic links:** neither the directory `sesessionist` nor `mru.json` may be one. A
  directory above them may be.
- **A directory that's moved during a save:** the change goes to the moved directory, or the save
  is refused. The launcher says which. A refused first save can leave an empty directory.

A session is still created or switched to when its history can't be saved.

### Start with an empty history

Clear it on the [history screen](screens-and-keys.md#history). That removes the launches, but not
what says which session came from where, here and in the [record of uses](#record-of-uses).

To remove that too, close every launcher and wait until
[nothing is running](#deleting-temporary-files): a launch or switch can still save. Then delete
`mru.json` and `uses`.

A launcher that was killed while saving can leave a file `mru.json.tmp-*`. Nothing reads it, so you
can delete it then, too.

## Record of uses

`uses`, beside the history file, says where you've been. It decides the order of the running sessions
and, [with a filter](screens-and-keys.md#how-much-something-was-used), also that of projects,
layouts and launches. **It has times and folders:**

- the IDs of the last 100 sessions that
  [counted as used](screens-and-keys.md#when-a-session-counts-as-used), the last one first
- each use, with its time and the session's ID. If the launcher started the session, its folder is
  there, too, and the project, or the layout, folder and name that you chose. Only for uses with the
  [key for the last session](configuration.md#a-key-for-the-last-session), these aren't there: the
  launcher looks them up in the history file
- each use of a [layout](screens-and-keys.md#when-a-layout-counts-as-used), with its time, the layout's
  ID and the session's

Uses older than 90 days are removed when the next one is recorded. Removing or clearing launches
leaves this file alone.

The launcher makes the file when it opens and there's none. Each session in the history file then has
one use, when it was created. If its ID doesn't say when that was, it's when the history file was last
changed. Layouts have none. The order comes from `recent-sessions`, where earlier versions kept it. That
file is deleted. Until then, the key for the last session goes by it and changes no file.

If the record can't be read, running sessions are listed by name, and matches of a filter are ordered as
if you had never used anything. The key for the last session then goes by `recent-sessions`, too, but
usually that's gone, and the key has nowhere to go. If the record can't be saved, it stays as it was.
None of this is reported, and you can launch and switch as usual. Two saves at the same moment aren't
merged: the last one wins.

**You can delete the file at any time,** as well as any `uses.tmp-*` once
[nothing is running](#deleting-temporary-files). The next time the launcher opens, it makes a new record
from the history file, which has folders, too. To start without those,
[delete both](#start-with-an-empty-history). Running sessions are listed by name again, and the key for
the last session knows only those that [counted as used](screens-and-keys.md#when-a-session-counts-as-used)
since then.

## Leftover checkouts

If creating a worktree fails or you cancel it with Ctrl-C, its checkout can stay on disk, maybe
incomplete. So can a branch that was made for it. The launcher never removes them, and the
[worktree list](new-sessions.md#worktree) can offer such a checkout like any other. These steps also
remove a worktree that you've finished with.

In the commands, replace the names in capitals and keep the single quotes. `REPO` is the absolute
path of the repository's folder, or of a checkout that you'll keep.

1. **Find it.** `CHECKOUT` below is its absolute path, from the message `Checkout worktree left at …`
   or from this list, which also has its branch:

   ```sh
   git -C 'REPO' worktree list --verbose
   ```

2. **Look inside.** Close the sessions and programs that use it, look through its files, and run:

   ```sh
   git -C 'CHECKOUT' status --ignored --untracked-files=normal
   ```

   In an incomplete checkout, files that Git never wrote are listed as deleted, and those it did
   write can be listed as untracked. If the output doesn't start with `On branch …`, the checkout can
   hold commits that are nowhere else.

   **If there's anything worth keeping, or you aren't sure, leave the checkout,** or save all of it
   first:

   - Create a new branch in it with `git switch -c 'NEW-NAME'`. Commit what's staged, then
     everything else. If Git refuses, for example during a rebase, leave the checkout.
   - Copy the whole folder to a place outside it. The commits don't include ignored files.

3. **Remove it.**

   > **Warning: this deletes the folder with everything in it for good,** also what's staged and
   > commits that aren't on a branch. **Don't count on Git to refuse:** even without `--force`, it
   > deletes ignored files such as `.env`, and changes that its status doesn't show.

   ```sh
   git -C 'REPO' worktree remove 'CHECKOUT'
   ```

   Git refuses to remove an incomplete checkout. Add `--force` after `remove` only for that, and
   only if step 2 left nothing to keep. If the checkout is locked, the list in step 1 says why;
   `initializing` can mean that Git is still creating it. Leave it unless you know that the lock is no
   longer needed. Then run `git -C 'REPO' worktree unlock 'CHECKOUT'` first.

The branch stays. If it was made only for this checkout and you need none of its commits, delete it
with `git -C 'REPO' branch -d 'BRANCH'`. Git can agree although they aren't in your main branch.

## Limits

### Finding folders

What you type on the [folder screen](new-sessions.md#folder) is also looked for elsewhere, but not
everywhere:

- It finds the folders that zoxide knows (without zoxide, your projects' folders) and up to two
  levels below them, and up to four levels below your layouts' base directories. If your home
  directory is one of these, it looks only one level below it.
- Below those places it skips hidden folders, `node_modules`, `dist`, `build`, `target`, `vendor`,
  `Library`, `coverage` and the like.
- It doesn't look inside folders for which macOS asks permission, such as Documents and Downloads,
  until you open them. Folders in them that zoxide knows are still found.
- It stops at 12,000 folders.

To reach any other folder, browse to it or type its path from `~/` or `/`.

### Launching and switching

- **Lost contact with a request:** if a request's temporary directory is removed while the launcher
  waits, the launcher can't tell what happened. The session may have been created or switched to, so
  look at the running sessions before you launch again.
- **Files left by a request:** if they can't be removed, a warning says where they were, unless you
  had already closed the launcher. The result still counts.

### Worktrees

- **A bare repository elsewhere:** if a folder's `.git` file points to a bare repository outside
  it, the launcher follows it, as Git does. Branches and checkouts are then registered in that
  repository. New checkouts go into the folder you chose. If you started in an existing checkout
  instead, they go into the folder that holds the bare repository if that folder's `.git` file points
  to it, or else into the bare repository's own directory.
- **Don't move or replace a new checkout's directory while it's being created.** The launcher then
  refuses to continue, but Git can already have registered an empty directory that took its place.
  **If Git fails or is cancelled at that moment, it can delete whatever has that name.** Clean up as
  for a [leftover checkout](#leftover-checkouts).

### Clones

- **Don't move or replace a `.rex-clone-*` directory while a clone runs.** The launcher refuses the
  result, but Git may have written into the replacement. In rare cases, a private empty directory
  put in its place at the very start is taken for the launcher's own and **deleted at the end, with
  anything added to it meanwhile**.
- **On file systems where the launcher can't follow a moved directory,** a clone that fails leaves
  its files behind, and the place named for them can be out of date. Look inside before you
  [delete anything](#deleting-temporary-files).
- **Don't create the destination while a clone runs.** The launcher doesn't overwrite it, with one
  exception: an empty directory put there just as the finished clone is moved into place can be
  replaced. That can happen where macOS's rename that never replaces isn't available, because the
  file system doesn't have it or `/usr/bin/perl` doesn't work.

### Other programs in the temporary directories

**Don't put files of your own in any of the launcher's temporary directories:** they can be deleted
with them. If another program that runs as you replaces one of these directories while the launcher
uses it, an empty replacement can be removed. On file systems where the launcher can't hold on to a
directory, files in it named `payload.json`, `result.json`, `result.partial`, `stderr` or `abandoned`
can also be read, overwritten or removed.
