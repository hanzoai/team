import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { TeamInboxItemDto, TeamMessageDto } from '../data/teamRest.ts'
import { mapInboxToAttention, mentionHref } from './mappers.ts'

const message = (over: Partial<TeamMessageDto>): TeamMessageDto => ({
  id: 'm-1',
  channel: 'ch-1',
  author: 'u-1',
  text: 'hello',
  mentions: [],
  createdOn: 1,
  replies: 0,
  reactions: [],
  files: [],
  ...over,
})

const item = (over: Partial<TeamInboxItemDto>): TeamInboxItemDto => ({
  id: 'n-1',
  space: 's-1',
  reason: 'mention',
  read: false,
  archived: false,
  createdOn: 1,
  ...over,
})

const target = (over: Partial<TeamInboxItemDto>) => mapInboxToAttention([item(over)], [], [])[0]!.targetPath

test('a mention opens the exact message, not just its channel', () => {
  assert.equal(
    target({ channel: 'ch-1', message: message({ id: 'm-42', channel: 'ch-1' }) }),
    '/chat/ch-1?msg=m-42',
  )
})

test('a thread reply opens its thread on the reply', () => {
  assert.equal(
    target({ reason: 'reply', channel: 'ch-1', thread: 'm-7', message: message({ id: 'r-9', thread: 'm-7' }) }),
    '/chat/ch-1?thread=m-7&msg=r-9',
  )
})

test('a document comment opens the document', () => {
  assert.equal(target({ reason: 'comment', doc: 'doc-3', message: message({ id: 'c-1', channel: '' }) }), '/spaces/doc-3')
})

test('a channel item whose message is gone still opens the channel', () => {
  assert.equal(target({ reason: 'dm', channel: 'dm-5' }), '/chat/dm-5')
})

test('a mention title shows @handle, not the raw <@uuid> token', () => {
  const roster = [
    { id: '1ec93266-92cd-529b-b1ea-393ea25cb45f', handle: 'dev', name: 'dev', shortName: 'dev', bot: true, activity: '', presence: 'online' as const },
  ]
  const [row] = mapInboxToAttention(
    [item({ channel: 'ch-1', message: message({ text: '<@1ec93266-92cd-529b-b1ea-393ea25cb45f> can you look?' }) })],
    roster,
    [],
  )
  assert.equal(row!.title, '@dev can you look?')
})

test('an item naming no record stays in the inbox', () => {
  assert.equal(target({ reason: 'assigned' }), '/inbox')
})

test('an @mention opens that member, but never an agent with no account, yourself, or nobody', () => {
  const me = '2d4d67ab-30f1-474e-b81f-f60461852259'
  const roster = [
    { id: '1ec93266-92cd-529b-b1ea-393ea25cb45f', handle: 'dev', name: 'dev' },
    { id: 'agent:agent-qa-9', handle: 'qa', name: 'qa' },
    { id: me, handle: 'alice', name: 'Alice Engineer' },
  ]
  assert.equal(mentionHref('@dev', roster, me), '/chat/with-1ec93266-92cd-529b-b1ea-393ea25cb45f')
  assert.equal(mentionHref('@qa', roster, me), undefined)
  assert.equal(mentionHref('@alice', roster, `hanzo:${me}`), undefined)
  assert.equal(mentionHref('@nobody', roster, me), undefined)
})
