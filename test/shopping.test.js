import test from 'node:test'
import assert from 'node:assert/strict'
import {delivery,returns} from '../lib/delivery.js'
import {complements} from '../lib/style.js'
import {readFileSync} from 'node:fs'

const catalog=JSON.parse(readFileSync(new URL('../shopify-preview/catalog.json',import.meta.url)))
const site=JSON.parse(readFileSync(new URL('../shopify-preview/site.json',import.meta.url)))
test('style suggestions use real stock and different garments',()=>{
  const matches=complements(catalog,catalog.products[0])
  assert.ok(matches.length>0)
  assert.ok(matches.every(p=>p.slug.includes('pants')&&p.variants.some(v=>v.stock>0)))
  assert.deepEqual(complements({products:[{slug:'jeans',kind:'pants',variants:[{stock:0}]}]},catalog.products[0]),[])
})
test('shop policy distinguishes Cairo dispatch, other deliveries and live overrides',()=>{
  assert.match(delivery(site,'en','Cairo'),/dispatch in 1–2/)
  assert.match(delivery(site,'en','Giza'),/3 business/)
  assert.match(returns(site,'en'),/7 days/)
  assert.equal(delivery({delivery:{en:'4 days'}},'en','Cairo'),'Estimated delivery in 4 days')
  assert.equal(returns({},'ar'),'')
})
import { collectionOrder, displayCatalog } from '../lib/store-copy.js'
test('translated preview copy leaves names, prices and SKUs in the source untouched',()=>{
  const copy=displayCatalog(catalog)
  assert.equal(copy.products[0].name.ar,'سويت شيرت نبيتي بربع سوستة')
  assert.equal(catalog.products[0].name.en,catalog.products[0].name.ar)
  assert.equal(copy.products[0].variants,catalog.products[0].variants)
  assert.ok(!copy.products.find(p=>p.slug==='cardijen-polo').description.en.includes('automatically'))
  const live={...catalog,products:catalog.products.map(p=>({...p,preview:false}))}
  assert.equal(displayCatalog(live),live)
})

test('the preview grid follows the winter shoot without reordering synced products', () => {
  const winter = catalog.products.filter((p) => p.collections.includes('winter-26'))
  const sorted = collectionOrder(winter, 'winter-26')
  assert.equal(sorted[0].slug, 'woman-wide-leg-sweat-pants')
  assert.equal(sorted.length, winter.length)
  assert.notEqual(winter[0], sorted[0])
  const live = winter.map((p) => ({ ...p, preview: false }))
  assert.equal(collectionOrder(live, 'winter-26'), live)
  assert.equal(collectionOrder(winter, 'summer-26'), winter)
})
