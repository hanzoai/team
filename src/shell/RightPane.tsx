/**
 * COL 4 — Right Contextual Pane (`296px`)
 *
 * Switches cleanly between:
 *  1. Mattermost's simultaneous `Thread` RHS (real replies from `/v1/team/messages/:id/replies`)
 *  2. Workforce & Members Roster (real humans from `/v1/team/members` & real bots from `/v1/agents`)
 */
import { hasAccount, NOT_A_MEMBER } from '~/workspace/mappers.ts'
import { Input, ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import { ArrowUp, Check, Columns2, MessagesSquare, Sparkles, X } from '@hanzogui/lucide-icons-2'
import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

import { bareAccount } from '~/data/model.ts'
import { decodeMentionsForDisplay } from '~/data/teamRest.ts'
import { paint, ring, round, state } from '~/theme/theme.ts'
import {
  closeThreadPane,
  openDmWithMember,
  sendThreadReply,
  sendWorkspaceMessage,
  toggleRosterPane,
  toggleSplitAgentPane,
  useWorkspace,
  type RosterMember,
} from '~/workspace/store.ts'
import { ASIDE, PANE_ROUND } from './measure.ts'
import { press } from './press.ts'
import { MemberPortrait } from './UnifiedSidebar.tsx'

function resolveAuthor(roster: readonly RosterMember[], authorId: string): RosterMember {
  const bare = bareAccount(authorId)
  const hit = roster.find((r) => r.id === authorId || r.id === bare || bareAccount(r.id) === bare)
  if (hit) return hit
  const short = bare ? `Member ${bare.slice(0, 6)}` : 'Teammate'
  return {
    id: bare || 'member',
    handle: short.toLowerCase().replace(/\s+/g, '-'),
    name: short,
    shortName: short,
    bot: false,
    activity: '',
    presence: 'offline',
  }
}

/**
 * `full`: the narrow-screen form. There is no column for a pane, so only an open
 * thread is drawn, over the whole stage, and closing it returns to the room.
 */
export function RightPane({ full = false }: { full?: boolean } = {}) {
  const { pathname } = useLocation()
  // `?thread=<parent>&msg=<reply>` names one reply in the open thread.
  const [searchParams, setSearchParams] = useSearchParams()
  const focusReply = searchParams.get('thread') ? searchParams.get('msg') : null
  const navigate = useNavigate()
  const { rightPaneMode, activeThread, channels, messages, roster, attention, currentUser, hydrating } = useWorkspace()
  const [replyText, setReplyText] = useState('')
  const [alsoToChannel, setAlsoToChannel] = useState(false)
  const [sending, setSending] = useState(false)
  const [splitPrompt, setSplitPrompt] = useState('')
  const [splitStatus, setSplitStatus] = useState<string | null>(null)
  const [splitTab, setSplitTab] = useState<'agent' | 'inbox'>('agent')

  const onHome = pathname === '/home'
  const onOffice = pathname === '/office'

  if (onOffice) return null
  if (rightPaneMode === 'closed') return null

  const showThread = rightPaneMode === 'thread' && activeThread !== null
  const showSplit = rightPaneMode === 'split'
  if (full && !showThread && !showSplit) return null

  // MODE 3: Split Agent Co-Pilot Pane (side-by-side multitasking)
  if (showSplit) {
    const bots = roster.filter((m) => m.bot)
    const primaryChannel =
      channels.find((c) => c.kind === 'channel' && c.name.toLowerCase() === 'engineering') ??
      channels.find((c) => c.kind === 'channel') ??
      channels[0] ??
      null
    const recentAgentMsgs = messages
      .filter((m) => !primaryChannel || m.roomId === primaryChannel.id)
      .slice(-6)

    const sendSplit = async () => {
      const clean = splitPrompt.trim()
      if (!clean || !primaryChannel || sending) return
      setSending(true)
      setSplitStatus(null)
      try {
        const botHandle = bots[0]?.handle
        const body = clean.startsWith('@') || !botHandle ? clean : `@${botHandle} ${clean}`
        const ok = await sendWorkspaceMessage(primaryChannel.id, body)
        if (ok) {
          setSplitPrompt('')
          setSplitStatus(`Dispatched to #${primaryChannel.name}`)
        }
      } finally {
        setSending(false)
      }
    }

    return (
      <YStack
        width={full ? '100%' : ASIDE}
        shrink={0}
        minH={0}
        rounded={full ? 0 : PANE_ROUND}
        borderWidth={1}
        overflow="hidden"
        style={{
          backgroundColor: paint.aside,
          borderColor: paint.paneEdge,
          ...(full ? { position: 'absolute' as const, inset: 0, zIndex: 20 } : {}),
        }}
        data-testid="split-agent-pane"
      >
        <XStack
          height={44}
          px={14}
          items="center"
          justify="space-between"
          borderBottomWidth={1}
          style={{ borderBottomColor: paint.rule }}
        >
          <XStack items="center" gap={7}>
            <Sparkles size={14} color={paint.ink} />
            <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }}>
              {splitTab === 'agent' ? 'Agent Co-Pilot' : 'Split Inbox'}
            </SizableText>
          </XStack>
          <XStack items="center" gap={3}>
            <XStack
              {...press(() => setSplitTab('agent'), 'Split Agent Co-Pilot')}
              height={24}
              px={7}
              rounded={6}
              items="center"
              style={{ backgroundColor: splitTab === 'agent' ? paint.rowActive : 'transparent' }}
              hoverStyle={{ background: paint.hover }}
            >
              <SizableText fontSize={11} style={{ color: splitTab === 'agent' ? paint.ink : paint.mute }}>
                Agent
              </SizableText>
            </XStack>
            <XStack
              {...press(() => setSplitTab('inbox'), 'Split Inbox')}
              height={24}
              px={7}
              rounded={6}
              items="center"
              style={{ backgroundColor: splitTab === 'inbox' ? paint.rowActive : 'transparent' }}
              hoverStyle={{ background: paint.hover }}
            >
              <SizableText fontSize={11} style={{ color: splitTab === 'inbox' ? paint.ink : paint.mute }}>
                {attention.filter((a) => !a.archived && !a.read).length > 0
                  ? `Inbox (${attention.filter((a) => !a.archived && !a.read).length})`
                  : 'Inbox'}
              </SizableText>
            </XStack>
            <XStack
              {...press(toggleRosterPane, 'Switch to Roster')}
              height={24}
              px={7}
              rounded={6}
              items="center"
              hoverStyle={{ background: paint.hover }}
            >
              <SizableText fontSize={11} style={{ color: paint.mute }}>
                Roster
              </SizableText>
            </XStack>
            <XStack
              {...press(toggleSplitAgentPane, 'Close split pane')}
              width={24}
              height={24}
              rounded={6}
              items="center"
              justify="center"
              hoverStyle={{ background: paint.hover }}
            >
              <X size={13} color={paint.dim} />
            </XStack>
          </XStack>
        </XStack>

        {splitTab === 'inbox' ? (
          <ScrollArea flex={1} minH={0}>
            <YStack p={14} gap={10}>
              <SizableText fontSize={11} fontWeight="600" style={{ color: paint.dim }}>
                {`WORKSPACE INBOX (${attention.filter((a) => !a.archived).length})`}
              </SizableText>
              {attention.filter((a) => !a.archived).length === 0 ? (
                <SizableText fontSize={12} style={{ color: paint.dim }}>
                  All caught up — no pending notifications.
                </SizableText>
              ) : (
                attention
                  .filter((a) => !a.archived)
                  .slice(0, 8)
                  .map((item) => (
                    <YStack
                      key={item.id}
                      {...press(() => navigate(item.targetPath || '/inbox'), item.title)}
                      p={10}
                      rounded={10}
                      borderWidth={1}
                      gap={4}
                      style={{ backgroundColor: paint.card, borderColor: paint.border }}
                      hoverStyle={{ background: paint.rowHover }}
                    >
                      <XStack items="center" justify="space-between">
                        <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
                          {item.agentHandle || item.badgeText || item.space}
                        </SizableText>
                        <SizableText fontSize={10.5} style={{ color: item.read ? paint.dim : paint.speaking }}>
                          {item.read ? 'Read' : 'New'}
                        </SizableText>
                      </XStack>
                      <SizableText fontSize={12.5} fontWeight="500" style={{ color: paint.ink }}>
                        {item.title}
                      </SizableText>
                      {item.subtitle ? (
                        <SizableText fontSize={12} lineHeight={17} style={{ color: paint.mute }} numberOfLines={2}>
                          {item.subtitle}
                        </SizableText>
                      ) : null}
                    </YStack>
                  ))
              )}
              <XStack
                {...press(() => navigate('/inbox'), 'Open full Inbox')}
                px={10}
                py={7}
                rounded={8}
                borderWidth={1}
                items="center"
                justify="center"
                style={{ borderColor: paint.border }}
                hoverStyle={{ background: paint.hover }}
              >
                <SizableText fontSize={12} style={{ color: paint.ink }}>
                  Open full Inbox →
                </SizableText>
              </XStack>
            </YStack>
          </ScrollArea>
        ) : (
        <ScrollArea flex={1} minH={0}>
          <YStack p={14} gap={12}>
            <XStack flexWrap="wrap" gap={6}>
              {bots.map((b) => (
                <XStack
                  key={b.id}
                  {...press(() => setSplitPrompt((p) => (p.includes(`@${b.handle}`) ? p : `@${b.handle} ${p}`)), `Mention @${b.handle}`)}
                  px={8}
                  py={4}
                  rounded={round.pill}
                  borderWidth={1}
                  items="center"
                  gap={5}
                  style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                  hoverStyle={{ background: paint.hover }}
                >
                  <YStack width={6} height={6} rounded={round.pill} style={{ backgroundColor: paint.speaking }} />
                  <SizableText fontSize={11.5} fontWeight="500" style={{ color: paint.ink }}>
                    {`@${b.handle}`}
                  </SizableText>
                </XStack>
              ))}
            </XStack>

            {recentAgentMsgs.length === 0 ? (
              <YStack py={24} gap={6}>
                <XStack items="center" gap={6}>
                  <Columns2 size={14} color={paint.dim} />
                  <SizableText fontSize={12.5} fontWeight="500" style={{ color: paint.mute }}>
                    Work side-by-side with your agents
                  </SizableText>
                </XStack>
                <SizableText fontSize={12} style={{ color: paint.dim }}>
                  Ask a specialist to summarize this view, draft a doc, triage tasks, or run a code task without leaving your screen.
                </SizableText>
              </YStack>
            ) : (
              recentAgentMsgs.map((m) => {
                const author = resolveAuthor(roster, m.authorId)
                return (
                  <YStack
                    key={m.id}
                    p={10}
                    rounded={10}
                    borderWidth={1}
                    gap={4}
                    style={{ backgroundColor: paint.card, borderColor: paint.border }}
                  >
                    <XStack items="center" justify="space-between">
                      <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
                        {author.bot ? `@${author.handle}` : author.name}
                      </SizableText>
                      <SizableText fontSize={10.5} style={{ color: paint.dim }}>
                        {m.at}
                      </SizableText>
                    </XStack>
                    <SizableText fontSize={12.5} lineHeight={18} style={{ color: paint.mute }}>
                      {decodeMentionsForDisplay(m.body, roster)}
                    </SizableText>
                  </YStack>
                )
              })
            )}
            {splitStatus ? (
              <SizableText fontSize={11.5} style={{ color: paint.speaking }}>
                {splitStatus}
              </SizableText>
            ) : null}
          </YStack>
        </ScrollArea>
        )}

        <YStack p={10} borderTopWidth={1} style={{ borderTopColor: paint.rule }}>
          <XStack
            px={10}
            py={7}
            rounded={10}
            borderWidth={1}
            items="center"
            gap={6}
            style={{ backgroundColor: paint.composer, borderColor: paint.composerRule }}
          >
            <Input
              flex={1}
              unstyled
              height={24}
              borderWidth={0}
              bg="transparent"
              fontSize={12.5}
              color={paint.ink}
              placeholder="Ask @dev, draft a doc, or create a task…"
              value={splitPrompt}
              onChangeText={setSplitPrompt}
              onKeyDown={(e: { key?: string; preventDefault?: () => void }) => {
                if (e.key === 'Enter') {
                  e.preventDefault?.()
                  void sendSplit()
                }
              }}
              data-testid="split-agent-input"
            />
            <YStack
              {...press(() => void sendSplit(), 'Send to agent')}
              width={24}
              height={24}
              rounded={12}
              items="center"
              justify="center"
              opacity={sending || !splitPrompt.trim() ? 0.5 : 1}
              style={{ backgroundColor: paint.composerAccent }}
            >
              <ArrowUp size={13} color={paint.composerAccentInk} />
            </YStack>
          </XStack>
        </YStack>
      </YStack>
    )
  }
  const parentMsg = showThread
    ? messages.find((m) => m.id === activeThread.messageId) ?? null
    : null
  const threadRoomId = parentMsg?.roomId ?? activeThread?.roomId
  const threadRoom = showThread && threadRoomId ? channels.find((c) => c.id === threadRoomId) ?? null : null
  const threadReplies = parentMsg?.replies ?? (showThread ? activeThread.replies : undefined)

  const openChatWith = async (member: RosterMember) => {
    const myBare = bareAccount(currentUser?.accountId || currentUser?.id || '')
    if (!member.bot && myBare && bareAccount(member.id) === myBare) {
      navigate('/office')
      return
    }
    const dmId = await openDmWithMember(member.id).catch(() => null)
    if (dmId) navigate(`/chat/${dmId}`)
    else if (hasAccount(member)) navigate(`/chat/with-${member.id}`)
  }

  if (showThread && threadRoomId && threadReplies) {
    const replies = threadReplies
    const parentAuthor = parentMsg ? resolveAuthor(roster, parentMsg.authorId) : null
    const roomLabel = threadRoom ? (threadRoom.kind === 'dm' ? threadRoom.name : `#${threadRoom.name}`) : 'Channel'
    const totalReplies = parentMsg ? Math.max(parentMsg.replyCount, replies.length) : replies.length

    const submitReply = async () => {
      const clean = replyText.trim()
      if (!clean || sending) return
      setSending(true)
      try {
        await sendThreadReply(threadRoomId, activeThread.messageId, clean, alsoToChannel)
        setReplyText('')
      } finally {
        setSending(false)
      }
    }

    return (
      <YStack
        width={full ? '100%' : ASIDE}
        shrink={0}
        minH={0}
        rounded={full ? 0 : PANE_ROUND}
        borderWidth={1}
        overflow="hidden"
        style={{
          backgroundColor: paint.aside,
          borderColor: paint.paneEdge,
          ...(full ? { position: 'absolute' as const, inset: 0, zIndex: 20 } : {}),
        }}
        data-testid="mattermost-thread-rhs"
      >
        {/* Thread RHS Header */}
        <XStack
          height={44}
          px={14}
          items="center"
          justify="space-between"
          borderBottomWidth={1}
          style={{ borderBottomColor: paint.rule }}
        >
          <XStack items="center" gap={7} minW={0} flex={1}>
            <MessagesSquare size={14} color={paint.ink} />
            <SizableText fontSize={13} fontWeight="700" style={{ color: paint.ink }}>
              Thread
            </SizableText>
            <SizableText fontSize={12} style={{ color: paint.dim }} numberOfLines={1}>
              {roomLabel}
            </SizableText>
          </XStack>
          <XStack
            {...press(() => {
              closeThreadPane()
              // The link that opened it is spent: a stale ?thread would reopen it.
              if (searchParams.has('thread') || searchParams.has('msg')) {
                const next = new URLSearchParams(searchParams)
                next.delete('thread')
                next.delete('msg')
                setSearchParams(next, { replace: true })
              }
            }, 'Close thread')}
            width={24}
            height={24}
            rounded={6}
            items="center"
            justify="center"
            hoverStyle={{ background: paint.hover }}
            focusVisibleStyle={ring}
            data-testid="close-thread-rhs"
          >
            <X size={14} color={paint.dim} />
          </XStack>
        </XStack>

        {/* Thread Parent + Replies Stream */}
        <ScrollArea flex={1} minH={0}>
          <YStack p={12} gap={12}>
            {/* Parent Message (or why it is not here) */}
            {!parentMsg || !parentAuthor ? (
              <SizableText data-testid="thread-parent-not-loaded" fontSize={12} style={{ color: paint.dim }}>
                The message this thread answers is older than what's loaded in the room.
              </SizableText>
            ) : (
            <YStack
              p={10}
              rounded={9}
              borderWidth={1}
              gap={6}
              style={{ backgroundColor: paint.card, borderColor: paint.border }}
            >
              <XStack items="center" gap={8}>
                <MemberPortrait member={parentAuthor} size={24} />
                <SizableText fontSize={12.5} fontWeight="700" style={{ color: paint.ink }}>
                  {parentAuthor.name}
                </SizableText>
                <SizableText fontSize={10.5} style={{ color: paint.dim }}>
                  {parentMsg.at}
                </SizableText>
              </XStack>
              <SizableText fontSize={12.5} lineHeight={18} style={{ color: paint.fg }}>
                {parentMsg.body.split('```')[0]?.trim() || parentMsg.body}
              </SizableText>
            </YStack>
            )}

            {/* Replies Divider */}
            <XStack items="center" gap={8}>
              <SizableText fontSize={11} fontWeight="600" style={{ color: paint.dim }}>
                {`${totalReplies} ${totalReplies === 1 ? 'reply' : 'replies'}`}
              </SizableText>
              <YStack flex={1} height={1} style={{ backgroundColor: paint.rule }} />
            </XStack>

            {/* Thread Replies */}
            {replies.length === 0 ? (
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                No replies yet — start the thread below.
              </SizableText>
            ) : (
              <YStack gap={10}>
                {replies.map((rep) => {
                  const repAuthor = resolveAuthor(roster, rep.authorId)
                  return (
                    <XStack
                      key={rep.id}
                      gap={8}
                      items="flex-start"
                      p={4}
                      rounded={6}
                      data-testid={`thread-reply-${rep.id}`}
                      data-focused={rep.id === focusReply ? 'true' : undefined}
                      style={{ backgroundColor: rep.id === focusReply ? paint.rowActive : 'transparent' }}
                    >
                      <MemberPortrait member={repAuthor} size={24} />
                      <YStack flex={1} minW={0} gap={2}>
                        <XStack items="center" gap={6}>
                          <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
                            {repAuthor.bot ? `@${repAuthor.handle}` : repAuthor.shortName}
                          </SizableText>
                          <SizableText fontSize={10.5} style={{ color: paint.dim }}>
                            {rep.at}
                          </SizableText>
                        </XStack>
                        <SizableText fontSize={12.5} lineHeight={18} style={{ color: paint.fg }}>
                          {decodeMentionsForDisplay(rep.body, roster)}
                        </SizableText>
                      </YStack>
                    </XStack>
                  )
                })}
              </YStack>
            )}
          </YStack>
        </ScrollArea>

        {/* Thread RHS Composer + `Also send to #channel` */}
        <YStack
          p={10}
          gap={7}
          borderTopWidth={1}
          style={{ borderTopColor: paint.rule, backgroundColor: paint.aside }}
        >
          <XStack
            px={10}
            py={6}
            rounded={9}
            borderWidth={1}
            items="center"
            gap={6}
            style={{ backgroundColor: paint.composer, borderColor: paint.composerRule }}
          >
            <Input
              flex={1}
              unstyled
              height={24}
              borderWidth={0}
              bg="transparent"
              fontSize={12.5}
              color={paint.ink}
              placeholder="Reply to thread…"
              value={replyText}
              onChangeText={setReplyText}
              onKeyDown={(e: { key?: string; preventDefault?: () => void }) => {
                if (e.key === 'Enter') {
                  e.preventDefault?.()
                  void submitReply()
                }
              }}
              data-testid="thread-rhs-input"
            />
            <YStack
              {...press(() => void submitReply(), 'Send thread reply')}
              width={24}
              height={24}
              rounded={12}
              items="center"
              justify="center"
              opacity={sending ? 0.5 : 1}
              style={{ backgroundColor: paint.composerAccent }}
            >
              <ArrowUp size={13} color={paint.composerAccentInk} />
            </YStack>
          </XStack>

          <XStack
            {...press(() => setAlsoToChannel((v) => !v), `Also send to ${roomLabel}`)}
            items="center"
            gap={6}
            px={2}
          >
            <YStack
              width={14}
              height={14}
              rounded={4}
              borderWidth={1}
              items="center"
              justify="center"
              style={{
                backgroundColor: alsoToChannel ? paint.ink : 'transparent',
                borderColor: alsoToChannel ? paint.ink : paint.dim,
              }}
            >
              {alsoToChannel ? <Check size={10} color={paint.ground} /> : null}
            </YStack>
            <SizableText fontSize={11.5} style={{ color: paint.mute }}>
              {`Also send to ${roomLabel}`}
            </SizableText>
          </XStack>
        </YStack>
      </YStack>
    )
  }

  // MODE 2: Workforce & Members Roster
  const agents = roster.filter((m) => m.bot)
  const humans = roster.filter((m) => !m.bot)
  const humansOnline = humans.filter((h) => h.presence === 'online').length

  return (
    <YStack
      width={ASIDE}
      shrink={0}
      minH={0}
      rounded={PANE_ROUND}
      borderWidth={1}
      overflow="hidden"
      style={{ backgroundColor: paint.aside, borderColor: paint.paneEdge }}
      data-testid="workforce-roster-rhs"
    >
      {onHome ? (
        <YStack px={18} pt={18} pb={10} gap={2}>
          <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.ink }}>
            Your workforce
          </SizableText>
          <SizableText fontSize={11.5} style={{ color: paint.dim }}>
            {hydrating
              ? 'Loading roster…'
              : `${agents.length} ${agents.length === 1 ? 'agent' : 'agents'} · ${humansOnline} online`}
          </SizableText>
        </YStack>
      ) : (
        <XStack
          height={44}
          px={14}
          items="center"
          justify="space-between"
          borderBottomWidth={1}
          style={{ borderBottomColor: paint.rule }}
        >
          <SizableText fontSize={12.5} fontWeight="600" style={{ color: paint.ink }}>
            {`Members · ${agents.length + humans.length}`}
          </SizableText>
          <XStack
            {...press(toggleRosterPane, 'Hide roster')}
            width={24}
            height={24}
            rounded={6}
            items="center"
            justify="center"
            hoverStyle={{ background: paint.hover }}
          >
            <X size={13} color={paint.dim} />
          </XStack>
        </XStack>
      )}

      <ScrollArea flex={1} minH={0}>
        <YStack px={12} py={onHome ? 6 : 10} gap={onHome ? 6 : 14}>
          {!onHome ? (
            <SizableText px={6} fontSize={10.5} fontWeight="700" style={{ color: paint.dim, letterSpacing: 0.6 }}>
              {`AI AGENTS — ${agents.length}`}
            </SizableText>
          ) : null}

          <YStack gap={2}>
            {agents.length === 0 ? (
              <SizableText px={6} py={4} fontSize={11.5} style={{ color: paint.dim }}>
                {hydrating ? 'Loading agents…' : 'No bots in this workspace yet.'}
              </SizableText>
            ) : (
              agents.map((ag) => (
                <RosterRow key={ag.id} member={ag} onPress={() => void openChatWith(ag)} />
              ))
            )}
          </YStack>

          {!onHome ? (
            <YStack gap={2} pt={4}>
              <SizableText px={6} pb={2} fontSize={10.5} fontWeight="700" style={{ color: paint.dim, letterSpacing: 0.6 }}>
                {`HUMANS — ${humans.length} (${humansOnline} ONLINE)`}
              </SizableText>
              {humans.length === 0 ? (
                <SizableText px={6} py={4} fontSize={11.5} style={{ color: paint.dim }}>
                  {hydrating ? 'Loading humans…' : 'No human members loaded.'}
                </SizableText>
              ) : (
                humans.map((hu) => (
                  <RosterRow key={hu.id} member={hu} onPress={() => void openChatWith(hu)} />
                ))
              )}
            </YStack>
          ) : null}
        </YStack>
      </ScrollArea>

      <XStack
        {...press(() => navigate('/office'), 'View entire workforce in Virtual Office')}
        px={18}
        py={12}
        borderTopWidth={1}
        items="center"
        justify="space-between"
        style={{ borderTopColor: paint.rule }}
        hoverStyle={{ background: paint.hover }}
      >
        <SizableText fontSize={12} style={{ color: paint.dim }}>
          Open Virtual Office →
        </SizableText>
      </XStack>
    </YStack>
  )
}

