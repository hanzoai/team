/**
 * Hanzo Team Home Workspace (`/home`)
 *
 * What is waiting on a decision (the handoff store's pending approvals), who
 * holds the open work (the board's issues, by owner's name), and what changed
 * (the `/v1/team/inbox` notifications) — each row opens the record it names.
 */
import { Popover } from '@hanzo/gui'
import { ScrollArea, SizableText, Textarea, XStack, YStack } from '@hanzo/ui'
import { ArrowUp, AtSign, Bot, ChevronRight, Plus, User } from '@hanzogui/lucide-icons-2'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { retryBoard, useBoardView, usePendingApprovals } from '~/handoff/store.ts'
import { buildHomeSummary } from '~/home/summary.ts'
import { ApprovalCard } from '~/inbox/ApprovalCard.tsx'
import { press } from '~/shell/press.ts'
import { useTeamSettings } from '~/settings/preferences.ts'
import { paint, ring, round } from '~/theme/theme.ts'
import { formatDueDate } from '~/tracker/source.ts'
import {
  markAttentionRead,
  refreshInboxFromBackend,
  sendWorkspaceMessage,
  setComposerModel,
  useWorkspace,
  type ComposerModel,
} from '~/workspace/store.ts'

const MODELS: readonly ComposerModel[] = ['enso', 'zen6-coder', 'zen6-ultra']

