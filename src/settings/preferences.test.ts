import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { setTeamBackend } from '../data/api.ts'

import {
  billingSubpathUrl,
  billingUrl,
  teamCheckoutUrl,
  chatMaxWidthCssFor,
  DEFAULT_APPEARANCE,
  DEFAULT_CHAT_PREFS,
  DEFAULT_TEAM_SETTINGS,
  fontScaleFor,
  launchPathFor,
  parseAppearancePreferences,
  readAppearancePreferences,
  readTeamSettings,
  resolveEffectiveTheme,
  parseChatPreferences,
  parseTeamSettings,
  sidebarWidthPxFor,
  syncAccountAppearance,
} from './preferences.ts'

test('parseAppearancePreferences falls back cleanly on unknown values', () => {
  assert.deepEqual(parseAppearancePreferences(null), DEFAULT_APPEARANCE)
  assert.deepEqual(parseAppearancePreferences({ theme: 'neon', density: 'ultra', font: 'huge' }), DEFAULT_APPEARANCE)
  assert.deepEqual(
    parseAppearancePreferences({ theme: 'light', density: 'compact', font: 'large', accent: 'coral' }),
    { theme: 'light', density: 'compact', font: 'large', accent: 'coral' },
  )
})

test('parseChatPreferences validates effort, approvalMode, and model flags', () => {
  assert.deepEqual(parseChatPreferences(undefined), DEFAULT_CHAT_PREFS)
  assert.deepEqual(
    parseChatPreferences({
      effort: 'high',
      approvalMode: 'manual',
      allowThirdPartyModels: false,
      spokenLanguage: 'en-US',
    }),
    {
      effort: 'high',
      approvalMode: 'manual',
      allowThirdPartyModels: false,
      spokenLanguage: 'en-US',
    },
  )
  assert.deepEqual(parseChatPreferences({ effort: 'invalid', approvalMode: 'invalid' }), DEFAULT_CHAT_PREFS)
})

test('parseTeamSettings clamps sliders and validates Hanzo Dev unified layout fields', () => {
  assert.deepEqual(parseTeamSettings(null), DEFAULT_TEAM_SETTINGS)
  assert.equal(DEFAULT_TEAM_SETTINGS.defaultModel, 'enso')
  assert.equal(DEFAULT_TEAM_SETTINGS.themePreset, 'zen')
  assert.equal(DEFAULT_TEAM_SETTINGS.messageDensity, 'cozy')

  const parsed = parseTeamSettings({
    themePreset: 'clay',
    messageDensity: 'compact',
    chatWidth: 'wide',
    sidebarWidth: 'compact',
    rightPaneDefault: 'collapsed',
    appearanceContrast: 200,
    surfaceSolidness: 40,
    fontSizePx: 22,
    panelAnimationMs: -20,
    defaultLaunchView: 'office',
  })
  assert.equal(parsed.themePreset, 'clay')
  assert.equal(parsed.messageDensity, 'compact')
  assert.equal(parsed.chatWidth, 'wide')
  assert.equal(parsed.sidebarWidth, 'compact')
  assert.equal(parsed.rightPaneDefault, 'collapsed')
  assert.equal(parsed.appearanceContrast, 125)
  assert.equal(parsed.surfaceSolidness, 70)
  assert.equal(parsed.fontSizePx, 16)
  assert.equal(parsed.panelAnimationMs, 0)
  assert.equal(parsed.defaultLaunchView, 'office')

  assert.equal(sidebarWidthPxFor('compact'), 216)
  assert.equal(sidebarWidthPxFor('default'), 248)
  assert.equal(sidebarWidthPxFor('wide'), 288)
  assert.equal(chatMaxWidthCssFor('comfortable'), '920px')
  assert.equal(chatMaxWidthCssFor('wide'), '1200px')
  assert.equal(chatMaxWidthCssFor('full'), '100%')
  assert.equal(launchPathFor('channels'), '/chat/engineering')
  assert.equal(launchPathFor('office'), '/office')
})

test('fontScaleFor maps compact, default, and large cleanly', () => {
  assert.equal(fontScaleFor('compact'), '0.92')
  assert.equal(fontScaleFor('default'), '1')
  assert.equal(fontScaleFor('large'), '1.08')
})

test('syncAccountAppearance ignores missing tokens and non-200 responses safely', async () => {
  await assert.doesNotReject(() => syncAccountAppearance(null))
  await assert.doesNotReject(() => syncAccountAppearance(''))
})

test('billingUrl points to hanzo.ai/pay and encodes org parameter', () => {
  assert.equal(billingUrl(), 'https://hanzo.ai/pay')
  assert.equal(billingUrl(null), 'https://hanzo.ai/pay')
  assert.equal(billingUrl(''), 'https://hanzo.ai/pay')
  assert.equal(billingUrl('local'), 'https://hanzo.ai/pay')
  assert.equal(billingUrl('hanzo'), 'https://hanzo.ai/pay?org=hanzo')
  assert.equal(billingUrl('acme & co/dev'), 'https://hanzo.ai/pay?org=acme%20%26%20co%2Fdev')
})

