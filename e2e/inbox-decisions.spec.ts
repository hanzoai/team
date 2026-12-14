import { expect, test } from '@playwright/test'

import { setupContractHarness } from './harness.ts'

const approval = (id: string, title: string, kind: string, role: string) => ({
  id,
  org: 'hanzo',
  kind,
  title,
  summary: 'Factory run green on main; receipts attached.',
  requester: 'agent:release',
  required_role: role,
  target: 'hanzo-inc/cloud@v8.6.0',
  payload: {
    links: [{ label: 'Factory run', url: 'https://factory.hanzo.ai/hanzo-inc/cloud/actions/runs/9' }],
    receipts: ['https://factory.hanzo.ai/hanzo-inc/cloud/actions/runs/9/artifacts/receipt.json'],
  },
  params_digest: id.padEnd(64, '0'),
  policy_version: 1,
  status: 'pending',
  expires_at: '2026-12-31T00:00:00Z',
  created_at: '2026-12-14T00:00:00Z',
})

test('Needs you lists pending approvals and records Approve / Deny bound to the reviewed revision', async ({ page }) => {
  const rows = [
    approval('apv-rollout', 'Roll out cloud v8.6.0 to production', 'platform.deploy.rollout', 'super_admin'),
    approval('apv-merge', 'Merge hanzoai/git#41 without a green run', 'factory.merge.unverified', 'org_admin'),
  ]
  const h = await setupContractHarness(page, { approvals: rows })

  await page.goto('/inbox', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('inbox-decisions')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('decision-card')).toHaveCount(2)
  await expect(page.getByText('SuperAdmin')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Factory run' }).first()).toHaveAttribute(
    'href',
    'https://factory.hanzo.ai/hanzo-inc/cloud/actions/runs/9',
  )

  await page.getByTestId('decision-approve-btn').first().click()
  await expect(page.getByTestId('decision-card')).toHaveCount(1)
  await page.getByTestId('decision-deny-btn').click()
  await expect(page.getByTestId('inbox-decisions')).toHaveCount(0)

  const decided = h.requests.filter((r) => r.method === 'POST' && r.path.endsWith('/decide'))
  expect(decided).toEqual([
    {
      method: 'POST',
      path: '/v1/inbox/approvals/apv-rollout/decide',
      body: { decision: 'approved', params_digest: rows[0]!.params_digest, policy_version: 1 },
    },
    {
      method: 'POST',
      path: '/v1/inbox/approvals/apv-merge/decide',
      body: { decision: 'rejected', params_digest: rows[1]!.params_digest, policy_version: 1 },
    },
  ])
  expect(h.pageErrors).toEqual([])
})

test('a decision the server refuses stays on the card with the reason', async ({ page }) => {
  const row = approval('apv-stale', 'Publish zen7 weights to Hugging Face', 'platform.model.publish', 'super_admin')
  await setupContractHarness(page, { approvals: [row] })

  await page.goto('/inbox', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('decision-card')).toBeVisible({ timeout: 15_000 })
  row.params_digest = 'f'.repeat(64) // the payload was revised after the card rendered
  await page.getByTestId('decision-approve-btn').click()
  await expect(page.getByTestId('decision-error')).toContainText('refresh to see the current revision')
  await expect(page.getByTestId('decision-card')).toHaveCount(1)
})
