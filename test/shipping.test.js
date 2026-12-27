import test from 'node:test'
import assert from 'node:assert/strict'
import {shippingFee} from '../lib/shipping.js'
test('shipping stays unchanged unless a positive threshold is configured and reached',()=>{
  for(const value of [undefined,null,0,-1])assert.equal(shippingFee(2100,60,value),60)
  assert.equal(shippingFee(1799,60,1800),60)
  assert.equal(shippingFee(1800,60,1800),0)
  assert.equal(shippingFee(2000,60,1800),0)
})
