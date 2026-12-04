/**
 * Hanzo Mail Workspace (`/mail`)
 *
 * Clean-room unified multi-account email triage surface wired to live native Go
 * Hanzo Cloud (`/v1/email`). Supports Focus / Signal / Noise views, keyboard triage
 * (`j`/`k` navigate, `e` archive, `s` star, `t` create linked task, `c` compose),
 * Share-to-channel, and side-by-side Agent Co-Pilot split.
 */
import { Button, Input, ScrollArea, SizableText, Textarea, XStack, YStack } from '@hanzo/ui'
import {
  Archive,
  CheckSquare,
  Columns2,
  Mail as MailIcon,
  Plus,
  Reply,
  Search,
  Send,
  Share2,
  Star,
  X,
} from '@hanzogui/lucide-icons-2'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { v1 } from '~/data/api.ts'
import { call } from '~/data/http.ts'
import { ContextMenu, type ContextMenuItem, type ContextMenuPosition } from '~/shell/ContextMenu.tsx'
import { press } from '~/shell/press.ts'
import { paint, ring, round } from '~/theme/theme.ts'
import { sendWorkspaceMessage, toggleSplitAgentPane, useWorkspace } from '~/workspace/store.ts'

export interface MailMessage {
  id: string
  account: string
  from: string
  fromEmail: string
  to?: string
  subject: string
  snippet: string
  body: string
  lane: 'signal' | 'noise'
  unread: boolean
  starred?: boolean
  archived?: boolean
  tags?: readonly string[]
  receivedAt: string
}

type LaneTab = 'focus' | 'signal' | 'noise' | 'all'

