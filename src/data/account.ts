/**
 * The account plane: which spaces this person has, and the credential for one.
 *
 * `POST /v1/team/account` is a JSON-RPC of its own — one address, a method
 * name, and an answer that is `{result}` or `{error}` at HTTP 200 either way.
 * A caller reading `res.ok` therefore reads success on every refusal, which is
 * why `ask()` exists and why nothing else in this app posts to that address.
 */
import { team } from './api.ts'
import { post } from './http.ts'

/** The refusal shape the account plane answers with, at status 200. */
export class Denied extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.code = code
    this.name = 'Denied'
  }
  /** True when the credential was not accepted, as against any other refusal. */
  get unauthorized() {
    return this.code.endsWith(':Unauthorized')
  }
}

type Reply<T> = { result?: T; error?: { code: string; params?: { message?: string } } }

const ask = async <T>(method: string, params: Record<string, unknown> = {}): Promise<T> => {
  const reply = await post<Reply<T>>(team.account, { method, params })
  if (reply.error) throw new Denied(reply.error.code, reply.error.params?.message ?? reply.error.code)
  return reply.result as T
}

/** One space this person belongs to, in one org. */
export type SpaceRow = {
  uuid: string
  name: string
  /** The slug. `select` takes this, never the uuid. */
  url: string
  /** The owning tenant. A person in two orgs sees both orgs' spaces here. */
  org?: string
  isDisabled: boolean
  lastVisit?: number
}

/** The credential for one space, and where to spend it. */
export type Entry = {
  account: string
  /** The space token. Twelve hours, and it rides in the socket's URL path. */
  token: string
  /** The transactor base, e.g. `wss://api.hanzo.ai/v1/team/transactor`. */
  endpoint: string
  workspace: string
  workspaceUrl: string
  role: string
}

/** Every space this person belongs to, across every org they are in. */
export const spaces = () => ask<SpaceRow[]>('getUserWorkspaces')

/**
 * Take a credential for one space.
 *
 * The slug is explicit even when there is one space: the server never defaults
 * to a first, and a slug that resolves in two of the caller's orgs is an
 * ambiguity it refuses rather than guesses at.
 */
export const enter = (slug: string) => ask<Entry>('selectWorkspace', { workspaceUrl: slug })

/** Who the account plane thinks is calling. Its refusal is the enrolment test. */
export const introduce = () => ask<{ account: string; token?: string }>('getLoginInfoByToken')

/** Provision this IAM session's account row, default spaces, and core personas in place. */
export const enrol = () => ask<SpaceRow[]>('enrol')

/** The roles a space invite can carry. The server refuses any other. */
export const INVITE_ROLES = ['owner', 'admin', 'member', 'guest'] as const
export type InviteRole = (typeof INVITE_ROLES)[number]

/** What the account plane answers a granted invite with. */
export type Invited = { invited: string; space: string; org: string; role: InviteRole }

/**
 * Put a person into a space by email, with a role.
 *
 * Only an owner or admin of the space may; the invitee must already hold a
 * Hanzo account in the space's org. Membership is granted at once and the call
 * is idempotent — there is no pending invitation to expire or to accept.
 */
export const invite = (email: string, role: InviteRole, workspaceUrl: string) =>
  ask<Invited>('sendInvite', { email, role, workspaceUrl })

/** One org this person may act in, as IAM holds it now. */
export type Membership = { org: string; role?: string }

/** IAM's live membership set — newer than the token when someone was just invited. */
export const memberships = () => ask<Membership[]>('getMemberships')

/** Whether a space credential's role may invite. `selectWorkspace` answers it upper-case. */
export const mayInvite = (role: string | null | undefined): boolean => {
  const r = (role ?? '').toLowerCase()
  return r === 'owner' || r === 'admin'
}

/**
 * THE ADDRESS THAT OPENS ONE SPACE. One query parameter, read in one place
 * (`landingSlug`) and written in one place (`landingLink`), so the link an
 * inviter shares and the landing that honours it cannot drift apart.
 */
const LANDING = 'space'

export const landingLink = (origin: string, slug: string) => `${origin}/?${LANDING}=${encodeURIComponent(slug)}`

/**
 * A space slug's shape. The account plane states no rule of its own for
 * `workspaceUrl`, so this is the conservative one: lower-case letters, digits
 * and hyphens, starting with a letter or digit. No length cap: the backend
 * mints `slugify(name)-<8 hex>` with none (cloud apps/team account_store.go),
 * so a cap here would ignore links the form itself hands out. Anything else
 * on the address is not a space and is never read, echoed or sent.
 */
const SLUG = /^[a-z0-9][a-z0-9-]*$/

export const landingSlug = (search: string): string | null => {
  const slug = new URLSearchParams(search).get(LANDING)?.trim() ?? ''
  return SLUG.test(slug) ? slug : null
}

/**
 * The home org this client reads from an IAM access token: the first entry of
 * its `orgs` claim, never `owner` (which names the app the person signed in
 * through). The server decides the tenant itself, with
 * `VerifiedIdentity.Home()` after its tenancy filtering, so this is a
 * client-side guess at the same answer, used for one thing only: to decide
 * whether the billing plan's numbers may be shown beside a space. A mismatch
 * only hides numbers; it never grants or refuses anything. Null when the token
 * carries no such claim or is not a JWT.
 */
export const homeOrg = (token: string | null | undefined): string | null => {
  const body = token?.split('.')[1]
  if (!body) return null
  try {
    const json = atob(body.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(body.length / 4) * 4, '='))
    const orgs = (JSON.parse(json) as { orgs?: unknown }).orgs
    const first = Array.isArray(orgs) ? (orgs[0] as { org?: unknown } | undefined) : undefined
    return typeof first?.org === 'string' && first.org ? first.org : null
  } catch {
    return null
  }
}

/** Where a landing link leaves this person, and what to tell them. */
export type Landed = { slug: string; notice: string | null }

/**
 * The space to open, given the one a link asked for (`wanted`, already
 * slug-shaped), the person's spaces, and the one they were last in (`held`).
 * `stranded` is true when IAM has added them to an org their token does not
 * carry yet and a fresh token could not be taken. The notice never repeats
 * the raw address value.
 */
export const landOn = (
  wanted: string | null,
  rows: readonly SpaceRow[],
  held: string | null,
  stranded: boolean,
): Landed => {
  const fallback = held && rows.some((r) => r.url === held) ? held : rows[0].url
  if (!wanted) return { slug: fallback, notice: null }
  const hit = rows.find((r) => r.url === wanted)
  if (hit) return { slug: hit.url, notice: hit.url === held ? null : `Opened ${hit.name} from a link.` }
  if (stranded) return { slug: fallback, notice: 'You were added to a new organization. Sign out and back in to see it.' }
  return { slug: fallback, notice: 'That link opens a space you are not in. Ask whoever added you for a new one.' }
}

/**
 * Whether IAM names an org none of the listed spaces belongs to — the sign that
 * the token predates an invite, so a fresh one may list the space asked for.
 */
export const unseenOrg = (live: readonly Membership[] | unknown, rows: readonly SpaceRow[]): boolean => {
  // The reply is the server's; a shape this client does not know names no org.
  if (!Array.isArray(live)) return false
  const known = new Set(rows.map((r) => r.org).filter(Boolean))
  return (live as Membership[]).some((m) => Boolean(m?.org) && !known.has(m.org))
}
