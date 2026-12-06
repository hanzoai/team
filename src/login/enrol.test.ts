import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { enrolFailure } from './enrol.ts'

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')

test('a failed enrolment says so, with the server reason when there is one', () => {
  assert.equal(enrolFailure(null), 'Setting up your workspace did not work.')
  assert.equal(
    enrolFailure(new Error('not a team session audience')),
    'Setting up your workspace did not work: not a team session audience',
  )
})

test('a failed enrolment never leaves the app for the server sign-in bridge', () => {
  const login = read('./Login.tsx')
  const space = read('../data/space.tsx')
  assert.ok(!/location\.(replace|assign)\(enrol/.test(login), 'no redirect to the bridge')
  assert.ok(!/\benrolment\b/.test(login), 'the gate does not read an enrolment url')
  assert.ok(!space.includes('/auth/openid'), 'the bridge url is gone')
  assert.ok(!/\benrolment[:(]/.test(space) && !space.includes('enrolmentUrl'), 'the space context has no enrolment member')
  assert.ok(login.includes('role="alert"') && login.includes('enrolFailure('), 'the failure is shown in place')
})
