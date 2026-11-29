import assert from 'node:assert/strict'
import { test } from 'node:test'

import { planeError } from './refusal.ts'

test('a refused plane call reads as its message and code, never "[object Object]"', () => {
  assert.equal(planeError({ message: 'forbidden: not a member', code: 403 }).message, 'forbidden: not a member (403)')
  assert.equal(
    planeError({ code: 'platform:status:Forbidden', params: { message: 'no access' } }).message,
    'no access (platform:status:Forbidden)',
  )
  assert.equal(planeError({ code: 'platform:status:Unknown' }).message, 'platform:status:Unknown')
  assert.equal(planeError('plain words').message, 'plain words')
  assert.notEqual(planeError({ detail: 1 }).message, '[object Object]')
})
