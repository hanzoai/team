/**
 * Reactive workspace store for Team Handoffs & Approvals.
 *
 * Bridges three surfaces cleanly without circular imports:
 *   - Tracker (`IssueDrawer` / `Board` / `Serve`): pushes live issues containing
 *     structured handoff metadata + registers the live `Source` so approving an
 *     issue from the Approval Inbox persists directly via `source.update(...)`.
 *   - Chat (`Composer` / `Chat` / `Run`): creates handoffs to teammates or `@bot`
 *     (and also opens a tracker issue when a project is selected) so ownership
 *     and approval state are immediately visible in the room and Approval Inbox.
 *   - Approval Inbox (`Inbox`): displays pending approvals, lets reviewers
 *     Approve or Request changes, record deliverables, and see the resulting
 *     deliverable.
 */
import { useSyncExternalStore } from 'react'

import type { Issue, IssuePatch, Source } from '../tracker/board/model.ts'
import {
  approveHandoff,
  handoffFromIssue,
  issueHandoffPatch,
  requestChanges,
  submitDeliverable,
  type HandoffMeta,
  type HandoffRecord,
  type NotPosted,
} from './handoff.ts'

type Listener = () => void

const listeners = new Set<Listener>()
let activeSpace = 'default'
let issueRecords = new Map<string, HandoffRecord>()
let localRecords = new Map<string, HandoffRecord>()
let issueById = new Map<string, Issue>()
let boardUpdater: ((id: string, patch: IssuePatch) => Promise<void>) | null = null
let snapshot: HandoffRecord[] = []
/** Bumped on every space switch or reset: a write that outlives it commits nowhere. */
let generation = 0

const STORAGE_PREFIX = 'hanzo.team.handoffs.v1:'

function storageKey(space: string): string {
  return `${STORAGE_PREFIX}${space || 'default'}`
}

function readLocal(space: string): Map<string, HandoffRecord> {
  const out = new Map<string, HandoffRecord>()
  if (typeof window === 'undefined' || !window.localStorage) return out
  try {
    const raw = window.localStorage.getItem(storageKey(space))
    if (!raw) return out
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return out
    for (const item of parsed) {
      if (item && typeof item === 'object' && typeof (item as HandoffRecord).id === 'string') {
        const rec = item as HandoffRecord
        if (rec.meta?.owner?.id && rec.meta?.owner?.name) out.set(rec.id, rec)
      }
    }
  } catch {
    // Ignore corrupt local cache
  }
  return out
}

function writeLocal(space: string, records: Map<string, HandoffRecord>): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(storageKey(space), JSON.stringify([...records.values()]))
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Handoffs whose `@owner` message did not post, by the issue they filed (or the
 * record, with no issue). Kept apart from the records so it survives the
 * board's copy replacing the chat's, and in this browser so it survives a
 * reload: the unsent message is never lost and never sent twice.
 */
let unsent = new Map<string, NotPosted>()
const UNSENT_PREFIX = 'hanzo.team.handoffs.unsent.v1:'
const unsentKey = (r: Pick<HandoffRecord, 'id' | 'issueId'>): string => r.issueId ?? r.id

function readUnsent(space: string): Map<string, NotPosted> {
  if (typeof window === 'undefined' || !window.localStorage) return new Map()
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(`${UNSENT_PREFIX}${space || 'default'}`) ?? '[]')
    if (!Array.isArray(raw)) return new Map()
    return new Map(
      raw.filter(
        (e): e is [string, NotPosted] =>
          Array.isArray(e) && typeof e[0] === 'string' && typeof e[1]?.roomId === 'string' && typeof e[1]?.text === 'string',
      ),
    )
  } catch {
    return new Map()
  }
}

function writeUnsent(): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(`${UNSENT_PREFIX}${activeSpace || 'default'}`, JSON.stringify([...unsent.entries()]))
  } catch {
    // Ignore storage quota errors
  }
}

function rebuild(): void {
  const merged = new Map<string, HandoffRecord>()
  for (const [k, v] of localRecords) merged.set(k, v)
  // Live board issues win for any matching issueId.
  for (const [k, v] of issueRecords) {
    merged.set(k, v)
  }
  for (const [k, v] of merged) {
    const held = unsent.get(unsentKey(v))
    if (held) merged.set(k, { ...v, notPosted: held })
  }
  snapshot = [...merged.values()].sort((a, b) => {
    const aPending = a.meta.approvalState === 'pending' ? 1 : 0
    const bPending = b.meta.approvalState === 'pending' ? 1 : 0
    if (aPending !== bPending) return bPending - aPending
    return b.updatedAt - a.updatedAt
  })
  for (const fn of listeners) fn()
}

