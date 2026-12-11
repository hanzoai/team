/**
 * Browser-style workspace tab strip store.
 *
 * Mirrors a native multi-tab browser bar (`< >` `[Home ×]` `[# engineering ×]` `+`)
 * across both web and Tauri desktop. Persists open tabs in sessionStorage.
 */
import { useSyncExternalStore } from 'react'

export type TabIconKind =
  | 'home'
  | 'inbox'
  | 'activity'
  | 'briefing'
  | 'schedule'
  | 'mail'
  | 'chat'
  | 'tasks'
  | 'docs'
  | 'database'
  | 'calendar'
  | 'agents'
  | 'calls'
  | 'office'
  | 'crm'
  | 'canvas'
  | 'studio'
  | 'memory'
  | 'people'
  | 'ai'

export interface WorkspaceTab {
  id: string
  path: string
  title: string
  icon: TabIconKind
}

const STORAGE_KEY = 'hanzo.team.tabs.v1'

interface TabsState {
  tabs: WorkspaceTab[]
  activeId: string
}

const listeners = new Set<() => void>()

function emit() {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    }
  } catch {
    /* ignore storage errors */
  }
  for (const fn of listeners) fn()
}

export function describeRouteTab(pathname: string): { title: string; icon: TabIconKind } {
  const p = pathname || '/home'
  if (p === '/' || p === '/home' || p.startsWith('/home/')) return { title: 'Home', icon: 'home' }
  if (p.startsWith('/inbox')) return { title: 'Inbox', icon: 'inbox' }
  if (p.startsWith('/activity')) return { title: 'Activity', icon: 'activity' }
  if (p.startsWith('/briefing')) return { title: 'Briefing', icon: 'briefing' }
  if (p.startsWith('/schedule')) return { title: 'Schedule', icon: 'schedule' }
  if (p.startsWith('/sessions')) return { title: 'Sessions', icon: 'chat' }
  if (p.startsWith('/mail')) return { title: 'Mail', icon: 'mail' }
  if (p.startsWith('/chat') || p.startsWith('/threads')) return { title: p.startsWith('/threads') ? 'Threads' : 'Chat', icon: 'chat' }
  if (p.startsWith('/issues') || p.startsWith('/mine') || p.startsWith('/projects') || p.startsWith('/files')) {
    if (p.startsWith('/mine')) return { title: 'My tasks', icon: 'tasks' }
    if (p.startsWith('/projects')) return { title: 'Projects', icon: 'tasks' }
    if (p.startsWith('/files')) return { title: 'Files', icon: 'docs' }
    return { title: 'Tasks', icon: 'tasks' }
  }
  if (p.startsWith('/spaces') || p.startsWith('/docs')) return { title: 'Docs', icon: 'docs' }
  if (p.startsWith('/canvas')) return { title: 'Canvas', icon: 'canvas' }
  if (p.startsWith('/databases')) return { title: 'Databases', icon: 'database' }
  if (p.startsWith('/studio')) return { title: 'Studio', icon: 'studio' }
  if (p.startsWith('/calendar') || p.startsWith('/cal')) return { title: 'Calendar', icon: 'calendar' }
  if (p.startsWith('/agents/')) {
    const seg = p.slice('/agents/'.length).split('/')[0]?.replace(/^@/, '').trim()
    return { title: seg ? `@${seg}` : 'Agents', icon: 'agents' }
  }
  if (p.startsWith('/agents')) return { title: 'Agents', icon: 'agents' }
  if (p.startsWith('/calls')) return { title: 'Calls', icon: 'calls' }
  if (p.startsWith('/office')) return { title: 'Office', icon: 'office' }
  if (p.startsWith('/crm')) return { title: 'CRM', icon: 'crm' }
  if (p.startsWith('/memory')) return { title: 'Memory', icon: 'memory' }
  if (p.startsWith('/people')) return { title: 'People', icon: 'people' }
  if (p.startsWith('/settings')) return { title: 'Settings', icon: 'home' }
  if (p.startsWith('/admin')) return { title: 'Admin', icon: 'home' }
  return { title: 'Home', icon: 'home' }
}

