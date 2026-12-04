/**
 * Hanzo Team Home Workspace (`/home`)
 *
 * What is waiting on a decision (the handoff store's pending approvals), who
 * holds the open work (the board's issues, by owner's name), and what changed
 * (the `/v1/team/inbox` notifications) — each row opens the record it names.
 */
import { Popover } from '@hanzo/gui'
import { ScrollArea, SizableText, Textarea, XStack, YStack } from '@hanzo/ui'
import {
  ArrowUp,
  AtSign,
  Bot,
  Check,
  ChevronRight,
  Code2,
  MessageSquare,
  Plus,
  Share,
  Sparkles,
  Trash2,
  User,
} from '@hanzogui/lucide-icons-2'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { retryBoard, useBoardView } from '~/handoff/store.ts'
import { buildHomeSummary } from '~/home/summary.ts'
import { PendingApprovals, Quiet, Refused, usePendingCount } from '~/inbox/Pending.tsx'
import { openCreateModal } from '~/shell/CreateModal.tsx'
import { HanzoLogoMark } from '~/shell/Rail.tsx'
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
import {
  deleteHomeConversation,
  hydrateHomeChats,
  selectHomeConversation,
  sendHomePrompt,
  useHomeChats,
  type HomeConversation,
} from './homeChatStore.ts'

const MODELS: readonly ComposerModel[] = ['enso', 'zen6-coder', 'zen6-ultra']
type ComposerMode = 'auto' | 'chat' | 'code'

