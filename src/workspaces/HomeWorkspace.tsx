/**
 * Hanzo Team Home Workspace (`/home`) — Synthesized Pulse Dashboard (hanzo-inc/app#650)
 *
 * Continuously synthesized overview of your entire world of work:
 *  - Greeting header + Pulse quick navigation (Inbox / Activity / Briefing / Schedule)
 *  - `Ask or delegate anything…` composer wired to live agent delegation & Hanzo AI
 *  - Live summary counters (`Needs you` / `Working` / `Completed`) with honest loading/error states
 *  - Prioritized Inbox stream (`Decision` / `To-do` / `Read` cards) with scoped Approve / Deny
 *  - Active work ownership (`buildHomeSummary`) & direct lower-level destination links
 */
import { Popover } from '@hanzo/gui'
import { ScrollArea, SizableText, Textarea, XStack, YStack } from '@hanzo/ui'
import {
  Activity,
  ArrowRight,
  ArrowUp,
  AtSign,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Inbox as InboxIcon,
  Plus,
  RefreshCw,
  Share,
  ShieldAlert,
  Sparkles,
  Trash2,
  Zap,
} from '@hanzogui/lucide-icons-2'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { useSession } from '~/data/session.tsx'
import { retryBoard, useBoardView } from '~/handoff/store.ts'
import { buildHomeSummary } from '~/home/summary.ts'
import { Quiet, Refused } from '~/inbox/Pending.tsx'
import { FleetInfraPanel } from '~/inbox/FleetInfraPanel.tsx'
import { PulseCardView } from '~/inbox/PulseCardView.tsx'
import { greetingForHour, type PulseCounterState } from '~/inbox/pulse.ts'
import { usePulseData } from '~/inbox/pulseStore.ts'
import { useTeamSettings } from '~/settings/preferences.ts'
import { openCreateModal } from '~/shell/CreateModal.tsx'
import { useWorkspaceMods } from '~/shell/modsStore.ts'
import { getPickerModels } from '~/models/registry.ts'
import { press, trigger } from '~/shell/press.ts'
import { delegateExecutableTask } from '~/tasks/executable.ts'
import { paint, ring, round, state } from '~/theme/theme.ts'
import {
  refreshInboxFromBackend,
  sendWorkspaceMessage,
  setComposerModel,
  useWorkspace,
  type ComposerModel,
} from '~/workspace/store.ts'
import {
  deleteHomeConversation,
  hydrateHomeChats,
  selectHomeConversation,
  sendHomePrompt,
  useHomeChats,
  type HomeConversation,
} from './homeChatStore.ts'

const MODELS: readonly ComposerModel[] = getPickerModels().map((m) => m.id as ComposerModel)

const LOWER_DESTINATIONS: ReadonlyArray<{ label: string; path: string }> = [
  { label: 'Sessions', path: '/threads' },
  { label: 'Tasks', path: '/issues' },
  { label: 'Agents', path: '/agents' },
  { label: 'Chat', path: '/chat' },
  { label: 'Docs', path: '/spaces' },
  { label: 'Mail', path: '/mail' },
  { label: 'Apps', path: '/apps' },
]

function PulseCounterCard({
  label,
  hint,
  counter,
  tone,
  onPress,
  onRetry,
  testId,
}: {
  label: string
  hint: string
  counter: PulseCounterState
  tone: 'attention' | 'working' | 'done'
  onPress: () => void
  onRetry: () => void
  testId: string
}) {
  const accentColor =
    tone === 'attention' ? paint.sevInk : tone === 'done' ? state.done : state.doing

  const displayValue =
    counter.phase === 'ready'
      ? String(counter.count)
      : counter.phase === 'loading'
        ? '…'
        : '—'

  return (
    <YStack
      {...press(counter.phase === 'error' ? onRetry : onPress, `${label}: ${displayValue}`)}
      flex={1}
      minW={160}
      p={14}
      gap={6}
      rounded={12}
      borderWidth={1}
      style={{
        backgroundColor: paint.card,
        borderColor:
          tone === 'attention' && counter.phase === 'ready' && counter.count > 0
            ? paint.sevEdge
            : paint.border,
      }}
      hoverStyle={{ background: paint.hover }}
      focusVisibleStyle={ring}
      data-testid={testId}
      data-phase={counter.phase}
    >
      <XStack items="center" justify="space-between" gap={6}>
        <SizableText fontSize={12} fontWeight="600" style={{ color: paint.mute }}>
          {label}
        </SizableText>
        {tone === 'attention' ? (
          <ShieldAlert size={13} color={accentColor} />
        ) : tone === 'done' ? (
          <CheckCircle2 size={13} color={accentColor} />
        ) : (
          <Zap size={13} color={accentColor} />
        )}
      </XStack>
      <SizableText
        fontSize={24}
        lineHeight={28}
        fontWeight="700"
        style={{ color: counter.phase === 'error' ? paint.dim : paint.ink }}
        data-testid={`${testId}-value`}
      >
        {displayValue}
      </SizableText>
      <SizableText fontSize={11.5} style={{ color: counter.phase === 'error' ? paint.alert : paint.dim }} numberOfLines={1}>
        {counter.phase === 'loading'
          ? 'Syncing live state…'
          : counter.phase === 'error'
            ? 'Unavailable · tap to retry'
            : hint}
      </SizableText>
    </YStack>
  )
}

