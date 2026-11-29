import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Issue, IssuePatch } from '../tracker/board/model.ts'
import { handoffSource } from '../board.ts'
import { localBoardSource, resetLocalBoard } from '../workspace/board.ts'
import { createHandoff, formatHandoff, parseHandoff } from './handoff.ts'
import {
  addHandoffRecord,
  approveHandoffRecord,
  getHandoffs,
  pendingApprovals,
  requestHandoffChanges,
  resetHandoffStore,
  setHandoffSpace,
  submitHandoffDeliverable,
  syncBoardHandoffs,
} from './store.ts'

test('syncBoardHandoffs extracts board handoffs and persists Approval Inbox actions back to source.update', async () => {
  resetHandoffStore('space-1')
  const meta = createHandoff({
    owner: { id: 'bot-dev', name: 'Dev', kind: 'bot' },
    handedOffBy: 'Zach',
    approvalRequired: true,
    sourceRoomId: 'room-1',
    sourceRoomName: '#engineering',
    now: 1_000,
  })
  const issue: Issue = {
    id: 'iss-10',
    key: 'ENG-10',
    title: 'Ship mobile checkout flow',
    description: formatHandoff('Verify Apple Pay and receipt page', meta),
    status: 'progress',
    labels: ['Frontend', 'Handoff', 'Pending Approval'],
    people: [{ id: 'bot-dev', name: 'Dev', bot: true }],
    files: 0,
    replies: 0,
  }

  const patches: { id: string; patch: IssuePatch }[] = []
  syncBoardHandoffs([issue], {
    async update(id, patch) {
      patches.push({ id, patch })
    },
  })

  assert.equal(getHandoffs().length, 1)
  assert.equal(getHandoffs()[0]!.meta.approvalState, 'pending')

  await submitHandoffDeliverable('issue:iss-10', {
    summary: 'Verified mobile checkout flow on 375px viewport.',
    artifact: 'pr/mobile-checkout-412',
    completedBy: 'Dev',
    now: 2_000,
  })
  assert.equal(patches.length, 1)
  assert.equal(patches[0]!.patch.done, 0.75)
  assert.equal(parseHandoff(patches[0]!.patch.description).handoff?.deliverable?.artifact, 'pr/mobile-checkout-412')

  await approveHandoffRecord('issue:iss-10', {
    approvedBy: 'Zach',
    note: 'Looks solid.',
    now: 3_000,
  })
  assert.equal(patches.length, 2)
  assert.equal(patches[1]!.patch.status, 'done')
  assert.equal(patches[1]!.patch.done, 1)
  assert.equal(getHandoffs()[0]!.meta.approvalState, 'approved')
  assert.equal(getHandoffs()[0]!.meta.deliverable?.verified, true)
})

test('chat-originated local handoff supports request changes and sorts pending approvals first', async () => {
  resetHandoffStore('space-2')
  addHandoffRecord({
    id: 'chat:1',
    title: 'Prepare Zen 6 benchmark deck',
    body: 'Compare latency across zen6-flash and zen6-max.',
    status: 'progress',
    meta: createHandoff({
      owner: { id: 'bot-sci', name: 'Sci', kind: 'bot' },
      handedOffBy: 'Zach',
      approvalRequired: false,
      sourceRoomId: 'room-research',
      sourceRoomName: '#research',
      now: 2_000,
    }),
    updatedAt: 2_000,
  })
  addHandoffRecord({
    id: 'chat:2',
    title: 'Rotate staging webhook secret',
    body: 'Update KMS secret and verify 200 on healthcheck.',
    status: 'progress',
    meta: createHandoff({
      owner: { id: 'bot-opera', name: 'Opera', kind: 'bot' },
      handedOffBy: 'Zach',
      approvalRequired: true,
      sourceRoomId: 'room-ops',
      sourceRoomName: '#ops',
      now: 1_000,
    }),
    updatedAt: 1_000,
  })

  // Pending approval sorts ahead of newer non-pending handoff.
  assert.equal(getHandoffs()[0]!.id, 'chat:2')

  await requestHandoffChanges('chat:2', {
    reviewedBy: 'Zach',
    note: 'Include KMS audit log link.',
    now: 3_000,
  })
  const updated = getHandoffs().find((h) => h.id === 'chat:2')!
  assert.equal(updated.meta.approvalState, 'changes_requested')
  assert.equal(updated.meta.approvalNote, 'Include KMS audit log link.')
})

