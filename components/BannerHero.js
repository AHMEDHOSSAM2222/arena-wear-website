import Link from 'next/link'
import Image from 'next/image'
import { pick } from '../lib/i18n.js'

// The home page's banners from the Arena system: a photo each, with a
// title, a line and a button. More than one slide sideways (swipe on a
// phone).
export default function BannerHero({ banners, lang }) {
  return (
    <section className="banners" aria-roledescription="carousel">
      <div className="banner-strip" tabIndex={0}>
        {banners.map((b, i) => {
          const title = pick(b.title, lang)
          return (
            <div className="banner" key={i} aria-roledescription="slide" aria-label={`${i + 1} / ${banners.length}`}>
              <Image src={b.image} alt="" fill sizes="(max-width: 768px) 1150px, 100vw" priority={i === 0} className="banner-photo" />
              <div className="banner-shade" />
              <div className="container banner-copy">
                {i === 0 ? <h1 className="banner-title">{title}</h1> : <h2 className="banner-title">{title}</h2>}
                {pick(b.text, lang) && <p className="banner-text">{pick(b.text, lang)}</p>}
                {pick(b.button, lang) && <Link href={`/${lang}/${b.link}`} className="btn btn-gold">{pick(b.button, lang)}</Link>}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
