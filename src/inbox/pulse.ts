/**
 * Pulse & Universal Inbox domain logic (hanzo-inc/app#650).
 *
 * Pure, zero-UI, zero-transport module so card classification (`Decision` /
 * `To-do` / `Read`), URL/mobile tab defaults (`Needs you` / `Held` / `Answered`),
 * in-flight idempotent Approve/Deny locking, and honest Home Pulse counter
 * derivation are verified directly in Node's test runner.
 */
import type { HandoffRecord } from '../handoff/handoff.ts'
import { handoffNextAction, handoffOriginHref } from '../handoff/handoff.ts'
import type { BoardStatus } from '../handoff/store.ts'
import type { ExecutableTaskRecord } from '../tasks/executable.ts'
import type { Issue } from '../tracker/board/model.ts'
import type { AttentionItem, RosterMember } from '../workspace/seed.ts'

export type PulseCardKind = 'decision' | 'todo' | 'read'

export type InboxTab = 'needs-you' | 'held' | 'answered'

export type InboxView = InboxTab | 'approvals'

export interface PulseEvidenceItem {
  label: string
  href?: string
  mono?: boolean
}

export interface DecisionReceipt {
  cardId: string
  decision: 'approved' | 'denied'
  scopeNotice: string
  by: string
  note?: string
  at: number
  receiptId: string
}

export interface PulseCard {
  id: string
  kind: PulseCardKind
  tab: InboxTab
  title: string
  summary: string
  agent: {
    name: string
    handle?: string
    bot: boolean
    avatar?: string
  }
  org: string
  reference?: {
    label: string
    kind: 'session' | 'task' | 'run' | 'channel' | 'doc'
    href?: string
  }
  evidence: readonly PulseEvidenceItem[]
  recommendedAction: string
  scopeNotice?: string
  createdAt: number
  read: boolean
  handoffId?: string
  handoff?: HandoffRecord
  attentionId?: string
  attention?: AttentionItem
  targetPath?: string
  resolution?: {
    decision: 'approved' | 'denied' | 'held' | 'read'
    by?: string
    note?: string
    at?: number
    receiptId?: string
  }
}

export type PulseCounterState =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; count: number }

export interface HomePulseCounters {
  needsYou: PulseCounterState
  working: PulseCounterState
  completed: PulseCounterState
}

const DECISION_REASON_RE = /^(approval|approvals|decision|gate|deploy|authorization)$/i
const DECISION_TEXT_RE = /\b(approv(al|e)|authoriz(e|ation)|sign[- ]?off|decision required|permission required|confirm deploy|sandbox build)\b/i
const TODO_REASON_RE = /^(mention|dm|assigned|task|todo|request|handoff|review)$/i
const FACTORY_BUILD_RE = /\b(factory|sandbox|build|ci|pipeline)\b/i
const DEPLOY_RE = /\b(deploy(ment)?|release|production|prod|rollout|promote)\b/i
const RUN_ID_RE = /\[(run[-_a-zA-Z0-9]+)\]/

export const MOBILE_BREAKPOINT_PX = 768

export function isMobileViewport(width: number): boolean {
  return Number.isFinite(width) && width > 0 && width < MOBILE_BREAKPOINT_PX
}

/**
 * Resolve the active Inbox tab from URL search params.
 *
 * - `?tab=needs-you|held|answered` (canonical)
 * - `?view=needs-you|held|answered|approvals` (backwards-compatible deep links)
 * - Mobile and default landing ALWAYS resolve to `needs-you`.
 */
export function resolveInboxTab(
  params: Pick<URLSearchParams, 'get'>,
  opts: { isMobile?: boolean } = {},
): InboxView {
  const rawTab = params.get('tab')?.trim().toLowerCase()
  if (rawTab === 'needs-you' || rawTab === 'held' || rawTab === 'answered') {
    return rawTab
  }
  const rawView = params.get('view')?.trim().toLowerCase()
  if (rawView === 'needs-you' || rawView === 'held' || rawView === 'answered') {
    return rawView
  }
  if (rawView === 'approvals' && !opts.isMobile) {
    return 'approvals'
  }
  if (rawView === 'approvals' && opts.isMobile) {
    return 'needs-you'
  }
  return 'needs-you'
}

