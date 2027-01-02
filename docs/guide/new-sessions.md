# Starting a session in a new place

A new session needs a folder, a layout and a name, and in some Git repositories a worktree. What
you're asked for, and in which order, depends on where you start on
[home](screens-and-keys.md#home):

| On home | Steps |
|---|---|
| Enter on a layout | [Folder](#folder) → [Name](#name) → [Worktree](#worktree), if the folder belongs to a bare repository |
| Alt-Z | [Folder](#folder) → [Layout](#layout) → [Name](#name) → [Worktree](#worktree), if the folder belongs to a bare repository |
| Alt-G | [Repository, layout and name](#clone-from-github) on one form → [Folder](#where-the-clone-goes) to clone into → [Branch](#choosing-a-branch), if it had to be cloned |
| Enter on a project or a recent launch | [Worktree](#worktree), if the folder belongs to a bare repository |

After the last step the session starts, or you switch to the one that already runs in the worktree
you chose.

Esc or a click on an earlier step [goes back](screens-and-keys.md#steps-of-a-new-session). The
folder, layout and name are as you left them, but check the highlight before you press Enter: a list
can have lost its filter or be on another row. If you go all the way back to home, Enter on the same
layout, or Alt-Z again, opens the folder screen as you left it, until you choose something else on
home or in the history. Clone from GitHub starts over each time you open it with Alt-G.

The tables of keys below have only what's special to a screen. The rest is in
[Lists and text fields](screens-and-keys.md#lists-and-text-fields).

## Folder

Choose the folder to start in by going through folders or by typing. The screen opens at the
layout's `base_dir`, or after Alt-Z, at that of the layout with the ID `code`. If there's no such
layout or it has no `base_dir`, the screen opens in your home directory.

| Key | Does |
|---|---|
| Enter | Go on with the highlighted folder, or create the new one and go on with it. If nothing is typed and the folder has none to highlight, go on with the folder itself |
| → | Go into the highlighted folder |
| ← | Go out to the parent folder. If something is typed, clear it instead |
| Backspace | If nothing is typed, go out to the parent folder |
| Tab | Write out what's typed: `ai-/gg/oo` goes into `ai-foo/gogo/ohoh`, and typing goes on from there |
| Alt-N | Create the new folder, wherever the highlight is, and go on with it |
| Alt-P, Alt-Shift-P | Go to the next or the previous [place](#going-through-folders), or home if you're at none |
| Alt-. | Show or hide hidden folders |
| Alt-G | [Clone from GitHub](#clone-from-github) with this layout. Only if you started from a layout on home |

To choose the folder you're in when it has folders of its own, clear what's typed, then press ←
and Enter: going out leaves it highlighted. This doesn't work for `/`.

### Going through folders

The columns show the folders beside the one you're in, what's in it, and a preview of the
highlighted one: its Git branch or number of worktrees, its language, its contents and the
start of its README. Click a folder in the first column, a place on the left or a part of the path
at the top to go there. Click a folder in the preview to highlight it.

The **places** are your home directory, the layouts' base directories and the folders you use
most, according to zoxide. They're listed on the left in a pane of at least 112 columns; Alt-P
works at any size. In a pane of fewer than 76 columns, the first column goes too, and the
preview is a few facts under the list.

The folder screen doesn't look into Desktop, Documents, Downloads, Library, Movies, Music and
Pictures in your home directory until you go into them or a folder inside, because macOS may ask for
your permission then.

### Finding a folder

Type to find folders in the one you're in and, under **Elsewhere**, in other places. Folders
from here come first, unless the text fits much better elsewhere. In each of the two groups, what fits
best comes first, such as a whole name before the start of one. Elsewhere and for a path, folders that
you use often come higher, too. What matched is underlined.

- **Bits of a path work**, by the rules of [every list's filter](screens-and-keys.md#filtering): `v/fe`
  finds `vex/fe`, and `web log` finds `web-login`. But on this screen:
  - With a `/` in the text, each part has to be at the start of a word: `ha/sr` finds `harvest/src` and
    `my-harvest/src`, but not `support-jonathan/src`. Without one, `script` still finds `typescript`.
  - The text always has to end in the folder's own name, also with a `/` in it: `ha/sr` finds
    `harvest/src`, but not all the folders below that.
  - With a `/` at the end, it finds a folder and what's directly in it: `v/` finds `vex` and `vex/fe`.
- **If nothing fits by these rules**, wherever it's looked for, you get folders that are only similar.
  Their titles say so, such as **Similar elsewhere**. In these, each part of the text can be any bit of a
  name, or its first letter and some later ones in order: `ai-/gg/oo` finds `ai-foo/gogo/ohoh`. So you can
  still find a folder that you hardly remember. They're shown only once the search is done.
- **`~/`, `/` and `../` start from there:** your home directory, the top of the disk, or the
  parent folder. `~` is expanded, but `${HOME}` is taken literally.
- **A folder's whole name and a slash** go into it at once.
- **A dot first** finds hidden folders, too.

**Elsewhere** covers the folders zoxide knows, the layouts' base directories, and some levels below
both.
[Finding folders](files-and-limits.md#finding-folders) has how deep it looks and what it leaves
out. To reach any other folder, go there, or type its path from `~/` or `/`. The search goes on
while you type, and says `still looking…` until it's done.

If zoxide is missing, fails or knows no folders, a line at the bottom says so. The projects'
folders then take the place of zoxide's.

### Creating a folder

While you type, the line above the results says which folder you could create, such as
`Create ~/code/vex/new`, or why there's none. Alt-N creates it at once. Enter does so only if that
line is highlighted, which it is from the start when no existing folder is likelier meant. One that fits
by [the filter's rules](#finding-a-folder) always is, but one that's only similar may not be. If only
similar ones were found so far, nothing is highlighted until the search is done.

Only the last part of a path can be new. The folders before it must exist, but you can type
them short: `v/new` can create `new` in `vex`. Check the path on the Create line first, as another
folder may fit what you typed.

The folder is created as soon as you choose it, before the next step. Going back or cancelling
doesn't remove it.

## Layout

After Alt-Z, choose one of your [layouts](configuration.md#layouts), listed with their numbers of
tabs and panes. Type to [filter](screens-and-keys.md#filtering) them by name or by ID. The details
show the session you'd get.

Without any layouts, Alt-Z only explains that a folder alone can't launch a session.

## Name

This is the session's name. It starts as the folder's name (for a symbolic link, the name of the
folder it leads to), and starts over if you go back and choose another folder. Enter starts the
session, or opens the [worktree chooser](#worktree) if the folder belongs to a bare repository.

A name has 1 to 128 characters, not counting spaces around it. No running session may have the
same one, and capitals make no difference.

If you choose a worktree next, the name of its folder is added: `api` becomes `api · main`. So
`api` itself may then be in use, but `api · main` may not, and the 128 characters include the
addition.

As you type, the launcher shows `✓ free` or what's wrong with the name. That goes by the
sessions that home listed; the launch checks again.

## Worktree

In the worktree chooser, you choose one of a repository's worktrees or create one. It opens when
the folder you're launching in is one of these:

- a bare repository
- its container, a folder whose `.git` file points to the bare repository
- a worktree of a bare repository, or a folder inside one

Any other folder launches directly, including an ordinary clone. Git, and some of the launcher's
messages, call a worktree's folder a *checkout*.

| Row | What Enter does |
|---|---|
| A worktree, with its branch | Starts the session there |
| A worktree with `●` | Switches to the session that runs there |
| A worktree with a red `✕` | Explains why it can't be used, as the details do |
| **Create worktree…** | Opens the [branch list](#branch) |
| **Open this folder directly** | Starts the session in the folder you chose, without a worktree and with nothing added to its name. It's only there if the repository has no worktrees yet; the row above it is then **Create first worktree…** |

`●` marks only sessions that SE/SESSION/IST started in that same folder. It doesn't recognise a
session that you made in another way, and leaves out the session you're in. If several run there,
the worktree has a `✕`: switch to one of them from home.

If you started in a subfolder of a worktree, the session starts in the same subfolder of the
worktree you choose. A worktree without that subfolder can't be used.

The [filter](screens-and-keys.md#filtering) searches these texts of a worktree:

- its path and name
- its Git state: `branch` and the branch's name, or `detached`, and notes such as `locked`
- what Enter does: `launch`, `switch` or `unavailable`. A match in this isn't marked

It finds the other two rows by what they say.

Listing worktrees and branches needs Git 2.36 or later. Without Git, the launcher can't start a
session in any folder that belongs to a Git repository, even an ordinary clone.

## Branch

**Create worktree…** lists the repository's local branches: the default branch first, then the
others, latest commit first, each with that commit's age. The icon is a folder if the branch has a
worktree, and a branch if it has none. It doesn't fetch, so a branch that only `origin` has isn't
listed. To use one, [type its exact name](#a-new-branch-or-one-from-origin). Type to
[filter](screens-and-keys.md#filtering) the branches by name.

Enter on a listed branch does one of these, and the line at the bottom says which:

- If the branch has a worktree, the session starts there, or you switch to the session that
  already runs there (`●`).
- If it has none, a worktree is created at once and the session starts in it. The branch is
  used as it is, even if `origin` has newer commits.
- If the branch can't be used (`✕`), you're told why.

### A new branch, or one from origin

Type the branch's exact name. If no local branch has that name, the first row is the name with a
`+`. If an existing branch has the whole text in its name, whatever the capitals, the highlight is
on that branch, so move it to the `+` row. Text with a space in it only filters, as long as it
finds something. You can also choose **Enter branch name…**, the last row while the filter is
empty. It takes a local branch's name, too, and shows what Enter does with it.

For a new name, the launcher asks `origin` about it, and shows the branch, the commit it starts
from and the worktree's folder. Enter creates the branch and its worktree, and starts the session.
Esc goes back to the name. If `origin` has the branch, its commits have been fetched by then.

| Situation | The new branch starts from | Tracks `origin` |
|---|---|---|
| `origin` has a branch of that name | That branch's current commit | Yes |
| `origin` doesn't have it, or there is no `origin` | The commit checked out in the worktree you started in. If you started in the bare repository or its container, the default branch | No |

"The worktree you started in" is the one that contains the folder you launched from, not the
highlighted row of the worktree chooser. Its uncommitted changes aren't carried over.

If the repository isn't set up to fetch this branch, the details say that `@{upstream}` may not
resolve. The new branch still pulls from `origin`.

### When origin can't be reached

Only a name that isn't listed needs a connection. The launcher waits up to 10 seconds for `origin`
to look up the name, and up to 10 more to fetch the branch. If either fails, you can choose
**Retry** or **Continue offline**. The same happens if SSH or Git would have to ask for a
passphrase or a password, or about an unknown host: the launcher never lets them prompt.

**Continue offline** starts the branch from the repository's saved copy of `origin`'s branch,
marked `(last fetched)`, and tracks `origin`. If the launcher finds no such copy, it creates a
branch as if `origin` didn't have it. A branch of that name may still exist there.

### Where the new worktree goes

New worktrees go into the container, beside the bare repository. If there's no container, they go
into the bare repository's own folder. If the two are in different places, see
[Worktrees](files-and-limits.md#worktrees).

The folder is named after the branch, with each `/` replaced by `-`: `feature/login` becomes
`feature-login`. If that name is taken or reserved for Git, you're asked for another. The branch
keeps its name.

If you started in a subfolder that the branch doesn't have, nothing is created and you return to
the worktree chooser.

### What isn't done

- The launcher never pushes, resets or deletes a branch.
- Git hooks don't run, so a `post-checkout` hook that sets up a worktree has no effect here.
- External filters, such as Git LFS, don't run. If a file needs one that's set up in Git, creation
  fails. If Git LFS isn't set up, you get its pointer files instead of the real ones.

A creation that fails or is cancelled can leave the new branch and an incomplete worktree behind.
See [Leftover checkouts](files-and-limits.md#leftover-checkouts) before you remove anything.

## Clone from GitHub

Alt-G on home, or on the [folder screen](#folder) if you chose a layout first, clones a GitHub.com
repository and starts a session in it. You fill in one form, choose where the clone goes, and then
choose a branch. Each branch you open gets a folder of its own, a worktree.

The launcher gives Git the SSH address (`git@github.com:OWNER/REPO.git`), also if you enter an
HTTPS one. It can't ask for a passphrase or whether to trust a host, so SSH access to GitHub must
work without questions, unless your Git configuration rewrites that address.
[SSH setup for GitHub](troubleshooting.md#ssh-setup-for-github) has how to test that.

### The form

| Field | What to enter |
|---|---|
| **Repository** | `owner/repo`, or the repository's HTTPS or SSH address at GitHub.com. The field shows `github.com/` itself, so a pasted address loses that part |
| **Layout** | The layout you came from is chosen already. Otherwise it's the one with the ID `code`, or else the first. The form needs at least one layout |
| **Session name** | The repository's name, unless you type another. Empty the field to get that name back. The rules are those under [Name](#name) |

A new clone's session also gets the worktree's name, so it's no problem if a running session
has the name in the form. It is one if you use a repository that's
[already there](#where-the-clone-goes).

| Key | Does |
|---|---|
| Tab, ↓ / Shift-Tab, ↑ | Go to the next / previous field. A click goes to any field |
| ← →, or a layout's first letters | On **Layout**: choose another one |
| Enter | Go on to the folder. If a field isn't right yet, go to that field and say why |

### Where the clone goes

The [folder screen](#folder) opens at `~/code`, even if that doesn't exist yet, and suggests
**Clone into ~/code/REPO**, or the folder of that name if there is one. Nothing is contacted or
created until you choose a folder here. If you go back and change the repository, this choice
starts over.

- To clone into another folder, go to it or find it, and press Enter. The clone goes into
  `FOLDER/REPO`.
- To give the clone's own folder another name, type it and press Alt-N. As when
  [creating a folder](#creating-a-folder), only the last part of a typed path can be new.
- A folder marked `already there` has the repository's name, whatever the capitals, or you've just
  used it for this repository. Enter then goes on with that folder itself, and only then checks
  what's in it.

What happens next depends on what's at that place:

| At the destination | Result |
|---|---|
| Nothing | The repository is cloned there. Ctrl-C cancels |
| This repository, as a bare clone | **Use this folder** starts the session in that folder itself, without fetching. For one of its branches, [open it from home](#working-in-the-clone) instead |
| Anything else, also an ordinary clone of this repository | It's refused and left as it is. So is anything that appears there while cloning, with [one rare exception](files-and-limits.md#clones) |

### Choosing a branch

After cloning, the launcher fetches the branches from `origin`, for up to 10 seconds, and lists
them in the same order as [other branch lists](#branch). Enter creates the branch's worktree and
starts the session there. You can't type a new branch's name here.

If there's only one usable branch and nothing to warn about, it's taken without asking. If the
fetch fails, as it does with a Git older than 2.41, a line says so and the list shows the branches
known so far, even if there's only one.

### Working in the clone

The clone is a bare repository, which has no files checked out itself, with the worktrees
beside it. After opening the branches `main` and `feature/login` of `owner/app`:

```text
~/code/app/
├── .bare/            the repository: all commits and branches
├── .git              a file that points Git to .bare
├── main/             worktree of the branch main
└── feature-login/    worktree of the branch feature/login
```

Work inside the worktrees; `git status` and the like fail in `~/code/app` itself. Commits and
fetched branches are shared by all worktrees, while each has its own files and uncommitted
changes.

- **Open another branch:** press Alt-Z on home and choose `~/code/app`. The
  [worktree chooser](#worktree) lists the worktrees and can create one for an existing or a new
  [branch](#branch).
- **Pull and push:** the branches that came with the clone have no upstream, so with Git's default
  settings, a plain `git pull` or `git push` stops with an error. Set the upstream once per branch,
  in its worktree:

  ```sh
  git fetch
  git branch --set-upstream-to=origin/feature/login
  ```

  A branch that the launcher created from one at `origin` has its upstream already, unless creating
  its worktree failed.
- **Branches you haven't opened yet** stay at the commit they had when you cloned, also after
  `git fetch`. Pull after opening one.
- **Remove a worktree** that you've finished with: follow the steps under
  [Leftover checkouts](files-and-limits.md#leftover-checkouts), with `~/code/app` as the repository
  and `~/code/app/feature-login` as the checkout, both written as absolute paths. **Don't skip the
  check for work: `git worktree remove` deletes the whole folder.** Even without `--force`, that
  includes files that Git ignores, such as `.env`, and it can include changes that your Git settings
  hide.

### Cancelled and failed clones

If cloning fails, a message says why, and the launcher closes after it. An unfinished clone is
removed. A finished clone, its worktrees and any parent folder made for it stay on disk, also
if you go back or cancel.

While cloning, the files are in a temporary `.rex-clone-…` folder beside the destination, which can
stay behind. **Before you delete one, see [Files](files-and-limits.md#files).**

The disk that you clone to must report Unix owners and modes. If a new folder there isn't reported
as yours with mode 0700 (an inherited setgid bit is fine), as on some external or network disks,
nothing can be cloned there, and each attempt leaves an empty `.rex-clone-…` folder.
