/**
 * Mutable Per-Org & Per-User Workspace Mod Engine
 *
 * Layered resolution: Built-in defaults -> Org mods -> User mods.
 * Persists natively to Hanzo Cloud Go KV (`/v1/kv/team/org-mods`, `/v1/kv/team/user-mods`)
 * with instant localStorage mirror and live CSS custom property injection.
 *
 * Exposes `window.__hanzoMods` so both humans and autonomous AI agents can
 * inspect, hot-rod, and recursively improve workspace UI, tokens, and `+`
 * Spotlight actions at runtime without rebuilding.
 */
import { useSyncExternalStore } from 'react'

import { v1 } from '../data/api.ts'
import { call } from '../data/http.ts'
import type { StudioFileKind } from '../workspaces/studioStore.ts'

export type ModScope = 'org' | 'user'
export type CustomCreateKind = 'doc' | 'prompt' | 'studio' | 'url' | 'routine'

export interface CustomCreateMod {
  id: string
  label: string
  description: string
  badge?: string
  kind: CustomCreateKind
  template?: string
  studioKind?: StudioFileKind
  targetUrl?: string
  scope: ModScope
  updatedAt: number
}

export interface WorkspaceModLayer {
  homeHeading?: string
  composerPlaceholder?: string
  themeVars?: Record<string, string>
  hiddenCreateIds?: string[]
  createMods?: CustomCreateMod[]
}

export interface ResolvedWorkspaceMods {
  org: WorkspaceModLayer
  user: WorkspaceModLayer
  homeHeading: string
  composerPlaceholder: string
  themeVars: Record<string, string>
  hiddenCreateIds: Set<string>
  createMods: CustomCreateMod[]
  appliedKeys: string[]
}

const DEFAULT_HEADING = 'What should we work on?'
const DEFAULT_PLACEHOLDER = 'Type @ to mention bots, people, or channels, / for skills…'
const STORAGE_ORG = 'hanzo.team.mods.org.v1'
const STORAGE_USER = 'hanzo.team.mods.user.v1'

function safeReadLayer(key: string): WorkspaceModLayer {
  try {
    if (typeof window === 'undefined') return {}
    const raw = window.localStorage.getItem(key)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as WorkspaceModLayer
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function safeWriteLayer(key: string, layer: WorkspaceModLayer) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, JSON.stringify(layer))
    }
  } catch {
    /* ignore storage errors */
  }
}

function mergeLayers(org: WorkspaceModLayer, user: WorkspaceModLayer, appliedKeys: string[]): ResolvedWorkspaceMods {
  const themeVars: Record<string, string> = {
    ...(org.themeVars ?? {}),
    ...(user.themeVars ?? {}),
  }
  const hiddenCreateIds = new Set<string>([
    ...(org.hiddenCreateIds ?? []),
    ...(user.hiddenCreateIds ?? []),
  ])
  const byId = new Map<string, CustomCreateMod>()
  for (const item of org.createMods ?? []) byId.set(item.id, { ...item, scope: 'org' })
  for (const item of user.createMods ?? []) byId.set(item.id, { ...item, scope: 'user' })

  return {
    org,
    user,
    homeHeading: user.homeHeading?.trim() || org.homeHeading?.trim() || DEFAULT_HEADING,
    composerPlaceholder: user.composerPlaceholder?.trim() || org.composerPlaceholder?.trim() || DEFAULT_PLACEHOLDER,
    themeVars,
    hiddenCreateIds,
    createMods: Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt),
    appliedKeys,
  }
}

function applyThemeVarsToDom(vars: Record<string, string>, prevKeys: string[]): string[] {
  if (typeof document === 'undefined') return []
  const root = document.documentElement
  const nextKeys = Object.keys(vars).filter((k) => k.startsWith('--'))
  const nextSet = new Set(nextKeys)
  for (const oldKey of prevKeys) {
    if (!nextSet.has(oldKey)) root.style.removeProperty(oldKey)
  }
  for (const key of nextKeys) {
    const val = vars[key]?.trim()
    if (val) root.style.setProperty(key, val)
    else root.style.removeProperty(key)
  }
  return nextKeys
}

let hydrated = false
let state: ResolvedWorkspaceMods = (() => {
  const org = safeReadLayer(STORAGE_ORG)
  const user = safeReadLayer(STORAGE_USER)
  const merged = mergeLayers(org, user, [])
  const applied = applyThemeVarsToDom(merged.themeVars, [])
  return { ...merged, appliedKeys: applied }
})()

const listeners = new Set<() => void>()
function emit() {
  for (const fn of listeners) fn()
}

