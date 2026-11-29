import { deepEqual, equal, rejects } from 'node:assert/strict'
import { test } from 'node:test'

import type { HandoffMeta } from './handoff.ts'
import { HandoffNotPosted, sendHandoff } from './send.ts'
import { getHandoffs, resendHandoffPost, resetHandoffStore } from './store.ts'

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

test('track runs only when given, before the post, with the handoff meta', async () => {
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
  deepEqual(order, ['track', 'post'])
  equal((seen as HandoffMeta | null)?.owner.id, 'u-dev')
  // Without track, nothing else is called and the record still lands.
  resetHandoffStore('send-test-3b')
  await sendHandoff(base, landed)
  equal(getHandoffs().length, 1)
})

test('the record carries the issue track filed', async () => {
  resetHandoffStore('send-test-4')
  const posts: string[] = []
  const rec = await sendHandoff({ ...base, issueKey: 'ENG' }, async (_r, text) => {
    posts.push(text)
    return true
  }, {
    track: async () => ({ issueId: 'issue-42', issueKey: 'ENG-42' }),
  })
  // The owner is told the real key of the issue that now exists.
  equal(posts[0]!.split('\n')[0], '@dev Handoff: [ENG-42] Audit the build')
  equal(rec.issueId, 'issue-42')
  equal(rec.issueKey, 'ENG-42')
  equal(getHandoffs()[0]?.issueId, 'issue-42')
})

test('a track that throws tells nobody and records nothing', async () => {
  resetHandoffStore('send-test-5')
  let posted = false
  await rejects(
    sendHandoff(base, async () => {
      posted = true
      return true
    }, {
      track: async () => {
        throw new Error('board refused')
      },
    }),
    /board refused/,
  )
  equal(posted, false)
  deepEqual(getHandoffs(), [])
})

test('a filed issue whose message does not post is still recorded, and the post can be retried', async () => {
  resetHandoffStore('send-test-7')
  const posts: string[] = []
  let failing = true
  const post = async (_r: string, text: string) => {
    posts.push(text)
    return !failing
  }
  let caught: unknown
  try {
    await sendHandoff(base, post, { track: async () => ({ issueId: 'issue-7', issueKey: 'ENG-7' }) })
  } catch (e) {
    caught = e
  }
  // The issue exists and names its owner, so the handoff is on record...
  equal(getHandoffs().length, 1)
  equal(getHandoffs()[0]?.issueId, 'issue-7')
  // ...and the caller is told only the message is missing, with a way to send it.
  equal(caught instanceof HandoffNotPosted, true)
  equal((caught as Error).message, "Filed ENG-7 for dev, but the message didn't post. Send again to post it.")
  // The record says so until it is sent.
  equal(getHandoffs()[0]?.notPosted?.text, posts[0])
  // A refused Send again keeps the mark.
  await rejects(resendHandoffPost(getHandoffs()[0]!, post), /still didn't post/)
  equal(Boolean(getHandoffs()[0]?.notPosted), true)
  failing = false
  // Two presses at once post once.
  await Promise.all([resendHandoffPost(getHandoffs()[0]!, post), resendHandoffPost(getHandoffs()[0]!, post)])
  equal(posts.length, 3)
  equal(posts[2], posts[0])
  equal(getHandoffs()[0]?.notPosted, undefined)
  // Sending again does not file or record a second time, and there is nothing left to send.
  equal(getHandoffs().length, 1)
  await resendHandoffPost(getHandoffs()[0]!, post)
  equal(posts.length, 3)
})

test('a message that does not land records nothing', async () => {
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
  // The board is written first, so a refused post leaves the filed issue and no record.
  equal(tracked, true)
  deepEqual(getHandoffs(), [])
})
