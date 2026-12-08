import { expect, test } from '@playwright/test'

import { DEV_UUID, GENERAL_CH_ID, HUMAN_UUID, SPACE_UUID, setupContractHarness, type PlaneDoc } from './harness.ts'

test('all workspaces boot cleanly with real backend calls and zero hardcoded mocks', async ({ page }) => {
  const h = await setupContractHarness(page)

  // Visit Home, Office, Chat, Inbox, Spaces, Threads
  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('home-v88-workspace')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('sidebar-channel-general')).toBeVisible({ timeout: 15_000 })

  const homeText = await page.locator('body').innerText()
  expect(homeText).not.toContain('Your organization · 24 agents')
  expect(homeText).not.toContain('botAutoReplyText')
  expect(homeText).toContain('general')

  // Verify real hydration contract calls were issued
  const paths = new Set(h.requests.map((r) => `${r.method} ${r.path}`))
  expect(paths.has('POST /v1/team/account')).toBe(true)
  expect(paths.has('GET /v1/team/channels')).toBe(true)
  expect(paths.has('GET /v1/team/members')).toBe(true)
  expect(paths.has('GET /v1/team/inbox')).toBe(true)
  expect(paths.has('GET /v1/team/docs')).toBe(true)
  expect(paths.has('GET /v1/meet/health')).toBe(true)
  expect(paths.has('GET /v1/meet/session')).toBe(true)
  expect(paths.has('GET /v1/agents')).toBe(true)
  expect(paths.has('GET /v1/bot/members')).toBe(true)

  // Navigate every core workspace cleanly via client-side sidebar
  await page.getByTestId('nav-ws-office').click()
  await expect(page.getByTestId('office-roam-workspace')).toBeVisible()

  await page.getByTestId('sidebar-channel-general').click()
  await expect(page.getByTestId('engineering-main-stage')).toBeVisible()
  await expect(page.getByText('Production build is green')).toBeVisible()

  await page.getByTestId('nav-ws-inbox').click()
  await expect(page.getByTestId('inbox-workspace')).toBeVisible()

  await page.getByTestId('nav-ws-spaces').click()
  await expect(page.getByTestId('spaces-workspace')).toBeVisible()
  await expect(page.getByText('Architecture Spec').first()).toBeVisible()

  await page.getByTestId('nav-ws-threads').click()
  await expect(page.getByTestId('followed-threads-workspace')).toBeVisible()

  expect(h.pageErrors).toEqual([])
  expect(h.consoleErrors).toEqual([])
})

test('composer encodes @handle to <@uuid> and posts to /v1/team/channels/:id/messages', async ({ page }) => {
  const h = await setupContractHarness(page)

  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('team-composer')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('sidebar-channel-general')).toBeVisible({ timeout: 15_000 })

  const textarea = page.getByTestId('team-composer').locator('textarea')
  await textarea.fill('@dev check live contract')
  await page.getByTestId('composer-send-btn').click()

  await expect
    .poll(() =>
      h.requests.find(
        (r) => r.method === 'POST' && r.path === `/v1/team/channels/${GENERAL_CH_ID}/messages`,
      ),
    )
    .toBeTruthy()

  const posted = h.requests.find(
    (r) => r.method === 'POST' && r.path === `/v1/team/channels/${GENERAL_CH_ID}/messages`,
  )
  expect(posted?.body).toEqual({
    space: SPACE_UUID,
    text: `<@${DEV_UUID}> check live contract`,
  })

  // Rendered message decodes <@uuid> back into readable @dev
  await expect(page.getByText('@dev check live contract')).toBeVisible()
  expect(h.pageErrors).toEqual([])
})

test('office Take Stage & Drop In call /v1/meet/getToken and invoke LiveKit Room.connect()', async ({ page }) => {
  const h = await setupContractHarness(page)

  await page.goto('/office', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('office-theater-room')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('desk-card-dev')).toBeVisible({ timeout: 15_000 })

  // Click Take Stage
  await page.getByTestId('office-theater-room').getByText('Take Stage').click()

  await expect
    .poll(() => h.requests.some((r) => r.method === 'GET' && r.path === '/v1/meet/call'))
    .toBe(true)
  await expect
    .poll(() => h.requests.some((r) => r.method === 'POST' && r.path === '/v1/meet/getToken'))
    .toBe(true)
  await expect.poll(() => h.livekitWsUrls.length).toBeGreaterThan(0)
  expect(h.livekitWsUrls[0]).toContain('wss://live.hanzo.ai/')

  // Click Drop In on Meeting Room and verify another /v1/meet/getToken + LiveKit Room.connect()
  const tokensBefore = h.requests.filter((r) => r.method === 'POST' && r.path === '/v1/meet/getToken').length
  await page.getByTestId('office-meeting-room').getByText('Drop In').click()
  await expect
    .poll(() => h.requests.filter((r) => r.method === 'POST' && r.path === '/v1/meet/getToken').length)
    .toBeGreaterThan(tokensBefore)
  await expect.poll(() => h.livekitWsUrls.length).toBeGreaterThan(1)

  expect(h.pageErrors).toEqual([])
})

