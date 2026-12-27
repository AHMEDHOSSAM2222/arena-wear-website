import Link from 'next/link'
import Image from 'next/image'
import {readJson,MEDIA_NAME} from '@/lib/storage.js'
import {pick} from '@/lib/i18n.js'

// Published Judge.me reviews, from the corresponding Arena Shopify product pages.
// Keep the original wording. None of these reviews included a photo.
const quotes=[
  ['woman-wide-leg-sweat-pants','خامته حلوه اوى والفيت بتاعه جامد دا غير أنه مريح جدا ♥️♥️'],
  ['wide-leg-sweat-pants','ماتريال حلوه جدا و خفيفه اوي و موبرتش معايا'],
  ['pique-polo-t-shirt','خامه و فيت جامدين اوي بصراحه'],
  ['oversize-t-shirt','خامته جامده جداا'],
  ['pique-polo-t-shirt','تحفه و الخامه محترمه اوي']
]
export default function Reviews({catalog,lang,slug}){
  const ar=lang==='ar'
  const find=id=>catalog.products.find(p=>p.slug===id && (!slug||id===slug))
  const reviews=quotes.filter(([id])=>find(id))
  const photos=readJson('customer-photos.json')
  const approved=Array.isArray(photos)?photos.filter(p=>p?.approved===true && find(p.slug) && MEDIA_NAME.test(p.file)):[]
  if(!reviews.length && !approved.length)return null
  return <section className="voices">
    {approved.length>0 && <>
      <h2>{ar?'أرينا على عملائنا':'Worn by you'}</h2>
      <div className="voice-list">{approved.map(p=><Link key={p.file} href={'/'+lang+'/products/'+p.slug}>
        <Image width={240} height={300} src={'/media/'+p.file} alt={pick(find(p.slug).name,lang)}/>
      </Link>)}</div>
    </>}
    {reviews.length>0 && <>
      <h2>{ar?'آراء العملاء':'Customer reviews'}</h2>
      <div className="voice-list">{reviews.map(([id,quote])=>
        <Link key={quote} href={'/'+lang+'/products/'+id}>
          <span aria-label="5/5">★★★★★</span>
          <blockquote dir="rtl" lang="ar">{quote}</blockquote>
          <small dir="auto">{pick(find(id).name,lang)} · Judge.me</small>
        </Link>)}</div>
    </>}
  </section>
}
