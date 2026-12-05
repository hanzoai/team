import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { SECTIONS } from './shell/sections.ts'
import { titleFor } from './title.ts'

const HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

/** The content of the one head tag whose `attr` equals `key`, or null. */
const tag = (attr: 'name' | 'property', key: string): string | null => {
  for (const [, t] of HTML.matchAll(/<meta\s+([^>]*?)\/?>/g)) {
    const get = (a: string) => new RegExp(`(?:^|\\s)${a}="([^"]*)"`).exec(t ?? '')?.[1]
    if (get(attr) === key) return get('content') ?? null
  }
  return null
}

const IMAGE = 'https://hanzo.ai/og/team.png'

test('index.html carries description, OpenGraph and Twitter tags with content', () => {
  const required: Array<['name' | 'property', string]> = [
    ['name', 'description'],
    ['property', 'og:site_name'],
    ['property', 'og:type'],
    ['property', 'og:title'],
    ['property', 'og:description'],
    ['property', 'og:image'],
    ['property', 'og:image:width'],
    ['property', 'og:image:height'],
    ['property', 'og:url'],
    ['name', 'twitter:card'],
    ['name', 'twitter:title'],
    ['name', 'twitter:description'],
    ['name', 'twitter:image'],
  ]
  for (const [attr, key] of required) {
    const content = tag(attr, key)
    assert.ok(content && content.trim().length > 0, `${key} must be present with content`)
  }
})

test('index.html shares the team card image at its measured size, on the canonical URL', () => {
  assert.equal(tag('property', 'og:image'), IMAGE)
  assert.equal(tag('name', 'twitter:image'), IMAGE)
  assert.equal(tag('property', 'og:image:width'), '1200')
  assert.equal(tag('property', 'og:image:height'), '630')
  assert.equal(tag('property', 'og:url'), 'https://hanzo.team/')
  assert.equal(tag('name', 'twitter:card'), 'summary_large_image')
  assert.equal(tag('name', 'description'), tag('property', 'og:description'))
  assert.equal(tag('name', 'description'), tag('name', 'twitter:description'))
})

test('titleFor names a route by the section the rail puts it under', () => {
  assert.equal(titleFor('/chat'), 'Chat — Hanzo Team')
  assert.equal(titleFor('/chat/general'), 'Chat — Hanzo Team')
  assert.equal(titleFor('/issues/board'), 'Tasks — Hanzo Team')
  assert.equal(titleFor('/projects/ENG/issues'), 'Tasks — Hanzo Team')
  assert.equal(titleFor('/crm/contacts/42'), 'CRM — Hanzo Team')
  assert.equal(titleFor('/office'), 'Calls & HQ — Hanzo Team')
})

test('every section on the rail has a tab title of its own', () => {
  const titles = SECTIONS.map((s) => titleFor(s.path))
  for (const [i, s] of SECTIONS.entries()) assert.equal(titles[i], `${s.label} — Hanzo Team`)
  assert.equal(new Set(titles).size, SECTIONS.length)
})

test('titleFor is the product alone where the rail has no section', () => {
  assert.equal(titleFor('/'), 'Hanzo Team')
  assert.equal(titleFor('/login'), 'Hanzo Team')
  assert.equal(titleFor('/chatter'), 'Hanzo Team')
  assert.equal(titleFor('/constructor'), 'Hanzo Team')
})
