import assert from 'node:assert/strict'
import { test } from 'node:test'

import { landingLink, landingSlug, mayInvite, unseenOrg, type Invited } from '../data/account.ts'
import { askers, inviteRequest, remember } from './invite.ts'

test('inviteRequest trims and lower-cases the address and carries the space slug', () => {
  assert.deepEqual(inviteRequest('  Bo@Hanzo.AI ', 'admin', 'hanzo'), {
    ok: true,
    email: 'bo@hanzo.ai',
    role: 'admin',
    workspaceUrl: 'hanzo',
  })
})

test('inviteRequest refuses what the server would refuse, in its words', () => {
  assert.deepEqual(inviteRequest('', 'member', 'hanzo'), { ok: false, reason: 'email is required' })
  assert.equal(inviteRequest('bo', 'member', 'hanzo').ok, false)
  assert.deepEqual(inviteRequest('bo@hanzo.ai', 'viewer', 'hanzo'), {
    ok: false,
    reason: 'role must be owner, admin, member or guest',
  })
  assert.deepEqual(inviteRequest('bo@hanzo.ai', 'member', null), { ok: false, reason: 'no space is open' })
})

test('remember keeps one row per person and space, newest first, with the granted role', () => {
  const a: Invited = { invited: 'a@x.io', space: 's1', org: 'o', role: 'guest' }
  const b: Invited = { invited: 'b@x.io', space: 's1', org: 'o', role: 'member' }
  const a2: Invited = { ...a, role: 'admin' }
  assert.deepEqual(remember(remember([], a), b), [b, a])
  assert.deepEqual(remember([b, a], a2), [a2, b])
  assert.equal(remember([a], { ...a, space: 's2' }).length, 2)
})

test('mayInvite admits owner and admin, as selectWorkspace spells them', () => {
  assert.equal(mayInvite('OWNER'), true)
  assert.equal(mayInvite('admin'), true)
  assert.equal(mayInvite('MEMBER'), false)
  assert.equal(mayInvite('GUEST'), false)
  assert.equal(mayInvite(undefined), false)
})

test('the landing link and the landing reader agree on the space', () => {
  const link = landingLink('https://hanzo.team', 'design studio')
  assert.equal(link, 'https://hanzo.team/?space=design%20studio')
  assert.equal(landingSlug(new URL(link).search), 'design studio')
  assert.equal(landingSlug('?space=%20'), null)
  assert.equal(landingSlug(''), null)
})

test('askers names the human owners and admins, never a bot', () => {
  const roster = [
    { name: 'Alice', bot: false, role: 'owner' },
    { name: 'Bo', bot: false, role: 'member' },
    { name: 'dev', bot: true, role: 'admin' },
    { name: 'Cy', bot: false, role: 'admin' },
  ]
  assert.deepEqual(askers(roster), ['Alice', 'Cy'])
})

test('unseenOrg is true only when IAM names an org the listed spaces lack', () => {
  const rows = [{ uuid: 'u', name: 'H', url: 'hanzo', org: 'hanzo', isDisabled: false }]
  assert.equal(unseenOrg([{ org: 'hanzo' }], rows), false)
  assert.equal(unseenOrg([{ org: 'hanzo' }, { org: 'lux' }], rows), true)
  assert.equal(unseenOrg([], rows), false)
})
