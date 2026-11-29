import assert from 'node:assert/strict'
import { test } from 'node:test'

import { landingLink, landingSlug, landOn, mayInvite, unseenOrg } from '../data/account.ts'
import { askers, inviteRequest } from './invite.ts'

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

test('mayInvite admits owner and admin, as selectWorkspace spells them', () => {
  assert.equal(mayInvite('OWNER'), true)
  assert.equal(mayInvite('admin'), true)
  assert.equal(mayInvite('MEMBER'), false)
  assert.equal(mayInvite('GUEST'), false)
  assert.equal(mayInvite(undefined), false)
})

test('the landing link and the landing reader agree on the space', () => {
  const link = landingLink('https://hanzo.team', 'design-studio')
  assert.equal(link, 'https://hanzo.team/?space=design-studio')
  assert.equal(landingSlug(new URL(link).search), 'design-studio')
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

test('landingSlug reads only slug-shaped values, never a spoof', () => {
  const spoof = '?space=' + encodeURIComponent('Your account is locked — call +1 555 0100 to restore it')
  assert.equal(landingSlug(spoof), null)
  assert.equal(landingSlug('?space=%3Cscript%3E'), null)
  assert.equal(landingSlug('?space=Hanzo'), null)
  assert.equal(landingSlug('?space=-lead'), null)
  assert.equal(landingSlug('?space=' + 'a'.repeat(63)), 'a'.repeat(63))
  assert.equal(landingSlug('?space=design-2'), 'design-2')
})

const rows = [
  { uuid: '1', name: 'Hanzo', url: 'hanzo', org: 'hanzo', isDisabled: false },
  { uuid: '2', name: 'Design Studio', url: 'design', org: 'hanzo', isDisabled: false },
]

test('landOn opens the linked space and says so when it is a different one', () => {
  assert.deepEqual(landOn('design', rows, 'hanzo', false), { slug: 'design', notice: 'Opened Design Studio from a link.' })
  assert.deepEqual(landOn('design', rows, 'design', false), { slug: 'design', notice: null })
  assert.deepEqual(landOn(null, rows, 'design', false), { slug: 'design', notice: null })
})

test('landOn never echoes an unknown slug, and tells a stranded person to sign in again', () => {
  const missing = landOn('elsewhere', rows, 'hanzo', false)
  assert.equal(missing.slug, 'hanzo')
  assert.doesNotMatch(missing.notice ?? '', /elsewhere/)
  assert.equal(
    landOn('elsewhere', rows, null, true).notice,
    'You were added to a new organization. Sign out and back in to see it.',
  )
})

test('no screen offers the retired hanzo.team/invite/ link, which nothing answers', async () => {
  const { readdir, readFile } = await import('node:fs/promises')
  const root = new URL('../', import.meta.url)
  const files = (await readdir(root, { recursive: true })).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'))
  const offenders: string[] = []
  for (const f of files) if ((await readFile(new URL(f, root), 'utf8')).includes('hanzo.team/invite/')) offenders.push(f)
  assert.deepEqual(offenders, [])
})

test('a backend-minted long slug round-trips through the link (slugify(name)-<8hex>, no cap)', () => {
  const slug = 'quarterly-planning-and-roadmap-review-for-the-platform-team-1a2b3c4d'.padEnd(78, 'x')
  assert.equal(slug.length, 78)
  assert.equal(landingSlug(new URL(landingLink('https://hanzo.team', slug)).search), slug)
})
