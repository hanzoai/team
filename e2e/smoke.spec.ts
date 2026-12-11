import { expect, test, type Page } from '@playwright/test'

import { DEV_UUID, GENERAL_CH_ID, HUMAN_UUID, SPACE_UUID, setupContractHarness } from './harness.ts'

const ENGINEERING_CH_ID = 'ch-engineering-1002'
const AGENT_THREAD_PARENT_ID = 'msg-agent-thread-1'

const channel = (id: string, name: string, topic: string) => ({
  id,
  space: SPACE_UUID,
  name,
  topic,
  kind: 'public',
  direct: false,
  private: false,
  archived: false,
  members: [HUMAN_UUID, DEV_UUID],
})

const message = (id: string, channelId: string, author: string, text: string, ago: number, more: Record<string, unknown> = {}) => ({
  id,
  channel: channelId,
  author,
  text,
  mentions: [],
  createdOn: Date.now() - ago,
  replies: 0,
  reactions: [],
  files: [],
  ...more,
})

/** The shared contract harness, with two channels and an agent thread. */
const setupSmokeHarness = (page: Page) =>
  setupContractHarness(page, {
    chat: {
      channels: [
        channel(GENERAL_CH_ID, 'general', 'Company-wide announcements'),
        channel(ENGINEERING_CH_ID, 'engineering', 'Core build & runtime'),
      ],
      messages: [
        message(AGENT_THREAD_PARENT_ID, GENERAL_CH_ID, DEV_UUID, 'Build check complete on Node 22; open thread for peer audit details.', 60_000, { replies: 1 }),
        message('msg-eng-1', ENGINEERING_CH_ID, HUMAN_UUID, 'Engineering channel active — Vite production bundle verified.', 30_000),
      ],
      replies: [
        message('reply-agent-1', GENERAL_CH_ID, DEV_UUID, 'Peer tree verified: single @hanzo/gui 8.3.5 graph.', 15_000, { thread: AGENT_THREAD_PARENT_ID }),
      ],
    },
    inbox: [],
  })

