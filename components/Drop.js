'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRef, useState } from 'react'
import { ArrowIcon } from './Icons.js'

export default function Drop({ slides, lang }) {
  const [index, setIndex] = useState(0)
  const start = useRef(null)
  const ar = lang === 'ar'
  const slide = slides[index]
  const change = n => setIndex(i => (i + n + slides.length) % slides.length)
  return (
    <section className="drop" aria-label={ar ? 'مجموعات مختارة' : 'Featured collections'}
      onTouchStart={e => { start.current = e.touches[0] }}
      onTouchEnd={e => {
        if (!start.current) return
        const dx = start.current.clientX - e.changedTouches[0].clientX
        const dy = start.current.clientY - e.changedTouches[0].clientY
        if (Math.abs(dx) > Math.max(50, Math.abs(dy))) change(Math.sign(dx) * (ar ? -1 : 1))
        start.current = null
      }}>
      <div className="campaign" key={slide.slug}>
        {slide.images.map(src => <Image key={src} src={src} alt="" width={800} height={1000} sizes="(max-width: 767px) 58vw, 36vw" priority={index === 0} />)}
      </div>
      <div className="drop-copy" aria-live="polite">
        <span className="edition" lang="en" dir="ltr">ARENA WEAR &nbsp; / &nbsp; {slide.label}</span>
        <h1 className={slide.title.length > 10 ? 'long-title' : ''} lang="en" dir="ltr">{slide.title}</h1>
        <Link className="drop-link" href={`/${lang}/collections/${slide.slug}`}>{ar ? 'تسوّق المجموعة' : 'Shop collection'} <ArrowIcon width={21} height={21} /></Link>
      </div>
      <div className="slider-tools">
        <button aria-label={ar ? 'السابق' : 'Previous collection'} onClick={() => change(-1)}><ArrowIcon width={19} height={19} /></button>
        <button aria-label={ar ? 'التالي' : 'Next collection'} onClick={() => change(1)}><ArrowIcon width={19} height={19} /></button>
        <span>0{index + 1}</span><i><b style={{width: (index + 1) * 100 / slides.length + '%'}} /></i>0{slides.length}
      </div>
    </section>
  )
}
