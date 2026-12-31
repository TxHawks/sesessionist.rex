// Shared types. Only the coordinator changes this file.

export type ProjectOrigin = { kind: "project"; project_id: string }
export type AdhocOrigin = { kind: "adhoc"; preset_id: string; source_dir: string; base_name: string }
export type Origin = ProjectOrigin | AdhocOrigin
export interface Association { root: string; preset_id: string; origin: Origin }
export interface StateDoc { version: 1; entries: Origin[]; sessions: Record<string, Association> }
export type StateStatus = "absent" | "valid" | "damaged" | "unreadable"
export interface StateRead { status: StateStatus; doc: StateDoc; path: string; error?: string }

export type LayoutLeaf = { label?: string }
export type LayoutSplit = { split: "rows" | "columns"; ratio?: number; first: LayoutNode; second: LayoutNode }
export type LayoutNode = LayoutLeaf | LayoutSplit
export interface Tab { label?: string; layout: LayoutNode }
export interface Preset { label?: string; base_dir?: string; tabs: Tab[] }
export interface Project { preset: string; name: string; root: string }
export interface Definitions {
  version: 1
  presets: Record<string, Preset>
  projects: Record<string, Project>
  project_order?: string[]          // present only for the list form (A23/A24)
}
export interface RunningSession { session_id: string; label: string }
export interface RunResult { code: number; stdout: string; stderr: string }
