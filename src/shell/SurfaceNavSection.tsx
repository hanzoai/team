/**
 * Contextual per-surface navigation section rendered at the top of `UnifiedSidebar`.
 * Keeps `UnifiedSidebar.tsx` well under the 1,000-line ceiling and isolates surface routes.
 */
import { SizableText, YStack } from '@hanzo/ui'
import {
  Activity,
  Blocks,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  ClipboardList,
  Code2,
  Component,
  CornerUpLeft,
  Database,
  FileText,
  Folder,
  FolderKanban,
  Hash,
  Home,
  Image,
  Inbox as InboxIcon,
  Layers,
  Mail,
  MessagesSquare,
  PenTool,
  Sparkles,
  SquareCheck,
  Table,
  Users,
  Video,
} from '@hanzogui/lucide-icons-2'

import { useNeedsYouCount } from '~/inbox/pulseStore.ts'
import { paint } from '~/theme/theme.ts'
import type { AttentionItem, SpaceDeliverable, WorkspaceChannel } from '~/workspace/seed.ts'
import { selectHomeConversation, useHomeChats } from '~/workspaces/homeChatStore.ts'
import { useStudioFiles, type StudioFileKind } from '~/workspaces/studioStore.ts'
import { SectionHead, WorkspaceNavItem } from './SidebarParts.tsx'

function parseTimestamp(raw?: string | number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw)
    if (Number.isFinite(parsed)) return parsed
  }
  return 0
}

