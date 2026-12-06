import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { resolveSettingsTab } from './settings/settingsRoute.ts'
import { DEFAULT_TITLE, titleFor } from './title.ts'

const ROOT = new URL('..', import.meta.url).pathname
const INDEX_HTML = readFileSync(join(ROOT, 'index.html'), 'utf8')
const ROUTES_SRC = readFileSync(join(ROOT, 'src/routes.tsx'), 'utf8')
const LANDING_DATA_SRC = readFileSync(join(ROOT, 'src/login/landingData.ts'), 'utf8')
const LANDING_SRC = readFileSync(join(ROOT, 'src/login/TeamLanding.tsx'), 'utf8')
const SKILL_CARD_SRC = readFileSync(join(ROOT, 'src/login/SkillQuickstartCard.tsx'), 'utf8')
const AGENTS_SRC = readFileSync(join(ROOT, 'src/workspaces/AgentsWorkspace.tsx'), 'utf8')

function walkSourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) out.push(...walkSourceFiles(full))
    else if (/\.(ts|tsx|css|html)$/.test(entry) && !entry.endsWith('.test.ts')) out.push(full)
  }
  return out
}

test('index.html ships complete SEO, OpenGraph, and Twitter metadata with live 1200x630 OG image', () => {
  assert.ok(INDEX_HTML.includes(`<title>${DEFAULT_TITLE}</title>`), 'title must match DEFAULT_TITLE')
  assert.ok(INDEX_HTML.includes('name="description"'), 'meta description must be present')
  assert.ok(INDEX_HTML.includes('rel="canonical" href="https://hanzo.team/"'), 'canonical link must be present')

  for (const prop of [
    'og:site_name',
    'og:type',
    'og:url',
    'og:title',
    'og:description',
    'og:image',
    'og:image:width',
    'og:image:height',
    'og:image:alt',
  ]) {
    assert.ok(INDEX_HTML.includes(`property="${prop}"`), `missing OpenGraph tag ${prop}`)
  }

  for (const name of ['twitter:card', 'twitter:site', 'twitter:title', 'twitter:description', 'twitter:image']) {
    assert.ok(INDEX_HTML.includes(`name="${name}"`), `missing Twitter card tag ${name}`)
  }

  assert.ok(INDEX_HTML.includes('https://hanzo.ai/og/team.png'), 'OG/Twitter image must point to live team.png')
  assert.ok(INDEX_HTML.includes('content="1200"') && INDEX_HTML.includes('content="630"'), 'OG dimensions must be 1200x630')
})

test('canonical skill CTA points to live https://hanzoskills.com/hanzo.md and zero broken hanzo.ai/skill.md refs remain', () => {
  assert.ok(
    LANDING_DATA_SRC.includes("HANZO_SKILL_URL = 'https://hanzoskills.com/hanzo.md'"),
    'HANZO_SKILL_URL must point to live https://hanzoskills.com/hanzo.md',
  )
  assert.ok(LANDING_SRC.includes('SkillQuickstartCard'), 'TeamLanding must mount SkillQuickstartCard')
  assert.ok(SKILL_CARD_SRC.includes('TEAM_SKILL_PROMPT'), 'SkillQuickstartCard must render TEAM_SKILL_PROMPT')
  assert.ok(SKILL_CARD_SRC.includes('HANZO_SKILL_URL'), 'SkillQuickstartCard must link HANZO_SKILL_URL')
  assert.ok(LANDING_SRC.includes('HANZO_SKILL_URL'), 'TeamLanding must link HANZO_SKILL_URL')
  assert.ok(AGENTS_SRC.includes('HANZO_SKILL_URL'), 'AgentsWorkspace must surface HANZO_SKILL_URL')

  for (const file of walkSourceFiles(join(ROOT, 'src'))) {
    const content = readFileSync(file, 'utf8')
    assert.equal(
      content.includes('hanzo.ai/skill.md'),
      false,
      `Broken 404 URL hanzo.ai/skill.md found in ${file}`,
    )
  }
})

test('routes handle /agents/:id, /docs/:id, /calendar, /mail, /settings/:tab, /admin without silent /chat bounces', () => {
  for (const routePath of [
    "path: '/agents/:id'",
    "path: '/docs'",
    "path: '/docs/:id'",
    "path: '/calendar'",
    "path: '/mail'",
    "path: '/settings'",
    "path: '/settings/:tab'",
    "path: '/admin'",
    "path: '/admin/:tab'",
  ]) {
    assert.ok(ROUTES_SRC.includes(routePath), `routes.tsx must declare ${routePath}`)
  }

  assert.equal(
    ROUTES_SRC.includes("path: '*', element: <Navigate to=\"/chat\""),
    false,
    'wildcard route must not silently bounce to /chat',
  )
  assert.ok(ROUTES_SRC.includes('WorkspaceNotFound'), 'wildcard route must render WorkspaceNotFound in-shell')
  assert.ok(AGENTS_SRC.includes('useParams()'), 'AgentsWorkspace must read :id param from /agents/:id')
  assert.ok(AGENTS_SRC.includes('agent-deeplink-card'), 'AgentsWorkspace must render focused deep-link card')
})

test('resolveSettingsTab normalizes canonical tabs, legacy aliases, and unknown segments safely', () => {
  assert.equal(resolveSettingsTab(undefined), 'general')
  assert.equal(resolveSettingsTab('appearance'), 'appearance')
  assert.equal(resolveSettingsTab('MODELS'), 'models')
  assert.equal(resolveSettingsTab('billing'), 'access')
  assert.equal(resolveSettingsTab('account'), 'access')
  assert.equal(resolveSettingsTab('node'), 'mcp')
  assert.equal(resolveSettingsTab('ai'), 'models')
  assert.equal(resolveSettingsTab('unknown-tab', 'access'), 'access')
})

test('titleFor returns accurate route-specific tab titles', () => {
  assert.equal(titleFor('/'), DEFAULT_TITLE)
  assert.equal(titleFor('/landing'), DEFAULT_TITLE)
  assert.equal(titleFor('/home'), 'Home — Hanzo Team')
  assert.equal(titleFor('/chat/eng'), 'Chat — Hanzo Team')
  assert.equal(titleFor('/issues'), 'Tasks — Hanzo Team')
  assert.equal(titleFor('/projects/team'), 'Projects — Hanzo Team')
  assert.equal(titleFor('/docs/spec-1'), 'Docs — Hanzo Team')
  assert.equal(titleFor('/calendar'), 'Calendar — Hanzo Team')
  assert.equal(titleFor('/mail'), 'Mail — Hanzo Team')
  assert.equal(titleFor('/crm'), 'CRM — Hanzo Team')
  assert.equal(titleFor('/agents'), 'Agents & Routines — Hanzo Team')
  assert.equal(titleFor('/agents/dev'), '@dev · Agents — Hanzo Team')
  assert.equal(titleFor('/agents/@fin'), '@fin · Agents — Hanzo Team')
  assert.equal(titleFor('/settings'), 'Settings — Hanzo Team')
  assert.equal(titleFor('/settings/appearance'), 'Settings — Hanzo Team')
  assert.equal(titleFor('/admin'), 'Admin & Access — Hanzo Team')
  assert.equal(titleFor('/does-not-exist'), 'Route Not Found — Hanzo Team')
})
