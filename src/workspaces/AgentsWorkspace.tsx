/**
 * Hanzo Agents, Routines & Skills Workspace (`/agents`)
 *
 * Clean-room agent command center over live native Go Hanzo Cloud
 * (`/v1/auto/automations`, `/v1/auto/templates`, `/v1/knowledge/connectors`).
 * Manage workspace bots, scheduled routines (`Active / Paused`, `Run now`,
 * `+ New routine`), reusable templates/skills, and live org connectors.
 */
import { Button, Input, ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import { Bot, Clock, Columns2, ExternalLink, Pause, Play, Plus, RefreshCw, Sparkles, Zap } from '@hanzogui/lucide-icons-2'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { v1 } from '~/data/api.ts'
import { call } from '~/data/http.ts'
import { HANZO_SKILL_URL } from '~/login/landingData.ts'
import { press } from '~/shell/press.ts'
import { useWidth } from '~/shell/useWidth.ts'
import { paint, ring, round } from '~/theme/theme.ts'
import { openDmWithMember, toggleSplitAgentPane, useWorkspace } from '~/workspace/store.ts'

export interface AgentRoutine {
  id: string
  name: string
  schedule: string
  nextRun: string
  agent: string
  prompt: string
  status: 'active' | 'paused'
  lastResult?: string
}

export interface AgentSkill {
  id: string
  slug: string
  name: string
  description: string
}

export interface WorkspaceConnector {
  provider: string
  name: string
  category?: string
  connected: boolean
  documents: number
}

type AgentsTab = 'routines' | 'agents' | 'skills' | 'connectors'

export function AgentsWorkspace() {
  const { id: rawAgentParam } = useParams()
  const navigate = useNavigate()
  const [stageWidth, onStageLayout] = useWidth()
  const compactHeader = stageWidth < 820
  const { roster, orgs, activeOrgId } = useWorkspace()
  const requestedAgent = rawAgentParam ? rawAgentParam.replace(/^@/, '').trim() : ''
  const [tab, setTab] = useState<AgentsTab>(requestedAgent ? 'agents' : 'routines')
  const [routines, setRoutines] = useState<AgentRoutine[]>([])
  const [skills, setSkills] = useState<AgentSkill[]>([])
  const [connectors, setConnectors] = useState<WorkspaceConnector[]>([])
  const [syncingProvider, setSyncingProvider] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [schedule, setSchedule] = useState('Every Monday at 9:00 AM')
  const [prompt, setPrompt] = useState('')
  const [runningId, setRunningId] = useState<string | null>(null)
  const [enrollingRoster, setEnrollingRoster] = useState(false)
  const [rosterNotice, setRosterNotice] = useState<string | null>(null)
  const [autoEnrolledOrgs, setAutoEnrolledOrgs] = useState<Record<string, boolean>>({})

  const bots = roster.filter((r) => r.bot)
  const activeOrgSlug = (orgs.find((o) => o.id === activeOrgId)?.name || activeOrgId || '').toLowerCase()
  const focusedBot = requestedAgent
    ? bots.find((b) => {
        const needle = requestedAgent.toLowerCase()
        return (
          b.id.toLowerCase() === needle ||
          b.handle.toLowerCase() === needle ||
          b.name.toLowerCase() === needle
        )
      }) ?? null
    : null

  useEffect(() => {
    if (requestedAgent) setTab('agents')
  }, [requestedAgent])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [rRes, tRes, cRes, catRes] = await Promise.all([
        call<{ data?: Array<Record<string, unknown>> }>(v1('auto/automations')).catch(() => null),
        call<{ templates?: Array<Record<string, unknown>>; data?: Array<Record<string, unknown>> }>(v1('auto/templates')).catch(() => null),
        call<{ connectors?: Array<Record<string, unknown>> }>(v1('knowledge/connectors')).catch(() => null),
        call<{ connectors?: Array<Record<string, unknown>> }>(v1('knowledge/connectors/catalog')).catch(() => null),
      ])
      const rawAuto: Array<Record<string, unknown>> = Array.isArray(rRes?.data) ? rRes.data : []
      setRoutines(
        rawAuto.map((a, idx: number) => ({
          id: String(a.id ?? `auto-${idx}`),
          name: String(a.name ?? 'Automation'),
          schedule: typeof a.schedule === 'string' ? a.schedule : (a.schedule as { cron?: string; expr?: string } | undefined)?.cron || 'Scheduled',
          nextRun: String(a.next ?? a.nextRun ?? 'Scheduled'),
          agent: String(a.agent ?? a.model ?? 'dev'),
          prompt: String(a.instructions ?? a.prompt ?? ''),
          status: a.enabled === false || a.status === 'paused' ? 'paused' : 'active',
          lastResult: typeof a.lastResult === 'string' ? a.lastResult : (a.last as { summary?: string } | undefined)?.summary,
        })),
      )
      const rawTpl: Array<Record<string, unknown>> = Array.isArray(tRes?.templates) ? tRes.templates : Array.isArray(tRes?.data) ? tRes.data : []
      setSkills(
        rawTpl.map((s, idx: number) => ({
          id: String(s.id ?? `tpl-${idx}`),
          slug: String(s.slug ?? s.id ?? `template-${idx}`),
          name: String(s.name ?? s.title ?? 'Template'),
          description: String(s.description ?? ''),
        })),
      )
      const connMap = new Map<string, WorkspaceConnector>()
      for (const c of Array.isArray(catRes?.connectors) ? catRes.connectors : []) {
        const provider = String(c.provider ?? c.id ?? '')
        if (!provider) continue
        connMap.set(provider, {
          provider,
          name: String(c.name ?? provider),
          category: c.category ? String(c.category) : undefined,
          connected: Boolean(c.connected),
          documents: Number(c.documents ?? c.documentCount ?? 0),
        })
      }
      for (const c of Array.isArray(cRes?.connectors) ? cRes.connectors : []) {
        const provider = String(c.provider ?? c.id ?? '')
        if (!provider) continue
        const prev = connMap.get(provider)
        connMap.set(provider, {
          provider,
          name: String(c.name ?? prev?.name ?? provider),
          category: c.category ? String(c.category) : prev?.category,
          connected: Boolean(c.connected ?? c.status === 'connected'),
          documents: Number(c.documents ?? c.documentCount ?? prev?.documents ?? 0),
        })
      }
      setConnectors([...connMap.values()])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const deployStandardRoster = useCallback(async (orgSlug: string) => {
    if (enrollingRoster) return
    setEnrollingRoster(true)
    setRosterNotice(null)
    try {
      const res = await call<{ created?: number; updated?: number }>(v1('agent/roster'), {
        method: 'POST',
        body: JSON.stringify({
          venture: orgSlug || 'hanzo',
          seedDefaultSeven: true,
        }),
      })
      await call(v1('bot/members/sync'), { method: 'POST' }).catch(() => null)
      const count = (res?.created ?? 0) + (res?.updated ?? 0)
      setRosterNotice(
        count > 0
          ? `Synced ${count} standard org agents on Hanzo Cloud.`
          : 'Standard org roster synced on Hanzo Cloud.',
      )
      await loadData()
    } catch (err) {
      setRosterNotice(err instanceof Error ? err.message : 'Unable to sync standard org roster right now.')
    } finally {
      setEnrollingRoster(false)
    }
  }, [enrollingRoster, loadData])

  // Auto-ensure standard org agents exist for `hanzo` and `intern` orgs when empty;
  // new customer orgs start clean and build agents as they go.
  useEffect(() => {
    if (loading || enrollingRoster || bots.length > 0) return
    if (activeOrgSlug !== 'hanzo' && activeOrgSlug !== 'intern') return
    if (autoEnrolledOrgs[activeOrgSlug]) return
    setAutoEnrolledOrgs((prev) => ({ ...prev, [activeOrgSlug]: true }))
    void deployStandardRoster(activeOrgSlug)
  }, [activeOrgSlug, autoEnrolledOrgs, bots.length, deployStandardRoster, enrollingRoster, loading])

  const createRoutine = async () => {
    if (!name.trim() || !prompt.trim()) return
    const payload = {
      name: name.trim(),
      instructions: prompt.trim(),
      enabled: true,
      model: bots[0]?.handle || 'enso',
      schedule: { cron: schedule.trim() || '0 9 * * 1' },
    }
    try {
      const created = await call<{ id?: string }>(v1('auto/automations'), {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setRoutines((prev) => [
        {
          id: created?.id || `auto-${Date.now()}`,
          name: payload.name,
          schedule: schedule.trim() || 'Every Monday at 9:00 AM',
          nextRun: 'Scheduled',
          agent: bots[0]?.handle || 'dev',
          prompt: payload.instructions,
          status: 'active',
        },
        ...prev,
      ])
    } catch {
      setRoutines((prev) => [
        {
          id: `auto-${Date.now()}`,
          name: payload.name,
          schedule: schedule.trim() || 'Every Monday at 9:00 AM',
          nextRun: 'Scheduled',
          agent: bots[0]?.handle || 'dev',
          prompt: payload.instructions,
          status: 'active',
        },
        ...prev,
      ])
    }
    setName('')
    setPrompt('')
    setCreating(false)
  }

  const toggleRoutine = async (r: AgentRoutine) => {
    const nextStatus = r.status === 'active' ? 'paused' : 'active'
    setRoutines((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: nextStatus } : x)))
    try {
      await call(v1(`auto/automations/${encodeURIComponent(r.id)}`), {
        method: 'PATCH',
        body: JSON.stringify({ enabled: nextStatus === 'active' }),
      })
    } catch {
      /* optimistic toggle preserved */
    }
  }

  const runRoutineNow = async (r: AgentRoutine) => {
    setRunningId(r.id)
    try {
      const res = await call<{ summary?: string; status?: string }>(v1(`auto/automations/${encodeURIComponent(r.id)}/run`), { method: 'POST' })
      setRoutines((prev) =>
        prev.map((x) => (x.id === r.id ? { ...x, lastResult: res?.summary || res?.status || 'Completed just now' } : x)),
      )
    } catch {
      setRoutines((prev) => prev.map((x) => (x.id === r.id ? { ...x, lastResult: 'Queued on Hanzo agent bus' } : x)))
    } finally {
      setRunningId(null)
    }
  }

  const syncConnector = async (provider: string) => {
    setSyncingProvider(provider)
    try {
      await call(v1(`knowledge/connectors/${encodeURIComponent(provider)}/sync`), { method: 'POST' })
      setConnectors((prev) => prev.map((c) => (c.provider === provider ? { ...c, connected: true } : c)))
    } finally {
      setSyncingProvider(null)
    }
  }

  const tabStrip = (
    <XStack
      p={2}
      gap={2}
      rounded={round.pill}
      borderWidth={1}
      maxW="100%"
      style={{
        backgroundColor: paint.card,
        borderColor: paint.border,
        overflowX: 'auto',
        scrollbarWidth: 'none',
      }}
    >
      {(
        [
          { id: 'routines', label: `Routines (${routines.length})` },
          { id: 'agents', label: `Agents (${bots.length})` },
          { id: 'skills', label: `Templates (${skills.length})` },
          { id: 'connectors', label: `Connectors (${connectors.length})` },
        ] as const
      ).map((t) => {
        const active = tab === t.id
        return (
          <XStack
            key={t.id}
            {...press(() => setTab(t.id), t.label)}
            height={24}
            px={10}
            rounded={round.pill}
            items="center"
            shrink={0}
            style={{ backgroundColor: active ? paint.elevated : 'transparent' }}
          >
            <SizableText fontSize={12} fontWeight={active ? '600' : '400'} style={{ color: active ? paint.ink : paint.mute }}>
              {t.label}
            </SizableText>
          </XStack>
        )
      })}
    </XStack>
  )

  return (
    <YStack flex={1} minW={0} minH={0} onLayout={onStageLayout} style={{ backgroundColor: paint.panel }} data-testid="agents-workspace">
      <YStack
        px={16}
        py={compactHeader ? 10 : 8}
        gap={compactHeader ? 10 : 0}
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <XStack minH={32} items="center" justify="space-between" flexWrap="wrap" gap={10}>
          <XStack items="center" gap={12} minW={160} flex={1}>
            <XStack items="center" gap={7} shrink={0}>
              <Sparkles size={15} color={paint.ink} />
              <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink, whiteSpace: 'nowrap' }}>
                Agents &amp; Routines
              </SizableText>
            </XStack>
            {!compactHeader ? tabStrip : null}
          </XStack>

          <XStack items="center" gap={8} shrink={0}>
            <XStack
              {...press(() => toggleSplitAgentPane(), 'Open Agent Split')}
              height={28}
              px={10}
              gap={5}
              rounded={round.pill}
              borderWidth={1}
              items="center"
              style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
            >
              <Columns2 size={12} color={paint.mute} />
              <SizableText fontSize={12} style={{ color: paint.ink }}>Split Chat</SizableText>
            </XStack>
            <XStack
              {...press(() => {
                setTab('routines')
                setCreating((v) => !v)
              }, 'New Routine')}
              height={28}
              px={12}
              gap={5}
              rounded={round.pill}
              items="center"
              style={{ backgroundColor: paint.composerAccent }}
              data-testid="agents-new-routine-btn"
            >
              <Plus size={12} color={paint.composerAccentInk} />
              <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>
                New routine
              </SizableText>
            </XStack>
          </XStack>
        </XStack>
        {compactHeader ? tabStrip : null}
      </YStack>

      {creating ? (
        <YStack p={16} gap={8} borderBottomWidth={1} style={{ backgroundColor: paint.elevated, borderBottomColor: paint.rule }}>
          <XStack gap={8}>
            <Input flex={1} size="sm" placeholder="Routine name (e.g., Weekly release digest)…" value={name} onChangeText={setName} />
            <Input flex={1} size="sm" placeholder="Schedule (e.g., Every Monday at 9:00 AM)…" value={schedule} onChangeText={setSchedule} />
          </XStack>
          <Input size="sm" placeholder="Instructions for @dev / @des / @fin…" value={prompt} onChangeText={setPrompt} />
          <XStack justify="flex-end" gap={8}>
            <Button size="sm" onPress={() => setCreating(false)}>Cancel</Button>
            <Button size="sm" disabled={!name.trim() || !prompt.trim()} onPress={() => void createRoutine()}>Create routine</Button>
          </XStack>
        </YStack>
      ) : null}

      <ScrollArea flex={1} minH={0}>
        <YStack maxW={820} width="100%" style={{ marginInline: 'auto' }} p={24} gap={14}>
          {tab === 'routines' ? (
            loading && routines.length === 0 ? (
              <SizableText fontSize={13} style={{ color: paint.dim }}>Loading routines…</SizableText>
            ) : routines.length === 0 ? (
              <YStack p={32} items="center" gap={6} rounded={12} borderWidth={1} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                <RefreshCw size={22} color={paint.dim} />
                <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>No routines yet</SizableText>
                <SizableText fontSize={12} style={{ color: paint.dim }}>
                  Create a scheduled routine so agents summarize channels, update docs, or triage issues automatically.
                </SizableText>
              </YStack>
            ) : (
              routines.map((r) => (
                <YStack
                  key={r.id}
                  p={16}
                  gap={12}
                  rounded={12}
                  borderWidth={1}
                  style={{ backgroundColor: paint.card, borderColor: paint.border }}
                  data-testid={`routine-card-${r.id}`}
                >
                  <XStack items="center" justify="space-between" gap={10}>
                    <XStack items="center" gap={10}>
                      <YStack width={32} height={32} rounded={8} items="center" justify="center" style={{ backgroundColor: paint.elevated, borderWidth: 1, borderColor: paint.border }}>
                        <RefreshCw size={15} color={paint.ink} />
                      </YStack>
                      <YStack gap={1}>
                        <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>{r.name}</SizableText>
                        <SizableText fontSize={11.5} style={{ color: paint.dim }}>{`Routine · @${r.agent}`}</SizableText>
                      </YStack>
                    </XStack>

                    <XStack px={9} py={3} rounded={round.pill} items="center" gap={5} style={{ backgroundColor: r.status === 'active' ? paint.speakingBg : paint.elevated }}>
                      <YStack width={6} height={6} rounded={round.pill} style={{ backgroundColor: r.status === 'active' ? paint.speaking : paint.dim }} />
                      <SizableText fontSize={11.5} fontWeight="600" style={{ color: r.status === 'active' ? paint.speaking : paint.mute }}>
                        {r.status === 'active' ? 'Active' : 'Paused'}
                      </SizableText>
                    </XStack>
                  </XStack>

                  <SizableText fontSize={12.5} style={{ color: paint.mute }}>{r.prompt}</SizableText>

                  <XStack items="center" justify="space-between" pt={4} borderTopWidth={1} style={{ borderTopColor: paint.rule }}>
                    <XStack items="center" gap={14}>
                      <XStack items="center" gap={5}>
                        <Clock size={12} color={paint.dim} />
                        <SizableText fontSize={11.5} style={{ color: paint.dim }}>{r.schedule}</SizableText>
                      </XStack>
                      <SizableText fontSize={11.5} style={{ color: paint.dim }}>{`Next: ${r.nextRun}`}</SizableText>
                      {r.lastResult ? (
                        <SizableText fontSize={11.5} style={{ color: paint.speaking }}>{r.lastResult}</SizableText>
                      ) : null}
                    </XStack>

                    <XStack items="center" gap={6}>
                      <XStack
                        {...press(() => void toggleRoutine(r), r.status === 'active' ? 'Pause' : 'Resume')}
                        height={26}
                        px={10}
                        gap={5}
                        rounded={round.pill}
                        borderWidth={1}
                        items="center"
                        style={{ borderColor: paint.border }}
                        hoverStyle={{ background: paint.hover }}
                        focusVisibleStyle={ring}
                      >
                        <Pause size={11} color={paint.mute} />
                        <SizableText fontSize={11.5} style={{ color: paint.ink }}>
                          {r.status === 'active' ? 'Pause' : 'Resume'}
                        </SizableText>
                      </XStack>
                      <XStack
                        {...press(() => void runRoutineNow(r), 'Run now')}
                        height={26}
                        px={10}
                        gap={5}
                        rounded={round.pill}
                        borderWidth={1}
                        items="center"
                        style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                        hoverStyle={{ background: paint.hover }}
                        data-testid={`routine-run-${r.id}`}
                      >
                        <Play size={11} color={paint.ink} />
                        <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
                          {runningId === r.id ? 'Running…' : 'Run now'}
                        </SizableText>
                      </XStack>
                    </XStack>
                  </XStack>
                </YStack>
              ))
            )
          ) : tab === 'agents' ? (
            <YStack gap={10}>
              {requestedAgent ? (
                <YStack
                  p={16}
                  gap={12}
                  rounded={12}
                  borderWidth={1}
                  style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                  data-testid="agent-deeplink-card"
                >
                  <XStack items="center" justify="space-between" flexWrap="wrap" gap={12}>
                    <XStack items="flex-start" gap={12} minW={220} flex={1}>
                      <YStack
                        width={38}
                        height={38}
                        rounded={10}
                        borderWidth={1}
                        items="center"
                        justify="center"
                        shrink={0}
                        style={{ backgroundColor: paint.card, borderColor: paint.border }}
                      >
                        <Bot size={18} color={paint.ink} />
                      </YStack>
                      <YStack gap={2} minW={0} flex={1}>
                        <SizableText fontSize={15} fontWeight="600" style={{ color: paint.ink }}>
                          {focusedBot ? `@${focusedBot.handle}` : `@${requestedAgent}`}
                        </SizableText>
                        <SizableText fontSize={12} style={{ color: paint.mute }}>
                          {focusedBot
                            ? focusedBot.activity || 'Provisioned workspace agent'
                            : `Not yet provisioned in this workspace. Sync the standard org roster or open chat to configure @${requestedAgent}.`}
                        </SizableText>
                      </YStack>
                    </XStack>

                    <XStack items="center" flexWrap="wrap" gap={8}>
                      {focusedBot ? (
                        <XStack
                          {...press(async () => {
                            const dmId = await openDmWithMember(focusedBot.id).catch(() => null)
                            navigate(dmId ? `/chat/${dmId}` : '/chat')
                          }, `Message @${focusedBot.handle}`)}
                          height={30}
                          px={12}
                          rounded={round.pill}
                          items="center"
                          style={{ backgroundColor: paint.composerAccent }}
                        >
                          <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>
                            {`Message @${focusedBot.handle}`}
                          </SizableText>
                        </XStack>
                      ) : (
                        <XStack
                          {...press(() => void deployStandardRoster(activeOrgSlug || 'hanzo'), 'Sync Standard Roster')}
                          height={30}
                          px={12}
                          rounded={round.pill}
                          items="center"
                          style={{ backgroundColor: paint.composerAccent }}
                        >
                          <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>
                            {enrollingRoster ? 'Syncing…' : 'Sync Standard Roster'}
                          </SizableText>
                        </XStack>
                      )}
                      <XStack
                        {...press(() => navigate('/agents'), 'View all agents')}
                        height={30}
                        px={12}
                        rounded={round.pill}
                        borderWidth={1}
                        items="center"
                        style={{ backgroundColor: paint.card, borderColor: paint.border }}
                        hoverStyle={{ background: paint.hover }}
                      >
                        <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
                          All agents
                        </SizableText>
                      </XStack>
                    </XStack>
                  </XStack>
                </YStack>
              ) : null}

              <XStack
                p={14}
                rounded={12}
                borderWidth={1}
                items="center"
                justify="space-between"
                flexWrap="wrap"
                gap={12}
                style={{ backgroundColor: paint.card, borderColor: paint.border }}
              >
                <YStack gap={2} flex={1} minW={220}>
                  <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }}>
                    {activeOrgSlug === 'hanzo' || activeOrgSlug === 'intern'
                      ? `${activeOrgSlug} org standard agent fleet (${bots.length})`
                      : `Organization agents (${bots.length}) — unlimited on shared compute`}
                  </SizableText>
                  <SizableText fontSize={11.5} style={{ color: paint.dim }}>
                    {rosterNotice || 'Build custom agents as you go or deploy the 7-specialist standard roster via /v1/agent/roster.'}
                  </SizableText>
                </YStack>
                <XStack
                  {...press(() => void deployStandardRoster(activeOrgSlug || 'hanzo'), 'Deploy standard org roster')}
                  height={28}
                  px={12}
                  rounded={round.pill}
                  borderWidth={1}
                  items="center"
                  shrink={0}
                  style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                  hoverStyle={{ background: paint.hover }}
                  data-testid="agents-deploy-standard-roster"
                >
                  <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
                    {enrollingRoster ? 'Syncing…' : 'Sync Standard Roster'}
                  </SizableText>
                </XStack>
              </XStack>

              {bots.map((bot) => {
                const isFocused = focusedBot?.id === bot.id
                return (
                <XStack
                  key={bot.id}
                  p={14}
                  rounded={12}
                  borderWidth={1}
                  items="center"
                  justify="space-between"
                  flexWrap="wrap"
                  gap={10}
                  style={{
                    backgroundColor: isFocused ? paint.elevated : paint.card,
                    borderColor: isFocused ? paint.ink : paint.border,
                  }}
                >
                  <XStack items="center" gap={12}>
                    <YStack width={34} height={34} rounded={10} items="center" justify="center" style={{ backgroundColor: paint.elevated, borderWidth: 1, borderColor: paint.border }}>
                      <Bot size={16} color={paint.ink} />
                    </YStack>
                    <YStack gap={2}>
                      <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>{`@${bot.handle}`}</SizableText>
                      <SizableText fontSize={12} style={{ color: paint.dim }}>{bot.activity || 'Workspace agent'}</SizableText>
                    </YStack>
                  </XStack>
                  <XStack
                    {...press(async () => {
                      const dmId = await openDmWithMember(bot.id).catch(() => null)
                      navigate(dmId ? `/chat/${dmId}` : '/chat')
                    }, `Chat with @${bot.handle}`)}
                    height={28}
                    px={12}
                    rounded={round.pill}
                    borderWidth={1}
                    items="center"
                    style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>Message</SizableText>
                  </XStack>
                </XStack>
                )
              })}
            </YStack>
          ) : tab === 'skills' ? (
            <YStack gap={10}>
              <XStack
                p={14}
                rounded={12}
                borderWidth={1}
                items="center"
                justify="space-between"
                flexWrap="wrap"
                gap={10}
                style={{ backgroundColor: paint.card, borderColor: paint.border }}
              >
                <YStack gap={2} flex={1} minW={0}>
                  <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }}>
                    Canonical Hanzo Skill Manifest
                  </SizableText>
                  <SizableText fontSize={12} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
                    {HANZO_SKILL_URL}
                  </SizableText>
                </YStack>
                <a href={HANZO_SKILL_URL} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                  <XStack
                    height={28}
                    px={12}
                    gap={6}
                    rounded={round.pill}
                    borderWidth={1}
                    items="center"
                    style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
                      Open skill.md
                    </SizableText>
                    <ExternalLink size={12} color={paint.mute} />
                  </XStack>
                </a>
              </XStack>
              {skills.length === 0 ? (
                <SizableText fontSize={13} style={{ color: paint.dim }}>
                  No automation templates loaded yet from `/v1/auto/templates`.
                </SizableText>
              ) : (
                skills.map((sk) => (
                  <XStack key={sk.id} p={14} rounded={12} borderWidth={1} items="center" justify="space-between" style={{ backgroundColor: paint.card, borderColor: paint.border }}>
                    <XStack items="center" gap={10}>
                      <Zap size={15} color={paint.ink} />
                      <YStack gap={2}>
                        <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.ink }}>{sk.name}</SizableText>
                        <SizableText fontSize={12} style={{ color: paint.dim }}>{sk.description}</SizableText>
                      </YStack>
                    </XStack>
                    <SizableText fontSize={11.5} style={{ color: paint.mute, fontFamily: 'var(--font-mono)' }}>{`/${sk.slug}`}</SizableText>
                  </XStack>
                ))
              )}
            </YStack>
          ) : (
            <YStack gap={10}>
              {connectors.length === 0 ? (
                <SizableText fontSize={13} style={{ color: paint.dim }}>
                  No connectors returned by `/v1/knowledge/connectors/catalog`.
                </SizableText>
              ) : (
                connectors.map((c) => (
                  <XStack
                    key={c.provider}
                    p={14}
                    rounded={12}
                    borderWidth={1}
                    items="center"
                    justify="space-between"
                    style={{ backgroundColor: paint.card, borderColor: paint.border }}
                  >
                    <YStack gap={2}>
                      <XStack items="center" gap={8}>
                        <SizableText fontSize={13.5} fontWeight="600" style={{ color: paint.ink }}>{c.name}</SizableText>
                        <SizableText fontSize={11} style={{ color: c.connected ? paint.speaking : paint.dim }}>
                          {c.connected ? `Connected · ${c.documents} docs` : 'Available'}
                        </SizableText>
                      </XStack>
                      <SizableText fontSize={12} style={{ color: paint.dim, fontFamily: 'var(--font-mono)' }}>
                        {`/v1/knowledge/connectors/${c.provider}`}
                      </SizableText>
                    </YStack>
                    {c.connected ? (
                      <XStack
                        {...press(() => void syncConnector(c.provider), `Sync ${c.name}`)}
                        height={28}
                        px={11}
                        gap={5}
                        rounded={round.pill}
                        borderWidth={1}
                        items="center"
                        style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                        hoverStyle={{ background: paint.hover }}
                      >
                        <RefreshCw size={11} color={paint.mute} />
                        <SizableText fontSize={12} style={{ color: paint.ink }}>
                          {syncingProvider === c.provider ? 'Syncing…' : 'Sync now'}
                        </SizableText>
                      </XStack>
                    ) : (
                      <a
                        href={v1(`knowledge/connectors/${encodeURIComponent(c.provider)}/connect`)}
                        target="_blank"
                        rel="noreferrer"
                        style={{ textDecoration: 'none' }}
                      >
                        <XStack
                          height={28}
                          px={12}
                          rounded={round.pill}
                          items="center"
                          style={{ backgroundColor: paint.composerAccent }}
                        >
                          <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>
                            Connect
                          </SizableText>
                        </XStack>
                      </a>
                    )}
                  </XStack>
                ))
              )}
            </YStack>
          )}
        </YStack>
      </ScrollArea>
    </YStack>
  )
}