/** Classify a live `/v1/team/inbox` attention notification into Decision / To-do / Read. */
export function classifyAttentionKind(
  item: Pick<AttentionItem, 'reason' | 'title' | 'subtitle'>,
): PulseCardKind {
  const reason = (item.reason ?? '').trim()
  const combined = `${item.title ?? ''} ${item.subtitle ?? ''}`
  if (DECISION_REASON_RE.test(reason) || DECISION_TEXT_RE.test(combined)) {
    return 'decision'
  }
  if (TODO_REASON_RE.test(reason)) {
    return 'todo'
  }
  return 'read'
}

/** Derive an explicit, narrow authorization scope notice for a Decision card. */
export function decisionScopeNotice(input: { title: string; body?: string; source?: string }): string {
  const text = `${input.title} ${input.body ?? ''} ${input.source ?? ''}`
  if (FACTORY_BUILD_RE.test(text)) {
    return 'Authorizes one sandbox Factory build — not a production deployment'
  }
  if (DEPLOY_RE.test(text)) {
    return 'Authorizes this single scoped release step — review target environment before confirming'
  }
  return 'Authorizes this single scoped action — does not grant standing permissions'
}

function isDeniedHandoff(record: HandoffRecord, receipt?: DecisionReceipt): boolean {
  if (receipt?.decision === 'denied') return true
  if (record.meta.approvalState === 'changes_requested' && /^denied\b/i.test(record.meta.approvalNote?.trim() ?? '')) {
    return true
  }
  return false
}

/** Convert a live HandoffRecord (Tracker/Chat approval gate) into a typed PulseCard. */
export function classifyHandoffCard(
  record: HandoffRecord,
  orgName: string,
  opts: {
    heldIds?: ReadonlySet<string>
    receipt?: DecisionReceipt
  } = {},
): PulseCard {
  const { meta } = record
  const cardId = `handoff:${record.id}`
  const isDecision =
    meta.approvalRequired ||
    meta.approvalState === 'pending' ||
    meta.approvalState === 'approved' ||
    meta.approvalState === 'changes_requested'

  const kind: PulseCardKind = isDecision ? 'decision' : 'todo'
  const denied = isDeniedHandoff(record, opts.receipt)

  let tab: InboxTab
  if (meta.approvalState === 'approved' || denied || opts.receipt) {
    tab = 'answered'
  } else if (opts.heldIds?.has(cardId) || meta.approvalState === 'changes_requested' || meta.approvalState === 'none') {
    tab = 'held'
  } else {
    tab = 'needs-you'
  }

  const originHref = handoffOriginHref(record)
  const runMatch = RUN_ID_RE.exec(meta.deliverable?.summary ?? '')
  const reference: PulseCard['reference'] = runMatch?.[1]
    ? { label: runMatch[1], kind: 'run', href: originHref }
    : record.issueKey
      ? { label: record.issueKey, kind: 'task', href: originHref }
      : meta.sourceRoomName
        ? { label: meta.sourceRoomName, kind: 'session', href: originHref }
        : undefined

  const evidence: PulseEvidenceItem[] = []
  if (meta.deliverable?.summary) {
    evidence.push({ label: meta.deliverable.summary })
  }
  if (meta.deliverable?.artifact) {
    const art = meta.deliverable.artifact
    evidence.push({
      label: art,
      href: /^https?:\/\//.test(art) || art.startsWith('/') ? art : undefined,
      mono: true,
    })
  }
  if (record.issueKey && originHref) {
    evidence.push({ label: `Task ${record.issueKey}`, href: originHref, mono: true })
  } else if (meta.sourceRoomName && originHref) {
    evidence.push({ label: `Session ${meta.sourceRoomName}`, href: originHref })
  }
  if (record.notPosted) {
    evidence.push({ label: 'Handoff notice not posted to chat yet' })
  }

  const scopeNotice =
    kind === 'decision'
      ? decisionScopeNotice({
          title: record.title,
          body: `${record.body} ${meta.deliverable?.summary ?? ''}`,
          source: meta.sourceRoomName,
        })
      : undefined

  const resolution: PulseCard['resolution'] = opts.receipt
    ? {
        decision: opts.receipt.decision,
        by: opts.receipt.by,
        note: opts.receipt.note,
        at: opts.receipt.at,
        receiptId: opts.receipt.receiptId,
      }
    : meta.approvalState === 'approved'
      ? {
          decision: 'approved',
          by: meta.approvedBy,
          note: meta.approvalNote,
          at: meta.approvedAt,
        }
      : denied
        ? {
            decision: 'denied',
            by: meta.approvedBy,
            note: meta.approvalNote,
            at: meta.approvedAt,
          }
        : meta.approvalState === 'changes_requested'
          ? {
              decision: 'held',
              by: meta.approvedBy,
              note: meta.approvalNote,
              at: meta.approvedAt,
            }
          : undefined

  return {
    id: cardId,
    kind,
    tab,
    title: record.title,
    summary: record.body || meta.deliverable?.summary || `Handed off by ${meta.handedOffBy}`,
    agent: {
      name: meta.owner.name,
      handle: meta.owner.kind === 'bot' ? meta.owner.name.replace(/^@/, '') : undefined,
      bot: meta.owner.kind === 'bot',
      avatar: meta.owner.face,
    },
    org: orgName || 'Workspace',
    reference,
    evidence,
    recommendedAction: handoffNextAction(meta),
    scopeNotice,
    createdAt: record.updatedAt || meta.handedOffAt,
    read: tab === 'answered',
    handoffId: record.id,
    handoff: record,
    targetPath: originHref,
    resolution,
  }
}