function presenceColor(presence: RosterMember['presence']): string {
  if (presence === 'online' || presence === 'voice') return state.done
  if (presence === 'busy') return state.doing
  if (presence === 'gated') return paint.sevInk
  return paint.dim
}

function RosterRow({
  member,
  onPress,
}: {
  member: RosterMember
  onPress: () => void
}) {
  return (
    <XStack
      {...(hasAccount(member) ? press(onPress, `${member.name} · ${member.activity}`) : { 'aria-disabled': true })}
      px={9}
      py={7}
      rounded={10}
      items="center"
      gap={10}
      hoverStyle={{ background: paint.rowHover }}
      focusVisibleStyle={ring}
      data-testid={`roster-member-${member.id}`}
    >
      <YStack position="relative" shrink={0}>
        <MemberPortrait member={member} size={30} speaking={Boolean(member.speaking)} />
        <YStack
          position="absolute"
          b={-1}
          r={-1}
          width={8}
          height={8}
          rounded={round.pill}
          borderWidth={1.5}
          style={{
            backgroundColor: presenceColor(member.presence),
            borderColor: paint.aside,
          }}
        />
      </YStack>
      <YStack flex={1} minW={0}>
        <XStack items="center" gap={5}>
          <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
            {member.name}
          </SizableText>
          {member.bot ? (
            <SizableText fontSize={9.5} fontWeight="700" style={{ color: paint.mute, fontFamily: 'var(--font-mono)' }}>
              APP
            </SizableText>
          ) : null}
        </XStack>
        <SizableText fontSize={11.5} style={{ color: paint.dim }} numberOfLines={1}>
          {hasAccount(member) ? member.activity || (member.bot ? `@${member.handle}` : member.presence) : NOT_A_MEMBER}
        </SizableText>
      </YStack>
    </XStack>
  )
}
