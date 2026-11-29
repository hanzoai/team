/**
 * Add someone to the open space — the account plane's `sendInvite`, and
 * nothing standing in for it.
 *
 * Despite the verb's name nothing is sent: the server writes the membership
 * as it answers, idempotently, so there is no pending invitation, no email,
 * nothing that expires and nothing to resend. The person is ADDED, and what
 * the adder shares afterwards is a link that opens THIS space for them
 * (`landingLink`), through sign-in if they have to sign in first.
 *
 * Above the Add button, the add's effect on seats and the role it grants is
 * shown from the live plan read (./seatEffect.ts) — never a price.
 */
import { Button, SizableText, XStack, YStack } from '@hanzo/ui'
import { Check, Copy } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { INVITE_ROLES, invite, landingLink, mayInvite, type InviteRole, type Invited } from '~/data/account.ts'
import { useSession } from '~/data/session.tsx'
import { useSpace } from '~/data/space.tsx'
import { getTeamBillingPlan } from '~/data/teamRest.ts'
import { paint, round, rung } from '~/theme/theme.ts'
import { useWorkspace } from '~/workspace/store.ts'
import { askers, inviteRequest, ROLE_LABEL } from './invite.ts'
import { inviteEffect, sequencer, type PlanRead } from './seatEffect.ts'
import { SettingsRow, SettingsSectionCard, SettingsSelect } from './settingsPrimitives.tsx'

const ROLE_OPTIONS = INVITE_ROLES.map((id) => ({ id, label: ROLE_LABEL[id] }))

const field = {
  height: 30,
  minWidth: 0,
  flex: 1,
  padding: '0 10px',
  borderRadius: 8,
  border: `1px solid ${paint.settingsBorder}`,
  backgroundColor: paint.settingsControl,
  color: paint.ink,
  fontFamily: 'var(--font-sans)',
  fontSize: 12,
  outline: 'none',
} as const

