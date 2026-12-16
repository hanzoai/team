/**
 * Canonical browser tab titles per workspace route.
 */
export const DEFAULT_TITLE = 'Hanzo Team | A workspace for people and AI agents'

export function titleFor(pathname: string): string {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/'
  if (clean === '/' || clean === '/landing' || clean === '/welcome' || clean === '/login') {
    return DEFAULT_TITLE
  }
  if (clean === '/home' || clean.startsWith('/home/') || clean === '/overview' || clean.startsWith('/overview/')) {
    return 'Home — Hanzo Team'
  }
  if (clean === '/inbox' || clean.startsWith('/inbox/')) return 'Inbox — Hanzo Team'
  if (clean === '/activity' || clean.startsWith('/activity/')) return 'Activity — Hanzo Team'
  if (clean === '/briefing' || clean.startsWith('/briefing/')) return 'Briefing — Hanzo Team'
  if (clean === '/schedule' || clean.startsWith('/schedule/')) return 'Schedule — Hanzo Team'
  if (clean === '/sessions' || clean.startsWith('/sessions/')) return 'Sessions — Hanzo Team'
  if (clean === '/mail' || clean.startsWith('/mail/')) return 'Mail — Hanzo Team'
  if (clean === '/chat' || clean.startsWith('/chat/')) return 'Chat — Hanzo Team'
  if (clean === '/threads' || clean.startsWith('/threads/')) return 'Threads — Hanzo Team'
  if (clean === '/issues' || clean.startsWith('/issues/') || clean === '/mine' || clean.startsWith('/mine/')) {
    return 'Tasks — Hanzo Team'
  }
  if (clean === '/projects' || clean.startsWith('/projects/')) return 'Projects — Hanzo Team'
  if (clean === '/files' || clean.startsWith('/files/')) return 'Files — Hanzo Team'
  if (clean === '/spaces' || clean.startsWith('/spaces/') || clean === '/docs' || clean.startsWith('/docs/')) {
    return 'Docs — Hanzo Team'
  }
  if (clean === '/studio' || clean.startsWith('/studio/')) return 'Studio — Hanzo Team'
  if (clean === '/canvas' || clean.startsWith('/canvas/')) return 'Canvas — Hanzo Team'
  if (clean === '/databases' || clean.startsWith('/databases/')) return 'Databases — Hanzo Team'
  if (clean === '/calendar' || clean.startsWith('/calendar/') || clean === '/cal' || clean.startsWith('/cal/')) {
    return 'Calendar — Hanzo Team'
  }
  if (clean.startsWith('/agents/')) {
    const raw = clean.slice('/agents/'.length).split('/')[0] || ''
    let handle = raw
    try {
      handle = decodeURIComponent(raw)
    } catch {
      /* keep raw */
    }
    const normalized = handle.replace(/^@/, '').trim()
    if (normalized) return `@${normalized} · Agents — Hanzo Team`
  }
  if (clean === '/agents') return 'Agents & Routines — Hanzo Team'
  if (clean === '/bots' || clean.startsWith('/bots/')) return 'Bots — Hanzo Team'
  if (clean === '/calls' || clean.startsWith('/calls/') || clean === '/office' || clean.startsWith('/office/') || clean === '/meet' || clean.startsWith('/meet/')) {
    return 'Calls & HQ — Hanzo Team'
  }
  if (clean === '/crm' || clean.startsWith('/crm/')) return 'CRM — Hanzo Team'
  if (clean === '/memory' || clean.startsWith('/memory/')) return 'Memory — Hanzo Team'
  if (clean === '/people' || clean.startsWith('/people/')) return 'People — Hanzo Team'
  if (clean === '/settings' || clean.startsWith('/settings/')) return 'Settings — Hanzo Team'
  if (clean === '/admin' || clean.startsWith('/admin/')) return 'Admin & Access — Hanzo Team'
  return 'Route Not Found — Hanzo Team'
}
