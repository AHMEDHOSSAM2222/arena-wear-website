import {isInStock} from './catalog.js'

export const bottoms=p=>p.kind==='pants'||p.collections?.includes('sweatpants')||/pants|trousers|jogger/.test(p.slug)
export function complements(catalog,p){
  const audience=item=>item.collections?.find(id=>id==='woman'||id==='men')
  const score=item=>Number(audience(p)===audience(item))*2+Number(item.collection===p.collection)
  return catalog.products.filter(item=>item.slug!==p.slug && isInStock(item) && bottoms(item)!==bottoms(p)
    && (!audience(p)||!audience(item)||audience(p)===audience(item)))
    .sort((a,b)=>score(b)-score(a)).slice(0,2)
}