test('workspace boot renders core layout and channels with zero console/page errors', async ({ page }) => {
  const h = await setupSmokeHarness(page)

  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('home-v88-workspace')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('team-left-sidebar')).toBeVisible({ timeout: 15_000 })
  // Home's sidebar is its chronological feed: the channels are rows in it, not a CHANNELS list.
  const feed = page.getByTestId('sidebar-workspaces')
  await expect(feed.getByRole('button', { name: 'general', exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(feed.getByRole('button', { name: 'engineering', exact: true })).toBeVisible()
  await expect(page.getByTestId('sidebar-channel-general')).toHaveCount(0)

  // A channel row opens its room, where the sidebar lists every channel.
  await feed.getByRole('button', { name: 'general', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/chat/${GENERAL_CH_ID}$`))
  await expect(page.getByTestId('sidebar-channel-general')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('sidebar-channel-engineering')).toBeVisible()

  expect(h.pageErrors).toEqual([])
  expect(h.consoleErrors).toEqual([])
})

test('the workforce roster starts collapsed by default', async ({ page }) => {
  await setupSmokeHarness(page)
  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('sidebar-workspaces').getByRole('button', { name: 'general', exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('workforce-roster-rhs')).toHaveCount(0)
})

test('the workforce roster opens on launch when Settings says Open', async ({ page }) => {
  const h = await setupSmokeHarness(page)
  await page.addInitScript(() => {
    localStorage.setItem('hanzo.team.settings.v1', JSON.stringify({ rightPaneDefault: 'open' }))
  })
  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  const roster = page.getByTestId('workforce-roster-rhs')
  await expect(roster).toBeVisible({ timeout: 15_000 })
  await expect(roster).toContainText('Your workforce')
  expect(h.pageErrors).toEqual([])
})

test('channel switching navigates between #general and #engineering and updates active view', async ({ page }) => {
  const h = await setupSmokeHarness(page)

  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('engineering-main-stage')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('sidebar-channel-general')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('sidebar-channel-engineering')).toBeVisible({ timeout: 15_000 })

  // The tab bar names the room too; the stage header is the one this checks.
  const stage = page.getByTestId('engineering-main-stage')
  await expect(stage.getByText('# general')).toBeVisible()
  await expect(page.getByText('Company-wide announcements').first()).toBeVisible()
  await expect(page.getByText('Build check complete on Node 22; open thread for peer audit details.')).toBeVisible()
  await expect(page.getByText('Engineering channel active')).toHaveCount(0)

  await page.getByTestId('sidebar-channel-engineering').click()
  await expect(page).toHaveURL(new RegExp(`/chat/${ENGINEERING_CH_ID}$`))

  await expect
    .poll(() =>
      h.requests.some((r) => r.method === 'GET' && r.path === `/v1/team/channels/${ENGINEERING_CH_ID}/messages`),
    )
    .toBe(true)

  await expect(stage.getByText('# engineering')).toBeVisible()
  await expect(page.getByText('Core build & runtime').first()).toBeVisible()
  await expect(page.getByText('Engineering channel active — Vite production bundle verified.')).toBeVisible()
  await expect(page.getByText('Build check complete on Node 22; open thread for peer audit details.')).toHaveCount(0)

  await page.getByTestId('sidebar-channel-general').click()
  await expect(page).toHaveURL(new RegExp(`/chat/${GENERAL_CH_ID}$`))
  await expect(page.getByText('Build check complete on Node 22; open thread for peer audit details.')).toBeVisible()

  expect(h.pageErrors).toEqual([])
  expect(h.consoleErrors).toEqual([])
})

test('agent thread view opens conversation pane, loads replies, posts reply, and renders in /threads', async ({ page }) => {
  const h = await setupSmokeHarness(page)

  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  const openThreadBar = page.getByTestId(`open-thread-bar-${AGENT_THREAD_PARENT_ID}`)
  await expect(openThreadBar).toBeVisible({ timeout: 15_000 })
  await openThreadBar.click()

  const threadPane = page.getByTestId('mattermost-thread-rhs')
  await expect(threadPane).toBeVisible({ timeout: 10_000 })

  await expect
    .poll(() =>
      h.requests.some((r) => r.method === 'GET' && r.path === `/v1/team/messages/${AGENT_THREAD_PARENT_ID}/replies`),
    )
    .toBe(true)

  await expect(threadPane.getByText('Build check complete on Node 22; open thread for peer audit details.')).toBeVisible()
  await expect(threadPane.getByText('@dev')).toBeVisible()
  await expect(threadPane.getByText('Peer tree verified: single @hanzo/gui 8.3.5 graph.')).toBeVisible()
  await expect(threadPane.getByText('1 reply')).toBeVisible()

  const replyInput = page.getByTestId('thread-rhs-input')
  await replyInput.fill('Confirm smoke thread reply from Playwright.')
  await replyInput.press('Enter')

  await expect
    .poll(() =>
      h.requests.some((r) => r.method === 'POST' && r.path === `/v1/team/messages/${AGENT_THREAD_PARENT_ID}/replies`),
    )
    .toBe(true)

  await expect(threadPane.getByText('Confirm smoke thread reply from Playwright.')).toBeVisible()
  await expect(threadPane.getByText('2 replies')).toBeVisible()

  await page.getByTestId('close-thread-rhs').click()
  await expect(page.getByTestId('mattermost-thread-rhs')).toHaveCount(0)

  await page.getByTestId('nav-ws-threads').click()
  const threadsWorkspace = page.getByTestId('followed-threads-workspace')
  await expect(threadsWorkspace).toBeVisible({ timeout: 10_000 })
  await expect(threadsWorkspace.getByText('Build check complete on Node 22; open thread for peer audit details.').first()).toBeVisible()
  await expect(threadsWorkspace.getByText('Confirm smoke thread reply from Playwright.')).toBeVisible()

  expect(h.pageErrors).toEqual([])
  expect(h.consoleErrors).toEqual([])
})
