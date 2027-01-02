# Screens and keys

How to read and operate the launcher's screens: what all lists share, home, the history, and the
sheets that show waits, messages and confirmations. The screens that ask for a folder, layout,
name, worktree, branch or repository are described in
[Starting a session in a new place](new-sessions.md).

On screen, keys are written as on a Mac's keyboard: `⌥ F` is Alt-F, `⌃ R` is Ctrl-R, and `⇧` is
Shift. The line at the bottom says what Enter does and lists other keys, as many as there's room
for.

## Lists and text fields

These keys work wherever a screen has the part that they're for: a list, a text field, or details.
[Sheets](#waiting-messages-and-confirmations) have their own keys.

| Key | Does |
|---|---|
| Type | Filter the list, or edit the text |
| ↑ ↓, Ctrl-P Ctrl-N, PgUp PgDn, wheel, click | Move the highlight |
| Enter, double-click | Do what the line at the bottom says |
| Shift-↑ Shift-↓, wheel over the details | Scroll the details, if they say there's more |
| Esc | Go back one screen. On home, close the launcher |
| Ctrl-C | Close the launcher |

Text fields have a shell's editing keys: ← → Home End, Ctrl-A and Ctrl-E, Alt-B and Alt-F,
Ctrl-W, Alt-D, Ctrl-K, and Ctrl-U, which deletes everything before the cursor. There are two
exceptions:

- On the [folder screen](new-sessions.md#folder), ← and → go through folders instead.
- On [home](#home), Alt-F opens the folder screen instead of going a word forward. In Rex on a Mac,
  Option-→ does the same there. Esc goes back to home with the filter as it was.

Closing the launcher gives the focus back to the pane that it was opened from, if that's still
there, unless a switch or the handoff to a new session has already started. It never closes a
session, with one exception: the Startup command can [close its
own](startup-command.md#when-it-closes-its-session).

### Filtering

All lists have the same filter. Only on the [folder screen](new-sessions.md#finding-a-folder), you get
similar names if it finds nothing. The filter finds what has everything that you type, literally and in
order, so `sst` doesn't find `sesessionist`:

| In a filter | Goes to | Finds | Doesn't find |
|---|---|---|---|
| A space | Anything later, even in the same word | `web log`: `web-login` | `login-web` |
| `/` | A folder further down whose name starts with what follows | `mo/bo`: `homo/fo/bo` | `homo/fo/abo` |
| `/` at the start | Any folder whose name starts with what follows | `/rex`: `rex` | `sesessionist.rex` |
| `.` | What's right after a later dot in the same name | `ses.rex`: `sesessionist.rex` | `sesessionist-rex` |

What's searched depends on the list:

- **Home and the history:** a row's full path, including the part that's shown as `~`, with its name
  (for a project, its ID) as one more folder at the end. If they don't know the path, as for a session
  that you started in another way, it's only the name.
- **[Layouts](new-sessions.md#layout) and [worktrees](new-sessions.md#worktree):** several texts for
  each row, such as a layout's name and its ID. One of them has to match the whole filter. A worktree's
  path and name are one text, as on home.
- **[Branches](new-sessions.md#branch):** the branch's name. A `/` in it divides folders, too: `f/pi`
  and `pick` both find `fix/picker`.
- **[Folders](new-sessions.md#finding-a-folder):** the path as it's shown in the list, such as
  `~/code/rex`, or `rex` if you're in `~/code`.

These rules are the same everywhere, but the folder screen
[is stricter with a `/`](new-sessions.md#finding-a-folder):

- **Without a `/`**, a filter has to end in the row's name or its folder's own name: `code` finds
  `~/code` and `vscode`, but not everything below `~/code`. `code/` does, and `code/r` finds
  `~/code/rex`.
- **A row's name that's the same as its folder's** isn't something later for a space: that's why
  `web log` doesn't find `login-web` in a folder `login-web`.
- **A `.` right after a `/`** is the dot that a name starts with, as in `/.config`.
- **Capitals never count.** Accents on Latin letters count only in a part of the filter that you type
  with one.
- **Icons aren't searched**, also those at the start of a name, unless it's a branch's or a
  folder's. All other characters are ordinary text, such as `-`, `_`, and those with a meaning in fzf's
  search: `'` `^` `$` `!` `|`.

On home and in the history, these matches come first. Where that leaves several, the next point
decides between them:

1. The row whose whole name you typed
2. On home, the running sessions, also those that you've never used
3. What you [use most and most recently](#how-much-something-was-used), whatever its group, before
   what you've never used
4. Matches where each part that you typed is at the start of a word

On home, matches that are equal in all this go by group. Otherwise they keep the order that they have
without a filter. The lists of layouts, worktrees and branches always keep their order, and the folder
screen has [an order of its own](new-sessions.md#finding-a-folder).

So on home, groups can mix. That's why there are no titles over them while there's a filter. Each
match says its group before its name instead: `running:`, `project:`, `layout:` or `recent:`. Each of
them has a soft colour of its own, the same as its group's title. If the row can't be launched, it's red.
That word isn't searched. It's left out if you chose a single group with Tab, and in a pane with fewer
than 34 columns, to leave room for the names.

What matched is marked, in the row or, for a path, in the details. Of several ways to match a filter,
it's the one with the most in the row's name, then the one at the starts of words, then the first. A
name that's too long for its row is cut at the right, even if the match is in the hidden part.

### Steps of a new session

While you start a session, the left side shows what's decided so far: `✓` done, `●` asked now, `○`
still to come. In a pane too narrow for a left side, the line at the top shows the steps up to the
current one, as far as they fit.

Click a step that's done to go back to it. If you chose the layout on home, clicking it goes back
to home. A project or an earlier launch was chosen as a whole, so its steps can't be clicked.

## Home

Without a filter, home lists these groups, each under its title, in this order:

1. **Running**: the running sessions, [most recently used first](#when-a-session-counts-as-used),
   without the one that you're in
2. **Projects**: your [projects](configuration.md#projects)
3. **Layouts**: your [layouts](configuration.md#layouts), by name
4. **Recent**: launches of a layout in a folder that you chose, most recently used first

A red `✕` marks a row that can't be launched, or a layout whose base directory is missing. A row
that can't be launched also has a `○` in place of its icon. Beside the name of a session, project
or recent launch is its folder's branch or short commit ID, or how many worktrees it has. That's
missing if there's no room, and for folders that macOS guards, such as Documents, until you go into
them or a folder inside on the folder screen.

| Key | Does |
|---|---|
| Enter | Depends on the row: see below |
| Tab, Shift-Tab | Show only the next or the previous group, or everything. The filter stays |
| Alt-F | Choose a [folder](new-sessions.md#folder) first, then a [layout](new-sessions.md#layout) |
| Alt-G | [Clone from GitHub](new-sessions.md#clone-from-github) |
| Alt-M | Open the [history](#history) |
| Ctrl-R | List the sessions and read the history, the uses and the branches again. The filter stays, and the definitions [aren't reloaded](configuration.md#definitions) |
| Esc | Close the launcher |

| Row | Enter |
|---|---|
| Running session | Switches to it |
| Project | Launches it. If its folder belongs to a bare repository, the [worktree chooser](new-sessions.md#worktree) opens first |
| Layout | Asks for a [folder](new-sessions.md#folder) to use it in |
| Recent launch | Launches the same layout in the same folder again, with the same choice of worktrees as for a project |
| A row that can't be launched | Says why. B or Enter then goes back to the list, but Esc closes the launcher |

While home or the history loads, you can filter it, but the first Enter or shortcut waits, then acts
on the row highlighted by then. After it, only Esc and Ctrl-C work until the rows are there.

### Details

The details are about the highlighted row:

| Field | Shows |
|---|---|
| **Session** | Its name, `● running` if it runs, and the ID of the session or the project if that's different |
| **Folder** | Its path, with your home directory as `~`. For a layout, its `base_dir`. If that's a symbolic link, folders in it can be shown by way of the link. If the filter matched something that this hides, the full path |
| **Layout** | The layout's name, its ID if that's different, and how many tabs and panes it has |
| **Git** | The worktree or branch, or that you'll choose a worktree after Enter |

Under them is a picture of the layout as it's defined now, even if a running session has changed:
the first tab's panes in their real proportions, and up to three other tabs. If the row can't be
launched, Git refuses its folder or the layout isn't defined any more, the reason is there instead.

The folder and layout of a running session are known only if the launcher started it. Others show
`—`.

### Size of the pane

| Columns | Shows |
|---|---|
| 112 or more | Groups, list and details side by side. On the left are also the number of rows in each group and the other ways to start, all of which you can click |
| 76 to 111 | List and details side by side. The shortcuts are at the top, where you can click them, and the group that you chose with Tab is beside the filter |
| Fewer than 76 | The same, but with the details under the list and without the picture |

The history and the screens with steps are divided in the same way. The picture is also left out if
there are too few rows for it. The launcher works down to 20
columns and 10 rows.

### When a session counts as used

A session counts as used each time you arrive in it:

- **With the launcher:** you switch to it, or start it.
- **With the [key for the last session](configuration.md#a-key-for-the-last-session).**
- **In another way,** such as Rex's sidebar, but only if you then open the launcher there, or go on to
  another session with that key. Rex doesn't tell plugins about such switches. If you go from A to B and
  on to C in the sidebar, and open the launcher in C, B stays where it was in the list.

A switch counts once Rex has accepted it, even if you've closed the launcher by then. Leaving a session
doesn't count, and neither does opening the launcher again where you last arrived.

Sessions that haven't been used in any of these ways are at the end, by name. What the launcher records
about all this is in [Files and limits](files-and-limits.md#record-of-uses).

### When a layout counts as used

A layout counts as used when you arrive in a new session that you chose it for, along with a folder:

- on home, where you choose the folder after it
- in the [list of layouts](new-sessions.md#layout), after the folder
- for a [clone](new-sessions.md#clone-from-github)

Launching a project or a recent launch doesn't count for its layout, and neither does launching again
from the history. It doesn't count either if Rex didn't accept the switch to the new session, or if
what you chose led to a session that already ran.

### How much something was used

With a filter, the order on home and in the history depends on all [uses](#when-a-session-counts-as-used),
not only on the last one. Each counts half as much after 7 days, a quarter after 14, and so on. So a
project that you use every day comes before one that you've just used for the first time. If you use
nothing for a while, the order stays as it was. Running sessions are ordered by this only among
themselves, as [they come before the rest](#filtering).

| Row | Its uses |
|---|---|
| Running session | Its own, and those of earlier ones that were started from the same project, or with the same layout, folder and name, in the same folder. So each worktree has its own |
| Running session that the launcher didn't start | Only its own |
| Project | Those of all its sessions, in all its worktrees |
| Layout | Those [that you chose it for](#when-a-layout-counts-as-used), in any folder |
| Recent launch | Those of all sessions that were started with the same layout, folder and name, in all worktrees of that folder |

- **Uses outlive the session and the launch's entry in the history.** So removing or clearing launches
  doesn't change how anything ranks.
- **At most one use an hour counts** in each folder, so flipping between two sessions doesn't lift them
  over the others. Without a filter, each switch changes their order all the same. If you use two
  worktrees of a project in the same hour, both count for the project. For a layout, it's one an hour
  in all folders together.

### Rows that home hides

- A project or recent launch is hidden while a session under **Running** that the launcher started
  has the same folder, unless Enter would offer a choice of worktrees there.
- A recent launch is hidden if its folder is a project's.

The [history](#history) lists every saved launch, also if home hides it, and says why.

## History

The history has the last 15 different launches, most recently used first, including those of
projects. With a filter, they're in [the same order as on home](#filtering), but without the groups.

If you switch to a session with the launcher, and the launcher started it, its launch goes to the top,
also if you had removed it. Arriving there with the
[key for the last session](configuration.md#a-key-for-the-last-session) or in Rex's sidebar doesn't
change the history. It only counts for [the order with a filter](#how-much-something-was-used).

Rows and details are like home's. In the details, **Kind** says whether it was a project or an ad
hoc launch, which is a layout in a folder that you chose, and why home hides it, if it does.

| Key | Does |
|---|---|
| Enter | Launch it again, with the current definitions |
| Ctrl-D | **Remove the entry at once**, without asking. The highlight then goes to the next entry, or from the last to the one before, so pressing it again removes that one |
| Ctrl-X | Clear all history, including entries that the filter hides. **Keep history** is highlighted first; choose **Clear history** to confirm |
| Ctrl-R | Refresh, as on home |
| Esc | Go back to home, as you left it |

Ctrl-D and Ctrl-X don't touch running sessions, their order on home, or what the launcher knows about
their folders and layouts. Where the history is kept is in [Files and limits](files-and-limits.md#history-file).

## Waiting, messages and confirmations

These come as a sheet over the screen that they're about, which stays visible but dimmed and takes
no keys or clicks. The sheet's buttons can be clicked and show their keys, as in `b back`. Enter
presses the button marked `↵`.

| Sheet | Keys |
|---|---|
| A wait with `esc dismiss`: for Rex, or for the checks before a launch | Esc or Ctrl-C closes the launcher. **A request that was already sent isn't cancelled**, so the session may still be created or switched to |
| A wait with `⌃ C cancel`: for Git, such as listing branches, fetching, creating a worktree or cloning | Ctrl-C stops Git, undoes [what can be undone](files-and-limits.md#limits) and closes the launcher. If a temporary clone couldn't be removed, a message says so first. Esc doesn't stop it |
| An explanation, with `esc b back` | Esc, B or Enter goes back. Ctrl-C closes the launcher |
| An error or warning | B goes back and R tries again, where offered. Enter goes back too or, if that isn't offered, closes the launcher. Esc or Ctrl-C always closes it |
| A confirmation, such as the one before clearing the history | ← → ↑ ↓, Tab Shift-Tab or Ctrl-P Ctrl-N move between the buttons, and Enter chooses. Esc goes back without choosing. Ctrl-C closes the launcher |

Text that doesn't fit says how much more there is. Scroll it with ↑ ↓ (in a confirmation, Shift-↑
Shift-↓), PgUp PgDn or the wheel.

A wait shows its sheet after half a second, or at once when it clones, fetches or looks up a new
branch. The spinner doesn't show how far the work has got.

You can type ahead during a wait: text goes into the next screen's text field, and ↑ ↓ move its
highlight. If a sheet comes next, they're dropped. Enter, Esc and other keys that could choose or
leave something are always dropped, with whatever you type after them, so nothing is chosen before
you've seen it.

What to do about a particular message is in [Troubleshooting](troubleshooting.md), and after a
failed launch or switch in
[Launching and switching](troubleshooting.md#launching-and-switching).
