import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import {
  ALL_CATEGORIES,
  appsForCategory,
  appsForCollection,
  COLLECTIONS,
  findCollectionOrCategory,
  findTeamApp,
  POPULAR_CATEGORIES,
  SECTIONS,
  TEAM_APPS,
} from './directory.ts'

const ROOT = new URL('../', import.meta.url).pathname
const SURFACES_TS = readFileSync(join(ROOT, 'shell/surfaces.ts'), 'utf8')
const ROUTES_TSX = readFileSync(join(ROOT, 'routes.tsx'), 'utf8')

test('Hanzo Team declares Apps Marketplace surface and routes at /apps', () => {
  assert.ok(SURFACES_TS.includes("id: 'apps'"))
  assert.ok(SURFACES_TS.includes("path: '/apps'"))
  assert.ok(ROUTES_TSX.includes("path: '/apps'"))
  assert.ok(ROUTES_TSX.includes("path: '/apps/collections/:slug'"))
  assert.ok(ROUTES_TSX.includes("path: '/apps/categories/:slug'"))
  assert.ok(ROUTES_TSX.includes("path: '/apps/manage'"))
  assert.ok(ROUTES_TSX.includes("path: '/apps/build'"))
  assert.ok(ROUTES_TSX.includes("path: '/apps/partners'"))
  assert.ok(ROUTES_TSX.includes("path: '/apps/contact'"))
  assert.ok(ROUTES_TSX.includes("path: '/apps/:appId'"))
  assert.ok(!ROUTES_TSX.includes("path: '/apps', element: <Navigate"))
})

test('Hanzo Team Apps directory covers every Slack Marketplace category, collection, section, and app', () => {
  assert.deepEqual(
    POPULAR_CATEGORIES.map((c) => c.title),
    ['Analytics', 'Communication', 'Developer Tools', 'HR & Team Culture', 'Productivity', 'Social & Fun'],
  )
  assert.deepEqual(
    COLLECTIONS.map((c) => c.title),
    ['Workflow automation', 'Office 365', 'Google Workspace', 'AgentExchange'],
  )
  assert.equal(SECTIONS.length, 9)
  assert.ok(TEAM_APPS.length >= 36)

  for (const col of COLLECTIONS) {
    assert.ok(findCollectionOrCategory(col.slug))
    assert.ok(appsForCollection(col.slug).length >= 3, `${col.slug} has apps`)
  }
  for (const sec of SECTIONS) {
    assert.ok(findCollectionOrCategory(sec.slug))
    assert.ok(appsForCollection(sec.slug).length >= 3, `${sec.slug} has apps`)
  }
  for (const cat of ALL_CATEGORIES) {
    assert.ok(findCollectionOrCategory(cat.slug))
    assert.ok(appsForCategory(cat.slug).length >= 1, `${cat.slug} has apps`)
  }

  for (const id of [
    'claude',
    'adobe',
    'muse',
    'gamma',
    'perplexity-computer',
    'maia',
    'github',
    'replit',
    'datadog',
    'linear',
    'figma',
    'zapier',
    'polly',
    'canva',
    'devin',
    'coco',
    '1password',
    'jira-integration',
    'docusign',
    'donut',
    'culture-amp',
    'loom',
    'ipoll',
    'asana',
    'google-calendar',
    'google-drive',
    'zoom',
    'outlook-calendar',
    'onedrive-sharepoint',
    'microsoft-teams-calls',
    'amazon-q-developer',
    'slack-for-gmail',
    'slack-for-outlook',
    'chatlio',
    'otter-ai',
    'superhuman-docs',
  ]) {
    assert.ok(findTeamApp(id), `missing app ${id}`)
  }
})
