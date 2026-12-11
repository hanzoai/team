/**
 * Shared reactive Pulse state:
 *  - One singleton idempotent `decisionGuard` across Home & Inbox
 *  - Persisted `heldIds` set so users can Hold / Resume attention cards cleanly
 *  - `usePulseData()` and `useNeedsYouCount()` composing live stores without duplication
 */
import { useMemo, useSyncExternalStore } from 'react'

import { useBoardView, useHandoffs } from '~/handoff/store.ts'
import { useExecutableTasks } from '~/tasks/executable.ts'
import { useWorkspace } from '~/workspace/store.ts'
import {
  buildPulseInbox,
  createDecisionGuard,
  deriveHomePulseCounters,
  type DecisionGuardSnapshot,
  type HomePulseCounters,
  type PulseCard,
} from './pulse.ts'

export const pulseDecisionGuard = createDecisionGuard()

export function useDecisionGuardSnapshot(): DecisionGuardSnapshot {
  return useSyncExternalStore(
    pulseDecisionGuard.subscribe,
    pulseDecisionGuard.snapshot,
    pulseDecisionGuard.snapshot,
  )
}

const HELD_KEY = 'hanzo.team.inbox.held.v1'

function readHeld(): Set<string> {
  if (typeof window === 'undefined' || !window.localStorage) return new Set()
  try {
    const raw = window.localStorage.getItem(HELD_KEY)
    if (!raw) return new Set()
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((v): v is string => typeof v === 'string'))
  } catch {
    return new Set()
  }
}

let heldIds: ReadonlySet<string> = readHeld()
const heldListeners = new Set<() => void>()

function emitHeld() {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(HELD_KEY, JSON.stringify([...heldIds]))
    } catch {
      /* ignore quota errors */
    }
  }
  for (const fn of heldListeners) fn()
}

export function holdPulseCard(cardId: string): void {
  if (heldIds.has(cardId)) return
  const next = new Set(heldIds)
  next.add(cardId)
  heldIds = next
  emitHeld()
}

export function unholdPulseCard(cardId: string): void {
  if (!heldIds.has(cardId)) return
  const next = new Set(heldIds)
  next.delete(cardId)
  heldIds = next
  emitHeld()
}

export function useHeldCardIds(): ReadonlySet<string> {
  return useSyncExternalStore(
    (cb) => {
      heldListeners.add(cb)
      return () => heldListeners.delete(cb)
    },
    () => heldIds,
    () => heldIds,
  )
}

export interface PulseData {
  cards: PulseCard[]
  needsYouCards: PulseCard[]
  heldCards: PulseCard[]
  answeredCards: PulseCard[]
  counters: HomePulseCounters
  orgName: string
  guard: DecisionGuardSnapshot
}

export function usePulseData(): PulseData {
  const { attention, roster, orgs, activeOrgId, hydrating, hydrateError, inboxError } = useWorkspace()
  const handoffs = useHandoffs()
  const boardView = useBoardView()
  const executableTasks = useExecutableTasks()
  const guard = useDecisionGuardSnapshot()
  const held = useHeldCardIds()

  const activeOrg = orgs.find((o) => o.id === activeOrgId) ?? orgs[0] ?? null
  const orgName = activeOrg?.name || activeOrgId || 'Workspace'

  const cards = useMemo(
    () =>
      buildPulseInbox({
        handoffs,
        attention,
        orgName,
        roster,
        heldIds: held,
        receipts: guard.receipts,
      }),
    [handoffs, attention, orgName, roster, held, guard.receipts],
  )

  const counters = useMemo(
    () =>
      deriveHomePulseCounters({
        boardStatus: boardView.status,
        issues: boardView.issues,
        handoffs,
        attention,
        executableTasks,
        hydrating,
        hydrateError,
        inboxError,
        heldIds: held,
        receipts: guard.receipts,
      }),
    [
      boardView.status,
      boardView.issues,
      handoffs,
      attention,
      executableTasks,
      hydrating,
      hydrateError,
      inboxError,
      held,
      guard.receipts,
    ],
  )

  const needsYouCards = useMemo(() => cards.filter((c) => c.tab === 'needs-you'), [cards])
  const heldCards = useMemo(() => cards.filter((c) => c.tab === 'held'), [cards])
  const answeredCards = useMemo(() => cards.filter((c) => c.tab === 'answered'), [cards])

  return {
    cards,
    needsYouCards,
    heldCards,
    answeredCards,
    counters,
    orgName,
    guard,
  }
}

/** Live `Needs you` badge count for primary nav — `undefined` while loading or errored (never fake `0`). */
export function useNeedsYouCount(): number | undefined {
  const { counters } = usePulseData()
  return counters.needsYou.phase === 'ready' ? counters.needsYou.count : undefined
}
