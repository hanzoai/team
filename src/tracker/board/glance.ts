/**
 * What a card must say at a glance: who owns it, where it stands, when it is due.
 *
 * On a phone the board scrolls its columns sideways, so a card can sit away
 * from the column header that names its status; and a card with nobody on it
 * or no date drew nothing, which reads the same as a card cut off. So each of
 * the three is stated here, never left as an absence, and the card and the list
 * both draw from this one answer.
 */
import { formatDueDate, isOverdue } from '../source.ts'
import { NAME, type Issue } from './model.ts'

export const UNASSIGNED = 'Unassigned'
export const UNDATED = 'No due date'

export interface Glance {
  /** The assignee's name, `@name` for a bot, or `Unassigned`. */
  owner: string
  assigned: boolean
  /** The status in words: `In progress`. */
  status: string
  /** `Dec 4`, or `No due date`. Overdue is `overdue`, so a view chooses how loudly to say it. */
  date: string
  dated: boolean
  overdue: boolean
  /** All of it, unclipped, for anything that reads the card instead of seeing it. */
  summary: string
}

/**
 * `fallback` is an owner named elsewhere (a handoff) for an issue with no
 * assignee on the platform yet.
 */
export function glance(
  issue: Pick<Issue, 'key' | 'title' | 'status' | 'people' | 'dueDate'>,
  fallback?: { name: string; bot: boolean },
  now = Date.now(),
): Glance {
  const first = issue.people[0]
  const name = (first?.name || fallback?.name || '').replace(/^@/, '').trim()
  const bot = first?.bot === true || fallback?.bot === true
  const assigned = name !== ''
  const owner = assigned ? (bot ? `@${name}` : name) : UNASSIGNED

  const day = formatDueDate(issue.dueDate, now)
  const dated = day !== ''
  const overdue = isOverdue(issue.dueDate, issue.status, now)
  const date = dated ? day : UNDATED

  const status = NAME[issue.status]
  const said = [
    `${issue.key} ${issue.title}`,
    status,
    assigned ? `Owner ${owner}` : UNASSIGNED,
    !dated ? UNDATED : overdue ? `Overdue, due ${day}` : `Due ${day}`,
  ]
  return { owner, assigned, status, date, dated, overdue, summary: said.join(' · ') }
}