test('office bot lifecycle: create -> POST /v1/agents, run -> POST /v1/agents/:id/run, delete -> DELETE /v1/agents/:id', async ({ page }) => {
  const h = await setupContractHarness(page)

  await page.goto('/office', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('office-create-bot-btn')).toBeVisible({ timeout: 15_000 })

  // 1. Create bot via modal
  await page.getByTestId('office-create-bot-btn').click()
  await expect(page.getByTestId('create-bot-modal')).toBeVisible()
  await page.getByTestId('create-bot-name-input').fill('qa-e2e-bot')
  await page.getByTestId('create-bot-instructions-input').fill('Reply literally.')
  await page.getByTestId('create-bot-submit').click()

  await expect
    .poll(() => h.requests.some((r) => r.method === 'POST' && r.path === '/v1/agents'))
    .toBe(true)
  await expect(page.getByTestId('desk-card-qa-e2e-bot')).toBeVisible({ timeout: 10_000 })

  // 2. Run bot via Run modal
  await page.getByTestId('desk-run-qa-e2e-bot').click()
  await expect(page.getByTestId('run-bot-modal')).toBeVisible()
  await page.getByTestId('run-bot-prompt-input').fill('Reply exactly: E2E_OK')
  await page.getByTestId('run-bot-submit').click()

  await expect
    .poll(() => h.requests.some((r) => r.method === 'POST' && r.path === '/v1/agents/agent-e2e-temp/run'))
    .toBe(true)
  await expect(page.getByTestId('run-bot-result')).toContainText('E2E_OK')
  await page.getByTestId('run-bot-modal').getByText('Close').click()

  // 3. Delete bot via desk Delete button
  await page.getByTestId('desk-delete-qa-e2e-bot').click()
  await expect
    .poll(() => h.requests.some((r) => r.method === 'DELETE' && r.path === '/v1/agents/agent-e2e-temp'))
    .toBe(true)
  await expect(page.getByTestId('desk-card-qa-e2e-bot')).toHaveCount(0)
  expect(h.pageErrors).toEqual([])
})

test('mobile viewport (390x844) /office collapses right elevator pane so main stage is not squished', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  const h = await setupContractHarness(page)

  await page.goto('/office', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('office-theater-room')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('office-skyscraper-elevator')).toHaveCount(0)

  const theaterBox = await page.getByTestId('office-theater-room').boundingBox()
  expect(theaterBox).toBeTruthy()
  expect(theaterBox!.width).toBeGreaterThan(240)
  expect(h.pageErrors).toEqual([])
  await ctx.close()
})

test('unauthenticated /login on a dark device renders Zen near-black (#090909) with zero seeded demo data', async ({ browser }) => {
  // The page follows the device now; this contract is the dark one.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })
  const page = await ctx.newPage()

  await page.goto('/login?from=logout', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Sign in to Hanzo Team')).toBeVisible({ timeout: 15_000 })

  const bodyText = await page.locator('body').innerText()
  expect(bodyText).not.toContain('TEAM-101')
  expect(bodyText).not.toContain('Alice Engineer')
  expect(bodyText).not.toContain('Your organization · 24 agents')

  const groundVar = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--team-ground').trim(),
  )
  expect(groundVar).toBe('#090909')
  await ctx.close()
})

