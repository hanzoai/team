import assert from 'node:assert/strict'
import { test } from 'node:test'

import { inviteEffect, sequencer, type PlanRead } from './seatEffect.ts'
import { homeOrg } from '../data/account.ts'

const read = (
  over: Partial<{ plan: string; active: boolean; seats: number; guests: number; guestLimit: number }> = {},
): PlanRead => ({
  state: 'read',
  plan: { plan: 'pro', active: true, seats: 3, guests: 1, upgradeUrl: 'https://billing.hanzo.ai', ...over },
})
const home = { home: 'hanzo', space: 'hanzo' }

test('a new person is up to one seat, never a definite one', () => {
  for (const role of ['member', 'admin', 'owner'] as const) {
    const e = inviteEffect(read(), role, false, home)
    assert.equal(e.seats, "Up to +1 seat (3 → 4) if they don't already hold a seat in this org")
    assert.equal(e.guests, undefined)
  }
})

test('no numbers when the open space is in another org than the plan read speaks for', () => {
  const e = inviteEffect(read(), 'member', false, { home: 'hanzo', space: 'lux' })
  assert.equal(e.seats, "Seat effect for lux can't be shown here")
  assert.equal(e.plan, '—')
  assert.doesNotMatch(JSON.stringify(e), /\d/)
  assert.match(inviteEffect(read(), 'member', false, { home: null, space: 'hanzo' }).seats, /can't be shown here/)
})

test('guests are two facts side by side, never a count against the per-space cap', () => {
  const e = inviteEffect(read({ guests: 3, guestLimit: 3 }), 'guest', false, home)
  assert.deepEqual(e.guests, ['Guests in this org: 3', 'Plan guest limit per space: 3'])
  assert.doesNotMatch(JSON.stringify(e), / of \d|over|limit of|may be refused/i)
  assert.equal(e.warning, undefined)
})

test('an absent guest limit is "not reported", never "no limit"', () => {
  const e = inviteEffect(read({ guests: 2 }), 'guest', false, home)
  assert.deepEqual(e.guests, ['Guests in this org: 2', 'Guest limit not reported'])
  assert.doesNotMatch(JSON.stringify(e), /no (guest )?limit/i)
})

test('someone added this session changes no seat count', () => {
  assert.equal(inviteEffect(read(), 'guest', true, home).seats, 'No seat change — already added this session')
})

test('the plan reads as licensed only when active', () => {
  assert.equal(inviteEffect(read(), 'member', false, home).plan, 'pro')
  assert.equal(inviteEffect(read({ active: false }), 'member', false, home).plan, 'pro (inactive)')
  assert.equal(inviteEffect(read({ plan: '', active: false }), 'member', false, home).plan, '—')
})

test('a failed plan read is said, never shown as zero seats', () => {
  const e = inviteEffect({ state: 'failed', reason: 'seat count unavailable' }, 'member', false, home)
  assert.equal(e.seats, 'Seat count unavailable')
  assert.match(e.warning ?? '', /seat count unavailable/)
  assert.doesNotMatch(JSON.stringify(e), /\b0\b/)
})

test('owner and admin lines state the org-level cap and imply nothing about owners', () => {
  for (const role of ['owner', 'admin'] as const) {
    const line = inviteEffect(read(), role, false, home).role
    assert.match(line, /A space invite grants at most member at the org level\./)
    assert.doesNotMatch(line, /owners included|anyone/)
  }
})

test('no price appears in any effect', () => {
  const all = (['owner', 'admin', 'member', 'guest'] as const).flatMap((r) => [
    inviteEffect(read({ guestLimit: 1, guests: 1 }), r, false, home),
    inviteEffect({ state: 'failed', reason: 'x' }, r, false, home),
  ])
  assert.doesNotMatch(JSON.stringify(all), /[$€£]|\/mo|per seat|price/i)
})

test('"already added this session" wins over loading, failure and another org', () => {
  const said = 'No seat change — already added this session'
  assert.equal(inviteEffect({ state: 'loading' }, 'member', true, home).seats, said)
  assert.equal(inviteEffect({ state: 'failed', reason: 'x' }, 'member', true, home).seats, said)
  assert.equal(inviteEffect(read(), 'member', true, { home: 'hanzo', space: 'lux' }).seats, said)
})

test('only the newest plan read may land', () => {
  const next = sequencer()
  const first = next()
  const second = next()
  assert.equal(first(), false)
  assert.equal(second(), true)
})

test('homeOrg reads the first org of the token claim, never owner', () => {
  const jwt = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`
  assert.equal(homeOrg(jwt({ owner: 'lux', orgs: [{ org: 'hanzo', role: 'member' }, { org: 'lux' }] })), 'hanzo')
  assert.equal(homeOrg(jwt({ owner: 'hanzo' })), null)
  assert.equal(homeOrg('not-a-jwt'), null)
  assert.equal(homeOrg(null), null)
})
