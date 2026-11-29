import assert from 'node:assert/strict'
import { test } from 'node:test'

import { inviteEffect, type PlanRead } from './seatEffect.ts'

const read = (over: Partial<{ plan: string; seats: number; guests: number; guestLimit: number }> = {}): PlanRead => ({
  state: 'read',
  plan: { plan: 'pro', active: true, seats: 3, guests: 1, upgradeUrl: 'https://billing.hanzo.ai', ...over },
})

test('a new member, admin or owner adds one seat, from the live count', () => {
  for (const role of ['member', 'admin', 'owner'] as const) {
    const e = inviteEffect(read(), role, false)
    assert.equal(e.seats, '+1 seat (3 → 4)')
    assert.equal(e.guests, undefined)
    assert.equal(e.warning, undefined)
    assert.equal(e.plan, 'pro')
  }
})

test('a guest takes a seat and counts against the guest limit', () => {
  const e = inviteEffect(read({ guests: 1, guestLimit: 3 }), 'guest', false)
  assert.equal(e.seats, '+1 seat (3 → 4)')
  assert.equal(e.guests, 'Guest 2 of 3')
  assert.equal(e.warning, undefined)
})

test('a guest past the limit is warned about, plainly', () => {
  const e = inviteEffect(read({ guests: 3, guestLimit: 3 }), 'guest', false)
  assert.equal(e.guests, 'Guest 4 of 3')
  assert.match(e.warning ?? '', /Over this plan’s limit of 3 guests/)
})

test('a plan with no guest limit says so rather than inventing one', () => {
  const e = inviteEffect(read({ guests: 2 }), 'guest', false)
  assert.equal(e.guests, 'Guest 3 — this plan sets no guest limit')
})

test('someone already in the org changes no seat count', () => {
  const e = inviteEffect(read(), 'guest', true)
  assert.equal(e.seats, 'No seat change — already in this org')
  assert.equal(e.guests, undefined)
})

test('an unverifiable plan shows a dash, never a tier', () => {
  assert.equal(inviteEffect(read({ plan: '' }), 'member', false).plan, '—')
})

test('a failed plan read is said, never shown as zero seats', () => {
  const e = inviteEffect({ state: 'failed', reason: 'seat count unavailable' }, 'member', false)
  assert.equal(e.seats, 'Seat count unavailable')
  assert.equal(e.plan, '—')
  assert.match(e.warning ?? '', /seat count unavailable/)
  assert.doesNotMatch(JSON.stringify(e), /\b0\b/)
})

test('the role line says what owners and admins can do', () => {
  assert.match(inviteEffect(read(), 'owner', false).role, /invite anyone, owners included/)
  assert.match(inviteEffect(read(), 'admin', false).role, /can invite/)
  assert.match(inviteEffect(read(), 'member', false).role, /no inviting/)
})

test('no price appears in any effect', () => {
  const all = (['owner', 'admin', 'member', 'guest'] as const).flatMap((r) => [
    inviteEffect(read({ guestLimit: 1, guests: 1 }), r, false),
    inviteEffect({ state: 'failed', reason: 'x' }, r, false),
  ])
  assert.doesNotMatch(JSON.stringify(all), /[$€£]|\/mo|per seat|price/i)
})