test('Zen Dark theme persistence, honest Bridges status, zero TEAM-101 demo issues, and executable Bot runId collaboration', async ({ page }) => {
  const h = await setupContractHarness(page)

  // 1. Tracker /issues never falls back to seeded TEAM-101..106 demo issues
  await page.goto('/issues', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('sidebar-channel-general')).toBeVisible({ timeout: 15_000 })
  const issuesText = await page.locator('body').innerText()
  expect(issuesText).not.toContain('TEAM-101')

  // 2. Settings -> Appearance persists theme preset across reload; Bridges shows live /v1/integrations status
  const cookieClose = page.getByRole('button', { name: 'Close and use essential cookies only' })
  // The shared harness refuses optional cookies whenever the notice opens; this
  // covers a notice already up before the first press.
  if (await cookieClose.isVisible().catch(() => false)) await cookieClose.click()
  await page.getByRole('button', { name: 'Settings (Ctrl+,)' }).click()
  await expect(page.getByTestId('hanzo-settings-modal')).toBeVisible()
  await page.getByTestId('settings-nav-appearance').click()
  await page.getByTestId('theme-card-clay').click()
  await expect
    .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-appearance')))
    .toBe('clay')

  await page.getByTestId('settings-nav-bridges').click()
  await expect(page.getByTestId('bridge-status-slack')).toContainText('Not connected')
  await expect(page.getByTestId('bridge-status-github')).toContainText('Connected')
  await page.getByTestId('settings-close-btn').click()

  // Reload and verify theme choice persisted in localStorage
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('sidebar-channel-general')).toBeVisible({ timeout: 15_000 })
  const persistedTheme = await page.evaluate(() => document.documentElement.getAttribute('data-appearance'))
  expect(persistedTheme).toBe('clay')

  // Switch back to Zen Dark
  await page.getByRole('button', { name: 'Settings (Ctrl+,)' }).click()
  await page.getByTestId('settings-nav-appearance').click()
  await page.getByTestId('theme-card-zen').click()
  await expect
    .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-appearance')))
    .toBe('zen')
  await page.getByTestId('settings-close-btn').click()

  // 3. Post executable checkbox task in #general -> Run @dev -> runs /v1/agents/agent-dev-1/run and displays shared runId
  await page.getByTestId('sidebar-channel-general').click()
  const textarea = page.getByTestId('team-composer').locator('textarea')
  await textarea.fill('- [ ] @dev Verify Zen collaboration contract')
  await page.getByTestId('composer-send-btn').click()

  const runDevBtn = page.getByRole('button', { name: 'Run @dev' }).first()
  await expect(runDevBtn).toBeVisible({ timeout: 10_000 })
  await runDevBtn.click()

  await expect
    .poll(() => h.requests.some((r) => r.method === 'POST' && r.path === '/v1/agents/agent-dev-1/run'))
    .toBe(true)
  await expect
    .poll(() =>
      h.requests.some(
        (r) =>
          r.method === 'POST' &&
          r.path.startsWith('/v1/team/messages/') &&
          r.path.endsWith('/replies') &&
          JSON.stringify(r.body).includes('run-dev-collab-1'),
      ),
    )
    .toBe(true)
  await expect(page.getByText('run · run-dev-collab-1')).toBeVisible({ timeout: 10_000 })
  expect(h.pageErrors).toEqual([])
})

test('people directory: every row is a person or a bot, and work is assigned from a row', async ({ page }) => {
  const h = await setupContractHarness(page)

  await page.goto('/people', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('team-directory')).toBeVisible({ timeout: 15_000 })

  // People and bots are separate sections, and each row says what it is in words.
  const people = page.getByTestId('directory-group-person')
  const bots = page.getByTestId('directory-group-bot')
  await expect(people.getByText('Alice Engineer')).toBeVisible()
  await expect(bots.getByText('@dev')).toBeVisible()
  await expect(people.getByTestId('directory-kind').first()).toHaveText('Person')
  await expect(bots.getByTestId('directory-kind').first()).toHaveText('Bot')

  // The filter narrows to one kind.
  await page.getByTestId('directory-filter-bot').click()
  await expect(page.getByTestId('directory-group-person')).toHaveCount(0)
  await expect(page.getByTestId('directory-group-bot')).toBeVisible()

  // Assign from the bot's row: the one handoff dialog opens addressed to it.
  await page.getByTestId('directory-assign-dev').click()
  await expect(page.getByTestId('chat-handoff-modal')).toBeVisible()
  await page.getByTestId('handoff-title-input').fill('Audit the build output')
  await page.getByTestId('handoff-submit-btn').click()

  // Where it went: owner and next action.
  const handed = page.getByTestId('directory-handed')
  await expect(handed).toBeVisible()
  await expect(handed).toContainText('Handed off: Audit the build output')
  await expect(handed).toContainText('@dev (Bot)')
  await expect(handed).toContainText('Next action:')

  // It went over the real wire: the DM was opened with the bot and the handoff posted there.
  const dm = h.requests.find((r) => r.method === 'POST' && r.path === '/v1/team/dms')
  expect((dm?.body as { members?: string[] })?.members).toEqual([DEV_UUID])
  const posted = h.requests.find((r) => r.method === 'POST' && r.path === `/v1/team/channels/dm-${DEV_UUID}/messages`)
  expect((posted?.body as { text?: string })?.text).toContain('Handoff: Audit the build output')
  expect(h.pageErrors).toEqual([])
})