function greetingByHour(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export function HomeWorkspace() {
  const navigate = useNavigate()
  const { attention, inboxUnread, inboxError, composerModel, roster, channels, currentUser, hydrating } = useWorkspace()
  const { settings, chat } = useTeamSettings()
  const effortLabel =
    settings.effortDisplay === 'bars'
      ? chat.effort === 'low'
        ? '▮▯▯'
        : chat.effort === 'high'
          ? '▮▮▮'
          : '▮▮▯'
      : 'Auto'
  const [prompt, setPrompt] = useState('')
  const [dispatchedNote, setDispatchedNote] = useState<{ text: string; channelId: string; channelName: string } | null>(null)
  const [modelOpen, setModelOpen] = useState(false)

  const primaryChannel =
    channels.find((c) => c.kind === 'channel' && c.name.toLowerCase() === 'general') ??
    channels.find((c) => c.kind === 'channel') ??
    channels[0] ??
    null
  const publicChannelCount = channels.filter((c) => c.kind === 'channel').length
  const activeBotsCount = roster.filter((r) => r.bot).length
  const firstName = currentUser?.name?.split(/\s+/)[0] || ''

  const submitObjective = async () => {
    const clean = prompt.trim()
    if (!clean || !primaryChannel) return
    setPrompt('')
    const sent = await sendWorkspaceMessage(primaryChannel.id, clean)
    if (sent) {
      setDispatchedNote({
        text: `Sent to #${primaryChannel.name}.`,
        channelId: primaryChannel.id,
        channelName: primaryChannel.name,
      })
    }
  }

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="home-v88-workspace">
      <XStack
        height={44}
        px={22}
        items="center"
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <SizableText fontSize={13.5} fontWeight="500" style={{ color: paint.mute }}>
          Home
        </SizableText>
      </XStack>

      <ScrollArea flex={1} minH={0}>
        <YStack
          width="100%"
          maxW={680}
          px={32}
          pt={30}
          pb={28}
          gap={26}
          style={{ marginInline: 'auto' }}
        >
          {/* Real Greeting */}
          <YStack gap={4}>
            <SizableText
              fontSize={28}
              lineHeight={34}
              fontWeight="600"
              style={{ color: paint.ink, letterSpacing: -0.5 }}
            >
              {firstName ? `${greetingByHour()}, ${firstName}.` : `${greetingByHour()}.`}
            </SizableText>
            <SizableText fontSize={13.5} style={{ color: paint.dim }}>
              {hydrating
                ? 'Syncing live workspace activity…'
                : `${publicChannelCount} ${publicChannelCount === 1 ? 'channel' : 'channels'} · ${activeBotsCount} ${activeBotsCount === 1 ? 'bot' : 'bots'} ready`}
            </SizableText>
          </YStack>

          {/* 3 Real Metric Tiles */}
          <XStack gap={8} $md={{ gap: 12 }}>
            <MetricTile
              count={hydrating ? '' : String(publicChannelCount)}
              label="Channels"
              onPress={() => navigate(primaryChannel ? `/chat/${primaryChannel.id}` : '/chat')}
            />
            <MetricTile
              count={hydrating ? '' : String(activeBotsCount)}
              label="Active bots"
              short="Bots"
              onPress={() => navigate('/office')}
            />
            <MetricTile
              count={inboxError || hydrating ? '' : String(inboxUnread)}
              label="Unread inbox"
              short="Unread"
              onPress={() => navigate('/inbox')}
            />
          </XStack>

          <Decisions />

          <Owners />

          {/* Recent changes: the inbox's notifications, each opening where it happened */}
          <YStack gap={8}>
            <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }} pb={4}>
              Recent changes
            </SizableText>

            {inboxError ? (
              <Refused testId="home-recent-error" what="Couldn't load recent changes" why={inboxError} onRetry={() => void refreshInboxFromBackend()} />
            ) : attention.length === 0 ? (
              <Quiet>{hydrating ? 'Loading inbox notifications…' : 'All caught up — no unread mentions or notifications.'}</Quiet>
            ) : (
              <YStack>
                {attention.slice(0, 6).map((item, idx) => (
                  <XStack
                    key={item.id}
                    {...press(() => {
                      if (!item.read) void markAttentionRead(item.id)
                      navigate(item.targetPath)
                    }, item.title)}
                    py={13}
                    px={6}
                    items="center"
                    justify="space-between"
                    gap={14}
                    borderBottomWidth={idx < Math.min(attention.length, 6) - 1 ? 1 : 0}
                    style={{ borderBottomColor: paint.rule }}
                    hoverStyle={{ background: paint.rowHover }}
                    focusVisibleStyle={ring}
                    data-testid={`home-attention-${item.id}`}
                  >
                    <XStack items="center" gap={13} flex={1} minW={0}>
                      <YStack
                        width={34}
                        height={34}
                        rounded={round.pill}
                        borderWidth={1}
                        items="center"
                        justify="center"
                        shrink={0}
                        style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                      >
                        <SizableText fontSize={10} fontWeight="700" style={{ color: paint.mute, letterSpacing: 0.4 }}>
                          {item.badgeText}
                        </SizableText>
                      </YStack>
                      <YStack flex={1} minW={0} gap={2}>
                        <SizableText fontSize={13.5} fontWeight={item.read ? '400' : '600'} style={{ color: paint.ink }} numberOfLines={1}>
                          {item.title}
                        </SizableText>
                        <SizableText fontSize={12} style={{ color: paint.dim }} numberOfLines={1}>
                          {item.subtitle}
                        </SizableText>
                      </YStack>
                    </XStack>
                    <ChevronRight size={15} color={paint.dim} />
                  </XStack>
                ))}
              </YStack>
            )}
          </YStack>

          {dispatchedNote ? (
            <XStack
              px={12}
              py={8}
              rounded={8}
              borderWidth={1}
              items="center"
              justify="space-between"
              style={{ backgroundColor: paint.card, borderColor: paint.border }}
            >
              <SizableText fontSize={12} style={{ color: paint.speaking }}>
                {dispatchedNote.text}
              </SizableText>
              <XStack {...press(() => navigate(`/chat/${dispatchedNote.channelId}`), `Open #${dispatchedNote.channelName}`)}>
                <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
                  {`Open #${dispatchedNote.channelName} →`}
                </SizableText>
              </XStack>
            </XStack>
          ) : null}

          {/* Unified Quick Dispatch Composer */}
          <YStack
            mt={8}
            px={16}
            pt={14}
            pb={12}
            gap={18}
            rounded={16}
            borderWidth={1}
            style={{ backgroundColor: paint.composer, borderColor: paint.composerRule }}
            data-testid="home-accomplish-composer"
          >
            <Textarea
              unstyled
              rows={1}
              minH={26}
              maxH={96}
              borderWidth={0}
              bg="transparent"
              fontSize={13.5}
              color={paint.ink}
              placeholder={
                primaryChannel
                  ? `Message #${primaryChannel.name} or @mention a workspace bot…`
                  : 'Create a channel first to dispatch messages…'
              }
              value={prompt}
              onChangeText={setPrompt}
              onKeyDown={(e: { nativeEvent?: { key?: string; metaKey?: boolean; ctrlKey?: boolean }; key?: string; shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean; preventDefault?: () => void }) => {
                const k = e.nativeEvent?.key ?? e.key
                const mod = Boolean(e.metaKey || e.ctrlKey || e.nativeEvent?.metaKey || e.nativeEvent?.ctrlKey)
                if (k === 'Enter' && (settings.enterToSend === 'mod-enter' ? mod : !e.shiftKey)) {
                  e.preventDefault?.()
                  void submitObjective()
                }
              }}
            />

            <XStack items="center" justify="space-between">
              <XStack items="center" gap={10}>
                <XStack
                  {...press(() => {
                    const botHandle = roster.find((r) => r.bot)?.handle
                    setPrompt((p) => `${p}${p ? '\n' : ''}- [ ] ${botHandle ? `@${botHandle} ` : ''}`)
                  }, 'Add executable task')}
                  width={26}
                  height={26}
                  rounded={13}
                  items="center"
                  justify="center"
                  hoverStyle={{ background: paint.hover }}
                >
                  <Plus size={15} color={paint.mute} />
                </XStack>
                <XStack
                  {...press(() => {
                    const nextBot = roster.find((r) => r.bot)?.handle
                    if (nextBot) {
                      setPrompt((p) => `${p}${p && !p.endsWith(' ') ? ' ' : ''}@${nextBot} `)
                    }
                  }, 'Mention specialist')}
                  width={26}
                  height={26}
                  rounded={13}
                  items="center"
                  justify="center"
                  hoverStyle={{ background: paint.hover }}
                >
                  <AtSign size={15} color={paint.mute} />
                </XStack>
              </XStack>

              <XStack items="center" gap={12}>
                <Popover open={modelOpen} onOpenChange={setModelOpen} placement="top-end" allowFlip stayInFrame>
                  <Popover.Trigger asChild>
                    <XStack
                      {...press(() => setModelOpen((v) => !v), 'Choose model')}
                      height={28}
                      px={14}
                      rounded={14}
                      borderWidth={1}
                      items="center"
                      justify="center"
                      style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                      hoverStyle={{ background: paint.hover }}
                    >
                      <SizableText fontSize={12} fontWeight="500" style={{ color: paint.mute }}>
                        {composerModel}
                      </SizableText>
                    </XStack>
                  </Popover.Trigger>
                  <Popover.Content
                    role="menu"
                    borderWidth={1}
                    rounded={10}
                    p={6}
                    width={176}
                    style={{ backgroundColor: paint.sidebar, borderColor: paint.paneEdge, zIndex: 100000 }}
                  >
                    <YStack gap={2}>
                      {MODELS.map((m) => (
                        <XStack
                          key={m}
                          {...press(() => {
                            setComposerModel(m)
                            setModelOpen(false)
                          }, m)}
                          px={8}
                          py={5}
                          rounded={6}
                          hoverStyle={{ background: paint.hover }}
                        >
                          <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
                            {m}
                          </SizableText>
                        </XStack>
                      ))}
                    </YStack>
                  </Popover.Content>
                </Popover>

                <SizableText
                  fontSize={12}
                  style={{
                    color: paint.dim,
                    fontFamily: settings.effortDisplay === 'bars' ? 'var(--font-mono)' : 'var(--font-sans)',
                  }}
                >
                  {effortLabel}
                </SizableText>

                <YStack
                  {...press(() => void submitObjective(), 'Submit')}
                  width={30}
                  height={30}
                  rounded={15}
                  items="center"
                  justify="center"
                  opacity={primaryChannel && prompt.trim() ? 1 : 0.6}
                  style={{ backgroundColor: paint.composerAccent }}
                  focusVisibleStyle={ring}
                >
                  <ArrowUp size={16} color={paint.composerAccentInk} />
                </YStack>
              </XStack>
            </XStack>
          </YStack>
        </YStack>
      </ScrollArea>
    </YStack>
  )
}

