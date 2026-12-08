/**
 * Hanzo Studio & Files Store
 *
 * Clean-room persistence for workspace artifacts created from the `+` Create
 * Spotlight modal: Snippets, Folders, Design (Vector UI), Photoshop (.psd
 * layered raster), Illustrator (.ai vector paths), Spreadsheets, and Forms.
 * Hydrates from live native Go Hanzo Cloud (`/v1/kv/team/studio-files`,
 * `/v1/studio/documents`, `/v1/form/forms`) and persists locally when offline.
 */
import { useSyncExternalStore } from 'react'

import { v1 } from '~/data/api.ts'
import { call } from '~/data/http.ts'

export type StudioFileKind =
  | 'snippet'
  | 'folder'
  | 'design'
  | 'photoshop'
  | 'illustrator'
  | 'spreadsheet'
  | 'form'

export interface DesignNode {
  id: string
  kind: 'frame' | 'rect' | 'button' | 'text'
  label: string
  x: number
  y: number
  w: number
  h: number
  radius: number
  fillToken: string
  textColorToken: string
  opacity: number
}

export interface VectorShape {
  id: string
  kind: 'rect' | 'circle' | 'star' | 'curve' | 'text'
  label: string
  x: number
  y: number
  w: number
  h: number
  strokeToken: string
  fillToken: string
  strokeWidth: number
}

export interface RasterLayer {
  id: string
  name: string
  visible: boolean
  opacity: number
  dataUrl: string
}

export interface FormField {
  id: string
  label: string
  type: 'text' | 'email' | 'select' | 'checkbox'
  required: boolean
  options?: string[]
}

export interface StudioFile {
  id: string
  kind: StudioFileKind
  title: string
  ext: string
  updatedAt: string
  folderId?: string
  snippetBody?: string
  snippetTags?: string[]
  designNodes?: DesignNode[]
  vectorShapes?: VectorShape[]
  rasterLayers?: RasterLayer[]
  sheetGrid?: string[][]
  formFields?: FormField[]
  formResponses?: Array<Record<string, string>>
}

const STORAGE_KEY = 'hanzo.team.studio.files.v1'

interface StudioSnapshot {
  files: readonly StudioFile[]
  loaded: boolean
}

let state: StudioSnapshot = {
  files: readLocal(),
  loaded: false,
}

const listeners = new Set<() => void>()

function emit() {
  saveLocal(state.files)
  for (const fn of listeners) fn()
}

function readLocal(): StudioFile[] {
  try {
    if (typeof window === 'undefined') return []
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as StudioFile[]) : []
  } catch {
    return []
  }
}

function saveLocal(files: readonly StudioFile[]) {
  try {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(files))
  } catch {
    /* ignore quota errors */
  }
}

export function extForKind(kind: StudioFileKind): string {
  switch (kind) {
    case 'design':
      return '.fig'
    case 'photoshop':
      return '.psd'
    case 'illustrator':
      return '.ai'
    case 'spreadsheet':
      return '.sheet'
    case 'form':
      return '.form'
    case 'snippet':
      return '.md'
    case 'folder':
      return ''
  }
}

export function defaultTitleForKind(kind: StudioFileKind, count: number): string {
  const n = count + 1
  switch (kind) {
    case 'design':
      return `Untitled Design ${n}`
    case 'photoshop':
      return `Untitled Layer Comp ${n}`
    case 'illustrator':
      return `Untitled Illustration ${n}`
    case 'spreadsheet':
      return `Untitled Sheet ${n}`
    case 'form':
      return `Untitled Form ${n}`
    case 'snippet':
      return `Reusable Snippet ${n}`
    case 'folder':
      return `New Folder ${n}`
  }
}

