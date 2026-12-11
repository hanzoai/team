import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { createHandoff, type HandoffRecord } from '../handoff/handoff.ts'
import type { ExecutableTaskRecord } from '../tasks/executable.ts'
import type { Issue } from '../tracker/board/model.ts'
import { titleFor } from '../title.ts'
import type { AttentionItem, RosterMember } from '../workspace/seed.ts'
import {
  buildPulseInbox,
  classifyAttentionCard,
  classifyAttentionKind,
  classifyHandoffCard,
  createDecisionGuard,
  decisionScopeNotice,
  deriveHomePulseCounters,
  greetingForHour,
  isMobileViewport,
  resolveInboxTab,
} from './pulse.ts'

const ROSTER: readonly RosterMember[] = [
  {
    id: 'bot-dev',
    handle: 'dev',
    name: 'Dev Agent',
    shortName: 'Dev',
    bot: true,
    activity: 'Building sandbox PRs',
    presence: 'online',
  },
  {
    id: 'u-alex',
    handle: 'alex',
    name: 'Alex Rivera',
    shortName: 'Alex',
    bot: false,
    activity: 'In #engineering',
    presence: 'online',
  },
]

function makeHandoff(overrides: Partial<HandoffRecord> & { approvalState?: HandoffRecord['meta']['approvalState']; approvalRequired?: boolean; approvalNote?: string; deliverableSummary?: string; deliverableArtifact?: string } = {}): HandoffRecord {
  const meta = createHandoff({
    owner: { id: 'bot-dev', name: 'dev', kind: 'bot' },
    handedOffBy: 'Alex',
    approvalRequired: overrides.approvalRequired ?? true,
    sourceRoomId: 'room-eng',
    sourceRoomName: '#engineering',
    now: 1_000,
  })
  if (overrides.approvalState) meta.approvalState = overrides.approvalState
  if (overrides.approvalNote) meta.approvalNote = overrides.approvalNote
  if (overrides.deliverableSummary) {
    meta.deliverable = {
      version: 1,
      summary: overrides.deliverableSummary,
      artifact: overrides.deliverableArtifact,
      completedBy: '@dev',
      completedAt: 2_000,
      verified: overrides.approvalState === 'approved',
    }
  }
  return {
    id: overrides.id ?? 'issue:iss-1',
    issueId: 'issueId' in overrides ? overrides.issueId : 'iss-1',
    issueKey: 'issueKey' in overrides ? overrides.issueKey : 'ENG-42',
    title: overrides.title ?? 'Run sandbox Factory build for checkout service',
    body: overrides.body ?? 'Verify integration tests before preview link.',
    status: overrides.status ?? 'progress',
    meta,
    updatedAt: overrides.updatedAt ?? 2_000,
  }
}

function makeAttention(overrides: Partial<AttentionItem> = {}): AttentionItem {
  return {
    id: overrides.id ?? 'att-1',
    space: overrides.space ?? 'hanzo',
    reason: overrides.reason ?? 'mention',
    agentHandle: overrides.agentHandle ?? 'dev',
    badgeText: overrides.badgeText ?? 'D',
    title: overrides.title ?? '@dev mentioned you in #engineering',
    subtitle: overrides.subtitle ?? 'Can you confirm the API schema change?',
    targetPath: overrides.targetPath ?? '/chat/room-eng?msg=m-1',
    channelId: overrides.channelId ?? 'room-eng',
    createdOn: overrides.createdOn ?? 3_000,
    read: overrides.read ?? false,
    archived: overrides.archived ?? false,
    resolved: overrides.resolved ?? false,
  }
}

