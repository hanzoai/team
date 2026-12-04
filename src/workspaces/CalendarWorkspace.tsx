/**
 * Hanzo Calendar Workspace (`/calendar`)
 *
 * Clean-room week schedule surface wired to live native Go Hanzo Cloud
 * (`/v1/kv/team/calendar-events`) — honest empty/offline state with zero hardcoded demo rows.
 */
import { Button, Input, ScrollArea, SizableText, XStack, YStack } from '@hanzo/ui'
import { Calendar as CalendarIcon, Check, ChevronLeft, ChevronRight, Columns2, Link2, Plus } from '@hanzogui/lucide-icons-2'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { v1 } from '~/data/api.ts'
import { call } from '~/data/http.ts'
import { press } from '~/shell/press.ts'
import { paint, ring, round } from '~/theme/theme.ts'
import { toggleSplitAgentPane } from '~/workspace/store.ts'

export interface CalendarEvent {
  id: string
  title: string
  start: string
  end: string
  location?: string
  attendees?: readonly string[]
}

const HOURS = Array.from({ length: 11 }, (_, i) => i + 8) // 8 AM .. 6 PM
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

function startOfWeek(anchor: Date): Date {
  const d = new Date(anchor)
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base)
  d.setDate(d.getDate() + days)
  return d
}

function formatHour(h: number): string {
  if (h === 12) return '12 PM'
  return h > 12 ? `${h - 12} PM` : `${h} AM`
}

