import assert from 'node:assert/strict'
import { test } from 'node:test'

import { Denied, unseenOrg } from './account.ts'

test('Denied marks account:status:Unauthorized as unauthorized and other refusals as not', () => {
  const unauth = new Denied('account:status:Unauthorized', 'no account')
  assert.equal(unauth.unauthorized, true)

  const unknown = new Denied('account:status:UnknownMethod', 'enrol')
  assert.equal(unknown.unauthorized, false)
})

test('unseenOrg answers false, not a throw, when getMemberships replies with something that is not a list', () => {
  const rows = [{ uuid: 's-1', name: 'Hanzo', url: 'hanzo', org: 'hanzo', isDisabled: false }]
  for (const odd of [null, undefined, {}, { result: [] }, 'nope']) {
    assert.equal(unseenOrg(odd as never, rows), false)
  }
  assert.equal(unseenOrg([{ org: 'acme' }] as never, rows), true)
})
