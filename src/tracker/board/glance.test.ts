import assert from 'node:assert/strict'
import { test } from 'node:test'

import { glance, UNASSIGNED, UNDATED } from './glance.ts'
import type { Issue } from './model.ts'

const NOW = Date.UTC(2026, 10, 29, 12)
const DAY = 86_400_000
const issue = (over: Partial<Issue> = {}): Issue => ({
  id: 'i1', key: 'ENG-1', title: 'Ship it', status: 'todo', labels: [], people: [], files: 0, replies: 0, ...over,
})

test('an issue with nobody on it says so rather than drawing nothing', () => {
  const g = glance(issue(), undefined, NOW)
  assert.equal(g.owner, UNASSIGNED)
  assert.equal(g.assigned, false)
})

test('the owner is the assignee, and a bot reads as @name', () => {
  assert.equal(glance(issue({ people: [{ id: 'p', name: 'Alice Engineer' }] }), undefined, NOW).owner, 'Alice Engineer')
  assert.equal(glance(issue({ people: [{ id: 'b', name: 'dev', bot: true }] }), undefined, NOW).owner, '@dev')
  assert.equal(glance(issue(), { name: '@dev', bot: true }, NOW).owner, '@dev')
})

test('the status is named in words, so a card off its column still says it', () => {
  assert.equal(glance(issue({ status: 'progress' }), undefined, NOW).status, 'In progress')
})

test('a missing due date is stated, not left blank', () => {
  const g = glance(issue({ dueDate: null }), undefined, NOW)
  assert.equal(g.date, UNDATED)
  assert.equal(g.dated, false)
})

test('overdue is flagged apart from the date, and said in words to a reader', () => {
  const late = glance(issue({ dueDate: NOW - 3 * DAY }), undefined, NOW)
  assert.equal(late.overdue, true)
  assert.equal(late.date, 'Nov 26')
  assert.match(late.summary, /Overdue, due Nov 26$/)
  const soon = glance(issue({ dueDate: NOW + 5 * DAY }), undefined, NOW)
  assert.equal(soon.date, 'Dec 4')
  assert.equal(soon.overdue, false)
  // Done work is never overdue.
  assert.equal(glance(issue({ status: 'done', dueDate: NOW - 3 * DAY }), undefined, NOW).overdue, false)
})

test('the summary carries owner, status and due date in full for a reader', () => {
  const g = glance(
    issue({ status: 'progress', people: [{ id: 'p', name: 'Bartholomew Kensington-Whitaker' }], dueDate: NOW - DAY }),
    undefined,
    NOW,
  )
  assert.equal(g.summary, 'ENG-1 Ship it · In progress · Owner Bartholomew Kensington-Whitaker · Overdue, due Nov 28')
  assert.equal(glance(issue(), undefined, NOW).summary, 'ENG-1 Ship it · To do · Unassigned · No due date')
})