function commitLayers(org: WorkspaceModLayer, user: WorkspaceModLayer) {
  safeWriteLayer(STORAGE_ORG, org)
  safeWriteLayer(STORAGE_USER, user)
  const merged = mergeLayers(org, user, state.appliedKeys)
  const applied = applyThemeVarsToDom(merged.themeVars, state.appliedKeys)
  state = { ...merged, appliedKeys: applied }
  emit()
}

async function persistScopeToKv(scope: ModScope, layer: WorkspaceModLayer) {
  try {
    await call(v1(`/v1/kv/team/${scope}-mods`), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: layer }),
    })
  } catch {
    /* non-fatal when offline */
  }
}

async function readScopeFromKv(scope: ModScope): Promise<WorkspaceModLayer | null> {
  try {
    const raw = (await call(v1(`/v1/kv/team/${scope}-mods`), {
      headers: { Accept: 'application/json' },
    })) as { value?: unknown } | WorkspaceModLayer | null
    if (!raw) return null
    const val = 'value' in raw ? raw.value : raw
    const parsed = typeof val === 'string' ? JSON.parse(val) : val
    return parsed && typeof parsed === 'object' ? (parsed as WorkspaceModLayer) : null
  } catch {
    return null
  }
}

export async function hydrateWorkspaceMods(force = false) {
  if (hydrated && !force) return
  hydrated = true
  const [orgRemote, userRemote] = await Promise.all([readScopeFromKv('org'), readScopeFromKv('user')])
  if (!orgRemote && !userRemote) return
  commitLayers(orgRemote ?? state.org, userRemote ?? state.user)
}

export function patchWorkspaceMods(scope: ModScope, patch: Partial<WorkspaceModLayer>) {
  const current = scope === 'org' ? state.org : state.user
  const next: WorkspaceModLayer = {
    ...current,
    ...patch,
    themeVars: patch.themeVars !== undefined ? patch.themeVars : current.themeVars,
    createMods: patch.createMods !== undefined ? patch.createMods : current.createMods,
    hiddenCreateIds: patch.hiddenCreateIds !== undefined ? patch.hiddenCreateIds : current.hiddenCreateIds,
  }
  const nextOrg = scope === 'org' ? next : state.org
  const nextUser = scope === 'user' ? next : state.user
  commitLayers(nextOrg, nextUser)
  void persistScopeToKv(scope, next)
}

export function upsertCreateMod(
  scope: ModScope,
  input: Omit<CustomCreateMod, 'id' | 'scope' | 'updatedAt'> & { id?: string },
): CustomCreateMod {
  const item: CustomCreateMod = {
    id: input.id || `mod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    label: input.label.trim() || 'Custom Action',
    description: input.description.trim() || 'Custom workspace action',
    badge: input.badge?.trim() || `${scope === 'org' ? 'Org' : 'User'} mod · ${input.kind}`,
    kind: input.kind,
    template: input.template,
    studioKind: input.studioKind,
    targetUrl: input.targetUrl,
    scope,
    updatedAt: Date.now(),
  }
  const current = scope === 'org' ? state.org : state.user
  const prev = current.createMods ?? []
  const nextList = [item, ...prev.filter((x) => x.id !== item.id)]
  patchWorkspaceMods(scope, { createMods: nextList })
  return item
}

export function removeCreateMod(scope: ModScope, id: string) {
  const current = scope === 'org' ? state.org : state.user
  const nextList = (current.createMods ?? []).filter((x) => x.id !== id)
  patchWorkspaceMods(scope, { createMods: nextList })
}

export function setModThemeVar(scope: ModScope, cssVar: string, value: string) {
  const cleanKey = cssVar.trim().startsWith('--') ? cssVar.trim() : `--${cssVar.trim()}`
  const current = scope === 'org' ? state.org : state.user
  const nextVars = { ...(current.themeVars ?? {}) }
  if (value.trim()) nextVars[cleanKey] = value.trim()
  else delete nextVars[cleanKey]
  patchWorkspaceMods(scope, { themeVars: nextVars })
}

export function resetWorkspaceMods(scope: ModScope) {
  if (scope === 'org') commitLayers({}, state.user)
  else commitLayers(state.org, {})
  void persistScopeToKv(scope, {})
}

export function getWorkspaceMods(): ResolvedWorkspaceMods {
  return state
}

export function useWorkspaceMods(): ResolvedWorkspaceMods {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
    () => state,
  )
}

/** Expose runtime hot-rod API on `window.__hanzoMods` for users & autonomous agents. */
export function registerGlobalModApi() {
  if (typeof window === 'undefined') return
  const api = {
    get: getWorkspaceMods,
    patch: patchWorkspaceMods,
    addCreateAction: upsertCreateMod,
    removeCreateAction: removeCreateMod,
    setThemeVar: setModThemeVar,
    reset: resetWorkspaceMods,
    hydrate: () => hydrateWorkspaceMods(true),
  }
  ;(window as unknown as Record<string, unknown>).__hanzoMods = api
}
