/**
 * Universal Attention Inbox (`/inbox`) — "What needs me?"
 *
 * Aggregates `Decision`, `To-do`, and `Read` cards across every authorized org,
 * workspace, agent, task handoff, and channel. Tabs (`Needs you`, `Held`,
 * `Answered`) are URL-synced and mobile defaults to `Needs you`.
 *
 * Legacy `?view=approvals` deep links remain honored via `PendingApprovals`.
 * "Needs you" opens with the HIP-1452 decisions filed at `/v1/inbox/approvals`.
 */
import { ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import { CheckCheck, Inbox as InboxIcon, RefreshCw } from '@hanzogui/lucide-icons-2'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { Decisions } from '~/inbox/Decisions.tsx'
import { PendingApprovals, Quiet, Refused, usePendingCount } from '~/inbox/Pending.tsx'
import { PulseCardView } from '~/inbox/PulseCardView.tsx'
import {
  isMobileViewport,
  resolveInboxTab,
  type InboxTab,
  type PulseCardKind,
} from '~/inbox/pulse.ts'
import { usePulseData } from '~/inbox/pulseStore.ts'
import { retryBoard, useBoardView } from '~/handoff/store.ts'
import { press } from '~/shell/press.ts'
import { useWidth } from '~/shell/useWidth.ts'
import { paint, ring, round } from '~/theme/theme.ts'
import {
  markAllAttentionRead,
  refreshInboxFromBackend,
  useWorkspace,
} from '~/workspace/store.ts'

type KindFilter = 'all' | PulseCardKind

export function InboxWorkspace() {
  const [stageWidth, onStageLayout] = useWidth()
  const isMobile = isMobileViewport(stageWidth)
  const { inboxUnread, hydrating, inboxError } = useWorkspace()
  const boardView = useBoardView()
  const { needsYouCards, heldCards, answeredCards, counters } = usePulseData()
  const pendingCount = usePendingCount()

  const [searchParams, setSearchParams] = useSearchParams()
  const activeView = resolveInboxTab(searchParams, { isMobile })
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  /** Pending HIP-1452 decisions, undefined until read; bumping the epoch re-reads them. */
  const [decisionCount, setDecisionCount] = useState<number | undefined>(undefined)
  const [decisionsEpoch, setDecisionsEpoch] = useState(0)
  const showDecisions = activeView === 'needs-you' && (kindFilter === 'all' || kindFilter === 'decision')

  const setTab = (tab: InboxTab) => {
    const next = new URLSearchParams(searchParams)
    next.delete('view')
    if (tab === 'needs-you') next.delete('tab')
    else next.set('tab', tab)
    setSearchParams(next)
  }

  const refreshAll = () => {
    retryBoard()
    void refreshInboxFromBackend()
    setDecisionsEpoch((n) => n + 1)
  }

  const countsReady = counters.needsYou.phase === 'ready'
  const rawList =
    activeView === 'held'
      ? heldCards
      : activeView === 'answered'
        ? answeredCards
        : needsYouCards

  const visible =
    kindFilter === 'all' ? rawList : rawList.filter((card) => card.kind === kindFilter)

  const loading =
    (boardView.status.phase === 'loading' || hydrating) &&
    visible.length === 0 &&
    boardView.status.phase !== 'error' &&
    !inboxError

  const primaryTabs: ReadonlyArray<{ id: InboxTab; label: string; count?: number }> = [
    {
      id: 'needs-you',
      label: 'Needs you',
      count: countsReady && decisionCount !== undefined ? needsYouCards.length + decisionCount : undefined,
    },
    { id: 'held', label: 'Held', count: countsReady ? heldCards.length : undefined },
    { id: 'answered', label: 'Answered', count: countsReady ? answeredCards.length : undefined },
  ]

  const kindChips: ReadonlyArray<{ id: KindFilter; label: string }> = [
    { id: 'all', label: 'All types' },
    { id: 'decision', label: 'Decision' },
    { id: 'todo', label: 'To-do' },
    { id: 'read', label: 'Read' },
  ]

  return (
    <YStack
      flex={1}
      minW={0}
      minH={0}
      onLayout={onStageLayout}
      style={{ backgroundColor: paint.panel }}
      data-testid="inbox-workspace"
    >
      {/* Header + Tabs */}
      <YStack
        px={18}
        py={10}
        gap={10}
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <XStack items="center" justify="space-between" gap={10} flexWrap="wrap">
          <XStack items="center" gap={8}>
            <InboxIcon size={15} color={paint.ink} />
            <SizableText fontSize={14} fontWeight="700" style={{ color: paint.ink }}>
              Inbox
            </SizableText>
            <SizableText fontSize={12} style={{ color: paint.dim }}>
              What needs me?
            </SizableText>
            {counters.needsYou.phase === 'ready' ? (
              <XStack
                px={7}
                py={1}
                rounded={round.pill}
                style={{ backgroundColor: paint.elevated, borderWidth: 1, borderColor: paint.border }}
                data-testid="inbox-needs-you-badge"
              >
                <SizableText fontSize={11} fontWeight="600" style={{ color: paint.ink }}>
                  {`${counters.needsYou.count + (decisionCount ?? 0)} needs you`}
                </SizableText>
              </XStack>
            ) : counters.needsYou.phase === 'loading' ? (
              <SizableText fontSize={11.5} style={{ color: paint.dim }}>
                Syncing…
              </SizableText>
            ) : null}
          </XStack>

          <XStack items="center" gap={6} flexWrap="wrap">
            {activeView === 'approvals' ? (
              <XStack
                {...press(() => setTab('needs-you'), pendingCount === undefined ? 'Approvals' : `Approvals (${pendingCount})`)}
                height={26}
                px={10}
                rounded={6}
                borderWidth={1}
                items="center"
                style={{ backgroundColor: paint.rowActive, borderColor: paint.border }}
              >
                <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
                  {pendingCount === undefined ? 'Approvals' : `Approvals (${pendingCount})`}
                </SizableText>
              </XStack>
            ) : null}

            {inboxUnread > 0 ? (
              <XStack
                {...press(() => void markAllAttentionRead(), 'Mark all read')}
                height={26}
                px={9}
                rounded={6}
                borderWidth={1}
                items="center"
                gap={4}
                style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                hoverStyle={{ background: paint.hover }}
                focusVisibleStyle={ring}
              >
                <CheckCheck size={12} color={paint.ink} />
                <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
                  Mark all read
                </SizableText>
              </XStack>
            ) : null}

            <XStack
              {...press(refreshAll, 'Refresh inbox')}
              width={26}
              height={26}
              rounded={6}
              borderWidth={1}
              items="center"
              justify="center"
              style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
            >
              <RefreshCw size={12} color={paint.mute} />
            </XStack>
          </XStack>
        </XStack>

        {/* Primary Tabs: Needs you / Held / Answered + Kind Filters */}
        <XStack items="center" justify="space-between" gap={8} flexWrap="wrap">
          <XStack items="center" gap={5} flexWrap="wrap" role="tablist" aria-label="Inbox tabs">
            {primaryTabs.map((t) => {
              const active = activeView === t.id
              const text = t.count === undefined ? t.label : `${t.label} (${t.count})`
              return (
                <XStack
                  key={t.id}
                  {...press(() => setTab(t.id), t.label)}
                  role="tab"
                  aria-selected={active}
                  height={28}
                  px={11}
                  rounded={round.pill}
                  borderWidth={1}
                  items="center"
                  style={{
                    backgroundColor: active ? paint.rowActive : 'transparent',
                    borderColor: active ? paint.border : paint.rule,
                  }}
                  hoverStyle={active ? undefined : { background: paint.rowHover }}
                  focusVisibleStyle={ring}
                  data-testid={`inbox-tab-${t.id}`}
                >
                  <SizableText
                    fontSize={12}
                    fontWeight={active ? '600' : '500'}
                    style={{ color: active ? paint.ink : paint.mute }}
                  >
                    {text}
                  </SizableText>
                </XStack>
              )
            })}
          </XStack>

          {activeView !== 'approvals' ? (
            <XStack items="center" gap={4} flexWrap="wrap">
              {kindChips.map((chip) => {
                const active = kindFilter === chip.id
                return (
                  <XStack
                    key={chip.id}
                    {...press(() => setKindFilter(chip.id), chip.label)}
                    height={24}
                    px={8}
                    rounded={6}
                    borderWidth={1}
                    items="center"
                    style={{
                      backgroundColor: active ? paint.elevated : 'transparent',
                      borderColor: active ? paint.border : paint.rule,
                    }}
                    hoverStyle={active ? undefined : { background: paint.rowHover }}
                    data-testid={`inbox-kind-${chip.id}`}
                  >
                    <SizableText
                      fontSize={11}
                      fontWeight={active ? '600' : '400'}
                      style={{ color: active ? paint.ink : paint.dim }}
                    >
                      {chip.label}
                    </SizableText>
                  </XStack>
                )
              })}
            </XStack>
          ) : null}
        </XStack>
      </YStack>

      <ScrollArea flex={1} minH={0}>
        <YStack p={20} gap={12} maxW={820} width="100%" style={{ marginInline: 'auto' }}>
          {activeView === 'approvals' ? (
            <PendingApprovals testId="inbox-approvals" />
          ) : (
            <>
              {boardView.status.phase === 'error' ? (
                <Refused
                  testId="inbox-approvals-error"
                  what="Couldn't read the board"
                  why={boardView.status.message}
                  onRetry={retryBoard}
                />
              ) : null}

              {inboxError ? (
                <Refused
                  testId="inbox-feed-error"
                  what="Couldn't read workspace inbox"
                  why={inboxError}
                  onRetry={() => void refreshInboxFromBackend()}
                />
              ) : null}

              {showDecisions ? <Decisions key={decisionsEpoch} onCount={setDecisionCount} /> : null}

              {loading ? (
                <Quiet>Syncing your inbox across workspaces…</Quiet>
              ) : showDecisions && decisionCount !== 0 && visible.length === 0 ? null : visible.length === 0 &&
                boardView.status.phase !== 'error' &&
                !inboxError ? (
                <YStack
                  p={24}
                  rounded={14}
                  borderWidth={1}
                  gap={6}
                  style={{ backgroundColor: paint.card, borderColor: paint.border }}
                  data-testid="inbox-empty-state"
                >
                  <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
                    {activeView === 'needs-you'
                      ? 'Nothing needs you right now'
                      : activeView === 'held'
                        ? 'No held items'
                        : 'No answered items yet'}
                  </SizableText>
                  <SizableText fontSize={12.5} style={{ color: paint.dim }}>
                    {activeView === 'needs-you'
                      ? 'Pending approvals (Decisions), delegated follow-ups (To-dos), and unread updates (Reads) across your authorized workspaces appear here.'
                      : activeView === 'held'
                        ? 'Items you hold for later or send back for revisions appear here until resumed.'
                        : 'Approved or denied decisions and items you marked read appear here with their live receipt.'}
                  </SizableText>
                </YStack>
              ) : (
                visible.map((card) => <PulseCardView key={card.id} card={card} />)
              )}
            </>
          )}
        </YStack>
      </ScrollArea>
    </YStack>
  )
}