function MetricTile({
  count,
  label,
  short = label,
  onPress,
}: {
  count: string
  label: string
  /** The label at phone width, where three tiles share one row. */
  short?: string
  onPress: () => void
}) {
  return (
    <YStack
      {...press(onPress, `${count} ${label}`)}
      flex={1}
      minW={0}
      px={12}
      py={10}
      gap={2}
      $md={{ minW: 156, px: 20, py: 16, gap: 6 }}
      rounded={14}
      borderWidth={1}
      style={{ backgroundColor: paint.card, borderColor: paint.border }}
      hoverStyle={{ background: paint.elevated }}
      focusVisibleStyle={ring}
    >
      <SizableText fontSize={18} lineHeight={24} $md={{ fontSize: 23, lineHeight: 30 }} fontWeight="600" style={{ color: paint.ink }}>
        {count || '\u00a0'}
      </SizableText>
      <SizableText fontSize={11.5} numberOfLines={1} $md={{ display: 'none' }} style={{ color: paint.dim }}>
        {short}
      </SizableText>
      <SizableText fontSize={12} numberOfLines={1} display="none" $md={{ display: 'flex' }} style={{ color: paint.dim }}>
        {label}
      </SizableText>
    </YStack>
  )
}

/** A section's heading, with how many rows it holds once that is known. */
function Heading({ title, count }: { title: string; count?: number }) {
  return (
    <XStack items="baseline" gap={8} pb={4}>
      <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
        {title}
      </SizableText>
      {count !== undefined ? (
        <SizableText fontSize={12} style={{ color: paint.dim }}>
          {String(count)}
        </SizableText>
      ) : null}
    </XStack>
  )
}

