import { test } from 'node:test'
import assert from 'node:assert/strict'
import { posterWords, wordSize, papersFor, papers, productPaper, posterPhoto } from '../lib/poster.js'

const COLORS = [{ en: 'Burgundy', ar: 'نبيتي' }]

test('a poster carries the words that name the piece, not its colour or kind', () => {
  assert.deepEqual(posterWords({ en: 'Burgundy Quarter Zipper Sweatshirt', ar: 'سويت شيرت نبيتي بربع سوستة' }, 'en', COLORS), ['Quarter', 'Zipper'])
  assert.deepEqual(posterWords({ en: 'Burgundy Quarter Zipper Sweatshirt', ar: 'سويت شيرت نبيتي بربع سوستة' }, 'ar', COLORS), ['ربع', 'سوستة'])
  assert.deepEqual(posterWords({ en: 'V Neck Polo', ar: 'بولو' }, 'en'), ['V-Neck', 'Polo'])
  assert.deepEqual(posterWords({ en: 'V Neck Polo', ar: 'بولو برقبة V' }, 'ar'), ['بولو', 'رقبة V'])
})

test('a piece without an Arabic name has the same words on the Arabic pages', () => {
  const name = { en: 'Women wide leg sweatpants', ar: 'Women wide leg sweatpants' }
  assert.deepEqual(posterWords(name, 'ar'), ['wide', 'leg'])
})

test('a name made of plain words only still gives one', () => {
  assert.deepEqual(posterWords({ en: 'Long Sleeve Top', ar: 'توب بكم طويل' }, 'en'), ['Top'])
})

test('longer words are smaller, so they stay on the poster', () => {
  assert.ok(wordSize(['Cardigan']) < wordSize(['Round']))
  assert.ok(wordSize(['Leg']) <= 38)
})

test('no piece goes on a paper it would disappear into', () => {
  for (const glow of [true, false]) {
    assert.ok(!papersFor('#f5f3ee', glow).includes('paper'))
    assert.ok(!papersFor('#111111', glow).includes('black'))
    assert.ok(!papersFor('#6d1229', glow).includes('burgundy'))
    assert.ok(!papersFor('#111111', glow).includes('burgundy'))
  }
  assert.equal(productPaper('#111111', true), 'yellow')
  assert.equal(productPaper('#f5f3ee', false), 'burgundy')
})

test('neighbours on the wall change paper when they can', () => {
  const row = papers([{ hex: '#111111' }, { hex: '#111111' }, { hex: '#f5f3ee' }, { framed: true }])
  for (let i = 1; i < row.length; i++) assert.notEqual(row[i], row[i - 1])
})

test('the photo on a poster is one that stands by itself', () => {
  const photo = (src, cut) => ({ src, cut })
  const cropped = photo('a', { width: 500, height: 900, side: true })
  const whole = photo('b', { width: 300, height: 1000 })
  const close = photo('c', { width: 600, height: 1000 })
  assert.equal(posterPhoto([cropped, whole, close]).src, 'c')
  assert.equal(posterPhoto([cropped, close, whole], true).src, 'b')
  assert.equal(posterPhoto([photo('x', null), photo('y', null)]).src, 'x')
  assert.equal(posterPhoto([]), null)
})
