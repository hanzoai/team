'use client'

/**
 * Top 38px Browser-Style Tab Bar (`#0e0e0e`) + Ctrl+K Command Palette
 *
 * Left:   `<` `>` History + Open Workspace Tabs (`[Home ×]` `+`)
 * Right:  `PanelRight` right-pane toggle + native desktop window controls
 */
import { DESKTOP_INSET, isDesktopApp, isMacDesktop } from '~/data/desktop.ts'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Input, Popover, Separator, Text, XStack, YStack } from '@hanzo/gui'
import {
  Activity,
  ArrowRight,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Component,
  Database,
  FileText,
  Hash,
  Home as HomeIcon,
  Inbox as InboxIcon,
  Layers,
  Mail,
  MessageSquare,
  PanelRight,
  Phone,
  Plus,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  SquareCheck,
  Users,
  X,
} from '@hanzogui/lucide-icons-2'
import { OrgMark, ThemeToggle } from '@hanzo/ui/product'
import { paint, ring } from '~/theme/theme.ts'
import {
  openDmWithMember,
  sendWorkspaceMessage,
  setPhoneModalOpen,
  toggleSplitAgentPane,
  useWorkspace,
} from '~/workspace/store.ts'
import { ContextMenu, type ContextMenuItem, type ContextMenuPosition } from './ContextMenu.tsx'
import { DesktopAppMenu, DesktopWindowControls, dragDesktopWindow, toggleDesktopMaximize } from './DesktopWindowChrome.tsx'
import { STEP } from './measure.ts'
import { press, trigger } from './press.ts'
import {
  activateTab,
  closeOtherTabs,
  closeTab,
  duplicateTab,
  openNewTab,
  reorderTabs,
  useWorkspaceTabs,
  type TabIconKind,
} from './tabsStore.ts'
import { matchTeamShortcut } from './unified.ts'

function tabIconFor(kind: TabIconKind, active: boolean) {
  const color = active ? paint.ink : paint.mute
  switch (kind) {
    case 'home': return <HomeIcon size={13} color={color} />
    case 'inbox': return <InboxIcon size={13} color={color} />
    case 'activity': return <Activity size={13} color={color} />
    case 'briefing': return <BookOpen size={13} color={color} />
    case 'schedule': return <CalendarClock size={13} color={color} />
    case 'mail': return <Mail size={13} color={color} />
    case 'chat': return <MessageSquare size={13} color={color} />
    case 'tasks': return <SquareCheck size={13} color={color} />
    case 'docs': return <FileText size={13} color={color} />
    case 'database': return <Database size={13} color={color} />
    case 'calendar': return <Calendar size={13} color={color} />
    case 'agents': return <Sparkles size={13} color={color} />
    case 'calls': return <Phone size={13} color={color} />
    case 'office': return <Building2 size={13} color={color} />
    case 'crm': return <Briefcase size={13} color={color} />
    case 'canvas': return <Layers size={13} color={color} />
    case 'studio': return <Component size={13} color={color} />
    case 'people': return <Users size={13} color={color} />
    case 'ai': return <Sparkles size={13} color={color} />
    default: return <HomeIcon size={13} color={color} />
  }
}

export type BusinessHeaderAccount = {
  sub: string
  owner: string
  name: string
  email?: string
  avatar?: string
}

export type BusinessHeaderOrg = {
  name: string
  displayName?: string
  logo?: string
}

export type BusinessHeaderProps = {
  currentOrg?: BusinessHeaderOrg
  navSpan?: number
  navOpen?: boolean
  onToggleNav?: () => void
  surfaceTitle?: string
  leftSlot?: ReactNode
  children?: ReactNode
  rightSlot?: ReactNode
  onNavigate?: (path: string) => void
}

