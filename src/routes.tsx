/**
 * EVERY ADDRESS HANZO TEAM ANSWERS.
 *
 * Composes the unified 4-column Discord × Mattermost × Hanzo v8.8 `<Shell>` once
 * around every workspace stage. Deep links (`/agents/:id`, `/docs/:id`,
 * `/calendar`, `/mail`, `/settings/:tab`, `/admin`) resolve intentionally with
 * zero silent bounces to `/chat`.
 */
import { SizableText, toast, XStack, YStack } from '@hanzo/ui'
import { Compass, Settings2 } from '@hanzogui/lucide-icons-2'
import { useEffect, type ReactNode } from 'react'
import type { RouteObject } from 'react-router'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'

import {
  AppDetailScreen,
  AppsNav,
  AppsScreen,
  BuildScreen,
  ContactScreen,
  ManageScreen,
  PartnerScreen,
} from '~/apps/Apps.tsx'
import { ToHanzoBot } from '~/bots/ToHanzoBot.tsx'
import { Directory } from '~/chat/Directory.tsx'
import { EngineeringStage } from '~/chat/EngineeringStage.tsx'
import { CrmScreen, RETIRED, Retired } from '~/crm/Crm'
import { useSpace } from '~/data/space.tsx'
import { Files } from '~/handoff/Files.tsx'
import { openSettingsModal } from '~/settings/SettingsModal.tsx'
import { resolveSettingsTab, type CanonicalSettingsTab } from '~/settings/settingsRoute.ts'
import { launchPathFor, readTeamSettings } from '~/settings/preferences.ts'
import { press } from '~/shell/press.ts'
import { Shell } from '~/shell'
import { paint, round } from '~/theme/theme.ts'
import { AllProjectsScreen } from '~/tracker/ProjectsWorkspace'
import { ActivityWorkspace } from '~/workspaces/ActivityWorkspace.tsx'
import { AgentsWorkspace } from '~/workspaces/AgentsWorkspace.tsx'
import { BriefingWorkspace } from '~/workspaces/BriefingWorkspace.tsx'
import { CalendarWorkspace } from '~/workspaces/CalendarWorkspace.tsx'
import { CallsWorkspace } from '~/workspaces/CallsWorkspace.tsx'
import { CanvasWorkspace } from '~/workspaces/CanvasWorkspace.tsx'
import { DatabasesWorkspace } from '~/workspaces/DatabasesWorkspace.tsx'
import { HomeWorkspace } from '~/workspaces/HomeWorkspace.tsx'
import { InboxWorkspace } from '~/workspaces/InboxWorkspace.tsx'
import { MailWorkspace } from '~/workspaces/MailWorkspace.tsx'
import { MemoryWorkspace } from '~/workspaces/MemoryWorkspace.tsx'
import { OfficeWorkspace } from '~/workspaces/OfficeWorkspace.tsx'
import { ScheduleWorkspace } from '~/workspaces/ScheduleWorkspace.tsx'
import { SpacesWorkspace } from '~/workspaces/SpacesWorkspace.tsx'
import { StudioWorkspace } from '~/workspaces/StudioWorkspace.tsx'
import { ThreadsWorkspace } from '~/workspaces/ThreadsWorkspace.tsx'
import { WorkWorkspace } from '~/workspaces/WorkWorkspace.tsx'

const ProjectRoot = () => {
  const { id } = useParams()
  return <Navigate to={id ? `/projects/${id}/issues` : '/projects'} replace />
}

const DocsDeepLink = () => {
  const { id } = useParams()
  return <Navigate to={id ? `/spaces/${encodeURIComponent(id)}` : '/spaces'} replace />
}

const SettingsDeepLink = ({ defaultTab = 'general' }: { defaultTab?: CanonicalSettingsTab }) => {
  const { tab } = useParams()
  const resolved = resolveSettingsTab(tab, defaultTab)

  useEffect(() => {
    openSettingsModal(resolved)
  }, [resolved])

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="settings-route-stage">
      <XStack
        height={48}
        px={18}
        items="center"
        justify="space-between"
        gap={10}
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <XStack items="center" gap={8}>
          <Settings2 size={15} color={paint.ink} />
          <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
            {defaultTab === 'access' ? 'Admin & Access' : 'Workspace Settings'}
          </SizableText>
        </XStack>
        <XStack
          {...press(() => openSettingsModal(resolved), 'Open Settings')}
          height={28}
          px={12}
          rounded={round.pill}
          borderWidth={1}
          items="center"
          style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
          hoverStyle={{ background: paint.hover }}
        >
          <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
            Open settings
          </SizableText>
        </XStack>
      </XStack>
      <HomeWorkspace />
    </YStack>
  )
}

