/**
 * Decisions: the approvals agents and pipelines filed for a person (HIP-1452),
 * at the top of "Needs you". Each card shows what is asked, by whom, who may
 * decide, the evidence links, and Approve / Deny. A refusal from the server
 * (403 not entitled, 409 the payload changed) is shown on the card in words.
 */
import { useCallback, useEffect, useState } from 'react'
import { Button, SizableText, XStack, YStack } from '@hanzo/ui'
import { Check, ExternalLink, ShieldAlert, X } from '@hanzogui/lucide-icons-2'

import {
  authorityLabel,
  decideApproval,
  evidenceLinks,
  listPendingApprovals,
  type ApprovalDto,
  type Verdict,
} from '~/data/approvals.ts'
import { Refused as RefusedError } from '~/data/http.ts'
import { paint, round, rung } from '~/theme/theme.ts'
import { Quiet, Refused } from './Pending.tsx'

type Load = { phase: 'loading' } | { phase: 'ready'; rows: ApprovalDto[] } | { phase: 'error'; message: string }

const reason = (err: unknown): string =>
  err instanceof RefusedError
    ? err.status === 403
      ? 'You do not hold the authority this decision needs.'
      : err.status === 409
        ? 'The request changed or was already decided; refresh to see the current revision.'
        : err.detail
    : err instanceof Error
      ? err.message
      : String(err)

/** Pending decisions; `onCount` hears the count once it is known. */
export function Decisions({ onCount }: { onCount?: (n: number | undefined) => void }) {
  const [load, setLoad] = useState<Load>({ phase: 'loading' })

  const refresh = useCallback(() => {
    setLoad({ phase: 'loading' })
    listPendingApprovals().then(
      (rows) => setLoad({ phase: 'ready', rows }),
      (err: unknown) => setLoad({ phase: 'error', message: reason(err) }),
    )
  }, [])

  useEffect(refresh, [refresh])
  useEffect(() => onCount?.(load.phase === 'ready' ? load.rows.length : undefined), [load, onCount])

  const settle = (id: string) =>
    setLoad((l) => (l.phase === 'ready' ? { phase: 'ready', rows: l.rows.filter((r) => r.id !== id) } : l))

  if (load.phase === 'error') {
    return (
      <Refused testId="inbox-decisions-error" what="Couldn't read approvals" why={load.message} onRetry={refresh} />
    )
  }
  if (load.phase === 'loading') return <Quiet>Loading approvals…</Quiet>
  if (load.rows.length === 0) return null

  return (
    <YStack gap={8} data-testid="inbox-decisions">
      <SizableText fontSize={12} fontWeight="600" style={{ color: paint.mute }}>
        {`Decisions (${load.rows.length})`}
      </SizableText>
      <YStack
        rounded={14}
        borderWidth={1}
        overflow="hidden"
        style={{ backgroundColor: paint.card, borderColor: paint.border }}
      >
        {load.rows.map((a) => (
          <DecisionCard key={`${a.id}:${a.policy_version}`} approval={a} onDecided={() => settle(a.id)} />
        ))}
      </YStack>
    </YStack>
  )
}

function DecisionCard({ approval: a, onDecided }: { approval: ApprovalDto; onDecided: () => void }) {
  const [busy, setBusy] = useState<Verdict | null>(null)
  const [error, setError] = useState<string | null>(null)
  const links = evidenceLinks(a)

  const decide = (verdict: Verdict) => {
    setBusy(verdict)
    setError(null)
    decideApproval(a, verdict).then(onDecided, (err: unknown) => {
      setError(reason(err))
      setBusy(null)
    })
  }

  return (
    <YStack p={14} gap={8} borderBottomWidth={1} style={{ borderBottomColor: paint.rule }} data-testid="decision-card">
      <XStack items="center" justify="space-between" gap={8} flexWrap="wrap">
        <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.ink }}>
          {a.title}
        </SizableText>
        <XStack px={7} py={1} rounded={round.pill} borderWidth={1} style={{ borderColor: paint.border }}>
          <SizableText fontSize={11} style={{ color: paint.mute }}>
            {a.kind}
          </SizableText>
        </XStack>
      </XStack>

      {a.summary ? (
        <SizableText fontSize={12.5} style={{ color: paint.dim }}>
          {a.summary}
        </SizableText>
      ) : null}

      <XStack gap={12} flexWrap="wrap">
        {a.requester ? <Meta label="Requested by" value={a.requester} /> : null}
        <Meta label="Decided by" value={authorityLabel(a.required_role)} />
        {a.target ? <Meta label="Target" value={a.target} /> : null}
        <Meta label="Expires" value={new Date(a.expires_at).toLocaleString()} />
      </XStack>

      {links.length > 0 ? (
        <XStack gap={10} flexWrap="wrap">
          {links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer noopener" style={{ textDecoration: 'none' }}>
              <XStack items="center" gap={4}>
                <ExternalLink size={11} color={paint.mute} />
                <SizableText fontSize={12} style={{ color: paint.ink, textDecorationLine: 'underline' }}>
                  {l.label}
                </SizableText>
              </XStack>
            </a>
          ))}
        </XStack>
      ) : null}

      {error ? (
        <XStack items="center" gap={6} role="alert" data-testid="decision-error">
          <ShieldAlert size={12} color={paint.alert} />
          <SizableText fontSize={12} style={{ color: paint.alert }}>
            {error}
          </SizableText>
        </XStack>
      ) : null}

      <XStack gap={6} pt={2}>
        <Button
          data-testid="decision-approve-btn"
          size="xs"
          height={26}
          px={9}
          disabled={busy !== null}
          style={{ backgroundColor: paint.accent }}
          onPress={() => decide('approved')}
        >
          <Check size={12} color={paint.ground} />
          <SizableText size={rung.chip} fontWeight="700" style={{ color: paint.ground }}>
            {busy === 'approved' ? 'Approving…' : 'Approve'}
          </SizableText>
        </Button>
        <Button
          data-testid="decision-deny-btn"
          size="xs"
          height={26}
          px={8}
          variant="outline"
          disabled={busy !== null}
          onPress={() => decide('rejected')}
        >
          <X size={11} />
          <SizableText size={rung.chip} fontWeight="500" color={paint.ink}>
            {busy === 'rejected' ? 'Denying…' : 'Deny'}
          </SizableText>
        </Button>
      </XStack>
    </YStack>
  )
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <XStack gap={4}>
      <SizableText fontSize={11.5} style={{ color: paint.dim }}>
        {label}
      </SizableText>
      <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
        {value}
      </SizableText>
    </XStack>
  )
}