test('classifyAttentionKind and buildPulseInbox classify Decision, To-do, and Read cards accurately', () => {
  assert.equal(classifyAttentionKind({ reason: 'approval', title: 'Approve spend', subtitle: '' }), 'decision')
  assert.equal(classifyAttentionKind({ reason: 'mention', title: 'Need sign-off on sandbox build', subtitle: '' }), 'decision')
  assert.equal(classifyAttentionKind({ reason: 'mention', title: 'Review PR notes', subtitle: 'Please check' }), 'todo')
  assert.equal(classifyAttentionKind({ reason: 'dm', title: 'Quick question', subtitle: 'Got a minute?' }), 'todo')
  assert.equal(classifyAttentionKind({ reason: 'reply', title: 'Replied in #general', subtitle: 'All tests green.' }), 'read')

  const pendingDecision = makeHandoff({
    id: 'issue:iss-1',
    title: 'Run sandbox Factory build for checkout',
    deliverableSummary: '[run-77] Built container image & ran smoke tests',
    deliverableArtifact: 'https://hanzo.app/runs/run-77',
    updatedAt: 1_500,
  })
  const heldRevision = makeHandoff({
    id: 'issue:iss-2',
    issueKey: 'ENG-43',
    title: 'Update IAM callback allowlist',
    approvalState: 'changes_requested',
    approvalNote: 'Please add staging host.',
    updatedAt: 1_800,
  })
  const approvedDecision = makeHandoff({
    id: 'issue:iss-3',
    issueKey: 'ENG-44',
    title: 'Rotate webhook secret',
    approvalState: 'approved',
    updatedAt: 1_900,
  })
  const deniedDecision = makeHandoff({
    id: 'issue:iss-4',
    issueKey: 'ENG-45',
    title: 'Promote experimental model',
    approvalState: 'changes_requested',
    approvalNote: 'Denied: wait for benchmark pass.',
    updatedAt: 1_950,
  })

  const todoAtt = makeAttention({ id: 'att-todo', reason: 'mention', title: 'Check migration script', createdOn: 4_000 })
  const readAtt = makeAttention({ id: 'att-read', reason: 'reply', title: 'Daily digest posted', subtitle: 'All checks passed.', createdOn: 5_000 })
  const alreadyReadAtt = makeAttention({ id: 'att-done', reason: 'reply', title: 'Old reply', read: true, createdOn: 1_000 })

  const cards = buildPulseInbox({
    handoffs: [pendingDecision, heldRevision, approvedDecision, deniedDecision],
    attention: [todoAtt, readAtt, alreadyReadAtt],
    orgName: 'Hanzo',
    roster: ROSTER,
  })

  // Needs you cards prioritize Decision -> To-do -> Read
  const needsYou = cards.filter((c) => c.tab === 'needs-you')
  assert.deepEqual(
    needsYou.map((c) => [c.id, c.kind]),
    [
      ['handoff:issue:iss-1', 'decision'],
      ['attention:att-todo', 'todo'],
      ['attention:att-read', 'read'],
    ],
  )

  const decCard = needsYou[0]!
  assert.equal(decCard.org, 'Hanzo')
  assert.equal(decCard.agent.bot, true)
  assert.equal(decCard.agent.handle, 'dev')
  assert.equal(decCard.reference?.kind, 'run')
  assert.equal(decCard.reference?.label, 'run-77')
  assert.equal(
    decCard.scopeNotice,
    'Authorizes one sandbox Factory build — not a production deployment',
  )
  assert.ok(decCard.evidence.some((e) => e.href === 'https://hanzo.app/runs/run-77'))

  // Held contains changes_requested (non-denied) handoff
  const held = cards.filter((c) => c.tab === 'held')
  assert.deepEqual(held.map((c) => c.id), ['handoff:issue:iss-2'])

  // Answered contains approved, denied, and already-read cards
  const answeredIds = cards.filter((c) => c.tab === 'answered').map((c) => c.id).sort()
  assert.deepEqual(answeredIds, [
    'attention:att-done',
    'handoff:issue:iss-3',
    'handoff:issue:iss-4',
  ])

  // User holding a needs-you attention card moves it to Held cleanly
  const heldCard = classifyAttentionCard(todoAtt, 'Hanzo', ROSTER, {
    heldIds: new Set(['attention:att-todo']),
  })
  assert.equal(heldCard.tab, 'held')

  // Non-approval handoff classifies as To-do (held until completion)
  const nonApprovalTodo = classifyHandoffCard(
    makeHandoff({ id: 'chat:no-gate', approvalRequired: false, approvalState: 'none' }),
    'Hanzo',
  )
  assert.equal(nonApprovalTodo.kind, 'todo')
  assert.equal(nonApprovalTodo.tab, 'held')

  // Scope notices reflect action risk honestly
  assert.equal(
    decisionScopeNotice({ title: 'Sandbox Factory build' }),
    'Authorizes one sandbox Factory build — not a production deployment',
  )
  assert.match(decisionScopeNotice({ title: 'Production release v2' }), /single scoped release step/i)
  assert.match(decisionScopeNotice({ title: 'Grant dataset export' }), /does not grant standing permissions/i)
})

