import {pick} from './i18n.js'

// The Shopify snapshot distinguishes dispatch in Cairo from delivery elsewhere.
export function delivery(site,lang,region){
  const ar=lang==='ar'
  const override=pick(site.delivery,lang)
  if(override)return (ar?'التوصيل المتوقع خلال ':'Estimated delivery in ')+override
  if(!site.preview)return ''
  const cairo=ar?'القاهرة: تجهيز وشحن خلال يوم أو يومين عمل':'Cairo dispatch in 1–2 business days'
  const other=ar?'باقي المحافظات: التوصيل خلال حوالي ٣ أيام عمل':'Other governorates: delivery in about 3 business days'
  return region ? (region==='Cairo'?cairo:other) : cairo+' · '+other
}
export function returns(site,lang){
  const days=site.exchangeDays || (site.policies?.exchange?.image?.includes('b58e7ee27fa4cb11')?7:null)
  return days ? (lang==='ar'?'استبدال أو استرجاع خلال '+days+' أيام للقطع غير المستخدمة بحالتها الأصلية':'Returns or exchanges within '+days+' days for unused items in original condition') : ''
}
