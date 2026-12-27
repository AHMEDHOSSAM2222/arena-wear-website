'use client'

import Image from 'next/image'
import Link from 'next/link'
import {useRef,useState,useEffect} from 'react'
import {ArrowIcon} from './Icons.js'

export default function Studio({slides,lang}) {
  const ar = lang==='ar'
  const start = useRef(null)
  const [index,select] = useState(0)
  const s = slides[index]
  const change = step => select(i=>(i+step+slides.length)%slides.length)
  return <section className="cover" onTouchStart={e=>{start.current=e.touches[0]}}
    onTouchEnd={e=>{
      if(!start.current) return
      const dx=start.current.clientX-e.changedTouches[0].clientX
      const dy=start.current.clientY-e.changedTouches[0].clientY
      if(Math.abs(dx)>Math.max(42,Math.abs(dy))) change(Math.sign(dx)*(ar?-1:1))
      start.current=null
    }}>
    <div className="studio-shot" key={s.src}>
      <Image src={s.src} alt="" fill sizes="(max-width:767px) 110vw, 65vw" priority/>
    </div>
    <div className="cover-copy" aria-live="polite">
      <small dir="ltr"><i/>{s.label}</small>
      <h1 dir="ltr" lang="en">{s.title} <em>{s.accent}</em></h1>
      <Link className="studio-cta" href={`/${lang}/collections/${s.slug}`}>{ar?'تسوّق المجموعة':'Shop collection'}<ArrowIcon/></Link>
    </div>
    {s.frames.length>1 && <Orbit key={s.item} slide={s} lang={lang}/>}
    <Link className="hotspot" href={`/${lang}/products/${s.item}`} aria-label={ar?'تفاصيل القطعة':'Shop this piece'}>+</Link>
    {slides.length>1 && <div className="cover-dial">
      <button onClick={()=>change(-1)} aria-label={ar?'السابق':'Previous'}><ArrowIcon/></button>
      <button onClick={()=>change(1)} aria-label={ar?'التالي':'Next'}><ArrowIcon/></button>
    </div>}
    <div className="cover-meter">{slides.map((slide,n)=><span key={slide.slug} className={n===index?'lit':''}/>)}</div>
  </section>
}

