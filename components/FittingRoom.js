'use client'

import Link from 'next/link'
import {useEffect,useRef,useState} from 'react'
import {frontPose,samplePose,drape} from '../lib/try-on.js'
import {estimate,fitGuide} from '../lib/fit.js'
import {formatPrice} from '../lib/format.js'
import {useCart} from './CartProvider.js'
import {BagIcon} from './Icons.js'

const example={url:'/fitting/demo.webp',w:1086,h:1448,pose:frontPose([samplePose],1086,1448)}
const guide=fitGuide('zipper')
const defaults={scale:1,offset:0}
function load(src){
  const image=new Image()
  image.src=src
  return image.decode().then(()=>image)
}

export default function FittingRoom({lang,item}){
  const ar=lang==='ar'
  const t=(a,b)=>ar?a:b
  const cart=useCart()
  const layer=useRef(null), input=useRef(null), job=useRef(0)
  const [shirt,setShirt]=useState(null)
  const [photo,setPhoto]=useState(example)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [wipe,setWipe]=useState(100)
  const [loose,setLoose]=useState(false)
  const [tune,adjust]=useState(defaults)
  const [body,measure]=useState({height:'',weight:''})
  const [size,select]=useState('')
  const [exported,publish]=useState('')
  const own=photo!==example
  const variant=item.sizes.find(v=>v.size===size)
  const full=v=>!v.stock||cart.items.some(line=>line.sku===v.sku && line.quantity>=v.stock)
  const base=estimate('zipper',body)
  const suggested=base && (loose ? ({S:'M',M:'L',L:'XL'})[base.size] : base.size)
  const recommended=item.sizes.find(v=>v.size===suggested)
  const href='/'+lang+'/products/'+item.slug

  useEffect(()=>{
    load('/fitting/quarter.webp').then(setShirt).catch(()=>setError(t('تعذّر تحميل القطعة. حدّث الصفحة.','Could not load garment. Refresh to retry.')))
    return ()=>{job.current++}
  },[])
  useEffect(()=>()=>{if(own) URL.revokeObjectURL(photo.url)},[photo,own])
  useEffect(()=>()=>{if(exported)URL.revokeObjectURL(exported)},[exported])
  useEffect(()=>{
    if(!shirt)return
    drape(layer.current,shirt,photo.pose,{...tune,loose})
    publish('')
  },[shirt,photo,tune,loose])

  function show(next){
    setPhoto(next);adjust(defaults);setWipe(100);setError('');publish('')
  }
  async function upload(event){
    const file=event.target.files?.[0]
    event.target.value=''
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024){
      setError(t('اختار JPG أو PNG أو WebP لحد 12 ميجا.','Use JPG, PNG or WebP up to 12 MB.'));return
    }
    const id=++job.current
    setBusy(true);setError('')
    const url=URL.createObjectURL(file)
    let retained=false
    try{
      const img=await load(url)
      if(img.naturalWidth*img.naturalHeight>50000000)throw Error('size')
      const ratio=Math.min(1,1448/Math.max(img.naturalWidth,img.naturalHeight))
      const source=document.createElement('canvas')
      const w=source.width=Math.round(img.naturalWidth*ratio)
      const h=source.height=Math.round(img.naturalHeight*ratio)
      source.getContext('2d').drawImage(img,0,0,w,h)
      const {findPose}=await import('../lib/local-pose.js')
      if(id!==job.current)return
      const pose=frontPose(await findPose(source),w,h)
      if(id!==job.current)return
      if(!pose){
        setError(t('محتاجين شخص واحد مواجه للكاميرا، من الرأس لحد الفخذين، والإيدين على الجنب.','Use one front-facing person, head to thighs, arms down at your sides.'))
        return
      }
      retained=true
      show({url,w,h,pose})
    }catch{
      if(id===job.current)setError(t('معرفناش نقرأ الصورة أو نشغّل الموديل. جرّب JPG أصغر واتأكد من الاتصال.','Could not read the photo or load the model. Try a smaller JPG and check your connection.'))
    }finally{
      if(!retained)URL.revokeObjectURL(url)
      if(id===job.current)setBusy(false)
    }
  }
  async function save(){
    const id=job.current
    const c=document.createElement('canvas')
    c.width=photo.w;c.height=photo.h
    const ctx=c.getContext('2d')
    const source=await load(photo.url).catch(()=>null)
    if(id!==job.current)return
    if(!source){setError(t('تعذّر حفظ الصورة. حاول تاني.','Could not save the photo. Please retry.'));return}
    ctx.drawImage(source,0,0,c.width,c.height)
    ctx.drawImage(layer.current,0,0)
    c.toBlob(blob=>{if(blob && id===job.current)publish(URL.createObjectURL(blob))},'image/jpeg',.93)
  }
  return <div className="room">
    <div className="fr-head">
      <h1 dir="ltr" lang="en">ARENA FIT <em>AI</em></h1>
      <Link href={href}>{t('تفاصيل القطعة','View product')}</Link>
    </div>
    <div className="fr-grid">
      <div className="fr-visual">
        <div className="fr-frame" style={{'--ratio':photo.w/photo.h,'--wipe':wipe+'%'}} dir="ltr">
          <img src={photo.url} alt={own?t('صورتك','Your photo'):t('شخصية تجريبية','Sample model')} />
          <canvas ref={layer} width={photo.w} height={photo.h} aria-hidden="true"/>
          <span className="fr-badge">{own?t('صورتك','Your photo'):t('مثال تجريبي','Sample model')}</span>
          <div className="fr-cut"><i>↔</i></div>
          <input type="range" min="0" max="100" value={wipe} onChange={e=>setWipe(+e.target.value)} aria-label={t('مقارنة قبل وبعد','Compare before and after')}/>
          <div className="fr-compare">
            <button aria-pressed={wipe===0} onClick={()=>setWipe(0)}>{t('قبل','Before')}</button>
            <button aria-pressed={wipe===50} onClick={()=>setWipe(50)}>{t('قارن','Compare')}</button>
            <button aria-pressed={wipe===100} onClick={()=>setWipe(100)}>{t('بعد','After')}</button>
          </div>
        </div>
        <input ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={upload}/>
        <button className="fr-upload btn btn-primary" disabled={busy||!shirt} onClick={()=>input.current.click()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M2 7h5l2-3h6l2 3h5v13H2z"/><circle cx="12" cy="13" r="4"/></svg>
          {busy?t('بنحدّد وضع الجسم…','Detecting pose…'):own?t('غيّر الصورة','Change photo'):t('جرّبها على صورتك','Try on your photo')}
        </button>
        <p className="fr-help">{t('صورة من قدّام لحد الفخذين وإيديك جنبك. صورتك بتفضل على جهازك.','Face forward, arms down, visible to mid-thigh. Your photo stays on your device.')}</p>
        {busy && <p role="status">{t('أول مرة بننزّل موديل تحديد وضع الجسم على جهازك (حوالي ١٧ ميجا).','First use downloads a pose model and runtime (about 17 MB).')}</p>}
        {error && <p className="field-error" role="alert">{error}</p>}
        {own && <div className="fr-tools">
          <button disabled={busy} onClick={()=>{job.current++;show(example);measure({height:'',weight:''});select('')}}>{t('امسح صورتي','Remove photo')}</button>
          {exported?<a href={exported} download="arena-fit.jpg">{t('نزّل الصورة','Download image')}</a>:<button onClick={save}>{t('جهّز صورة للحفظ','Prepare download')}</button>}
        </div>}
      </div>
      <div className="fr-details">
        <div className="fr-title"><h2>{item.name}</h2><b>{formatPrice(variant?.price??item.sizes[0].price,lang)}</b></div>
        <p className="fr-help">{t('تركيب بصري تقريبي للقطعة. راجع الصور الأصلية وجدول المقاس قبل الطلب.','Approximate overlay. Check the original photos and size chart before ordering.')}</p>
        <div className="fr-choice" dir="ltr">{['Regular','Oversized'].map((label,i)=>
          <button key={label} aria-pressed={loose===!!i} onClick={()=>{setLoose(!!i);select('');setWipe(100)}}>{label}</button>)}</div>
        <details>
          <summary>{t('ظبّط القطعة على الصورة','Adjust placement')}</summary>
          {['scale','offset'].map(key=><label key={key}>{key==='scale'?t('العرض','Width'):t('المكان الرأسي','Vertical position')}
            <input type="range" dir="ltr" min={defaults[key]-.18} max={defaults[key]+.18} step=".005" value={tune[key]} onChange={e=>{adjust({...tune,[key]:+e.target.value});setWipe(100)}}/>
          </label>)}
          <button className="link-button" onClick={()=>adjust(defaults)}>{t('إعادة الضبط','Reset')}</button>
        </details>
        <h3>{t('اعرف مقاسك','Find your size')}</h3>
        <div className="fit-fields">{['height','weight'].map(k=><label key={k}>
          {k==='height'?t('الطول (سم)','Height (cm)'):t('الوزن (كجم)','Weight (kg)')}
          <input className="input" type="number" inputMode="decimal" value={body[k]} onChange={e=>{measure({...body,[k]:e.target.value});select('')}}/>
        </label>)}</div>
        <p className="fr-help" role="status">{body.height&&body.weight ? recommended ?
          (t('اقتراح تقريبي للبالغين: ','Estimated adult size: ')+suggested+(!recommended.stock?t(' · خلص',' · sold out'):''))
          :t('مفيش مقاس قريب. راجع جدول المقاسات.','No close match. Check the size chart.') :
          t('الطول والوزن لترشيح مقاس تقريبي بس.','Height and weight are only used for an estimate.')}</p>
        <details className="fr-guide">
          <summary>{t('جدول مقاسات السويت شيرت','Sweatshirt size chart')}</summary>
          <p className="fr-help">{t('قارن بسويت شيرت مفرود عندك. قيس العرض من إبط لإبط.','Lay a sweatshirt flat and measure its width from armpit to armpit.')}</p>
          <table><thead><tr><th>{t('المقاس','Size')}</th><th>{t('العرض (سم)','Width (cm)')}</th><th>{t('الطول (سم)','Length (cm)')}</th></tr></thead>
            <tbody>{guide.map(row=><tr key={row.size} className={row.size===suggested?'suggested':''}>
              <th scope="row">{row.size}</th><td>{row.width}</td><td>{row.length}</td>
            </tr>)}</tbody>
          </table>
        </details>
        <div className="fr-sizes" dir="ltr">{item.sizes.map(v=><button key={v.sku} aria-pressed={size===v.size}
          className={v.size===suggested?'suggested':''} disabled={full(v)} onClick={()=>select(v.size)}>{v.size}</button>)}</div>
        <button className="btn btn-primary" disabled={!variant||full(variant)||!cart.ready} onClick={()=>cart.add(variant.sku,1,variant.stock,{
          message:t('اتضافت للسلة','Added to bag'),href:'/'+lang+'/cart',cta:t('شوف السلة','View bag')
        })}><BagIcon/>{variant?t('أضف للسلة','Add to bag'):t('اختار مقاسك','Select size')}</button>
      </div>
    </div>
  </div>
}
