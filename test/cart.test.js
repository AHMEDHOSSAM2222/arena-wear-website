import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sanitize, addItem, setQuantity, removeItem, countItems, priceLines, subtotal, MAX_PER_LINE } from '../lib/cart.js'

test('a saved cart is read safely, whatever is in it', () => {
  assert.deepEqual(sanitize('not json'), [])
  assert.deepEqual(sanitize(null), [])
  assert.deepEqual(sanitize({}), [])
  assert.deepEqual(
    sanitize(JSON.stringify([{ sku: 'A', quantity: 2 }, { sku: 'A', quantity: 1.7 }, { sku: '', quantity: 3 }, { sku: 'B', quantity: -1 }, { sku: 'C', quantity: 999 }, 'x'])),
    [{ sku: 'A', quantity: 3 }, { sku: 'C', quantity: MAX_PER_LINE }],
  )
})

test('adding never goes over the stock', () => {
  let items = addItem([], 'A', 2, 5)
  items = addItem(items, 'A', 2, 5)
  assert.deepEqual(items, [{ sku: 'A', quantity: 4 }])
  items = addItem(items, 'A', 3, 5)
  assert.deepEqual(items, [{ sku: 'A', quantity: 5 }])
  items = addItem(items, 'B', 1)
  assert.equal(countItems(items), 6)
  assert.deepEqual(addItem([], 'Z', 1, 0), [], 'nothing in stock: nothing added')
})

test('changing and removing lines', () => {
  let items = [{ sku: 'A', quantity: 2 }, { sku: 'B', quantity: 1 }]
  items = setQuantity(items, 'A', 9, 4)
  assert.deepEqual(items[0], { sku: 'A', quantity: 4 })
  items = setQuantity(items, 'B', 0)
  assert.deepEqual(items, [{ sku: 'A', quantity: 4 }])
  assert.deepEqual(removeItem(items, 'A'), [])
})

test('lines use the price and stock now; a gone piece is marked, not counted', () => {
  const details = {
    A: { sku: 'A', name: 'Tee', price: 650, stock: 1 },
    B: { sku: 'B', name: 'Hoodie', price: 1450, stock: 10 },
    C: { sku: 'C', name: 'Cap', price: 450, stock: 0 },
  }
  const lines = priceLines([{ sku: 'A', quantity: 3 }, { sku: 'B', quantity: 2 }, { sku: 'C', quantity: 1 }, { sku: 'D', quantity: 1 }], details)
  assert.deepEqual(lines.map((l) => [l.sku, l.quantity, l.available, l.total, Boolean(l.lowered)]), [
    ['A', 1, true, 650, true],
    ['B', 2, true, 2900, false],
    ['C', 1, false, 0, false],
    ['D', 1, false, 0, false],
  ])
  assert.equal(subtotal(lines), 3550)
})