test('createDecisionGuard enforces in-flight idempotency lock so duplicate Approve/Deny clicks never double-submit', async () => {
  const guard = createDecisionGuard()
  let executions = 0
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })

  const firstPromise = guard.submit({
    cardId: 'handoff:issue:iss-1',
    action: 'approve',
    by: 'Zach',
    scopeNotice: 'Authorizes one sandbox Factory build — not a production deployment',
    now: () => 10_000,
    execute: async () => {
      executions += 1
      await gate
    },
  })

  assert.equal(guard.isLocked('handoff:issue:iss-1'), true)
  assert.equal(guard.inFlightAction('handoff:issue:iss-1'), 'approve')

  // Rapid duplicate Approve AND conflicting Deny while first request is still in-flight
  const dupApprove = await guard.submit({
    cardId: 'handoff:issue:iss-1',
    action: 'approve',
    by: 'Zach',
    scopeNotice: 'Authorizes one sandbox Factory build — not a production deployment',
    execute: async () => {
      executions += 1
    },
  })
  const dupDeny = await guard.submit({
    cardId: 'handoff:issue:iss-1',
    action: 'deny',
    by: 'Zach',
    scopeNotice: 'Authorizes one sandbox Factory build — not a production deployment',
    execute: async () => {
      executions += 1
    },
  })

  assert.deepEqual(dupApprove, { status: 'duplicate', inFlightAction: 'approve' })
  assert.deepEqual(dupDeny, { status: 'duplicate', inFlightAction: 'approve' })
  assert.equal(executions, 1, 'executor must run strictly once while in-flight')

  release()
  const settled = await firstPromise
  assert.equal(settled.status, 'settled')
  if (settled.status === 'settled') {
    assert.equal(settled.receipt.decision, 'approved')
    assert.equal(settled.receipt.by, 'Zach')
    assert.ok(settled.receipt.receiptId.startsWith('rcpt-'))
  }

  // After settlement, further clicks are deduplicated as already_settled
  const after = await guard.submit({
    cardId: 'handoff:issue:iss-1',
    action: 'approve',
    by: 'Zach',
    scopeNotice: 'Authorizes one sandbox Factory build — not a production deployment',
    execute: async () => {
      executions += 1
    },
  })
  assert.equal(after.status, 'already_settled')
  assert.equal(executions, 1, 'executor must never re-run after settlement')

  // Failure unlocks cleanly so a legitimate retry succeeds
  let retryAttempts = 0
  const failed = await guard.submit({
    cardId: 'handoff:issue:iss-99',
    action: 'deny',
    by: 'Zach',
    scopeNotice: 'Scoped test',
    execute: async () => {
      retryAttempts += 1
      throw new Error('503 upstream unavailable')
    },
  })
  assert.deepEqual(failed, { status: 'error', message: '503 upstream unavailable' })
  assert.equal(guard.isLocked('handoff:issue:iss-99'), false, 'failed submit must release lock for retry')
  assert.equal(guard.errorFor('handoff:issue:iss-99'), '503 upstream unavailable')

  const retried = await guard.submit({
    cardId: 'handoff:issue:iss-99',
    action: 'deny',
    by: 'Zach',
    scopeNotice: 'Scoped test',
    note: 'Not ready',
    execute: async () => {
      retryAttempts += 1
    },
  })
  assert.equal(retried.status, 'settled')
  assert.equal(retryAttempts, 2)
  assert.equal(guard.errorFor('handoff:issue:iss-99'), undefined)
})

test('resolveInboxTab syncs URL tabs and defaults mobile to Needs you', () => {
  assert.equal(isMobileViewport(390), true)
  assert.equal(isMobileViewport(1440), false)

  // Default landing (desktop & mobile) -> needs-you
  assert.equal(resolveInboxTab(new URLSearchParams('')), 'needs-you')
  assert.equal(resolveInboxTab(new URLSearchParams(''), { isMobile: true }), 'needs-you')

  // Explicit URL tabs sync on both desktop and mobile
  assert.equal(resolveInboxTab(new URLSearchParams('tab=held'), { isMobile: true }), 'held')
  assert.equal(resolveInboxTab(new URLSearchParams('tab=answered'), { isMobile: false }), 'answered')
  assert.equal(resolveInboxTab(new URLSearchParams('tab=needs-you'), { isMobile: true }), 'needs-you')

  // Legacy ?view=approvals honored on desktop, defaults to Needs you on mobile
  assert.equal(resolveInboxTab(new URLSearchParams('view=approvals'), { isMobile: false }), 'approvals')
  assert.equal(resolveInboxTab(new URLSearchParams('view=approvals'), { isMobile: true }), 'needs-you')

  // Unknown or legacy filter values normalize safely to needs-you
  assert.equal(resolveInboxTab(new URLSearchParams('tab=bogus'), { isMobile: true }), 'needs-you')
  assert.equal(resolveInboxTab(new URLSearchParams('view=mention'), { isMobile: false }), 'needs-you')
})

