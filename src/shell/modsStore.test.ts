import assert from 'node:assert/strict'
import test from 'node:test'

import {
  getWorkspaceMods,
  patchWorkspaceMods,
  removeCreateMod,
  resetWorkspaceMods,
  setModThemeVar,
  upsertCreateMod,
} from './modsStore.ts'

test('per-org and per-user mods merge cleanly with user overriding org and clean reset', () => {
  resetWorkspaceMods('org')
  resetWorkspaceMods('user')

  patchWorkspaceMods('org', {
    homeHeading: 'Acme Command Center',
    composerPlaceholder: 'Ask Acme agents…',
  })
  assert.equal(getWorkspaceMods().homeHeading, 'Acme Command Center')
  assert.equal(getWorkspaceMods().composerPlaceholder, 'Ask Acme agents…')

  // User layer overrides org layer cleanly
  patchWorkspaceMods('user', { homeHeading: 'Ship Mode' })
  assert.equal(getWorkspaceMods().homeHeading, 'Ship Mode')
  assert.equal(getWorkspaceMods().composerPlaceholder, 'Ask Acme agents…')

  const orgMod = upsertCreateMod('org', {
    label: 'RFC Brief',
    description: 'Create an org RFC markdown doc',
    kind: 'doc',
    template: '# RFC\n\n## Context',
  })
  const userMod = upsertCreateMod('user', {
    label: 'Daily Digest',
    description: 'Summarize today across #engineering',
    kind: 'prompt',
    template: 'Summarize #engineering updates today',
  })
  assert.equal(getWorkspaceMods().createMods.length, 2)
  assert.equal(getWorkspaceMods().createMods.some((m) => m.id === orgMod.id && m.scope === 'org'), true)
  assert.equal(getWorkspaceMods().createMods.some((m) => m.id === userMod.id && m.scope === 'user'), true)

  setModThemeVar('user', '--team-pane-round', '14px')
  assert.equal(getWorkspaceMods().themeVars['--team-pane-round'], '14px')

  removeCreateMod('user', userMod.id)
  assert.equal(getWorkspaceMods().createMods.length, 1)

  resetWorkspaceMods('user')
  resetWorkspaceMods('org')
  assert.equal(getWorkspaceMods().homeHeading, 'What should we work on?')
  assert.equal(getWorkspaceMods().createMods.length, 0)
})
