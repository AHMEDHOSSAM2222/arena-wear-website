'use client'

import { useRef, useState } from 'react'

export default function MobileIntro({ lang }) {
  const video = useRef(null)
  const [paused, setPaused] = useState(true)
  const ar = lang === 'ar'
  return (
    <section className="mobile-intro" aria-label="Arena Wear">
      <video ref={video} muted playsInline autoPlay loop preload="metadata" poster="/arena-intro.jpg"
        onPlaying={() => setPaused(false)} onPause={() => setPaused(true)}>
        <source media="(max-width: 767px)" src="/arena-intro.mp4" type="video/mp4" />
      </video>
      <a href="#collections">{ar ? 'دخول' : 'Enter'}</a>
      <button type="button" aria-label={paused ? (ar ? 'تشغيل الفيديو' : 'Play video') : (ar ? 'إيقاف مؤقت' : 'Pause video')}
        onClick={() => video.current.paused ? video.current.play().catch(() => setPaused(true)) : video.current.pause()}>
        {paused ? '▶' : 'Ⅱ'}
      </button>
    </section>
  )
}
