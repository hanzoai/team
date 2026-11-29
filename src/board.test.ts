import assert from 'node:assert/strict'
import { test } from 'node:test'

import { board } from './board.ts'
import { Category, Class, Tx } from './data/model.ts'
import type { Plane, Wire } from './data/socket.ts'
import type { Issue } from './tracker/board/model.ts'

type Row = Record<string, unknown> & { _id: string; _class: string }

/**
 * A plane over an in-memory space. `keeps: false` answers every write as the
 * server does when a write inside an apply fails: success, and nothing stored.
 */
const space = (opts: { keeps?: boolean } = {}) => {
  const keeps = opts.keeps ?? true
  const rows: Row[] = [
    { _id: 'proj-1', _class: Class.project, space: 'core:space:Space', identifier: 'ENG', name: 'Engineering', sequence: 20 },
    { _id: 'st-doing', _class: Class.status, space: 'proj-1', name: 'In Progress', category: Category.doing, rank: 'a' },
    { _id: 'st-done', _class: Class.status, space: 'proj-1', name: 'Done', category: Category.done, rank: 'b' },
    {
      _id: 'iss-20', _class: Class.issue, space: 'proj-1', title: 'Rotate secret', description: 'old', status: 'st-doing',
      number: 20, rank: 'm', priority: 0, estimation: 100, reportedTime: 25,
    },
    { _id: 'tag-1', _class: Class.tag, space: 'proj-1', attachedTo: 'iss-20', title: 'Pending Approval' },
  ]
  const writes: Wire[] = []
  const applies: Wire[] = []
  const listeners: Array<(t: Wire[]) => void> = []

  const land = (tx: Wire) => {
    if (!keeps) return
    if (tx._class === Tx.update) {
      const row = rows.find((r) => r._id === tx.objectId)
      if (row) Object.assign(row, tx.operations as object)
    } else if (tx._class === Tx.remove) {
      const at = rows.findIndex((r) => r._id === tx.objectId)
      if (at >= 0) rows.splice(at, 1)
    } else if (tx._class === Tx.create) {
      rows.push({
        ...(tx.attributes as object),
        _id: tx.objectId as string,
        _class: tx.objectClass as string,
        space: tx.objectSpace as string,
        ...(tx.attachedTo ? { attachedTo: tx.attachedTo } : {}),
      })
    }
  }

  const plane = {
    account: 'hanzo:acc-1',
    async find(cls: string, query: Record<string, unknown> = {}) {
      return rows
        .filter((r) => r._class === cls && Object.entries(query).every(([k, v]) => r[k] === v))
        .map((r) => ({ ...r }))
    },
    async one(cls: string, query: Record<string, unknown>) {
      return (await plane.find(cls, query))[0]
    },
    async write(tx: Wire) {
      writes.push(tx)
      land(tx)
    },
    async apply(tx: Wire) {
      applies.push(tx)
      for (const inner of (tx.txes as Wire[]) ?? []) land(inner)
      return true
    },
    watch(f: (t: Wire[]) => void) {
      listeners.push(f)
      return () => {}
    },
  } as unknown as Plane & { find: (cls: string, q?: Record<string, unknown>) => Promise<Row[]> }
  return { plane, rows, writes, applies, listeners }
}

test('update writes fields and labels as ONE conditional apply, never piece by piece', async () => {
  const s = space()
  await board(s.plane).update!('iss-20', { description: 'approved', status: 'done', done: 1, labels: ['Handoff', 'Approved'] })

  assert.equal(s.writes.length, 0, 'no plain writes: a refused label must not leave the issue half changed')
  assert.equal(s.applies.length, 1)
  const inner = s.applies[0]!.txes as Wire[]
  assert.equal(s.applies[0]!._class, Tx.applyIf)
  assert.deepEqual(
    inner.map((t) => t._class),
    [Tx.update, Tx.remove, Tx.create, Tx.create],
  )
  const issue = s.rows.find((r) => r._id === 'iss-20')!
  assert.equal(issue.description, 'approved')
  assert.equal(issue.status, 'st-done')
})

test('update of an issue that is gone rejects and writes nothing', async () => {
  const s = space()
  await assert.rejects(board(s.plane).update!('iss-404', { description: 'x' }), /no longer on the board/)
  assert.equal(s.writes.length + s.applies.length, 0)
})

test('update the tracker answered but did not keep is an error, not a quiet success', async () => {
  const s = space({ keeps: false })
  await assert.rejects(
    board(s.plane).update!('iss-20', { description: 'approved', labels: ['Approved'] }),
    /may not have saved/,
  )
})

test('add resolves to the id of the issue it opened', async () => {
  const s = space()
  const id = await board(s.plane, 'proj-1').add!('progress', 'New work', { description: 'brief', labels: ['Handoff'] })
  assert.equal(typeof id, 'string')
  assert.equal(s.writes.length, 0, 'no plain writes: the issue never lands without its brief or labels')
  assert.equal(s.applies.length, 1)
  assert.ok(s.rows.some((r) => r._class === Class.tag && r.attachedTo === id && r.title === 'Handoff'))
  const opened = s.rows.find((r) => r._id === id)
  assert.ok(opened, 'the id names the issue that was created')
  assert.equal(opened!.title, 'New work')
  assert.equal(opened!.description, 'brief')
})

