import assert from 'node:assert/strict'
import { test } from 'node:test'

import { resolveApiOrigin } from './api.ts'
import {
  authorityLabel,
  decideApproval,
  decisionKey,
  decisionRequest,
  evidenceLinks,
  listPendingApprovals,
  type ApprovalDto,
} from './approvals.ts'

const approval: ApprovalDto = {
  id: 'apv_1',
  org: 'hanzo',
  kind: 'platform.deploy.rollout',
  title: 'Roll out cloud v8.6.0 to production',
  required_role: 'super_admin',
  params_digest: 'a'.repeat(64),
  policy_version: 3,
  status: 'pending',
  expires_at: '2026-12-15T00:00:00Z',
  created_at: '2026-12-14T00:00:00Z',
  payload: {
    links: [
      {
        label: 'Factory run',
        url: 'https://factory.hanzo.ai/hanzo-inc/cloud/actions/runs/9',
      },
      'javascript:alert(1)',
    ],
    receipts: ['https://factory.hanzo.ai/receipts/r1.json', 'http://insecure.example/r2'],
  },
}

test('listPendingApprovals reads only pending approvals from /v1/inbox/approvals', async () => {
  const seen: string[] = []
  const rows = await listPendingApprovals(async <T>(path: string) => {
    seen.push(path)
    return { data: [approval] } as T
  })
  assert.deepEqual(seen, [`${resolveApiOrigin()}/v1/inbox/approvals?status=pending&limit=200`])
  assert.equal(rows.length, 1)
  assert.deepEqual(await listPendingApprovals(async <T>() => ({}) as T), [])
})

test('a decision is bound to the reviewed revision and idempotent per press', async () => {
  const { path, init } = decisionRequest(approval, 'approved', '  ship it  ')
  assert.equal(path, `${resolveApiOrigin()}/v1/inbox/approvals/apv_1/decide`)
  assert.equal(init.method, 'POST')
  assert.deepEqual(JSON.parse(init.body as string), {
    decision: 'approved',
    params_digest: approval.params_digest,
    policy_version: 3,
    note: 'ship it',
  })
  assert.equal((init.headers as Record<string, string>)['Idempotency-Key'], decisionKey(approval, 'approved'))

  // the same press on the same revision yields the same key; a new revision or verdict does not
  assert.equal(decisionKey(approval, 'approved'), decisionKey({ ...approval }, 'approved'))
  assert.notEqual(decisionKey(approval, 'approved'), decisionKey({ ...approval, policy_version: 4 }, 'approved'))
  assert.notEqual(decisionKey(approval, 'approved'), decisionKey(approval, 'rejected'))

  // a blank note is not sent
  assert.equal('note' in JSON.parse(decisionRequest(approval, 'rejected', '  ').init.body as string), false)
})

test('decideApproval posts through the given fetcher and returns the receipt', async () => {
  const receipt = {
    ...approval,
    status: 'rejected',
    decided_by: 'admin',
    receipt_hash: 'r',
  }
  const got = await decideApproval(approval, 'rejected', undefined, async <T>(path: string, init?: RequestInit) => {
    assert.equal(path, `${resolveApiOrigin()}/v1/inbox/approvals/apv_1/decide`)
    assert.equal(JSON.parse(init?.body as string).decision, 'rejected')
    return receipt as T
  })
  assert.equal(got.status, 'rejected')
})

test('evidence links are https only', () => {
  assert.deepEqual(evidenceLinks(approval), [
    {
      label: 'Factory run',
      url: 'https://factory.hanzo.ai/hanzo-inc/cloud/actions/runs/9',
    },
    { label: 'Receipt 1', url: 'https://factory.hanzo.ai/receipts/r1.json' },
  ])
  assert.deepEqual(evidenceLinks({ payload: null }), [])
})

test('authority is named from required_role', () => {
  assert.equal(authorityLabel('super_admin'), 'SuperAdmin')
  assert.equal(authorityLabel('org_admin'), 'Org admin')
})
