import { deepEqual, equal, rejects } from 'node:assert/strict'
import { test } from 'node:test'

import type { HandoffMeta } from './handoff.ts'
import { sendHandoff } from './send.ts'
import { getHandoffs, resetHandoffStore } from './store.ts'

const dev = { id: 'u-dev', name: 'dev', kind: 'bot' as const }
const room = { id: 'dm-dev', name: 'dev' }
const base = { title: 'Audit the build', brief: 'Check size', handedOffBy: 'Alice', approvalRequired: true, owner: dev, room }
const landed = async () => true

test('a handoff posts @owner in its room, then lands in the inbox', async () => {
  resetHandoffStore('send-test-1')
  const posts: Array<[string, string]> = []
  const rec = await sendHandoff(base, async (r, text) => {
    posts.push([r, text])
    return true
  }, { now: 1000 })
  equal(posts.length, 1)
  equal(posts[0]![0], 'dm-dev')
  equal(posts[0]![1].split('\n')[0], '@dev Handoff: Audit the build')
  equal(rec.meta.sourceRoomId, 'dm-dev')
  equal(rec.issueId, undefined)
  deepEqual(getHandoffs().map((h) => h.id), ['chat:dm-dev:1000'])
})

test('an issue key is named in the message and kept on the record', async () => {
  resetHandoffStore('send-test-2')
  let text = ''
  const rec = await sendHandoff({ ...base, issueKey: 'ENG' }, async (_r, t) => {
    text = t
    return true
  })
  equal(text.split('\n')[0], '@dev Handoff: [ENG] Audit the build')
  equal(rec.issueKey, 'ENG')
})

test('track runs only when given, after the post, with the handoff meta', async () => {
  resetHandoffStore('send-test-3')
  const order: string[] = []
  let seen: HandoffMeta | null = null
  await sendHandoff(base, async () => {
    order.push('post')
    return true
  }, {
    track: async (meta) => {
      order.push('track')
      seen = meta
    },
  })
  deepEqual(order, ['post', 'track'])
  equal((seen as HandoffMeta | null)?.owner.id, 'u-dev')
  // Without track, nothing else is called and the record still lands.
  resetHandoffStore('send-test-3b')
  await sendHandoff(base, landed)
  equal(getHandoffs().length, 1)
})

test('the record carries the issue track filed', async () => {
  resetHandoffStore('send-test-4')
  const rec = await sendHandoff({ ...base, issueKey: 'ENG' }, landed, {
    track: async () => ({ issueId: 'issue-42', issueKey: 'ENG-42' }),
  })
  equal(rec.issueId, 'issue-42')
  equal(rec.issueKey, 'ENG-42')
  equal(getHandoffs()[0]?.issueId, 'issue-42')
})

test('a track that throws records nothing', async () => {
  resetHandoffStore('send-test-5')
  await rejects(
    sendHandoff(base, landed, {
      track: async () => {
        throw new Error('board refused')
      },
    }),
    /board refused/,
  )
  deepEqual(getHandoffs(), [])
})

test('a message that does not land records nothing and files nothing', async () => {
  resetHandoffStore('send-test-6')
  let tracked = false
  await rejects(
    sendHandoff(base, async () => false, {
      track: async () => {
        tracked = true
      },
    }),
    /did not reach dev/,
  )
  equal(tracked, false)
  deepEqual(getHandoffs(), [])
})
