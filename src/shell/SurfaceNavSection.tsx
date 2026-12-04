/**
 * Contextual per-surface navigation section rendered at the top of `UnifiedSidebar`.
 * Keeps `UnifiedSidebar.tsx` well under the 1,000-line ceiling and isolates surface routes.
 */
import { SizableText, YStack } from '@hanzo/ui'
import {
  Briefcase,
  Building2,
  Calendar,
  ClipboardList,
  Code2,
  Component,
  Database,
  FileText,
  Folder,
  FolderKanban,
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

import { paint } from '~/theme/theme.ts'
import type { AttentionItem, SpaceDeliverable } from '~/workspace/seed.ts'
import { useStudioFiles, type StudioFileKind } from '~/workspaces/studioStore.ts'
import { SectionHead, WorkspaceNavItem } from './SidebarParts.tsx'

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
  attention,
  spaces,
  inboxUnread,
  threadsCount,
  voiceConnected,
  navigate,
}: {
  surfaceId: string
  pathname: string
  attention: readonly AttentionItem[]
  spaces: readonly SpaceDeliverable[]
  inboxUnread: number
  threadsCount: number
  voiceConnected: boolean
  navigate: (path: string) => void
}) {
  const { files: studioFiles } = useStudioFiles()

  if (surfaceId === 'home') {
    const hasRecent = studioFiles.length > 0 || spaces.length > 0 || attention.length > 0
    return (
      <YStack gap={10} data-testid="sidebar-workspaces">
        {studioFiles.length > 0 ? (
          <YStack gap={2}>
            <SectionHead label="RECENT FILES" />
            {studioFiles.slice(0, 5).map((f) => {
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
          </YStack>
        ) : null}

        {spaces.length > 0 ? (
          <YStack gap={2}>
            <SectionHead label="DOCUMENTS" />
            {spaces.slice(0, 4).map((doc) => (
              <WorkspaceNavItem
                key={doc.id}
                label={doc.title}
                icon={<FileText size={13} color={paint.mute} />}
                active={pathname === `/spaces/${doc.id}`}
                onPress={() => navigate(`/spaces/${doc.id}`)}
              />
            ))}
          </YStack>
        ) : null}

        {attention.length > 0 ? (
          <YStack gap={2}>
            <SectionHead label="ACTIVITY" />
            {attention.slice(0, 3).map((item) => (
              <WorkspaceNavItem
                key={item.id}
                label={item.title}
                liveDot={!item.read}
                icon={<Sparkles size={13} color={paint.mute} />}
                active={false}
                onPress={() => navigate(item.targetPath)}
              />
            ))}
          </YStack>
        ) : null}

        {!hasRecent ? (
          <YStack px={10} py={24} gap={6}>
            <SizableText fontSize={12.5} fontWeight="600" style={{ color: paint.ink }}>
              No activity yet
            </SizableText>
            <SizableText fontSize={11.5} lineHeight={17} style={{ color: paint.dim }}>
              Your recent documents, designs, sheets, emails, and chats will appear here.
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

  if (surfaceId === 'inbox' || surfaceId === 'mail') {
    return (
      <YStack gap={2} data-testid="sidebar-workspaces">
        <SectionHead label="TRIAGE" />
        <WorkspaceNavItem
          label="Workspace Inbox"
          badge={inboxUnread > 0 ? String(inboxUnread) : undefined}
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
          label="Threads"
          badge={threadsCount > 0 ? String(threadsCount) : undefined}
          icon={<MessagesSquare size={14} color={paint.mute} />}
          active={false}
          onPress={() => navigate('/threads')}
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
