/**
 * Schedule Workspace (`/schedule`) — "What is coming?" (hanzo-inc/app#650)
 *
 * Unified human + agent schedule backed strictly by live endpoints:
 *  - Human calendar events (`/v1/kv/team/calendar-events`)
 *  - Scheduled agent routines (`/v1/auto/automations` + live `Run now`)
 *  - Upcoming & overdue due tasks from the live board (`useBoardView`)
 */
import { ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import {
  ArrowRight,
  Bot,
  Calendar,
  CalendarClock,
  Clock,
  Play,
  RefreshCw,
  SquareCheck,
} from '@hanzogui/lucide-icons-2'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { v1 } from '~/data/api.ts'
import { call } from '~/data/http.ts'
import { retryBoard, useBoardView } from '~/handoff/store.ts'
import { Quiet, Refused } from '~/inbox/Pending.tsx'
import { press } from '~/shell/press.ts'
import { paint, ring, round } from '~/theme/theme.ts'
import { isOverdue } from '~/tracker/source.ts'
import type { AgentRoutine } from './AgentsWorkspace.tsx'
import type { CalendarEvent } from './CalendarWorkspace.tsx'

type ScheduleFilter = 'all' | 'events' | 'routines' | 'tasks'

export function ScheduleWorkspace() {
  const navigate = useNavigate()
  const boardView = useBoardView()

  const [filter, setFilter] = useState<ScheduleFilter>('all')
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [routines, setRoutines] = useState<AgentRoutine[]>([])
  const [loading, setLoading] = useState(true)
  const [eventsError, setEventsError] = useState<string | null>(null)
  const [routinesError, setRoutinesError] = useState<string | null>(null)
  const [runningId, setRunningId] = useState<string | null>(null)

  const loadSchedule = useCallback(async () => {
    setLoading(true)
    setEventsError(null)
    setRoutinesError(null)

    const [evRes, autoRes] = await Promise.allSettled([
      call<{ value?: string; events?: CalendarEvent[] }>(v1('kv/team/calendar-events')),
      call<{ data?: Array<Record<string, unknown>> }>(v1('auto/automations')),
    ])

    if (evRes.status === 'fulfilled') {
      const entry = evRes.value
      try {
        const parsed =
          typeof entry?.value === 'string' && entry.value
            ? (JSON.parse(entry.value) as { events?: CalendarEvent[] })
            : entry
        setEvents(Array.isArray(parsed?.events) ? parsed.events : [])
      } catch {
        setEvents([])
      }
    } else {
      const msg = evRes.reason instanceof Error ? evRes.reason.message : 'Calendar sync unavailable'
      setEvents([])
      if (!msg.includes('404')) setEventsError(msg)
    }

    if (autoRes.status === 'fulfilled') {
      const rawAuto = Array.isArray(autoRes.value?.data) ? autoRes.value.data : []
      setRoutines(
        rawAuto.map((a, idx) => ({
          id: String(a.id ?? `auto-${idx}`),
          name: String(a.name ?? 'Automation'),
          schedule:
            typeof a.schedule === 'string'
              ? a.schedule
              : (a.schedule as { cron?: string; expr?: string } | undefined)?.cron || 'Scheduled',
          nextRun: String(a.next ?? a.nextRun ?? 'Scheduled'),
          agent: String(a.agent ?? a.model ?? 'agent'),
          prompt: String(a.instructions ?? a.prompt ?? ''),
          status: a.enabled === false || a.status === 'paused' ? 'paused' : 'active',
          lastResult:
            typeof a.lastResult === 'string'
              ? a.lastResult
              : (a.last as { summary?: string } | undefined)?.summary,
        })),
      )
    } else {
      const msg = autoRes.reason instanceof Error ? autoRes.reason.message : 'Agent routines unavailable'
      setRoutines([])
      if (!msg.includes('404')) setRoutinesError(msg)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    void loadSchedule()
  }, [loadSchedule])

  const runRoutineNow = async (r: AgentRoutine) => {
    setRunningId(r.id)
    try {
      const res = await call<{ summary?: string; status?: string }>(
        v1(`auto/automations/${encodeURIComponent(r.id)}/run`),
        { method: 'POST' },
      )
      setRoutines((prev) =>
        prev.map((x) =>
          x.id === r.id ? { ...x, lastResult: res?.summary || res?.status || 'Triggered' } : x,
        ),
      )
    } catch (err) {
      setRoutinesError(err instanceof Error ? err.message : 'Failed to run routine')
    } finally {
      setRunningId(null)
    }
  }

  const upcomingEvents = useMemo(
    () =>
      [...events].sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
    [events],
  )

  const dueTasks = useMemo(
    () =>
      boardView.issues
        .filter((i) => i.status !== 'done' && typeof i.dueDate === 'number' && i.dueDate > 0)
        .sort((a, b) => (a.dueDate ?? 0) - (b.dueDate ?? 0)),
    [boardView.issues],
  )

  const filters: ReadonlyArray<{ id: ScheduleFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'events', label: 'Meetings' },
    { id: 'routines', label: 'Agent routines' },
    { id: 'tasks', label: 'Due tasks' },
  ]

  const showEvents = filter === 'all' || filter === 'events'
  const showRoutines = filter === 'all' || filter === 'routines'
  const showTasks = filter === 'all' || filter === 'tasks'

  const nothingScheduled =
    !loading &&
    boardView.status.phase !== 'loading' &&
    (!showEvents || upcomingEvents.length === 0) &&
    (!showRoutines || routines.length === 0) &&
    (!showTasks || dueTasks.length === 0)

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="schedule-workspace">
      <YStack px={18} py={10} gap={10} borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
        <XStack items="center" justify="space-between" gap={10} flexWrap="wrap">
          <XStack items="center" gap={8}>
            <CalendarClock size={15} color={paint.ink} />
            <SizableText fontSize={14} fontWeight="700" style={{ color: paint.ink }}>
              Schedule
            </SizableText>
            <SizableText fontSize={12} style={{ color: paint.dim }}>
              What is coming?
            </SizableText>
          </XStack>

          <XStack items="center" gap={6}>
            <XStack
              {...press(() => navigate('/calendar'), 'Open full Calendar')}
              height={26}
              px={10}
              gap={5}
              rounded={round.pill}
              borderWidth={1}
              items="center"
              style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
            >
              <Calendar size={12} color={paint.mute} />
              <SizableText fontSize={11.5} style={{ color: paint.ink }}>
                Week view
              </SizableText>
            </XStack>
            <XStack
              {...press(() => {
                void loadSchedule()
                retryBoard()
              }, 'Refresh schedule')}
              width={26}
              height={26}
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
        <YStack p={24} gap={18} maxW={820} width="100%" style={{ marginInline: 'auto' }}>
          {eventsError ? (
            <Refused
              testId="schedule-events-error"
              what="Couldn't load calendar events"
              why={eventsError}
              onRetry={() => void loadSchedule()}
            />
          ) : null}

          {routinesError ? (
            <Refused
              testId="schedule-routines-error"
              what="Couldn't load agent routines"
              why={routinesError}
              onRetry={() => void loadSchedule()}
            />
          ) : null}

          {boardView.status.phase === 'error' ? (
            <Refused
              testId="schedule-board-error"
              what="Couldn't read board due dates"
              why={boardView.status.message}
              onRetry={retryBoard}
            />
          ) : null}

          {loading && upcomingEvents.length === 0 && routines.length === 0 ? (
            <Quiet>Loading human and agent schedules…</Quiet>
          ) : null}

          {nothingScheduled ? (
            <YStack p={24} rounded={14} borderWidth={1} gap={6} style={{ backgroundColor: paint.card, borderColor: paint.border }}>
              <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
                Nothing scheduled yet
              </SizableText>
              <SizableText fontSize={12.5} style={{ color: paint.dim }}>
                Calendar meetings, scheduled agent routines, and tasks with due dates appear here in one timeline.
              </SizableText>
            </YStack>
          ) : null}

          {showEvents && upcomingEvents.length > 0 ? (
            <YStack gap={8}>
              <XStack items="center" justify="space-between">
                <SizableText fontSize={13} fontWeight="700" style={{ color: paint.ink }}>
                  Meetings &amp; calendar
                </SizableText>
                <XStack {...press(() => navigate('/calendar'), 'Manage calendar')} items="center" gap={4}>
                  <SizableText fontSize={12} style={{ color: paint.mute }}>
                    Calendar
                  </SizableText>
                  <ArrowRight size={12} color={paint.mute} />
                </XStack>
              </XStack>
              {upcomingEvents.map((ev) => (
                <XStack
                  key={ev.id}
                  p={13}
                  rounded={12}
                  borderWidth={1}
                  items="center"
                  justify="space-between"
                  gap={10}
                  style={{ backgroundColor: paint.card, borderColor: paint.border }}
                >
                  <XStack items="center" gap={10} flex={1} minW={0}>
                    <Calendar size={14} color={paint.ink} />
                    <YStack gap={2} flex={1} minW={0}>
                      <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
                        {ev.title}
                      </SizableText>
                      <SizableText fontSize={11.5} style={{ color: paint.dim }}>
                        {new Date(ev.start).toLocaleString(undefined, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </SizableText>
                    </YStack>
                  </XStack>
                </XStack>
              ))}
            </YStack>
          ) : null}

          {showRoutines && routines.length > 0 ? (
            <YStack gap={8}>
              <XStack items="center" justify="space-between">
                <SizableText fontSize={13} fontWeight="700" style={{ color: paint.ink }}>
                  Agent schedules &amp; routines
                </SizableText>
                <XStack {...press(() => navigate('/agents'), 'Manage routines')} items="center" gap={4}>
                  <SizableText fontSize={12} style={{ color: paint.mute }}>
                    Agents
                  </SizableText>
                  <ArrowRight size={12} color={paint.mute} />
                </XStack>
              </XStack>
              {routines.map((r) => (
                <XStack
                  key={r.id}
                  p={13}
                  rounded={12}
                  borderWidth={1}
                  items="center"
                  justify="space-between"
                  gap={10}
                  flexWrap="wrap"
                  style={{ backgroundColor: paint.card, borderColor: paint.border }}
                >
                  <XStack items="center" gap={10} flex={1} minW={200}>
                    <Bot size={14} color={paint.ink} />
                    <YStack gap={2} flex={1} minW={0}>
                      <XStack items="center" gap={6}>
                        <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
                          {r.name}
                        </SizableText>
                        <SizableText fontSize={11} style={{ color: paint.dim }}>
                          {`@${r.agent}`}
                        </SizableText>
                      </XStack>
                      <XStack items="center" gap={8}>
                        <Clock size={11} color={paint.dim} />
                        <SizableText fontSize={11.5} style={{ color: paint.mute }}>
                          {`${r.schedule} · Next: ${r.nextRun}`}
                        </SizableText>
                      </XStack>
                    </YStack>
                  </XStack>

                  <XStack items="center" gap={6}>
                    <SizableText fontSize={11} fontWeight="600" style={{ color: r.status === 'active' ? paint.speaking : paint.dim }}>
                      {r.status === 'active' ? 'Active' : 'Paused'}
                    </SizableText>
                    <XStack
                      {...press(() => void runRoutineNow(r), `Run ${r.name} now`)}
                      height={26}
                      px={10}
                      gap={4}
                      rounded={round.pill}
                      borderWidth={1}
                      items="center"
                      style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                      hoverStyle={{ background: paint.hover }}
                    >
                      <Play size={11} color={paint.ink} />
                      <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }}>
                        {runningId === r.id ? 'Running…' : 'Run now'}
                      </SizableText>
                    </XStack>
                  </XStack>
                </XStack>
              ))}
            </YStack>
          ) : null}

          {showTasks && dueTasks.length > 0 ? (
            <YStack gap={8}>
              <XStack items="center" justify="space-between">
                <SizableText fontSize={13} fontWeight="700" style={{ color: paint.ink }}>
                  Upcoming &amp; overdue tasks
                </SizableText>
                <XStack {...press(() => navigate('/issues'), 'Open Tasks')} items="center" gap={4}>
                  <SizableText fontSize={12} style={{ color: paint.mute }}>
                    Tasks
                  </SizableText>
                  <ArrowRight size={12} color={paint.mute} />
                </XStack>
              </XStack>
              {dueTasks.map((issue) => {
                const overdue = isOverdue(issue.dueDate, issue.status)
                return (
                  <XStack
                    key={issue.id}
                    {...press(() => navigate(`/issues?issue=${encodeURIComponent(issue.id)}`), `Open ${issue.title}`)}
                    p={13}
                    rounded={12}
                    borderWidth={1}
                    items="center"
                    justify="space-between"
                    gap={10}
                    style={{ backgroundColor: paint.card, borderColor: overdue ? paint.sevEdge : paint.border }}
                    hoverStyle={{ background: paint.hover }}
                  >
                    <XStack items="center" gap={10} flex={1} minW={0}>
                      <SquareCheck size={14} color={overdue ? paint.alert : paint.ink} />
                      <YStack gap={2} flex={1} minW={0}>
                        <XStack items="center" gap={6}>
                          <SizableText fontSize={11.5} fontWeight="700" style={{ color: paint.mute, fontFamily: 'var(--font-mono)' }}>
                            {issue.key}
                          </SizableText>
                          <SizableText fontSize={13} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
                            {issue.title}
                          </SizableText>
                        </XStack>
                        <SizableText fontSize={11.5} style={{ color: overdue ? paint.alert : paint.dim }}>
                          {issue.dueDate
                            ? `${overdue ? 'Overdue · ' : 'Due '}${new Date(issue.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
                            : ''}
                        </SizableText>
                      </YStack>
                    </XStack>
                  </XStack>
                )
              })}
            </YStack>
          ) : null}
        </YStack>
      </ScrollArea>
    </YStack>
  )
}
