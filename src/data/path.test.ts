import assert from 'node:assert/strict'
import { test } from 'node:test'

import { unslashed, unslashLocation } from './path.ts'

test('unslashed drops the trailing slash a static server adds, and keeps the root', () => {
  assert.equal(unslashed('/auth/callback/'), '/auth/callback')
  assert.equal(unslashed('/auth/callback'), '/auth/callback')
  assert.equal(unslashed('/inbox//'), '/inbox')
  assert.equal(unslashed('/'), '/')
  assert.equal(unslashed('//'), '/')
  assert.equal(unslashed(''), '')
})

test('unslashLocation rewrites the address in place and keeps the code, state and hash', () => {
  const calls: unknown[][] = []
  const g = globalThis as Record<string, unknown>
  g.window = {
    location: { pathname: '/auth/callback/', search: '?code=c&state=s', hash: '#x' },
    history: { state: { k: 1 }, replaceState: (...args: unknown[]) => calls.push(args) },
  }
  try {
    unslashLocation()
    assert.deepEqual(calls, [[{ k: 1 }, '', '/auth/callback?code=c&state=s#x']])

    calls.length = 0
    ;(g.window as { location: { pathname: string } }).location.pathname = '/auth/callback'
    unslashLocation()
    assert.deepEqual(calls, [])
  } finally {
    delete g.window
  }
})
