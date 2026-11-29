/**
 * THE DIRECTORY — everyone on the space, as people and bots, at /people.
 *
 * The roster is the server's (`GET /v1/team/members`, people and the org's
 * agents, joined with `/v1/bot/members` by the workspace store). Each row says
 * what it is in words and with an icon — never by colour alone — and the person
 * /bot line is `isBot`'s and nobody else's.
 *
 * Work is handed out from here through the one handoff: `HandoffModal` for the
 * choice and `sendHandoff` (handoff/send.ts) for the rest — the `@owner`
 * message in the direct conversation with them (`POST /v1/team/dms`, the exact
 * {me, them} DM) so a bot is woken and a person is told, and the record in the
 * Approval Inbox. Work you take yourself is recorded and posted nowhere. What
 * the sender sees afterwards is where it went: the owner and the next action.
 * A row with no member account (an agent only `/v1/agents` knows) can be seen
 * but not addressed.
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import { Bot, MessageSquare, Send, User, Users } from '@hanzogui/lucide-icons-2'

import { handoffNextAction, type HandoffMeta } from '~/handoff/handoff.ts'
import { sendHandoff } from '~/handoff/send.ts'
import { setAsideKind, showAside } from '~/shell/aside.ts'
import { press } from '~/shell/press.ts'
import { MemberPortrait } from '~/shell/SidebarParts.tsx'
import { bareAccount } from '~/data/model.ts'
import { caps, paint, ring, round, rung } from '~/theme/theme.ts'
import { hasAccount } from '~/workspace/mappers.ts'
import { openDmWithMember, sendWorkspaceMessage, useWorkspace, type RosterMember } from '~/workspace/store.ts'

import { isBot, kindLabel } from './bots.ts'
import type { Person } from './chat.ts'
import { counts, directory, type Filter } from './directory.ts'
import { HandoffModal, type HandoffSubmit } from './HandoffModal.tsx'

/** A roster row as the handoff's chooser takes it. */
const asPerson = (m: RosterMember): Person => ({
  id: m.id,
  name: m.name,
  avatar: m.avatar,
  bot: isBot(m),
  // Only an account can be handed work: an agent with no member row cannot be messaged.
  gone: m.active === false || !hasAccount(m) || undefined,
})

/** Where a handoff went, shown once it has gone. */
interface Sent {
  title: string
  meta: HandoffMeta
  /** The conversation it was posted in; absent for work you took yourself. */
  roomId?: string
}

const FILTERS: ReadonlyArray<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'person', label: 'People' },
  { id: 'bot', label: 'Bots' },
]

