import { deepEqual, equal } from 'node:assert/strict'
import { test } from 'node:test'

import { assignable, initialOwner, isBot, kindLabel, ownerOf } from './bots.ts'
import { hasAccount } from '../workspace/mappers.ts'
import { isDmBetween } from '../workspace/store.ts'
import { counts, directory } from './directory.ts'

// Rows in the shape GET /v1/team/members answers (cloud apps/team members.go).
const roster = [
  { id: 'u-ada', name: 'Ada Lovelace', bot: false, active: true },
  { id: 'u-dev', name: 'dev', bot: true, active: true },
  { id: 'u-grace', name: 'Grace Hopper', bot: false, active: true },
  { id: 'u-cyber', name: 'cyber', bot: true, active: true },
  { id: 'agent:a-9', name: 'nightly', bot: true, active: false },
]

test('a member is a bot only when the server says so', () => {
  equal(isBot({ bot: true }), true)
  equal(isBot({ bot: false }), false)
  equal(isBot({}), false)
  equal(isBot({ bot: null }), false)
  equal(kindLabel({ bot: true }), 'Bot')
  equal(kindLabel({ bot: false }), 'Person')
})

test('the directory is People then Bots, each by name, offline agents included', () => {
  deepEqual(
    directory(roster).map((g) => [g.title, g.members.map((m) => m.name)]),
    [
      ['People', ['Ada Lovelace', 'Grace Hopper']],
      ['Bots', ['cyber', 'dev', 'nightly']],
    ],
  )
})

test('a filter keeps only its own section, even when that section is empty', () => {
  deepEqual(directory(roster, 'bot').map((g) => g.title), ['Bots'])
  deepEqual(directory(roster, 'person').map((g) => g.title), ['People'])
  deepEqual(directory(roster.filter((m) => !m.bot), 'bot'), [{ kind: 'bot', title: 'Bots', members: [] }])
})

test('the filter chips count every row, as the sidebar does', () => {
  deepEqual(counts(roster), { all: 5, bot: 3, person: 2 })
})

test('a handoff owner takes its kind from the same predicate', () => {
  deepEqual(ownerOf({ id: 'u-dev', name: 'dev', bot: true }), { id: 'u-dev', name: 'dev', kind: 'bot' })
  deepEqual(ownerOf({ id: 'u-ada', name: 'Ada', avatar: 'f1' }), { id: 'u-ada', name: 'Ada', kind: 'person', face: 'f1' })
})

test('work can be handed to live, named members, bots first', () => {
  const people = [...roster.map((m) => ({ ...m, gone: !m.active })), { id: 'u-x', name: '  ', bot: false }]
  deepEqual(assignable(people).map((p) => p.name), ['cyber', 'dev', 'Ada Lovelace', 'Grace Hopper'])
  equal(hasAccount({ id: 'agent:a-9' }), false)
  equal(hasAccount({ id: 'u-dev' }), true)
})

test('a handoff opened on a row is addressed to that row', () => {
  const choices = assignable(roster.map((m) => ({ ...m, gone: !m.active })))
  equal(initialOwner(choices, 'u-grace'), 'u-grace')
})

test('with nobody asked for, a handoff is addressed to nobody until the sender picks', () => {
  // Regression: it fell back to the first choice, so work silently went to
  // whichever bot sorted first.
  const choices = assignable(roster.map((m) => ({ ...m, gone: !m.active })))
  equal(initialOwner(choices), '')
  equal(initialOwner(choices, 'u-not-on-roster'), '')
})

test('a DM is the one between me and the target only when its members are exactly us', () => {
  const me = 'u-me'
  // The 1:1 with the target.
  equal(isDmBetween(['u-me', 'u-dev'], me, 'u-dev'), true)
  equal(isDmBetween(['u-dev', 'u-me'], me, 'u-dev'), true)
  // Another 1:1 contains me but is not the one with the target.
  equal(isDmBetween(['u-me', 'u-dev'], me, 'u-grace'), false)
  // Every DM contains me: none of them is my DM with myself unless it is only me.
  equal(isDmBetween(['u-me', 'u-dev'], me, 'u-me'), false)
  equal(isDmBetween(['u-me'], me, 'u-me'), true)
  // A group DM is not the 1:1.
  equal(isDmBetween(['u-me', 'u-dev', 'u-grace'], me, 'u-dev'), false)
  // Unknown members match nothing; the server is asked instead.
  equal(isDmBetween(undefined, me, 'u-dev'), false)
  equal(isDmBetween([], me, 'u-dev'), false)
})
