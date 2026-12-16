import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const TEAM_LANDING_PATH = new URL('./TeamLanding.tsx', import.meta.url)
const RAW_SRC = readFileSync(TEAM_LANDING_PATH, 'utf8')
const SRC = RAW_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')

test('TeamLanding renders product captures with objectFit contain and never crops the workspace sidebar horizontally', () => {
  assert.doesNotMatch(
    SRC,
    /objectFit:\s*['"]cover['"]/,
    'Product screenshots must never use objectFit: "cover", which crops the workspace sidebar and content edges',
  )
  assert.doesNotMatch(
    SRC,
    /focus\s*=\s*["']35%\s+top["']/,
    'Hero home screenshot must not apply a 35% horizontal crop offset that slices through Home / Last hour / Alice Engineer',
  )
  assert.match(
    SRC,
    /objectFit:\s*['"]contain['"]/,
    'Product screenshots must use objectFit: "contain" inside a 16:9 frame so the full workspace stays visible across viewports',
  )
  assert.match(SRC, /aspectRatio:\s*['"]16 \/ 9['"]/, 'Screenshot frame must preserve natural 16:9 aspect ratio')
})

test('TeamLanding places the Demo chip outside the screenshot frame so it never overlaps top-left workspace controls', () => {
  assert.doesNotMatch(
    SRC,
    /<Chip[^>]*position="absolute"[^>]*t=\{12\}[^>]*l=\{12\}/,
    'Demo chip must not be absolutely overlaid on top-left (t=12, l=12) over the Home tab / sidebar',
  )
  assert.match(
    SRC,
    /data-slot="landing-picture-bar"[\s\S]*?<Chip[^>]*>\s*Demo\s*<\/Chip>[\s\S]*?data-slot="landing-picture-frame"/,
    'Demo chip must live in its own non-overlapping bar above the screenshot frame',
  )
})

test('the landing hero explains Team and keeps signup and source paths distinct', () => {
  assert.match(RAW_SRC, /<Display>Work together with AI\.<\/Display>/)
  assert.match(RAW_SRC, /<Signs hero \/>/)
  assert.match(RAW_SRC, /const SIGN_IN = '\/login'/)
  assert.match(RAW_SRC, /const SOURCE = 'https:\/\/factory\.hanzo\.ai\/hanzoai\/team'/)
  assert.match(RAW_SRC, /href=\{hero \? SOURCE : DOCS\}/)
})
