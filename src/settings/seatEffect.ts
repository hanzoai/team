/**
 * What adding someone will do, said before it is done — and only what this
 * client can know to be true.
 *
 * The plan read (`GET /v1/team/billing/plan`) answers for the caller's HOME
 * org, while the add writes into the open space's org; when those differ
 * there are no numbers to show. Seats are the org's distinct active human
 * members (a bot is never one) and this client cannot tell whether the person
 * already holds one, so the change is "up to" one. The guest cap is per
 * space while the guest count is org-wide, so the two are stated side by side
 * and never compared. No price appears here: that is the billing service's.
 */
import type { InviteRole } from '../data/account.ts'
import type { TeamBillingPlanDto } from '../data/teamRest.ts'

export type PlanRead = { state: 'loading' } | { state: 'failed'; reason: string } | { state: 'read'; plan: TeamBillingPlanDto }

/** Whose org the plan read speaks for, and whose org the add writes to. */
export type Orgs = { home: string | null; space: string | null }

export type InviteEffect = {
  /** The plan as licensed, `<name> (inactive)`, or a dash. */
  plan: string
  /** The seat line. */
  seats: string
  /** For a guest: the org's guest count and the plan's per-space limit, as two facts. */
  guests?: string[]
  /** A failed read, said out loud. */
  warning?: string
  /** What the role lets them do, in one line. */
  role: string
}

const ORG_CAP = 'A space invite grants at most member at the org level.'

const ROLE_EFFECT: Record<InviteRole, string> = {
  owner: `Owner of this space: can add people to it. ${ORG_CAP}`,
  admin: `Admin of this space: can add people to it. ${ORG_CAP}`,
  member: 'Member of this space: channels, issues and docs; cannot add people.',
  guest: 'Guest of this space: cannot add people.',
}

/**
 * Numbers reads so only the newest may land: each call starts a read and
 * returns `isNewest`, which turns false the moment a later read starts.
 */
export const sequencer = () => {
  let latest = 0
  return () => {
    const mine = ++latest
    return () => mine === latest
  }
}

const planLabel = (p: TeamBillingPlanDto): string => (!p.plan ? '—' : p.active ? p.plan : `${p.plan} (inactive)`)

/**
 * @param already this session already added the person to this org, so the
 *   add changes no count.
 */
export function inviteEffect(read: PlanRead, role: InviteRole, already: boolean, orgs: Orgs): InviteEffect {
  const effect: InviteEffect = { plan: '—', seats: 'Checking seats…', role: ROLE_EFFECT[role] }
  if (already) return { ...effect, seats: 'No seat change — already added this session' }
  if (!orgs.space || orgs.space !== orgs.home) {
    return { ...effect, seats: `Seat effect for ${orgs.space ?? 'this org'} can't be shown here` }
  }
  if (read.state === 'loading') return effect
  if (read.state === 'failed') {
    return { ...effect, seats: 'Seat count unavailable', warning: `The plan could not be read: ${read.reason}` }
  }
  const { seats, guests, guestLimit } = read.plan
  effect.plan = planLabel(read.plan)
  effect.seats = `Up to +1 seat (${seats} → ${seats + 1}) if they don't already hold a seat in this org`
  if (role === 'guest') {
    effect.guests = [
      `Guests in this org: ${guests}`,
      guestLimit ? `Plan guest limit per space: ${guestLimit}` : 'Guest limit not reported',
    ]
  }
  return effect
}
