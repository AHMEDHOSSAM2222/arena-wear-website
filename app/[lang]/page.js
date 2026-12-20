import Drop from '@/components/Drop.js'
import MobileIntro from '@/components/MobileIntro.js'
import Link from 'next/link'
import GarmentArt from '@/components/GarmentArt.js'
import Image from 'next/image'
import BannerHero from '@/components/BannerHero.js'
import { ProductGrid } from '@/components/ProductCard.js'
import { ArrowIcon, CashIcon, TruckIcon, SwapIcon, PhoneIcon } from '@/components/Icons.js'
import { getDictionary, pick, fill } from '@/lib/i18n.js'
import { newArrivals, onSale, colorOf, collectionPicture } from '@/lib/catalog.js'
import { getCatalog, getSite } from '@/lib/source.js'
import { pageMeta } from '@/lib/seo.js'

export async function generateMetadata({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  return pageMeta(lang, '', { title: { absolute: `Arena Wear — ${dict.home.heroTitle}` }, description: dict.meta.description })
}

function CollectionPicture({ catalog, collection }) {
  const picture = collectionPicture(catalog, collection)
  if (picture?.photo) {
    return <div className="collection-art has-photo" aria-hidden="true"><Image src={picture.photo} alt="" fill sizes="(min-width: 768px) 20vw, 50vw" /></div>
  }
  return (
    <div className="collection-art" aria-hidden="true">
      {picture?.art && <GarmentArt kind={picture.art.kind} color={colorOf(catalog, picture.art.color).hex} print="mark" label="" />}
    </div>
  )
}

function SectionHead({ title, href, more }) {
  return (
    <div className="section-head">
      <h2 className="section-title">{title}</h2>
      {href && <Link href={href} className="more-link">{more} <ArrowIcon width={18} height={18} /></Link>}
    </div>
  )
}

export default async function Home({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  const catalog = getCatalog()
  const site = getSite()
  const fresh = newArrivals(catalog, 4)
  const sale = onSale(catalog, catalog.products.length).filter(p => !fresh.includes(p)).slice(0, 4)
  const photo = (slug, n) => {
    const p = catalog.products.find(item => item.slug === slug)
    return p?.photos?.[p.colors[0]]?.[n]
  }
  const slides = [
    ['winter-26', 'WINTER ’27', 'NEW COLLECTION', 'burgundy-quarter-zipper-sweatshirt', 1, 6],
    ['hoodies-zip-ups', 'ZIP UPS', 'THE EDIT', 'half-zipper-hoodie', 1, 8],
    ['most-wanted', 'MOST WANTED', 'THE EDIT', 'round-hoodie', 3, 9],
  ].map(([slug, title, label, product, a, b]) => ({
    slug, title, label, images: [photo(product, a), photo(product, b)],
  })).filter(s => s.images.every(Boolean) && catalog.collections.some(c => c.slug === s.slug))
  const featured = ['hoodies-zip-ups', 'polo-cardigan', 'sweatpants', 'tops']
  const collections = [...catalog.collections].sort((a, b) =>
    (featured.includes(a.slug) ? featured.indexOf(a.slug) : 99) - (featured.includes(b.slug) ? featured.indexOf(b.slug) : 99))
  const perks = [
    { icon: CashIcon, ...dict.home.perks.cod },
    { icon: TruckIcon, title: dict.home.perks.delivery.title, text: fill(dict.home.perks.delivery.text, { days: pick(site.delivery, lang) }) },
    { icon: SwapIcon, title: dict.home.perks.exchange.title, text: fill(dict.home.perks.exchange.text, { n: site.exchangeDays }) },
    { icon: PhoneIcon, ...dict.home.perks.instapay },
  ]

  return (
    <>
      <MobileIntro lang={lang} />
      {slides.length ? <Drop slides={slides} lang={lang} /> : site.banners?.length ? <BannerHero banners={site.banners} lang={lang} /> : (
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-copy">
            <p className="eyebrow on-dark">{dict.home.eyebrow}</p>
            <h1 className="hero-title">
              <span className="foil" lang="en">ARENA</span>
              <span className="hero-sub">{dict.home.heroTitle}</span>
            </h1>
            <p className="hero-text">{pick(site.tagline, lang)}</p>
            <div className="hero-actions">
              <Link href={`/${lang}/shop?sort=new`} className="btn btn-gold">{dict.home.shopNew}</Link>
              <Link href={`/${lang}/shop`} className="btn btn-ghost-light">{dict.home.shopAll}</Link>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="hero-card hero-card-back"><GarmentArt kind="tee" color="#F1EEE6" print="wordmark" label="" /></div>
            <div className="hero-card hero-card-front"><GarmentArt kind="hoodie" color="#D5C3A1" print="mark" label="" /></div>
          </div>
        </div>
      </section>
      )}

      <section id="collections" tabIndex={-1} className="section container">
        <SectionHead title={lang === 'ar' ? 'تسوّق حسب الفئة' : 'Shop by category'} href={`/${lang}/shop`} more={dict.home.viewAll} />
        <div className="collection-grid">
          {collections.slice(0, 4).map((c) => (
            <Link key={c.slug} href={`/${lang}/collections/${c.slug}`} className="collection-tile">
              <CollectionPicture catalog={catalog} collection={c} />
              <span className="collection-name">{pick(c.name, lang)} <ArrowIcon width={18} height={18} /></span>
            </Link>
          ))}
        </div>
      </section>

      {collections.length > 4 && <nav className="container edits" aria-label={dict.home.collectionsTitle}>
        {collections.slice(4).map(c => <Link key={c.slug} href={`/${lang}/collections/${c.slug}`}>{pick(c.name, lang)}</Link>)}
      </nav>}
      {!site.preview && <section className="perks">
        <div className="container perks-grid">
          {perks.map(({ icon: Icon, title, text }) => (
            <div className="perk" key={title}>
              <Icon />
              <div>
                <p className="perk-title">{title}</p>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>}

      <section className="section container">
        <SectionHead title={dict.home.newTitle} href={`/${lang}/shop?sort=new`} more={dict.home.viewAll} />
        <ProductGrid products={fresh} catalog={catalog} lang={lang} />
      </section>

      {sale.length > 0 && (
        <section className="section container">
          <SectionHead title={dict.home.saleTitle} />
          <ProductGrid products={sale} catalog={catalog} lang={lang} />
        </section>
      )}

      {!site.preview && <section className="store-band">
        <div className="container store-inner">
          <div>
            <p className="eyebrow on-dark">{pick(site.store.name, lang)}</p>
            <h2 className="store-title">{dict.home.storeTitle}</h2>
            <p>{dict.home.storeText}</p>
          </div>
          <Link href={`/${lang}/contact`} className="btn btn-gold">{dict.home.storeCta}</Link>
        </div>
      </section>}
    </>
  )
}
