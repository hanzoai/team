/**
 * Invite someone into the open space — the account plane's `sendInvite`, and
 * nothing standing in for it.
 *
 * The grant is immediate: the server writes the membership as it answers, so
 * there is no pending invitation, nothing that expires, and nothing to accept.
 * What the inviter shares afterwards is a link that opens THIS space for the
 * invitee (`landingLink`), through sign-in if they have to sign in first.
 */
import { Button, SizableText, XStack, YStack } from '@hanzo/ui'
import { Check, Copy, RotateCw } from 'lucide-react'
import { useState } from 'react'

import { INVITE_ROLES, invite, landingLink, mayInvite, type InviteRole, type Invited } from '~/data/account.ts'
import { useSession } from '~/data/session.tsx'
import { useSpace } from '~/data/space.tsx'
import { paint, round, rung } from '~/theme/theme.ts'
import { useWorkspace } from '~/workspace/store.ts'
import { askers, inviteRequest, remember, ROLE_LABEL } from './invite.ts'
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
  const { guest, standing } = useSession()
  const { current, role: held } = useSpace()
  const { roster } = useWorkspace()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<InviteRole>('member')
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [sent, setSent] = useState<Invited[]>([])
  const [copied, setCopied] = useState(false)

  const name = current?.name ?? 'this space'
  const title = `Invite to ${name}`
  if (guest || standing !== 'in' || !current) {
    return (
      <SettingsSectionCard title="Invite people">
        <SettingsRow last title="Sign in to invite" description="Invites go into a live space; a local workspace has no one to invite." />
      </SettingsSectionCard>
    )
  }

  if (!mayInvite(held)) {
    const who = askers(roster)
    return (
      <SettingsSectionCard title={title}>
        <SettingsRow
          last
          title="Only an owner or admin of this space can invite"
          description={who.length ? `Ask ${who.join(', ')} to invite them.` : 'Ask an owner or admin of this space to invite them.'}
        />
      </SettingsSectionCard>
    )
  }

  const send = async (to: string, as: string) => {
    const ask = inviteRequest(to, as, current.url)
    if (!ask.ok) {
      setRefusal(ask.reason)
      return
    }
    setBusy(true)
    setRefusal(null)
    try {
      const granted = await invite(ask.email, ask.role, ask.workspaceUrl)
      setSent((prev) => remember(prev, granted))
      setEmail('')
    } catch (e) {
      // The server's own words: a Denied carries its message verbatim.
      setRefusal(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const link = landingLink(window.location.origin, current.url)
  const copy = () => {
    void navigator.clipboard?.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <SettingsSectionCard
      title={title}
      description="Adds a person who already has a Hanzo account in this org. They are a member the moment you send — there is no pending invitation."
    >
      <SettingsRow title="Email and role" last={sent.length === 0}>
        <XStack gap={8} items="center" flexWrap="wrap" data-testid="invite-form">
          <input
            aria-label="Email to invite"
            data-testid="invite-email"
            type="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !busy) void send(email, role)
            }}
            style={{ ...field, minWidth: 180 }}
          />
          <SettingsSelect label="Role" value={role} options={ROLE_OPTIONS} onChange={setRole} />
          <Button
            size="sm"
            variant="outline"
            rounded={round.field}
            disabled={busy}
            onPress={() => void send(email, role)}
            data-testid="invite-send"
          >
            <SizableText size={rung.small} fontWeight="600" style={{ color: paint.accent }}>
              {busy ? 'Sending…' : 'Send invite'}
            </SizableText>
          </Button>
        </XStack>
        {refusal ? (
          <SizableText fontSize={12} data-testid="invite-error" style={{ color: paint.alert }}>
            {refusal}
          </SizableText>
        ) : null}
      </SettingsRow>

      {sent.length ? (
        <SettingsRow
          last
          title="Sent this session"
          description={`They are in ${name} now. Share this link so they land in it: ${link}`}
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
                <Button
                  size="sm"
                  variant="outline"
                  rounded={round.field}
                  disabled={busy}
                  onPress={() => void send(s.invited, s.role)}
                  data-testid={`invite-again-${s.invited}`}
                >
                  <XStack items="center" gap={5}>
                    <RotateCw size={11} color={paint.mute} />
                    <SizableText size={rung.small} style={{ color: paint.ink }}>
                      {`Send again as ${ROLE_LABEL[s.role] ?? s.role}`}
                    </SizableText>
                  </XStack>
                </Button>
              </XStack>
            ))}
          </YStack>
        </SettingsRow>
      ) : null}
    </SettingsSectionCard>
  )
}