export function CalendarWorkspace() {
  const [weekOffset, setWeekOffset] = useState(0)
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [dayIdx, setDayIdx] = useState(0)
  const [hour, setHour] = useState(10)
  const [saving, setSaving] = useState(false)
  const [copiedBook, setCopiedBook] = useState(false)

  const copyBookingLink = () => {
    void navigator.clipboard?.writeText(`${window.location.origin}/book/team`).catch(() => {})
    setCopiedBook(true)
    setTimeout(() => setCopiedBook(false), 1800)
  }

  const weekStart = useMemo(() => addDays(startOfWeek(new Date()), weekOffset * 7), [weekOffset])
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const todayKey = new Date().toDateString()

  const loadEvents = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const entry = await call<{ value?: string; events?: CalendarEvent[] }>(v1('kv/team/calendar-events'))
      const parsed = typeof entry?.value === 'string' && entry.value ? JSON.parse(entry.value) as { events?: CalendarEvent[] } : entry
      setEvents(Array.isArray(parsed?.events) ? parsed.events : [])
    } catch (err) {
      setEvents([])
      const msg = err instanceof Error ? err.message : ''
      if (!msg.includes('404')) setError(msg || 'Calendar sync unavailable')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadEvents()
  }, [loadEvents])

  const createEvent = async () => {
    const clean = title.trim()
    if (!clean || saving) return
    setSaving(true)
    try {
      const startDate = new Date(days[dayIdx]!)
      startDate.setHours(hour, 0, 0, 0)
      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000)
      const nextEvent: CalendarEvent = {
        id: `ev-${Date.now()}`,
        title: clean,
        start: startDate.toISOString(),
        end: endDate.toISOString(),
      }
      const nextAll = [...events, nextEvent]
      setEvents(nextAll)
      await call(v1('kv/team/calendar-events'), {
        method: 'PUT',
        body: JSON.stringify({
          bucket: 'team',
          key: 'calendar-events',
          value: JSON.stringify({ events: nextAll }),
        }),
      })
      setTitle('')
      setCreating(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create event')
    } finally {
      setSaving(false)
    }
  }

  const monthHeading = weekStart.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  return (
    <YStack flex={1} minW={0} minH={0} style={{ backgroundColor: paint.panel }} data-testid="calendar-workspace">
      {/* Pane Header */}
      <XStack
        height={48}
        px={18}
        items="center"
        justify="space-between"
        borderBottomWidth={1}
        style={{ borderBottomColor: paint.rule }}
      >
        <XStack items="center" gap={12}>
          <XStack items="center" gap={7}>
            <CalendarIcon size={15} color={paint.mute} />
            <SizableText fontSize={14} fontWeight="600" style={{ color: paint.ink }}>
              {monthHeading}
            </SizableText>
          </XStack>
          <XStack items="center" gap={4}>
            <XStack
              {...press(() => setWeekOffset((v) => v - 1), 'Previous week')}
              width={26}
              height={26}
              rounded={round.field}
              items="center"
              justify="center"
              borderWidth={1}
              style={{ borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
            >
              <ChevronLeft size={14} color={paint.mute} />
            </XStack>
            <XStack
              {...press(() => setWeekOffset(0), 'Jump to today')}
              height={26}
              px={10}
              rounded={round.field}
              items="center"
              justify="center"
              borderWidth={1}
              style={{ borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
            >
              <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
                Today
              </SizableText>
            </XStack>
            <XStack
              {...press(() => setWeekOffset((v) => v + 1), 'Next week')}
              width={26}
              height={26}
              rounded={round.field}
              items="center"
              justify="center"
              borderWidth={1}
              style={{ borderColor: paint.border }}
              hoverStyle={{ background: paint.hover }}
              focusVisibleStyle={ring}
            >
              <ChevronRight size={14} color={paint.mute} />
            </XStack>
          </XStack>
        </XStack>

        <XStack items="center" gap={8}>
          <XStack
            {...press(copyBookingLink, 'Copy booking link')}
            height={28}
            px={10}
            gap={5}
            rounded={round.pill}
            borderWidth={1}
            items="center"
            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
            data-testid="calendar-booking-link"
          >
            {copiedBook ? <Check size={12} color={paint.speaking} /> : <Link2 size={12} color={paint.mute} />}
            <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
              {copiedBook ? 'Link copied' : 'Booking link'}
            </SizableText>
          </XStack>
          <XStack
            {...press(() => toggleSplitAgentPane(), 'Ask Agent to schedule')}
            height={28}
            px={10}
            gap={5}
            rounded={round.pill}
            borderWidth={1}
            items="center"
            style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
            hoverStyle={{ background: paint.hover }}
            focusVisibleStyle={ring}
          >
            <Columns2 size={13} color={paint.mute} />
            <SizableText fontSize={12} fontWeight="500" style={{ color: paint.ink }}>
              Ask Agent
            </SizableText>
          </XStack>
          <XStack
            {...press(() => setCreating((v) => !v), 'New calendar event')}
            height={28}
            px={12}
            gap={5}
            rounded={round.pill}
            items="center"
            style={{ backgroundColor: paint.composerAccent }}
            hoverStyle={{ opacity: 0.9 }}
            focusVisibleStyle={ring}
            data-testid="calendar-new-event-btn"
          >
            <Plus size={13} color={paint.composerAccentInk} />
            <SizableText fontSize={12} fontWeight="600" style={{ color: paint.composerAccentInk }}>
              New event
            </SizableText>
          </XStack>
        </XStack>
      </XStack>

      {creating ? (
        <XStack
          px={18}
          py={10}
          gap={8}
          items="center"
          borderBottomWidth={1}
          style={{ backgroundColor: paint.elevated, borderBottomColor: paint.rule }}
        >
          <Input
            flex={1}
            size="sm"
            placeholder="Event title (e.g., Launch sync with @dev)…"
            value={title}
            onChangeText={setTitle}
          />
          <XStack gap={4}>
            {DAY_LABELS.slice(0, 5).map((d, i) => (
              <XStack
                key={d}
                {...press(() => setDayIdx(i), `Select ${d}`)}
                px={8}
                height={28}
                rounded={round.field}
                items="center"
                justify="center"
                borderWidth={1}
                style={{
                  backgroundColor: dayIdx === i ? paint.composerAccent : paint.card,
                  borderColor: paint.border,
                }}
              >
                <SizableText
                  fontSize={11.5}
                  fontWeight="600"
                  style={{ color: dayIdx === i ? paint.composerAccentInk : paint.mute }}
                >
                  {d}
                </SizableText>
              </XStack>
            ))}
          </XStack>
          <XStack
            {...press(() => setHour((h) => (h >= 17 ? 9 : h + 1)), 'Cycle start hour')}
            px={10}
            height={28}
            rounded={round.field}
            items="center"
            borderWidth={1}
            style={{ backgroundColor: paint.card, borderColor: paint.border }}
          >
            <SizableText fontSize={12} style={{ color: paint.ink }}>
              {formatHour(hour)}
            </SizableText>
          </XStack>
          <Button size="sm" disabled={!title.trim() || saving} onPress={() => void createEvent()}>
            {saving ? 'Saving…' : 'Create'}
          </Button>
        </XStack>
      ) : null}

      {error ? (
        <XStack px={18} py={8} items="center" justify="space-between" style={{ backgroundColor: paint.card, borderBottomWidth: 1, borderBottomColor: paint.rule }}>
          <SizableText fontSize={12} style={{ color: paint.mute }}>
            {`Hanzo Calendar sync: ${error}`}
          </SizableText>
          <XStack {...press(() => void loadEvents(), 'Retry calendar sync')}>
            <SizableText fontSize={12} fontWeight="600" style={{ color: paint.ink }}>
              Retry
            </SizableText>
          </XStack>
        </XStack>
      ) : null}

      {/* Day Column Headers */}
      <XStack borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
        <YStack width={60} shrink={0} />
        {days.map((d, idx) => {
          const isToday = d.toDateString() === todayKey
          return (
            <YStack
              key={d.toISOString()}
              flex={1}
              py={8}
              items="center"
              gap={3}
              borderLeftWidth={1}
              style={{ borderLeftColor: paint.rule }}
            >
              <SizableText fontSize={11} fontWeight="500" style={{ color: isToday ? paint.ink : paint.dim }}>
                {DAY_LABELS[idx]}
              </SizableText>
              <YStack
                width={24}
                height={24}
                rounded={round.pill}
                items="center"
                justify="center"
                style={{ backgroundColor: isToday ? paint.composerAccent : 'transparent' }}
              >
                <SizableText
                  fontSize={12}
                  fontWeight={isToday ? '700' : '500'}
                  style={{ color: isToday ? paint.composerAccentInk : paint.mute }}
                >
                  {d.getDate()}
                </SizableText>
              </YStack>
            </YStack>
          )
        })}
      </XStack>

      {/* Hourly Grid */}
      <ScrollArea flex={1} minH={0}>
        <YStack>
          {HOURS.map((h) => (
            <XStack key={h} minH={56} borderBottomWidth={1} style={{ borderBottomColor: paint.rule }}>
              <YStack width={60} shrink={0} pr={8} pt={4} items="flex-end">
                <SizableText fontSize={10.5} style={{ color: paint.dim }}>
                  {formatHour(h)}
                </SizableText>
              </YStack>
              {days.map((d) => {
                const cellEvents = events.filter((ev) => {
                  const s = new Date(ev.start)
                  return s.toDateString() === d.toDateString() && s.getHours() === h
                })
                return (
                  <YStack
                    key={`${d.toDateString()}-${h}`}
                    flex={1}
                    p={3}
                    gap={3}
                    borderLeftWidth={1}
                    style={{ borderLeftColor: paint.rule }}
                  >
                    {cellEvents.map((ev) => (
                      <YStack
                        key={ev.id}
                        px={7}
                        py={4}
                        rounded={6}
                        borderWidth={1}
                        style={{ backgroundColor: paint.elevated, borderColor: paint.border }}
                      >
                        <SizableText fontSize={11.5} fontWeight="600" style={{ color: paint.ink }} numberOfLines={1}>
                          {ev.title}
                        </SizableText>
                      </YStack>
                    ))}
                  </YStack>
                )
              })}
            </XStack>
          ))}
          {!loading && events.length === 0 ? (
            <YStack py={16} items="center">
              <SizableText fontSize={12} style={{ color: paint.dim }}>
                No events scheduled this week. Click “New event” or ask an agent to schedule one.
              </SizableText>
            </YStack>
          ) : null}
        </YStack>
      </ScrollArea>
    </YStack>
  )
}
