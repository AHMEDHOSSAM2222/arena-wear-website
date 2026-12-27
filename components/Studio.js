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

function Orbit({slide,lang}){
  const modal=useRef(null)
  const drag=useRef(null)
  const [frame,setFrame]=useState(0)
  const [playing,play]=useState(false)
  const ar=lang==='ar'
  const count=slide.frames.length
  useEffect(()=>{
    if(!playing) return
    const timer=setInterval(()=>setFrame(i=>(i+1)%count),Math.max(65,4200/count))
    return ()=>clearInterval(timer)
  },[playing,count])
  return <>
    <button className="orbit-open" onClick={()=>{
      modal.current.showModal()
      play(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    }}><span>⟳</span> {ar?'لفّ الموديل':'Spin view'}</button>
    <dialog className="orbit" ref={modal} onClose={()=>play(false)}
      onTouchStart={e=>e.stopPropagation()} onTouchEnd={e=>e.stopPropagation()}
      aria-label={ar?'زوايا القطعة':'Product views'}>
      <div className="orbit-top"><b dir="ltr">ARENA / STUDIO</b>
        <button onClick={()=>modal.current.close()} aria-label={ar?'إغلاق':'Close'}>×</button></div>
      <div className="orbit-stage" dir="ltr" onPointerDown={e=>{
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current={x:e.clientX,frame}
        play(false)
      }} onLostPointerCapture={()=>drag.current=null} onPointerMove={e=>{
        if(!drag.current)return
        const step=Math.round((e.clientX-drag.current.x)*count/(e.currentTarget.clientWidth*.8))
        setFrame(((drag.current.frame+step)%count+count)%count)
      }}>
        {slide.frames.map((src,i)=><Image key={i} alt="" src={src} fill sizes="500px" draggable={false} loading="eager" style={{opacity:i===frame?1:0}}/>)}
      </div>
      <div className="orbit-controls" dir="ltr">
        <button onClick={()=>play(!playing)} aria-label={ar?'تشغيل أو إيقاف':'Play or pause'}>{playing?<svg width="14" height="18" fill="currentColor"><path d="M1 1h4v16H1zM9 1h4v16H9z"/></svg>:'▶'}</button>
        <input type="range" min="0" max={count-1} value={frame} aria-label={ar?'الزاوية':'Angle'} onChange={e=>{play(false);setFrame(+e.target.value)}}/>
        <b>{frame+1} / {count}</b>
      </div>
      <p>{ar?'اسحب يمين وشمال لتغيير الزاوية':'Drag left or right to turn'}</p>
      <Link className="studio-cta" href={`/${lang}/products/${slide.item}`}>{ar?'اختار مقاسك':'Choose size'} <ArrowIcon/></Link>
    </dialog>
  </>
}