export function Directory() {
  const navigate = useNavigate()
  const { roster, currentUser, hydrating, hydrateError } = useWorkspace()
  const [filter, setFilter] = useState<Filter>('all')
  const [assigning, setAssigning] = useState<RosterMember | null>(null)
  const [sent, setSent] = useState<Sent | null>(null)
  const [openErr, setOpenErr] = useState<string | null>(null)

  const groups = useMemo(() => directory(roster, filter), [roster, filter])
  const tally = useMemo(() => counts(roster), [roster])
  const people = useMemo(() => roster.map(asPerson), [roster])
  const me = bareAccount(currentUser?.accountId || currentUser?.id || '')

  const message = async (memberId: string) => {
    setOpenErr(null)
    try {
      const roomId = await openDmWithMember(memberId)
      if (roomId) navigate(`/chat/${roomId}`)
      else setOpenErr('No conversation could be opened: there is no active workspace.')
    } catch (e: unknown) {
      setOpenErr(e instanceof Error ? e.message : String(e))
    }
  }

  /**
   * Work handed to somebody else is posted in the direct conversation with
   * them; work you take yourself is recorded and posted nowhere — there is
   * nobody to tell, and no conversation of yours is anybody else's to wake.
   */
  const handOff = async (payload: HandoffSubmit) => {
    const self = bareAccount(payload.owner.id) === me
    let room: { id: string; name: string } | undefined
    if (!self) {
      const id = await openDmWithMember(payload.owner.id)
      if (!id) throw new Error(`No conversation with ${payload.owner.name} could be opened.`)
      room = { id, name: payload.owner.name }
    }
    const record = await sendHandoff(
      {
        title: payload.title,
        brief: payload.brief,
        owner: payload.owner,
        handedOffBy: currentUser?.name || 'Teammate',
        approvalRequired: payload.approvalRequired,
        nextAction: payload.nextAction,
        room,
      },
      async (roomId, text) => Boolean(await sendWorkspaceMessage(roomId, text)),
    )
    setSent({ title: record.title, meta: record.meta, roomId: room?.id })
  }

  return (
    <YStack flex={1} minW={0} minH={0} data-testid="team-directory" style={{ backgroundColor: paint.panel }}>
      <XStack
        minH={52}
        px={16}
        py={8}
        gap={10}
        items="center"
        justify="space-between"
        flexWrap="wrap"
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <XStack items="center" gap={8} minW={200} flex={1}>
          <YStack shrink={0}>
            <Users size={16} color={paint.ink} />
          </YStack>
          <YStack flex={1} minW={0}>
            <SizableText fontSize={14} fontWeight="700" style={{ color: paint.ink }}>
              People & bots
            </SizableText>
            <SizableText fontSize={rung.chip} style={{ color: paint.dim }}>
              Everyone on this space. Hand work to a person or a bot.
            </SizableText>
          </YStack>
        </XStack>
        <XStack gap={5} role="group" aria-label="Show">
          {FILTERS.map((f) => {
            const active = filter === f.id
            return (
              <XStack
                key={f.id}
                data-testid={`directory-filter-${f.id}`}
                {...press(() => setFilter(f.id), `Show ${f.label.toLowerCase()}`)}
                aria-pressed={active}
                height={26}
                px={10}
                gap={5}
                rounded={6}
                borderWidth={1}
                items="center"
                focusVisibleStyle={ring}
                style={{
                  backgroundColor: active ? paint.rowActive : 'transparent',
                  borderColor: active ? paint.border : paint.rule,
                }}
                hoverStyle={{ background: paint.hover }}
              >
                {f.id === 'bot' ? <Bot size={12} color={paint.mute} /> : f.id === 'person' ? <User size={12} color={paint.mute} /> : null}
                <SizableText fontSize={11.5} fontWeight={active ? '700' : '500'} style={{ color: active ? paint.ink : paint.mute }}>
                  {`${f.label} (${tally[f.id]})`}
                </SizableText>
              </XStack>
            )
          })}
        </XStack>
      </XStack>

      {sent ? (
        <Handed
          sent={sent}
          you={bareAccount(sent.meta.owner.id) === me}
          onOpen={sent.roomId ? () => navigate(`/chat/${sent.roomId}`) : undefined}
          onDismiss={() => setSent(null)}
        />
      ) : null}
      {openErr ? (
        <SizableText px={16} pt={10} fontSize={rung.small} role="alert" style={{ color: paint.alert }}>
          {openErr}
        </SizableText>
      ) : null}

      <ScrollArea flex={1} minH={0}>
        <YStack px={16} py={12} gap={18} maxW={920} width="100%" self="center">
          {hydrateError && roster.length === 0 ? (
            <SizableText fontSize={rung.small} role="alert" style={{ color: paint.alert }}>
              {`The roster could not be read: ${hydrateError}`}
            </SizableText>
          ) : hydrating && roster.length === 0 ? (
            <SizableText fontSize={rung.small} style={{ color: paint.dim }}>
              Reading the roster…
            </SizableText>
          ) : (
            groups.map((g) => (
              <YStack key={g.kind} gap={6} data-testid={`directory-group-${g.kind}`}>
                <XStack items="center" gap={6}>
                  {g.kind === 'bot' ? <Bot size={13} color={paint.dim} /> : <User size={13} color={paint.dim} />}
                  <SizableText fontSize={rung.chip} fontWeight="700" style={{ color: paint.dim }} {...caps}>
                    {`${g.title} — ${g.members.length}`}
                  </SizableText>
                </XStack>
                {g.members.length === 0 ? (
                  <SizableText fontSize={rung.small} style={{ color: paint.dim }}>
                    {g.kind === 'bot' ? 'No bots on this space yet.' : 'No people on this space yet.'}
                  </SizableText>
                ) : (
                  g.members.map((m) => (
                    <Row
                      key={m.id}
                      member={m}
                      you={bareAccount(m.id) === me}
                      onMessage={hasAccount(m) ? () => void message(m.id) : undefined}
                      onAssign={hasAccount(m) ? () => setAssigning(m) : undefined}
                    />
                  ))
                )}
              </YStack>
            ))
          )}
        </YStack>
      </ScrollArea>

      {assigning ? (
        <HandoffModal
          initialText=""
          people={people}
          defaultOwnerId={assigning.id}
          defaultApprovalRequired
          projects={[]}
          roomLabel="from People"
          onSubmit={handOff}
          onClose={() => setAssigning(null)}
        />
      ) : null}
    </YStack>
  )
}