test('watch drops an older read that answers after a newer one', async () => {
  const s = space()
  const find = s.plane.find.bind(s.plane)
  // The first read of issues is held until the second has drawn.
  let release!: () => void
  let call = 0
  s.plane.find = (async (cls: string, q?: Record<string, unknown>) => {
    if (cls === Class.issue && call++ === 0) {
      const stale = await find(cls, q)
      await new Promise<void>((r) => (release = r))
      return stale
    }
    return find(cls, q)
  }) as typeof s.plane.find

  const drawn: Issue[][] = []
  board(s.plane).watch((next) => drawn.push(next), () => {})
  // A write lands and is broadcast while the first read is still out.
  s.rows.find((r) => r._id === 'iss-20')!.title = 'Renamed'
  for (const f of s.listeners) f([])
  await new Promise((r) => setTimeout(r, 10))
  release()
  await new Promise((r) => setTimeout(r, 10))

  assert.equal(drawn.at(-1)![0]!.title, 'Renamed', 'the newest read is the one left on screen')
})

test('a concurrent edit by someone else is not reported as this write failing', async () => {
  const s = space()
  const apply = s.plane.apply.bind(s.plane)
  s.plane.apply = (async (tx: Wire) => {
    const ok = await apply(tx)
    // Another person edits the description right after this write lands.
    s.rows.find((r) => r._id === 'iss-20')!.description = 'edited by someone else'
    return ok
  }) as typeof s.plane.apply
  await assert.rejects(board(s.plane).update!('iss-20', { description: 'approved' }), (e: Error) => {
    assert.doesNotMatch(e.message, /did not keep|failed|refused/)
    assert.match(e.message, /may not have saved\. The board shows what it holds now\./)
    return true
  })
})

test('an assignee the space cannot name is "Unknown member", never dropped and never the raw id', async () => {
  const { crew, UNKNOWN_MEMBER } = await import('./board.ts')
  const crowd = [{ _id: 'person-ada', _class: Class.person, space: 'contact', modifiedOn: 1, name: 'Lovelace,Ada' }]
  const held = crew({ assignee: 'person-gone', collaborators: ['person-ada', 'person-x'] }, crowd)
  assert.deepEqual(held.map((p) => p.name), [UNKNOWN_MEMBER, 'Ada Lovelace'])
  assert.equal(held[0]!.id, 'person-gone', 'the real id, so a write-back writes what was there')
  assert.deepEqual(crew({ assignee: null }, crowd), [])
})

/** The issue as the board draws it, after one read. */
const drawnIssue = async (s: ReturnType<typeof space>, id: string): Promise<Issue> => {
  const drawn: Issue[][] = []
  board(s.plane).watch((next) => drawn.push(next), () => {})
  for (let i = 0; i < 50 && drawn.length === 0; i++) await new Promise((r) => setTimeout(r, 5))
  return drawn[0]!.find((c) => c.id === id)!
}

test('a deliverable on an issue whose assignee is unresolvable writes the same assignee back', async () => {
  const { createHandoff, submitDeliverable, issueHandoffPatch } = await import('./handoff/handoff.ts')
  const s = space()
  Object.assign(s.rows.find((r) => r._id === 'iss-20')!, { assignee: 'person-gone', collaborators: ['person-gone'] })
  const card = await drawnIssue(s, 'iss-20')
  const owner = card.people[0]!
  assert.equal(owner.name, 'Unknown member')
  const meta = submitDeliverable(
    createHandoff({ owner: { id: owner.id, name: owner.name, kind: 'person' }, handedOffBy: 'Ada', approvalRequired: true }),
    { summary: 'Done' },
  )
  await board(s.plane).update!('iss-20', issueHandoffPatch(card, meta, 'body'))
  const row = s.rows.find((r) => r._id === 'iss-20')!
  assert.equal(row.assignee, 'person-gone')
  assert.deepEqual(row.collaborators, ['person-gone'])
})

test('a handoff with no owner id writes no assignee at all — never a placeholder', async () => {
  const { createHandoff, issueHandoffPatch } = await import('./handoff/handoff.ts')
  const s = space()
  const card = await drawnIssue(s, 'iss-20')
  const meta = createHandoff({ owner: { id: '', name: 'Nobody', kind: 'person' }, handedOffBy: 'Ada', approvalRequired: true })
  const patch = issueHandoffPatch(card, meta, 'body')
  assert.equal('assigneeId' in patch, false)
  await board(s.plane).update!('iss-20', patch)
  const row = s.rows.find((r) => r._id === 'iss-20')!
  assert.equal(row.assignee, undefined)
  assert.ok(!JSON.stringify(s.applies).includes('"owner"'))
})
