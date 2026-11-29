/**
 * What an invite will do, said before it is sent.
 *
 * Computed only from the live plan read (`GET /v1/team/billing/plan`) and
 * what this session knows about the invitee. No price appears here: what a
 * seat costs is decided by the billing service, not by this public client.
 *
 * Seats are the org's distinct active HUMAN members, guests among them
 * (cloud apps/team billing.go `planInfo`), so a new guest takes a seat and
 * also counts against the plan's guest limit. A bot is never a seat; nothing
 * here adds one for a bot.
 */
import type { InviteRole } from '../data/account.ts'
import type { TeamBillingPlanDto } from '../data/teamRest.ts'

export type PlanRead = { state: 'loading' } | { state: 'failed'; reason: string } | { state: 'read'; plan: TeamBillingPlanDto }

export type InviteEffect = {
  /** The plan by name, or a dash when the licence could not be read. */
  plan: string
  /** The seat change, e.g. `+1 seat (3 → 4)`. */
  seats: string
  /** The guest count against the limit, for a guest invite. */
  guests?: string
  /** Something the inviter should know before sending: a failed read, a limit passed. */
  warning?: string
  /** What the role lets them do, in one line. */
  role: string
}

const ROLE_EFFECT: Record<InviteRole, string> = {
  owner: 'Owner of this space: can invite anyone, owners included. Their org access stays member.',
  admin: 'Admin of this space: can invite people into it. Their org access stays member.',
  member: 'Member of this space: channels, issues and docs, no inviting.',
  guest: 'Guest of this space: no inviting, and counted against the plan’s guest limit.',
}

/**
 * @param already the invitee already holds a seat in this org (an invite this
 *   session already had granted) — sending again changes no count.
 */
export function inviteEffect(read: PlanRead, role: InviteRole, already: boolean): InviteEffect {
  const effect: InviteEffect = { plan: '—', seats: 'Checking seats…', role: ROLE_EFFECT[role] }
  if (read.state === 'loading') return effect
  if (read.state === 'failed') {
    return { ...effect, seats: 'Seat count unavailable', warning: `The plan could not be read: ${read.reason}` }
  }
  const { plan, seats, guests, guestLimit } = read.plan
  effect.plan = plan ? plan : '—'
  if (already) return { ...effect, seats: 'No seat change — already in this org' }
  effect.seats = `+1 seat (${seats} → ${seats + 1})`
  if (role !== 'guest') return effect
  const next = guests + 1
  if (!guestLimit) return { ...effect, guests: `Guest ${next} — this plan sets no guest limit` }
  effect.guests = `Guest ${next} of ${guestLimit}`
  if (next > guestLimit) {
    effect.warning = `Over this plan’s limit of ${guestLimit} guests: they may be refused until the org’s plan allows more.`
  }
  return effect
}
