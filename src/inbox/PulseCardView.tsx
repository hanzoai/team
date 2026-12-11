/**
 * Typed Pulse Attention Card (`Decision` / `To-do` / `Read`).
 *
 * Shared between Home (Pulse stream) and Inbox (`Needs you` / `Held` / `Answered`)
 * so both surfaces render one canonical card grammar and share one in-flight
 * idempotent Approve/Deny submission lock (`pulseDecisionGuard`).
 */
import { Button, Input, SizableText, XStack, YStack } from '@hanzo/ui'
import {
  Archive,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  ListTodo,
  PauseCircle,
  Play,
  ShieldAlert,
  ShieldCheck,
  User,
  XCircle,
} from '@hanzogui/lucide-icons-2'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import { NotSent } from '~/chat/NotSent.tsx'
import { useSession } from '~/data/session.tsx'
import { approveHandoffRecord, requestHandoffChanges } from '~/handoff/store.ts'
import { press } from '~/shell/press.ts'
import { paint, ring, round, state } from '~/theme/theme.ts'
import {
  archiveAttention,
  markAttentionRead,
  sendWorkspaceMessage,
} from '~/workspace/store.ts'
import { formatRelativeTime, type PulseCard, type PulseCardKind } from './pulse.ts'
import {
  holdPulseCard,
  pulseDecisionGuard,
  unholdPulseCard,
  useDecisionGuardSnapshot,
} from './pulseStore.ts'

function kindBadgeMeta(kind: PulseCardKind) {
  switch (kind) {
    case 'decision':
      return {
        label: 'Decision',
        bg: paint.sevBg,
        fg: paint.sevInk,
        border: paint.sevEdge,
      } as const
    case 'todo':
      return {
        label: 'To-do',
        bg: paint.elevated,
        fg: paint.ink,
        border: paint.border,
      } as const
    case 'read':
      return {
        label: 'Read',
        bg: paint.surface,
        fg: paint.mute,
        border: paint.rule,
      } as const
  }
}

function KindIcon({ kind }: { kind: PulseCardKind }) {
  if (kind === 'decision') return <ShieldAlert size={11} color={paint.sevInk} />
  if (kind === 'todo') return <ListTodo size={11} color={paint.ink} />
  return <Eye size={11} color={paint.mute} />
}

