import {campaign} from '@/lib/style.js'
import Reviews from '@/components/Reviews.js'
import Link from 'next/link'
import Image from 'next/image'
import Runway from '@/components/Runway.js'
import MobileIntro from '@/components/MobileIntro.js'
import Studio from '@/components/Studio.js'
import Look from '@/components/Look.js'
import { ProductGrid } from '@/components/ProductCard.js'
import { ArrowIcon } from '@/components/Icons.js'
import { pick, getDictionary } from '@/lib/i18n.js'
import { newArrivals, isInStock, defaultColor, photosFor } from '@/lib/catalog.js'
import BannerHero from '@/components/BannerHero.js'
import { getCatalog,getSite } from '@/lib/source.js'
import { pageMeta } from '@/lib/seo.js'

export async function generateMetadata({ params }) {
  const { lang } = await params
  return pageMeta(lang, '', { title: { absolute: 'Arena Wear' }, description: getDictionary(lang).meta.description })
}

export default async function Home({ params }) {
  const { lang } = await params
  const ar = lang === 'ar'
  const catalog = getCatalog()
  const product = slug => catalog.products.find(p => p.slug === slug)
  const photo = (p, n) => p && (photosFor(p, defaultColor(p))[n] || photosFor(p, defaultColor(p))[0])
  const site=getSite()
  const slides = [
    ['winter-26', 'WINTER', '27', 'burgundy-quarter-zipper-sweatshirt', 6, 'New collection'],
    ['hoodies-zip-ups', 'ZIP', 'UPS', 'half-zipper-hoodie', 1, 'The essentials'],
    ['most-wanted', 'MOST', 'WANTED', 'round-hoodie', 8, 'The edit'],
  ].map(([slug, title, accent, item, n, label]) => ({
    slug, title, accent, item, label,
    spin: item==='burgundy-quarter-zipper-sweatshirt' && product(item) && defaultColor(product(item))==='burgundy' ? '/arena-burgundy-360.mp4' : null,
    frames: product(item)?.spinFrames || (item==='burgundy-quarter-zipper-sweatshirt' && product(item) ? [8,6,7].map(i=>photosFor(product(item), defaultColor(product(item)))[i]).filter(Boolean) : []),
    src: photo(product(item), n),
  })).filter(s => s.src && catalog.collections.some(c => c.slug === s.slug))
  const featured = ['hoodies-zip-ups','sweatpants','polo-cardigan','tops','woman','men','summer-26']
  const rank = c => featured.includes(c.slug) ? featured.indexOf(c.slug) : 99
  const categories = [...catalog.collections].sort((a,b) => rank(a) - rank(b))
  const pair = ['burgundy-quarter-zipper-sweatshirt','balloon-fit-sweatpants'].map(product)
  const hero = pair[0]
  const runway = hero && defaultColor(hero)==='burgundy' && isInStock(hero) && photo(hero,6)
  const available = catalog.products.filter(isInStock)
  const fresh = newArrivals({...catalog, products:available},4)
  const more = available.filter(p => !fresh.includes(p)).slice(0,4)
  function heading(title,href) {
    return <div className="studio-head"><h2>{title}</h2><Link href={`/${lang}/${href}`}>{ar?'عرض الكل':'View all'} <ArrowIcon width={17} height={17}/></Link></div>
  }
  return <>
    {runway ? <Runway lang={lang} piece={{
      slug:hero.slug, name:pick(hero.name,lang), guide:hero.sizeChart, preview:!!site.preview,
      sizes:hero.variants.filter(v=>v.color==='burgundy').map(({sku,size,stock,price})=>({sku,size,stock,price:price??hero.price}))
    }}/> : <MobileIntro lang={lang}/>}
    <div id="collections" className="studio" tabIndex={-1}>
      {runway ? null : slides.length ? <Studio slides={slides} lang={lang}/> : site.banners?.length ? <BannerHero banners={site.banners} lang={lang}/> : null}
      <section className="studio-block">
        {heading(ar?'المجموعات':'Collections','shop')}
        <div className="category-reel">
          {categories.map(c => {
            const {src,tone} = campaign(catalog,c)
            return <Link key={c.slug} style={{background:tone}} href={`/${lang}/collections/${c.slug}`}>
              {src && <Image src={src} alt="" fill sizes="(max-width:767px) 44vw, 22vw"/>}
              <span dir="auto">{pick(c.name,lang)}</span><ArrowIcon width={20} height={20}/>
            </Link>
          })}
        </div>
      </section>
      <section className="studio-block light">
        {heading(ar?'وصل حديثًا':'New arrivals','shop?sort=new')}
        <ProductGrid products={fresh} catalog={catalog} lang={lang}/>
      </section>
      {pair.every(p=>p && isInStock(p) && photo(p,0)) && <Look lang={lang} pieces={pair.map(p=>({
        name:pick(p.name,lang),slug:p.slug,src:photo(p,0),color:pick(catalog.colors[defaultColor(p)].name,lang),
        sizes:p.variants.filter(v=>v.color===defaultColor(p)&&v.stock>0).map(({sku,price,size,stock})=>({sku,price:price??p.price,size,stock}))
      }))}/>}
      <Reviews catalog={catalog} lang={lang}/>
      {more.length>0 && <section className="studio-block light">
        {heading(ar?'اختيارات أرينا':'Arena picks','shop')}
        <ProductGrid products={more} catalog={catalog} lang={lang}/>
      </section>}
    </div>
  </>
}
