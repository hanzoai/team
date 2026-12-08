/**
<<<<<<< HEAD
 * WHAT THE PRODUCT CONTAINS. One table, and it is the only one.
 *
 * A surface is a top-level area: the rail switches between them and each owns a
 * root address. Adding one is an entry here and nothing else — the rail reads
 * this list and so does `routes.tsx`, so a surface cannot be reachable from the
 * rail and missing from the router, which is how a product ends up with a glyph
 * that goes nowhere.
 *
 * What is NOT a surface: the aside. It coexists with every screen rather than
 * being a place you go, so it has no address and no slot of its own — the bell
 * toggles it.
 *
 * The order is the rail's: chat, bots, tracker, CRM, apps, with the bell above them and the
 * add control below.
 */
import { Blocks, Bot, Briefcase, MessagesSquare, SquareCheck } from '@hanzogui/lucide-icons-2'
=======
 * Core top-level workspace surfaces in Hanzo Team — unified obsidian rail.
 */
import {
  Bot,
  Brain,
  Briefcase,
  Calendar,
  Database,
  Home,
  Inbox,
  Layers,
  Mail,
  MessagesSquare,
  Phone,
  Sparkles,
  SquareCheck,
  Users,
} from '@hanzogui/lucide-icons-2'
>>>>>>> origin/main

export type Glyph = typeof SquareCheck

export type Surface = {
  id: string
  label: string
  icon: Glyph
  path: string
}

export const SURFACES: readonly Surface[] = [
  { id: 'home', label: 'Home', icon: Home, path: '/home' },
  { id: 'inbox', label: 'Inbox', icon: Inbox, path: '/inbox' },
  { id: 'mail', label: 'Mail', icon: Mail, path: '/mail' },
  { id: 'chat', label: 'Chat', icon: MessagesSquare, path: '/chat' },
  { id: 'tracker', label: 'Tasks', icon: SquareCheck, path: '/issues' },
  { id: 'spaces', label: 'Docs', icon: Layers, path: '/spaces' },
  { id: 'databases', label: 'Databases', icon: Database, path: '/databases' },
  { id: 'calendar', label: 'Calendar', icon: Calendar, path: '/calendar' },
  { id: 'agents', label: 'Agents & Routines', icon: Sparkles, path: '/agents' },
  { id: 'calls', label: 'Calls & HQ', icon: Phone, path: '/calls' },
  { id: 'crm', label: 'CRM', icon: Briefcase, path: '/crm' },
<<<<<<< HEAD
  { id: 'apps', label: 'Apps & Marketplace', icon: Blocks, path: '/apps' },
=======
  { id: 'memory', label: 'Memory', icon: Brain, path: '/memory' },
  { id: 'people', label: 'People', icon: Users, path: '/people' },
  { id: 'bots', label: 'Bots', icon: Bot, path: '/bots' },
>>>>>>> origin/main
]

export const surfaceAt = (pathname: string): Surface | undefined =>
  SURFACES.find(
    (s) =>
      pathname === s.path ||
      pathname.startsWith(`${s.path}/`) ||
      (s.id === 'home' && (pathname === '/overview' || pathname.startsWith('/overview/'))) ||
      (s.id === 'chat' && (pathname === '/threads' || pathname.startsWith('/threads/'))) ||
      (s.id === 'calls' && (pathname === '/office' || pathname.startsWith('/office/'))) ||
      (s.id === 'spaces' && (pathname === '/docs' || pathname.startsWith('/docs/') || pathname === '/canvas' || pathname.startsWith('/canvas/') || pathname === '/studio' || pathname.startsWith('/studio/'))) ||
      (s.id === 'calendar' && (pathname === '/cal' || pathname.startsWith('/cal/'))) ||
      (s.id === 'tracker' &&
        (pathname === '/mine' ||
          pathname.startsWith('/mine/') ||
          pathname === '/projects' ||
          pathname.startsWith('/projects/') ||
          pathname === '/files' ||
          pathname.startsWith('/files/'))),
  )
