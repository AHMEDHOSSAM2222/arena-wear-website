import test from 'node:test'
import assert from 'node:assert/strict'
import { bodyOf } from '../lib/limits.js'

const post = (body) => new Request('http://localhost/api/orders', { method: 'POST', body })

test('what a visitor sends is read up to a limit', async () => {
  assert.equal(await bodyOf(post('{"a":1}')), '{"a":1}')
  assert.equal(await bodyOf(post('x'.repeat(51)), 50), null)
  const said = new Request('http://localhost/', { method: 'POST', body: '{}', headers: { 'content-length': '900000' } })
  assert.equal(await bodyOf(said), null)
})