function relativeAge(ts: number): string | undefined {
  if (!ts) return undefined
  const diffMs = Math.max(0, Date.now() - ts)
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 60) return `${Math.max(1, mins)}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  const days = Math.floor(hrs / 24)
  return `${days}d`
}

function timeBucket(ts: number): 'Last hour' | 'Today' | 'Yesterday' | 'Earlier' {
  if (!ts) return 'Today'
  const diffMs = Math.max(0, Date.now() - ts)
  if (diffMs <= 60 * 60_000) return 'Last hour'
  const now = new Date()
  const d = new Date(ts)
  if (d.toDateString() === now.toDateString()) return 'Today'
  const yest = new Date(now)
  yest.setDate(now.getDate() - 1)
  if (d.toDateString() === yest.toDateString()) return 'Yesterday'
  return 'Earlier'
}

function studioIcon(kind: StudioFileKind) {
  switch (kind) {
    case 'design':
      return Component
    case 'photoshop':
      return Image
    case 'illustrator':
      return PenTool
    case 'spreadsheet':
      return Table
    case 'form':
      return ClipboardList
    case 'folder':
      return Folder
    case 'snippet':
      return Code2
  }
}

export function SurfaceNavSection({
  surfaceId,
  pathname,
  channels = [],
  attention,
  spaces,
  inboxUnread: _inboxUnread,
  threadsCount,
  voiceConnected,
  homeFilter = 'all',
  navigate,
}: {
  surfaceId: string
  pathname: string
  channels?: readonly WorkspaceChannel[]
  attention: readonly AttentionItem[]
  spaces: readonly SpaceDeliverable[]
  inboxUnread: number
  threadsCount: number
  voiceConnected: boolean
  homeFilter?: 'all' | 'unread' | 'ai'
  navigate: (path: string) => void
}) {
  const { files: studioFiles } = useStudioFiles()
  const { conversations: homeChats, activeId: activeHomeChatId } = useHomeChats()
  const needsYouCount = useNeedsYouCount()

  const pulsePrimaryNav = (
    <YStack gap={12}>
      <YStack gap={2} data-testid="sidebar-pulse-nav">
        <SectionHead label="PULSE" />
        <WorkspaceNavItem
          label="Home"
          icon={<Home size={14} color={pathname === '/home' || pathname === '/' ? paint.ink : paint.mute} />}
          active={pathname === '/home' || pathname === '/'}
          onPress={() => {
            selectHomeConversation(null)
            navigate('/home')
          }}
          testId="nav-pulse-home"
        />
        <WorkspaceNavItem
          label="Inbox"
          badge={needsYouCount !== undefined && needsYouCount > 0 ? String(needsYouCount) : undefined}
          liveDot={needsYouCount !== undefined && needsYouCount > 0}
          icon={<InboxIcon size={14} color={pathname.startsWith('/inbox') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/inbox')}
          onPress={() => navigate('/inbox')}
          testId="nav-pulse-inbox"
        />
        <WorkspaceNavItem
          label="Activity"
          icon={<Activity size={14} color={pathname.startsWith('/activity') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/activity')}
          onPress={() => navigate('/activity')}
          testId="nav-pulse-activity"
        />
        <WorkspaceNavItem
          label="Briefing"
          icon={<BookOpen size={14} color={pathname.startsWith('/briefing') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/briefing')}
          onPress={() => navigate('/briefing')}
          testId="nav-pulse-briefing"
        />
        <WorkspaceNavItem
          label="Schedule"
          icon={<CalendarClock size={14} color={pathname.startsWith('/schedule') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/schedule')}
          onPress={() => navigate('/schedule')}
          testId="nav-pulse-schedule"
        />
      </YStack>

      <YStack gap={2} data-testid="sidebar-lower-workspaces">
        <SectionHead label="WORKSPACES" />
        <WorkspaceNavItem
          label="Sessions"
          badge={threadsCount > 0 ? String(threadsCount) : undefined}
          icon={<MessagesSquare size={13} color={pathname.startsWith('/sessions') || pathname.startsWith('/threads') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/sessions') || pathname.startsWith('/threads')}
          onPress={() => navigate('/sessions')}
          testId="nav-ws-sessions"
        />
        <WorkspaceNavItem
          label="Tasks"
          icon={<SquareCheck size={13} color={pathname.startsWith('/issues') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/issues')}
          onPress={() => navigate('/issues')}
          testId="nav-ws-work"
        />
        <WorkspaceNavItem
          label="Agents"
          icon={<Sparkles size={13} color={pathname.startsWith('/agents') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/agents')}
          onPress={() => navigate('/agents')}
          testId="nav-ws-agents"
        />
        <WorkspaceNavItem
          label="Chat"
          icon={<Hash size={13} color={pathname.startsWith('/chat') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/chat')}
          onPress={() => navigate('/chat')}
          testId="nav-ws-chat"
        />
        <WorkspaceNavItem
          label="Mail"
          icon={<Mail size={13} color={pathname.startsWith('/mail') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/mail')}
          onPress={() => navigate('/mail')}
          testId="nav-ws-mail"
        />
        <WorkspaceNavItem
          label="Docs"
          icon={<Layers size={13} color={pathname.startsWith('/spaces') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/spaces')}
          onPress={() => navigate('/spaces')}
          testId="nav-ws-spaces"
        />
        <WorkspaceNavItem
          label="Apps"
          icon={<Blocks size={13} color={pathname.startsWith('/apps') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/apps')}
          onPress={() => navigate('/apps')}
          testId="nav-ws-apps"
        />
      </YStack>
    </YStack>
  )

  if (surfaceId === 'activity' || surfaceId === 'briefing' || surfaceId === 'schedule' || surfaceId === 'inbox') {
    return (
      <YStack gap={12} data-testid="sidebar-workspaces">
        {pulsePrimaryNav}
      </YStack>
    )
  }

  if (surfaceId === 'home') {
    type FeedItem = {
      key: string
      label: string
      kind: 'ai' | 'channel' | 'doc' | 'studio' | 'attention'
      ts: number
      unread: boolean
      active: boolean
      age?: string
      icon: ReturnType<typeof studioIcon> | typeof Hash
      onOpen: () => void
    }

    const feed: FeedItem[] = []
    for (const c of homeChats) {
      feed.push({
        key: `ai-${c.id}`,
        label: c.title,
        kind: 'ai',
        ts: c.updatedAt,
        unread: false,
        active: activeHomeChatId === c.id,
        age: relativeAge(c.updatedAt),
        icon: Sparkles,
        onOpen: () => {
          selectHomeConversation(c.id)
          if (pathname !== '/home') navigate('/home')
        },
      })
    }
    for (const ch of channels.slice(0, 6)) {
      feed.push({
        key: `ch-${ch.id}`,
        label: ch.name,
        kind: 'channel',
        ts: Date.now() - 25 * 60_000,
        unread: (ch.unread ?? 0) > 0,
        active: pathname === `/chat/${ch.id}`,
        icon: Hash,
        onOpen: () => navigate(`/chat/${ch.id}`),
      })
    }
    for (const doc of spaces.slice(0, 6)) {
      const ts = parseTimestamp(doc.updatedAt) || Date.now() - 40 * 60_000
      feed.push({
        key: `doc-${doc.id}`,
        label: doc.title,
        kind: 'doc',
        ts,
        unread: false,
        active: pathname === `/spaces/${doc.id}`,
        icon: FileText,
        onOpen: () => navigate(`/spaces/${doc.id}`),
      })
    }
    for (const f of studioFiles.slice(0, 6)) {
      const ts = parseTimestamp(f.updatedAt) || Date.now() - 10 * 60_000
      feed.push({
        key: `st-${f.id}`,
        label: f.title,
        kind: 'studio',
        ts,
        unread: false,
        active: pathname === `/studio/${f.kind}/${f.id}`,
        age: relativeAge(ts),
        icon: studioIcon(f.kind),
        onOpen: () => navigate(`/studio/${f.kind}/${f.id}`),
      })
    }
    for (const item of attention.slice(0, 8)) {
      const ts = item.createdOn || Date.now() - 90 * 60_000
      feed.push({
        key: `att-${item.id}`,
        label: item.title,
        kind: 'attention',
        ts,
        unread: !item.read,
        active: false,
        age: relativeAge(ts),
        icon: CornerUpLeft,
        onOpen: () => navigate(item.targetPath),
      })
    }

    const filtered = feed
      .filter((item) => {
        if (homeFilter === 'unread') return item.unread
        if (homeFilter === 'ai') return item.kind === 'ai'
        return true
      })
      .sort((a, b) => b.ts - a.ts)

    const bucketOrder: Array<'Last hour' | 'Today' | 'Yesterday' | 'Earlier'> = [
      'Last hour',
      'Today',
      'Yesterday',
      'Earlier',
    ]
    const grouped = bucketOrder
      .map((bucket) => ({
        bucket,
        items: filtered.filter((i) => timeBucket(i.ts) === bucket),
      }))
      .filter((g) => g.items.length > 0)

    return (
      <YStack gap={12} data-testid="sidebar-workspaces">
        {pulsePrimaryNav}
        {grouped.map(({ bucket, items }) => (
          <YStack key={bucket} gap={2}>
            <SectionHead label={bucket} />
            {items.map((item) => {
              const Icon = item.icon
              return (
                <WorkspaceNavItem
                  key={item.key}
                  label={item.label}
                  badge={item.active ? item.age : undefined}
                  liveDot={item.unread}
                  icon={<Icon size={13} color={item.active ? paint.ink : paint.mute} />}
                  active={item.active}
                  onPress={item.onOpen}
                />
              )
            })}
          </YStack>
        ))}

        {grouped.length === 0 ? (
          <YStack px={10} py={24} gap={6}>
            <SizableText fontSize={12.5} fontWeight="600" style={{ color: paint.ink }}>
              {homeFilter === 'all' ? 'No activity yet' : `No ${homeFilter} items`}
            </SizableText>
            <SizableText fontSize={11.5} lineHeight={17} style={{ color: paint.dim }}>
              Your recent AI summaries, channels, documents, files, and mentions appear here.
            </SizableText>
          </YStack>
        ) : null}
      </YStack>
    )
  }

  if (surfaceId === 'tracker') {
    return (
      <YStack gap={2} data-testid="sidebar-workspaces">
        <SectionHead label="TASK VIEWS" />
        <WorkspaceNavItem
          label="My tasks"
          icon={<SquareCheck size={14} color={pathname.startsWith('/mine') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/mine')}
          onPress={() => navigate('/mine')}
          testId="nav-ws-mine"
        />
        <WorkspaceNavItem
          label="All tasks"
          icon={<SquareCheck size={14} color={pathname.startsWith('/issues') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/issues')}
          onPress={() => navigate('/issues')}
          testId="nav-ws-work"
        />
        <WorkspaceNavItem
          label="Projects"
          icon={<FolderKanban size={14} color={pathname.startsWith('/projects') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/projects')}
          onPress={() => navigate('/projects')}
          testId="nav-ws-projects"
        />
        <WorkspaceNavItem
          label="Files"
          icon={<FileText size={14} color={pathname.startsWith('/files') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/files')}
          onPress={() => navigate('/files')}
          testId="nav-ws-files"
        />
      </YStack>
    )
  }

  if (surfaceId === 'mail') {
    return (
      <YStack gap={2} data-testid="sidebar-workspaces">
        <SectionHead label="TRIAGE" />
        <WorkspaceNavItem
          label="Inbox"
          badge={needsYouCount !== undefined && needsYouCount > 0 ? String(needsYouCount) : undefined}
          icon={<InboxIcon size={14} color={pathname.startsWith('/inbox') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/inbox')}
          onPress={() => navigate('/inbox')}
          testId="nav-ws-inbox"
        />
        <WorkspaceNavItem
          label="Email Triage"
          icon={<Mail size={14} color={pathname.startsWith('/mail') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/mail')}
          onPress={() => navigate('/mail')}
          testId="nav-ws-mail"
        />
        <WorkspaceNavItem
          label="Sessions"
          badge={threadsCount > 0 ? String(threadsCount) : undefined}
          icon={<MessagesSquare size={14} color={paint.mute} />}
          active={false}
          onPress={() => navigate('/sessions')}
          testId="nav-ws-threads"
        />
      </YStack>
    )
  }

  if (surfaceId === 'spaces' || surfaceId === 'databases') {
    return (
      <YStack gap={2} data-testid="sidebar-workspaces">
        <SectionHead label="DOCS, CANVAS & DATA" />
        <WorkspaceNavItem
          label="All documents"
          icon={<Layers size={14} color={pathname.startsWith('/spaces') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/spaces')}
          onPress={() => navigate('/spaces')}
          testId="nav-ws-spaces"
        />
        <WorkspaceNavItem
          label="2D Canvas"
          icon={<FolderKanban size={14} color={pathname.startsWith('/canvas') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/canvas')}
          onPress={() => navigate('/canvas')}
          testId="nav-ws-canvas"
        />
        <WorkspaceNavItem
          label="Databases"
          icon={<Database size={14} color={pathname.startsWith('/databases') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/databases')}
          onPress={() => navigate('/databases')}
          testId="nav-ws-databases"
        />
        <WorkspaceNavItem
          label="Creative Studio"
          icon={<Component size={14} color={pathname.startsWith('/studio') ? paint.ink : paint.mute} />}
          active={pathname === '/studio'}
          onPress={() => navigate('/studio')}
          testId="nav-ws-studio"
        />
        {studioFiles.slice(0, 6).map((f) => {
          const Icon = studioIcon(f.kind)
          return (
            <WorkspaceNavItem
              key={f.id}
              label={f.title}
              badge={f.ext || undefined}
              icon={<Icon size={13} color={paint.mute} />}
              active={pathname === `/studio/${f.kind}/${f.id}`}
              onPress={() => navigate(`/studio/${f.kind}/${f.id}`)}
            />
          )
        })}
        {spaces.slice(0, 6).map((doc) => (
          <WorkspaceNavItem
            key={doc.id}
            label={doc.title}
            icon={<FileText size={13} color={paint.mute} />}
            active={pathname === `/spaces/${doc.id}`}
            onPress={() => navigate(`/spaces/${doc.id}`)}
          />
        ))}
      </YStack>
    )
  }

  if (surfaceId === 'calls') {
    return (
      <YStack gap={2} data-testid="sidebar-workspaces">
        <SectionHead label="CALLS & HQ" />
        <WorkspaceNavItem
          label="Recordings & Transcripts"
          icon={<Video size={14} color={pathname.startsWith('/calls') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/calls')}
          onPress={() => navigate('/calls')}
          testId="nav-ws-calls"
        />
        <WorkspaceNavItem
          label="Live Virtual HQ"
          liveDot={voiceConnected}
          icon={<Building2 size={14} color={pathname.startsWith('/office') ? paint.ink : paint.mute} />}
          active={pathname.startsWith('/office')}
          onPress={() => navigate('/office')}
          testId="nav-ws-office"
        />
      </YStack>
    )
  }

  if (surfaceId === 'crm') {
    return (
      <YStack gap={2} data-testid="sidebar-workspaces">
        <SectionHead label="RECORDS" />
        <WorkspaceNavItem
          label="People"
          icon={<Users size={14} color={pathname === '/crm' || pathname === '/crm/people' ? paint.ink : paint.mute} />}
          active={pathname === '/crm' || pathname === '/crm/people'}
          onPress={() => navigate('/crm')}
        />
        <WorkspaceNavItem
          label="Companies"
          icon={<Building2 size={14} color={pathname === '/crm/companies' ? paint.ink : paint.mute} />}
          active={pathname === '/crm/companies'}
          onPress={() => navigate('/crm/companies')}
        />
        <WorkspaceNavItem
          label="Deals"
          icon={<Briefcase size={14} color={pathname === '/crm/deals' ? paint.ink : paint.mute} />}
          active={pathname === '/crm/deals'}
          onPress={() => navigate('/crm/deals')}
        />
      </YStack>
    )
  }

  if (surfaceId === 'calendar') {
    return (
      <YStack gap={2} data-testid="sidebar-workspaces">
        <SectionHead label="SCHEDULE" />
        <WorkspaceNavItem
          label="This week"
          icon={<Calendar size={14} color={paint.ink} />}
          active={true}
          onPress={() => navigate('/calendar')}
        />
        <WorkspaceNavItem
          label="Calls & Recordings"
          icon={<Video size={14} color={paint.mute} />}
          active={false}
          onPress={() => navigate('/calls')}
          testId="nav-ws-calls"
        />
      </YStack>
    )
  }

  return (
    <YStack gap={2} data-testid="sidebar-workspaces">
      <WorkspaceNavItem
        label="Threads"
        badge={threadsCount > 0 ? String(threadsCount) : undefined}
        icon={<MessagesSquare size={14} color={pathname === '/threads' ? paint.ink : paint.mute} />}
        active={pathname === '/threads'}
        onPress={() => navigate('/threads')}
        testId="nav-ws-threads"
      />
      <WorkspaceNavItem
        label="People & Bots"
        icon={<Users size={14} color={pathname === '/people' ? paint.ink : paint.mute} />}
        active={pathname === '/people'}
        onPress={() => navigate('/people')}
        testId="nav-ws-people"
      />
      <WorkspaceNavItem
        label="Agents & Routines"
        icon={<Sparkles size={14} color={pathname === '/agents' ? paint.ink : paint.mute} />}
        active={pathname === '/agents'}
        onPress={() => navigate('/agents')}
        testId="nav-ws-agents"
      />
    </YStack>
  )
}
