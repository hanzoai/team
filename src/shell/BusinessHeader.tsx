'use client'

/**
 * Top 38px `#000000` Frameless Desktop Bar + Centered `#141417` Omnibox (`Ctrl+K`)
 *
 * Left:   [F-menu], [PanelLeft], [<], [>]
 * Center: Sleek `#141417` `Search or ask anything` omnibox (channels, threads, issues, spaces, memory, or @vi)
 * Right:  `— □ ×` native Tauri window controls
 */
import { DESKTOP_INSET, isDesktopApp, isMacDesktop } from '~/data/desktop.ts'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Input, Popover, Separator, Text, XStack, YStack } from '@hanzo/gui'
import {
  ArrowRight,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Hash,
  PanelLeft,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  SquareCheck,
  X,
} from '@hanzogui/lucide-icons-2'
import { OrgMark, ThemeToggle } from '@hanzo/ui/product'
import { openSettingsModal } from '~/settings/SettingsModal.tsx'
import { paint, ring } from '~/theme/theme.ts'
import {
  openDmWithMember,
  sendWorkspaceMessage,
  setPhoneModalOpen,
  useWorkspace,
} from '~/workspace/store.ts'
import { DesktopAppMenu, DesktopWindowControls, dragDesktopWindow, toggleDesktopMaximize } from './DesktopWindowChrome.tsx'
import { STEP } from './measure.ts'
import { press } from './press.ts'
import { matchTeamShortcut } from './unified.ts'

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
  { id: 'ws-home', kind: 'surface' as const, label: 'Home — Workspace Briefing', desc: 'Overview, inbox notifications & quick dispatch', path: '/home' },
  { id: 'ws-inbox', kind: 'surface' as const, label: 'Inbox — Mentions & Approvals', desc: 'Mentions, direct messages & pending approvals', path: '/inbox' },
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
  navOpen = false,
  onToggleNav,
  leftSlot,
  rightSlot,
  onNavigate,
}: BusinessHeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [viAnswer, setViAnswer] = useState<string | null>(null)
  const { channels, roster, spaces, memory, phoneModalOpen } = useWorkspace()
  const isDesktop = isDesktopApp()
  const isMac = isMacDesktop()
  const inset = isDesktop && isMac ? DESKTOP_INSET : 0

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
      {isDesktop ? (
        <XStack
          render="header"
          height={36}
          px={8}
          items="center"
          justify="space-between"
          shrink={0}
          borderBottomWidth={1}
          data-slot="title-bar"
          data-tauri-drag-region=""
          onMouseDown={dragDesktopWindow}
          onDoubleClick={toggleDesktopMaximize}
          style={{
            backgroundColor: paint.ground,
            borderBottomColor: paint.barRule,
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
          }}
          data-testid="hanzo-business-header"
        >
      {/* LEFT: [F-menu], [PanelLeft], [<], [>] */}
      <XStack
        items="center"
        gap={3}
        pl={inset}
        minW={148}
        shrink={0}
        data-tauri-drag-region={isDesktop ? '' : undefined}
      >
        <DesktopAppMenu onNavigate={jumpTo} />
        {leftSlot}
        {onToggleNav ? (
          <XStack
            {...press(onToggleNav, navOpen ? 'Collapse sidebar (Ctrl+B)' : 'Expand sidebar (Ctrl+B)')}
            width={26}
            height={26}
            rounded={6}
            items="center"
            justify="center"
            hoverStyle={{ background: paint.hover }}
            data-testid="toggle-team-sidebar"
            data-tauri-drag-region="false"
          >
            <PanelLeft size={14} color={paint.mute} />
          </XStack>
        ) : null}
        <XStack
          {...press(() => {
            if (typeof window !== 'undefined') window.history.back()
          }, 'Go back')}
          width={24}
          height={24}
          rounded={6}
          items="center"
          justify="center"
          hoverStyle={{ background: paint.hover }}
          data-tauri-drag-region="false"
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
          hoverStyle={{ background: paint.hover }}
          data-tauri-drag-region="false"
        >
          <ChevronRight size={14} color={paint.dim} />
        </XStack>
      </XStack>

      {/* CENTER: Sleek omnibox (`Search or ask anything` · Ctrl+K) */}
      <XStack
        flex={1}
        items="center"
        justify="center"
        px={12}
        minW={0}
        data-tauri-drag-region={isDesktop ? '' : undefined}
      >
        <XStack
          {...press(() => setSearchOpen(true), 'Search or ask anything (Ctrl+K)')}
          width="100%"
          maxW={420}
          height={26}
          px={10}
          rounded={7}
          borderWidth={1}
          items="center"
          justify="center"
          gap={7}
          style={{
            backgroundColor: paint.omnibox,
            borderColor: paint.omniboxEdge,
          }}
          hoverStyle={{ borderColor: paint.border }}
          focusVisibleStyle={ring}
          data-testid="top-omnibox-trigger"
          data-tauri-drag-region="false"
        >
          <Search size={12} color={paint.dim} />
          <Text fontSize={12} color={paint.mute} numberOfLines={1}>
            Search or ask anything
          </Text>
          <Text fontSize={10.5} color={paint.dim} style={{ marginLeft: 4 }}>
            Ctrl+K
          </Text>
        </XStack>
      </XStack>

      {/* RIGHT: Settings gear + Window controls */}
      <XStack
        items="center"
        justify="flex-end"
        gap={4}
        minW={148}
        shrink={0}
        data-tauri-drag-region={isDesktop ? '' : undefined}
      >
        {rightSlot}
        <XStack
          {...press(() => openSettingsModal('general'), 'Settings (Ctrl+,)')}
          width={26}
          height={26}
          rounded={6}
          items="center"
          justify="center"
          hoverStyle={{ background: paint.hover }}
          focusVisibleStyle={ring}
          data-testid="header-settings-trigger"
          data-tauri-drag-region="false"
        >
          <Settings size={14} color={paint.mute} />
        </XStack>
        <DesktopWindowControls />
      </XStack>
        </XStack>
      ) : null}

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
          {...press(() => setOpen(!open), `${userName} account`)}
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
