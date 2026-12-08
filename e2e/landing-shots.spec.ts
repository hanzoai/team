/**
 * The landing's product pictures follow the page's theme: on a light page every one
 * resolves to its light capture, on a dark page to its dark one (scripts/landing-shots.ts).
 */
import { expect, test } from '@playwright/test'

for (const theme of ['light', 'dark'] as const) {
  test(`on a ${theme} page every product image shows its ${theme} capture`, async ({ page }) => {
    // A choice saved as Team settings saves it, against the opposite device setting: the choice wins.
    await page.emulateMedia({ colorScheme: theme === 'light' ? 'dark' : 'light' })
    await page.addInitScript((t) => {
      localStorage.setItem('hanzo.team.settings.v1', JSON.stringify({ colorMode: t }))
      localStorage.setItem('hanzo.appearance', JSON.stringify({ theme: t }))
    }, theme)
    await page.goto('/landing', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`))

    // Every product picture the panes draw: the one a visitor sees must be this theme's.
    const shown = page.locator('[data-pane] img').locator('visible=true')
    await expect(shown.first()).toBeVisible({ timeout: 15_000 })
    expect(await shown.count()).toBeGreaterThanOrEqual(8)
    for (const img of await shown.all()) {
      await img.scrollIntoViewIfNeeded()
      expect(await img.getAttribute('src')).toMatch(new RegExp(`^/landing/\\w+\\.${theme}\\.webp$`))
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
    }
  })
}