const QUICK_DESTINATIONS: ReadonlyArray<readonly [string, string]> = [
  ['Home', '/home'],
  ['Inbox', '/inbox'],
  ['Activity', '/activity'],
  ['Briefing', '/briefing'],
  ['Schedule', '/schedule'],
  ['Chat', '/chat'],
  ['Tasks', '/issues'],
  ['Agents', '/agents'],
  ['Settings', '/settings'],
]

const WorkspaceNotFound = () => {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  return (
    <YStack
      flex={1}
      minW={0}
      minH={0}
      items="center"
      justify="center"
      px={24}
      py={32}
      style={{ backgroundColor: paint.panel }}
      data-testid="workspace-not-found"
    >
      <YStack
        width="100%"
        maxW={480}
        p={24}
        gap={14}
        rounded={14}
        borderWidth={1}
        items="center"
        style={{ backgroundColor: paint.card, borderColor: paint.border }}
      >
        <YStack
          width={38}
          height={38}
          rounded={10}
          borderWidth={1}
          items="center"
          justify="center"
          style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
        >
          <Compass size={18} color={paint.ink} />
        </YStack>
        <YStack gap={6} items="center">
          <SizableText fontSize={16} fontWeight="600" style={{ color: paint.ink, textAlign: 'center' }}>
            Workspace route not found
          </SizableText>
          <SizableText
            fontSize={12.5}
            style={{ color: paint.mute, fontFamily: 'var(--font-mono)', textAlign: 'center', wordBreak: 'break-all' }}
          >
            {pathname}
          </SizableText>
          <SizableText fontSize={13} lineHeight={20} style={{ color: paint.dim, textAlign: 'center' }}>
            This link does not match a workspace section. Choose a destination below to continue.
          </SizableText>
        </YStack>
        <XStack flexWrap="wrap" justify="center" gap={8} pt={4}>
          {QUICK_DESTINATIONS.map(([label, path]) => (
            <XStack
              key={path}
              {...press(() => navigate(path), `Go to ${label}`)}
              height={30}
              px={12}
              rounded={round.pill}
              borderWidth={1}
              items="center"
              style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
            >
              <SizableText fontSize={12.5} fontWeight="500" style={{ color: paint.ink }}>
                {label}
              </SizableText>
            </XStack>
          ))}
        </XStack>
      </YStack>
    </YStack>
  )
}

const Landing = () => <Navigate to={launchPathFor(readTeamSettings().defaultLaunchView)} replace />

/** What a landing link did, said once however many stages mount after it. */
let said: string | null = null

const LinkNotice = () => {
  const { notice } = useSpace()
  useEffect(() => {
    if (!notice || notice === said) return
    said = notice
    toast.info(notice, { duration: 10_000 })
  }, [notice])
  return null
}

const stage = (view: ReactNode) => (
  <Shell>
    <LinkNotice />
    {view}
  </Shell>
)

const apps = (view: ReactNode) => (
  <Shell nav={<AppsNav />}>
    {view}
  </Shell>
)

