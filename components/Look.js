'use client'

import Image from 'next/image'
import Link from 'next/link'
import {useState} from 'react'
import {useCart} from './CartProvider.js'
import {formatPrice} from '../lib/format.js'
import {BagIcon} from './Icons.js'

export default function Look({pieces,lang}){
  const cart=useCart()
  const ar=lang==='ar'
  const [choices,set]=useState({})
  const full=v=>cart.items.some(i=>i.sku===v.sku && i.quantity>=v.stock)
  const selected=pieces.map(p=>p.sizes.find(v=>v.sku===choices[p.slug]&&!full(v)))
  const ready=selected.every(Boolean)
  const total=pieces.reduce((n,p,i)=>n+(selected[i]?.price??Math.min(...p.sizes.map(v=>v.price))),0)
  return <section className="look">
    <div className="look-art">
      <strong dir="ltr" lang="en">THE<br/>LOOK.</strong>
      <Image src={pieces[0].src} alt="" fill sizes="(max-width:767px) 80vw, 42vw"/>
    </div>
    <div className="look-choices">
      <h2>{ar?'تسوّق الإطلالة':'Shop the look'}</h2>
      {pieces.map((p,i)=><div className="look-row" key={p.slug}>
        <Link href={`/${lang}/products/${p.slug}`}><Image width={72} height={94} src={p.src} alt={p.name}/></Link>
        <div><b dir="auto">{p.name}</b>
        <p>{p.color} · {formatPrice(selected[i]?.price??p.sizes[0].price,lang)}</p>
        <div className="look-sizes" role="group" aria-label={p.name}>{p.sizes.map(v=><button key={v.sku} disabled={full(v)} aria-pressed={selected[i]?.sku===v.sku} onClick={()=>set({...choices,[p.slug]:v.sku})}>{v.size}</button>)}</div></div>
      </div>)}
      <button className="studio-cta" disabled={!ready} onClick={()=>{
        cart.addPair(selected,{message:ar?'اتضافت القطعتين للسلة':'Both pieces added',href:`/${lang}/cart`,cta:ar?'شوف السلة':'View bag'})
        set({})
      }}><BagIcon/>{ready?(ar?'أضف القطعتين':'Add both'):(ar?'اختار المقاسين':'Choose both sizes')} · {formatPrice(total,lang)}</button>
    </div>
  </section>
}