test('people directory: work goes to the exact 1:1 DM with its owner, and never to yourself', async ({ page }) => {
  const h = await setupContractHarness(page)
  const GRACE_UUID = '3a9c1f00-1111-4222-8333-444455556666'
  const GROUP_DM = 'dm-group-1001'

  // The roster also has Grace; the space already holds a group DM of me, @dev and Grace.
  await page.route(/https:\/\/api\.hanzo\.ai\/v1\/team\/(members|channels)(\?.*)?$/, async (route) => {
    const req = route.request()
    if (req.method() !== 'GET') return route.fallback()
    const path = new URL(req.url()).pathname
    const person = (id: string, name: string, bot: boolean, role: string, presence: string) =>
      ({ id, name, bot, role, active: true, presence, personRef: `person-${id}` })
    if (path === '/v1/team/members') {
      return route.fulfill({
        json: {
          members: [
            person(HUMAN_UUID, 'Alice Engineer', false, 'owner', 'online'),
            person(DEV_UUID, 'dev', true, 'member', 'online'),
            person(GRACE_UUID, 'Grace Hopper', false, 'member', 'offline'),
          ],
          degraded: [],
        },
      })
    }
    const room = (id: string, name: string, direct: boolean, members: string[]) => ({
      id, space: SPACE_UUID, name, topic: '', kind: direct ? 'direct' : 'public', direct, private: direct, archived: false, members,
    })
    return route.fulfill({
      json: {
        channels: [
          room(GENERAL_CH_ID, 'general', false, [HUMAN_UUID, DEV_UUID]),
          room(GROUP_DM, '', true, [HUMAN_UUID, DEV_UUID, GRACE_UUID]),
        ],
      },
    })
  })

  await page.goto('/people', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('team-directory')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('directory-row-grace-hopper')).toBeVisible()

  // Your own row offers no Assign, and the dialog does not offer you as an owner.
  await expect(page.getByTestId('directory-row-alice-engineer')).toBeVisible()
  await expect(page.getByTestId('directory-assign-alice-engineer')).toHaveCount(0)

  const postsTo = (channel: string) =>
    h.requests.filter((r) => r.method === 'POST' && r.path === `/v1/team/channels/${channel}/messages`).length

  // Hand work to @dev: it goes to the 1:1 with @dev, not the group DM that contains it.
  await page.getByTestId('directory-assign-dev').click()
  await expect(page.getByTestId('handoff-owner-alice-engineer')).toHaveCount(0)
  await page.getByTestId('handoff-title-input').fill('Audit the build output')
  await page.getByTestId('handoff-submit-btn').click()
  await expect(page.getByTestId('directory-handed')).toContainText('@dev (Bot)')
  expect(postsTo(`dm-${DEV_UUID}`)).toBe(1)
  expect(postsTo(GROUP_DM)).toBe(0)

  // Then to Grace: her own 1:1, never @dev's DM or the group.
  await page.getByTestId('directory-assign-grace-hopper').click()
  await page.getByTestId('handoff-title-input').fill('Review the release notes')
  await page.getByTestId('handoff-submit-btn').click()
  await expect(page.getByTestId('directory-handed')).toContainText('Grace Hopper (Person)')
  expect(postsTo(`dm-${GRACE_UUID}`)).toBe(1)
  expect(postsTo(`dm-${DEV_UUID}`)).toBe(1)
  expect(postsTo(GROUP_DM)).toBe(0)
  expect(h.pageErrors).toEqual([])
})