const OMNIBOX_WORKSPACES = [
  { id: 'ws-home', kind: 'surface' as const, label: 'Home — Pulse Dashboard', desc: 'Synthesized counters, prioritized inbox & Ask or delegate prompt', path: '/home' },
  { id: 'ws-inbox', kind: 'surface' as const, label: 'Inbox — What needs me?', desc: 'Needs you, Held & Answered decisions, to-dos & reads', path: '/inbox' },
  { id: 'ws-activity', kind: 'surface' as const, label: 'Activity — What is happening?', desc: 'Live agent runs, tasks, handoffs & workspace events', path: '/activity' },
  { id: 'ws-briefing', kind: 'surface' as const, label: 'Briefing — What should I know?', desc: 'Decisions, blockers, recent docs & AI summaries', path: '/briefing' },
  { id: 'ws-schedule', kind: 'surface' as const, label: 'Schedule — What is coming?', desc: 'Unified human meetings, agent routines & due tasks', path: '/schedule' },
  { id: 'ws-mail', kind: 'surface' as const, label: 'Mail — Multi-Account Email Triage', desc: 'Focus / Signal / Noise inbox with keyboard triage', path: '/mail' },
  { id: 'ws-threads', kind: 'surface' as const, label: 'Threads — Followed Discussions', desc: 'Active channel discussions & replies', path: '/threads' },
  { id: 'ws-calls', kind: 'surface' as const, label: 'Calls — Recordings & Transcripts', desc: 'Recorded calls, speaker transcripts & AI summaries', path: '/calls' },
  { id: 'ws-office', kind: 'surface' as const, label: 'Office — Virtual HQ & Live Voice', desc: 'LiveKit rooms, humans & AI agents', path: '/office' },
  { id: 'ws-work', kind: 'surface' as const, label: 'Tasks — Issues & Kanban Board', desc: 'Tracked issues, projects & objectives', path: '/issues' },
  { id: 'ws-spaces', kind: 'surface' as const, label: 'Docs & Spaces — Markdown Documents', desc: 'Collaborative markdown docs & @links', path: '/spaces' },
  { id: 'ws-canvas', kind: 'surface' as const, label: 'Canvas — 2D Spatial Board', desc: 'Draggable notes & linked tasks/docs/channels', path: '/canvas' },
  { id: 'ws-databases', kind: 'surface' as const, label: 'Databases — Hanzo Base Tables', desc: 'Typed tables & board views', path: '/databases' },
  { id: 'ws-calendar', kind: 'surface' as const, label: 'Calendar — Schedule & Booking Links', desc: 'Team calendar & agent scheduling', path: '/calendar' },
  { id: 'ws-agents', kind: 'surface' as const, label: 'Agents — Routines & Skills', desc: 'Scheduled agent routines & reusable skills', path: '/agents' },
  { id: 'ws-crm', kind: 'surface' as const, label: 'CRM — Companies, People & Deals', desc: 'Customer records & sales pipelines', path: '/crm' },
  { id: 'ws-memory', kind: 'surface' as const, label: 'Memory — Team Knowledge Graph', desc: 'Workspace docs & agent directory', path: '/memory' },
]

