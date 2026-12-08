import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'

import { SHOTS, shotSrc } from './shots.ts'

const PUBLIC = new URL('../../public', import.meta.url).pathname

test('every landing picture has a light and a dark capture', () => {
  for (const shot of Object.values(SHOTS)) {
    for (const theme of ['light', 'dark'] as const) {
      assert.equal(shotSrc(shot, theme), `/landing/${shot.name}.${theme}.webp`)
      assert.ok(existsSync(PUBLIC + shotSrc(shot, theme)), `${shotSrc(shot, theme)} is captured`)
    }
  }
})
