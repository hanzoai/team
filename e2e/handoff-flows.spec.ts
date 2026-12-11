/**
 * UX 067 / 068 / 070 / 071 — the work flows a customer drives end to end:
 * a task created from a chat message keeps (and returns to) its source, a
 * handoff names the new owner and the next action both ways, a deliverable's
 * latest version stands apart from prior ones, and every activity row opens
 * the record it is about.
 */
import { expect, test, type Page } from '@playwright/test'

import {
  DEV_UUID,
  HUMAN_UUID,
  SPACE_UUID,
  GENERAL_CH_ID,
  ISSUE_ID,
  PROJECT_ID,
  THREAD_PARENT_ID,
  activityInbox,
  setupContractHarness,
  trackerSeed,
  versionedIssue,
} from './harness.ts'

async function hoverMessage(page: Page, id: string) {
  const row = page.getByTestId(`message-row-${id}`)
  await expect(row).toBeVisible({ timeout: 15_000 })
  await row.hover()
  return row
}

test('UX 067: a task created from a chat message keeps its source and returns to that exact message', async ({ page }) => {
  const h = await setupContractHarness(page, { docs: trackerSeed() })

  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  const row = await hoverMessage(page, THREAD_PARENT_ID)
  await row.getByRole('button', { name: 'Create task' }).click()

  // The real new-issue form, prefilled from the message and naming where it came from.
  const modal = page.getByTestId('new-issue-modal')
  await expect(modal).toBeVisible()
  await expect(modal).toContainText('From #general')
  await modal.getByRole('button', { name: 'Create issue' }).click()
  await expect(modal).toHaveCount(0)

  // Written to the real board over the transactor, with the source marker in the description.
  await expect
    .poll(() => h.docs.find((d) => d._class === 'tracker:class:Issue')?.description as string | undefined)
    .toContain(`"messageId":"${THREAD_PARENT_ID}"`)
  const created = h.docs.find((d) => d._class === 'tracker:class:Issue')!
  expect(created.title).toBe('Production build is green and live contract is active.')
  expect(created.space).toBe(PROJECT_ID)

  // The issue says where it came from, and that link lands on the exact message.
  await page.goto(`/issues?issue=${created._id}`, { waitUntil: 'domcontentloaded' })
  const source = page.getByRole('button', { name: /Created from #general/ })
  await expect(source).toBeVisible({ timeout: 15_000 })
  await expect(source).toContainText('Created from #general')
  await source.click()
  await expect(page).toHaveURL(new RegExp(`/chat/${GENERAL_CH_ID}`))
  await expect(page.getByTestId(`message-row-${THREAD_PARENT_ID}`)).toHaveAttribute('data-focused', 'true')
  expect(h.pageErrors).toEqual([])
})

test('UX 068 / 069: handing off a message names the new owner and next action, and its approval resolves from the inbox', async ({ page }) => {
  const h = await setupContractHarness(page, { docs: trackerSeed() })

  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  const row = await hoverMessage(page, THREAD_PARENT_ID)
  await row.getByRole('button', { name: 'Hand off work' }).click()

  const modal = page.getByTestId('chat-handoff-modal')
  await expect(modal).toBeVisible()
  await modal.getByText('Full access (auto-approve deliverable)').click()
  await modal.getByTestId('handoff-submit-btn').click()
  await expect(modal).toHaveCount(0)

  // The room hears it as an @mention of the new owner, with the next action spelled out.
  const posted = h.requests.find(
    (r) => r.method === 'POST' && r.path === `/v1/team/channels/${GENERAL_CH_ID}/messages`,
  )!.body as { text: string }
  // It names the real issue it filed (read back from the board), not just the project.
  expect(posted.text).toContain(`<@${DEV_UUID}> Handoff: [ENG-8]`)
  expect(posted.text).toContain(`Next action: <@${DEV_UUID}>: complete work and submit deliverable for approval`)
  expect(posted.text).toContain('Approval required before completion.')

  // The room shows who owns it now and what happens next.
  const strip = page.getByTestId('room-handoff-strip')
  await expect(strip).toContainText('@dev · Production build is green')
  await expect(strip).toContainText('Next action: @dev: complete work and submit deliverable for approval')

  // Filed on the board, waiting on approval in the live inbox; approving clears the queue.
  await expect
    .poll(() => h.docs.find((d) => d._class === 'tracker:class:Issue')?.description as string | undefined)
    .toContain('hanzo:handoff:v1')
  await strip.getByRole('button', { name: /Review handoff/ }).first().click()
  await expect(page).toHaveURL(/\/inbox\?view=approvals/)
  const card = page.getByTestId('approval-inbox-card')
  await expect(card).toHaveCount(1)
  await card.getByTestId('approval-approve-btn').click()
  await expect(page.getByText('No handoffs are waiting on an approval.')).toBeVisible()
  // Approved is finished: the room's strip no longer lists it.
  await page.getByTestId('sidebar-channel-general').click()
  await expect(page.getByTestId(`message-row-${THREAD_PARENT_ID}`)).toBeVisible()
  await expect(page.getByTestId('room-handoff-strip')).toHaveCount(0)
  expect(h.pageErrors).toEqual([])
})

test('UX 068: a chat handoff names the new owner and next action, human to bot and back', async ({ page }) => {
  const h = await setupContractHarness(page, { docs: trackerSeed() })

  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  const textarea = page.getByTestId('team-composer').locator('textarea')
  await textarea.fill('- [ ] @dev Verify webhook retries')
  await page.getByTestId('composer-send-btn').click()
  await page.getByRole('button', { name: 'Run @dev' }).first().click()

  // Bot finished: the reply in the thread hands the work back to the human reviewer.
  await expect
    .poll(() =>
      h.requests.find((r) => r.method === 'POST' && r.path.endsWith('/replies'))?.body as { text?: string } | undefined,
    )
    .toBeTruthy()
  const reply = h.requests.find((r) => r.method === 'POST' && r.path.endsWith('/replies'))!.body as { text: string }
  expect(reply.text).toContain('Next action: Alice Engineer: review deliverable and approve or request changes')

  // In the room, the task card itself names the owner and what happens next.
  const handoff = page.getByTestId('exec-task-handoff').first()
  // The bot delivered and approval is pending: it is waiting on the person, not owned by the bot.
  await expect(handoff).toContainText('Waiting on Alice Engineer · review')
  await expect(handoff).not.toContainText('Owner @dev')
  await expect(handoff).toContainText('Next action: Alice Engineer: review deliverable and approve or request changes')
  await expect(page.getByTestId('room-handoff-strip')).toContainText('Waiting on Alice Engineer · review')
  expect(h.pageErrors).toEqual([])
})

test('UX 068: handing an issue to a person names them and their next action in the drawer', async ({ page }) => {
  const h = await setupContractHarness(page, { docs: [...trackerSeed(), versionedIssue()] })
  await page.goto(`/issues?issue=${ISSUE_ID}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('drawer-next-action')).toContainText(
    'Next action: Alice Engineer: review deliverable and approve or request changes',
    { timeout: 15_000 },
  )
  expect(h.pageErrors).toEqual([])
})

test('UX 070: the latest deliverable stands apart from prior versions, and Open lands on its issue', async ({ page }) => {
  const h = await setupContractHarness(page, { docs: [...trackerSeed(), versionedIssue()] })

  await page.goto('/files', { waitUntil: 'domcontentloaded' })
  const card = page.getByTestId('files-deliverable-card').first()
  await expect(card).toBeVisible({ timeout: 15_000 })
  await expect(card).toContainText('Latest · v2')
  await expect(card).toContainText('Retry counters with per-endpoint labels')
  await expect(card).not.toContainText('First pass: one global retry counter')
  await card.getByText('Prior versions (1)').click()
  await expect(card).toContainText('First pass: one global retry counter')

  await card.getByRole('button', { name: 'Open' }).click()
  await expect(page).toHaveURL(new RegExp(`/issues\\?issue=${ISSUE_ID}`))
  await expect(page.getByText('Latest · v2')).toBeVisible()
  expect(h.pageErrors).toEqual([])
})

test('UX 071: every inbox and home activity row opens the record it is about', async ({ page }) => {
  const h = await setupContractHarness(page, { inbox: activityInbox() })

  // /inbox: each row's Open goes to the exact message, the reply in its thread, or the document.
  const expectations: Array<[string, RegExp]> = [
    ['Production build is green', new RegExp(`/chat/${GENERAL_CH_ID}\\?msg=${THREAD_PARENT_ID}$`)],
    ['Retry metrics are live', new RegExp(`/chat/${GENERAL_CH_ID}\\?thread=${THREAD_PARENT_ID}&msg=reply-77$`)],
    ['Left a note on the architecture spec', /\/spaces\/doc-1$/],
  ]
  for (const [title, url] of expectations) {
    await page.goto('/inbox', { waitUntil: 'domcontentloaded' })
    const open = page.getByRole('button', { name: new RegExp(`^Open ${title}`) })
    await expect(open).toBeVisible({ timeout: 15_000 })
    const nav = page.waitForURL(url)
    await open.click()
    await nav
    if (title === 'Retry metrics are live') {
      // UX 065: a thread-reply mention opens the thread with the reply itself picked out.
      await expect(page.getByTestId('mattermost-thread-rhs')).toBeVisible()
      await expect(page.getByTestId('thread-reply-reply-77')).toHaveAttribute('data-focused', 'true')
    }
  }

  // /home: the same rows, in the sidebar's chronological feed, open the same records.
  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  const row = page.getByTestId('sidebar-workspaces').getByRole('button', { name: /^Production build is green/ })
  await expect(row).toBeVisible({ timeout: 15_000 })
  const nav = page.waitForURL(new RegExp(`/chat/${GENERAL_CH_ID}\\?msg=${THREAD_PARENT_ID}$`))
  await row.click()
  await nav
  await expect(page.getByTestId(`message-row-${THREAD_PARENT_ID}`)).toHaveAttribute('data-focused', 'true')
  expect(h.pageErrors).toEqual([])
})

test('UX 065: an @mention in a message is shown by name and opens that member', async ({ page }) => {
  const h = await setupContractHarness(page, {
    messages: [
      {
        id: 'msg-mention-1',
        channel: GENERAL_CH_ID,
        author: HUMAN_UUID,
        text: `<@${DEV_UUID}> please check the retry graph`,
        mentions: [DEV_UUID],
        createdOn: Date.now() - 5_000,
        replies: 0,
        reactions: [],
        files: [],
      },
    ],
  })
  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  const row = page.getByTestId('message-row-msg-mention-1')
  await expect(row).toContainText('@dev please check the retry graph', { timeout: 15_000 })
  const nav = page.waitForURL(new RegExp(`/chat/with-${DEV_UUID}`))
  await row.getByRole('button', { name: 'Open @dev' }).click()
  await nav
  expect(h.pageErrors).toEqual([])
})

test('UX 065 mobile (390x844): a thread-reply link opens the thread full-width on the reply', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  const h = await setupContractHarness(page, { inbox: activityInbox() })
  await page.goto(`/chat/${GENERAL_CH_ID}?thread=${THREAD_PARENT_ID}&msg=reply-77`, { waitUntil: 'domcontentloaded' })
  const thread = page.getByTestId('mattermost-thread-rhs')
  await expect(thread).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('thread-reply-reply-77')).toHaveAttribute('data-focused', 'true')
  const box = await thread.boundingBox()
  expect(box!.width).toBeGreaterThan(300)
  expect(h.pageErrors).toEqual([])
  await ctx.close()
})

test('an agent with no member account says so instead of offering a chat that does nothing', async ({ page }) => {
  const h = await setupContractHarness(page)
  await page.route(/https:\/\/api\.hanzo\.ai\/v1\/agents$/, (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          json: {
            agents: [
              { id: 'agent-dev-1', name: 'dev', model: 'zen6-coder', description: 'Engineering specialist', instructions: '', status: 'ready', executionMode: 'one-shot' },
              { id: 'agent-qa-9', name: 'qa', model: 'zen6-coder', description: 'QA', instructions: '', status: 'ready', executionMode: 'one-shot' },
            ],
          },
        })
      : route.fallback(),
  )
  await page.goto('/office', { waitUntil: 'domcontentloaded' })
  const qa = page.getByTestId('desk-card-qa')
  await expect(qa).toBeVisible({ timeout: 15_000 })
  await expect(qa).toContainText('Not a member yet')
  await expect(qa.getByRole('button', { name: /^Chat with/ })).toHaveCount(0)
  await expect(page.getByTestId('desk-card-dev').getByRole('button', { name: /^Chat with/ })).toHaveCount(1)
  expect(h.pageErrors).toEqual([])
})

test('mobile (390x844): the room header never draws its tools over the room name', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  const h = await setupContractHarness(page)
  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  // The room name is the first "general" in the stage (the header comes first);
  // located without a test id so the old header is measured the same way.
  const name = page.getByTestId('engineering-main-stage').getByText('general', { exact: true }).first()
  const huddle = page.getByTestId('header-huddle-btn')
  await expect(name).toBeVisible({ timeout: 15_000 })
  await expect(huddle).toBeVisible()
  const [n, t] = await Promise.all([name.boundingBox(), huddle.boundingBox()])
  expect(n!.x + n!.width).toBeLessThanOrEqual(t!.x)
  // Icon-only, but still named for a reader.
  await expect(page.getByRole('button', { name: 'Start Huddle' })).toBeVisible()
  // No column to toggle on a phone, so no Roster control that does nothing.
  await expect(page.getByTestId('chat-header-members-trigger')).toHaveCount(0)
  expect(h.pageErrors).toEqual([])
  await ctx.close()
})

test('PR #62 review 1: the Approvals view says the board is loading, then what it could not read, with no count until it knows', async ({ page }) => {
  let release = () => {}
  const hold = new Promise<void>((r) => (release = r))
  const h = await setupContractHarness(page, {
    docs: trackerSeed(),
    faults: { issues: { hold, error: { code: 'platform:status:Forbidden', message: 'not a member of this project' } } },
  })
  await page.goto('/inbox?view=approvals', { waitUntil: 'domcontentloaded' })
  const stage = page.getByTestId('inbox-workspace')
  await expect(stage).toContainText('Loading the board…', { timeout: 15_000 })
  await expect(stage).not.toContainText('No handoffs are waiting on an approval.')
  await expect(page.getByRole('button', { name: 'Approvals', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Approvals \(\d+\)$/ })).toHaveCount(0)

  release()
  const refused = page.getByTestId('inbox-approvals-error')
  await expect(refused).toContainText("Couldn't read the board")
  await expect(refused).toContainText('not a member of this project')
  await expect(refused.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(stage).not.toContainText('No handoffs are waiting on an approval.')
  expect(h.pageErrors).toEqual([])
})

test('PR #62 review 2: a filed handoff whose message did not post says so, survives Cancel and reload, and Send again posts it once', async ({ page }) => {
  const h = await setupContractHarness(page, { docs: trackerSeed() })
  let fail = true
  const room = `/v1/team/channels/${GENERAL_CH_ID}/messages`
  await page.route(new RegExp(`${room}$`), (route) =>
    route.request().method() === 'POST' && fail ? route.fulfill({ status: 500, json: { error: 'boom' } }) : route.fallback(),
  )
  const issues = () => h.docs.filter((d) => d._class === 'tracker:class:Issue').length
  const posts = () => h.requests.filter((r) => r.method === 'POST' && r.path === room)

  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  const row = await hoverMessage(page, THREAD_PARENT_ID)
  await row.getByRole('button', { name: 'Hand off work' }).click()
  const modal = page.getByTestId('chat-handoff-modal')
  await modal.getByText('Full access (auto-approve deliverable)').click()
  await modal.getByTestId('handoff-submit-btn').click()

  // Filed once, named by its real key; the dialog locks what was filed and offers Send again.
  await expect(modal.getByRole('alert')).toContainText("Filed ENG-8 for dev, but the message didn't post.")
  await expect(modal.getByTestId('handoff-fields')).toHaveAttribute('aria-disabled', 'true')
  await expect(modal.getByTestId('handoff-title-input')).toBeDisabled()
  await expect(modal.getByTestId('handoff-submit-btn')).toContainText('Send again')
  await expect(modal.getByTestId('handoff-submit-btn')).toBeEnabled()
  expect(issues()).toBe(1)
  // No second, separate retry: the room holds no failed bubble of its own.
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)

  // Cancel and reload: the room still says the message was not sent.
  await modal.getByText('Cancel', { exact: true }).click()
  await page.reload({ waitUntil: 'domcontentloaded' })
  const notSent = page.getByTestId('handoff-not-sent')
  await expect(notSent).toContainText('Message not sent', { timeout: 15_000 })

  // Send again posts that one message, once, and files nothing more.
  fail = false
  const before = posts().length
  await notSent.getByRole('button', { name: 'Send again' }).dblclick()
  await expect(page.getByTestId('handoff-not-sent')).toHaveCount(0)
  expect(posts().length - before).toBe(1)
  expect((posts().at(-1)!.body as { text: string }).text).toContain('Handoff: [ENG-8]')
  expect(issues()).toBe(1)
  expect(h.pageErrors).toEqual([])
})

test('PR #62 review 3: on a phone the room strip shows the next action, not only the title', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  const h = await setupContractHarness(page, { docs: trackerSeed() })
  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  const textarea = page.getByTestId('team-composer').locator('textarea')
  await expect(textarea).toBeVisible({ timeout: 15_000 })
  await textarea.fill('- [ ] @dev Verify webhook retries across every regional endpoint')
  await page.getByTestId('composer-send-btn').click()
  await page.getByRole('button', { name: 'Run @dev' }).first().click()
  const next = page.getByTestId('room-handoff-strip').getByText(/^Next action:/)
  await expect(next).toBeVisible({ timeout: 10_000 })
  const box = (await next.boundingBox())!
  expect(box.width).toBeGreaterThan(100)
  expect(box.x + box.width).toBeLessThanOrEqual(390)
  // The exec card keeps its title on a phone.
  const title = page.getByTestId('exec-task-title').first()
  await expect(title).toBeVisible()
  expect((await title.boundingBox())!.width).toBeGreaterThan(60)
  expect(h.pageErrors).toEqual([])
  await ctx.close()
})

test('PR #62 review 7/8: a link to a message not loaded says so; a thread link opens without its parent; closing clears the link', async ({ page }) => {
  const h = await setupContractHarness(page, {
    chat: {
      channels: [
        { id: GENERAL_CH_ID, space: SPACE_UUID, name: 'general', topic: '', kind: 'public', direct: false, private: false, archived: false, members: [HUMAN_UUID, DEV_UUID] },
      ],
      messages: [],
      replies: [
        { id: 'old-reply', channel: GENERAL_CH_ID, thread: 'old-parent', author: DEV_UUID, text: 'An answer to an older message.', mentions: [], createdOn: Date.now() - 1000, replies: 0, reactions: [], files: [] },
      ],
    },
  })
  await page.goto(`/chat/${GENERAL_CH_ID}?msg=not-loaded-123`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('focus-not-loaded')).toContainText("This message is older than what's loaded here.", { timeout: 15_000 })

  await page.goto(`/chat/${GENERAL_CH_ID}?thread=old-parent&msg=old-reply`, { waitUntil: 'domcontentloaded' })
  const thread = page.getByTestId('mattermost-thread-rhs')
  await expect(thread).toBeVisible({ timeout: 15_000 })
  await expect(thread.getByTestId('thread-parent-not-loaded')).toBeVisible()
  await expect(page.getByTestId('thread-reply-old-reply')).toHaveAttribute('data-focused', 'true')

  await thread.getByRole('button', { name: 'Close thread' }).click()
  await expect(page).toHaveURL(new RegExp(`/chat/${GENERAL_CH_ID}$`))
  await expect(page.getByTestId('mattermost-thread-rhs')).toHaveCount(0)
  expect(h.pageErrors).toEqual([])
})

test('PR #62 review 9/10: a strip row opens the issue it filed, and the Inbox tab lives in the URL', async ({ page }) => {
  const h = await setupContractHarness(page, { docs: trackerSeed() })
  await page.goto('/inbox', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /^Mentions/ }).click()
  await expect(page).toHaveURL(/\/inbox\?view=mention$/)
  await page.getByRole('button', { name: /^Approvals/ }).click()
  await expect(page).toHaveURL(/\/inbox\?view=approvals$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/inbox\?view=mention$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/inbox$/)

  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  const row = await hoverMessage(page, THREAD_PARENT_ID)
  await row.getByRole('button', { name: 'Hand off work' }).click()
  await page.getByTestId('chat-handoff-modal').getByTestId('handoff-submit-btn').click()
  const strip = page.getByTestId('room-handoff-strip')
  await expect(strip).toContainText('Production build is green')
  // The row opens the issue it filed.
  await strip.getByRole('button', { name: /Review handoff/ }).first().click()
  await expect(page).toHaveURL(/\/issues\?issue=/)
  expect(h.pageErrors).toEqual([])
})