export function PulseCardView({
  card,
  compact = false,
}: {
  card: PulseCard
  compact?: boolean
}) {
  const navigate = useNavigate()
  const { who } = useSession()
  const guardSnap = useDecisionGuardSnapshot()
  const [denyingWithNote, setDenyingWithNote] = useState(false)
  const [denyReason, setDenyReason] = useState('')

  const reviewer = who?.label || who?.name || who?.email || 'Reviewer'
  const badge = kindBadgeMeta(card.kind)
  const inFlightAction = guardSnap.inFlight.get(card.id) ?? null
  const liveReceipt = guardSnap.receipts.get(card.id)
  const submitError = guardSnap.errors.get(card.id)
  const locked = inFlightAction !== null || Boolean(liveReceipt)
  const scopeNotice =
    card.scopeNotice || 'Authorizes this single scoped action — does not grant standing permissions'
  const relative = formatRelativeTime(card.createdAt)

  const openHref = (href?: string) => {
    if (!href) return
    if (/^https?:\/\//.test(href)) {
      window.open(href, '_blank', 'noopener,noreferrer')
      return
    }
    if (card.attentionId && !card.read) {
      void markAttentionRead(card.attentionId)
    }
    navigate(href)
  }

  const handleDecision = async (action: 'approve' | 'deny', note?: string) => {
    await pulseDecisionGuard.submit({
      cardId: card.id,
      action,
      by: reviewer,
      scopeNotice,
      note,
      execute: async () => {
        if (card.handoffId) {
          if (action === 'approve') {
            await approveHandoffRecord(card.handoffId, {
              approvedBy: reviewer,
              note: note?.trim() || undefined,
            })
          } else {
            const cleanReason = note?.trim()
            await requestHandoffChanges(card.handoffId, {
              reviewedBy: reviewer,
              note: cleanReason ? `Denied: ${cleanReason}` : 'Denied by reviewer.',
            })
          }
          unholdPulseCard(card.id)
          return
        }
        if (card.attentionId) {
          await markAttentionRead(card.attentionId)
          if (card.attention?.channelId) {
            const verdict = action === 'approve' ? 'Approved' : 'Denied'
            const detail = note?.trim() ? ` — ${note.trim()}` : ''
            await sendWorkspaceMessage(
              card.attention.channelId,
              `${verdict}: ${card.title}${detail}`,
            ).catch(() => undefined)
          }
          unholdPulseCard(card.id)
        }
      },
    })
    setDenyingWithNote(false)
    setDenyReason('')
  }

  const resolution = liveReceipt
    ? {
        decision: liveReceipt.decision,
        by: liveReceipt.by,
        note: liveReceipt.note,
        at: liveReceipt.at,
        receiptId: liveReceipt.receiptId,
      }
    : card.resolution

  const showDecisionControls =
    card.kind === 'decision' &&
    card.tab !== 'answered' &&
    !liveReceipt &&
    resolution?.decision !== 'approved' &&
    resolution?.decision !== 'denied'

  return (
    <YStack
      p={compact ? 14 : 16}
      gap={10}
      rounded={12}
      borderWidth={1}
      style={{
        backgroundColor: paint.card,
        borderColor: card.kind === 'decision' && card.tab === 'needs-you' ? paint.sevEdge : paint.border,
      }}
      data-testid={`pulse-card-${card.kind}`}
      data-card-id={card.id}
      data-card-tab={card.tab}
    >
      {/* Row 1: Type badge + Agent + Org + Reference + Timestamp */}
      <XStack items="center" justify="space-between" gap={8} flexWrap="wrap">
        <XStack items="center" gap={6} flexWrap="wrap" flex={1} minW={0}>
          <XStack
            px={7}
            py={2}
            rounded={round.pill}
            borderWidth={1}
            items="center"
            gap={4}
            style={{ backgroundColor: badge.bg, borderColor: badge.border }}
            data-testid="pulse-card-kind-badge"
          >
            <KindIcon kind={card.kind} />
            <SizableText fontSize={11} fontWeight="700" style={{ color: badge.fg }}>
              {badge.label}
            </SizableText>
          </XStack>

          <XStack
            px={6}
            py={2}
            rounded={6}
            borderWidth={1}
            items="center"
            gap={4}
            style={{ backgroundColor: paint.elevated, borderColor: paint.rule }}
          >
            {card.agent.bot ? (
              <Bot size={11} color={paint.ink} />
            ) : (
              <User size={11} color={paint.mute} />
            )}
            <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
              {card.agent.bot && card.agent.handle ? `@${card.agent.handle}` : card.agent.name}
            </SizableText>
          </XStack>

          <XStack
            px={6}
            py={2}
            rounded={6}
            style={{ backgroundColor: paint.surface }}
          >
            <SizableText fontSize={11} style={{ color: paint.mute }}>
              {card.org}
            </SizableText>
          </XStack>

          {card.reference ? (
            <XStack
              {...(card.reference.href
                ? press(() => openHref(card.reference?.href), `Open ${card.reference.label}`)
                : {})}
              px={6}
              py={2}
              rounded={6}
              borderWidth={1}
              items="center"
              gap={4}
              style={{ backgroundColor: paint.surface, borderColor: paint.rule }}
              hoverStyle={card.reference.href ? { background: paint.hover } : undefined}
              focusVisibleStyle={ring}
            >
              <SizableText
                fontSize={11}
                style={{ color: paint.mute, fontFamily: 'var(--font-mono)' }}
              >
                {card.reference.label}
              </SizableText>
              {card.reference.href ? <ExternalLink size={10} color={paint.dim} /> : null}
            </XStack>
          ) : null}
        </XStack>

        {relative ? (
          <XStack items="center" gap={4} shrink={0}>
            <Clock size={11} color={paint.dim} />
            <SizableText fontSize={11} style={{ color: paint.dim }}>
              {relative}
            </SizableText>
          </XStack>
        ) : null}
      </XStack>

      {/* Row 2: Title + Summary */}
      <YStack gap={3}>
        <SizableText
          fontSize={14}
          fontWeight={card.read ? '500' : '600'}
          style={{ color: paint.ink }}
          numberOfLines={2}
        >
          {card.title}
        </SizableText>
        {card.summary ? (
          <SizableText fontSize={12.5} lineHeight={18} style={{ color: paint.mute }} numberOfLines={3}>
            {card.summary}
          </SizableText>
        ) : null}
      </YStack>

      {/* Row 3: Evidence links / artifacts */}
      {card.evidence.length > 0 ? (
        <YStack
          p={9}
          gap={5}
          rounded={8}
          borderWidth={1}
          style={{ backgroundColor: paint.surface, borderColor: paint.rule }}
          data-testid="pulse-card-evidence"
        >
          <SizableText fontSize={10.5} fontWeight="600" style={{ color: paint.dim }}>
            EVIDENCE
          </SizableText>
          {card.evidence.map((ev, idx) =>
            ev.href ? (
              <XStack
                key={`${ev.label}-${idx}`}
                {...press(() => openHref(ev.href), `Open evidence ${ev.label}`)}
                items="center"
                gap={5}
                rounded={4}
                hoverStyle={{ background: paint.hover }}
                focusVisibleStyle={ring}
              >
                <ExternalLink size={11} color={paint.mute} />
                <SizableText
                  fontSize={12}
                  style={{
                    color: paint.ink,
                    fontFamily: ev.mono ? 'var(--font-mono)' : 'var(--font-sans)',
                    textDecorationLine: 'underline',
                  }}
                  numberOfLines={1}
                >
                  {ev.label}
                </SizableText>
              </XStack>
            ) : (
              <SizableText
                key={`${ev.label}-${idx}`}
                fontSize={12}
                style={{
                  color: paint.mute,
                  fontFamily: ev.mono ? 'var(--font-mono)' : 'var(--font-sans)',
                }}
                numberOfLines={2}
              >
                {ev.label}
              </SizableText>
            ),
          )}
        </YStack>
      ) : null}

      {card.handoff?.notPosted ? <NotSent record={card.handoff} /> : null}

      {/* Row 4: Recommended next action */}
      <SizableText fontSize={12} style={{ color: paint.dim }} data-testid="pulse-card-next-action">
        {`Recommended: ${card.recommendedAction}`}
      </SizableText>

      {/* Row 5: Decision scope notice */}
      {showDecisionControls ? (
        <XStack
          px={10}
          py={7}
          rounded={8}
          borderWidth={1}
          items="center"
          gap={7}
          style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
          data-testid="decision-scope-notice"
        >
          <ShieldCheck size={13} color={paint.sevInk} />
          <SizableText fontSize={11.5} style={{ color: paint.ink }} flex={1}>
            {scopeNotice}
          </SizableText>
        </XStack>
      ) : null}

      {/* Live Receipt Banner */}
      {resolution && (resolution.decision === 'approved' || resolution.decision === 'denied') ? (
        <XStack
          px={10}
          py={7}
          rounded={8}
          borderWidth={1}
          items="center"
          justify="space-between"
          gap={8}
          flexWrap="wrap"
          style={{
            backgroundColor: resolution.decision === 'approved' ? paint.speakingBg : paint.elevated,
            borderColor: resolution.decision === 'approved' ? paint.voiceEdge : paint.border,
          }}
          data-testid="decision-receipt"
        >
          <XStack items="center" gap={6} flex={1} minW={0}>
            {resolution.decision === 'approved' ? (
              <CheckCircle2 size={13} color={state.done} />
            ) : (
              <XCircle size={13} color={paint.alert} />
            )}
            <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
              {resolution.decision === 'approved'
                ? `Approved by ${resolution.by || reviewer}`
                : `Denied by ${resolution.by || reviewer}`}
              {resolution.note ? ` · ${resolution.note}` : ''}
            </SizableText>
          </XStack>
          {resolution.receiptId ? (
            <SizableText fontSize={10.5} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
              {resolution.receiptId}
            </SizableText>
          ) : null}
        </XStack>
      ) : null}

      {/* Inline submission error */}
      {submitError ? (
        <SizableText
          role="alert"
          fontSize={12}
          style={{ color: paint.alert }}
          data-testid="decision-submit-error"
        >
          {`Action failed: ${submitError}`}
        </SizableText>
      ) : null}

      {/* Optional inline Deny reason */}
      {denyingWithNote && showDecisionControls ? (
        <YStack gap={6} pt={2}>
          <Input
            height={30}
            fontSize={12}
            placeholder="Optional denial reason for audit log…"
            value={denyReason}
            onChangeText={setDenyReason}
            bg="$raised"
            borderColor="$edge"
          />
          <XStack gap={6} justify="flex-end">
            <Button size="xs" variant="ghost" disabled={locked} onPress={() => setDenyingWithNote(false)}>
              Cancel
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={locked}
              onPress={() => void handleDecision('deny', denyReason)}
              data-testid="decision-confirm-deny-btn"
            >
              {inFlightAction === 'deny' ? 'Denying…' : 'Confirm deny'}
            </Button>
          </XStack>
        </YStack>
      ) : null}

      {/* Row 6: Actions */}
      <XStack items="center" justify="space-between" gap={8} flexWrap="wrap" pt={2}>
        <XStack items="center" gap={6} flexWrap="wrap">
          {showDecisionControls && !denyingWithNote ? (
            <>
              <Button
                size="xs"
                height={28}
                px={11}
                disabled={locked}
                style={{ backgroundColor: paint.composerAccent, opacity: locked ? 0.55 : 1 }}
                onPress={() => void handleDecision('approve')}
                data-testid="decision-approve-btn"
              >
                <Check size={12} color={paint.composerAccentInk} />
                <SizableText fontSize={12} fontWeight="700" style={{ color: paint.composerAccentInk }}>
                  {inFlightAction === 'approve' ? 'Approving…' : 'Approve'}
                </SizableText>
              </Button>
              <Button
                size="xs"
                height={28}
                px={10}
                variant="outline"
                disabled={locked}
                style={{ opacity: locked ? 0.55 : 1 }}
                onPress={() => setDenyingWithNote(true)}
                data-testid="decision-deny-btn"
              >
                <XCircle size={12} color={paint.ink} />
                <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
                  {inFlightAction === 'deny' ? 'Denying…' : 'Deny'}
                </SizableText>
              </Button>
            </>
          ) : null}

          {card.tab === 'needs-you' ? (
            <XStack
              {...press(() => holdPulseCard(card.id), `Hold ${card.title}`)}
              height={26}
              px={9}
              rounded={6}
              borderWidth={1}
              items="center"
              gap={4}
              style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
              data-testid="pulse-card-hold-btn"
            >
              <PauseCircle size={12} color={paint.mute} />
              <SizableText fontSize={11.5} style={{ color: paint.mute }}>
                Hold
              </SizableText>
            </XStack>
          ) : card.tab === 'held' ? (
            <XStack
              {...press(() => unholdPulseCard(card.id), `Resume ${card.title}`)}
              height={26}
              px={9}
              rounded={6}
              borderWidth={1}
              items="center"
              gap={4}
              style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
              data-testid="pulse-card-resume-btn"
            >
              <Play size={11} color={paint.ink} />
              <SizableText fontSize={11.5} style={{ color: paint.ink }}>
                Move to Needs you
              </SizableText>
            </XStack>
          ) : null}

          {card.attentionId && !card.read && card.kind !== 'decision' ? (
            <XStack
              {...press(() => void markAttentionRead(card.attentionId!), 'Mark read')}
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
              <Check size={12} color={paint.ink} />
              <SizableText fontSize={11.5} style={{ color: paint.ink }}>
                Mark read
              </SizableText>
            </XStack>
          ) : null}

          {card.attentionId ? (
            <XStack
              {...press(() => void archiveAttention(card.attentionId!), 'Archive')}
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
              <Archive size={12} color={paint.mute} />
            </XStack>
          ) : null}
        </XStack>

        {card.targetPath && card.targetPath !== '/inbox' ? (
          <XStack
            {...press(() => openHref(card.targetPath), `Open ${card.title}`)}
            height={26}
            px={10}
            rounded={6}
            borderWidth={1}
            items="center"
            gap={4}
            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
            focusVisibleStyle={ring}
            data-testid="pulse-card-open-btn"
          >
            <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
              Open →
            </SizableText>
          </XStack>
        ) : null}
      </XStack>
    </YStack>
  )
}
