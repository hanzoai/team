/**
 * A bot is a member of the space, and a conversation with it is a real one.
 *
 * Bots come from the roster the server projects (a Person whose position is
 * `Agent`) and from nowhere else. The server answers a direct message whose
 * members include the agent's member account, and an @-mention of it in a
 * channel (cloud apps/team chat.go), so the way into a bot here is
 * `POST /v1/team/dms` (`dm.ts`), reached through the address `/chat/with-<uuid>`.
 *
 * Working with one bot up close — its own thread, its computer, its schedule,
 * making one — is hanzo.bot's, and `hanzoBot` is the way there.
 */
import type { HandoffOwner } from '../handoff/handoff.ts'
import type { Person, Room } from './chat.ts'

const WITH = 'with-'

/**
 * Whether a member is one of the org's agents rather than a person.
 *
 * The server says it: `bot` on every row of `GET /v1/team/members` (cloud
 * apps/team members.go `teamMember.Bot`). The workspace roster sets it from
 * that flag OR a matching `/v1/bot/members` row (workspace/mappers.ts), and the
 * transactor roster from the Person's `Agent` position (chat.ts). The
 * directory, the handoff chooser and the bot helpers here all ask this; other
 * surfaces (sidebar, office, home, workspace store, tracker drawer) still read
 * `.bot` directly and are to move onto it.
 */
export const isBot = (member: { bot?: boolean | null }): boolean => member.bot === true

/** What a member is, as a word a row can say next to its icon. */
export const kindLabel = (member: { bot?: boolean | null }): 'Bot' | 'Person' => (isBot(member) ? 'Bot' : 'Person')

/** A member as the owner of a handoff: the kind comes from `isBot`, never from a guess. */
export const ownerOf = (member: Pick<Person, 'id' | 'name' | 'bot' | 'avatar'>): HandoffOwner => ({
  id: member.id,
  name: member.name,
  kind: isBot(member) ? 'bot' : 'person',
  ...(member.avatar ? { face: member.avatar } : {}),
})

/**
 * The members work can be handed to: everyone still active and named, bots
 * first (they answer at once), then people, each by name.
 */
export const assignable = <T extends Pick<Person, 'name' | 'bot' | 'gone'>>(roster: readonly T[]): T[] =>
  roster
    .filter((p) => !p.gone && p.name.trim())
    .sort((a, b) => Number(isBot(b)) - Number(isBot(a)) || a.name.localeCompare(b.name))

/**
 * Who a handoff is addressed to before anybody has chosen.
 *
 * The one asked for, when it is on the list. Otherwise nobody: the sender
 * picks. Falling back to the first entry would hand work to whichever bot
 * sorts first without the sender ever having chosen it.
 */
export const initialOwner = (choices: readonly Pick<Person, 'id'>[], wanted?: string): string =>
  wanted && choices.some((p) => p.id === wanted) ? wanted : ''

/** Where one bot is worked with up close: its own app. */
const BOT_APP = 'https://hanzo.bot/bots'

/** The address of a conversation with somebody on the roster. */
export const withPath = (person: Pick<Person, 'id'>): string => `/chat/${WITH}${person.id}`

/**
 * hanzo.bot, open on a bot when one is named, in the org this space works in.
 *
 * The org rides as `?org=`: hanzo.bot's gate opens it when the person belongs
 * to it and ignores it otherwise, so a link never lands somebody in another
 * org's bots and never gives them one they are not in.
 */
export const hanzoBot = (bot?: string | null, org?: string | null): string => {
  const url = new URL(BOT_APP)
  if (bot) url.searchParams.set('bot', bot)
  if (org) url.searchParams.set('org', org)
  return url.toString()
}

/** The person a `with-<uuid>` address names, if it names one. */
export const withId = (id: string | undefined): string | undefined =>
  id?.startsWith(WITH) ? id.slice(WITH.length) : undefined

/** Every agent on the roster that is still one, by name. A deleted agent stays a Person, marked gone. */
export const botsOf = (roster: readonly Person[]): Person[] =>
  roster.filter((p) => isBot(p) && !p.gone).sort((a, b) => a.name.localeCompare(b.name))

/** The agent in a direct message, if one of its members is an agent. */
export const botIn = (room: Pick<Room, 'kind' | 'members'>, roster: readonly Person[]): Person | undefined =>
  room.kind === 'direct' ? roster.find((p) => isBot(p) && room.members.includes(p.id)) : undefined

/**
 * The bot a one-to-one direct message is with: just the reader and one agent.
 * A direct message among several people that includes a bot is theirs, and is
 * listed with the other conversations.
 */
export const botDm = (room: Pick<Room, 'kind' | 'members'>, roster: readonly Person[]): Person | undefined =>
  room.members.length <= 2 ? botIn(room, roster) : undefined

/** The bots a channel could still be given: every live one not already in it. */
export const addable = (room: Pick<Room, 'kind' | 'members'>, roster: readonly Person[]): Person[] =>
  room.kind === 'channel' ? botsOf(roster).filter((p) => !room.members.includes(p.id)) : []
