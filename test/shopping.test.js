import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate,fitGuide} from '../lib/fit.js'
import {delivery,returns} from '../lib/delivery.js'
import {complements,campaign} from '../lib/style.js'
import {readFileSync} from 'node:fs'

const catalog=JSON.parse(readFileSync(new URL('../shopify-preview/catalog.json',import.meta.url)))
const site=JSON.parse(readFileSync(new URL('../shopify-preview/site.json',import.meta.url)))
test('each Shopify collection has a campaign photo',()=>{
  for (const c of catalog.collections) assert.ok(campaign(catalog,c).src,c.slug)
})
test('style suggestions use real stock and different garments',()=>{
  const matches=complements(catalog,catalog.products[0])
  assert.ok(matches.length>0)
  assert.ok(matches.every(p=>p.slug.includes('pants')&&p.variants.some(v=>v.stock>0)))
  assert.deepEqual(complements({products:[{slug:'jeans',kind:'pants',variants:[{stock:0}]}]},catalog.products[0]),[])
})
test('flat measurements override estimates without changing sizes for stock',()=>{
  assert.equal(estimate('zipper',{height:175,weight:72}).size,'M')
  assert.deepEqual(estimate('zipper',{width:65,height:175,weight:72}),{size:'L',width:65,length:69})
  assert.equal(estimate('zipper',{width:40}),null)
  assert.equal(estimate('zipper',{height:0,weight:72}),null)
  assert.deepEqual(fitGuide('-'),[])
  for(const product of catalog.products.filter(p=>p.sizeChart!=='-'))
    assert.deepEqual(fitGuide(product.sizeChart).map(row=>row.size),product.sizes)
})
test('shop policy distinguishes Cairo dispatch, other deliveries and live overrides',()=>{
  assert.match(delivery(site,'en','Cairo'),/dispatch in 1–2/)
  assert.match(delivery(site,'en','Giza'),/3 business/)
  assert.match(returns(site,'en'),/7 days/)
  assert.equal(delivery({delivery:{en:'4 days'}},'en','Cairo'),'Estimated delivery in 4 days')
  assert.equal(returns({},'ar'),'')
})
import {displayCatalog} from '../lib/store-copy.js'
test('translated preview copy leaves names, prices and SKUs in the source untouched',()=>{
  const copy=displayCatalog(catalog)
  assert.equal(copy.products[0].name.ar,'سويت شيرت نبيتي بربع سوستة')
  assert.equal(catalog.products[0].name.en,catalog.products[0].name.ar)
  assert.equal(copy.products[0].variants,catalog.products[0].variants)
  assert.ok(!copy.products.find(p=>p.slug==='cardijen-polo').description.en.includes('automatically'))
  const live={...catalog,products:catalog.products.map(p=>({...p,preview:false}))}
  assert.equal(displayCatalog(live),live)
})
