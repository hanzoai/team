/**
 * Briefing Workspace (`/briefing`) — "What should I know?" (hanzo-inc/app#650)
 *
 * Continuously synthesized workspace briefing derived strictly from live state:
 *  - Pending decisions needing your sign-off
 *  - Active work & overdue items (`buildHomeSummary`)
 *  - Recently updated workspace docs (`spaces`)
 *  - On-demand AI briefing generation backed by live `/v1/chat/completions`
 */
import { ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import {
  ArrowRight,
  BookOpen,
  FileText,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from '@hanzogui/lucide-icons-2'
import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router'

import { retryBoard, useBoardView } from '~/handoff/store.ts'
import { buildHomeSummary } from '~/home/summary.ts'
import { Quiet, Refused } from '~/inbox/Pending.tsx'
import { PulseCardView } from '~/inbox/PulseCardView.tsx'
import { usePulseData } from '~/inbox/pulseStore.ts'
import { press } from '~/shell/press.ts'
import { paint, ring, round } from '~/theme/theme.ts'
import { refreshInboxFromBackend, useWorkspace } from '~/workspace/store.ts'
import {
  hydrateHomeChats,
  selectHomeConversation,
  sendHomePrompt,
  useHomeChats,
} from './homeChatStore.ts'

export function BriefingWorkspace() {
  const navigate = useNavigate()
  const { spaces, channels, composerModel, hydrating, inboxError } = useWorkspace()
  const boardView = useBoardView()
  const { needsYouCards, counters, orgName } = usePulseData()
  const { conversations, busy: aiBusy } = useHomeChats()

  useEffect(() => {
    void hydrateHomeChats()
  }, [])

  const decisionCards = useMemo(
    () => needsYouCards.filter((c) => c.kind === 'decision'),
    [needsYouCards],
  )

  const summary = useMemo(
    () => (boardView.status.phase === 'ready' ? buildHomeSummary({ issues: boardView.issues }) : null),
    [boardView.status.phase, boardView.issues],
  )

  const overdueTotal = summary ? summary.owners.reduce((sum, o) => sum + o.overdue, 0) : null

  const generateBriefing = async () => {
    const context = [
      `Organization: ${orgName}`,
      `Pending decisions: ${decisionCards.length} (${decisionCards.slice(0, 5).map((d) => d.title).join('; ') || 'none'})`,
      `Needs you total: ${counters.needsYou.phase === 'ready' ? counters.needsYou.count : 'unknown'}`,
      `Active tasks: ${summary ? summary.activeCount : 'unknown'} (overdue: ${overdueTotal ?? 'unknown'})`,
      `Active channels: ${channels.filter((c) => c.kind === 'channel').map((c) => `#${c.name}`).slice(0, 10).join(', ') || 'none'}`,
      `Recent docs: ${spaces.slice(0, 8).map((s) => s.title).join(', ') || 'none'}`,
    ].join('\n')

    const conv = await sendHomePrompt(
      'Synthesize an executive workspace briefing: highlight urgent decisions, overdue blockers, and recommended priorities.',
      { model: composerModel, contextSummary: context },
    )
    if (conv) {
      selectHomeConversation(conv.id)
      navigate('/home')
    }
  }

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="briefing-workspace">
      <XStack
        height={48}
        px={18}
        items="center"
        justify="space-between"
        gap={10}
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <XStack items="center" gap={8}>
          <BookOpen size={15} color={paint.ink} />
          <SizableText fontSize={14} fontWeight="700" style={{ color: paint.ink }}>
            Briefing
          </SizableText>
          <SizableText fontSize={12} style={{ color: paint.dim }}>
            What should I know?
          </SizableText>
        </XStack>

        <XStack items="center" gap={6}>
          <XStack
            {...press(() => {
              retryBoard()
              void refreshInboxFromBackend()
            }, 'Refresh briefing')}
            width={28}
            height={28}
            rounded={round.pill}
            borderWidth={1}
            items="center"
            justify="center"
            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
            focusVisibleStyle={ring}
          >
            <RefreshCw size={12} color={paint.mute} />
          </XStack>
          <XStack
            {...press(() => void generateBriefing(), 'Synthesize live AI briefing')}
            height={28}
            px={12}
            gap={5}
            rounded={round.pill}
            items="center"
            style={{ backgroundColor: paint.composerAccent, opacity: aiBusy ? 0.6 : 1 }}
            focusVisibleStyle={ring}
            data-testid="briefing-generate-btn"
          >
            <Sparkles size={12} color={paint.composerAccentInk} />
            <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>
              {aiBusy ? 'Synthesizing…' : 'Synthesize briefing'}
            </SizableText>
          </XStack>
        </XStack>
      </XStack>

      <ScrollArea flex={1} minH={0}>
        <YStack p={24} gap={20} maxW={820} width="100%" style={{ marginInline: 'auto' }}>
          {boardView.status.phase === 'error' ? (
            <Refused
              testId="briefing-board-error"
              what="Couldn't read the board"
              why={boardView.status.message}
              onRetry={retryBoard}
            />
          ) : null}

          {inboxError ? (
            <Refused
              testId="briefing-inbox-error"
              what="Couldn't read workspace inbox"
              why={inboxError}
              onRetry={() => void refreshInboxFromBackend()}
            />
          ) : null}

          {/* Section 1: Decisions needing sign-off */}
          <YStack gap={10}>
            <XStack items="center" justify="space-between">
              <XStack items="center" gap={6}>
                <ShieldAlert size={14} color={paint.sevInk} />
                <SizableText fontSize={13.5} fontWeight="700" style={{ color: paint.ink }}>
                  Decisions awaiting you
                </SizableText>
              </XStack>
              <XStack {...press(() => navigate('/inbox'), 'Open Inbox')} items="center" gap={4}>
                <SizableText fontSize={12} fontWeight="600" style={{ color: paint.mute }}>
                  Open Inbox
                </SizableText>
                <ArrowRight size={12} color={paint.mute} />
              </XStack>
            </XStack>

            {boardView.status.phase === 'loading' && decisionCards.length === 0 ? (
              <Quiet>Checking pending decisions…</Quiet>
            ) : decisionCards.length === 0 ? (
              <Quiet>No pending decisions require your approval right now.</Quiet>
            ) : (
              decisionCards.slice(0, 4).map((card) => <PulseCardView key={card.id} card={card} compact />)
            )}
          </YStack>

          {/* Section 2: Active Ownership & Overdue Summary */}
          <YStack gap={10}>
            <XStack items="center" justify="space-between">
              <SizableText fontSize={13.5} fontWeight="700" style={{ color: paint.ink }}>
                Work in flight &amp; blockers
              </SizableText>
              <XStack {...press(() => navigate('/issues'), 'Open Tasks')} items="center" gap={4}>
                <SizableText fontSize={12} fontWeight="600" style={{ color: paint.mute }}>
                  Open Tasks
                </SizableText>
                <ArrowRight size={12} color={paint.mute} />
              </XStack>
            </XStack>

            {boardView.status.phase === 'loading' ? (
              <Quiet>Reading live task ownership…</Quiet>
            ) : !summary || summary.owners.length === 0 ? (
              <Quiet>No active tasks are currently assigned on the board.</Quiet>
            ) : (
              <YStack rounded={12} borderWidth={1} overflow="hidden" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                {summary.owners.map((owner, idx) => (
                  <XStack
                    key={owner.id}
                    {...press(() => navigate('/issues'), `View tasks for ${owner.name}`)}
                    px={14}
                    py={11}
                    items="center"
                    justify="space-between"
                    gap={10}
                    borderTopWidth={idx === 0 ? 0 : 1}
                    style={{ borderTopColor: paint.rule }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }}>
                      {owner.name}
                    </SizableText>
                    <XStack items="center" gap={10}>
                      <SizableText fontSize={12} style={{ color: paint.mute }}>
                        {`${owner.active} active`}
                      </SizableText>
                      {owner.overdue > 0 ? (
                        <SizableText fontSize={12} fontWeight="600" style={{ color: paint.alert }}>
                          {`${owner.overdue} overdue`}
                        </SizableText>
                      ) : null}
                    </XStack>
                  </XStack>
                ))}
              </YStack>
            )}
          </YStack>

          {/* Section 3: Recently Updated Docs & AI Briefings */}
          <YStack gap={10}>
            <SizableText fontSize={13.5} fontWeight="700" style={{ color: paint.ink }}>
              Recent docs &amp; AI summaries
            </SizableText>
            {hydrating && spaces.length === 0 && conversations.length === 0 ? (
              <Quiet>Loading recent workspace documents…</Quiet>
            ) : spaces.length === 0 && conversations.length === 0 ? (
              <Quiet>No recent documents or AI briefings yet. Click “Synthesize briefing” above to generate one from live workspace state.</Quiet>
            ) : (
              <YStack gap={8}>
                {conversations.slice(0, 4).map((conv) => (
                  <XStack
                    key={conv.id}
                    {...press(() => {
                      selectHomeConversation(conv.id)
                      navigate('/home')
                    }, `Open ${conv.title}`)}
                    p={12}
                    rounded={10}
                    borderWidth={1}
                    items="center"
                    justify="space-between"
                    gap={10}
                    style={{ backgroundColor: paint.card, borderColor: paint.border }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <XStack items="center" gap={8} flex={1} minW={0}>
                      <Sparkles size={13} color={paint.ink} />
                      <SizableText fontSize={13} fontWeight="500" style={{ color: paint.ink }} numberOfLines={1}>
                        {conv.title}
                      </SizableText>
                    </XStack>
                    <SizableText fontSize={11} style={{ color: paint.dim }}>
                      AI summary
                    </SizableText>
                  </XStack>
                ))}
                {spaces.slice(0, 6).map((doc) => (
                  <XStack
                    key={doc.id}
                    {...press(() => navigate(`/spaces/${doc.id}`), `Open ${doc.title}`)}
                    p={12}
                    rounded={10}
                    borderWidth={1}
                    items="center"
                    justify="space-between"
                    gap={10}
                    style={{ backgroundColor: paint.card, borderColor: paint.border }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <XStack items="center" gap={8} flex={1} minW={0}>
                      <FileText size={13} color={paint.mute} />
                      <SizableText fontSize={13} fontWeight="500" style={{ color: paint.ink }} numberOfLines={1}>
                        {doc.title}
                      </SizableText>
                    </XStack>
                    <SizableText fontSize={11} style={{ color: paint.dim }}>
                      {doc.teamspaceName}
                    </SizableText>
                  </XStack>
                ))}
              </YStack>
            )}
          </YStack>
        </YStack>
      </ScrollArea>
    </YStack>
  )
}
