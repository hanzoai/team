/**
 * Who holds the open work, for Workspace Home (#391).
 *
 * Computed strictly from the board's real issues — never fabricated metrics or
 * sample tasks. Pending decisions are not counted here: they are the handoff
 * store's `usePendingApprovals`, read where they are shown.
 */
import type { Issue } from '../tracker/board/model.ts'
import { isOverdue } from '../tracker/source.ts'

export interface OwnerLoad {
  id: string
  name: string
  bot: boolean
  active: number
  overdue: number
  issues: Issue[]
}

export interface HomeSummary {
  activeCount: number
  overdueCount: number
  owners: OwnerLoad[]
}

export function buildHomeSummary({
  issues,
  now = Date.now(),
}: {
  issues: readonly Issue[]
  now?: number
}): HomeSummary {
  const active = issues.filter((i) => i.status !== 'done')

  const byOwner = new Map<string, OwnerLoad>()
  for (const issue of active) {
    const first = issue.people[0]
    const id = first?.id ?? 'unassigned'
    const bot = Boolean(first?.bot)
    const name = first ? (bot ? `@${first.name.replace(/^@/, '')}` : first.name) : 'Unassigned'
    const overdue = isOverdue(issue.dueDate, issue.status, now)
    const existing = byOwner.get(id)
    if (existing) {
      existing.active += 1
      if (overdue) existing.overdue += 1
      existing.issues.push(issue)
    } else {
      byOwner.set(id, {
        id,
        name,
        bot,
        active: 1,
        overdue: overdue ? 1 : 0,
        issues: [issue],
      })
    }
  }

  const owners = [...byOwner.values()].sort((a, b) => b.overdue - a.overdue || b.active - a.active || a.name.localeCompare(b.name))

  return {
    activeCount: active.length,
    overdueCount: owners.reduce((n, o) => n + o.overdue, 0),
    owners,
  }
}