/** A quiet sentence standing where rows would be. */
function Quiet({ children }: { children: string }) {
  return (
    <YStack p={18} rounded={14} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
      <SizableText fontSize={13} style={{ color: paint.dim }}>
        {children}
      </SizableText>
    </YStack>
  )
}

/** A read that was refused: what could not be shown, why, and a way to try again. */
function Refused({ what, why, onRetry, testId }: { what: string; why: string; onRetry: () => void; testId: string }) {
  return (
    <YStack
      p={18}
      gap={8}
      rounded={14}
      borderWidth={1}
      items="flex-start"
      role="alert"
      data-testid={testId}
      style={{ backgroundColor: paint.card, borderColor: paint.border }}
    >
      <XStack items="center" gap={6} flexWrap="wrap">
        <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }}>
          {what}
        </SizableText>
        <SizableText fontSize={13} style={{ color: paint.dim }}>
          ·
        </SizableText>
        <XStack {...press(onRetry, 'Try again')} rounded={6} focusVisibleStyle={ring}>
          <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink, textDecorationLine: 'underline' }}>
            Try again
          </SizableText>
        </XStack>
      </XStack>
      <SizableText fontSize={12} style={{ color: paint.dim }}>
        {why}
      </SizableText>
    </YStack>
  )
}

/**
 * Pending decisions: the one handoff store, approved or sent back right here.
 * Board-derived handoffs are only known once the board is read, so "none
 * waiting" (and the count) is said only then.
 */
