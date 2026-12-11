import assert from 'node:assert/strict'
import test from 'node:test'
import { CANONICAL_FAMILIES, getPickerModels, resolveCanonicalModel } from './registry.ts'

test('hanzoai/team registry preserves alphabetical Enso/Kai/Zen family order and full metadata', () => {
  assert.deepEqual([...CANONICAL_FAMILIES], ['Enso', 'Kai', 'Zen'])
  const picker = getPickerModels()
  const seenFamilies = [...new Set(picker.map((m) => m.family))]
  assert.deepEqual(seenFamilies, ['Enso', 'Kai', 'Zen'])

  for (const m of picker) {
    assert.ok(m.architecture.length > 0)
    assert.ok(m.revision.length > 0)
    assert.ok('checksum' in m)
    assert.ok(m.license.length > 0)
    assert.ok(m.capabilities.length > 0)
    assert.ok(m.contextLength > 0)
    assert.ok(m.backendCompatibility.length > 0)
    assert.ok(['downloadable', 'local', 'remote'].includes(m.availability))
  }
})

test('hanzoai/team registry hides superseded Zen 6 flagships without silent weight substitution', () => {
  const pickerIds = new Set(getPickerModels().map((m) => m.id))
  for (const id of ['zen6', 'zen6-max', 'zen6-coder', 'zen6-flash']) {
    assert.equal(pickerIds.has(id), false, `${id} must stay hidden from default picker`)
    const resolved = resolveCanonicalModel(id)
    assert.ok(resolved, `pinned ${id} must remain resolvable`)
    assert.equal(resolved.id, id)
    assert.equal(resolved.deprecated, true)
    assert.equal(resolved.hiddenInPicker, true)
    assert.match(resolved.hfRepo ?? '', /^zenlm\/zen6/)
    assert.doesNotMatch(resolved.hfRepo ?? '', /zen7/)
  }
})
