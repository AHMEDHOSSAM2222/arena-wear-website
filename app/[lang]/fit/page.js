import {notFound} from 'next/navigation'
import {getCatalog} from '@/lib/source.js'
import {pick} from '@/lib/i18n.js'
import {productBySlug} from '@/lib/catalog.js'
import FittingRoom from '@/components/FittingRoom.js'
import './room.css'

export const metadata={title:'Arena Fit AI',robots:{index:false}}
export const dynamic='force-dynamic'

export default async function Room({params}){
  const {lang}=await params
  const product=productBySlug(getCatalog(),'burgundy-quarter-zipper-sweatshirt')
  if(!product?.colors.includes('burgundy'))notFound()
  const sizes=product.variants.filter(v=>v.color==='burgundy')
    .map(({sku,stock,size,price})=>({sku,stock,size,price:price??product.price}))
  return <FittingRoom lang={lang} item={{slug:product.slug,name:pick(product.name,lang),sizes}}/>
}
