'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useCart } from './CartProvider.js'
import { formatPrice } from '../lib/format.js'
import {Save} from './Saved.js'
import Fit from './Fit.js'
import {LOW_STOCK} from '../lib/catalog.js'
import { BagIcon } from './Icons.js'

// The same 4-second turn, packed as ten 4×3 sheets so reverse scrolling
// never needs a video seek or permission to autoplay.
const width = 400, height = 636, perSheet = 12, frames = 120

function draw(ctx, sheet, index) {
  const x = index % 4, y = Math.floor((index % perSheet) / 4)
  ctx.clearRect(0,0,width,height)
  ctx.drawImage(sheet, x*width, y*height, width, height, 0, 0, width, height)
}

function useTurntable(track, canvas, angle) {
  useEffect(() => {
    const root = track.current
    const ctx = canvas.current.getContext('2d')
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const sheets = new Map()
    const ready = new Set()
    let pending = 0, last = -1, stopped = false
    function fallback() {
      root.dataset.mode = 'photo'
    }
    if (!ctx) fallback()

    function load(number) {
      if (sheets.has(number)) return sheets.get(number)
      const image = new Image()
      image.decoding = 'async'
      image.fetchPriority = number==='loop' ? 'high' : 'low'
      image.onload = () => {
        if (stopped) return
        ready.add(number)
        schedule()

      }
      image.onerror = () => { if(number==='loop') fallback() }
      image.src = '/turn/'+number+'.webp'
      sheets.set(number,image)
      return image
    }

    function update() {
      pending = 0
      if (stopped || !angle.current || !root.isConnected) return
      const rect = root.getBoundingClientRect()
      root.toggleAttribute("data-active",rect.bottom > 120)
      const travel = root.querySelector('.runway-distance').offsetHeight
      const offset = Math.max(0,-rect.top)
      const progress = travel ? Math.min(1,offset/travel) : 0
      const turn = Math.round(progress*frames)
      const index = turn % frames
      const number = Math.floor(index/perSheet)
      root.style.setProperty('--reveal', Math.min(1,Math.max(0,offset-travel)/150))
      if (root.dataset.mode==='photo') return
      if (motion.matches) { root.dataset.mode='still'; return }
      const loop=load('loop')
      if (!ready.has('loop')) return
      if (index===0) {
        root.dataset.mode='still'
        last=-1
      } else {
        if(!navigator.connection?.saveData){
          load(number)
          const next=number+(index%perSheet<6?-1:1)
          if(next>=0 && next<frames/perSheet) load(next)
        }
        const high=ready.has(number)
        const key=high ? index : frames+Math.floor(index/4)
        if (last!==key) {
          try {
            if(high) draw(ctx,sheets.get(number),index)
            else {
              const frame=Math.floor(index/4)
              ctx.clearRect(0,0,width,height)
              ctx.drawImage(loop,(frame%6)*160,Math.floor(frame/6)*254,160,254,0,0,width,height)
            }
          } catch { fallback(); return }
          last=key
          root.dataset.mode='spin'
        }
      }
      root.style.setProperty('--turn',progress)
      angle.current.textContent = String(turn*3).padStart(3,'0')+'°'
    }
    function schedule() {
      if (!pending && !stopped) pending = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll',schedule,{passive:true})
    window.addEventListener('resize',schedule)
    motion.addEventListener('change',schedule)
    return () => {
      stopped = true
      cancelAnimationFrame(pending)
      window.removeEventListener('scroll',schedule)
      window.removeEventListener('resize',schedule)
      motion.removeEventListener('change',schedule)
      for (const image of sheets.values()) if (image) image.onload = image.onerror = null
    }
  },[track,canvas,angle])
}

export default function Runway({lang,piece}) {
  const ar = lang==='ar'
  const track = useRef(null), canvas = useRef(null), angle = useRef(null)
  useTurntable(track, canvas, angle)
  const cart = useCart()
  const [sku,select] = useState(null)
  const full = v => !v.stock || cart.items.some(item=>item.sku===v.sku && item.quantity>=v.stock)
  const variant = piece.sizes.find(v=>v.sku===sku && !full(v))
  const price = variant?.price ?? Math.min(...piece.sizes.filter(v=>v.stock>0).map(v=>v.price))
  const href = '/'+lang+'/products/'+piece.slug

  function showFit(event) {
    event.preventDefault()
    document.getElementById('fit').scrollIntoView({
      block:'end',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
    })
    document.getElementById('fit').focus({preventScroll:true})
  }

  return <section ref={track} className="runway" aria-label={piece.name}>
    <link rel="preload" href="/turn/loop.webp" as="image" media="(prefers-reduced-motion: no-preference)"/>
    <div className="runway-scene">
      <div className="runway-brand" lang="en" dir="ltr" aria-hidden="true">ARENA</div>
      <div className="runway-portrait">
        <img src="/turn/front.webp" alt={piece.name} fetchPriority="high"/>
        <canvas ref={canvas} width={width} height={height} role="img" aria-label={ar?'محاكاة للقطعة بالذكاء الاصطناعي':'AI simulation of the garment'}/>
      </div>
      <div className="runway-degree" lang="en" dir="ltr" aria-hidden="true">
        <span ref={angle}>000°</span><i/>
      </div>
      <div className="runway-copy">
        <div className="runway-caption" dir="ltr">
          <div lang="en">
            <small>WINTER 27 <b>{formatPrice(price,lang)}</b></small>
            <h1>QUARTER ZIP</h1>
          </div>
          <a href="#fit" onClick={showFit} className="runway-shortcut" aria-label={ar?'اختار مقاسك':'Choose size'}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 3v17m-8-8 8 8 8-8"/></svg>
          </a>
        </div>
        <div className="runway-line"><i/></div>
        <div className="runway-actions">
          <a href="#fit" onClick={showFit} className="runway-instruction">
            <span>{ar?'اسحب لفوق لتدوير الموديل':'Scroll to rotate'}</span>
            <strong>{ar?'اختار مقاسك':'Choose size'}</strong>
          </a>
          <a href="#collections">{ar?'المجموعات':'Collections'} ↓</a>
        </div>
      </div>
      <span className="runway-ai" lang="en" dir="ltr">AI / 360°</span>
    </div>
    <div className="runway-distance" aria-hidden="true"/>
    <div className="runway-shop" id="fit" tabIndex={-1}>
      <div className="runway-item">
        <Save slug={piece.slug} name={piece.name} lang={lang}/>
        <h2 dir="auto">{piece.name}</h2>
        <b>{formatPrice(price,lang)}</b>
      </div>
      <Link className="try-link" href={`/${lang}/fit`} prefetch={false}><span lang="en" dir="ltr">✦ ARENA FIT AI</span>{ar?"جرّبها على صورتك":"Virtual try-on"}</Link>
      <div className="runway-meta">
        <span>{ar?'نبيتي · قصّة مريحة':'Burgundy · Relaxed fit'}</span>
        <Link href={href}>{ar?'الصور الأصلية والتفاصيل':'Original photos & details'}</Link>
      </div>
      <Fit lang={lang} preview={piece.preview} guide={piece.guide} sizes={piece.sizes} choose={size=>select(piece.sizes.find(v=>v.size===size)?.sku)}/>
      {variant && !piece.preview && variant.stock<=LOW_STOCK && <p className="stock-note low">{ar?'فاضل '+variant.stock+' بس':'Only '+variant.stock+' left'}</p>}
      <div className="runway-sizes" role="group" aria-label={ar?'المقاس':'Size'} dir="ltr">
        {piece.sizes.map(v=><button key={v.sku} disabled={full(v)} aria-pressed={v===variant} onClick={()=>select(v.sku)}>{v.size}</button>)}
      </div>
      <button className="studio-cta" disabled={!cart.ready || !variant}
        onClick={()=>cart.add(variant.sku,1,variant.stock,{
          message:ar?'اتضافت للسلة':'Added to bag', href:'/'+lang+'/cart',cta:ar?'شوف السلة':'View bag'
        })}>
        <BagIcon/>{variant?(ar?'أضف للسلة':'Add to bag'):(ar?'اختار مقاسك':'Select your size')}
      </button>
    </div>
  </section>
}
