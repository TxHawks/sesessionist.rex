// What a folder is, at a glance: from its files alone, because it's asked for every folder in view. No process is started.
import { isAbsolute, join } from "node:path"
import { stripVTControlCharacters } from "node:util"
import { sanitize } from "../catalog/text.ts"
import { isDirectory, isThere } from "./disk.ts"
import type { Disk, Listing } from "./disk.ts"
import { safe } from "./names.ts"

/**
 * What Git's files say about a folder. `container` is one whose .git file leads to a bare repository, as Clone repo makes.
 */
export interface Git {
  kind: "repository" | "worktree" | "container"
  /** Safe to draw: the branch, the start of a detached commit, "3 worktrees", or "" if the files don't say. */
  label: string
}

/** A language or tool, with its Nerd Font icon and the hue (0–360) of its colour. */
export interface Kind { name: string; glyph: string; hue: number }

export interface Glance {
  /** Names in it, safe to draw, hidden ones last. */
  folders: string[]
  files: readonly string[]
  /** There's so much in it that these aren't all. */
  more?: true
  kind?: Kind
  git?: Git
  /** macOS asks the user before this is read, so nothing is known about it until they open it. */
  guarded?: true
}

const KINDS: readonly (readonly [file: string, name: string, glyph: string, hue: number])[] = [
  ["Cargo.toml", "Rust", "\u{e7a8}", 45], ["go.mod", "Go", "\u{e627}", 210], ["Package.swift", "Swift", "\u{e755}", 35],
  ["pyproject.toml", "Python", "\u{e73c}", 95], ["requirements.txt", "Python", "\u{e73c}", 95],
  ["tsconfig.json", "TypeScript", "\u{e628}", 250], ["package.json", "Node", "\u{e718}", 145],
  ["build.gradle", "Gradle", "\u{e738}", 160], ["build.gradle.kts", "Kotlin", "\u{e634}", 310],
  ["init.lua", "Lua", "\u{e620}", 270], ["Gemfile", "Ruby", "\u{e739}", 20], ["Dockerfile", "Docker", "\u{e7b0}", 230],
  ["index.html", "HTML", "\u{e736}", 40],
]
const README_CHARACTERS = 3000
const README_LINES = 8

export function createGlances(disk: Disk) {
  const repositories = new Map<string, Git | undefined>()
  const glances = new Map<string, { listing: Listing; glance: Glance }>()
  let opened = 0

  /** Something found nothing while a folder it leads to was guarded, perhaps. */
  function forgetGuarded(): void {
    if (opened === disk.opened) return
    opened = disk.opened
    repositories.clear()
    glances.clear()
  }

  function git(path: string): Git | undefined {
    forgetGuarded()
    if (!repositories.has(path)) repositories.set(path, readGit(disk, path))
    return repositories.get(path)
  }

  return {
    git,

    glance(path: string): Glance {
      if (disk.closed(path)) return { folders: [], files: [], guarded: true }
      forgetGuarded()
      const listing = disk.glimpse(path)
      const before = glances.get(path)
      if (before?.listing === listing) return before.glance
      const state = git(path)
      // A container is a project of whatever its first checkout is.
      const checkout = state?.kind === "container" ? listing.folders.find((folder) => isThere(join(folder.path, ".git"))) : undefined
      const files = new Set((checkout ? disk.glimpse(checkout.path) : listing).files)
      const [, name, glyph, hue] = KINDS.find(([file]) => files.has(file)) ?? []
      const glance: Glance = {
        folders: listing.folders.map((folder) => folder.name.shown), files: listing.files, ...(listing.more && { more: true }),
        ...(name !== undefined && { kind: { name, glyph: glyph!, hue: hue! } }), ...(state !== undefined && { git: state }),
      }
      glances.set(path, { listing, glance })
      return glance
    },

    readme(path: string): string[] {
      const name = disk.glimpse(path).files.find((file) => /^readme(\.md)?$/i.test(file))
      const text = name === undefined ? undefined : disk.read(join(path, name), README_CHARACTERS * 4)
      if (text === undefined || text.includes("\0")) return []
      return stripVTControlCharacters(Array.from(text).slice(0, README_CHARACTERS).join("")).replace(/\p{Bidi_Control}/gu, "").split(/\r?\n/)
        .map((line) => sanitize(line.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/<[^>]*>|\[([^\]]*)\]\([^)]*\)|[`*_]/g, "$1")).trim())
        .filter((line) => line !== "" && !/^[-=|:\s]+$/.test(line) && !line.startsWith("["))
        .slice(0, README_LINES)
    },
  }
}

function readGit(disk: Disk, path: string): Git | undefined {
  const dotGit = join(path, ".git")
  if (disk.closed(path) || disk.closed(dotGit)) return undefined
  if (isDirectory(dotGit)) return checkout(disk, "repository", dotGit)
  const link = /^gitdir: *([^\r\n]+)/.exec(disk.read(dotGit, 8192) ?? "")?.[1]
  if (link === undefined) return undefined
  const gitDir = isAbsolute(link) ? link : join(path, link)
  if (disk.closed(gitDir)) return undefined
  if (disk.read(join(gitDir, "commondir"), 1) !== undefined) return checkout(disk, "worktree", gitDir)
  const repository = checkout(disk, "repository", gitDir) // or a submodule, or a repository kept elsewhere
  // The setting moves to the second file once a worktree has settings of its own.
  if (!repository || !["config", "config.worktree"].some((file) => saysBare(disk.read(join(gitDir, file), 65_536) ?? ""))) return repository
  const { length } = disk.glimpse(join(gitDir, "worktrees")).folders
  return { kind: "container", label: `${length} worktree${length === 1 ? "" : "s"}` }
}

/** Whether Git's settings have `core.bare`, in any of the ways to write that. */
function saysBare(config: string): boolean {
  let bare = false
  let section = ""
  for (const line of config.split(/\r?\n/)) {
    const [, name, setting] = /^\s*(?:\[\s*([^\]]*?)\s*\])?(.*)$/s.exec(line)!
    if (name !== undefined) section = name.toLowerCase()
    const [is, value = "true"] = /^\s*bare\s*(?:=\s*"?([^\s"#;]*)"?\s*)?(?:[#;].*)?$/i.exec(setting!) ?? []
    if (section === "core" && is !== undefined) bare = /^(true|yes|on|1)$/i.test(value)
  }
  return bare
}

function checkout(disk: Disk, kind: Git["kind"], gitDir: string): Git | undefined {
  const head = disk.read(join(gitDir, "HEAD"), 4096)?.trim() ?? ""
  const [, ref] = /^ref: *(?:refs\/heads\/|refs\/)?(.+)$/.exec(head) ?? []
  // In a repository that keeps its branches in a table, HEAD's file always says this.
  if (ref !== undefined) return { kind, label: ref === ".invalid" ? "" : safe(ref) }
  return /^[0-9a-f]{40,64}$/.test(head) ? { kind, label: head.slice(0, 7) } : undefined
}
