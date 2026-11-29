/**
 * The invite form's rules, apart from the form so they can be tested.
 *
 * The server is the authority on every one of these (cloud apps/team
 * invite.go); checking here only spares a round trip for an answer that is
 * already known, and says it in the same words the server would.
 */
import { isBot } from '../chat/bots.ts'
import { INVITE_ROLES, mayInvite, type InviteRole, type Invited } from '../data/account.ts'

export type InviteAsk =
  | { ok: true; email: string; role: InviteRole; workspaceUrl: string }
  | { ok: false; reason: string }

const ADDRESS = /^[^\s@]+@[^\s@]+$/

export const inviteRequest = (email: string, role: string, workspaceUrl: string | null | undefined): InviteAsk => {
  const address = email.trim().toLowerCase()
  if (!address) return { ok: false, reason: 'email is required' }
  if (!ADDRESS.test(address)) return { ok: false, reason: `“${address}” is not an email address` }
  if (!(INVITE_ROLES as readonly string[]).includes(role)) {
    return { ok: false, reason: 'role must be owner, admin, member or guest' }
  }
  if (!workspaceUrl) return { ok: false, reason: 'no space is open' }
  return { ok: true, email: address, role: role as InviteRole, workspaceUrl }
}

/**
 * The invites this session has had granted, newest first, one per person and
 * space. "Send again" re-sends each with the role the server granted, which
 * is the role this list holds — never the form's current choice.
 */
export const remember = (sent: readonly Invited[], granted: Invited): Invited[] => [
  granted,
  ...sent.filter((s) => !(s.invited === granted.invited && s.space === granted.space)),
]

/** Who in this space can invite: its human owners and admins, by name. A bot never is. */
export const askers = (roster: ReadonlyArray<{ name: string; bot: boolean; role?: string }>): string[] =>
  roster.filter((m) => !isBot(m) && mayInvite(m.role)).map((m) => m.name)

export const ROLE_LABEL: Record<InviteRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
  guest: 'Guest',
}