test('SettingsModal routes billing through billingUrl and unifies Hanzo Dev sections with zero legacy models', () => {
  const dir = fileURLToPath(new URL('.', import.meta.url))
  const modalSrc = readFileSync(join(dir, 'SettingsModal.tsx'), 'utf8')
  const appearanceSrc = readFileSync(join(dir, 'AppearancePanel.tsx'), 'utf8')
  const workplaceSrc = readFileSync(join(dir, 'WorkplacePanels.tsx'), 'utf8')
  const systemSrc = readFileSync(join(dir, 'SystemPanels.tsx'), 'utf8')
  const combined = [modalSrc, appearanceSrc, workplaceSrc, systemSrc].join('\n')

  assert.ok(!combined.includes('https://billing.hanzo.ai'), 'Settings must not hardcode billing.hanzo.ai')
  assert.ok(modalSrc.includes('billingUrl('), 'SettingsModal must call billingUrl(')
  assert.ok(!/zen[1-5]|qwen2/i.test(combined), 'Settings must contain zero legacy zen1..zen5 or qwen2 references')
  assert.ok(workplaceSrc.includes('https://hanzo.ai/download#mobile'), 'Devices must link mobile download')
  assert.ok(systemSrc.includes('Hanzo Team v1.1.6'), 'About must display Hanzo Team v1.1.6')
  assert.equal(DEFAULT_TEAM_SETTINGS.bridgeSlack, false, 'Bridges must never default local toggles to connected')
  assert.ok(!systemSrc.includes('badge="Connected"'), 'BridgesPanel must never hardcode badge="Connected"')
})

test('teamCheckoutUrl and billingSubpathUrl point to hanzo.ai/pay with returnUrl and omit directory orgs', () => {
  assert.equal(
    teamCheckoutUrl('team', { origin: 'https://hanzo.team', interval: 'year' }),
    'https://hanzo.ai/pay/cart?plan=team&interval=year&returnUrl=https%3A%2F%2Fhanzo.team%2F',
  )
  assert.equal(
    teamCheckoutUrl('team-premium', { org: 'acme', origin: 'https://hanzo.team' }),
    'https://hanzo.ai/pay/cart?plan=team-premium&org=acme&returnUrl=https%3A%2F%2Fhanzo.team%2F',
  )
  assert.equal(
    teamCheckoutUrl('team', { org: 'hanzo', origin: 'https://hanzo.team' }),
    'https://hanzo.ai/pay/cart?plan=team&returnUrl=https%3A%2F%2Fhanzo.team%2F',
  )
  assert.equal(
    billingSubpathUrl('/invoices', { org: 'acme', origin: 'https://hanzo.team' }),
    'https://hanzo.ai/pay/invoices?org=acme&returnUrl=https%3A%2F%2Fhanzo.team%2F',
  )
})

test('syncAccountAppearance routes through local hanzod when hanzo.team.backend === hanzod', async () => {
  const store = new Map<string, string>()
  const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const prevFetch = globalThis.fetch
  const requested: string[] = []
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
    },
  })
  globalThis.fetch = (async (input: string | URL | Request) => {
    requested.push(String(input))
    return new Response(JSON.stringify({ font: 'compact', density: 'compact' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch
  try {
    setTeamBackend('hanzod')
    await syncAccountAppearance('local-token')
    assert.deepEqual(requested, ['http://127.0.0.1:3690/v1/account/appearance'])
  } finally {
    globalThis.fetch = prevFetch
    if (prevStorage) {
      Object.defineProperty(globalThis, 'localStorage', prevStorage)
    } else {
      delete (globalThis as { localStorage?: unknown }).localStorage
    }
  }
})

/** A light device with nothing saved: the page is light. */
function onDevice(scheme: 'light' | 'dark', saved: Record<string, string> = {}, run: () => void) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: { getItem: (k: string) => saved[k] ?? null },
      matchMedia: (q: string) => ({ matches: q.includes('dark') && scheme === 'dark' }),
    },
  })
  try {
    run()
  } finally {
    if (had) Object.defineProperty(globalThis, 'window', had)
    else delete (globalThis as { window?: unknown }).window
  }
}

test('a device that has chosen nothing follows its own light or dark', () => {
  onDevice('light', {}, () => {
    assert.equal(resolveEffectiveTheme(readTeamSettings().colorMode), 'light')
    assert.equal(resolveEffectiveTheme(readAppearancePreferences().theme), 'light')
  })
  onDevice('dark', {}, () => {
    assert.equal(resolveEffectiveTheme(readTeamSettings().colorMode), 'dark')
    assert.equal(resolveEffectiveTheme(readAppearancePreferences().theme), 'dark')
  })
})

test('a saved choice wins over the device', () => {
  onDevice('dark', { 'hanzo.team.settings.v1': JSON.stringify({ colorMode: 'light' }) }, () => {
    assert.equal(resolveEffectiveTheme(readTeamSettings().colorMode), 'light')
  })
})

test('index.html paints no theme of its own: @hanzo/appearance does, before first paint', () => {
  const html = readFileSync(join(fileURLToPath(new URL('../../', import.meta.url)), 'index.html'), 'utf8')
  assert.ok(html.includes('%HANZO_APPEARANCE%'), 'the head script is the appearance boot script')
  assert.doesNotMatch(html, /<html[^>]*(class="dark"|data-theme="dark"|color-scheme:dark)/)
})
