import { deepEqual, equal, rejects } from 'node:assert/strict'
import { test } from 'node:test'

import { sendHandoff } from './send.ts'
import { getHandoffs, resetHandoffStore } from './store.ts'

const dev = { id: 'u-dev', name: 'dev', kind: 'bot' as const }
const me = { id: 'u-me', name: 'Alice', kind: 'person' as const }
const base = { title: 'Audit the build', brief: 'Check size', handedOffBy: 'Alice', approvalRequired: true }

test('a handoff to somebody posts @owner in its room, then lands in the inbox', async () => {
  resetHandoffStore('send-test-1')
  const posts: Array<[string, string]> = []
  const rec = await sendHandoff({ ...base, owner: dev, room: { id: 'dm-dev', name: 'dev' } }, async (room, text) => {
    posts.push([room, text])
    return true
  }, 1000)
  equal(posts.length, 1)
  equal(posts[0]![0], 'dm-dev')
  equal(posts[0]![1].split('\n')[0], '@dev Handoff: Audit the build')
  equal(rec.meta.owner.id, 'u-dev')
  equal(rec.meta.sourceRoomId, 'dm-dev')
  deepEqual(getHandoffs().map((h) => h.id), ['chat:dm-dev:1000'])
})

test('work you take yourself is recorded and posted nowhere', async () => {
  resetHandoffStore('send-test-2')
  let posted = 0
  const rec = await sendHandoff({ ...base, owner: me }, async () => {
    posted++
    return true
  }, 2000)
  equal(posted, 0)
  equal(rec.meta.sourceRoomId, undefined)
  deepEqual(getHandoffs().map((h) => h.id), ['self:u-me:2000'])
})

test('a message that does not land records nothing', async () => {
  resetHandoffStore('send-test-3')
  await rejects(sendHandoff({ ...base, owner: dev, room: { id: 'dm-dev', name: 'dev' } }, async () => false), /did not reach dev/)
  deepEqual(getHandoffs(), [])
})