function Decisions() {
  const approvals = usePendingApprovals()
  const { status } = useBoardView()
  const known = status.phase === 'ready'
  return (
    <YStack gap={8} data-testid="home-decisions">
      <Heading title="Waiting on a decision" count={known ? approvals.length : undefined} />
      {approvals.length > 0 ? (
        <YStack rounded={14} borderWidth={1} overflow="hidden" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
          {approvals.map((rec) => (
            <ApprovalCard key={rec.id} record={rec} />
          ))}
        </YStack>
      ) : null}
      {status.phase === 'error' ? (
        <Refused testId="home-decisions-error" what="Couldn't read the board" why={status.message} onRetry={retryBoard} />
      ) : status.phase === 'loading' ? (
        approvals.length === 0 ? <Quiet>Loading the board…</Quiet> : null
      ) : approvals.length === 0 ? (
        <Quiet>No handoffs are waiting on an approval.</Quiet>
      ) : null}
    </YStack>
  )
}

/** Open work grouped by who holds it, by name; each issue opens on the board. Read from the one board subscription. */
function Owners() {
  const navigate = useNavigate()
  const { status, issues } = useBoardView()
  const summary = useMemo(() => buildHomeSummary({ issues }), [issues])

  return (
    <YStack gap={8} data-testid="home-owners">
      <Heading title="Open work by owner" count={status.phase === 'ready' ? summary.activeCount : undefined} />
      {status.phase === 'error' ? (
        <Refused testId="home-owners-error" what="Couldn't read the board" why={status.message} onRetry={retryBoard} />
      ) : status.phase === 'loading' ? (
        <Quiet>Loading the board…</Quiet>
      ) : summary.owners.length === 0 ? (
        <Quiet>No open issues.</Quiet>
      ) : (
        <YStack rounded={14} borderWidth={1} overflow="hidden" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
          {summary.owners.map((owner, idx) => (
            <YStack
              key={owner.id}
              px={14}
              py={12}
              gap={6}
              borderTopWidth={idx > 0 ? 1 : 0}
              style={{ borderTopColor: paint.rule }}
              data-testid={`home-owner-${owner.id}`}
            >
              <XStack items="center" justify="space-between" gap={8}>
                <XStack items="center" gap={6} minW={0} flex={1}>
                  {owner.bot ? <Bot size={14} color={paint.ink} /> : <User size={14} color={paint.ink} />}
                  <SizableText fontSize={13.5} fontWeight="600" numberOfLines={1} style={{ color: paint.ink }}>
                    {owner.name}
                  </SizableText>
                </XStack>
                <SizableText fontSize={12} style={{ color: owner.overdue > 0 ? paint.alert : paint.dim }}>
                  {owner.overdue > 0 ? `${owner.active} open · ${owner.overdue} overdue` : `${owner.active} open`}
                </SizableText>
              </XStack>
              {owner.issues.slice(0, 4).map((issue) => (
                <XStack
                  key={issue.id}
                  {...press(() => navigate(`/issues?issue=${encodeURIComponent(issue.id)}`), `Open ${issue.key}`)}
                  px={8}
                  py={5}
                  gap={8}
                  rounded={6}
                  items="center"
                  hoverStyle={{ background: paint.rowHover }}
                  focusVisibleStyle={ring}
                >
                  <SizableText
                    fontSize={11.5}
                    fontWeight="600"
                    shrink={0}
                    style={{ color: paint.mute, fontFamily: 'var(--font-mono)' }}
                  >
                    {issue.key}
                  </SizableText>
                  <SizableText fontSize={13} flex={1} numberOfLines={1} style={{ color: paint.fg }}>
                    {issue.title}
                  </SizableText>
                  {issue.dueDate ? (
                    <SizableText fontSize={11.5} shrink={0} style={{ color: paint.dim }}>
                      {formatDueDate(issue.dueDate)}
                    </SizableText>
                  ) : null}
                </XStack>
              ))}
            </YStack>
          ))}
        </YStack>
      )}
    </YStack>
  )
}