/** Convert a live `/v1/team/inbox` AttentionItem into a typed PulseCard. */
export function classifyAttentionCard(
  item: AttentionItem,
  orgName: string,
  roster: readonly RosterMember[],
  opts: {
    heldIds?: ReadonlySet<string>
    receipt?: DecisionReceipt
  } = {},
): PulseCard {
  const cardId = `attention:${item.id}`
  const kind = classifyAttentionKind(item)
  const matched = roster.find(
    (r) =>
      r.handle.toLowerCase() === (item.agentHandle || '').toLowerCase() ||
      r.name.toLowerCase() === (item.agentHandle || '').toLowerCase(),
  )

  let tab: InboxTab
  if (opts.receipt || item.resolved || item.archived || item.read) {
    tab = 'answered'
  } else if (opts.heldIds?.has(cardId)) {
    tab = 'held'
  } else {
    tab = 'needs-you'
  }

  const hasDestination = Boolean(item.targetPath && item.targetPath !== '/inbox')
  const reference: PulseCard['reference'] = item.threadId
    ? { label: `thread · ${item.threadId.slice(0, 8)}`, kind: 'session', href: hasDestination ? item.targetPath : undefined }
    : item.channelId
      ? { label: `channel · ${item.channelId.slice(0, 8)}`, kind: 'channel', href: hasDestination ? item.targetPath : undefined }
      : item.targetPath.startsWith('/spaces/')
        ? { label: 'Doc', kind: 'doc', href: item.targetPath }
        : item.targetPath.startsWith('/issues')
          ? { label: 'Task', kind: 'task', href: item.targetPath }
          : undefined

  const evidence: PulseEvidenceItem[] = []
  if (item.subtitle) {
    evidence.push({ label: item.subtitle })
  }
  if (hasDestination) {
    evidence.push({ label: item.targetPath, href: item.targetPath, mono: true })
  }

  const recommendedAction =
    kind === 'decision'
      ? 'Review evidence and approve or deny'
      : kind === 'todo'
        ? hasDestination
          ? 'Open source thread and reply or complete'
          : 'Review requested follow-up and mark done'
        : hasDestination
          ? 'Review update in context or mark read'
          : 'Mark read once reviewed'

  const scopeNotice =
    kind === 'decision'
      ? decisionScopeNotice({ title: item.title, body: item.subtitle })
      : undefined

  const resolution: PulseCard['resolution'] = opts.receipt
    ? {
        decision: opts.receipt.decision,
        by: opts.receipt.by,
        note: opts.receipt.note,
        at: opts.receipt.at,
        receiptId: opts.receipt.receiptId,
      }
    : item.read || item.resolved
      ? { decision: 'read', at: item.createdOn }
      : undefined

  return {
    id: cardId,
    kind,
    tab,
    title: item.title,
    summary: item.subtitle,
    agent: {
      name: matched?.name || item.agentHandle || 'Workspace',
      handle: matched?.handle || (item.agentHandle ? item.agentHandle.replace(/^@/, '') : undefined),
      bot: Boolean(matched?.bot),
      avatar: matched?.avatar || item.avatar,
    },
    org: orgName || item.space || 'Workspace',
    reference,
    evidence,
    recommendedAction,
    scopeNotice,
    createdAt: item.createdOn,
    read: Boolean(item.read || opts.receipt),
    attentionId: item.id,
    attention: item,
    targetPath: hasDestination ? item.targetPath : undefined,
    resolution,
  }
}