function pendingIssue(): Issue {
  const meta = createHandoff({
    owner: { id: 'bot-dev', name: 'Dev', kind: 'bot' },
    handedOffBy: 'Zach',
    approvalRequired: true,
    sourceRoomId: 'room-1',
    sourceRoomName: '#engineering',
    now: 1_000,
  })
  return {
    id: 'iss-20',
    key: 'ENG-20',
    title: 'Rotate billing webhook',
    description: formatHandoff('Rotate and verify', meta),
    status: 'progress',
    labels: ['Handoff', 'Pending Approval'],
    people: [{ id: 'bot-dev', name: 'Dev', bot: true }],
    files: 0,
    replies: 0,
  }
}

test('approve with a rejecting writer keeps the record pending and rejects', async () => {
  resetHandoffStore('space-reject')
  syncBoardHandoffs([pendingIssue()], {
    async update() {
      throw new Error('transactor: 503')
    },
  })
  const before = structuredClone(getHandoffs())
  assert.equal(pendingApprovals(getHandoffs()).length, 1)

  await assert.rejects(approveHandoffRecord('issue:iss-20', { approvedBy: 'Zach', now: 5_000 }), /transactor: 503/)

  assert.deepEqual(getHandoffs(), before)
  assert.equal(pendingApprovals(getHandoffs()).length, 1)
})

test('issue-backed approve with no writer registered refuses and stays pending', async () => {
  resetHandoffStore('space-nowriter')
  syncBoardHandoffs([pendingIssue()])
  const before = structuredClone(getHandoffs())

  await assert.rejects(approveHandoffRecord('issue:iss-20', { approvedBy: 'Zach', now: 5_000 }), /not connected/)

  assert.deepEqual(getHandoffs(), before)
  assert.equal(pendingApprovals(getHandoffs()).length, 1)
})

test('approve leaves the pending queue only once the write has landed', async () => {
  resetHandoffStore('space-ok')
  const patches: { id: string; patch: IssuePatch }[] = []
  let land!: () => void
  syncBoardHandoffs([pendingIssue()], {
    update(id, patch) {
      patches.push({ id, patch })
      return new Promise<void>((resolve) => {
        land = resolve
      })
    },
  })

  const done = approveHandoffRecord('issue:iss-20', { approvedBy: 'Zach', now: 5_000 })
  // In flight: the server has not said yes, so the queue has not moved.
  assert.equal(pendingApprovals(getHandoffs()).length, 1)
  land()
  const rec = await done

  assert.equal(rec?.meta.approvalState, 'approved')
  assert.equal(pendingApprovals(getHandoffs()).length, 0)
  assert.equal(patches.length, 1)
  assert.equal(patches[0]!.id, 'iss-20')
  assert.equal(patches[0]!.patch.status, 'done')
  assert.equal(patches[0]!.patch.done, 1)
  assert.equal(parseHandoff(patches[0]!.patch.description).handoff?.approvalState, 'approved')
})

/** A writer whose writes are held open until the test lets them land. */
const heldWriter = () => {
  const calls: { id: string; patch: IssuePatch }[] = []
  const gates: Array<() => void> = []
  return {
    calls,
    land: () => gates.shift()?.(),
    source: {
      update(id: string, patch: IssuePatch) {
        calls.push({ id, patch })
        return new Promise<void>((resolve) => gates.push(resolve))
      },
    },
  }
}

test('a chat handoff added after its issue is already on the board is not a second pending entry', () => {
  resetHandoffStore('space-dup')
  const issue = pendingIssue()
  syncBoardHandoffs([issue], heldWriter().source)
  addHandoffRecord({
    id: 'chat:room-1:1',
    issueId: issue.id,
    title: issue.title,
    body: 'Rotate and verify',
    status: 'progress',
    meta: parseHandoff(issue.description).handoff!,
    updatedAt: 1_000,
  })
  assert.deepEqual(
    pendingApprovals(getHandoffs()).map((h) => h.id),
    ['issue:iss-20'],
  )
})

test('a second transition on a handoff being saved is refused, and only one write is sent', async () => {
  resetHandoffStore('space-inflight')
  const w = heldWriter()
  syncBoardHandoffs([pendingIssue()], w.source)
  const first = approveHandoffRecord('issue:iss-20', { approvedBy: 'Zach', now: 5_000 })
  const second = requestHandoffChanges('issue:iss-20', { reviewedBy: 'Zach', note: 'wait', now: 5_001 })
  second.catch(() => {})
  w.land()
  w.land()
  await first
  await assert.rejects(second, /already being saved/)
  assert.equal(w.calls.length, 1)
  assert.equal(pendingApprovals(getHandoffs()).length, 0)
})

