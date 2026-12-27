import ProductCard from '@/components/ProductCard.js'
import {SavedGrid} from '@/components/Saved.js'
import {getCatalog} from '@/lib/source.js'

export const dynamic='force-dynamic'
export const metadata={robots:{index:false}}
export default async function Wishlist({params}){
  const {lang}=await params
  const catalog=getCatalog()
  const cards=Object.fromEntries(catalog.products.map(product=>[product.slug,
    <ProductCard key={product.slug} product={product} catalog={catalog} lang={lang}/>]))
  return <div className="container section">
    <h1 className="page-title">{lang==='ar'?'المفضلة':'Wishlist'}</h1>
    <p className="hint">{lang==='ar'?'محفوظة على المتصفح ده':'Saved in this browser'}</p>
    <SavedGrid cards={cards} lang={lang}/>
  </div>
}
