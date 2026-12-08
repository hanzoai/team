/**
 * Captures the product pictures the signed-out landing shows, from the real app:
 * `public/landing/<screen>.<theme>.webp`, one light and one dark per screen.
 *
 *   node --experimental-strip-types scripts/landing-shots.ts [baseURL]
 *
 * Serve the build first, as the e2e specs do: `pnpm build && node e2e/serve-dist.mjs`
 * (default base http://127.0.0.1:4179). The app runs against the e2e contract harness,
 * so its rows are the fixtures the e2e specs use: every picture is labelled Demo. The
 * cookie notice is closed through its own button, the theme is the app's own saved
 * preference, and the browser's canvas encodes the webp.
 * Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH to use a local Chromium.
 */
import { writeFile } from 'node:fs/promises'
import { chromium, type Page } from '@playwright/test'

import { GENERAL_CH_ID, THREAD_PARENT_ID, setupContractHarness, trackerSeed, versionedIssue } from '../e2e/harness.ts'
import { SHOTS } from '../src/login/shots.ts'

const BASE = process.argv[2] ?? 'http://127.0.0.1:4179'
const OUT = new URL('../public/landing/', import.meta.url).pathname
const WIDTH = 1280
const HEIGHT = 720
const SCALE = 2
const QUALITY = 0.8

/**
 * Where each landing picture is taken, and what is done there first. A screen with no
 * fixture behind it would show an empty state, so the nearest screen that has one stands
 * in: the triage inbox for mail, the channel (its Start Huddle, the huddle rooms) for
 * calls, since every call screen names its media vendor. Sheets and canvas are filled
 * through the app's own buttons. CRM has no fixture: it shows the account's beta gate.
 */
const SCREENS: Record<keyof typeof SHOTS, { path: string; act?: (page: Page) => Promise<void> }> = {
  home: { path: '/home' },
  chat: {
    path: `/chat/${GENERAL_CH_ID}`,
    act: (page) => page.getByTestId(`open-thread-bar-${THREAD_PARENT_ID}`).click(),
  },
  mail: { path: '/inbox' },
  tasks: { path: '/issues' },
  docs: { path: '/spaces' },
  calendar: { path: '/calendar' },
  calls: { path: `/chat/${GENERAL_CH_ID}` },
  agents: { path: '/agents', act: (page) => page.getByText(/^Agents \(\d+\)$/).click() },
  crm: { path: '/crm' },
  sheets: { path: '/studio/spreadsheet', act: (page) => page.getByRole('button', { name: 'Spreadsheet', exact: true }).click() },
  canvas: {
    path: '/canvas',
    act: async (page) => {
      await page.getByText('+ Doc', { exact: true }).click()
      await page.getByText('+ Channel', { exact: true }).click()
    },
  },
}

/** PNG to webp through the page's own canvas encoder. */
async function webp(page: Page, png: Buffer): Promise<Buffer> {
  const b64 = await page.evaluate(
    async ([data, q]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${data}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      c.getContext('2d')!.drawImage(img, 0, 0)
      const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/webp', q))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      return btoa(s)
    },
    [png.toString('base64'), QUALITY] as const,
  )
  return Buffer.from(b64, 'base64')
}

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH })
const encoder = await (await browser.newContext()).newPage()

for (const theme of ['light', 'dark'] as const) {
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: SCALE })
  // The saved choice, as Team settings writes it: both keys, so nothing reads it as unchosen.
  await ctx.addInitScript((t) => {
    localStorage.setItem('hanzo.team.settings.v1', JSON.stringify({ colorMode: t }))
    localStorage.setItem('hanzo.appearance', JSON.stringify({ theme: t }))
  }, theme)
  const page = await ctx.newPage()
  await setupContractHarness(page, { docs: [...trackerSeed(), versionedIssue()] })
  // The harness refuses the notice only when it blocks a click; here it is closed explicitly.
  const close = page.getByRole('button', { name: 'Close and use essential cookies only' })
  await page.removeLocatorHandler(close)
  for (const [name, { path, act }] of Object.entries(SCREENS)) {
    await page.goto(BASE + path, { waitUntil: 'domcontentloaded' })
    await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {})
    // The notice opens a moment after boot; refused once, it stays closed for the context.
    if (name === 'home') await close.waitFor({ timeout: 10_000 }).catch(() => {})
    if (await close.isVisible()) await close.dispatchEvent('click')
    await act?.(page)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(800)
    for (const label of ['Cookie notice', 'Cookie preferences']) {
      if (await page.getByLabel(label, { exact: true }).isVisible()) throw new Error(`${theme}/${name}: ${label} still open`)
    }
    const shown = await page.evaluate(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'))
    if (shown !== theme) throw new Error(`${theme}/${name}: page is ${shown}`)
    const out = await webp(encoder, await page.screenshot())
    await writeFile(`${OUT}${name}.${theme}.webp`, out)
    console.log(`${name}.${theme}.webp ${out.length}`)
  }
  await ctx.close()
}
await browser.close()