function Row({
  member,
  you,
  onMessage,
  onAssign,
}: {
  member: RosterMember
  you: boolean
  /** Absent for a row nothing can be addressed to (an agent with no member account). */
  onMessage?: () => void
  onAssign?: () => void
}) {
  const bot = isBot(member)
  const detail = bot
    ? member.model || member.activity
    : [member.role ? member.role[0]!.toUpperCase() + member.role.slice(1) : '', member.presence === 'online' ? 'Online' : 'Offline']
        .filter(Boolean)
        .join(' · ')
  const slug = member.handle || member.id
  return (
    <XStack
      data-testid={`directory-row-${slug}`}
      data-kind={bot ? 'bot' : 'person'}
      items="center"
      gap={10}
      px={12}
      py={10}
      rounded={round.card}
      borderWidth={1}
      flexWrap="wrap"
      style={{ backgroundColor: paint.card, borderColor: paint.rule }}
    >
      <MemberPortrait member={member} size={32} />
      <YStack flex={1} minW={140} gap={2}>
        <XStack items="center" gap={6} flexWrap="wrap">
          <SizableText fontSize={13.5} fontWeight="700" style={{ color: paint.ink }} numberOfLines={1}>
            {bot ? `@${member.handle || member.name}` : member.name}
          </SizableText>
          <XStack
            data-testid="directory-kind"
            items="center"
            gap={4}
            px={6}
            height={18}
            rounded={round.pill}
            borderWidth={1}
            style={{ borderColor: paint.border }}
          >
            {bot ? <Bot size={11} color={paint.mute} /> : <User size={11} color={paint.mute} />}
            <SizableText fontSize={10.5} fontWeight="700" style={{ color: paint.mute }}>
              {kindLabel(member)}
            </SizableText>
          </XStack>
          {you ? (
            <SizableText fontSize={rung.chip} style={{ color: paint.dim }}>
              (you)
            </SizableText>
          ) : null}
        </XStack>
        {detail ? (
          <SizableText fontSize={rung.chip} style={{ color: paint.dim }} numberOfLines={1}>
            {detail}
          </SizableText>
        ) : null}
        {!onAssign ? (
          <SizableText fontSize={rung.chip} style={{ color: paint.dim }}>
            Not a member yet: add it to the space to message or assign it.
          </SizableText>
        ) : null}
      </YStack>
      <XStack gap={6} shrink={0} items="center">
        {you || !onMessage ? null : (
          <Button size="sm" variant="ghost" aria-label={`Message ${member.name}`} onPress={onMessage}>
            <MessageSquare size={13} color={paint.mute} />
            <SizableText fontSize={rung.small} style={{ color: paint.mute }}>
              Message
            </SizableText>
          </Button>
        )}
        {onAssign ? (
        <Button
          data-testid={`directory-assign-${slug}`}
          size="sm"
          variant="outline"
          aria-label={`Assign work to ${member.name}`}
          onPress={onAssign}
        >
          <Send size={13} color={paint.ink} />
          <SizableText fontSize={rung.small} fontWeight="600" style={{ color: paint.ink }}>
            Assign work
          </SizableText>
        </Button>
        ) : null}
      </XStack>
    </XStack>
  )
}

/** Where the work went: the owner, what they are, and what happens next. */
function Handed({
  sent,
  you,
  onOpen,
  onDismiss,
}: {
  sent: Sent
  you: boolean
  onOpen?: () => void
  onDismiss: () => void
}) {
  const owner = sent.meta.owner
  const bot = owner.kind === 'bot'
  return (
    <YStack
      data-testid="directory-handed"
      role="status"
      mx={16}
      mt={12}
      p={12}
      gap={6}
      rounded={round.card}
      borderWidth={1}
      style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
    >
      <XStack items="center" gap={6} flexWrap="wrap">
        <Send size={13} color={paint.accent} />
        <SizableText fontSize={rung.small} fontWeight="700" style={{ color: paint.ink }}>
          {`Handed off: ${sent.title}`}
        </SizableText>
      </XStack>
      <XStack items="center" gap={6} flexWrap="wrap">
        <SizableText fontSize={rung.small} style={{ color: paint.mute }}>
          Owner
        </SizableText>
        {bot ? <Bot size={12} color={paint.ink} /> : <User size={12} color={paint.ink} />}
        <SizableText fontSize={rung.small} fontWeight="600" style={{ color: paint.ink }}>
          {`${bot ? '@' : ''}${owner.name} (${bot ? 'Bot' : 'Person'})${you ? ' — you' : ''}`}
        </SizableText>
      </XStack>
      <SizableText fontSize={rung.small} style={{ color: paint.mute }}>
        {`Next action: ${handoffNextAction(sent.meta)}`}
      </SizableText>
      <XStack gap={8} pt={2} flexWrap="wrap">
        {onOpen ? (
          <Button size="sm" variant="outline" onPress={onOpen}>
            <SizableText fontSize={rung.small} style={{ color: paint.ink }}>
              {`Open conversation with ${owner.name}`}
            </SizableText>
          </Button>
        ) : (
          <SizableText fontSize={rung.small} style={{ color: paint.dim }}>
            Recorded for you; no message was posted.
          </SizableText>
        )}
        <Button
          size="sm"
          variant="ghost"
          onPress={() => {
            setAsideKind('inbox')
            showAside()
          }}
        >
          <SizableText fontSize={rung.small} style={{ color: paint.mute }}>
            See it in the Inbox
          </SizableText>
        </Button>
        <Button size="sm" variant="ghost" onPress={onDismiss}>
          <SizableText fontSize={rung.small} style={{ color: paint.dim }}>
            Dismiss
          </SizableText>
        </Button>
      </XStack>
    </YStack>
  )
}
