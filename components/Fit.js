'use client'
import {useState} from 'react'
import {estimate,fitGuide} from '../lib/fit.js'

export default function Fit({lang,guide,sizes,choose,preview}){
  const [form,set]=useState({})
  const [open,show]=useState(false)
  if(!fitGuide(guide).length)return null
  const ar=lang==='ar'
  const row=estimate(guide,form)
  const available=row && sizes.some(v=>v.size===row.size && v.stock>0)
  const entered=form.width || (form.height && form.weight)
  function field(key,label){
    return <label>{label}<input type="number" inputMode="decimal" className="input" value={form[key]||''}
      onChange={e=>set({...form,[key]:e.target.value})}/></label>
  }
  return <div className="fit-help">
    <button type="button" className="fit-toggle" aria-expanded={open} onClick={()=>show(!open)}>
      {ar?'ساعدني أختار المقاس':'Find my size'} <span>{open?'−':'+'}</span>
    </button>
    {open && <div>
      {preview && <>
        <p>{ar?'تقدير مبدئي للبالغين، مش معتمد من أرينا. للمقارنة الأدق استخدم عرض قطعة عندك.':'Adult estimate, not validated by Arena. Compare a garment you own for a closer match.'}</p>
        <div className="fit-fields">{field('height',ar?'الطول (سم)':'Height (cm)')}{field('weight',ar?'الوزن (كجم)':'Weight (kg)')}</div>
      </>}
      {field('width',/pants|balloon/.test(guide)?(ar?'عرض البنطلون عند الأرداف وهو مفرود (سم)':'Flat hip width (cm)'):(ar?'عرض القطعة المفرودة من إبط لإبط (سم)':'Flat underarm width (cm)'))}
      {entered && <div role="status">{row?<><p>
        {ar?'المقاس المقترح':'Suggested size'} <b dir="ltr">{row.size}</b> · {ar?'عرض':'Width'} {row.width} · {ar?'طول':'Length'} {row.length} {ar?'سم':'cm'}
      </p>{available?<button type="button" className="btn btn-outline" onClick={()=>{choose(row.size);show(false)}}>{ar?'اختار':'Select'} {row.size}</button>:
        <p>{ar?'المقاس غير متاح باللون ده':'Unavailable in this colour'}</p>}</>:<p>{ar?'مش قادرين نحدد مقاس مناسب. راجع جدول المقاسات.':'No reliable match. Check the size guide.'}</p>}</div>}
    </div>}
  </div>
}
