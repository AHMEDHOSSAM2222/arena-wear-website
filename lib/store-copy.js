// Display copy only for the imported Shopify snapshot. Never edit the
// sync payload, the original export or a name already translated by Arena.
const colors={
  burgundy:'نبيتي',white:'أبيض',black:'أسود',brown:'بني','pastel-yellow':'أصفر فاتح',
  'smoke-olive':'زيتي دخاني',gray:'رمادي',beige:'بيج','mint-green':'أخضر نعناعي',
  'black-black':'أسود / أسود','black-gray':'أسود / رمادي','white-black':'أبيض / أسود','white-gray':'أبيض / رمادي'
}
const collections={
  'winter-26':'شتاء ٢٧','summer-26':'صيف ٢٦','most-wanted':'الأكثر طلبًا',
  men:'رجالي',woman:'حريمي','hoodies-zip-ups':'هوديز وسوستة','polo-cardigan':'بولو وكارديجان',
  hoodies:'هوديز',sweatpants:'بناطيل','t-shirts-polos':'تيشيرتات وبولو',tops:'توبات',winter:'شتوي',zipper:'بسحّاب'
}
const quarter='سويت شيرت من الميلتون بقصّة مريحة وسوستة قصيرة عند الرقبة. مناسب للشتا وسهل تلبسه فوق تيشيرت.'
const round='سويت شيرت ميلتون ناعم برقبة دائرية وطبعة No Limits بالأسود وحافة سفلية من غير ثنية.'
const pants='بنطلون ميلتون بقصّة واسعة ورِجل مستقيمة، بيدي مساحة للحركة وبيحافظ على شكل القطعة.'
const hoodie='هودي أوفر سايز من قماش ناعم، بقصّة واسعة ووزن خفيف على الجسم.'
const pieces={
  'burgundy-quarter-zipper-sweatshirt':['سويت شيرت نبيتي بربع سوستة',quarter],
  'off-white-quarter-zipper':['سويت شيرت أوف وايت بربع سوستة',quarter],
  'half-zipper-hoodie':['سويت شيرت أسود بربع سوستة',quarter],
  'off-white-round-hoodie':['سويت شيرت أوف وايت برقبة دائرية',round],
  'burgundy-round-hoodie':['سويت شيرت نبيتي برقبة دائرية',round],
  'round-hoodie':['سويت شيرت أسود برقبة دائرية',round],
  'cardijen-blazer':['كارديجان بليزر','قطن مضلّع ناعم بياقة كلاسيكية، أزرار أمامية وكم طويل.','Fine-ribbed drape cotton with a classic collar, full button front and long sleeves.'],
  'cardijen-polo':['بولو برقبة V','بولو من قطن مضلّع ناعم بياقة كلاسيكية وفتحة V وقصّة على الجسم.','Soft ribbed cotton with an open V-neckline, a classic collar and a fitted silhouette.'],
  'balloon-fit-sweatpants':['بنطلون بالون فيت','ميلتون قطني بقصّة بالون واسعة ومريحة للاستخدام اليومي في الصيف والشتا.'],
  'woman-top-v-neck-short-sleeve':['توب حريمي بكم قصير ورقبة V','توب قطن ناعم بفتحة V وكم قصير وقصّة مريحة.'],
  'woman-top-v-neck-long-sleeve':['توب حريمي بكم طويل ورقبة V','توب بكم طويل وفتحة V بقصّة مريحة. الخامة ٩٥٪ قطن و٥٪ ليكرا.'],
  'pique-polo-t-shirt':['تيشيرت بولو بيكيه','بولو بقصّة أوفر سايز وتفاصيل بسيطة للاستخدام اليومي.'],
  'basic-relaxed-fit-t-shirt':['تيشيرت بيزيك بقصّة مريحة','تيشيرت من قماش البولو الناعم، بقصّة مريحة وتفاصيل بسيطة.'],
  'woman-top-square-neck-short-sleeve-1':['توب حريمي بكم قصير ورقبة مربعة','توب قطن ناعم بكم قصير وقصّة على الجسم.'],
  'woman-top-square-neck-long-sleeve-1':['توب حريمي بكم طويل ورقبة مربعة','توب قطن ناعم برقبة مربعة وكم طويل وقصّة على الجسم.'],
  'woman-wide-leg-sweat-pants':['بنطلون حريمي واسع',pants],
  outfit:['طقم أرينا','تيشيرت إنترلوك أوفر سايز مع بنطلون واسع.'],
  'zipper-hoodie':['هودي بوكسي بسوستة','هودي بسوستة وتطريز على الوش والضهر وقصّة واسعة.'],
  'oversize-t-shirt':['تيشيرت إنترلوك أوفر سايز','تيشيرت من قطن الإنترلوك الناعم بقصّة واسعة.'],
  'retro-football-print-polo-shirt':['هودي أخضر نعناعي',hoodie],
  'wide-leg-sweat-pants':['بنطلون واسع',pants],
  'b-green-round-oversized-hoodie-copy':['هودي أسود',hoodie]
}
function translate(value,ar){
  return ar && value?.en && (!value.ar || value.ar===value.en) ? {...value,ar} : value
}
// Merchandising order of the preview collection. Synced catalogs keep Arena's order.
const winter = [
  'woman-wide-leg-sweat-pants', 'round-hoodie', 'off-white-quarter-zipper', 'balloon-fit-sweatpants',
  'half-zipper-hoodie', 'cardijen-blazer', 'burgundy-quarter-zipper-sweatshirt', 'burgundy-round-hoodie',
  'cardijen-polo', 'off-white-round-hoodie',
]

export function collectionOrder(products, slug) {
  if (slug !== 'winter-26' || !products.every((p) => p.preview)) return products
  const rank = (p) => winter.includes(p.slug) ? winter.indexOf(p.slug) : winter.length
  return [...products].sort((a, b) => rank(a) - rank(b))
}

export function displayCatalog(catalog){
  if(!catalog.products.some(p=>p.preview))return catalog
  return {...catalog,
    colors:Object.fromEntries(Object.entries(catalog.colors).map(([id,c])=>[id,{...c,name:translate(c.name,colors[id])}])),
    collections:catalog.collections.map(c=>({...c,name:translate(c.name,collections[c.slug])})),
    products:catalog.products.map(p=>{
      if(!p.preview || !Object.hasOwn(pieces,p.slug))return p
      const [name,description,en]=pieces[p.slug]
      const copy=translate(p.description,description)
      return {...p,name:translate(p.name,name),description:{...copy,ar:copy?.ar||description,en:en||copy?.en||''}}
    })
  }
}
