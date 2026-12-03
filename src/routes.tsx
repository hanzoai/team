/**
 * EVERY ADDRESS THIS CLIENT ANSWERS, and the only module that knows both a
 * navigator and a view.
 *
 * The shell is composed HERE rather than inside each surface, so a surface
 * cannot forget it and no two surfaces can draw it differently — one rail, one
 * navigator column, one aside, whatever screen is showing. A surface component
 * renders only its own region.
 *
 * The rail's list lives in `~/shell/surfaces`, and the paths below are that
 * table's. A surface reachable from the rail and missing here is a glyph that
 * goes nowhere, which is exactly what one declaration prevents.
 *
 * A board's default view is the board's own address, so Kanban has one address
 * and not two. The splat ranks last and catches every address this product ever
 * answered and no longer does, so a stale bookmark is a redirect rather than
 * the router's own error page.
 */
import type { ReactNode } from 'react'
import type { RouteObject } from 'react-router'
import { Navigate, useParams } from 'react-router'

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
import { AgentPane, Chat, Channels } from '~/chat'
import { CrmNav, CrmScreen, RETIRED, Retired } from '~/crm/Crm'
import { Inbox } from '~/inbox'
import { Nav } from '~/nav'
import { Shell } from '~/shell'
import { Tracker } from '~/tracker'
import { AllProjectsScreen } from '~/tracker/ProjectsWorkspace'

const ProjectRoot = () => {
  const { id } = useParams()
  return <Navigate to={id ? `/projects/${id}/issues` : '/projects'} replace />
}

/**
 * Where a visit starts: the thread-focused workspace (`/chat`), with the
 * left organization rail, channel & bot navigator, active conversation, and agent pane.
 */
const Landing = () => <Navigate to="/chat" replace />

const tracker = (view: ReactNode) => (
  <Shell nav={<Nav />} aside={<Inbox />}>
    {view}
  </Shell>
)

const chat = (view: ReactNode) => (
  <Shell nav={<Channels />} aside={<AgentPane />}>
    {view}
  </Shell>
)

const crm = (view: ReactNode) => (
  <Shell nav={<CrmNav />}>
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

  { path: '/issues', element: tracker(<Tracker />) },
  { path: '/issues/:view', element: tracker(<Tracker />) },
  { path: '/mine', element: tracker(<Tracker mine />) },
  { path: '/mine/:view', element: tracker(<Tracker mine />) },
  { path: '/projects', element: tracker(<AllProjectsScreen />) },
  { path: '/projects/:id', element: <ProjectRoot /> },
  { path: '/projects/:id/issues', element: tracker(<Tracker />) },
  { path: '/projects/:id/issues/:view', element: tracker(<Tracker />) },
  { path: '/projects/:id/:page', element: <ProjectRoot /> },

  { path: '/chat', element: chat(<Chat />) },
  { path: '/chat/:id', element: chat(<Chat />) },

  // One bot up close is hanzo.bot's app; this address hands over to it, in the
  // open space's org. Bots as teammates are in Chat.
  {
    path: '/bots',
    element: (
      <Shell nav={null}>
        <ToHanzoBot />
      </Shell>
    ),
  },

  // The CRM (@hanzo/crm): People at /crm, each object at /crm/:tab, a record at /crm/:tab/:id.
  // An address the CRM replaced (/crm/leads, /crm/customers) lands inside it on what replaced it.
  { path: '/crm', element: crm(<CrmScreen />) },
  ...RETIRED.map((s) => ({ path: `/crm/${s}`, element: <Retired /> })),
  { path: '/crm/:tab', element: crm(<CrmScreen />) },
  { path: '/crm/:tab/:id', element: crm(<CrmScreen />) },

  // In-workspace Apps & Agents Marketplace (/apps)
  { path: '/apps', element: apps(<AppsScreen />) },
  { path: '/apps/collections/:slug', element: apps(<AppsScreen />) },
  { path: '/apps/categories/:slug', element: apps(<AppsScreen />) },
  { path: '/apps/manage', element: apps(<ManageScreen />) },
  { path: '/apps/build', element: apps(<BuildScreen />) },
  { path: '/apps/partners', element: apps(<PartnerScreen />) },
  { path: '/apps/contact', element: apps(<ContactScreen />) },
  { path: '/apps/:appId', element: apps(<AppDetailScreen />) },

  // Surfaces that held only invented content are gone; their addresses land on something real.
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
  { path: '/people', element: <Navigate to="/crm" replace /> },

  { path: '*', element: <Navigate to="/chat" replace /> },
]
