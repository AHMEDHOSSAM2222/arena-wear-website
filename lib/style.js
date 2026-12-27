import {isInStock,photosFor,defaultColor} from './catalog.js'

export const bottoms=p=>p.kind==='pants'||p.collections?.includes('sweatpants')||/pants|trousers|jogger/.test(p.slug)
export function complements(catalog,p){
  const audience=item=>item.collections?.find(id=>id==='woman'||id==='men')
  const score=item=>Number(audience(p)===audience(item))*2+Number(item.collection===p.collection)
  return catalog.products.filter(item=>item.slug!==p.slug && isInStock(item) && bottoms(item)!==bottoms(p)
    && (!audience(p)||!audience(item)||audience(p)===audience(item)))
    .sort((a,b)=>score(b)-score(a)).slice(0,2)
}

// Campaign crops from the original store galleries. If an item is removed
// use another picture from that collection.
const edits={
  'winter-26':['half-zipper-hoodie',7,'#b4c4d1'],
  'summer-26':['woman-top-v-neck-short-sleeve',0,'#edd6b9'],
  'hoodies-zip-ups':['burgundy-quarter-zipper-sweatshirt',1,'#deafb6'],
  'most-wanted':['cardijen-polo',1,'#cec2ae'],
  sweatpants:['balloon-fit-sweatpants',0,'#b7c1bd'],
  'polo-cardigan':['cardijen-blazer',0,'#e4c8a6'],
  woman:['woman-wide-leg-sweat-pants',0,'#d2c3cf'],
  men:['wide-leg-sweat-pants',0,'#b7c6cc'],
  tops:['woman-top-square-neck-long-sleeve-1',1,'#ddc6af'],
  't-shirts-polos':['oversize-t-shirt',1,'#abbcb4'],
  winter:['round-hoodie',2,'#bcc1d4'],
  zipper:['zipper-hoodie',1,'#d9c4b6'],
  hoodies:['retro-football-print-polo-shirt',1,'#afcaba']
}
export function campaign(catalog,c){
  const [slug,i=0,tone='#cac6bc']=edits[c.slug]||[]
  const choices=catalog.products.filter(p=>p.collection===c.slug||p.collections?.includes(c.slug))
  const p=choices.find(item=>item.slug===slug && isInStock(item))||choices.find(isInStock)||choices[0]
  const photos=p?photosFor(p,defaultColor(p)):[]
  return {src:photos[i]||photos[0]||c.image,tone}
}
