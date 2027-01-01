# SE/SESSION/IST

A launcher for Rex sessions: it switches to the running ones, and starts new ones in a folder with their tabs and panes arranged.

## Language

**Layout**:
A named arrangement of tabs and panes that a new session starts with. The definitions and the code call it a preset.
_Avoid_: Template; preset, on screen

**Launch origin**:
What a session was started from: a project, or a **Layout** in a folder that the user chose, under a name.
_Avoid_: Source, launch type

**Use**:
One arrival in a session: starting it, switching to it or going back to it, in the launcher or not. It counts for the session's **Launch origin** in that folder, so it outlives the session. Leaving a session isn't a use. A **Layout** has a use when it's chosen for a folder.
_Avoid_: Visit, access, hit

**Frecency**:
How much and how lately something was used, as one number: each **Use** adds to it, and it fades steadily with time.
_Avoid_: Score, popularity, recency (only how lately)
