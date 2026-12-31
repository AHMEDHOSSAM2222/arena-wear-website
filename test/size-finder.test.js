import test from 'node:test'
import assert from 'node:assert/strict'
import { SIZES, LIMITS, recommend, aboveRange, figure, heightLine } from '../lib/size-finder.js'

test('size chart boundaries and the default slider position', () => {
  for (const [h, w, expected] of [
    [160, 50, 'S'], [170, 64, 'S'], [170, 65, 'M'], [178, 74, 'M'],
    [178, 75, 'L'], [185, 84, 'L'], [185, 85, 'XL'], [195, 100, 'XL'],
    [LIMITS.height[2], LIMITS.weight[2], 'M'],
  ]) assert.equal(SIZES[recommend(h, w)], expected)
  assert.equal(aboveRange(195, 100), false)
  assert.equal(aboveRange(196, 100), true)
  assert.equal(aboveRange(195, 101), true)
})

test('every size draws at both ends of the sliders and a larger shirt changes the fit', () => {
  for (const h of LIMITS.height) for (const w of LIMITS.weight) {
    const drawings = SIZES.map((_, i) => figure(h, w, i, recommend(h, w)))
    assert.equal(new Set(drawings.map((d) => d.garment)).size, 4)
    for (const d of drawings) {
      assert.equal(d.top, heightLine(h))
      assert.doesNotMatch(JSON.stringify(d), /NaN|Infinity|undefined/)
      assert.equal(d.arms.length, 2)
    }
  }
})