const KIND_PRIORITY: Record<PulseCardKind, number> = {
  decision: 0,
  todo: 1,
  read: 2,
}

/** Combine live handoffs + live attention notifications into a prioritized Pulse Inbox stream. */
export function buildPulseInbox(input: {
  handoffs: readonly HandoffRecord[]
  attention: readonly AttentionItem[]
  orgName: string
  roster: readonly RosterMember[]
  heldIds?: ReadonlySet<string>
  receipts?: ReadonlyMap<string, DecisionReceipt>
}): PulseCard[] {
  const cards: PulseCard[] = []
  for (const rec of input.handoffs) {
    const cardId = `handoff:${rec.id}`
    cards.push(
      classifyHandoffCard(rec, input.orgName, {
        heldIds: input.heldIds,
        receipt: input.receipts?.get(cardId),
      }),
    )
  }
  for (const att of input.attention) {
    if (att.archived) continue
    const cardId = `attention:${att.id}`
    cards.push(
      classifyAttentionCard(att, input.orgName, input.roster, {
        heldIds: input.heldIds,
        receipt: input.receipts?.get(cardId),
      }),
    )
  }
  return cards.sort((a, b) => {
    const pDiff = KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind]
    if (pDiff !== 0) return pDiff
    return b.createdAt - a.createdAt
  })
}

/**
 * Derive Home Pulse counters (`Needs you` / `Working` / `Completed`) with strict
 * loading & error honesty — never fabricates `0` while sources are still loading
 * or when a backend read failed.
 */
export function deriveHomePulseCounters(input: {
  boardStatus: BoardStatus
  issues: readonly Issue[]
  handoffs: readonly HandoffRecord[]
  attention: readonly AttentionItem[]
  executableTasks?: readonly ExecutableTaskRecord[]
  hydrating: boolean
  hydrateError?: string | null
  inboxError?: string | null
  heldIds?: ReadonlySet<string>
  receipts?: ReadonlyMap<string, DecisionReceipt>
}): HomePulseCounters {
  const execTasks = input.executableTasks ?? []
  const inboxErr = input.inboxError || input.hydrateError || null

  let needsYou: PulseCounterState
  if (input.boardStatus.phase === 'error' && inboxErr) {
    needsYou = { phase: 'error', message: `${input.boardStatus.message}; ${inboxErr}` }
  } else if (input.boardStatus.phase === 'error') {
    needsYou = { phase: 'error', message: input.boardStatus.message }
  } else if (inboxErr) {
    needsYou = { phase: 'error', message: inboxErr }
  } else if (input.boardStatus.phase === 'loading' || input.hydrating) {
    needsYou = { phase: 'loading' }
  } else {
    const cards = buildPulseInbox({
      handoffs: input.handoffs,
      attention: input.attention,
      orgName: '',
      roster: [],
      heldIds: input.heldIds,
      receipts: input.receipts,
    })
    needsYou = {
      phase: 'ready',
      count: cards.filter((c) => c.tab === 'needs-you').length,
    }
  }

  let working: PulseCounterState
  let completed: PulseCounterState
  if (input.boardStatus.phase === 'error') {
    working = { phase: 'error', message: input.boardStatus.message }
    completed = { phase: 'error', message: input.boardStatus.message }
  } else if (input.boardStatus.phase === 'loading') {
    working = { phase: 'loading' }
    completed = { phase: 'loading' }
  } else {
    const activeIssues = input.issues.filter((i) => i.status === 'progress' || i.status === 'todo').length
    const runningTasks = execTasks.filter((t) => t.state === 'running' || t.state === 'assigned').length
    working = { phase: 'ready', count: activeIssues + runningTasks }

    const doneIssues = input.issues.filter((i) => i.status === 'done').length
    const localApprovedHandoffs = input.handoffs.filter(
      (h) => !h.issueId && h.meta.approvalState === 'approved',
    ).length
    const doneExecTasks = execTasks.filter((t) => t.state === 'done').length
    completed = { phase: 'ready', count: doneIssues + localApprovedHandoffs + doneExecTasks }
  }

  return { needsYou, working, completed }
}