test('deriveHomePulseCounters enforces honest loading/error states and computes live Needs you / Working / Completed counts', () => {
  // 1. Loading state: NEVER reports a fake 0
  const loading = deriveHomePulseCounters({
    boardStatus: { phase: 'loading' },
    issues: [],
    handoffs: [],
    attention: [],
    hydrating: true,
  })
  assert.equal(loading.needsYou.phase, 'loading')
  assert.equal(loading.working.phase, 'loading')
  assert.equal(loading.completed.phase, 'loading')

  // 2. Partial loading (board ready, inbox still hydrating): needsYou stays loading
  const partialLoading = deriveHomePulseCounters({
    boardStatus: { phase: 'ready' },
    issues: [],
    handoffs: [],
    attention: [],
    hydrating: true,
  })
  assert.equal(partialLoading.needsYou.phase, 'loading')
  assert.deepEqual(partialLoading.working, { phase: 'ready', count: 0 })
  assert.deepEqual(partialLoading.completed, { phase: 'ready', count: 0 })

  // 3. Error state: surfaces explicit error phase, never fake 0
  const errored = deriveHomePulseCounters({
    boardStatus: { phase: 'error', message: 'board 503' },
    issues: [],
    handoffs: [],
    attention: [],
    hydrating: false,
    inboxError: 'inbox timeout',
  })
  assert.equal(errored.needsYou.phase, 'error')
  assert.equal(errored.working.phase, 'error')
  assert.equal(errored.completed.phase, 'error')

  // 4. Ready state: accurate live counts across board issues, handoffs, attention, and executable tasks
  const issues: Issue[] = [
    { id: 'i1', key: 'ENG-1', title: 'In progress', status: 'progress', labels: [], people: [], files: 0, replies: 0 },
    { id: 'i2', key: 'ENG-2', title: 'Queued', status: 'todo', labels: [], people: [], files: 0, replies: 0 },
    { id: 'i3', key: 'ENG-3', title: 'Shipped', status: 'done', labels: [], people: [], files: 0, replies: 0 },
  ]
  const execTasks: ExecutableTaskRecord[] = [
    {
      id: 'exec-1',
      agentHandle: 'dev',
      title: 'Run tests',
      state: 'running',
      sourceKind: 'composer',
      sourceId: 'home',
      sourceLabel: 'Home Pulse',
      sourcePath: '/home',
      updatedAt: 5_000,
    },
    {
      id: 'exec-2',
      agentHandle: 'qa',
      title: 'Verify build',
      state: 'done',
      sourceKind: 'composer',
      sourceId: 'home',
      sourceLabel: 'Home Pulse',
      sourcePath: '/home',
      updatedAt: 5_100,
    },
  ]
  const ready = deriveHomePulseCounters({
    boardStatus: { phase: 'ready' },
    issues,
    handoffs: [
      makeHandoff({ id: 'issue:i1', issueId: 'i1', approvalState: 'pending' }),
      makeHandoff({ id: 'chat:local-done', issueId: undefined, approvalState: 'approved' }),
    ],
    attention: [
      makeAttention({ id: 'a1', read: false }),
      makeAttention({ id: 'a2', read: true }),
    ],
    executableTasks: execTasks,
    hydrating: false,
  })

  assert.deepEqual(ready.needsYou, { phase: 'ready', count: 2 })
  assert.deepEqual(ready.working, { phase: 'ready', count: 3 }) // 2 active issues + 1 running exec task
  assert.deepEqual(ready.completed, { phase: 'ready', count: 3 }) // 1 done issue + 1 local approved handoff + 1 done exec task

  // Holding one needs-you item reduces Needs you cleanly
  const afterHold = deriveHomePulseCounters({
    boardStatus: { phase: 'ready' },
    issues,
    handoffs: [makeHandoff({ id: 'issue:i1', issueId: 'i1', approvalState: 'pending' })],
    attention: [makeAttention({ id: 'a1', read: false })],
    hydrating: false,
    heldIds: new Set(['attention:a1']),
  })
  assert.deepEqual(afterHold.needsYou, { phase: 'ready', count: 1 })
})

test('Pulse IA routes, primary surfaces, greeting helper, and tab titles are wired cleanly', () => {
  assert.equal(greetingForHour(9, 'Zach Kelling'), 'Good morning, Zach')
  assert.equal(greetingForHour(14, 'Alex'), 'Good afternoon, Alex')
  assert.equal(greetingForHour(20), 'Good evening')

  assert.equal(titleFor('/activity'), 'Activity — Hanzo Team')
  assert.equal(titleFor('/briefing'), 'Briefing — Hanzo Team')
  assert.equal(titleFor('/schedule'), 'Schedule — Hanzo Team')
  assert.equal(titleFor('/sessions'), 'Sessions — Hanzo Team')

  const root = new URL('..', import.meta.url).pathname
  const routesSrc = readFileSync(join(root, 'routes.tsx'), 'utf8')
  const surfacesSrc = readFileSync(join(root, 'shell/surfaces.ts'), 'utf8')
  for (const path of ['/home', '/inbox', '/activity', '/briefing', '/schedule', '/sessions']) {
    assert.ok(routesSrc.includes(`path: '${path}'`), `routes.tsx must register ${path}`)
  }
  for (const label of ["label: 'Home'", "label: 'Inbox'", "label: 'Activity'", "label: 'Briefing'", "label: 'Schedule'"]) {
    assert.ok(surfacesSrc.includes(label), `surfaces.ts must declare ${label}`)
  }
})
