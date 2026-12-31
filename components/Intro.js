'use client'

import { useEffect, useRef, useState } from 'react'

// The full-screen video with ENTER over the home page, once per visit.
const KEY = 'arena-entered'

export default function Intro({ label }) {
  const video = useRef(null)
  const panel = useRef(null)
  const [state, setState] = useState('open') // open, leaving, gone

  useEffect(() => {
    let entered = false
    try { entered = Boolean(sessionStorage.getItem(KEY)) } catch { /* private window: shown */ }
    if (entered) { setState('gone'); return undefined }
    const dialog = panel.current
    dialog.showModal()
    // Phones that save power may refuse to play: the picture stays.
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) video.current?.play().catch(() => {})
    return () => dialog.close()
  }, [])

  function enter() {
    try { sessionStorage.setItem(KEY, '1') } catch { /* asked again next time */ }
    setState('leaving')
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setState('gone')
    else setTimeout(() => setState('gone'), 600)
  }

  if (state === 'gone') return null
  return (
    <dialog ref={panel} onCancel={enter} className={`intro${state === 'leaving' ? ' leaving' : ''}`} aria-label="Arena Wear">
      <video ref={video} src="/arena-intro.mp4" poster="/arena-intro.jpg" muted loop playsInline preload="auto" aria-hidden="true" />
      <button type="button" onClick={enter}>{label}</button>
    </dialog>
  )
}