/**
 * In-flight idempotency guard for scoped Approve / Deny submissions.
 *
 * Prevents duplicate clicks / double-submissions on the same Decision card
 * across Home and Inbox, tracks live settlement receipts, and unlocks cleanly
 * on failure so an honest retry is always possible.
 */
export type DecisionSubmitResult =
  | { status: 'settled'; receipt: DecisionReceipt }
  | { status: 'duplicate'; inFlightAction: 'approve' | 'deny' }
  | { status: 'already_settled'; receipt: DecisionReceipt }
  | { status: 'error'; message: string }

export interface DecisionGuardSnapshot {
  inFlight: ReadonlyMap<string, 'approve' | 'deny'>
  receipts: ReadonlyMap<string, DecisionReceipt>
  errors: ReadonlyMap<string, string>
}

export interface DecisionGuard {
  submit: (input: {
    cardId: string
    action: 'approve' | 'deny'
    by: string
    scopeNotice: string
    note?: string
    now?: () => number
    execute: () => Promise<void>
  }) => Promise<DecisionSubmitResult>
  isLocked: (cardId: string) => boolean
  inFlightAction: (cardId: string) => 'approve' | 'deny' | null
  receiptFor: (cardId: string) => DecisionReceipt | undefined
  errorFor: (cardId: string) => string | undefined
  clearError: (cardId: string) => void
  snapshot: () => DecisionGuardSnapshot
  subscribe: (fn: () => void) => () => void
  reset: () => void
}

export function createDecisionGuard(): DecisionGuard {
  let inFlight = new Map<string, 'approve' | 'deny'>()
  let receipts = new Map<string, DecisionReceipt>()
  let errors = new Map<string, string>()
  let snap: DecisionGuardSnapshot = { inFlight, receipts, errors }
  let seq = 0
  const listeners = new Set<() => void>()

  const emit = () => {
    snap = {
      inFlight: new Map(inFlight),
      receipts: new Map(receipts),
      errors: new Map(errors),
    }
    for (const fn of listeners) fn()
  }

  return {
    async submit({ cardId, action, by, scopeNotice, note, now = () => Date.now(), execute }) {
      const existingAction = inFlight.get(cardId)
      if (existingAction) {
        return { status: 'duplicate', inFlightAction: existingAction }
      }
      const existingReceipt = receipts.get(cardId)
      if (existingReceipt) {
        return { status: 'already_settled', receipt: existingReceipt }
      }

      // Acquire lock synchronously before awaiting so rapid double-clicks never slip through.
      inFlight.set(cardId, action)
      errors.delete(cardId)
      emit()

      try {
        await execute()
        seq += 1
        const ts = now()
        const receipt: DecisionReceipt = {
          cardId,
          decision: action === 'approve' ? 'approved' : 'denied',
          scopeNotice,
          by: by.trim() || 'Reviewer',
          ...(note?.trim() ? { note: note.trim() } : {}),
          at: ts,
          receiptId: `rcpt-${ts.toString(36)}-${seq}`,
        }
        receipts.set(cardId, receipt)
        return { status: 'settled', receipt }
      } catch (err) {
        const message = err instanceof Error && err.message ? err.message : 'Decision could not be recorded.'
        errors.set(cardId, message)
        return { status: 'error', message }
      } finally {
        inFlight.delete(cardId)
        emit()
      }
    },
    isLocked: (cardId) => inFlight.has(cardId) || receipts.has(cardId),
    inFlightAction: (cardId) => inFlight.get(cardId) ?? null,
    receiptFor: (cardId) => receipts.get(cardId),
    errorFor: (cardId) => errors.get(cardId),
    clearError: (cardId) => {
      if (!errors.has(cardId)) return
      errors.delete(cardId)
      emit()
    },
    snapshot: () => snap,
    subscribe: (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    reset: () => {
      inFlight = new Map()
      receipts = new Map()
      errors = new Map()
      seq = 0
      emit()
    },
  }
}

export function formatRelativeTime(ts: number, now = Date.now()): string {
  if (!Number.isFinite(ts) || ts <= 0) return ''
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000))
  if (diffSec < 45) return 'just now'
  const mins = Math.floor(diffSec / 60)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days}d ago`
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function greetingForHour(hour: number, name?: string | null): string {
  const cleanName = name?.trim()
  const first = cleanName ? cleanName.split(/\s+/)[0] : ''
  const salutation = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  return first ? `${salutation}, ${first}` : salutation
}
