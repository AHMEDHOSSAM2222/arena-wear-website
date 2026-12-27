// Flat width and length in cm, transcribed from Arena's Shopify size cards.
// Never map an unavailable size to an in-stock substitute.
const guides={
  zipper:['S M L XL',61,65],round:['S M L XL',64,68],
  blazer:['S M L',44,55],'polo-and-blazer':['S M L',44,55],
  'balloon-fit':['S M L XL',60,105],
  'size-chart-v-neck-cut':['S M L',40,52],'size-chart-v-neck-long':['S M L',40,52],
  'size-chart-square-neck-short':['S M L',36,55],'size-chart-square-neck-long':['S M L',36,55],
  'size-chart-pique-polo':['M L XL',58,71,1],'size-chart-polo-relexed':['M L XL',61,75],
  'size-chart-sweat-pants-woman':['XS S M L',54,106],
  'size-chart-oversize-t-shirt':['M L XL',64,73],'size-chart-pants':['M L XL',56,103,3,3]
}
export function fitGuide(key){
  if(!Object.hasOwn(guides,key))return []
  const [labels,width,length,dy=2,dx=2]=guides[key]
  return labels.split(' ').map((size,i)=>({size,width:width+dx*i,length:length+dy*i}))
}
export function estimate(key,{height,weight,width}){
  const rows=fitGuide(key)
  if(width){
    if(!rows.length || +width<rows[0].width-1.5 || +width>rows.at(-1).width+1.5)return null
    return rows.reduce((best,r)=>Math.abs(r.width-width)<=Math.abs(best.width-width)?r:best)
  }
  // Optional adult approximation for preview only. Flat measurements win.
  if(!(height>=145 && height<=205 && weight>=40 && weight<=125))return null
  const narrow=['blazer','polo-and-blazer'].includes(key)||/neck|woman/.test(key)
  const adjusted=Number(weight)+(Number(height)-(narrow?165:175))*.22
  const index=(narrow?[47,56,65,75,85]:[50,63,76,88,103]).findIndex(limit=>adjusted<=limit)
  return rows.find(r=>r.size===['XS','S','M','L','XL'][index])||null
}