export function HomeWorkspace() {
  const navigate = useNavigate()
  const { attention, inboxUnread, inboxError, composerModel, roster, channels, spaces, hydrating } = useWorkspace()
  const { conversations, activeId, busy: aiBusy, error: aiError } = useHomeChats()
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
  const [composerMode, setComposerMode] = useState<ComposerMode>('auto')
  const [dispatchedNote, setDispatchedNote] = useState<{ text: string; channelId: string; channelName: string } | null>(null)
  const [modelOpen, setModelOpen] = useState(false)
  const [showActivity, setShowActivity] = useState(false)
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

  const workspaceContext = useMemo(() => {
    const chList = channels.filter((c) => c.kind === 'channel').map((c) => `#${c.name}`).slice(0, 12).join(', ')
    const docList = spaces.map((s) => s.title).slice(0, 10).join(', ')
    const unreadList = attention.filter((a) => !a.read).map((a) => a.title).slice(0, 8).join('; ')
    return `Channels: ${chList || 'none'}\nDocuments: ${docList || 'none'}\nUnread attention (${inboxUnread}): ${unreadList || 'none'}`
  }, [channels, spaces, attention, inboxUnread])

  const submitObjective = async () => {
    const clean = prompt.trim()
    if (!clean) return
    setPrompt('')
    // Direct `#channel` or `@bot` dispatch when explicitly addressed and not in an AI thread
    if (!activeConversation && (clean.startsWith('@') || clean.startsWith('#')) && primaryChannel) {
      const sent = await sendWorkspaceMessage(primaryChannel.id, clean)
      if (sent) {
        setDispatchedNote({
          text: `Sent to #${primaryChannel.name}.`,
          channelId: primaryChannel.id,
          channelName: primaryChannel.name,
        })
        return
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
      await sendWorkspaceMessage(primaryChannel.id, `Shared summary: **${conv.title}**\n\n${conv.messages[conv.messages.length - 1]?.content || ''}`).catch(() => null)
    }
    setSharedOk(true)
    setTimeout(() => setSharedOk(false), 2000)
  }

  if (activeConversation) {
    return (
      <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="home-ai-conversation">
        {/* Top Breadcrumb Bar: Home > ✦ <Title> ... | [↑ Share] */}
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

        {/* Thread Body */}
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

        {/* Follow-up Input */}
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

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="home-v88-workspace">
      <ScrollArea flex={1} minH={0}>
        <YStack
          width="100%"
          maxW={700}
          minH="calc(100vh - 100px)"
          px={28}
          py={40}
          gap={24}
          justify={showActivity ? 'flex-start' : 'center'}
          style={{ marginInline: 'auto' }}
        >
          {/* Centered Editorial Hero + Hanzo Omnicomposer */}
          <YStack items="center" gap={22} width="100%">
            <XStack items="center" gap={12}>
              <YStack style={{ color: paint.ink }}>
                <HanzoLogoMark size={24} />
              </YStack>
              <SizableText
                fontSize={28}
                lineHeight={34}
                fontWeight="600"
                style={{ color: paint.ink, letterSpacing: -0.5 }}
              >
                What should we work on?
              </SizableText>
            </XStack>

            {/* Centered Omnicomposer */}
            <YStack width="100%" maxW={640} gap={8}>
              <YStack
                px={16}
                pt={14}
                pb={12}
                gap={16}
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
                  placeholder="Type @ to mention bots, people, or channels, / for skills…"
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
                          {...press(() => setModelOpen((v) => !v), 'Choose model')}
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

              {/* Mode Switch Strip (Auto · Chat · Code) */}
              <XStack items="center" justify="space-between" flexWrap="wrap" gap={8} px={4}>
                <XStack
                  p={3}
                  gap={2}
                  rounded={round.pill}
                  borderWidth={1}
                  style={{ backgroundColor: paint.card, borderColor: paint.border }}
                >
                  {(
                    [
                      { id: 'auto' as const, label: 'Auto', icon: Sparkles, model: 'enso' as const },
                      { id: 'chat' as const, label: 'Chat', icon: MessageSquare, model: 'zen6-ultra' as const },
                      { id: 'code' as const, label: 'Code', icon: Code2, model: 'zen6-coder' as const },
                    ] as const
                  ).map((mode) => {
                    const ModeIcon = mode.icon
                    const active = composerMode === mode.id
                    return (
                      <XStack
                        key={mode.id}
                        {...press(() => {
                          setComposerMode(mode.id)
                          setComposerModel(mode.model)
                        }, `${mode.label} mode`)}
                        height={28}
                        px={12}
                        gap={5}
                        rounded={round.pill}
                        items="center"
                        style={{ backgroundColor: active ? paint.elevated : 'transparent' }}
                        hoverStyle={active ? undefined : { background: paint.rowHover }}
                      >
                        <ModeIcon size={13} color={active ? paint.ink : paint.dim} />
                        <SizableText fontSize={12} fontWeight={active ? '600' : '400'} style={{ color: active ? paint.ink : paint.mute }}>
                          {mode.label}
                        </SizableText>
                      </XStack>
                    )
                  })}
                </XStack>

                <XStack gap={6}>
                  <XStack
                    {...press(() => setShowActivity((v) => !v), 'Toggle activity & approvals')}
                    height={28}
                    px={10}
                    rounded={round.pill}
                    borderWidth={1}
                    items="center"
                    style={{
                      backgroundColor: showActivity ? paint.rowActive : 'transparent',
                      borderColor: paint.border,
                    }}
                    hoverStyle={{ background: paint.hover }}
                    data-testid="home-activity-toggle"
                  >
                    <SizableText fontSize={11.5} style={{ color: showActivity ? paint.ink : paint.mute }}>
                      {showActivity ? 'Hide activity' : inboxUnread > 0 ? `Activity (${inboxUnread})` : 'Activity'}
                    </SizableText>
                  </XStack>
                </XStack>
              </XStack>
            </YStack>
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

          {/* On-demand Live Approvals & Open Work drawer */}
          {showActivity ? (
            <YStack pt={16} gap={24} borderTopWidth={1} style={{ borderTopColor: paint.rule }}>
            <Decisions />
            <Owners />

            {/* Recent changes: the inbox's notifications, each opening where it happened */}
            <YStack gap={8}>
              <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.ink }} pb={4}>
                Recent activity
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
                      py={11}
                      px={8}
                      rounded={8}
                      items="center"
                      justify="space-between"
                      gap={14}
                      borderBottomWidth={idx < Math.min(attention.length, 6) - 1 ? 1 : 0}
                      style={{ borderBottomColor: paint.rule }}
                      hoverStyle={{ background: paint.rowHover }}
                      focusVisibleStyle={ring}
                      data-testid={`home-attention-${item.id}`}
                    >
                      <XStack items="center" gap={12} flex={1} minW={0}>
                        <YStack
                          width={30}
                          height={30}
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
                          <SizableText fontSize={13} fontWeight={item.read ? '400' : '600'} style={{ color: paint.ink }} numberOfLines={1}>
                            {item.title}
                          </SizableText>
                          <SizableText fontSize={12} style={{ color: paint.dim }} numberOfLines={1}>
                            {item.subtitle}
                          </SizableText>
                        </YStack>
                      </XStack>
                      <ChevronRight size={14} color={paint.dim} />
                    </XStack>
                  ))}
                </YStack>
              )}
            </YStack>
          </YStack>
          ) : null}
        </YStack>
      </ScrollArea>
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
/**
 * Pending decisions: the one handoff store, approved or sent back right here.
 * Board-derived handoffs are only known once the board is read, so "none
 * waiting" (and the count) is said only then.
 */
function Decisions() {
  return (
    <YStack gap={8} data-testid="home-decisions">
      <Heading title="Waiting on a decision" count={usePendingCount()} />
      <PendingApprovals testId="home-decisions" />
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
