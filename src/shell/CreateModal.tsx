/**
 * Hanzo Create & Search Spotlight Modal
 *
 * Triggered from the left-rail `+` button, sidebar `+ New`, or global shortcut.
 * Clean 2-column blurred-backdrop modal supporting keyboard navigation (`↑`/`↓`),
 * `Hold ⇧` to open side-by-side in Split Pane, `/` to toggle Create ↔ Search mode,
 * and instant creation of Snippets, Documents, Folders, Canvases, Design (.fig),
 * Photoshop (.psd), Illustrator (.ai), Databases, Spreadsheets, Forms, Email,
 * Messages, Tasks, and Routines.
 */
import { Input, ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import {
  ClipboardList,
  Code2,
  Component,
  Database,
  ExternalLink,
  FileText,
  Folder,
  Hash,
  Image,
  Mail,
  MessageSquare,
  Network,
  PenTool,
  Search,
  SlidersHorizontal,
  Sparkles,
  SquareCheck,
  Table,
  Trash2,
  Wand2,
} from '@hanzogui/lucide-icons-2'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { paint, round, state } from '~/theme/theme.ts'
import {
  createWorkspaceDoc,
  toggleSplitAgentPane,
  useWorkspace,
} from '~/workspace/store.ts'
import { sendHomePrompt } from '~/workspaces/homeChatStore.ts'
import { createStudioFile, useStudioFiles, type StudioFileKind } from '~/workspaces/studioStore.ts'
import {
  patchWorkspaceMods,
  removeCreateMod,
  resetWorkspaceMods,
  upsertCreateMod,
  useWorkspaceMods,
  type CustomCreateKind,
  type CustomCreateMod,
  type ModScope,
} from './modsStore.ts'
import { press } from './press.ts'

export const OPEN_CREATE_MODAL_EVENT = 'hanzo:team-open-create-modal'

export function openCreateModal(opts?: { searchMode?: boolean }) {
  window.dispatchEvent(new CustomEvent(OPEN_CREATE_MODAL_EVENT, { detail: opts ?? {} }))
}

type Glyph = typeof SquareCheck

interface CreateOption {
  id: string
  label: string
  description: string
  badge: string
  icon: Glyph
  studioKind?: StudioFileKind
  action?: 'doc' | 'canvas' | 'database' | 'email' | 'message' | 'task' | 'routine'
  customMod?: CustomCreateMod
}

const CREATE_OPTIONS: readonly CreateOption[] = [
  {
    id: 'snippet',
    label: 'Snippet',
    description: 'Save templates, checklists and your go-to replies. Reuse your familiar content in new documents.',
    badge: 'Template · Markdown',
    icon: Code2,
    studioKind: 'snippet',
  },
  {
    id: 'document',
    label: 'Document',
    description: 'Write collaborative markdown docs with @mentions, tags, revision history and side-by-side AI.',
    badge: 'Docs · Live Markdown',
    icon: FileText,
    action: 'doc',
  },
  {
    id: 'folder',
    label: 'Folder',
    description: 'Organize documents, spreadsheets, designs and creative files in a shared team folder.',
    badge: 'Teamspace · Folder',
    icon: Folder,
    studioKind: 'folder',
  },
  {
    id: 'canvas',
    label: 'Canvas',
    description: 'Spatial 2D whiteboard linking docs, channels, tasks, and sticky notes with live connectors.',
    badge: '2D Board · Spatial',
    icon: Network,
    action: 'canvas',
  },
  {
    id: 'design',
    label: 'Design',
    description: 'Interactive vector UI studio with frames, components, typography, inspector and SVG export.',
    badge: '.fig · Vector UI Studio',
    icon: Component,
    studioKind: 'design',
  },
  {
    id: 'photoshop',
    label: 'Photoshop file',
    description: 'Layered raster & image editor with brushes, shapes, layer opacity, undo and PNG export.',
    badge: '.psd · Layered Raster',
    icon: Image,
    studioKind: 'photoshop',
  },
  {
    id: 'illustrator',
    label: 'Illustrator file',
    description: 'Vector illustration studio with curves, geometric shapes, stroke controls and SVG export.',
    badge: '.ai · Vector Illustration',
    icon: PenTool,
    studioKind: 'illustrator',
  },
  {
    id: 'database',
    label: 'Database',
    description: 'Structured multi-view Table & Kanban Board powered by Hanzo Base.',
    badge: 'Hanzo Base · Table & Board',
    icon: Database,
    action: 'database',
  },
  {
    id: 'spreadsheet',
    label: 'Spreadsheet',
    description: 'Formula-enabled grid spreadsheet (=SUM, =AVG, arithmetic) with instant CSV export.',
    badge: '.sheet · Formula Grid',
    icon: Table,
    studioKind: 'spreadsheet',
  },
  {
    id: 'form',
    label: 'Form',
    description: 'Interactive intake form builder with live preview and response collection in Hanzo Base.',
    badge: '.form · Intake Builder',
    icon: ClipboardList,
    studioKind: 'form',
  },
  {
    id: 'email',
    label: 'Email',
    description: 'Draft and send messages via Hanzo Mail with keyboard triage and channel sharing.',
    badge: 'Hanzo Mail · /v1/mail',
    icon: Mail,
    action: 'email',
  },
  {
    id: 'message',
    label: 'Message',
    description: 'Start a team channel discussion or direct message with teammates and AI specialists.',
    badge: 'Chat · Channels & DMs',
    icon: MessageSquare,
    action: 'message',
  },
  {
    id: 'task',
    label: 'Task',
    description: 'Create a tracked issue on the Kanban board or hand off directly to @dev, @des, or @fin.',
    badge: 'Tasks · Kanban & Handoffs',
    icon: SquareCheck,
    action: 'task',
  },
  {
    id: 'routine',
    label: 'Routine',
    description: 'Schedule a recurring autonomous agent workflow running on Hanzo Cloud.',
    badge: 'Agents · Scheduled Run',
    icon: Sparkles,
    action: 'routine',
  },
]

interface SearchHit {
  id: string
  label: string
  subtitle: string
  path: string
  icon: Glyph
}

export function CreateModal() {
  const navigate = useNavigate()
  const { channels, spaces, roster, composerModel } = useWorkspace()
  const { files } = useStudioFiles()
  const mods = useWorkspaceMods()
  const [open, setOpen] = useState(false)
  const [searchMode, setSearchMode] = useState(false)
  const [customizeMode, setCustomizeMode] = useState(false)
  const [modScope, setModScope] = useState<ModScope>('user')
  const [modLabel, setModLabel] = useState('')
  const [modKind, setModKind] = useState<CustomCreateKind>('prompt')
  const [modTemplate, setModTemplate] = useState('')
  const [query, setQuery] = useState('')
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [shiftHeld, setShiftHeld] = useState(false)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const onOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ searchMode?: boolean; customize?: boolean }>).detail
      setSearchMode(Boolean(detail?.searchMode))
      setCustomizeMode(Boolean(detail?.customize))
      setQuery('')
      setSelectedIdx(0)
      setOpen(true)
    }
    window.addEventListener(OPEN_CREATE_MODAL_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_CREATE_MODAL_EVENT, onOpen)
  }, [])

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => inputRef.current?.focus(), 30)
    return () => clearTimeout(timer)
  }, [open])

  const allCreateOptions = useMemo<CreateOption[]>(() => {
    const builtIn = CREATE_OPTIONS.filter((opt) => !mods.hiddenCreateIds.has(opt.id))
    const custom: CreateOption[] = mods.createMods.map((m) => ({
      id: m.id,
      label: m.label,
      description: m.description,
      badge: m.badge || `${m.scope === 'org' ? 'Org' : 'User'} mod · ${m.kind}`,
      icon: m.kind === 'url' ? ExternalLink : m.kind === 'doc' ? FileText : m.kind === 'studio' ? Component : Wand2,
      studioKind: m.studioKind,
      customMod: m,
    }))
    return [...custom, ...builtIn]
  }, [mods.createMods, mods.hiddenCreateIds])

  const filteredCreate = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return allCreateOptions
    return allCreateOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.description.toLowerCase().includes(q) ||
        opt.badge.toLowerCase().includes(q),
    )
  }, [allCreateOptions, query])

  const searchHits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase()
    const hits: SearchHit[] = [
      ...files.map((f) => ({
        id: `file-${f.id}`,
        label: f.title,
        subtitle: `${f.kind}${f.ext ? ` (${f.ext})` : ''} · ${f.updatedAt}`,
        path: `/studio/${f.kind}/${f.id}`,
        icon: f.kind === 'design' ? Component : f.kind === 'photoshop' ? Image : f.kind === 'illustrator' ? PenTool : f.kind === 'spreadsheet' ? Table : f.kind === 'form' ? ClipboardList : f.kind === 'folder' ? Folder : Code2,
      })),
      ...spaces.map((d) => ({
        id: `doc-${d.id}`,
        label: d.title,
        subtitle: `Document · ${d.updatedAt}`,
        path: `/spaces/${d.id}`,
        icon: FileText,
      })),
      ...channels
        .filter((c) => c.kind === 'channel')
        .map((c) => ({
          id: `ch-${c.id}`,
          label: `#${c.name}`,
          subtitle: c.topic || 'Channel',
          path: `/chat/${c.id}`,
          icon: Hash,
        })),
      ...roster.map((m) => ({
        id: `mem-${m.id}`,
        label: m.bot ? `@${m.handle}` : m.name,
        subtitle: m.activity || (m.bot ? 'AI Specialist' : 'Teammate'),
        path: m.bot ? '/agents' : '/people',
        icon: Sparkles,
      })),
    ]
    if (!q) return hits.slice(0, 14)
    return hits.filter(
      (h) => h.label.toLowerCase().includes(q) || h.subtitle.toLowerCase().includes(q),
    )
  }, [channels, files, query, roster, spaces])

  const activeListLen = searchMode ? searchHits.length : filteredCreate.length
  const safeIdx = activeListLen > 0 ? Math.min(selectedIdx, activeListLen - 1) : 0
  const activeCreate = !searchMode ? filteredCreate[safeIdx] ?? null : null
  const activeSearch = searchMode ? searchHits[safeIdx] ?? null : null

  const runSelection = async (asSplit: boolean, overrideCreate?: CreateOption | null, overrideSearch?: SearchHit | null) => {
    if (busy) return
    if (searchMode) {
      const targetSearch = overrideSearch ?? activeSearch
      if (!targetSearch) return
      setOpen(false)
      navigate(targetSearch.path)
      if (asSplit) toggleSplitAgentPane()
      return
    }
    const targetCreate = overrideCreate ?? activeCreate
    if (!targetCreate) return
    setBusy(true)
    try {
      let targetPath = '/home'
      const custom = targetCreate.customMod
      if (custom) {
        if (custom.kind === 'url' && custom.targetUrl) {
          setOpen(false)
          if (/^https?:\/\//i.test(custom.targetUrl)) {
            window.open(custom.targetUrl, '_blank', 'noopener,noreferrer')
          } else {
            navigate(custom.targetUrl)
          }
          return
        } else if (custom.kind === 'prompt') {
          setOpen(false)
          navigate('/home')
          void sendHomePrompt(custom.template || custom.label, {
            model: composerModel,
            contextSummary: `Custom ${custom.scope} action: ${custom.label}`,
          })
          return
        } else if (custom.kind === 'doc') {
          const created = await createWorkspaceDoc(custom.label).catch(() => null)
          targetPath = created ? `/spaces/${created.id}` : '/spaces'
        } else if (custom.kind === 'studio') {
          const created = await createStudioFile(custom.studioKind || 'design', custom.label)
          targetPath = `/studio/${created.kind}/${created.id}`
        } else {
          targetPath = '/agents'
        }
      } else if (targetCreate.studioKind) {
        const created = await createStudioFile(targetCreate.studioKind)
        targetPath = `/studio/${created.kind}/${created.id}`
      } else if (targetCreate.action === 'doc') {
        const created = await createWorkspaceDoc(`Untitled Document ${spaces.length + 1}`).catch(() => null)
        targetPath = created ? `/spaces/${created.id}` : '/spaces'
      } else if (targetCreate.action === 'canvas') {
        targetPath = '/canvas'
      } else if (targetCreate.action === 'database') {
        targetPath = '/databases'
      } else if (targetCreate.action === 'email') {
        targetPath = '/mail?compose=1'
      } else if (targetCreate.action === 'message') {
        const first = channels.find((c) => c.kind === 'channel')
        targetPath = first ? `/chat/${first.id}` : '/chat'
      } else if (targetCreate.action === 'task') {
        targetPath = '/issues'
      } else if (targetCreate.action === 'routine') {
        targetPath = '/agents'
      }
      setOpen(false)
      navigate(targetPath)
      if (asSplit) toggleSplitAgentPane()
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(true)
      if (e.key === 'Escape') {
        e.preventDefault()
        setOpen(false)
        return
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && query === '') {
        e.preventDefault()
        setSearchMode((m) => !m)
        setSelectedIdx(0)
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIdx((i) => (activeListLen > 0 ? (i + 1) % activeListLen : 0))
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIdx((i) => (activeListLen > 0 ? (i - 1 + activeListLen) % activeListLen : 0))
        return
      }
      if (e.key === 'Enter' && !customizeMode) {
        e.preventDefault()
        void runSelection(e.shiftKey)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  })

  if (!open) return null

  const PreviewIcon = searchMode ? activeSearch?.icon ?? Search : activeCreate?.icon ?? Sparkles
  const previewTitle = searchMode ? activeSearch?.label ?? 'No matches' : activeCreate?.label ?? 'No options'
  const previewDesc = searchMode
    ? activeSearch?.subtitle ?? 'Try another keyword across docs, files, channels, or people.'
    : activeCreate?.description ?? 'Try another search term.'
  const previewBadge = !searchMode ? activeCreate?.badge : undefined

  return (
    <YStack
      position="fixed"
      t={0}
      l={0}
      r={0}
      b={0}
      items="center"
      justify="center"
      p={20}
      onPress={() => setOpen(false)}
      style={{
        zIndex: 120000,
        backgroundColor: paint.backdrop,
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      }}
      data-testid="create-spotlight-backdrop"
    >
      <YStack
        width={720}
        maxW="94vw"
        height={492}
        maxH="86vh"
        rounded={14}
        borderWidth={1}
        overflow="hidden"
        onPress={(e: { stopPropagation?: () => void }) => e.stopPropagation?.()}
        style={{
          backgroundColor: paint.panel,
          borderColor: paint.border,
          boxShadow: 'var(--team-modal-shadow)',
        }}
        data-testid="create-spotlight-modal"
      >
        {/* Top Search / Mode Bar */}
        <XStack
          height={46}
          px={14}
          items="center"
          justify="space-between"
          gap={10}
          borderBottomWidth={1}
          style={{ borderBottomColor: paint.rule }}
        >
          <XStack flex={1} items="center" gap={9} minW={0}>
            <Search size={15} color={paint.dim} />
            <Input
              ref={inputRef}
              flex={1}
              unstyled
              height={28}
              borderWidth={0}
              bg="transparent"
              fontSize={13.5}
              color={paint.ink}
              placeholder={searchMode ? 'Search docs, designs, sheets, channels…' : 'Search create options'}
              value={query}
              onChangeText={(v) => {
                setQuery(v)
                setSelectedIdx(0)
              }}
              data-testid="create-spotlight-input"
            />
          </XStack>

          <XStack
            {...press(() => {
              setSearchMode((m) => !m)
              setSelectedIdx(0)
            }, 'Toggle Search mode')}
            items="center"
            gap={7}
            px={4}
            py={2}
            data-testid="create-search-mode-toggle"
          >
            <SizableText fontSize={12} style={{ color: paint.dim }}>
              Search mode
            </SizableText>
            <YStack
              px={5}
              py={1}
              rounded={4}
              borderWidth={1}
              style={{ borderColor: paint.border, backgroundColor: paint.card }}
            >
              <SizableText fontSize={10.5} style={{ color: paint.mute, fontFamily: 'var(--font-mono)' }}>
                /
              </SizableText>
            </YStack>
            <YStack
              width={28}
              height={16}
              rounded={round.pill}
              p={2}
              justify="center"
              items={searchMode ? 'flex-end' : 'flex-start'}
              style={{
                backgroundColor: searchMode ? state.doing : paint.elevated,
                borderWidth: 1,
                borderColor: paint.border,
              }}
            >
              <YStack width={11} height={11} rounded={round.pill} style={{ backgroundColor: paint.ink }} />
            </YStack>
          </XStack>
        </XStack>

        {/* 2-Column Body */}
        <XStack flex={1} minH={0}>
          {/* Left Navigation List */}
          <ScrollArea width={248} shrink={0} borderRightWidth={1} style={{ borderRightColor: paint.rule }}>
            <YStack p={8} gap={2}>
              {searchMode ? (
                searchHits.length === 0 ? (
                  <SizableText px={10} py={14} fontSize={12.5} style={{ color: paint.dim }}>
                    No workspace matches.
                  </SizableText>
                ) : (
                  searchHits.map((hit, idx) => {
                    const Icon = hit.icon
                    const active = idx === safeIdx
                    return (
                      <XStack
                        key={hit.id}
                        {...press(() => {
                          setSelectedIdx(idx)
                          void runSelection(shiftHeld, null, hit)
                        }, hit.label)}
                        onMouseEnter={() => setSelectedIdx(idx)}
                        height={34}
                        px={10}
                        gap={9}
                        rounded={8}
                        items="center"
                        style={{ backgroundColor: active ? paint.rowActive : 'transparent' }}
                        hoverStyle={active ? undefined : { background: paint.rowHover }}
                      >
                        <Icon size={14} color={active ? paint.ink : paint.mute} />
                        <SizableText fontSize={13} fontWeight={active ? '500' : '400'} style={{ color: active ? paint.ink : paint.mute }} numberOfLines={1}>
                          {hit.label}
                        </SizableText>
                      </XStack>
                    )
                  })
                )
              ) : (
                filteredCreate.map((opt, idx) => {
                  const Icon = opt.icon
                  const active = idx === safeIdx
                  return (
                    <XStack
                      key={opt.id}
                      {...press(() => {
                        setSelectedIdx(idx)
                        void runSelection(shiftHeld, opt, null)
                      }, `Create ${opt.label}`)}
                      onMouseEnter={() => setSelectedIdx(idx)}
                      height={34}
                      px={10}
                      gap={9}
                      rounded={8}
                      items="center"
                      style={{ backgroundColor: active ? paint.rowActive : 'transparent' }}
                      hoverStyle={active ? undefined : { background: paint.rowHover }}
                      data-testid={`create-opt-${opt.id}`}
                    >
                      <Icon size={14} color={active ? paint.ink : paint.mute} />
                      <SizableText fontSize={13} fontWeight={active ? '500' : '400'} style={{ color: active ? paint.ink : paint.mute }} numberOfLines={1}>
                        {opt.label}
                      </SizableText>
                    </XStack>
                  )
                })
              )}
            </YStack>
          </ScrollArea>

          {/* Right Preview Stage OR Live Org/User Mod Studio */}
          {customizeMode ? (
            <ScrollArea flex={1} minW={0}>
              <YStack p={20} gap={14} data-testid="create-mods-editor">
                <XStack items="flex-start" justify="space-between" gap={10}>
                  <YStack flex={1} minW={0} gap={2}>
                    <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
                      Customize Workspace & + Actions
                    </SizableText>
                    <SizableText fontSize={11.5} lineHeight={16} style={{ color: paint.dim }}>
                      Live per-org & per-user mods synced to /v1/kv · agent-editable via window.__hanzoMods
                    </SizableText>
                  </YStack>
                  <XStack shrink={0} p={2} gap={2} rounded={8} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                    {(['user', 'org'] as const).map((sc) => (
                      <XStack
                        key={sc}
                        {...press(() => setModScope(sc), `Edit ${sc} scope`)}
                        px={10}
                        py={4}
                        rounded={6}
                        style={{ backgroundColor: modScope === sc ? paint.elevated : 'transparent' }}
                        data-testid={`mod-scope-${sc}`}
                      >
                        <SizableText fontSize={11.5} fontWeight={modScope === sc ? '600' : '400'} style={{ color: modScope === sc ? paint.ink : paint.mute }}>
                          {sc === 'user' ? 'Per User' : 'Per Org'}
                        </SizableText>
                      </XStack>
                    ))}
                  </XStack>
                </XStack>

                {/* Add Custom + Action */}
                <YStack p={12} gap={8} rounded={10} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                  <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.mute }}>
                    ADD CUSTOM + ACTION ({modScope.toUpperCase()})
                  </SizableText>
                  <Input
                    unstyled
                    height={32}
                    px={10}
                    rounded={7}
                    borderWidth={1}
                    fontSize={12.5}
                    color={paint.ink}
                    style={{ backgroundColor: paint.panel, borderColor: paint.border }}
                    placeholder="Action name (e.g. RFC Brief, Launch Audit, Figma Link)"
                    value={modLabel}
                    onChangeText={setModLabel}
                    data-testid="mod-label-input"
                  />
                  <XStack gap={6} flexWrap="wrap">
                    {(['prompt', 'doc', 'studio', 'url'] as const).map((k) => (
                      <XStack
                        key={k}
                        {...press(() => setModKind(k), `Kind ${k}`)}
                        px={9}
                        py={4}
                        rounded={round.pill}
                        borderWidth={1}
                        style={{
                          backgroundColor: modKind === k ? paint.elevated : 'transparent',
                          borderColor: modKind === k ? paint.border : paint.rule,
                        }}
                      >
                        <SizableText fontSize={11} style={{ color: modKind === k ? paint.ink : paint.mute }}>
                          {k === 'prompt' ? 'AI Prompt' : k === 'doc' ? 'Document' : k === 'studio' ? 'Studio File' : 'Link / Route'}
                        </SizableText>
                      </XStack>
                    ))}
                  </XStack>
                  <Input
                    unstyled
                    height={32}
                    px={10}
                    rounded={7}
                    borderWidth={1}
                    fontSize={12.5}
                    color={paint.ink}
                    style={{ backgroundColor: paint.panel, borderColor: paint.border }}
                    placeholder={
                      modKind === 'url'
                        ? '/spaces or https://...'
                        : modKind === 'prompt'
                          ? 'Prompt template to run on click…'
                          : 'Description or starter template…'
                    }
                    value={modTemplate}
                    onChangeText={setModTemplate}
                    data-testid="mod-template-input"
                  />
                  <XStack justify="flex-end">
                    <XStack
                      {...press(() => {
                        if (!modLabel.trim()) return
                        upsertCreateMod(modScope, {
                          label: modLabel.trim(),
                          description: modTemplate.trim() || `Custom ${modScope} ${modKind} action`,
                          kind: modKind,
                          template: modKind !== 'url' ? modTemplate.trim() : undefined,
                          targetUrl: modKind === 'url' ? modTemplate.trim() : undefined,
                          studioKind: modKind === 'studio' ? 'design' : undefined,
                        })
                        setModLabel('')
                        setModTemplate('')
                      }, 'Save custom + action')}
                      height={28}
                      px={12}
                      rounded={round.pill}
                      items="center"
                      opacity={modLabel.trim() ? 1 : 0.45}
                      style={{ backgroundColor: paint.composerAccent }}
                      data-testid="mod-save-btn"
                    >
                      <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>
                        + Add to menu
                      </SizableText>
                    </XStack>
                  </XStack>
                </YStack>

                {/* Live Heading & Placeholder Hot-Rod */}
                <YStack p={12} gap={8} rounded={10} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                  <XStack items="center" justify="space-between">
                    <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.mute }}>
                      SHELL COPY & TOKENS ({modScope.toUpperCase()})
                    </SizableText>
                    <XStack
                      {...press(() => resetWorkspaceMods(modScope), `Reset ${modScope} mods`)}
                      px={8}
                      py={3}
                      rounded={6}
                      hoverStyle={{ background: paint.hover }}
                    >
                      <SizableText fontSize={11} style={{ color: paint.dim }}>
                        Reset {modScope}
                      </SizableText>
                    </XStack>
                  </XStack>
                  <Input
                    unstyled
                    height={30}
                    px={10}
                    rounded={7}
                    borderWidth={1}
                    fontSize={12}
                    color={paint.ink}
                    style={{ backgroundColor: paint.panel, borderColor: paint.border }}
                    placeholder="Home heading (default: What should we work on?)"
                    value={(modScope === 'org' ? mods.org.homeHeading : mods.user.homeHeading) ?? ''}
                    onChangeText={(v) => patchWorkspaceMods(modScope, { homeHeading: v })}
                  />
                  <Input
                    unstyled
                    height={30}
                    px={10}
                    rounded={7}
                    borderWidth={1}
                    fontSize={12}
                    color={paint.ink}
                    style={{ backgroundColor: paint.panel, borderColor: paint.border }}
                    placeholder="Composer placeholder…"
                    value={(modScope === 'org' ? mods.org.composerPlaceholder : mods.user.composerPlaceholder) ?? ''}
                    onChangeText={(v) => patchWorkspaceMods(modScope, { composerPlaceholder: v })}
                  />
                </YStack>
              </YStack>
            </ScrollArea>
          ) : (
            <YStack
              flex={1}
              minW={0}
              items="center"
              justify="center"
              px={32}
              gap={12}
              style={{ background: 'var(--team-modal-glow)' }}
            >
              <YStack
                width={52}
                height={52}
                rounded={13}
                borderWidth={1}
                items="center"
                justify="center"
                style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
              >
                <PreviewIcon size={22} color={paint.ink} />
              </YStack>
              <SizableText fontSize={17} fontWeight="600" style={{ color: paint.ink, letterSpacing: -0.2 }}>
                {previewTitle}
              </SizableText>
              <SizableText fontSize={13} lineHeight={19} style={{ color: paint.mute, textAlign: 'center', maxWidth: 320 }}>
                {previewDesc}
              </SizableText>
              {previewBadge ? (
                <XStack px={10} py={4} rounded={round.pill} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                  <SizableText fontSize={11} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
                    {previewBadge}
                  </SizableText>
                </XStack>
              ) : null}
              {activeCreate?.customMod ? (
                <XStack
                  {...press(() => removeCreateMod(activeCreate.customMod!.scope, activeCreate.customMod!.id), 'Remove custom action')}
                  px={10}
                  py={5}
                  gap={5}
                  rounded={round.pill}
                  borderWidth={1}
                  items="center"
                  style={{ borderColor: paint.border }}
                  hoverStyle={{ background: paint.hover }}
                >
                  <Trash2 size={12} color={paint.dim} />
                  <SizableText fontSize={11} style={{ color: paint.dim }}>
                    Remove {activeCreate.customMod.scope} mod
                  </SizableText>
                </XStack>
              ) : null}
            </YStack>
          )}
        </XStack>

        {/* Bottom Action Footer */}
        <XStack
          height={48}
          px={14}
          items="center"
          justify="space-between"
          borderTopWidth={1}
          style={{ borderTopColor: paint.rule, backgroundColor: paint.panel }}
        >
          <XStack items="center" gap={12}>
            <XStack items="center" gap={5}>
              <SizableText fontSize={11.5} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
                ↑ ↓
              </SizableText>
              <SizableText fontSize={11.5} style={{ color: paint.dim }}>
                Navigate
              </SizableText>
            </XStack>
            <XStack items="center" gap={5}>
              <SizableText fontSize={11.5} style={{ color: paint.dim }}>
                Hold
              </SizableText>
              <SizableText fontSize={11.5} style={{ color: shiftHeld ? paint.ink : paint.dim, fontFamily: 'var(--font-mono)' }}>
                ⇧
              </SizableText>
              <SizableText fontSize={11.5} style={{ color: shiftHeld ? paint.ink : paint.dim }}>
                New split
              </SizableText>
            </XStack>
            <XStack
              {...press(() => setCustomizeMode((v) => !v), 'Customize + actions and workspace mods')}
              px={9}
              py={4}
              gap={5}
              rounded={round.pill}
              borderWidth={1}
              items="center"
              style={{
                backgroundColor: customizeMode ? paint.elevated : 'transparent',
                borderColor: paint.border,
              }}
              hoverStyle={{ background: paint.hover }}
              data-testid="create-customize-mods-btn"
            >
              <SlidersHorizontal size={11} color={customizeMode ? paint.ink : paint.mute} />
              <SizableText fontSize={11} fontWeight="500" style={{ color: customizeMode ? paint.ink : paint.mute }}>
                {customizeMode ? 'Done' : 'Customize +'}
              </SizableText>
            </XStack>
          </XStack>

          <XStack
            {...press(() => void runSelection(shiftHeld), 'Confirm create')}
            height={30}
            px={14}
            gap={6}
            rounded={round.pill}
            items="center"
            opacity={busy || activeListLen === 0 ? 0.5 : 1}
            style={{ backgroundColor: paint.composerAccent }}
            data-testid="create-spotlight-submit"
          >
            <SizableText fontSize={12.5} fontWeight="600" style={{ color: paint.composerAccentInk }}>
              {searchMode
                ? `Open ${activeSearch?.label ?? ''}`
                : shiftHeld
                  ? `Split ${activeCreate?.label ?? ''}`
                  : `Create ${activeCreate?.label ?? ''}`}
            </SizableText>
            <SizableText fontSize={12} style={{ color: paint.composerAccentInk, opacity: 0.7 }}>
              ↵
            </SizableText>
          </XStack>
        </XStack>
      </YStack>
    </YStack>
  )
}
