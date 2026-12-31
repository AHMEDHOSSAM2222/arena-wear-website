import TrackView from '@/components/TrackView.js'
import { getDictionary } from '@/lib/i18n.js'
import { pageMeta } from '@/lib/seo.js'

export async function generateMetadata({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  return pageMeta(lang, 'track', { title: dict.track.title, description: dict.track.intro })
}

export default async function Track({ params }) {
  const { lang } = await params
  const dict = getDictionary(lang)
  return (
    <div className="container text-page track-page">
      <h1 className="wall-title">{dict.track.title}</h1>
      <p className="lead">{dict.track.intro}</p>
      <TrackView lang={lang} dict={{ track: dict.track, order: dict.order, checkout: dict.checkout, product: dict.product }} />
    </div>
  )
}