export function subscribeHandoffs(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function getHandoffs(): HandoffRecord[] {
  return snapshot
}

/** Switch active workspace scope (loads cached chat-originated handoffs for that space). */
export function setHandoffSpace(space: string): void {
  const next = space || 'default'
  if (next === activeSpace && (localRecords.size > 0 || issueRecords.size > 0)) return
  activeSpace = next
  generation++
  issueRecords = new Map()
  issueById = new Map()
  boardUpdater = null
  localRecords = readLocal(activeSpace)
  unsent = readUnsent(activeSpace)
  rebuild()
}

/** Reset store state (primarily for deterministic unit tests). */
export function resetHandoffStore(space = 'default'): void {
  activeSpace = space
  generation++
  issueRecords = new Map()
  localRecords = new Map()
  unsent = new Map()
  issueById = new Map()
  boardUpdater = null
  snapshot = []
  for (const fn of listeners) fn()
}

/** Sync live tracker issues into the handoff store and register the board's `update` writer. */
export function syncBoardHandoffs(issues: readonly Issue[], source?: Pick<Source, 'update'> | null): void {
  issueById = new Map(issues.map((i) => [i.id, i]))
  if (source?.update) {
    boardUpdater = (id, patch) => source.update!(id, patch)
  }
  const next = new Map<string, HandoffRecord>()
  for (const issue of issues) {
    const rec = handoffFromIssue(issue)
    if (rec) next.set(rec.id, rec)
  }
  issueRecords = next
  // Drop any local copy that has now materialized as a real board issue.
  let pruned = false
  for (const [localId, localRec] of localRecords) {
    if (shadowed(localRec)) {
      localRecords.delete(localId)
      pruned = true
    }
  }
  if (pruned) writeLocal(activeSpace, localRecords)
  rebuild()
}

/**
 * Whether a local (chat-originated) record is already on the board as the issue
 * it names. A record that names no issue is never shadowed.
 * A shadowed copy is never kept: two entries for one handoff is two pending
 * approvals, and approving the copy writes nothing.
 */
function shadowed(local: HandoffRecord): boolean {
  return Boolean(local.issueId && issueRecords.has(`issue:${local.issueId}`))
}

/** Record a newly created handoff (e.g. from Chat) immediately so Inbox & room header update. */
export function addHandoffRecord(record: HandoffRecord): void {
  // The board's revision can arrive before the caller gets here.
  if (shadowed(record)) return
  localRecords.set(record.id, record)
  writeLocal(activeSpace, localRecords)
  rebuild()
}

/** Note that a handoff's `@owner` message did not post (its issue exists). */
export function markNotPosted(record: Pick<HandoffRecord, 'id' | 'issueId'>, notPosted: NotPosted): void {
  unsent.set(unsentKey(record), notPosted)
  writeUnsent()
  rebuild()
}

/** Sends in flight, by unsent key: a second press while one is out does nothing. */
const resending = new Set<string>()

/**
 * Send again: post the handoff's unsent message, once. Files nothing; on
 * success the record is no longer marked. A refusal leaves it marked.
 */
export async function resendHandoffPost(
  record: Pick<HandoffRecord, 'id' | 'issueId'>,
  post: (roomId: string, text: string) => Promise<boolean>,
): Promise<void> {
  const key = unsentKey(record)
  const held = unsent.get(key)
  if (!held || resending.has(key)) return
  resending.add(key)
  try {
    if (!(await post(held.roomId, held.text))) throw new Error("The message still didn't post. Try Send again.")
    unsent.delete(key)
    writeUnsent()
    rebuild()
  } finally {
    resending.delete(key)
  }
}

/** Transitions being saved, by record id: one at a time per handoff. */
const inFlight = new Set<string>()

async function applyTransition(id: string, mutate: (meta: HandoffMeta) => HandoffMeta): Promise<HandoffRecord> {
  if (inFlight.has(id)) throw new Error('This handoff is already being saved. Wait for that to finish.')
  inFlight.add(id)
  try {
    return await transition(id, mutate)
  } finally {
    inFlight.delete(id)
  }
}

const resolved = (record: HandoffRecord, meta: HandoffMeta): HandoffRecord => ({
  ...record,
  status: meta.approvalState === 'approved' ? 'done' : 'progress',
  meta,
  updatedAt: Math.max(record.updatedAt, meta.handedOffAt, meta.deliverable?.completedAt ?? 0, meta.approvedAt ?? 0),
})

async function transition(id: string, mutate: (meta: HandoffMeta) => HandoffMeta): Promise<HandoffRecord> {
  const existing = issueRecords.get(id) ?? localRecords.get(id)
  if (!existing) throw new Error('This handoff is no longer in the approval inbox.')
  const nextMeta = mutate(existing.meta)

  if (existing.issueId) {
    // Persist, then commit: the tracker issue is the record of truth, so the
    // store only moves once the write has landed. A rejected write leaves the
    // record exactly as it was and the error reaches the caller.
    const name = existing.issueKey ?? 'this handoff'
    const write = boardUpdater
    if (!write) throw new Error(`Cannot save ${name}: the tracker is not connected.`)
    const issue = issueById.get(existing.issueId)
    if (!issue) throw new Error(`Cannot save ${name}: it is not on the live board yet.`)
    const born = generation
    const patch = issueHandoffPatch(issue, nextMeta)
    await write(issue.id, patch)
    // The space changed under the write: what landed belongs to a store that is gone.
    if (generation !== born) return resolved(existing, nextMeta)
    const live = issueById.get(issue.id) ?? issue
    issueById.set(issue.id, {
      ...live,
      description: patch.description ?? live.description,
      status: patch.status ?? live.status,
      labels: patch.labels ?? live.labels,
      done: patch.done ?? live.done,
    })
    const held = issueRecords.has(id) ? issueRecords : localRecords
    const committed = resolved(held.get(id) ?? existing, nextMeta)
    held.set(id, committed)
    if (held === localRecords) writeLocal(activeSpace, localRecords)
    rebuild()
    return committed
  }

  const updated = resolved(existing, nextMeta)
  localRecords.set(id, updated)
  writeLocal(activeSpace, localRecords)
  rebuild()
  return updated
}

/** Attach/submit a deliverable on a handoff record (persists to Tracker issue if linked). */
export function submitHandoffDeliverable(
  id: string,
  input: { summary: string; artifact?: string; completedBy?: string; now?: number },
): Promise<HandoffRecord> {
  return applyTransition(id, (meta) => submitDeliverable(meta, input))
}

/** Approve a pending handoff from the Approval Inbox or Issue Drawer. */
export function approveHandoffRecord(
  id: string,
  input: { approvedBy: string; note?: string; now?: number },
): Promise<HandoffRecord> {
  return applyTransition(id, (meta) => approveHandoff(meta, input))
}

/** Request changes on a pending handoff from the Approval Inbox or Issue Drawer. */
export function requestHandoffChanges(
  id: string,
  input: { reviewedBy: string; note: string; now?: number },
): Promise<HandoffRecord> {
  return applyTransition(id, (meta) => requestChanges(meta, input))
}

/** React hook returning every handoff in the active space (pending approvals first). */
export function useHandoffs(): HandoffRecord[] {
  return useSyncExternalStore(subscribeHandoffs, getHandoffs, getHandoffs)
}

/** The pending-approval queue: the one derivation behind every pending count. */
export function pendingApprovals(records: readonly HandoffRecord[]): HandoffRecord[] {
  return records.filter((h) => h.meta.approvalState === 'pending')
}

/** React hook returning only handoffs currently awaiting approval. */
export function usePendingApprovals(): HandoffRecord[] {
  return pendingApprovals(useHandoffs())
}

/** React hook returning handoffs linked to a specific Chat room. */
export function useRoomHandoffs(roomId: string | null | undefined): HandoffRecord[] {
  const all = useHandoffs()
  if (!roomId) return []
  return all.filter((h) => h.meta.sourceRoomId === roomId)
}

/**
 * Whether the board behind the handoffs has been read: still reading, read, or
 * refused (with the reason). A queue of zero means "nothing waiting" only once
 * it is `ready`; before that, zero is "not known yet".
 */
export type BoardStatus = { phase: 'loading' } | { phase: 'ready' } | { phase: 'error'; message: string }

/** The board as the one board subscription last read it: its status and its issues. */
export type BoardView = { status: BoardStatus; issues: readonly Issue[]; attempt: number }

let boardView: BoardView = { status: { phase: 'loading' }, issues: [], attempt: 0 }
const boardListeners = new Set<Listener>()

const publishBoard = (next: BoardView): void => {
  boardView = next
  for (const fn of boardListeners) fn()
}

/** Set by the one board subscription (Serve's HandoffsBridge) while it reads or when it is refused. */
export function setBoardStatus(status: BoardStatus): void {
  publishBoard({ ...boardView, status, issues: status.phase === 'ready' ? boardView.issues : [] })
}

/** The issues that subscription read, published as `ready` so nothing opens a second one to show them. */
export function publishBoardIssues(issues: readonly Issue[]): void {
  publishBoard({ ...boardView, status: { phase: 'ready' }, issues })
}

/** Ask the subscription to read the board again (after a refusal). */
export function retryBoard(): void {
  publishBoard({ status: { phase: 'loading' }, issues: [], attempt: boardView.attempt + 1 })
}

export function getBoardView(): BoardView {
  return boardView
}

function subscribeBoard(fn: Listener): () => void {
  boardListeners.add(fn)
  return () => boardListeners.delete(fn)
}

/** React hook: the board's status and issues, from the one subscription. */
export function useBoardView(): BoardView {
  return useSyncExternalStore(subscribeBoard, getBoardView, getBoardView)
}
