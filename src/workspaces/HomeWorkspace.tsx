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
  Check,
  ChevronRight,
  Plus,
  Share,
  Sparkles,
  Trash2,
} from '@hanzogui/lucide-icons-2'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { openCreateModal } from '~/shell/CreateModal.tsx'
import { useWorkspaceMods } from '~/shell/modsStore.ts'
import { press } from '~/shell/press.ts'
import { useTeamSettings } from '~/settings/preferences.ts'
import { paint, ring, round } from '~/theme/theme.ts'
import {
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

export function HomeWorkspace() {
  const navigate = useNavigate()
  const { attention, inboxUnread, composerModel, roster, channels, spaces } = useWorkspace()
  const { conversations, activeId, busy: aiBusy, error: aiError } = useHomeChats()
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
  const [dispatchedNote, setDispatchedNote] = useState<{ text: string; channelId: string; channelName: string } | null>(null)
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
          justify="center"
          style={{ marginInline: 'auto' }}
        >
          {/* Centered Editorial Hero + Unified Hanzo Composer (same across App, Bot, Team) */}
          <YStack items="center" gap={22} width="100%">
            <SizableText
              fontSize={28}
              lineHeight={34}
              fontWeight="600"
              style={{ color: paint.ink, letterSpacing: -0.5 }}
            >
              {mods.homeHeading}
            </SizableText>

            {/* Centered Unified Composer */}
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
                  placeholder={mods.composerPlaceholder}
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
        </YStack>
      </ScrollArea>
    </YStack>
  )
}
