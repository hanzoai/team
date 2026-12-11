import { expect, test } from '@playwright/test'
import { GENERAL_CH_ID, setupContractHarness } from './harness.ts'

/**
 * A menu opens from a pointer and from the keyboard. Each of these toggled its
 * own state inside a `Popover.Trigger` that toggles it too, so one press opened
 * and shut it: they opened from Enter and never from a click.
 */
const MENUS = [
  'rail-surface-more',
  'guild-org-switcher',
  'sidebar-org-switcher-trigger',
  'sidebar-account-org-pill',
  'composer-mention-toggle',
  'composer-slash-toggle',
  'composer-model-selector',
] as const

test('every shell and composer menu opens from a click and from Enter', async ({ page }) => {
  await setupContractHarness(page)
  await page.goto(`/chat/${GENERAL_CH_ID}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('engineering-main-stage')).toBeVisible({ timeout: 15_000 })

  for (const id of MENUS) {
    const menu = page.getByTestId(id)
    await expect(menu, id).toHaveAttribute('aria-expanded', 'false')

    await menu.click()
    await expect(menu, `${id} by click`).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(menu, id).toHaveAttribute('aria-expanded', 'false')

    await menu.focus()
    await page.keyboard.press('Enter')
    await expect(menu, `${id} by Enter`).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(menu, id).toHaveAttribute('aria-expanded', 'false')
  }

  // What the menu holds is reachable: a surface that lives only under More.
  await page.getByTestId('rail-surface-more').click()
  await page.getByTestId('rail-surface-directory').click()
  await expect(page).toHaveURL(/\/directory$/)
})