export function BusinessHeader({
  leftSlot,
  rightSlot,
  onNavigate,
}: BusinessHeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [viAnswer, setViAnswer] = useState<string | null>(null)
  const [dragTabId, setDragTabId] = useState<string | null>(null)
  const [tabCtx, setTabCtx] = useState<{ tabId: string; pos: ContextMenuPosition } | null>(null)
  const { channels, roster, spaces, memory, phoneModalOpen } = useWorkspace()
  const { tabs, activeId } = useWorkspaceTabs()
  const isDesktop = isDesktopApp()
  const isMac = isMacDesktop()
  const inset = isDesktop && isMac ? DESKTOP_INSET : 8

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (searchOpen || phoneModalOpen)) {
        e.preventDefault()
        setSearchOpen(false)
        setPhoneModalOpen(false)
        return
      }
      const action = matchTeamShortcut({
        key: e.key,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        repeat: e.repeat,
        defaultPrevented: e.defaultPrevented,
        isComposing: e.isComposing,
      })
      if (action === 'command-palette') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      }
    }
    const onOpenPalette = () => setSearchOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('hanzo:team-open-command-palette', onOpenPalette)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('hanzo:team-open-command-palette', onOpenPalette)
    }
  }, [searchOpen, phoneModalOpen])

  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase()
    const chItems = channels
      .filter((c) => c.kind === 'channel')
      .map((c) => ({
        id: `ch-${c.id}`,
        kind: 'channel' as const,
        label: `# ${c.name}`,
        desc: c.topic,
        path: `/chat/${c.id}`,
      }))
    const botItems = roster
      .filter((m) => m.bot)
      .map((m) => ({
        id: `bot-${m.id}`,
        kind: 'bot' as const,
        label: `@${m.handle} (${m.name})`,
        desc: m.activity,
        path: `/chat/with-${m.id}`,
      }))
    const docItems = [
      ...spaces.map((s) => ({
        id: `sp-${s.id}`,
        kind: 'doc' as const,
        label: s.title,
        desc: `Doc · ${s.teamspaceName}`,
        path: `/spaces/${s.id}`,
      })),
      ...memory.map((m) => ({
        id: `mem-${m.id}`,
        kind: 'doc' as const,
        label: m.title,
        desc: `Memory · ${m.category}`,
        path: m.targetPath || '/memory',
      })),
    ]
    const all = [...OMNIBOX_WORKSPACES, ...chItems, ...botItems, ...docItems]
    if (!q) return all.slice(0, 12)
    return all
      .filter((item) => item.label.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q))
      .slice(0, 12)
  }, [query, channels, roster, spaces, memory])

  const jumpTo = (path: string) => {
    setSearchOpen(false)
    setQuery('')
    setViAnswer(null)
    if (onNavigate) onNavigate(path)
    else if (typeof window !== 'undefined') window.location.assign(path)
  }

  const askViNow = async () => {
    const clean = query.trim()
    if (!clean) return
    const targetBot =
      roster.find((m) => m.bot && m.handle === 'vi') ??
      roster.find((m) => m.bot)
    if (targetBot) {
      setViAnswer(`Sending to @${targetBot.handle}…`)
      const dmId = await openDmWithMember(targetBot.id).catch(() => null)
      if (dmId) {
        await sendWorkspaceMessage(dmId, clean)
        jumpTo(`/chat/${dmId}`)
        return
      }
    }
    const primaryChannel = channels.find((c) => c.kind === 'channel') ?? channels[0]
    if (primaryChannel) {
      await sendWorkspaceMessage(primaryChannel.id, clean)
      jumpTo(`/chat/${primaryChannel.id}`)
      return
    }
    setViAnswer('No workspace channel or agent available to send to yet.')
  }

  return (
    <>
      <XStack
        render="header"
        height={38}
        px={8}
        items="center"
        justify="space-between"
        shrink={0}
        data-slot="title-bar"
        data-tauri-drag-region={isDesktop ? '' : undefined}
        onMouseDown={isDesktop ? dragDesktopWindow : undefined}
        onDoubleClick={isDesktop ? toggleDesktopMaximize : undefined}
        style={{
          backgroundColor: paint.ground,
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
        }}
        data-testid="hanzo-business-header"
      >
        {/* LEFT: History (< >) + Browser-style Tab Strip + New Tab (+) — zero duplicate sidebar icon */}
        <XStack
          flex={1}
          minW={0}
          items="center"
          gap={4}
          pl={inset}
          data-tauri-drag-region={isDesktop ? '' : undefined}
        >
          {isDesktop && !isMac ? <DesktopAppMenu onNavigate={jumpTo} /> : null}
          {leftSlot}
          <XStack
            {...press(() => {
              if (typeof window !== 'undefined') window.history.back()
            }, 'Go back')}
            width={24}
            height={24}
            rounded={6}
            items="center"
            justify="center"
            shrink={0}
            hoverStyle={{ background: paint.hover }}
            data-tauri-drag-region="false"
            data-testid="tabbar-back"
          >
            <ChevronLeft size={14} color={paint.dim} />
          </XStack>
          <XStack
            {...press(() => {
              if (typeof window !== 'undefined') window.history.forward()
            }, 'Go forward')}
            width={24}
            height={24}
            rounded={6}
            items="center"
            justify="center"
            shrink={0}
            hoverStyle={{ background: paint.hover }}
            data-tauri-drag-region="false"
            data-testid="tabbar-forward"
          >
            <ChevronRight size={14} color={paint.dim} />
          </XStack>

          {/* Browser-style Tabs */}
          <XStack
            items="center"
            gap={4}
            ml={4}
            flex={1}
            minW={0}
            style={{ overflowX: 'auto', scrollbarWidth: 'none' }}
            data-testid="workspace-tab-strip"
          >
            {tabs.map((tab) => {
              const active = tab.id === activeId
              const dragProps = {
                draggable: true,
                onDragStart: () => setDragTabId(tab.id),
                onDragOver: (e: { preventDefault?: () => void }) => e.preventDefault?.(),
                onDrop: () => {
                  if (dragTabId && dragTabId !== tab.id) reorderTabs(dragTabId, tab.id)
                  setDragTabId(null)
                },
                onDragEnd: () => setDragTabId(null),
                onContextMenu: (e: { preventDefault?: () => void; clientX?: number; clientY?: number }) => {
                  e.preventDefault?.()
                  setTabCtx({ tabId: tab.id, pos: { x: e.clientX ?? 120, y: e.clientY ?? 44 } })
                },
              }
              return (
                <XStack
                  key={tab.id}
                  {...press(() => {
                    const target = activateTab(tab.id)
                    if (target) jumpTo(target.path)
                  }, `Switch to ${tab.title} tab`)}
                  {...dragProps}
                  height={28}
                  minW={120}
                  maxW={210}
                  px={10}
                  rounded={8}
                  borderWidth={1}
                  items="center"
                  justify="space-between"
                  gap={7}
                  shrink={0}
                  opacity={dragTabId === tab.id ? 0.5 : 1}
                  style={{
                    backgroundColor: active ? paint.elevated : 'transparent',
                    borderColor: active ? paint.border : 'transparent',
                  }}
                  hoverStyle={active ? undefined : { background: paint.hover }}
                  data-tauri-drag-region="false"
                  data-testid={`workspace-tab-${tab.id}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <XStack items="center" gap={6} flex={1} minW={0}>
                    {tabIconFor(tab.icon, active)}
                    <Text
                      fontSize={12}
                      fontWeight={active ? '500' : '400'}
                      color={active ? paint.ink : paint.mute}
                      numberOfLines={1}
                      flex={1}
                    >
                      {tab.title}
                    </Text>
                  </XStack>
                  {tabs.length > 1 ? (
                    <XStack
                      {...press(() => {
                        const next = closeTab(tab.id)
                        if (next && active) jumpTo(next.path)
                      }, `Close ${tab.title} tab`)}
                      onClick={(e: { stopPropagation?: () => void }) => e.stopPropagation?.()}
                      width={16}
                      height={16}
                      rounded={4}
                      items="center"
                      justify="center"
                      hoverStyle={{ background: paint.hover }}
                      data-testid={`workspace-tab-close-${tab.id}`}
                    >
                      <X size={11} color={paint.dim} />
                    </XStack>
                  ) : null}
                </XStack>
              )
            })}

            {/* + New Tab */}
            <XStack
              {...press(() => {
                const created = openNewTab('/home', 'Home', 'home')
                jumpTo(created.path)
              }, 'Open new tab (⌘T)')}
              width={26}
              height={26}
              rounded={7}
              items="center"
              justify="center"
              shrink={0}
              hoverStyle={{ background: paint.hover }}
              data-tauri-drag-region="false"
              data-testid="workspace-tab-new"
            >
              <Plus size={14} color={paint.mute} />
            </XStack>
          </XStack>
        </XStack>

        {/* RIGHT: Right Pane Toggle + Native Window Controls */}
        <XStack
          items="center"
          justify="flex-end"
          gap={4}
          shrink={0}
          pl={8}
          data-tauri-drag-region={isDesktop ? '' : undefined}
        >
          {rightSlot}
          <XStack
            {...press(() => toggleSplitAgentPane(), 'Toggle right panel (⌘\\)')}
            width={26}
            height={26}
            rounded={6}
            items="center"
            justify="center"
            hoverStyle={{ background: paint.hover }}
            focusVisibleStyle={ring}
            data-slot="right-surface-toggle"
            data-testid="header-right-pane-toggle"
            data-tauri-drag-region="false"
          >
            <PanelRight size={15} strokeWidth={1.85} color={paint.mute} />
          </XStack>
          <DesktopWindowControls />
        </XStack>
      </XStack>

      <ContextMenu
        pos={tabCtx?.pos ?? null}
        onClose={() => setTabCtx(null)}
        items={(() => {
          if (!tabCtx) return [] as ContextMenuItem[]
          const target = tabs.find((t) => t.id === tabCtx.tabId)
          if (!target) return [] as ContextMenuItem[]
          const items: ContextMenuItem[] = [
            {
              id: 'tab-dup',
              label: 'Duplicate tab',
              onSelect: () => {
                const dup = duplicateTab(target.id)
                if (dup) jumpTo(dup.path)
              },
            },
            {
              id: 'tab-copy',
              label: 'Copy link',
              onSelect: () => {
                try {
                  const full = `${window.location.origin}${target.path}`
                  void navigator.clipboard?.writeText(full)
                } catch {
                  /* ignore */
                }
              },
            },
          ]
          if (tabs.length > 1) {
            items.push(
              {
                id: 'tab-close',
                label: 'Close tab',
                shortcut: '⌘W',
                dividerBefore: true,
                onSelect: () => {
                  const next = closeTab(target.id)
                  if (next && target.id === activeId) jumpTo(next.path)
                },
              },
              {
                id: 'tab-close-others',
                label: 'Close other tabs',
                onSelect: () => {
                  const kept = closeOtherTabs(target.id)
                  if (kept) jumpTo(kept.path)
                },
              },
            )
          }
          return items
        })()}
      />

      {/* OMNIBOX MODAL */}
      {searchOpen ? (
        <YStack
          position="fixed"
          t={0}
          r={0}
          b={0}
          l={0}
          items="center"
          pt={64}
          px={16}
          style={{ backgroundColor: paint.backdrop, zIndex: 100000 }}
          onPress={() => setSearchOpen(false)}
          data-testid="team-command-palette-backdrop"
        >
          <YStack
            role="dialog"
            aria-label="Search or ask anything"
            width="100%"
            maxW={520}
            p={10}
            gap={8}
            rounded={12}
            borderWidth={1}
            style={{ backgroundColor: paint.sidebar, borderColor: paint.paneEdge }}
            onPress={(e: { stopPropagation?: () => void }) => e.stopPropagation?.()}
            data-testid="team-command-palette"
          >
            <XStack
              height={36}
              px={10}
              items="center"
              gap={8}
              rounded={8}
              borderWidth={1}
              style={{ backgroundColor: paint.omnibox, borderColor: paint.omniboxEdge }}
            >
              <Search size={14} color={paint.mute} />
              <Input
                flex={1}
                height={32}
                fontSize={13}
                borderWidth={0}
                bg="transparent"
                color={paint.ink}
                placeholder="Search channels, threads, issues, spaces, memory, or ask @vi…"
                value={query}
                onChangeText={(v: string) => {
                  setQuery(v)
                  setViAnswer(null)
                }}
                onKeyDown={(e: { key?: string; preventDefault?: () => void }) => {
                  if (e.key === 'Enter' && query.trim()) {
                    e.preventDefault?.()
                    if (filteredResults.length > 0 && !query.trim().startsWith('@vi') && !query.trim().endsWith('?')) {
                      jumpTo(filteredResults[0]!.path)
                    } else {
                      askViNow()
                    }
                  }
                }}
                autoFocus
              />
              <Text fontSize={10} fontWeight="600" color={paint.dim}>
                ESC
              </Text>
            </XStack>

            {query.trim() ? (
              <XStack
                {...press(askViNow, `Ask @vi: ${query}`)}
                px={10}
                py={7}
                rounded={8}
                borderWidth={1}
                items="center"
                justify="space-between"
                gap={8}
                style={{ backgroundColor: paint.card, borderColor: paint.border }}
                hoverStyle={{ background: paint.hover }}
              >
                <XStack items="center" gap={8} flex={1} minW={0}>
                  <Sparkles size={14} color={paint.ink} />
                  <Text fontSize={12.5} fontWeight="600" color={paint.ink} numberOfLines={1}>
                    {`Ask @vi: "${query.trim()}"`}
                  </Text>
                </XStack>
                <ArrowRight size={13} color={paint.mute} />
              </XStack>
            ) : null}

            {viAnswer ? (
              <YStack
                p={10}
                rounded={8}
                borderWidth={1}
                gap={6}
                style={{ backgroundColor: paint.panel, borderColor: paint.border }}
              >
                <Text fontSize={12.5} color={paint.ink}>
                  {viAnswer}
                </Text>
                <XStack {...press(() => jumpTo('/chat/dm-vi'), 'Open @vi DM')} items="center" gap={4}>
                  <Text fontSize={11.5} fontWeight="600" color={paint.mute}>
                    Continue in @vi DM →
                  </Text>
                </XStack>
              </YStack>
            ) : null}

            <YStack gap={2} maxH={320} style={{ overflowY: 'auto' }}>
              {filteredResults.map((item) => (
                <XStack
                  key={item.id}
                  {...press(() => jumpTo(item.path), item.label)}
                  items="center"
                  gap={10}
                  px={10}
                  py={6}
                  rounded={8}
                  hoverStyle={{ background: paint.hover }}
                >
                  <YStack
                    width={24}
                    height={24}
                    rounded={6}
                    style={{ backgroundColor: paint.panel }}
                    items="center"
                    justify="center"
                    shrink={0}
                  >
                    {item.kind === 'bot' ? (
                      <Bot size={13} color={paint.mute} />
                    ) : item.kind === 'channel' ? (
                      <Hash size={13} color={paint.mute} />
                    ) : item.kind === 'doc' ? (
                      <FileText size={13} color={paint.mute} />
                    ) : (
                      <SquareCheck size={13} color={paint.mute} />
                    )}
                  </YStack>
                  <YStack flex={1} minW={0}>
                    <Text fontSize={12.5} fontWeight="600" color={paint.ink} numberOfLines={1}>
                      {item.label}
                    </Text>
                    <Text fontSize={11} color={paint.dim} numberOfLines={1}>
                      {item.desc}
                    </Text>
                  </YStack>
                </XStack>
              ))}
            </YStack>
          </YStack>
        </YStack>
      ) : null}

      {/* GET HANZO ON YOUR PHONE MODAL */}
      {phoneModalOpen ? (
        <YStack
          position="fixed"
          t={0}
          r={0}
          b={0}
          l={0}
          items="center"
          justify="center"
          px={16}
          style={{ backgroundColor: paint.backdrop, zIndex: 100001 }}
          onPress={() => setPhoneModalOpen(false)}
        >
          <YStack
            role="dialog"
            aria-label="Get Hanzo on your phone"
            width="100%"
            maxW={360}
            p={18}
            gap={12}
            rounded={14}
            borderWidth={1}
            style={{ backgroundColor: paint.sidebar, borderColor: paint.paneEdge }}
            onPress={(e: { stopPropagation?: () => void }) => e.stopPropagation?.()}
          >
            <XStack items="center" justify="space-between">
              <XStack items="center" gap={8}>
                <Smartphone size={16} color={paint.ink} />
                <Text fontSize={14} fontWeight="600" color={paint.ink}>
                  Get Hanzo Team on your phone
                </Text>
              </XStack>
              <XStack {...press(() => setPhoneModalOpen(false), 'Close')} width={24} height={24} items="center" justify="center" rounded={6}>
                <X size={14} color={paint.dim} />
              </XStack>
            </XStack>
            <Text fontSize={12.5} color={paint.mute}>
              Approve agent deployments, hop into voice huddles, and review briefings from iOS or Android (hanzo.ai/download#mobile).
            </Text>
            <XStack gap={8}>
              <XStack
                {...press(() => window.open('https://hanzo.ai/download#mobile', '_blank', 'noopener,noreferrer'), 'Download for iOS')}
                flex={1}
                py={8}
                rounded={8}
                borderWidth={1}
                items="center"
                justify="center"
                style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                hoverStyle={{ background: paint.hover }}
              >
                <Text fontSize={12} fontWeight="600" color={paint.ink}>
                  iOS App Store
                </Text>
              </XStack>
              <XStack
                {...press(() => window.open('https://hanzo.ai/download#mobile', '_blank', 'noopener,noreferrer'), 'Download for Android')}
                flex={1}
                py={8}
                rounded={8}
                borderWidth={1}
                items="center"
                justify="center"
                style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                hoverStyle={{ background: paint.hover }}
              >
                <Text fontSize={12} fontWeight="600" color={paint.ink}>
                  Android APK
                </Text>
              </XStack>
            </XStack>
          </YStack>
        </YStack>
      ) : null}
    </>
  )
}

export type RailAccountMenuProps = {
  user?: {
    sub?: string
    name?: string
    email?: string
    avatar?: string
    owner?: string
  } | null
  currentOrg?: BusinessHeaderOrg
  orgs?: readonly BusinessHeaderOrg[]
  onSelectOrg?: (orgName: string) => void
  onCreateOrg?: () => void
  onConnectOrg?: () => void
  accounts?: readonly BusinessHeaderAccount[]
  onSwitchAccount?: (account: BusinessHeaderAccount) => void
  onAddAccount?: () => void
  onSettings?: () => void
  onSignOut?: () => void
}

export function RailAccountMenu({
  user,
  currentOrg,
  orgs = [],
  onSelectOrg,
  onSettings,
}: RailAccountMenuProps) {
  const [open, setOpen] = useState(false)
  const userName = user?.name?.trim() || 'Account'

  return (
    <Popover open={open} onOpenChange={setOpen} placement="right-end" allowFlip stayInFrame>
      <Popover.Trigger asChild>
        <YStack
          {...trigger(`${userName} account`)}
          width={STEP}
          height={STEP}
          rounded={10}
          items="center"
          justify="center"
          hoverStyle={{ background: paint.hover }}
        >
          <OrgMark org={{ name: userName, logo: user?.avatar }} size={24} />
        </YStack>
      </Popover.Trigger>
      <Popover.Content
        role="menu"
        borderWidth={1}
        p={10}
        width={240}
        rounded={10}
        style={{ backgroundColor: paint.sidebar, borderColor: paint.paneEdge, zIndex: 100000 }}
      >
        <YStack gap={6}>
          <Text fontSize={13} fontWeight="600" color={paint.ink}>{userName}</Text>
          <Separator borderColor={paint.rule} />
          {orgs.map((o) => {
            const active = o.name === currentOrg?.name
            return (
              <XStack
                key={o.name}
                {...press(() => {
                  setOpen(false)
                  onSelectOrg?.(o.name)
                }, o.displayName || o.name)}
                px={8}
                py={5}
                rounded={6}
                items="center"
                justify="space-between"
              >
                <Text fontSize={12.5} color={paint.ink}>{o.displayName || o.name}</Text>
                {active ? <Check size={13} color={paint.ink} /> : null}
              </XStack>
            )
          })}
          <XStack items="center" justify="space-between" px={8} py={4}>
            <Text fontSize={12} color={paint.mute}>Theme</Text>
            <ThemeToggle />
          </XStack>
          {onSettings ? (
            <XStack {...press(() => { setOpen(false); onSettings() }, 'Settings')} px={8} py={5} gap={6} items="center">
              <Settings size={13} color={paint.mute} />
              <Text fontSize={12.5} color={paint.ink}>Settings</Text>
            </XStack>
          ) : null}
        </YStack>
      </Popover.Content>
    </Popover>
  )
}