// A board the transactor serves: one project, its statuses, two people stored
// the platform's way (`Last,First`), and three open issues — one of them a
// handoff waiting on an approval.
const PROJECT_ID = 'proj-launch'
const ADA_PERSON = 'person-ada'
const GRACE_PERSON = 'person-grace'
const handoff = {
  owner: { id: GRACE_PERSON, name: 'Grace Hopper', kind: 'person' },
  handedOffBy: 'Ada Lovelace',
  handedOffAt: Date.now() - 600_000,
  approvalRequired: true,
  approvalState: 'pending',
  deliverable: { summary: 'Release notes drafted', completedAt: Date.now() - 300_000, verified: false, version: 1 },
}
const boardByClass: Record<string, PlaneDoc[]> = {
  'tracker:class:Project': [
    { _id: PROJECT_ID, _class: 'tracker:class:Project', space: PROJECT_ID, modifiedOn: 1, name: 'Launch', identifier: 'LCH', sequence: 3 },
  ],
  'tracker:class:IssueStatus': [
    { _id: 'st-todo', _class: 'tracker:class:IssueStatus', space: PROJECT_ID, modifiedOn: 1, name: 'Todo', category: 'tracker:issueStatusCategory:Unstarted' },
    { _id: 'st-doing', _class: 'tracker:class:IssueStatus', space: PROJECT_ID, modifiedOn: 1, name: 'In Progress', category: 'tracker:issueStatusCategory:Started' },
  ],
  'contact:class:Person': [
    { _id: ADA_PERSON, _class: 'contact:class:Person', space: 'contact', modifiedOn: 1, name: 'Lovelace,Ada', personUuid: HUMAN_UUID },
    { _id: GRACE_PERSON, _class: 'contact:class:Person', space: 'contact', modifiedOn: 1, name: 'Hopper,Grace' },
  ],
  'tracker:class:Issue': [
    { _id: 'iss-1', _class: 'tracker:class:Issue', space: PROJECT_ID, modifiedOn: 1, title: 'Ship the release notes', status: 'st-doing', priority: 2, number: 1, assignee: GRACE_PERSON, description: `Draft and publish.\n\n<!-- hanzo:handoff:v1 ${JSON.stringify(handoff)} -->` },
    { _id: 'iss-2', _class: 'tracker:class:Issue', space: PROJECT_ID, modifiedOn: 1, title: 'Fix the login redirect', status: 'st-todo', priority: 3, number: 2, assignee: ADA_PERSON },
    { _id: 'iss-3', _class: 'tracker:class:Issue', space: PROJECT_ID, modifiedOn: 1, title: 'Review the pricing page', status: 'st-todo', priority: 3, number: 3, assignee: ADA_PERSON },
  ],
}

const boardDocs = Object.values(boardByClass).flat()

test('live /home shows the decisions waiting, open work by owner name, and recent changes that open their record', async ({ page }) => {
  const h = await setupContractHarness(page, { docs: boardDocs })
  await page.goto('/home', { waitUntil: 'domcontentloaded' })

  const decisions = page.getByTestId('home-decisions')
  await expect(decisions).toContainText('Ship the release notes', { timeout: 15_000 })

  const owners = page.getByTestId('home-owners')
  await expect(owners.getByTestId(`home-owner-${ADA_PERSON}`)).toContainText('Ada Lovelace')
  await expect(owners.getByTestId(`home-owner-${ADA_PERSON}`)).toContainText('2 open')
  await expect(owners.getByTestId(`home-owner-${GRACE_PERSON}`)).toContainText('Grace Hopper')
  await expect(owners).not.toContainText('Lovelace,Ada')

  await page.getByTestId('home-attention-inbox-1').click()
  await expect(page).toHaveURL(new RegExp(`/chat/${GENERAL_CH_ID}`))
  await expect(page.getByText('Production build is green')).toBeVisible()
  expect(h.pageErrors).toEqual([])
})

test('loading /home reads each workspace endpoint once', async ({ page }) => {
  const h = await setupContractHarness(page)
  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid^="home-attention-"]').first()).toBeVisible({ timeout: 15_000 })
  // Let a late second hydration (the old account-keyed one) have its chance to fire.
  await page.waitForTimeout(1_500)
  for (const path of ['/v1/team/members', '/v1/team/channels', '/v1/team/inbox', '/v1/team/docs', '/v1/agents', '/v1/bot/members', '/v1/meet/health', '/v1/meet/session']) {
    expect(h.requests.filter((r) => r.method === 'GET' && r.path === path).length, path).toBe(1)
  }
})

