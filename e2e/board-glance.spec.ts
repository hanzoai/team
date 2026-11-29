/**
 * UX 066 — read owner, status and due date on every board card on mobile.
 *
 * Same contract harness shape as contract.spec.ts (synthetic IAM session,
 * backend routes intercepted in the browser), with one addition: the transactor
 * answers `findAll` with tracker documents in the platform's FindResult shape,
 * so the board has real cards to draw.
 */
import { expect, test, type Page } from '@playwright/test'
import { body as zapBody, decode as zapDecode, encode as zapEncode, frame as zapFrame, Kind as ZapKind } from '../src/data/zap.ts'

const SPACE_UUID = '1b4e2a27-e93f-4e94-a162-4a879b7d7940'
const HUMAN_UUID = '2d4d67ab-30f1-474e-b81f-f60461852259'
const DAY = 86_400_000
const PROJECT = 'proj-ux066'

const jwt = (claims: Record<string, unknown>): string => {
  const b64url = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url')
  return `${b64url({ alg: 'RS256', typ: 'JWT' })}.${b64url(claims)}.sig`
}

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

async function boardHarness(page: Page) {
  const now = Date.now()
  const data = docs(now)
  const nowSec = Math.floor(now / 1000)
  const token = jwt({ iss: 'https://hanzo.id', aud: ['hanzo-app'], sub: HUMAN_UUID, name: 'Alice Engineer', preferred_username: 'alice', email: 'alice@hanzo.ai', owner: 'hanzo', iat: nowSec, exp: nowSec + 3600 })
  await page.addInitScript(
    ({ t, e }) => {
      window.localStorage.setItem('hanzo_iam_access_token', t)
      window.localStorage.setItem('hanzo_iam_expires_at', e)
    },
    { t: token, e: String((nowSec + 3600) * 1000) },
  )

  await page.routeWebSocket(/wss:\/\/live\.hanzo\.ai\/.*/, (ws) => ws.onMessage(() => {}))
  await page.routeWebSocket(/wss:\/\/api\.hanzo\.ai\/v1\/team\/transactor\/.*/, (ws) => {
    ws.onMessage((msg) => {
      const env = zapDecode(typeof msg === 'string' ? Buffer.from(msg) : new Uint8Array(msg))
      if (!env) return
      const text = zapBody(env)
      if (text === 'ping') {
        ws.send(Buffer.from(zapEncode({ id: 0, kind: ZapKind.response, method: '', payload: new TextEncoder().encode('pong!') })))
        return
      }
      try {
        const rpc = JSON.parse(text) as { id?: number; method?: string; params?: unknown[] }
        if (typeof rpc.id !== 'number') return
        let result: unknown = { version: '1.0', serverVersion: 'e2e' }
        if (rpc.method === 'findAll') {
          const [cls, query] = (rpc.params ?? []) as [string, Row | undefined]
          const rows = (data[cls] ?? []).filter((row) =>
            Object.entries(query ?? {}).every(([k, v]) => (v !== null && typeof v === 'object') || row[k] === v),
          )
          result = { dataType: 'TotalArray', total: rows.length, value: rows }
        }
        ws.send(Buffer.from(zapFrame(rpc.id, ZapKind.response, rpc.method ?? '', { id: rpc.id, result })))
      } catch {
        /* not JSON-RPC */
      }
    })
  })

  await page.route(/https:\/\/hanzo\.id\/.*/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sub: HUMAN_UUID, name: 'Alice Engineer', email: 'alice@hanzo.ai', owner: 'hanzo' }) }),
  )
  await page.route(/https:\/\/api\.hanzo\.ai\/v1\/.*/, async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    const json = (d: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) })
    if (path === '/v1/account/appearance') return json({ font: 'default', density: 'default' })
    if (path === '/v1/team/account') {
      const rpc = (JSON.parse(req.postData() || '{}') as { method?: string }).method
      if (rpc === 'getUserWorkspaces') return json({ result: [{ uuid: SPACE_UUID, name: 'Hanzo', url: 'hanzo', org: 'hanzo', role: 'OWNER' }] })
      if (rpc === 'selectWorkspace') {
        return json({ result: { token: jwt({ account: HUMAN_UUID, workspace: SPACE_UUID }), endpoint: 'wss://api.hanzo.ai/v1/team/transactor', workspace: SPACE_UUID, account: HUMAN_UUID } })
      }
      return json({ result: {} })
    }
    if (path === '/v1/team/members') {
      return json({ members: [{ id: HUMAN_UUID, name: 'Alice Engineer', bot: false, role: 'owner', active: true, presence: 'online', personRef: `person-${HUMAN_UUID}` }], degraded: [] })
    }
    if (path === '/v1/team/inbox') return json({ items: [], unread: 0 })
    if (path === '/v1/team/channels') return json({ channels: [] })
    return json({ ok: true })
  })
}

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
