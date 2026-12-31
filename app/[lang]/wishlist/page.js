import { productCards } from '@/components/ProductCard.js'
import {SavedGrid} from '@/components/Saved.js'
import {getCatalog} from '@/lib/source.js'

export const dynamic='force-dynamic'
export const metadata={robots:{index:false}}
export default async function Wishlist({params}){
  const {lang}=await params
  const catalog=getCatalog()
  const posters=await productCards(catalog.products,{catalog,lang})
  const cards=Object.fromEntries(posters.map(card=>[card.key,card]))
  return <div className="container shop">
    <h1 className="wall-title">{lang==='ar'?'المفضلة':'Wishlist'}</h1>
    <p className="hint">{lang==='ar'?'محفوظة على المتصفح ده':'Saved in this browser'}</p>
    <SavedGrid cards={cards} lang={lang}/>
  </div>
}
