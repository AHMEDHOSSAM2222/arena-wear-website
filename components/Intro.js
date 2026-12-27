'use client'

import { useEffect, useRef, useState } from 'react'

// The full-screen video with ENTER over the home page, once per visit.
const KEY = 'arena-entered'
// Runs before the page is drawn, so someone coming back to the home page
// while shopping doesn't see the video flash.
const SKIP = `try{if(sessionStorage.getItem('${KEY}'))document.documentElement.dataset.entered='1'}catch(e){}`

export default function Intro({ label }) {
  const video = useRef(null)
  const button = useRef(null)
  const [state, setState] = useState('open') // open, leaving, gone

  useEffect(() => {
    let entered = false
    try { entered = Boolean(sessionStorage.getItem(KEY)) } catch { /* private window: shown */ }
    if (entered) { setState('gone'); return undefined }
    button.current?.focus({ preventScroll: true })
    // Phones that save power may refuse to play: the picture stays.
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) video.current?.play().catch(() => {})
    document.body.classList.add('no-scroll')
    return () => document.body.classList.remove('no-scroll')
  }, [])

  function enter() {
    try { sessionStorage.setItem(KEY, '1') } catch { /* asked again next time */ }
    document.body.classList.remove('no-scroll')
    setState('leaving')
    setTimeout(() => setState('gone'), 600)
  }

  if (state === 'gone') return null
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SKIP }} />
      <noscript><style>{'.intro{display:none}'}</style></noscript>
      <div className={`intro${state === 'leaving' ? ' leaving' : ''}`} role="dialog" aria-modal="true" aria-label="Arena Wear">
        <video ref={video} src="/arena-intro.mp4" poster="/arena-intro.jpg" muted loop playsInline preload="auto" aria-hidden="true" />
        <button type="button" ref={button} onClick={enter}>{label}</button>
      </div>
    </>
  )
}
