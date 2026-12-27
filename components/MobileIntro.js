'use client'

import { useEffect, useRef, useState } from 'react'

export default function MobileIntro({ lang }) {
  const video = useRef(null)
  const [paused, setPaused] = useState(true)
  const ar = lang === 'ar'
  const start = useRef(null)
  const [entered, setEntered] = useState(false)

  useEffect(() => {
    try {
      if (sessionStorage.getItem('arena-entered') || location.hash === '#collections' || new URLSearchParams(location.search).get('spin') === 'burgundy') setEntered(true)
    } catch {}
  }, [])

  function enter() {
    try { sessionStorage.setItem('arena-entered', '1') } catch {}
    setEntered(true)
    video.current?.pause()
    document.getElementById('collections')?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function swipe(event) {
    const from = start.current
    start.current = null
    if (!from || event.touches.length) return
    const to = event.changedTouches[0]
    const distance = from.clientY - to.clientY
    if (distance >= 45 && distance > Math.abs(from.clientX - to.clientX)) enter()
  }

  return (
    <section className="mobile-intro" aria-label="Arena Wear" data-entered={entered} inert={entered}
      onTouchStart={e => { start.current = e.touches.length === 1 ? e.touches[0] : null }}
      onTouchCancel={() => { start.current = null }} onTouchEnd={swipe}>
      <video ref={video} muted playsInline autoPlay loop preload="metadata" poster="/arena-intro.jpg"
        onPlaying={() => setPaused(false)} onPause={() => setPaused(true)}>
        {!entered && <source media="(max-width: 767px)" src="/arena-intro.mp4" type="video/mp4" />}
      </video>
      <img className="studio-logo" src="/arena-logo-light.png" alt="Arena" />
      <button className="intro-enter" type="button" onClick={enter}>Enter</button>
      <span className="intro-hint">{ar ? 'اسحب لفوق' : 'Swipe up'} ↑</span>
      <button className="intro-play" type="button" aria-label={paused ? (ar ? 'تشغيل الفيديو' : 'Play video') : (ar ? 'إيقاف مؤقت' : 'Pause video')}
        onClick={() => video.current.paused ? video.current.play().catch(() => setPaused(true)) : video.current.pause()}>
        {paused ? '▶' : 'Ⅱ'}
      </button>
    </section>
  )
}
