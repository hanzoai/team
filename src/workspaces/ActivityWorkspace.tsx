/**
 * Activity Workspace (`/activity`) — "What is happening?" (hanzo-inc/app#650)
 *
 * Live operational stream aggregating:
 *  - Cloud agent runs from `/v1/agents/runs`
 *  - Live executable delegations (`useExecutableTasks`)
 *  - Board handoffs & approval transitions (`useHandoffs`)
 *  - Workspace inbox / channel events (`useWorkspace`)
 *
 * Honest loading, empty, and error states with zero synthetic entries.
 */
import { ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import {
  Activity as ActivityIcon,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  SquareCheck,
  XCircle,
} from '@hanzogui/lucide-icons-2'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { listAgentRuns, type AgentRunDto } from '~/data/agents.ts'
import { approvalLabel, handoffOriginHref } from '~/handoff/handoff.ts'
import { retryBoard, useBoardView, useHandoffs } from '~/handoff/store.ts'
import { Quiet, Refused } from '~/inbox/Pending.tsx'
import { formatRelativeTime } from '~/inbox/pulse.ts'
import { press } from '~/shell/press.ts'
import { useExecutableTasks } from '~/tasks/executable.ts'
import { paint, ring, round, state } from '~/theme/theme.ts'
import { refreshInboxFromBackend, useWorkspace } from '~/workspace/store.ts'

type ActivityFilter = 'all' | 'runs' | 'tasks' | 'messages'

interface ActivityEntry {
  id: string
  category: Exclude<ActivityFilter, 'all'>
  title: string
  detail: string
  actor: string
  status: string
  tone: 'ok' | 'active' | 'warn' | 'error'
  ts: number
  href?: string
}

export function ActivityWorkspace() {
  const navigate = useNavigate()
  const { attention, hydrating, inboxError } = useWorkspace()
  const handoffs = useHandoffs()
  const boardView = useBoardView()
  const execTasks = useExecutableTasks()

  const [filter, setFilter] = useState<ActivityFilter>('all')
  const [runs, setRuns] = useState<AgentRunDto[]>([])
  const [runsLoading, setRunsLoading] = useState(true)
  const [runsError, setRunsError] = useState<string | null>(null)

  const loadRuns = useCallback(async () => {
    setRunsLoading(true)
    setRunsError(null)
    try {
      const list = await listAgentRuns(30)
      setRuns(list)
    } catch (err) {
      setRuns([])
      setRunsError(err instanceof Error && err.message ? err.message : 'Unable to load agent runs')
    } finally {
      setRunsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadRuns()
  }, [loadRuns])

  const refreshAll = () => {
    void loadRuns()
    retryBoard()
    void refreshInboxFromBackend()
  }

  const entries = useMemo<ActivityEntry[]>(() => {
    const out: ActivityEntry[] = []

    for (const run of runs) {
      const parsedTs = run.createdAt ? Date.parse(run.createdAt) : 0
      const st = (run.status || 'unknown').toLowerCase()
      out.push({
        id: `run:${run.id}`,
        category: 'runs',
        title: run.output?.trim() ? run.output.trim().slice(0, 120) : `Agent run ${run.id}`,
        detail: run.error
          ? run.error
          : [run.model, run.durationMs ? `${run.durationMs}ms` : ''].filter(Boolean).join(' · ') || `Run ${run.id}`,
        actor: run.agentName ? `@${run.agentName}` : run.agentId || 'Agent',
        status: run.status || 'completed',
        tone: run.error || st === 'failed' || st === 'error'
          ? 'error'
          : st === 'running' || st === 'queued'
            ? 'active'
            : 'ok',
        ts: Number.isFinite(parsedTs) ? parsedTs : 0,
        href: run.agentName ? `/agents/${encodeURIComponent(run.agentName)}` : '/agents',
      })
    }

    for (const task of execTasks) {
      out.push({
        id: `exec:${task.id}`,
        category: 'runs',
        title: task.title,
        detail: task.error || task.output || `Delegated from ${task.sourceLabel}`,
        actor: `@${task.agentHandle}`,
        status: task.state,
        tone:
          task.state === 'done'
            ? 'ok'
            : task.state === 'failed' || task.state === 'unavailable'
              ? 'error'
              : 'active',
        ts: task.updatedAt,
        href: task.sourcePath,
      })
    }

    for (const h of handoffs) {
      out.push({
        id: `handoff:${h.id}`,
        category: 'tasks',
        title: h.title,
        detail: h.meta.deliverable?.summary || h.body || `Handed off by ${h.meta.handedOffBy}`,
        actor: h.meta.owner.kind === 'bot' ? `@${h.meta.owner.name}` : h.meta.owner.name,
        status: approvalLabel(h.meta.approvalState),
        tone:
          h.meta.approvalState === 'approved'
            ? 'ok'
            : h.meta.approvalState === 'pending'
              ? 'warn'
              : 'active',
        ts: h.updatedAt,
        href: handoffOriginHref(h) || '/inbox',
      })
    }

    for (const item of attention) {
      out.push({
        id: `att:${item.id}`,
        category: 'messages',
        title: item.title,
        detail: item.subtitle,
        actor: item.agentHandle || 'Workspace',
        status: item.read ? 'read' : item.reason || 'new',
        tone: item.read ? 'ok' : 'active',
        ts: item.createdOn,
        href: item.targetPath !== '/inbox' ? item.targetPath : undefined,
      })
    }

    return out.sort((a, b) => b.ts - a.ts)
  }, [runs, execTasks, handoffs, attention])

  const visible = filter === 'all' ? entries : entries.filter((e) => e.category === filter)
  const loading = runsLoading && hydrating && boardView.status.phase === 'loading' && visible.length === 0

  const filters: ReadonlyArray<{ id: ActivityFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'runs', label: 'Agent runs' },
    { id: 'tasks', label: 'Tasks & Handoffs' },
    { id: 'messages', label: 'Messages' },
  ]

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="activity-workspace">
      <YStack px={18} py={10} gap={10} borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
        <XStack items="center" justify="space-between" gap={10} flexWrap="wrap">
          <XStack items="center" gap={8}>
            <ActivityIcon size={15} color={paint.ink} />
            <SizableText fontSize={14} fontWeight="700" style={{ color: paint.ink }}>
              Activity
            </SizableText>
            <SizableText fontSize={12} style={{ color: paint.dim }}>
              What is happening?
            </SizableText>
          </XStack>
          <XStack
            {...press(refreshAll, 'Refresh activity')}
            height={26}
            px={10}
            gap={5}
            rounded={6}
            borderWidth={1}
            items="center"
            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
            focusVisibleStyle={ring}
          >
            <RefreshCw size={12} color={paint.mute} />
            <SizableText fontSize={11.5} style={{ color: paint.ink }}>
              Refresh
            </SizableText>
          </XStack>
        </XStack>

        <XStack items="center" gap={5} flexWrap="wrap">
          {filters.map((f) => {
            const active = filter === f.id
            return (
              <XStack
                key={f.id}
                {...press(() => setFilter(f.id), f.label)}
                height={26}
                px={10}
                rounded={round.pill}
                borderWidth={1}
                items="center"
                style={{
                  backgroundColor: active ? paint.rowActive : 'transparent',
                  borderColor: active ? paint.border : paint.rule,
                }}
                hoverStyle={active ? undefined : { background: paint.rowHover }}
                focusVisibleStyle={ring}
              >
                <SizableText fontSize={11.5} fontWeight={active ? '600' : '500'} style={{ color: active ? paint.ink : paint.mute }}>
                  {f.label}
                </SizableText>
              </XStack>
            )
          })}
        </XStack>
      </YStack>

      <ScrollArea flex={1} minH={0}>
        <YStack p={20} gap={10} maxW={820} width="100%" style={{ marginInline: 'auto' }}>
          {runsError ? (
            <Refused
              testId="activity-runs-error"
              what="Couldn't load agent runs"
              why={runsError}
              onRetry={() => void loadRuns()}
            />
          ) : null}

          {boardView.status.phase === 'error' ? (
            <Refused
              testId="activity-board-error"
              what="Couldn't read the board"
              why={boardView.status.message}
              onRetry={retryBoard}
            />
          ) : null}

          {inboxError ? (
            <Refused
              testId="activity-inbox-error"
              what="Couldn't read workspace notifications"
              why={inboxError}
              onRetry={() => void refreshInboxFromBackend()}
            />
          ) : null}

          {loading ? (
            <Quiet>Loading live workspace activity…</Quiet>
          ) : visible.length === 0 ? (
            <YStack p={24} rounded={14} borderWidth={1} gap={6} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
              <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
                No live activity yet
              </SizableText>
              <SizableText fontSize={12.5} style={{ color: paint.dim }}>
                Agent runs, delegated tasks, approval transitions, and workspace messages appear here as they happen.
              </SizableText>
            </YStack>
          ) : (
            visible.map((entry) => {
              const Icon =
                entry.category === 'runs'
                  ? Bot
                  : entry.category === 'tasks'
                    ? SquareCheck
                    : MessageSquare
              const statusColor =
                entry.tone === 'ok'
                  ? state.done
                  : entry.tone === 'error'
                    ? paint.alert
                    : entry.tone === 'warn'
                      ? paint.sevInk
                      : state.doing

              return (
                <XStack
                  key={entry.id}
                  {...(entry.href ? press(() => navigate(entry.href!), `Open ${entry.title}`) : {})}
                  p={14}
                  rounded={12}
                  borderWidth={1}
                  items="flex-start"
                  justify="space-between"
                  gap={12}
                  style={{ backgroundColor: paint.card, borderColor: paint.border }}
                  hoverStyle={entry.href ? { background: paint.hover } : undefined}
                  focusVisibleStyle={ring}
                >
                  <XStack items="flex-start" gap={10} flex={1} minW={0}>
                    <YStack
                      width={28}
                      height={28}
                      rounded={8}
                      borderWidth={1}
                      items="center"
                      justify="center"
                      shrink={0}
                      style={{ backgroundColor: paint.elevated, borderColor: paint.rule }}
                    >
                      <Icon size={13} color={paint.ink} />
                    </YStack>
                    <YStack gap={3} flex={1} minW={0}>
                      <XStack items="center" gap={6} flexWrap="wrap">
                        <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
                          {entry.actor}
                        </SizableText>
                        <XStack
                          px={6}
                          py={1}
                          rounded={round.pill}
                          items="center"
                          gap={4}
                          style={{ backgroundColor: paint.surface }}
                        >
                          {entry.tone === 'ok' ? (
                            <CheckCircle2 size={10} color={statusColor} />
                          ) : entry.tone === 'error' ? (
                            <XCircle size={10} color={statusColor} />
                          ) : entry.tone === 'warn' ? (
                            <ShieldAlert size={10} color={statusColor} />
                          ) : null}
                          <SizableText fontSize={10.5} fontWeight="600" style={{ color: statusColor }}>
                            {entry.status}
                          </SizableText>
                        </XStack>
                      </XStack>
                      <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }} numberOfLines={2}>
                        {entry.title}
                      </SizableText>
                      {entry.detail ? (
                        <SizableText fontSize={12} style={{ color: paint.mute }} numberOfLines={2}>
                          {entry.detail}
                        </SizableText>
                      ) : null}
                    </YStack>
                  </XStack>

                  <XStack items="center" gap={6} shrink={0}>
                    {entry.ts ? (
                      <XStack items="center" gap={4}>
                        <Clock size={11} color={paint.dim} />
                        <SizableText fontSize={11} style={{ color: paint.dim }}>
                          {formatRelativeTime(entry.ts)}
                        </SizableText>
                      </XStack>
                    ) : null}
                    {entry.href ? <ExternalLink size={12} color={paint.dim} /> : null}
                  </XStack>
                </XStack>
              )
            })
          )}
        </YStack>
      </ScrollArea>
    </YStack>
  )
}