function Orbit({slide,lang}) {
  const ar = lang === 'ar'
  const modal = useRef(null)
  const video = useRef(null)
  const drag = useRef(null)
  const [open,setOpen] = useState(false)
  const [failed,setFailed] = useState(false)
  const [originals,setOriginals] = useState(false)
  const [playing,setPlaying] = useState(false)
  const [position,setPosition] = useState(0)
  const [ready,setReady] = useState(false)
  const movie = slide.spin && !failed && !originals
  const steps = movie ? 120 : slide.frames.length
  const positionLabel = movie ? Math.round(position*360/steps)+'°' : (position+1)+' / '+steps

  useEffect(()=>{
    if(slide.spin && new URLSearchParams(location.search).get('spin')==='burgundy') setOpen(true)
  },[slide.spin])

  useEffect(()=>{
    if(!open) return
    const dialog = modal.current
    if(!dialog.open) dialog.showModal()
    const clip = video.current
    if(!clip) return
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      clip.play().catch(()=>setPlaying(false))
    }
    return ()=>clip.pause()
  },[open,movie])

  useEffect(()=>{
    if(!movie || !playing) return
    const clip = video.current
    let id
    function sync() {
      if(clip.duration) setPosition(Math.min(steps-1,Math.floor(steps*clip.currentTime/clip.duration)))
      id=requestAnimationFrame(sync)
    }
    sync()
    return ()=>cancelAnimationFrame(id)
  },[movie,playing,steps])

  function seek(index) {
    if(movie && !ready) return
    if(movie) {
      const clip=video.current
      clip.pause()
      clip.currentTime=(index+0.25)*clip.duration/steps
    }
    setPosition(index)
  }

  function reset() {
    setReady(false)
    setPlaying(false)
    setPosition(0)
    drag.current=null
  }

  return <>
    <button className="orbit-open" onClick={()=>setOpen(true)}>
      <span dir="ltr">{slide.spin && !failed ? '360°' : '⟳'}</span>{ar?'لفّ الموديل':'Spin view'}
    </button>
    <dialog className="orbit" ref={modal} onClose={()=>{
      setOpen(false)
      setOriginals(false)
      reset()
      if(slide.spin && new URLSearchParams(location.search).get('spin')==='burgundy'){
        const url=new URL(location.href)
        url.searchParams.delete('spin')
        history.replaceState(history.state,'',url)
      }
    }} onTouchStart={e=>e.stopPropagation()} onTouchEnd={e=>e.stopPropagation()}
       aria-label={ar?'زوايا القطعة':'Product views'}>
      <div className="orbit-top"><b dir="ltr">ARENA / STUDIO</b>
        <button onClick={()=>modal.current.close()} aria-label={ar?'إغلاق':'Close'}>×</button></div>
      {open && <>
        <div className="orbit-stage" dir="ltr" onPointerDown={e=>{
          if(movie && !ready) return
          e.currentTarget.setPointerCapture(e.pointerId)
          video.current?.pause()
          drag.current={x:e.clientX,position}
        }} onLostPointerCapture={()=>drag.current=null} onPointerMove={e=>{
          if(!drag.current)return
          const step=Math.round((e.clientX-drag.current.x)*steps/(e.currentTarget.clientWidth*.85))
          seek(((drag.current.position+step)%steps+steps)%steps)
        }}>
          {movie ? <video ref={video} src={slide.spin} muted playsInline loop preload="auto"
            onLoadedData={()=>setReady(true)} onPlaying={()=>setPlaying(true)}
            onPause={()=>setPlaying(false)} onError={()=>{reset();setFailed(true)}}
            aria-label={ar?'دوران الموديل بالذكاء الاصطناعي':'AI-generated model rotation'}/>
          : slide.frames.map((src,i)=><Image key={i} alt="" src={src} fill sizes="500px" draggable={false} loading="eager" style={{opacity:i===position?1:0}}/>)}
          {movie && !ready && <span className="orbit-loading">{ar?'جاري التحميل…':'Loading…'}</span>}
          {(!movie || ready) && <span className="orbit-tip">
            <svg width="20" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M1 7h18M6 2L1 7l5 5M14 2l5 5-5 5"/></svg>
            {ar?'اسحب للتدوير':'Drag to spin'}
          </span>}
        </div>
        <div className="orbit-controls" dir="ltr">
          {movie && <button disabled={!ready} onClick={()=>{
            const clip=video.current
            if(clip.paused) clip.play().catch(()=>setPlaying(false))
            else clip.pause()
          }} aria-label={playing?(ar?'إيقاف':'Pause'):(ar?'تشغيل':'Play')}>
            <svg width="16" height="18" fill="currentColor"><path d={playing?'M2 1h4v16H2zM10 1h4v16h-4z':'M2 1L15 9L2 17Z'}/></svg>
          </button>}
          <input type="range" min="0" max={steps-1} value={position} disabled={movie&&!ready}
            aria-valuetext={positionLabel} aria-label={ar?'الزاوية':'Angle'} onChange={e=>seek(+e.target.value)}/>
          <b>{positionLabel}</b>
        </div>
        <div className="orbit-info">
          <span>{movie?(ar?'محاكاة بالذكاء الاصطناعي':'AI simulation'):(ar?'صور المنتج الأصلية':'Original photos')}</span>
          {slide.spin && !failed && <button onClick={()=>{reset();setOriginals(!originals)}}>
            {movie?(ar?'شوف الصور الأصلية':'Original photos'):(ar?'ارجع لعرض ٣٦٠°':'AI spin 360°')}
          </button>}
        </div>
        <Link className="studio-cta" href={`/${lang}/products/${slide.item}`}>{ar?'اختار مقاسك':'Choose size'} <ArrowIcon/></Link>
      </>}
    </dialog>
  </>
}