function loadInitial(): TabsState {
  const initialPath = typeof window !== 'undefined' ? window.location.pathname || '/home' : '/home'
  const meta = describeRouteTab(initialPath)
  const fallback: TabsState = {
    tabs: [{ id: 'tab-home', path: initialPath === '/' ? '/home' : initialPath, title: meta.title, icon: meta.icon }],
    activeId: 'tab-home',
  }
  try {
    if (typeof window === 'undefined') return fallback
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as TabsState
    if (!Array.isArray(parsed.tabs) || parsed.tabs.length === 0) return fallback
    const valid = parsed.tabs.filter((t) => t && typeof t.id === 'string' && typeof t.path === 'string')
    if (valid.length === 0) return fallback
    const activeId = valid.some((t) => t.id === parsed.activeId) ? parsed.activeId : valid[0]!.id
    return { tabs: valid, activeId }
  } catch {
    return fallback
  }
}

let state: TabsState = loadInitial()

export function syncTabWithLocation(pathname: string, customTitle?: string, customIcon?: TabIconKind) {
  const cleanPath = pathname === '/' ? '/home' : pathname
  const meta = describeRouteTab(cleanPath)
  const title = customTitle || meta.title
  const icon = customIcon || meta.icon
  const cur = state.tabs.find((t) => t.id === state.activeId) ?? state.tabs[0]
  if (cur && cur.path === cleanPath && cur.title === title && cur.icon === icon) return
  if (!cur) {
    const id = `tab-${Date.now().toString(36)}`
    state = { tabs: [{ id, path: cleanPath, title, icon }], activeId: id }
    emit()
    return
  }
  state = {
    ...state,
    tabs: state.tabs.map((t) => (t.id === cur.id ? { ...t, path: cleanPath, title, icon } : t)),
  }
  emit()
}

export function openNewTab(path = '/home', customTitle?: string, customIcon?: TabIconKind): WorkspaceTab {
  const meta = describeRouteTab(path)
  const tab: WorkspaceTab = {
    id: `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    path,
    title: customTitle || meta.title,
    icon: customIcon || meta.icon,
  }
  state = {
    tabs: [...state.tabs, tab],
    activeId: tab.id,
  }
  emit()
  return tab
}

export function activateTab(id: string): WorkspaceTab | null {
  const found = state.tabs.find((t) => t.id === id)
  if (!found) return null
  if (state.activeId !== id) {
    state = { ...state, activeId: id }
    emit()
  }
  return found
}

export function closeTab(id: string): WorkspaceTab | null {
  if (state.tabs.length <= 1) return state.tabs[0] ?? null
  const idx = state.tabs.findIndex((t) => t.id === id)
  if (idx === -1) return null
  const nextTabs = state.tabs.filter((t) => t.id !== id)
  const nextActive =
    state.activeId === id
      ? nextTabs[Math.min(idx, nextTabs.length - 1)] ?? nextTabs[0]!
      : nextTabs.find((t) => t.id === state.activeId) ?? nextTabs[0]!
  state = { tabs: nextTabs, activeId: nextActive.id }
  emit()
  return nextActive
}

export function closeOtherTabs(keepId: string): WorkspaceTab | null {
  const kept = state.tabs.find((t) => t.id === keepId)
  if (!kept) return null
  state = { tabs: [kept], activeId: kept.id }
  emit()
  return kept
}

export function duplicateTab(id: string): WorkspaceTab | null {
  const src = state.tabs.find((t) => t.id === id)
  if (!src) return null
  return openNewTab(src.path, src.title, src.icon)
}

export function reorderTabs(fromId: string, toId: string) {
  if (fromId === toId) return
  const fromIdx = state.tabs.findIndex((t) => t.id === fromId)
  const toIdx = state.tabs.findIndex((t) => t.id === toId)
  if (fromIdx === -1 || toIdx === -1) return
  const next = [...state.tabs]
  const [moved] = next.splice(fromIdx, 1)
  if (!moved) return
  next.splice(toIdx, 0, moved)
  state = { ...state, tabs: next }
  emit()
}

export function useWorkspaceTabs() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
    () => state,
  )
}