export const routes: RouteObject[] = [
  { path: '/', element: <Landing /> },
  { path: '/login', element: <Landing /> },
  { path: '/auth', element: <Landing /> },
  { path: '/auth/callback', element: <Landing /> },
  { path: '/auth/callback/*', element: <Landing /> },

  // Hanzo v8.8 Core Workspaces + Pulse IA (hanzo-inc/app#650)
  { path: '/home', element: stage(<HomeWorkspace />) },
  { path: '/overview', element: <Navigate to="/home" replace /> },
  { path: '/inbox', element: stage(<InboxWorkspace />) },
  { path: '/activity', element: stage(<ActivityWorkspace />) },
  { path: '/briefing', element: stage(<BriefingWorkspace />) },
  { path: '/schedule', element: stage(<ScheduleWorkspace />) },
  { path: '/sessions', element: stage(<ThreadsWorkspace />) },
  { path: '/mail', element: stage(<MailWorkspace />) },
  { path: '/threads', element: stage(<ThreadsWorkspace />) },
  { path: '/office', element: stage(<OfficeWorkspace />) },
  { path: '/calls', element: stage(<CallsWorkspace />) },
  { path: '/meet', element: <Navigate to="/office" replace /> },
  { path: '/meet/:room', element: <Navigate to="/office" replace /> },
  { path: '/spaces', element: stage(<SpacesWorkspace />) },
  { path: '/spaces/:id', element: stage(<SpacesWorkspace />) },
  { path: '/studio', element: stage(<StudioWorkspace />) },
  { path: '/studio/:kind', element: stage(<StudioWorkspace />) },
  { path: '/studio/:kind/:id', element: stage(<StudioWorkspace />) },
  { path: '/databases', element: stage(<DatabasesWorkspace />) },
  { path: '/canvas', element: stage(<CanvasWorkspace />) },
  { path: '/files', element: stage(<Files />) },
  { path: '/docs', element: <Navigate to="/spaces" replace /> },
  { path: '/docs/:id', element: <DocsDeepLink /> },
  { path: '/calendar', element: stage(<CalendarWorkspace />) },
  { path: '/cal', element: <Navigate to="/calendar" replace /> },
  { path: '/memory', element: stage(<MemoryWorkspace />) },

  // Settings & Admin Deep Links
  { path: '/settings', element: stage(<SettingsDeepLink defaultTab="general" />) },
  { path: '/settings/:tab', element: stage(<SettingsDeepLink defaultTab="general" />) },
  { path: '/admin', element: stage(<SettingsDeepLink defaultTab="access" />) },
  { path: '/admin/:tab', element: stage(<SettingsDeepLink defaultTab="access" />) },

  // Discord × Mattermost Channels & DMs
  { path: '/chat', element: stage(<EngineeringStage />) },
  { path: '/chat/:id', element: stage(<EngineeringStage />) },

  // Linear-grade Issues, Kanban, List, Timeline & YAML Objectives
  { path: '/issues', element: stage(<WorkWorkspace />) },
  { path: '/issues/:view', element: stage(<WorkWorkspace />) },
  { path: '/mine', element: stage(<WorkWorkspace mine />) },
  { path: '/mine/:view', element: stage(<WorkWorkspace mine />) },
  { path: '/projects', element: stage(<AllProjectsScreen />) },
  { path: '/projects/:id', element: <ProjectRoot /> },
  { path: '/projects/:id/issues', element: stage(<WorkWorkspace />) },
  { path: '/projects/:id/issues/:view', element: stage(<WorkWorkspace />) },
  { path: '/projects/:id/:page', element: <ProjectRoot /> },

  // Bots, Agents & CRM
  { path: '/bots', element: stage(<ToHanzoBot />) },
  { path: '/agents', element: stage(<AgentsWorkspace />) },
  { path: '/agents/:id', element: stage(<AgentsWorkspace />) },
  { path: '/crm', element: stage(<CrmScreen />) },
  ...RETIRED.map((s) => ({ path: `/crm/${s}`, element: <Retired /> })),
  { path: '/crm/:tab', element: stage(<CrmScreen />) },
  { path: '/crm/:tab/:id', element: stage(<CrmScreen />) },

  { path: '/apps', element: apps(<AppsScreen />) },
  { path: '/apps/collections/:slug', element: apps(<AppsScreen />) },
  { path: '/apps/categories/:slug', element: apps(<AppsScreen />) },
  { path: '/apps/manage', element: apps(<ManageScreen />) },
  { path: '/apps/build', element: apps(<BuildScreen />) },
  { path: '/apps/partners', element: apps(<PartnerScreen />) },
  { path: '/apps/contact', element: apps(<ContactScreen />) },
  { path: '/apps/:appId', element: apps(<AppDetailScreen />) },
  { path: '/overview', element: <Navigate to="/chat" replace /> },
  { path: '/agents', element: <Navigate to="/chat" replace /> },
  { path: '/agents/:id', element: <Navigate to="/chat" replace /> },
  { path: '/calendar', element: <Navigate to="/chat" replace /> },
  { path: '/cal', element: <Navigate to="/chat" replace /> },
  { path: '/time', element: <Navigate to="/chat" replace /> },
  { path: '/meet', element: <Navigate to="/chat" replace /> },
  { path: '/inbox', element: <Navigate to="/chat" replace /> },
  { path: '/docs', element: <Navigate to="/chat" replace /> },
  { path: '/files', element: <Navigate to="/chat" replace /> },
  { path: '/mail', element: <Navigate to="/chat" replace /> },
  { path: '/admin', element: <Navigate to="/chat" replace /> },
  { path: '/settings', element: <Navigate to="/chat" replace /> },
  { path: '/people', element: <Navigate to="/directory" replace /> },
  { path: '/directory', element: stage(<Directory />) },
  { path: '*', element: stage(<WorkspaceNotFound />) },
]
