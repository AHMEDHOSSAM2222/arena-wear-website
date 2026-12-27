// Front-facing, arms-down template for this specific quarter zip.
// Landmarks are in image coordinates. Keep the original pixels (including
// the face) intact. Only the garment is drawn into the foreground canvas.
export function frontPose(people,w,h){
  if(people?.length!==1 || !Array.isArray(people[0]) || !(w>0 && h>0)) return null
  const p=people[0].map(point=>point && ({x:point.x*w,y:point.y*h,visibility:point.visibility}))
  if([0,11,12,13,14,15,16,23,24].some(i=>{
    const point=p[i]
    return !point || !(point.visibility>=.47 && point.x>=0 && point.x<=w && point.y>=0 && point.y<=h)
  }))return null
  const left=p[12],right=p[11], span=right.x-left.x
  const shoulder=(left.y+right.y)/2, hip=(p[23].y+p[24].y)/2
  const height=hip-shoulder
  if(span<.12*w || height<.19*h || height<.85*span || height>2.15*span ||
    Math.abs(right.y-left.y)>.24*span || hip>h || shoulder<span*.3 ||
    p[15].x-p[16].x<span*.8 || p[15].y<hip-.26*height || p[16].y<hip-.26*height ||
    p[14].y<=left.y || p[13].y<=right.y || p[14].y>=p[16].y || p[13].y>=p[15].y || p[0].visibility<.65)return null
  return {p,span,shoulder,hip,height}
}

// Reference pose for the synthetic example (normalized on its 1086x1448 source).
export const samplePose=[[531,209],,,,,,,,,,,[739,462],[333,466],[788,789],[279,811],
  [811,1081],[268,1090],,,,,,,[646,1044],[414,1049]].map(([x,y])=>({x:x/1086,y:y/1448,visibility:1}))

export function drape(canvas,shirt,pose,{loose,scale,offset}){
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,canvas.width,canvas.height)
  const {p,span,shoulder,hip,height}=pose
  const center=(p[11].x+p[12].x)/2
  const top=shoulder-.34*span+offset*height
  const hem=hip+height*(loose?.085:.025)+offset*height
  const factor=(loose?1.075:1)*scale
  const lerp=(a,b,t)=>a+(b-a)*Math.max(0,Math.min(1,t))
  function arm(a,b,c,y){
    return y<p[b].y ? lerp(p[a].x,p[b].x,(y-p[a].y)/(p[b].y-p[a].y)):
      lerp(p[b].x,p[c].x,(y-p[b].y)/(p[c].y-p[b].y))
  }
  // The shoulders set the neckline. Sleeves follow separate joints from
  // underarm down, with each cuff ending at its own wrist.
  const row=(hem-top)/1200
  const k=span*.00177*factor
  const midHip=(p[23].x+p[24].x)/2
  const tilt=(p[11].y-p[12].y)/span
  for(let i=0;i<1254;i++){
    const y=top+row*i
    const t=(y-shoulder)/height
    const cx=lerp(center,midHip,t)
    const transition=Math.max(0,Math.min(1,(i-335)/385))
    const left=lerp(cx-409*k,arm(12,14,16,y),transition)
    const right=lerp(cx+403*k,arm(11,13,15,y),transition)
    const sx=lerp(218,160,(i-640)/540)
    const ex=lerp(1030,1090,(i-640)/540)
    const cuff=Math.max(0,(i-670)/565)
    const slope=tilt*(1-transition)
    const dy1=(p[16].y+12*row-(top+1235*row))*cuff
    const dy2=(p[15].y+12*row-(top+1235*row))*cuff
    // Overlap adjacent strips by a fraction of a pixel to avoid seams.
    function band(x0,x1,dx0,dx1,dy=0,endDy=dy){
      const m=(dx1-dx0)/(x1-x0)
      if(m<=0)return
      ctx.setTransform(m,m*slope+(endDy-dy)/(x1-x0),0,1,dx0,y+dy+(dx0-cx)*slope)
      ctx.drawImage(shirt,x0,i,x1-x0,1,0,0,x1-x0+.55,Math.max(1.25,row+.75))
    }
    const unit=x=>cx+(x-627)*k
    if(i<335){
      // Hide the back of the empty collar behind the neck.
      const gap=i<106 ? 100+(i/106)*15 : 0
      // Slope the outer shoulders down from the collar, blending into
      // the straight body before the sleeves start tracking the elbows.
      const rise=span*.092*lerp(1,0,(i-120)/215)
      const inner=rise*gap/165
      band(0,221,unit(0),unit(221))
      band(221,462,unit(221),unit(462),0,-rise)
      band(462,627-gap,unit(462),unit(627-gap),-rise,-inner)
      band(627+gap,792,unit(627+gap),unit(792),-inner,-rise)
      band(792,1033,unit(792),unit(1033),-rise,0)
      band(1033,1254,unit(1033),unit(1254))
      continue
    }
    const seam=lerp(315,342,(i-380)/290)-lerp(0,72,(i-725)/270)
    const seamR=1254-seam-18
    const l=left+(seam-sx)*k,r=right+(seamR-ex)*k
    band(0,seam,left-sx*k,l,dy1)
    band(seamR,1254,r,right+(1254-ex)*k,dy2)
    band(seam,seamR,l,r)
  }
  ctx.resetTransform()
}