function defaultPayloadFor(kind: StudioFileKind): Partial<StudioFile> {
  switch (kind) {
    case 'snippet':
      return {
        snippetTags: ['Template'],
        snippetBody:
          '## Launch Checklist\n- [ ] Verify build & unit tests\n- [ ] Confirm visual parity on desktop & mobile\n- [ ] Share summary in #launch',
      }
    case 'design':
      return {
        designNodes: [
          {
            id: 'n-frame',
            kind: 'frame',
            label: 'Desktop 1440',
            x: 48,
            y: 44,
            w: 520,
            h: 320,
            radius: 12,
            fillToken: '--team-card',
            textColorToken: '--team-dim',
            opacity: 1,
          },
          {
            id: 'n-title',
            kind: 'text',
            label: 'Hanzo Unified Workspace',
            x: 84,
            y: 96,
            w: 360,
            h: 40,
            radius: 6,
            fillToken: 'transparent',
            textColorToken: '--team-ink',
            opacity: 1,
          },
          {
            id: 'n-cta',
            kind: 'button',
            label: 'Get Started →',
            x: 84,
            y: 164,
            w: 148,
            h: 38,
            radius: 999,
            fillToken: '--team-composer-accent',
            textColorToken: '--team-composer-accent-ink',
            opacity: 1,
          },
          {
            id: 'n-card',
            kind: 'rect',
            label: 'Metric Card',
            x: 84,
            y: 226,
            w: 448,
            h: 108,
            radius: 10,
            fillToken: '--team-elevated',
            textColorToken: '--team-mute',
            opacity: 1,
          },
        ],
      }
    case 'photoshop':
      return {
        rasterLayers: [
          { id: 'layer-bg', name: 'Background', visible: true, opacity: 1, dataUrl: '' },
          { id: 'layer-1', name: 'Layer 1', visible: true, opacity: 1, dataUrl: '' },
        ],
      }
    case 'illustrator':
      return {
        vectorShapes: [
          { id: 's-1', kind: 'rect', label: 'Hero Frame', x: 70, y: 70, w: 180, h: 120, strokeToken: '--team-ink', fillToken: '--team-elevated', strokeWidth: 2 },
          { id: 's-2', kind: 'circle', label: 'Orbit Node', x: 320, y: 130, w: 110, h: 110, strokeToken: '--team-hue-1', fillToken: 'transparent', strokeWidth: 2.5 },
          { id: 's-3', kind: 'star', label: 'Brand Mark', x: 470, y: 120, w: 96, h: 96, strokeToken: '--team-hue-4', fillToken: 'transparent', strokeWidth: 2 },
        ],
      }
    case 'spreadsheet':
      return {
        sheetGrid: [
          ['Item', 'Units', 'Unit Price', 'Total', 'Owner'],
          ['Compute Cluster', '4', '1200', '=B2*C2', '@dev'],
          ['Storage Volume', '8', '180', '=B3*C3', '@fin'],
          ['Media Mesh', '2', '450', '=B4*C4', '@des'],
          ['Total', '=SUM(B2:B4)', '', '=SUM(D2:D4)', ''],
        ],
      }
    case 'form':
      return {
        formFields: [
          { id: 'f-name', label: 'Full name', type: 'text', required: true },
          { id: 'f-email', label: 'Work email', type: 'email', required: true },
          { id: 'f-team', label: 'Team', type: 'select', required: false, options: ['Engineering', 'Design', 'Operations'] },
          { id: 'f-agree', label: 'Notify #launch on submission', type: 'checkbox', required: false },
        ],
        formResponses: [],
      }
    case 'folder':
      return {}
  }
}

export async function hydrateStudioFiles(): Promise<void> {
  if (state.loaded) return
  try {
    const entry = await call<{ value?: string; files?: StudioFile[] }>(v1('kv/team/studio-files'))
    const parsed = typeof entry?.value === 'string' && entry.value ? (JSON.parse(entry.value) as { files?: StudioFile[] }) : entry
    const remote = Array.isArray(parsed?.files) ? parsed.files : []
    const merged = new Map<string, StudioFile>()
    for (const f of remote) merged.set(f.id, f)
    for (const f of state.files) if (!merged.has(f.id)) merged.set(f.id, f)
    state = { files: [...merged.values()], loaded: true }
    emit()
  } catch {
    state = { ...state, loaded: true }
    emit()
  }
}

function persistStudioKv(files: readonly StudioFile[]) {
  void call(v1('kv/team/studio-files'), {
    method: 'PUT',
    body: JSON.stringify({
      bucket: 'team',
      key: 'studio-files',
      value: JSON.stringify({ files }),
    }),
  }).catch(() => {})
}

export async function createStudioFile(kind: StudioFileKind, title?: string): Promise<StudioFile> {
  const sameKindCount = state.files.filter((f) => f.kind === kind).length
  const file: StudioFile = {
    id: `${kind}-${Date.now().toString(36)}`,
    kind,
    title: (title || '').trim() || defaultTitleForKind(kind, sameKindCount),
    ext: extForKind(kind),
    updatedAt: 'Just now',
    ...defaultPayloadFor(kind),
  }
  const next = [file, ...state.files]
  state = { ...state, files: next }
  emit()
  persistStudioKv(next)
  if (kind === 'form') {
    void call(v1('form/forms'), {
      method: 'POST',
      body: JSON.stringify({ title: file.title, kind: 'form' }),
    }).catch(() => {})
  } else if (kind === 'design' || kind === 'snippet') {
    void call(v1('studio/documents'), {
      method: 'POST',
      body: JSON.stringify({ title: file.title, kind: 'doc', shared: true }),
    }).catch(() => {})
  }
  return file
}

export function updateStudioFile(id: string, patch: Partial<StudioFile>): void {
  const next = state.files.map((f) => (f.id === id ? { ...f, ...patch, updatedAt: 'Just now' } : f))
  state = { ...state, files: next }
  emit()
  persistStudioKv(next)
}

export function useStudioFiles(): StudioSnapshot {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
    () => state,
  )
}
