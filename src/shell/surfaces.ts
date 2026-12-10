/**
 * Core top-level workspace surfaces in Hanzo Team — unified obsidian rail.
 */
import {
  Blocks,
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
  { id: 'memory', label: 'Memory', icon: Brain, path: '/memory' },
  { id: 'directory', label: 'Directory', icon: Users, path: '/directory' },
  { id: 'bots', label: 'Bots', icon: Bot, path: '/bots' },
  { id: 'apps', label: 'Apps & Marketplace', icon: Blocks, path: '/apps' },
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