export function InviteSection() {
  const { guest, standing, tenant } = useSession()
  const { current, role: held, refusal: planeRefusal } = useSpace()
  const { roster } = useWorkspace()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<InviteRole>('member')
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [sent, setSent] = useState<Invited[]>([])
  const [copied, setCopied] = useState(false)
  const [planRead, setPlanRead] = useState<PlanRead>({ state: 'loading' })
  const allowed = mayInvite(held)

  // Every read is numbered; only the newest may land, so a slow first answer
  // can never overwrite the re-read taken after an add.
  const reads = useRef(sequencer())
  const readPlan = useCallback(() => {
    const newest = reads.current()
    setPlanRead({ state: 'loading' })
    getTeamBillingPlan()
      .then((plan) => newest() && setPlanRead({ state: 'read', plan }))
      .catch((e: unknown) => newest() && setPlanRead({ state: 'failed', reason: e instanceof Error ? e.message : String(e) }))
  }, [])

  // The plan read answers for the home org only; for a space in another org
  // its numbers would be someone else's, so it is not asked at all.
  const planApplies = Boolean(tenant && current?.org && tenant === current.org)

  useEffect(() => {
    if (allowed && planApplies) readPlan()
  }, [allowed, planApplies, readPlan])

  const name = current?.name ?? 'this space'
  const title = `Add people to ${name}`
  if (guest || standing !== 'in' || !current) {
    return (
      <SettingsSectionCard title="Add people">
        <SettingsRow last title="Sign in to add people" description="People are added to a live space; a local workspace has no one to add." />
      </SettingsSectionCard>
    )
  }

  // The credential has not stated a role yet: say so, rather than flash the
  // non-admin answer at an owner whose socket is still opening.
  if (held === null) {
    return (
      <SettingsSectionCard title={title}>
        <SettingsRow
          last
          title={planeRefusal ? `Your role in ${name} could not be read` : `Checking your role in ${name}…`}
          description={planeRefusal?.message}
        />
      </SettingsSectionCard>
    )
  }

  if (!allowed) {
    const who = askers(roster)
    return (
      <SettingsSectionCard title={title}>
        <SettingsRow
          last
          title="Only an owner or admin of this space can add people"
          description={who.length ? `Ask ${who.join(', ')} to add them.` : 'Ask an owner or admin of this space to add them.'}
        />
      </SettingsSectionCard>
    )
  }

  const add = async (to: string, as: string) => {
    const ask = inviteRequest(to, as, current.url)
    if (!ask.ok) {
      setRefusal(ask.reason)
      return
    }
    setBusy(true)
    setRefusal(null)
    try {
      const granted = await invite(ask.email, ask.role, ask.workspaceUrl)
      setSent((prev) => [granted, ...prev.filter((s) => s.invited !== granted.invited)])
      setEmail('')
      // The seat count moved, or did not: read it again rather than assume.
      if (planApplies) readPlan()
    } catch (e) {
      // The server's own words: a Denied carries its message verbatim.
      setRefusal(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const asked = inviteRequest(email, role, current.url)
  const effect = asked.ok
    ? inviteEffect(planRead, asked.role, sent.some((s) => s.invited === asked.email && s.org === current.org), {
        home: tenant,
        space: current.org ?? null,
      })
    : null

  const link = landingLink(window.location.origin, current.url)
  const copy = () => {
    void navigator.clipboard?.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <SettingsSectionCard
      title={title}
      description="Adds a person who already has a Hanzo account in this org to this space now. No email is sent — share the link so they land here."
    >
      <SettingsRow title="Email and role" last={sent.length === 0}>
        <XStack gap={8} items="center" flexWrap="wrap" data-testid="invite-form">
          <input
            aria-label="Email of the person to add"
            aria-invalid={refusal ? true : undefined}
            aria-describedby={refusal ? 'invite-error' : undefined}
            data-testid="invite-email"
            type="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !busy) void add(email, role)
            }}
            style={{ ...field, minWidth: 180 }}
          />
          <SettingsSelect label="Role" value={role} options={ROLE_OPTIONS} onChange={setRole} />
        </XStack>
        {effect ? (
          <YStack
            gap={3}
            px={12}
            py={9}
            rounded={8}
            borderWidth={1}
            data-testid="invite-effect"
            style={{ backgroundColor: paint.settingsControl, borderColor: paint.settingsBorder }}
          >
            <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
              {effect.seats}
            </SizableText>
            {(effect.guests ?? []).map((line) => (
              <SizableText key={line} fontSize={12} style={{ color: paint.ink }}>
                {line}
              </SizableText>
            ))}
            <SizableText fontSize={12} style={{ color: paint.mute }}>
              {effect.role}
            </SizableText>
            <SizableText fontSize={11} style={{ color: paint.dim }}>
              {`Plan: ${effect.plan}`}
            </SizableText>
            {effect.warning ? (
              <SizableText fontSize={12} data-testid="invite-effect-warning" style={{ color: paint.alert }}>
                {effect.warning}
              </SizableText>
            ) : null}
          </YStack>
        ) : null}
        <XStack justify="flex-end">
          <Button
            size="sm"
            variant="outline"
            rounded={round.field}
            disabled={busy}
            onPress={() => void add(email, role)}
            data-testid="invite-send"
          >
            <SizableText size={rung.small} fontWeight="600" style={{ color: paint.accent }}>
              {busy ? 'Adding…' : 'Add to space'}
            </SizableText>
          </Button>
        </XStack>
        {refusal ? (
          <SizableText id="invite-error" role="alert" fontSize={12} data-testid="invite-error" style={{ color: paint.alert }}>
            {refusal}
          </SizableText>
        ) : null}
      </SettingsRow>

      {sent.length ? (
        <SettingsRow
          last
          title="Added this session"
          description={`They are in ${name} now. No email was sent — share this link so they land in it: ${link}`}
          control={
            <Button size="sm" variant="outline" rounded={round.field} onPress={copy} data-testid="invite-copy-link">
              <XStack items="center" gap={5}>
                {copied ? <Check size={12} color={paint.speaking} /> : <Copy size={12} color={paint.accent} />}
                <SizableText size={rung.small} style={{ color: paint.ink }}>
                  {copied ? 'Copied' : 'Copy link'}
                </SizableText>
              </XStack>
            </Button>
          }
        >
          <YStack gap={6} data-testid="invite-result">
            {sent.map((s) => (
              <XStack key={`${s.space}:${s.invited}`} items="center" justify="space-between" gap={10} flexWrap="wrap">
                <SizableText fontSize={12} style={{ color: paint.ink }}>
                  {`${s.invited} · ${ROLE_LABEL[s.role] ?? s.role}`}
                </SizableText>
              </XStack>
            ))}
          </YStack>
        </SettingsRow>
      ) : null}
    </SettingsSectionCard>
  )
}
