import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Issue, IssuePatch } from '../tracker/board/model.ts'
import { createHandoff, formatHandoff, parseHandoff } from './handoff.ts'
import {
  addHandoffRecord,
  approveHandoffRecord,
  getHandoffs,
  pendingApprovals,
  requestHandoffChanges,
  resetHandoffStore,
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