export function MailWorkspace() {
  const navigate = useNavigate()
  const { channels } = useWorkspace()
  const [messages, setMessages] = useState<MailMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lane, setLane] = useState<LaneTab>('signal')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [composing, setComposing] = useState(false)
  const [replyOpen, setReplyOpen] = useState(false)
  const [replyBody, setReplyBody] = useState('')
  const [composeTo, setComposeTo] = useState('')
  const [composeSubject, setComposeSubject] = useState('')
  const [composeBody, setComposeBody] = useState('')
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [multiSelected, setMultiSelected] = useState<Set<string>>(() => new Set())
  const [mailAnchorIdx, setMailAnchorIdx] = useState<number | null>(null)
  const [mailCtx, setMailCtx] = useState<{ msg: MailMessage; pos: ContextMenuPosition } | null>(null)

  const loadMail = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await call<{ messages?: Array<Record<string, unknown>> }>(v1('email'))
      const raw = Array.isArray(res?.messages) ? res.messages : []
      const list: MailMessage[] = raw.map((m, idx) => {
        const fromStr = String(m.from ?? m.sender ?? 'Hanzo Mail')
        const bodyStr = String(m.body ?? m.text ?? m.snippet ?? '')
        const toVal = Array.isArray(m.to) ? m.to.join(', ') : String(m.to ?? '')
        const statusStr = String(m.status ?? '')
        return {
          id: String(m.id ?? `email-${idx}`),
          account: String(m.account ?? (toVal || 'team@hanzo.ai')),
          from: fromStr,
          fromEmail: String(m.fromEmail ?? fromStr),
          to: toVal || undefined,
          subject: String(m.subject ?? '(No subject)'),
          snippet: String(m.snippet ?? bodyStr.slice(0, 120)),
          body: bodyStr,
          lane: m.lane === 'noise' || statusStr === 'delivered_bulk' ? 'noise' : 'signal',
          unread: m.unread !== undefined ? Boolean(m.unread) : statusStr !== 'read',
          starred: Boolean(m.starred),
          archived: Boolean(m.archived),
          tags: Array.isArray(m.tags) ? m.tags.map(String) : statusStr ? [statusStr] : undefined,
          receivedAt: String(m.receivedAt ?? m.created_at ?? m.sent_at ?? 'Today'),
        }
      })
      setMessages(list)
    } catch (err) {
      setMessages([])
      setError(err instanceof Error ? err.message : 'Mail backend unavailable')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadMail()
  }, [loadMail])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return messages.filter((m) => {
      if (m.archived) return false
      if (lane === 'focus' && (!m.unread && !m.starred)) return false
      if (lane === 'signal' && m.lane !== 'signal') return false
      if (lane === 'noise' && m.lane !== 'noise') return false
      if (q && !`${m.from} ${m.subject} ${m.snippet} ${m.account}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [lane, messages, query])

  const active = useMemo(
    () => visible.find((m) => m.id === selectedId) ?? visible[0] ?? null,
    [selectedId, visible],
  )

  const archiveActive = useCallback(async (target: MailMessage | null) => {
    if (!target) return
    setMessages((prev) => prev.map((m) => (m.id === target.id ? { ...m, archived: true } : m)))
    setNotice(`Archived “${target.subject}”`)
    try {
      await call(v1(`kv/team/mail-archive-${encodeURIComponent(target.id)}`), {
        method: 'PUT',
        body: JSON.stringify({ bucket: 'team', key: `mail-archive-${target.id}`, value: '1' }),
      })
    } catch {
      /* optimistic local triage kept when offline */
    }
  }, [])

  const toggleStar = useCallback(async (target: MailMessage | null) => {
    if (!target) return
    const nextStar = !target.starred
    setMessages((prev) => prev.map((m) => (m.id === target.id ? { ...m, starred: nextStar } : m)))
    try {
      await call(v1(`kv/team/mail-star-${encodeURIComponent(target.id)}`), {
        method: 'PUT',
        body: JSON.stringify({ bucket: 'team', key: `mail-star-${target.id}`, value: nextStar ? '1' : '0' }),
      })
    } catch {
      /* ignore offline */
    }
  }, [])

  const shareToChannel = useCallback(async (target: MailMessage) => {
    const ch = channels.find((c) => c.kind === 'channel') ?? channels[0]
    if (!ch) return
    await sendWorkspaceMessage(ch.id, `Shared email from **${target.from}** — *${target.subject}*\n> ${target.snippet}`)
    setNotice(`Shared to #${ch.name}`)
  }, [channels])

  const createTaskFromMail = useCallback((target: MailMessage) => {
    navigate(`/issues?new=${encodeURIComponent(`Follow up: ${target.subject} (${target.from})`)}`)
  }, [navigate])

  // Keyboard-first triage: j/k navigate, e archive, s star, c compose, t task
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const idx = active ? visible.findIndex((m) => m.id === active.id) : -1
      if (e.key === 'j' && visible.length > 0) {
        e.preventDefault()
        setSelectedId(visible[Math.min(visible.length - 1, idx + 1)]!.id)
      } else if (e.key === 'k' && visible.length > 0) {
        e.preventDefault()
        setSelectedId(visible[Math.max(0, idx - 1)]!.id)
      } else if (e.key === 'e' && active) {
        e.preventDefault()
        void archiveActive(active)
      } else if (e.key === 's' && active) {
        e.preventDefault()
        void toggleStar(active)
      } else if (e.key === 't' && active) {
        e.preventDefault()
        createTaskFromMail(active)
      } else if (e.key === 'c') {
        e.preventDefault()
        setComposing(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, archiveActive, createTaskFromMail, toggleStar, visible])

  const sendEmail = async (to: string, subject: string, body: string) => {
    if (!to.trim() || !subject.trim() || sending) return
    setSending(true)
    try {
      await call(v1('email'), {
        method: 'POST',
        body: JSON.stringify({
          to: to.split(',').map((s) => s.trim()).filter(Boolean),
          subject: subject.trim(),
          text: body.trim(),
          body: body.trim(),
        }),
      })
      setNotice(`Sent “${subject.trim()}” to ${to.trim()}`)
      setComposing(false)
      setReplyOpen(false)
      setReplyBody('')
      setComposeTo('')
      setComposeSubject('')
      setComposeBody('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email')
    } finally {
      setSending(false)
    }
  }

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="mail-workspace">
      {/* Header Toolbar */}
      <XStack
        height={48}
        px={16}
        items="center"
        justify="space-between"
        gap={10}
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <XStack items="center" gap={12}>
          <XStack items="center" gap={7}>
            <MailIcon size={15} color={paint.ink} />
            <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
              Inbox
            </SizableText>
          </XStack>

          {/* Focus / Signal / Noise Segmented Pill */}
          <XStack
            p={2}
            gap={2}
            rounded={round.pill}
            borderWidth={1}
            style={{ backgroundColor: paint.card, borderColor: paint.border }}
          >
            {(
              [
                { id: 'focus', label: 'Focus' },
                { id: 'signal', label: 'Signal' },
                { id: 'noise', label: 'Noise' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((t) => {
              const isAct = lane === t.id
              return (
                <XStack
                  key={t.id}
                  {...press(() => setLane(t.id), t.label)}
                  height={24}
                  px={11}
                  rounded={round.pill}
                  items="center"
                  style={{ backgroundColor: isAct ? paint.elevated : 'transparent' }}
                  data-testid={`mail-lane-${t.id}`}
                >
                  <SizableText fontSize={12} fontWeight={isAct ? '600' : '400'} style={{ color: isAct ? paint.ink : paint.mute }}>
                    {t.label}
                  </SizableText>
                </XStack>
              )
            })}
          </XStack>
        </XStack>

        <XStack items="center" gap={8}>
          <XStack
            width={180}
            height={28}
            px={9}
            gap={6}
            rounded={round.pill}
            borderWidth={1}
            items="center"
            style={{ backgroundColor: paint.card, borderColor: paint.border }}
          >
            <Search size={12} color={paint.dim} />
            <Input
              flex={1}
              unstyled
              height={22}
              borderWidth={0}
              bg="transparent"
              fontSize={12}
              color={paint.ink}
              placeholder="Filter mail…"
              value={query}
              onChangeText={setQuery}
            />
          </XStack>
          <XStack
            {...press(() => toggleSplitAgentPane(), 'Ask Agent to triage')}
            height={28}
            px={10}
            gap={5}
            rounded={round.pill}
            borderWidth={1}
            items="center"
            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
          >
            <Columns2 size={13} color={paint.mute} />
            <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
              Ask Agent
            </SizableText>
          </XStack>
          <XStack
            {...press(() => setComposing((v) => !v), 'Compose email (c)')}
            height={28}
            px={12}
            gap={5}
            rounded={round.pill}
            items="center"
            style={{ backgroundColor: paint.composerAccent }}
            data-testid="mail-compose-btn"
          >
            <Plus size={13} color={paint.composerAccentInk} />
            <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>
              New
            </SizableText>
          </XStack>
        </XStack>
      </XStack>

      {notice ? (
        <XStack px={16} py={6} items="center" justify="space-between" borderBottomWidth={1} style={{ backgroundColor: paint.card, borderBottomColor: paint.rule }}>
          <SizableText fontSize={12} style={{ color: paint.speaking }}>{notice}</SizableText>
          <XStack {...press(() => setNotice(null), 'Dismiss')}><X size={13} color={paint.dim} /></XStack>
        </XStack>
      ) : null}

      {composing ? (
        <YStack p={14} gap={8} borderBottomWidth={1} style={{ backgroundColor: paint.elevated, borderBottomColor: paint.rule }} data-testid="mail-compose-panel">
          <XStack gap={8}>
            <Input flex={1} size="sm" placeholder="To (email address)…" value={composeTo} onChangeText={setComposeTo} />
            <Input flex={1} size="sm" placeholder="Subject…" value={composeSubject} onChangeText={setComposeSubject} />
          </XStack>
          <Textarea rows={3} placeholder="Write your message…" value={composeBody} onChangeText={setComposeBody} />
          <XStack justify="flex-end" gap={8}>
            <Button size="sm" onPress={() => setComposing(false)}>Cancel</Button>
            <Button size="sm" disabled={!composeTo.trim() || !composeSubject.trim() || sending} onPress={() => void sendEmail(composeTo, composeSubject, composeBody)}>
              {sending ? 'Sending…' : 'Send'}
            </Button>
          </XStack>
        </YStack>
      ) : null}

      {/* Split List + Reading Pane */}
      <XStack flex={1} minH={0}>
        {/* Thread List */}
        <ScrollArea flex={1} minW={320} maxW={520} borderRightWidth={1} style={{ borderRightColor: paint.rule }}>
          <YStack p={6} gap={2}>
            {multiSelected.size > 0 ? (
              <XStack
                px={10}
                py={7}
                mb={4}
                rounded={8}
                borderWidth={1}
                items="center"
                justify="space-between"
                style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                data-testid="mail-bulk-bar"
              >
                <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
                  {`${multiSelected.size} selected`}
                </SizableText>
                <XStack gap={6}>
                  <XStack
                    {...press(() => {
                      setMessages((prev) => prev.map((x) => (multiSelected.has(x.id) ? { ...x, unread: false } : x)))
                      setMultiSelected(new Set())
                    }, 'Mark selected read')}
                    px={8}
                    py={3}
                    rounded={6}
                    borderWidth={1}
                    style={{ borderColor: paint.border }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <SizableText fontSize={11} style={{ color: paint.ink }}>Mark read</SizableText>
                  </XStack>
                  <XStack
                    {...press(() => {
                      setMessages((prev) => prev.filter((x) => !multiSelected.has(x.id)))
                      setMultiSelected(new Set())
                    }, 'Archive selected')}
                    px={8}
                    py={3}
                    rounded={6}
                    borderWidth={1}
                    style={{ borderColor: paint.border }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <SizableText fontSize={11} style={{ color: paint.ink }}>Archive</SizableText>
                  </XStack>
                </XStack>
              </XStack>
            ) : null}
            {error ? (
              <YStack p={16} gap={6}>
                <SizableText fontSize={13} style={{ color: paint.mute }}>{error}</SizableText>
              </YStack>
            ) : loading ? (
              <YStack p={16}><SizableText fontSize={12.5} style={{ color: paint.dim }}>Syncing inboxes…</SizableText></YStack>
            ) : visible.length === 0 ? (
              <YStack p={24} gap={6} items="center">
                <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }}>Inbox zero</SizableText>
                <SizableText fontSize={12} style={{ color: paint.dim }}>
                  No messages in {lane}. Press j/k to navigate, e to archive, t to turn into a task.
                </SizableText>
              </YStack>
            ) : (
              visible.map((m, idx) => {
                const isSelected = active?.id === m.id
                const isMulti = multiSelected.has(m.id)
                const mailRowEvents = {
                  onClick: (rawEv: unknown) => {
                    const e = rawEv as { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean }
                    if (e.shiftKey && mailAnchorIdx !== null) {
                      const [lo, hi] = [Math.min(mailAnchorIdx, idx), Math.max(mailAnchorIdx, idx)]
                      setMultiSelected((prev) => {
                        const next = new Set(prev)
                        for (let i = lo; i <= hi; i++) {
                          if (visible[i]) next.add(visible[i]!.id)
                        }
                        return next
                      })
                      return
                    }
                    if (e.metaKey || e.ctrlKey) {
                      setMultiSelected((prev) => {
                        const next = new Set(prev)
                        if (next.has(m.id)) next.delete(m.id)
                        else next.add(m.id)
                        return next
                      })
                      setMailAnchorIdx(idx)
                      return
                    }
                    setMailAnchorIdx(idx)
                    setMultiSelected(new Set())
                    setSelectedId(m.id)
                    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, unread: false } : x)))
                  },
                  onContextMenu: (e: { preventDefault?: () => void; clientX?: number; clientY?: number }) => {
                    e.preventDefault?.()
                    setMailCtx({ msg: m, pos: { x: e.clientX ?? 200, y: e.clientY ?? 200 } })
                  },
                }
                return (
                  <XStack
                    key={m.id}
                    role="button"
                    tabIndex={0}
                    cursor="pointer"
                    aria-label={m.subject}
                    {...mailRowEvents}
                    px={10}
                    py={9}
                    gap={10}
                    rounded={8}
                    items="center"
                    style={{ backgroundColor: isSelected || isMulti ? paint.rowActive : 'transparent' }}
                    hoverStyle={isSelected || isMulti ? undefined : { background: paint.rowHover }}
                    focusVisibleStyle={ring}
                    data-testid={`mail-row-${m.id}`}
                  >
                    <YStack width={6} height={6} rounded={round.pill} style={{ backgroundColor: m.unread ? paint.speaking : 'transparent' }} shrink={0} />
                    <YStack flex={1} minW={0} gap={2}>
                      <XStack items="center" justify="space-between" gap={8}>
                        <SizableText fontSize={12.5} fontWeight={m.unread ? '700' : '500'} style={{ color: paint.ink }} numberOfLines={1}>
                          {m.from}
                        </SizableText>
                        <SizableText fontSize={11} style={{ color: paint.dim }} shrink={0}>
                          {m.receivedAt}
                        </SizableText>
                      </XStack>
                      <SizableText fontSize={12.5} fontWeight={m.unread ? '600' : '400'} style={{ color: paint.ink }} numberOfLines={1}>
                        {m.subject}
                      </SizableText>
                      <XStack items="center" gap={6}>
                        <SizableText fontSize={11.5} style={{ color: paint.dim }} numberOfLines={1} flex={1}>
                          {m.snippet}
                        </SizableText>
                        {m.tags?.slice(0, 2).map((tag) => (
                          <XStack key={tag} px={6} py={1} rounded={round.pill} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                            <SizableText fontSize={10} style={{ color: paint.mute }}>{tag}</SizableText>
                          </XStack>
                        ))}
                      </XStack>
                    </YStack>
                  </XStack>
                )
              })
            )}
          </YStack>
        </ScrollArea>

        {/* Reading & Action Pane */}
        <YStack flex={1} minW={0} minH={0}>
          {active ? (
            <>
              <XStack px={20} py={12} items="center" justify="space-between" borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
                <YStack flex={1} minW={0} gap={2}>
                  <SizableText fontSize={15} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
                    {active.subject}
                  </SizableText>
                  <SizableText fontSize={12} style={{ color: paint.dim }}>
                    {`${active.from} <${active.fromEmail}> · ${active.account} · ${active.receivedAt}`}
                  </SizableText>
                </YStack>
                <XStack items="center" gap={6}>
                  <ActionPill icon={CheckSquare} label="Task" onPress={() => createTaskFromMail(active)} testId="mail-to-task" />
                  <ActionPill icon={Share2} label="Share" onPress={() => void shareToChannel(active)} testId="mail-share" />
                  <ActionPill icon={Star} label={active.starred ? 'Starred' : 'Star'} onPress={() => void toggleStar(active)} />
                  <ActionPill icon={Archive} label="Done" onPress={() => void archiveActive(active)} testId="mail-archive" />
                </XStack>
              </XStack>
              <ScrollArea flex={1} minH={0}>
                <YStack p={22} gap={18} maxW={680}>
                  <SizableText fontSize={13.5} lineHeight={22} style={{ color: paint.ink, whiteSpace: 'pre-wrap' }}>
                    {active.body}
                  </SizableText>

                  {replyOpen ? (
                    <YStack p={12} gap={8} rounded={12} borderWidth={1} style={{ backgroundColor: paint.composer, borderColor: paint.composerRule }}>
                      <Textarea rows={3} placeholder={`Reply to ${active.from}…`} value={replyBody} onChangeText={setReplyBody} />
                      <XStack justify="flex-end" gap={8}>
                        <Button size="sm" onPress={() => setReplyOpen(false)}>Cancel</Button>
                        <Button
                          size="sm"
                          disabled={!replyBody.trim() || sending}
                          onPress={() => void sendEmail(active.fromEmail, `Re: ${active.subject}`, replyBody)}
                        >
                          <Send size={12} />
                          Send reply
                        </Button>
                      </XStack>
                    </YStack>
                  ) : (
                    <XStack gap={8}>
                      <ActionPill icon={Reply} label="Reply" onPress={() => setReplyOpen(true)} />
                    </XStack>
                  )}
                </YStack>
              </ScrollArea>
            </>
          ) : (
            <YStack flex={1} items="center" justify="center" p={24}>
              <SizableText fontSize={13} style={{ color: paint.dim }}>Select an email to read or press c to compose.</SizableText>
            </YStack>
          )}
        </YStack>
      </XStack>

      <ContextMenu
        pos={mailCtx?.pos ?? null}
        onClose={() => setMailCtx(null)}
        items={
          mailCtx
            ? ([
                {
                  id: 'mail-reply',
                  label: 'Reply',
                  shortcut: 'r',
                  onSelect: () => {
                    setSelectedId(mailCtx.msg.id)
                    setReplyOpen(true)
                  },
                },
                {
                  id: 'mail-task',
                  label: 'Turn into task',
                  shortcut: 't',
                  onSelect: () => createTaskFromMail(mailCtx.msg),
                },
                {
                  id: 'mail-share',
                  label: 'Share to channel',
                  onSelect: () => void shareToChannel(mailCtx.msg),
                },
                {
                  id: 'mail-star',
                  label: mailCtx.msg.starred ? 'Remove star' : 'Star message',
                  onSelect: () => void toggleStar(mailCtx.msg),
                },
                {
                  id: 'mail-archive',
                  label: 'Archive',
                  shortcut: 'e',
                  dividerBefore: true,
                  onSelect: () => void archiveActive(mailCtx.msg),
                },
              ] satisfies ContextMenuItem[])
            : []
        }
      />
    </YStack>
  )
}

function ActionPill({
  icon: Icon,
  label,
  onPress,
  testId,
}: {
  icon: typeof Archive
  label: string
  onPress: () => void
  testId?: string
}) {
  return (
    <XStack
      {...press(onPress, label)}
      height={26}
      px={9}
      gap={5}
      rounded={round.pill}
      borderWidth={1}
      items="center"
      style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
      hoverStyle={{ background: paint.hover }}
      data-testid={testId}
    >
      <Icon size={12} color={paint.mute} />
      <SizableText fontSize={11.5} fontWeight="500" style={{ color: paint.ink }}>
        {label}
      </SizableText>
    </XStack>
  )
}