test('/home says the board is loading, then what it could not read — never "0 waiting" or "[object Object]"', async ({ page }) => {
  let release = () => {}
  const hold = new Promise<void>((r) => (release = r))
  const h = await setupContractHarness(page, {
    docs: boardDocs,
    faults: {
      issues: { hold, error: { code: 'platform:status:Forbidden', message: 'not a member of this project' } },
    },
  })
  await page.goto('/home', { waitUntil: 'domcontentloaded' })

  const decisions = page.getByTestId('home-decisions')
  await expect(decisions).toContainText('Loading the board', { timeout: 15_000 })
  await expect(decisions).not.toContainText('No handoffs are waiting')
  await expect(page.getByTestId('home-owners')).toContainText('Loading the board')

  release()
  await expect(page.getByTestId('home-decisions-error')).toContainText(
    "Couldn't read the board",
  )
  await expect(page.getByTestId('home-decisions-error')).toContainText('not a member of this project (platform:status:Forbidden)')
  await expect(page.getByTestId('home-owners-error')).toContainText('not a member of this project')
  await expect(page.locator('body')).not.toContainText('[object Object]')
  await expect(decisions).not.toContainText('No handoffs are waiting')
  expect(h.pageErrors).toEqual([])
})

test('/home says recent changes could not be loaded when the inbox fails, and leaves Unread blank', async ({ page }) => {
  const h = await setupContractHarness(page, { faults: { inboxFails: true } })
  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('home-recent-error')).toContainText("Couldn't load recent changes", { timeout: 15_000 })
  await expect(page.getByTestId('home-recent-error')).toContainText('Try again')
  await expect(page.locator('body')).not.toContainText('All caught up')
  const unread = page.getByRole('button', { name: /Unread inbox$/ })
  await expect(unread).not.toContainText('0')
  expect(h.pageErrors).toEqual([])
})

test('/home reads the board through one subscription', async ({ page }) => {
  const h = await setupContractHarness(page, { docs: boardDocs })
  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid^="home-attention-"]').first()).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(1_500)
  // origin/main (5ae3a8b) reads issues 4 times on this load; Home must add no subscription of its own.
  expect(h.findAlls.filter((c) => c === 'tracker:class:Issue').length).toBeLessThanOrEqual(4)
})

test('/home reads everything again as the transactor account when it differs from the first label', async ({ page }) => {
  const h = await setupContractHarness(page, { faults: { planeAccount: DEV_UUID } })
  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid^="home-attention-"]').first()).toBeVisible({ timeout: 15_000 })
  for (const path of ['/v1/team/members', '/v1/team/channels', '/v1/team/inbox', '/v1/team/docs']) {
    await expect.poll(() => h.requests.filter((r) => r.method === 'GET' && r.path === path).length, { message: path }).toBe(2)
  }
})

test('/home with no space at all says there is nothing waiting, not "Loading the board" forever', async ({ page }) => {
  const h = await setupContractHarness(page, { faults: { noSpaces: true } })
  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('home-decisions')).toContainText('No handoffs are waiting', { timeout: 15_000 })
  await expect(page.getByTestId('home-owners')).toContainText('No open issues')
  await expect(page.locator('body')).not.toContainText('Loading the board')
  expect(h.pageErrors).toEqual([])
})

test('the drawer refuses a result with no owner, and the refusal stays with that issue until someone is assigned', async ({ page }) => {
  const docs = {
    ...boardByClass,
    'tracker:class:Issue': [
      ...boardByClass['tracker:class:Issue']!,
      { _id: 'iss-4', _class: 'tracker:class:Issue', space: PROJECT_ID, modifiedOn: 1, title: 'Nobody holds this', status: 'st-todo', priority: 3, number: 4 },
    ],
  }
  const h = await setupContractHarness(page, { docs: Object.values(docs).flat() })
  const submit = async () => {
    await page.getByPlaceholder(/Deliverable summary/).fill('Report ready')
    await page.getByTestId('drawer-submit-deliverable').click()
  }

  await page.goto('/issues?issue=iss-4', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('issue-handoff-panel')).toBeVisible({ timeout: 15_000 })
  await submit()
  await expect(page.getByTestId('drawer-no-owner')).toBeVisible()
  expect(h.txs).toEqual([])

  // Another issue, opened in the same page (the drawer is not remounted).
  await page.evaluate(() => { history.pushState(null, '', '/issues?issue=iss-2'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect(page.getByRole('textbox').first()).toHaveValue('Fix the login redirect')
  await expect(page.getByTestId('drawer-no-owner')).toHaveCount(0)

  await page.evaluate(() => { history.pushState(null, '', '/issues?issue=iss-4'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect(page.getByRole('textbox').first()).toHaveValue('Nobody holds this')
  await submit()
  await expect(page.getByTestId('drawer-no-owner')).toBeVisible()
  await page.getByRole('button', { name: /assigned Ada$/ }).click()
  await expect(page.getByTestId('drawer-no-owner')).toHaveCount(0)
})
