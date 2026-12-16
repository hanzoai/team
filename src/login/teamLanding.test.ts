import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const TEAM_LANDING_PATH = new URL('./TeamLanding.tsx', import.meta.url)
const TEAM_MASTHEAD_PATH = new URL('./TeamLandingMasthead.tsx', import.meta.url)
const RAW_SRC = readFileSync(TEAM_LANDING_PATH, 'utf8')
const MASTHEAD_SRC = readFileSync(TEAM_MASTHEAD_PATH, 'utf8')
const SRC = RAW_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')

test('TeamLanding renders product captures with objectFit contain and never crops the workspace sidebar horizontally', () => {
  assert.doesNotMatch(
    SRC,
    /objectFit:\s*['"]cover['"]/,
    'Product screenshots must never use objectFit: "cover", which crops the workspace sidebar and content edges',
  )
  assert.match(
    SRC,
    /objectFit:\s*['"]contain['"]/,
    'Product screenshots must use objectFit: "contain" inside a 16:9 frame so the full workspace stays visible across viewports',
  )
  assert.match(SRC, /aspectRatio:\s*['"]16 \/ 9['"]/, 'Screenshot frame must preserve natural 16:9 aspect ratio')
})

test('TeamLanding places the Demo label outside the screenshot frame so it never overlaps workspace controls', () => {
  assert.match(
    SRC,
    /data-slot="landing-picture-bar"[\s\S]*?Demo[\s\S]*?data-slot="landing-picture-frame"/,
    'Demo label must live in its own non-overlapping window bar above the screenshot frame',
  )
})

test('TeamLanding mounts shared SignInPanel beside the hero, links Factory source, and keeps workspace lazy-split', () => {
  assert.match(RAW_SRC, /import \{ SignInPanel \} from '@hanzo\/ui\/auth\/panel'/)
  assert.match(RAW_SRC, /<SignInPanel/)
  assert.match(RAW_SRC, /signin=\{SITE\}/)
  assert.match(RAW_SRC, /const SOURCE = 'https:\/\/factory\.hanzo\.ai\/hanzoai\/team'/)
  assert.doesNotMatch(RAW_SRC, /HanzoLogoMark/, 'TeamLanding must not render leading square mark icon')
  assert.doesNotMatch(MASTHEAD_SRC, /HanzoLogoMark/, 'top-left masthead must render pure lowercase hanzo wordmark without leading square mark icon')
  assert.match(MASTHEAD_SRC, /data-slot="wordmark"[\s\S]*?>\s*hanzo\s*<\/a>/, 'top-left wordmark must be pure lowercase hanzo')
  assert.match(MASTHEAD_SRC, /\{ label: 'Team', href: '#top' \}/, 'nav starts with Team self-anchor')
  assert.match(MASTHEAD_SRC, /\{ label: 'Features', href: '#features' \}/, 'nav links to #features')
  assert.match(MASTHEAD_SRC, /\{ label: 'Pricing', href: '#pricing' \}/, 'nav links to #pricing')
  assert.doesNotMatch(RAW_SRC, /from '~\/shell\/Rail\.tsx'/, 'must not pull signed-in Rail into the landing bundle')
  assert.match(RAW_SRC, /<SkillQuickstartCard \/>/)
})
