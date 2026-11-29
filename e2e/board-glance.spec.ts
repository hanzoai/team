/**
 * UX 066 — read owner, status and due date on every board card on mobile.
 *
 * The shared contract harness (e2e/harness.ts), with tracker documents on the
 * transactor plane so the board has real cards to draw.
 */
import { expect, test, type Page } from '@playwright/test'

import { HUMAN_UUID, setupContractHarness, type PlaneDoc } from './harness.ts'

const DAY = 86_400_000
const PROJECT = 'proj-ux066'

type Row = Record<string, unknown>

const docs = (now: number): Record<string, Row[]> => {
  const doc = (cls: string, id: string, space: string, fields: Row): Row => ({ _id: id, _class: cls, space, modifiedOn: now, ...fields })
  const status = (id: string, name: string, category: string) =>
    doc('tracker:class:IssueStatus', id, PROJECT, { name, category: `tracker:issueStatusCategory:${category}`, rank: id })
  const person = (id: string, name: string) => doc('contact:class:Person', id, 'contact:space:Contacts', { name })
  const issue = (n: number, title: string, statusId: string, fields: Row) =>
    doc('tracker:class:Issue', `iss-${n}`, PROJECT, { title, status: statusId, priority: 3, number: n, rank: String(n).padStart(3, '0'), ...fields })
  return {
    'tracker:class:Project': [
      doc('tracker:class:Project', PROJECT, 'core:space:Space', { name: 'Engineering', identifier: 'ENG', sequence: 5, members: [HUMAN_UUID], private: false, archived: false }),
    ],
    'tracker:class:IssueStatus': [status('s1', 'Backlog', 'Backlog'), status('s2', 'Todo', 'Unstarted'), status('s3', 'In Progress', 'Started'), status('s4', 'Done', 'Completed')],
    'contact:class:Person': [person('pp-1', 'Alice Engineer'), person('pp-2', 'Bartholomew Kensington-Whitaker'), person('pp-3', 'Chen Wu')],
    'tracker:class:Issue': [
      issue(1, 'Overdue and assigned', 's2', { assignee: 'pp-1', dueDate: now - 3 * DAY, priority: 2 }),
      issue(2, 'Nobody, no date', 's2', {}),
      issue(3, 'Long owner, three people', 's3', { assignee: 'pp-2', collaborators: ['pp-2', 'pp-1', 'pp-3'], dueDate: now + 5 * DAY }),
      issue(4, 'Unassigned, due later', 's1', { dueDate: now + 40 * DAY }),
      issue(5, 'Done, date past', 's4', { assignee: 'pp-1', dueDate: now - 10 * DAY }),
    ],
  }
}

/** The shared contract harness, with this board on the transactor plane. */
const boardHarness = (page: Page) =>
  setupContractHarness(page, { docs: Object.values(docs(Date.now())).flat() as PlaneDoc[] })

const cards = (page: Page) => page.locator('[data-slot="issue"]')

test('mobile (360x740): every card shows its status, owner and due date', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await boardHarness(page)
  await page.goto('/issues', { waitUntil: 'domcontentloaded' })
  await expect(cards(page)).toHaveCount(5, { timeout: 20_000 })

  for (const card of await cards(page).all()) {
    await card.scrollIntoViewIfNeeded()
    for (const slot of ['issue-status', 'issue-due', 'issue-owner']) {
      await expect(card.locator(`[data-slot="${slot}"]`), `${await card.getAttribute('data-issue')} ${slot}`).toBeVisible()
    }
  }
  const card = (id: string) => page.locator(`[data-issue="${id}"]`)
  await expect(card('iss-1').locator('[data-slot="issue-due"]')).toHaveText(/^Overdue · \w+ \d+$/)
  await expect(card('iss-2').locator('[data-slot="issue-owner"]')).toHaveText('Unassigned')
  await expect(card('iss-2').locator('[data-slot="issue-due"]')).toHaveText('No due date')
  await expect(card('iss-3').locator('[data-slot="issue-status"]')).toHaveText('In progress')
  await expect(card('iss-3').locator('[data-slot="issue-owner"]')).toHaveText('Bartholomew Kensington-Whitaker')
  await expect(card('iss-3')).toHaveAttribute('aria-label', /In progress · Owner Bartholomew Kensington-Whitaker · Due /)
})

test('desktop (1440x900): status chip is left to the column header, overdue keeps colour without the word', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await boardHarness(page)
  await page.goto('/issues', { waitUntil: 'domcontentloaded' })
  await expect(cards(page)).toHaveCount(5, { timeout: 20_000 })

  for (const card of await cards(page).all()) {
    await expect(card.locator('[data-slot="issue-status"]')).toBeHidden()
    await expect(card.locator('[data-slot="issue-owner"]')).toBeVisible()
  }
  const card = (id: string) => page.locator(`[data-issue="${id}"]`)
  // A missing value reads the same everywhere: the undated card says so.
  await expect(card('iss-2').locator('[data-slot="issue-due"]')).toHaveText('No due date')
  // innerText, not textContent: the word is in the DOM but not rendered from $md.
  expect(await card('iss-1').locator('[data-slot="issue-due"]').innerText()).toMatch(/^\w+ \d+$/)
  // The word stays in the accessible name at every size.
  await expect(card('iss-1')).toHaveAttribute('aria-label', /Overdue, due /)
})

test('mobile list (360x740): a long first owner among three assignees is bounded, never cut mid-letter', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await boardHarness(page)
  await page.goto('/issues/list', { waitUntil: 'domcontentloaded' })
  const owner = page.locator('[data-slot="row-owner"]', { hasText: 'Bartholomew' })
  await expect(owner).toBeVisible({ timeout: 20_000 })
  const row = page.locator('[data-slot="issue-row"][data-issue="iss-3"]')
  const [o, r] = await Promise.all([owner.boundingBox(), row.boundingBox()])
  expect(o && r && o.x + o.width <= r.x + r.width).toBe(true)
  // Bounded: its box holds its text (it wraps or ellipsises instead of overflowing).
  expect(await owner.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
})