test('a write that lands after the space changed does not commit into the new space', async () => {
  resetHandoffStore('space-a')
  const w = heldWriter()
  syncBoardHandoffs([pendingIssue()], w.source)
  const done = approveHandoffRecord('issue:iss-20', { approvedBy: 'Zach', now: 5_000 })
  setHandoffSpace('space-b')
  w.land()
  await done
  assert.deepEqual(getHandoffs(), [], 'space-b never held this handoff')
})

test('the commit merges onto the record as it is now, and later writes start from the patched issue', async () => {
  resetHandoffStore('space-merge')
  const w = heldWriter()
  const issue = pendingIssue()
  syncBoardHandoffs([issue], w.source)
  const done = submitHandoffDeliverable('issue:iss-20', { summary: 'Rotated', completedBy: 'Dev', now: 4_000 })
  // A board revision renames the issue while the write is out.
  syncBoardHandoffs([{ ...issue, title: 'Rotate billing webhook (prod)' }], w.source)
  w.land()
  await done
  const rec = getHandoffs().find((h) => h.id === 'issue:iss-20')!
  assert.equal(rec.title, 'Rotate billing webhook (prod)', 'the rename is not undone by the commit')
  assert.equal(rec.meta.deliverable?.summary, 'Rotated')

  const next = approveHandoffRecord('issue:iss-20', { approvedBy: 'Zach', now: 5_000 })
  w.land()
  await next
  assert.equal(
    parseHandoff(w.calls[1]!.patch.description).handoff?.deliverable?.summary,
    'Rotated',
    'the second write keeps what the first one saved',
  )
})

test('a transition on a handoff that is not in the store rejects', async () => {
  resetHandoffStore('space-missing')
  await assert.rejects(approveHandoffRecord('issue:nope', { approvedBy: 'Zach' }), /no longer in the approval inbox/)
})

test('in guest mode the one registrar picks the local board, and approving writes there and clears pending', async () => {
  resetHandoffStore('space-guest')
  resetLocalBoard()
  const source = handoffSource(null, true)
  assert.equal(source, localBoardSource)
  const meta = parseHandoff(pendingIssue().description).handoff!
  const id = await source!.add!('progress', 'Rotate billing webhook', { description: formatHandoff('Rotate', meta) })
  const stop = source!.watch((issues) => syncBoardHandoffs(issues, source), () => {})
  assert.equal(pendingApprovals(getHandoffs()).length, 1)
  await approveHandoffRecord(`issue:${id}`, { approvedBy: 'Zach', now: 5_000 })
  assert.equal(pendingApprovals(getHandoffs()).length, 0)
  let onBoard: string | undefined
  source!.watch((issues) => (onBoard = issues.find((i) => i.id === id)?.status), () => {})()
  assert.equal(onBoard, 'done', 'the write reached the board the guest is looking at')
  stop()
})

test('an unrelated board issue with the same title and owner does not hide a local chat handoff', () => {
  resetHandoffStore('space-same-title')
  const issue = pendingIssue()
  syncBoardHandoffs([issue], heldWriter().source)
  addHandoffRecord({
    id: 'chat:room-9:1',
    title: issue.title,
    body: 'A different job that happens to share a title',
    status: 'progress',
    meta: parseHandoff(issue.description).handoff!,
    updatedAt: 2_000,
  })
  assert.deepEqual(pendingApprovals(getHandoffs()).map((h) => h.id).sort(), ['chat:room-9:1', 'issue:iss-20'])
})

test('a write that outlives a space switch A to B to A commits nothing and stores nothing', async () => {
  const stored: string[] = []
  const g = globalThis as { window?: unknown }
  g.window = { localStorage: { getItem: () => null, setItem: (k: string) => stored.push(k) } }
  try {
    resetHandoffStore('space-a')
    const w = heldWriter()
    syncBoardHandoffs([pendingIssue()], w.source)
    const done = approveHandoffRecord('issue:iss-20', { approvedBy: 'Zach', now: 5_000 })
    setHandoffSpace('space-b')
    setHandoffSpace('space-a')
    stored.length = 0
    w.land()
    await done
    assert.deepEqual(getHandoffs(), [], 'the reopened space-a has not synced this issue; the old write must not plant it')
    assert.deepEqual(stored, [])
  } finally {
    delete g.window
  }
})
