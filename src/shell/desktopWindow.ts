import type { MouseEvent as ReactMouseEvent } from 'react'
import { isDesktopApp } from '~/data/desktop.ts'

export type TauriWin = {
  label?: string
  startDragging?: () => Promise<void>
  minimize?: () => Promise<void>
  toggleMaximize?: () => Promise<void>
  isMaximized?: () => Promise<boolean>
  close?: () => Promise<void>
}

export function getTauriWindow(): TauriWin | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { __TAURI__?: { window?: { getCurrentWindow?: () => TauriWin } } }
  try {
    return w.__TAURI__?.window?.getCurrentWindow?.() ?? null
  } catch {
    return null
  }
}

export function invokeWindowCmd(cmd: string, extra?: Record<string, unknown>): Promise<unknown> {
  if (typeof window === 'undefined') return Promise.resolve(null)
  const w = window as unknown as {
    __TAURI_INTERNALS__?: {
      invoke?: (c: string, a?: Record<string, unknown>) => Promise<unknown>
      metadata?: { currentWindow?: { label?: string }; currentWebview?: { windowLabel?: string } }
    }
    __TAURI__?: { core?: { invoke?: (c: string, a?: Record<string, unknown>) => Promise<unknown> } }
  }
  const label =
    getTauriWindow()?.label ||
    w.__TAURI_INTERNALS__?.metadata?.currentWindow?.label ||
    w.__TAURI_INTERNALS__?.metadata?.currentWebview?.windowLabel ||
    'main'
  const payload = { label, ...extra }
  if (w.__TAURI_INTERNALS__?.invoke) return w.__TAURI_INTERNALS__.invoke(cmd, payload)
  if (w.__TAURI__?.core?.invoke) return w.__TAURI__.core.invoke(cmd, payload)
  return Promise.resolve(null)
}

export type TeamWindowMode = 'login' | 'workspace' | 'mini'

let lastWindowMode: TeamWindowMode | null = null

export function getTeamDesktopWindowMode(): TeamWindowMode {
  if (typeof document !== 'undefined') {
    const m = document.documentElement.dataset.windowMode
    if (m === 'login' || m === 'mini' || m === 'workspace') return m
  }
  return lastWindowMode ?? 'workspace'
}

export function setTeamDesktopWindowMode(mode: TeamWindowMode) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.windowMode = mode
  }
  if (!isDesktopApp() || lastWindowMode === mode) return
  lastWindowMode = mode
  void invokeWindowCmd('team_set_window_mode', { mode }).catch(() => {
    const size =
      mode === 'login'
        ? { width: 460, height: 640 }
        : mode === 'mini'
          ? { width: 340, height: 560 }
          : { width: 1440, height: 900 }
    const min =
      mode === 'login'
        ? { width: 400, height: 560 }
        : mode === 'mini'
          ? { width: 320, height: 420 }
          : { width: 900, height: 600 }
    void invokeWindowCmd('plugin:window|set_min_size', { value: { Logical: min } })
    void invokeWindowCmd('plugin:window|set_size', { value: { Logical: size } })
  })
}

const INTERACTIVE_SELECTOR = [
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  'a:not([data-tauri-drag-region])',
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="tab"]',
  '[role="combobox"]',
  '[aria-haspopup]',
  '[contenteditable="true"]',
  '[data-tauri-drag-region="false"]',
  '[data-slot="window-controls"]',
  '[data-slot="desktop-app-menu"]',
  '[data-slot="desktop-app-menu-trigger"]',
].join(', ')

function isInteractive(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return Boolean(el && typeof el.closest === 'function' && el.closest(INTERACTIVE_SELECTOR))
}

let lastDragMouseDown = 0

export function dragDesktopWindow(e: ReactMouseEvent) {
  if (e.button !== 0 || isInteractive(e.target)) return
  lastDragMouseDown = Date.now()
  if (e.detail && e.detail > 1) return
  const win = getTauriWindow()
  if (win?.startDragging) {
    void win.startDragging().catch(() => invokeWindowCmd('plugin:window|start_dragging'))
    return
  }
  void invokeWindowCmd('plugin:window|start_dragging')
}

export function toggleDesktopMaximize(e: ReactMouseEvent) {
  if (isInteractive(e.target)) return
  const el = e.target as HTMLElement | null
  if (Date.now() - lastDragMouseDown > 500 && el?.closest?.('[data-tauri-drag-region]')) return
  const win = getTauriWindow()
  if (win?.toggleMaximize) {
    void win.toggleMaximize().catch(() => invokeWindowCmd('plugin:window|toggle_maximize'))
    return
  }
  void invokeWindowCmd('plugin:window|toggle_maximize')
}

export function closeDesktopWindow() {
  const win = getTauriWindow()
  if (win?.close) void win.close().catch(() => invokeWindowCmd('plugin:window|close'))
  else void invokeWindowCmd('plugin:window|close')
}