export function HomeWorkspace() {
  const navigate = useNavigate()
  const { who } = useSession()
  const {
    inboxUnread,
    composerModel,
    roster,
    channels,
    spaces,
    activeSpaceUuid,
    hydrating,
    inboxError,
  } = useWorkspace()
  const { conversations, activeId, busy: aiBusy, error: aiError } = useHomeChats()
  const { needsYouCards, heldCards, counters, orgName } = usePulseData()
  const boardView = useBoardView()
  const mods = useWorkspaceMods()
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
  const [dispatchedNote, setDispatchedNote] = useState<{ text: string; path: string; cta: string } | null>(null)
  const [modelOpen, setModelOpen] = useState(false)
  const [sharedOk, setSharedOk] = useState(false)

  useEffect(() => {
    void hydrateHomeChats()
  }, [])

  const activeConversation: HomeConversation | null = activeId
    ? conversations.find((c) => c.id === activeId) ?? null
    : null

  const primaryChannel =
    channels.find((c) => c.kind === 'channel' && c.name.toLowerCase() === 'general') ??
    channels.find((c) => c.kind === 'channel') ??
    channels[0] ??
    null

  const greeting = useMemo(
    () => greetingForHour(new Date().getHours(), who?.label || who?.name),
    [who?.label, who?.name],
  )

  const composerPlaceholder =
    mods.user.composerPlaceholder?.trim() ||
    mods.org.composerPlaceholder?.trim() ||
    'Ask or delegate anything…'

  const ownershipSummary = useMemo(
    () => (boardView.status.phase === 'ready' ? buildHomeSummary({ issues: boardView.issues }) : null),
    [boardView.status.phase, boardView.issues],
  )

  const workspaceContext = useMemo(() => {
    const chList = channels.filter((c) => c.kind === 'channel').map((c) => `#${c.name}`).slice(0, 12).join(', ')
    const docList = spaces.map((s) => s.title).slice(0, 10).join(', ')
    const needsSummary = needsYouCards.slice(0, 6).map((c) => `[${c.kind}] ${c.title}`).join('; ')
    return `Org: ${orgName}\nChannels: ${chList || 'none'}\nDocuments: ${docList || 'none'}\nNeeds you (${needsYouCards.length}, unread ${inboxUnread}): ${needsSummary || 'none'}`
  }, [orgName, channels, spaces, needsYouCards, inboxUnread])

  const refreshPulse = () => {
    retryBoard()
    void refreshInboxFromBackend()
  }

  const submitObjective = async () => {
    const clean = prompt.trim()
    if (!clean) return
    setPrompt('')
    setDispatchedNote(null)

    if (!activeConversation) {
      // Delegate `@agent <task>` directly to a live provisioned bot when addressed
      const agentMatch = /^@([a-zA-Z0-9_-]+)\s+(.+)$/.exec(clean)
      if (agentMatch) {
        const handle = agentMatch[1]!.toLowerCase()
        const taskTitle = agentMatch[2]!.trim()
        const matchedBot = roster.find((r) => r.bot && r.handle.toLowerCase() === handle)
        if (matchedBot) {
          const delegated = delegateExecutableTask({
            sourceKind: 'composer',
            sourceId: primaryChannel?.id || 'home',
            spaceUuid: activeSpaceUuid || undefined,
            sourceLabel: 'Home Pulse',
            sourcePath: '/home',
            agentHandle: handle,
            title: taskTitle,
            handedOffBy: who?.label || who?.name || 'You',
            requireApproval: true,
          })
          if (primaryChannel) {
            await sendWorkspaceMessage(primaryChannel.id, clean).catch(() => undefined)
          }
          setDispatchedNote({
            text:
              delegated.state === 'unavailable'
                ? `@${handle} is not online right now — check Agents to provision.`
                : `Delegated to @${handle} and queued in Inbox.`,
            path: delegated.state === 'unavailable' ? `/agents/${encodeURIComponent(handle)}` : '/inbox',
            cta: delegated.state === 'unavailable' ? `Inspect @${handle} →` : 'Open Inbox →',
          })
          return
        }
      }

      // Direct `#channel` or `@person` message dispatch
      if ((clean.startsWith('@') || clean.startsWith('#')) && primaryChannel) {
        const sent = await sendWorkspaceMessage(primaryChannel.id, clean)
        if (sent) {
          setDispatchedNote({
            text: `Sent to #${primaryChannel.name}.`,
            path: `/chat/${primaryChannel.id}`,
            cta: `Open #${primaryChannel.name} →`,
          })
          return
        }
      }
    }

    await sendHomePrompt(clean, {
      model: composerModel,
      contextSummary: workspaceContext,
      conversationId: activeConversation?.id ?? null,
    })
  }

  const shareConversation = async (conv: HomeConversation) => {
    const md = conv.messages.map((m) => `**${m.role === 'user' ? 'You' : 'Hanzo AI'}**: ${m.content}`).join('\n\n')
    try {
      await navigator.clipboard?.writeText(md)
    } catch {
      /* ignore clipboard refusal */
    }
    if (primaryChannel) {
      await sendWorkspaceMessage(
        primaryChannel.id,
        `Shared summary: **${conv.title}**\n\n${conv.messages[conv.messages.length - 1]?.content || ''}`,
      ).catch(() => null)
    }
    setSharedOk(true)
    setTimeout(() => setSharedOk(false), 2000)
  }

  if (activeConversation) {
    return (
      <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="home-ai-conversation">
        <XStack
          height={44}
          px={18}
          items="center"
          justify="space-between"
          gap={12}
          borderBottomWidth={1}
          style={{ borderBottomColor: paint.rule }}
        >
          <XStack items="center" gap={6} flex={1} minW={0}>
            <XStack
              {...press(() => selectHomeConversation(null), 'Back to Home')}
              px={4}
              py={2}
              rounded={6}
              hoverStyle={{ background: paint.hover }}
            >
              <SizableText fontSize={13} style={{ color: paint.mute }}>
                Home
              </SizableText>
            </XStack>
            <ChevronRight size={13} color={paint.dim} />
            <Sparkles size={14} color={paint.ink} />
            <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
              {activeConversation.title}
            </SizableText>
            <XStack
              {...press(() => deleteHomeConversation(activeConversation.id), 'Delete conversation')}
              width={24}
              height={24}
              rounded={6}
              items="center"
              justify="center"
              hoverStyle={{ background: paint.hover }}
            >
              <Trash2 size={13} color={paint.dim} />
            </XStack>
          </XStack>

          <XStack
            {...press(() => void shareConversation(activeConversation), 'Share summary')}
            height={28}
            px={11}
            gap={6}
            rounded={8}
            borderWidth={1}
            items="center"
            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
            data-testid="home-ai-share-btn"
          >
            {sharedOk ? <Check size={13} color={paint.speaking} /> : <Share size={13} color={paint.ink} />}
            <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
              {sharedOk ? 'Shared' : 'Share'}
            </SizableText>
          </XStack>
        </XStack>

        <ScrollArea flex={1} minH={0}>
          <YStack width="100%" maxW={740} px={28} py={28} gap={22} style={{ marginInline: 'auto' }}>
            {activeConversation.messages.map((m) =>
              m.role === 'user' ? (
                <YStack key={m.id} items="flex-end" gap={5}>
                  <YStack
                    maxW="82%"
                    px={16}
                    py={11}
                    rounded={14}
                    borderWidth={1}
                    style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                  >
                    <SizableText fontSize={14} lineHeight={21} style={{ color: paint.ink }}>
                      {m.content}
                    </SizableText>
                  </YStack>
                  <SizableText fontSize={11} style={{ color: paint.dim }}>
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                  </SizableText>
                </YStack>
              ) : (
                <YStack key={m.id} gap={10} pr={16}>
                  {m.content.split('\n').map((line, i) => {
                    const trimmed = line.trim()
                    if (!trimmed) return <YStack key={i} height={4} />
                    const isBullet = /^[-•*]\s+/.test(trimmed)
                    const text = isBullet ? trimmed.replace(/^[-•*]\s+/, '') : trimmed
                    const boldMatch = text.match(/^\*\*(.+?)\*\*(.*)$/)
                    return (
                      <XStack key={i} items="flex-start" gap={8} pl={isBullet ? 8 : 0}>
                        {isBullet ? (
                          <SizableText fontSize={14} style={{ color: paint.ink }}>
                            •
                          </SizableText>
                        ) : null}
                        <SizableText fontSize={14} lineHeight={22} style={{ color: paint.ink }} flex={1}>
                          {boldMatch ? (
                            <>
                              <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
                                {boldMatch[1]}
                              </SizableText>
                              {boldMatch[2]}
                            </>
                          ) : (
                            text
                          )}
                        </SizableText>
                      </XStack>
                    )
                  })}
                </YStack>
              ),
            )}

            {aiBusy ? (
              <XStack items="center" gap={8} py={4}>
                <Sparkles size={14} color={paint.mute} />
                <SizableText fontSize={13} style={{ color: paint.mute }}>
                  Thinking with {composerModel}…
                </SizableText>
              </XStack>
            ) : null}

            {aiError ? (
              <XStack
                px={12}
                py={9}
                rounded={8}
                borderWidth={1}
                style={{ backgroundColor: paint.card, borderColor: paint.border }}
              >
                <SizableText fontSize={12.5} style={{ color: paint.mute }}>
                  {aiError}
                </SizableText>
              </XStack>
            ) : null}
          </YStack>
        </ScrollArea>

        <YStack px={24} pb={18} pt={8}>
          <XStack
            width="100%"
            maxW={740}
            px={14}
            py={10}
            gap={10}
            rounded={14}
            borderWidth={1}
            items="center"
            style={{ marginInline: 'auto', backgroundColor: paint.composer, borderColor: paint.composerRule }}
          >
            <Textarea
              flex={1}
              unstyled
              rows={1}
              minH={24}
              maxH={96}
              borderWidth={0}
              bg="transparent"
              fontSize={13.5}
              color={paint.ink}
              placeholder="Ask a follow-up…"
              value={prompt}
              onChangeText={setPrompt}
              onKeyDown={(e: { nativeEvent?: { key?: string }; key?: string; shiftKey?: boolean; preventDefault?: () => void }) => {
                const k = e.nativeEvent?.key ?? e.key
                if (k === 'Enter' && !e.shiftKey) {
                  e.preventDefault?.()
                  void submitObjective()
                }
              }}
            />
            <YStack
              {...press(() => void submitObjective(), 'Send follow-up')}
              width={28}
              height={28}
              rounded={14}
              items="center"
              justify="center"
              opacity={prompt.trim() && !aiBusy ? 1 : 0.45}
              style={{ backgroundColor: paint.composerAccent }}
            >
              <ArrowUp size={14} color={paint.composerAccentInk} />
            </YStack>
          </XStack>
        </YStack>
      </YStack>
    )
  }

  const pulseLoading =
    (boardView.status.phase === 'loading' || hydrating) &&
    needsYouCards.length === 0 &&
    boardView.status.phase !== 'error' &&
    !inboxError

  const prioritizedStream = needsYouCards.slice(0, 6)

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="home-v88-workspace">
      <ScrollArea flex={1} minH={0}>
        <YStack
          width="100%"
          maxW={820}
          px={24}
          py={28}
          gap={22}
          style={{ marginInline: 'auto' }}
        >
          {/* 1. Greeting Header + Pulse Navigation */}
          <XStack items="flex-start" justify="space-between" gap={12} flexWrap="wrap">
            <YStack gap={4} flex={1} minW={220}>
              <XStack items="center" gap={8}>
                <SizableText fontSize={12} fontWeight="600" style={{ color: paint.mute }}>
                  {`${orgName} · Pulse`}
                </SizableText>
              </XStack>
              <SizableText
                fontSize={24}
                lineHeight={30}
                fontWeight="600"
                style={{ color: paint.ink, letterSpacing: -0.4 }}
                data-testid="home-greeting-heading"
              >
                {greeting}
              </SizableText>
              <SizableText fontSize={13} style={{ color: paint.dim }}>
                {mods.homeHeading}
              </SizableText>
            </YStack>

            <XStack items="center" gap={6} flexWrap="wrap">
              {(
                [
                  { label: 'Inbox', path: '/inbox', icon: InboxIcon },
                  { label: 'Activity', path: '/activity', icon: Activity },
                  { label: 'Briefing', path: '/briefing', icon: BookOpen },
                  { label: 'Schedule', path: '/schedule', icon: CalendarClock },
                ] as const
              ).map((dest) => {
                const Icon = dest.icon
                return (
                  <XStack
                    key={dest.path}
                    {...press(() => navigate(dest.path), dest.label)}
                    height={28}
                    px={10}
                    gap={5}
                    rounded={round.pill}
                    borderWidth={1}
                    items="center"
                    style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                    hoverStyle={{ background: paint.hover }}
                    focusVisibleStyle={ring}
                  >
                    <Icon size={12} color={paint.mute} />
                    <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
                      {dest.label}
                    </SizableText>
                  </XStack>
                )
              })}
              <XStack
                {...press(refreshPulse, 'Refresh Pulse')}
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
            </XStack>
          </XStack>

          {/* 2. Ask or delegate anything… Composer */}
          <YStack width="100%" gap={8}>
            <YStack
              px={16}
              pt={14}
              pb={12}
              gap={14}
              rounded={16}
              borderWidth={1}
              style={{ backgroundColor: paint.composer, borderColor: paint.composerRule }}
              data-testid="home-accomplish-composer"
            >
              <Textarea
                unstyled
                rows={2}
                minH={42}
                maxH={120}
                borderWidth={0}
                bg="transparent"
                fontSize={14}
                color={paint.ink}
                placeholder={composerPlaceholder}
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

              <XStack items="center" justify="space-between" gap={8} flexWrap="wrap">
                <XStack items="center" gap={6}>
                  <XStack
                    {...press(() => openCreateModal(), 'Create new document, design, sheet, or file')}
                    width={28}
                    height={28}
                    rounded={round.pill}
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
                    width={28}
                    height={28}
                    rounded={round.pill}
                    items="center"
                    justify="center"
                    hoverStyle={{ background: paint.hover }}
                  >
                    <AtSign size={15} color={paint.mute} />
                  </XStack>
                </XStack>

                <XStack items="center" gap={10}>
                  <Popover open={modelOpen} onOpenChange={setModelOpen} placement="top-end" allowFlip stayInFrame>
                    <Popover.Trigger asChild>
                      <XStack
                        {...trigger('Choose model')}
                        height={28}
                        px={12}
                        rounded={round.pill}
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
                      style={{ backgroundColor: paint.card, borderColor: paint.border, zIndex: 100000 }}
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
                    fontSize={11.5}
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
                    opacity={prompt.trim() && !aiBusy ? 1 : 0.55}
                    style={{ backgroundColor: paint.composerAccent }}
                    focusVisibleStyle={ring}
                  >
                    <ArrowUp size={15} color={paint.composerAccentInk} />
                  </YStack>
                </XStack>
              </XStack>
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
                <XStack {...press(() => navigate(dispatchedNote.path), dispatchedNote.cta)}>
                  <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
                    {dispatchedNote.cta}
                  </SizableText>
                </XStack>
              </XStack>
            ) : null}
          </YStack>

          {/* 3. Live Pulse Summary Counters: Needs you / Working / Completed */}
          <XStack gap={10} flexWrap="wrap" data-testid="home-pulse-counters">
            <PulseCounterCard
              label="Needs you"
              hint={heldCards.length > 0 ? `${heldCards.length} held · open Inbox` : 'Decisions, to-dos & unread'}
              counter={counters.needsYou}
              tone="attention"
              onPress={() => navigate('/inbox')}
              onRetry={refreshPulse}
              testId="pulse-counter-needs-you"
            />
            <PulseCounterCard
              label="Working"
              hint="Active tasks & running agents"
              counter={counters.working}
              tone="working"
              onPress={() => navigate('/issues')}
              onRetry={refreshPulse}
              testId="pulse-counter-working"
            />
            <PulseCounterCard
              label="Completed"
              hint="Finished work & approved handoffs"
              counter={counters.completed}
              tone="done"
              onPress={() => navigate('/activity')}
              onRetry={refreshPulse}
              testId="pulse-counter-completed"
            />
          </XStack>

          {/* 4. Prioritized Pulse Inbox Stream */}
          <YStack gap={10} data-testid="home-pulse-inbox-stream">
            <XStack items="center" justify="space-between" gap={8}>
              <XStack items="center" gap={8}>
                <SizableText fontSize={13.5} fontWeight="700" style={{ color: paint.ink }}>
                  Prioritized Inbox
                </SizableText>
                <SizableText fontSize={12} style={{ color: paint.dim }}>
                  Decisions, to-dos, and reads waiting on you
                </SizableText>
              </XStack>
              <XStack
                {...press(() => navigate('/inbox'), 'Open full Inbox')}
                items="center"
                gap={4}
                px={8}
                py={4}
                rounded={6}
                hoverStyle={{ background: paint.hover }}
                focusVisibleStyle={ring}
              >
                <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
                  All inbox
                </SizableText>
                <ArrowRight size={12} color={paint.mute} />
              </XStack>
            </XStack>

            {boardView.status.phase === 'error' ? (
              <Refused
                testId="home-board-error"
                what="Couldn't read the board"
                why={boardView.status.message}
                onRetry={retryBoard}
              />
            ) : null}

            {inboxError ? (
              <Refused
                testId="home-inbox-error"
                what="Couldn't read workspace inbox"
                why={inboxError}
                onRetry={() => void refreshInboxFromBackend()}
              />
            ) : null}

            {pulseLoading ? (
              <Quiet>Synthesizing Pulse stream across your workspaces…</Quiet>
            ) : prioritizedStream.length === 0 && boardView.status.phase !== 'error' && !inboxError ? (
              <YStack
                p={20}
                rounded={12}
                borderWidth={1}
                gap={4}
                style={{ backgroundColor: paint.card, borderColor: paint.border }}
              >
                <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.ink }}>
                  All clear
                </SizableText>
                <SizableText fontSize={12} style={{ color: paint.dim }}>
                  No pending decisions, delegated to-dos, or unread items need you right now.
                </SizableText>
              </YStack>
            ) : (
              <YStack gap={10}>
                {prioritizedStream.map((card) => (
                  <PulseCardView key={card.id} card={card} compact />
                ))}
                {needsYouCards.length > prioritizedStream.length ? (
                  <XStack
                    {...press(() => navigate('/inbox'), 'View all waiting items')}
                    p={10}
                    rounded={10}
                    borderWidth={1}
                    items="center"
                    justify="center"
                    gap={6}
                    style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
                      {`View ${needsYouCards.length - prioritizedStream.length} more in Inbox →`}
                    </SizableText>
                  </XStack>
                ) : null}
              </YStack>
            )}
          </YStack>

          {/* 4b. Consolidated Agentic Team & Infrastructure Overview */}
          <FleetInfraPanel orgName={orgName} />

          {/* 5. Active Work Ownership + Lower-Level Workspaces */}
          {ownershipSummary && ownershipSummary.owners.length > 0 ? (
            <YStack gap={8} data-testid="home-active-owners">
              <SizableText fontSize={12.5} fontWeight="600" style={{ color: paint.mute }}>
                Active work by owner
              </SizableText>
              <XStack gap={8} flexWrap="wrap">
                {ownershipSummary.owners.slice(0, 6).map((owner) => (
                  <XStack
                    key={owner.id}
                    {...press(() => navigate('/issues'), `Open tasks for ${owner.name}`)}
                    px={10}
                    py={7}
                    rounded={8}
                    borderWidth={1}
                    items="center"
                    gap={8}
                    style={{ backgroundColor: paint.card, borderColor: paint.border }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
                      {owner.name}
                    </SizableText>
                    <SizableText fontSize={11.5} style={{ color: paint.mute }}>
                      {`${owner.active} active`}
                    </SizableText>
                    {owner.overdue > 0 ? (
                      <SizableText fontSize={11} fontWeight="600" style={{ color: paint.alert }}>
                        {`${owner.overdue} overdue`}
                      </SizableText>
                    ) : null}
                  </XStack>
                ))}
              </XStack>
            </YStack>
          ) : null}

          <XStack items="center" gap={6} flexWrap="wrap" pt={4} borderTopWidth={1} style={{ borderTopColor: paint.rule }}>
            <SizableText fontSize={11.5} style={{ color: paint.dim }} mr={4}>
              Workspaces:
            </SizableText>
            {LOWER_DESTINATIONS.map((dest) => (
              <XStack
                key={dest.path}
                {...press(() => navigate(dest.path), dest.label)}
                height={24}
                px={9}
                rounded={6}
                borderWidth={1}
                items="center"
                style={{ backgroundColor: paint.surface, borderColor: paint.rule }}
                hoverStyle={{ background: paint.hover }}
                focusVisibleStyle={ring}
              >
                <SizableText fontSize={11.5} style={{ color: paint.mute }}>
                  {dest.label}
                </SizableText>
              </XStack>
            ))}
          </XStack>
        </YStack>
      </ScrollArea>
    </YStack>
  )
}
