/**
 * The top-level sections of Hanzo Team: what the rail lists, and which one a
 * path belongs to. Names and paths only, so it loads where a glyph cannot (the
 * tab title's test runs in plain Node).
 */
export const SECTIONS = [
  { id: 'home', label: 'Home', path: '/home' },
  { id: 'inbox', label: 'Inbox', path: '/inbox' },
  { id: 'mail', label: 'Mail', path: '/mail' },
  { id: 'chat', label: 'Chat', path: '/chat' },
  { id: 'tracker', label: 'Tasks', path: '/issues' },
  { id: 'spaces', label: 'Docs', path: '/spaces' },
  { id: 'databases', label: 'Databases', path: '/databases' },
  { id: 'calendar', label: 'Calendar', path: '/calendar' },
  { id: 'agents', label: 'Agents & Routines', path: '/agents' },
  { id: 'calls', label: 'Calls & HQ', path: '/calls' },
  { id: 'crm', label: 'CRM', path: '/crm' },
  { id: 'memory', label: 'Memory', path: '/memory' },
  { id: 'people', label: 'People', path: '/people' },
  { id: 'bots', label: 'Bots', path: '/bots' },
] as const

export type Section = (typeof SECTIONS)[number]

export const sectionAt = (pathname: string): Section | undefined =>
  SECTIONS.find(
    (s) =>
      pathname === s.path ||
      pathname.startsWith(`${s.path}/`) ||
      (s.id === 'home' && (pathname === '/overview' || pathname.startsWith('/overview/'))) ||
      (s.id === 'chat' && (pathname === '/threads' || pathname.startsWith('/threads/'))) ||
      (s.id === 'calls' && (pathname === '/office' || pathname.startsWith('/office/'))) ||
      (s.id === 'spaces' && (pathname === '/canvas' || pathname.startsWith('/canvas/') || pathname === '/studio' || pathname.startsWith('/studio/'))) ||
      (s.id === 'calendar' && (pathname === '/cal' || pathname.startsWith('/cal/'))) ||
      (s.id === 'tracker' &&
        (pathname === '/mine' ||
          pathname.startsWith('/mine/') ||
          pathname === '/projects' ||
          pathname.startsWith('/projects/') ||
          pathname === '/files' ||
          pathname.startsWith('/files/'))),
  )
