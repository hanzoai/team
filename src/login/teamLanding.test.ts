import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const TEAM_LANDING_PATH = new URL('./TeamLanding.tsx', import.meta.url)
const TEAM_MASTHEAD_PATH = new URL('./TeamLandingMasthead.tsx', import.meta.url)
const HERO_TOPOLOGY_PATH = new URL('./HeroTopology.tsx', import.meta.url)
const LANDING_DATA_PATH = new URL('./landingData.ts', import.meta.url)
const RAW_SRC = readFileSync(TEAM_LANDING_PATH, 'utf8')
const MASTHEAD_SRC = readFileSync(TEAM_MASTHEAD_PATH, 'utf8')
const TOPOLOGY_SRC = readFileSync(HERO_TOPOLOGY_PATH, 'utf8')
const DATA_SRC = readFileSync(LANDING_DATA_PATH, 'utf8')
const SRC = RAW_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')

test('TeamLandingMasthead renders pure hanzo wordmark left, focused right-aligned Team nav (no App/Bot/Platform), and outline Sign in', () => {
  assert.doesNotMatch(MASTHEAD_SRC, /HanzoLogoMark/, 'top-left masthead must render pure lowercase hanzo wordmark without leading square mark icon')
  assert.match(MASTHEAD_SRC, /data-slot="wordmark"[\s\S]*?>\s*hanzo\s*<\/a>/, 'top-left wordmark must be pure lowercase hanzo')
  assert.match(MASTHEAD_SRC, /\{ label: 'Features', href: '#features' \}/, 'nav links to #features')
  assert.match(MASTHEAD_SRC, /\{ label: 'Workspace', href: '#workspace' \}/, 'nav links to #workspace')
  assert.match(MASTHEAD_SRC, /\{ label: 'Pricing', href: '#pricing' \}/, 'nav links to #pricing')
  assert.match(MASTHEAD_SRC, /\{ label: 'Docs', href: 'https:\/\/docs\.hanzo\.team' \}/, 'nav links to Team Docs')

  for (const hidden of ['App', 'Bot', 'Platform']) {
    assert.doesNotMatch(
      MASTHEAD_SRC,
      new RegExp(`label:\\s*['"]${hidden}['"]`),
      `Team masthead must hide ${hidden} from top header`,
    )
  }

  assert.match(MASTHEAD_SRC, /data-variant="outline"/, 'Sign in button must be outline style')
  assert.match(
    MASTHEAD_SRC,
    /backgroundColor:\s*['"]transparent['"][\s\S]*?data-testid="masthead-signin"[\s\S]*?Sign in/,
    'Sign in button must have transparent background (outline, not solid white fill)',
  )
  assert.doesNotMatch(MASTHEAD_SRC, /composerAccent/, 'masthead Sign in must not use solid composerAccent fill')
})

test('TeamLanding renders full-height dynamic topology hero without left rail and mounts SignInPanel beside it', () => {
  assert.match(RAW_SRC, /import \{ HeroTopology \} from '\.\/HeroTopology\.tsx'/)
  assert.match(RAW_SRC, /<HeroTopology \/>/)
  assert.match(RAW_SRC, /minHeight:\s*['"]calc\(100dvh - 60px\)['"]/, 'hero must span full viewport height minus 60px masthead')
  assert.doesNotMatch(RAW_SRC, /landing-left-rail/, 'cluttered 224px left sidebar rail must be removed from landing')
  assert.match(RAW_SRC, /import \{ SignInPanel \} from '@hanzo\/ui\/auth\/panel'/)
  assert.match(RAW_SRC, /<SignInPanel/)
  assert.match(RAW_SRC, /signin=\{SITE\}/)
  assert.match(RAW_SRC, /const SOURCE = 'https:\/\/factory\.hanzo\.ai\/hanzoai\/team'/)
  assert.doesNotMatch(RAW_SRC, /HanzoLogoMark/, 'TeamLanding must not render leading square mark icon')
  assert.doesNotMatch(RAW_SRC, /from '~\/shell\/Rail\.tsx'/, 'must not pull signed-in Rail into the landing bundle')
  assert.match(TOPOLOGY_SRC, /data-slot="dots"/, 'HeroTopology must render topological halftone canvas')
})

test('TeamLanding renders 9-tab workspace stage with objectFit contain and non-overlapping Demo bar', () => {
  for (const tab of ['Home', 'Mail', 'Chat', 'Tasks', 'Calendar', 'Docs', 'CRM', 'Calls', 'Agents']) {
    assert.match(DATA_SRC, new RegExp(`label:\\s*'${tab}'`), `SHOWCASE_TABS must include ${tab}`)
  }
  for (const card of ['Chat & Threads', 'Issues & Projects', 'Docs & Drive', 'Mail & Calendar', 'Native CRM', 'Built-in AI Agents']) {
    assert.match(DATA_SRC, new RegExp(`title:\\s*'${card.replace('&', '\\&')}'`), `CAPABILITY_CARDS must include ${card}`)
  }
  assert.doesNotMatch(SRC, /objectFit:\s*['"]cover['"]/, 'Product screenshots must never crop via objectFit: cover')
  assert.match(SRC, /objectFit:\s*['"]contain['"]/, 'Product screenshots must use objectFit: contain')
  assert.match(SRC, /aspectRatio:\s*['"]16 \/ 9['"]/, 'Screenshot frame must preserve natural 16:9 aspect ratio')
  assert.match(
    SRC,
    /data-slot="landing-picture-bar"[\s\S]*?Demo[\s\S]*?data-slot="landing-picture-frame"/,
    'Demo label must live in its own non-overlapping window bar above the screenshot frame',
  )
})
