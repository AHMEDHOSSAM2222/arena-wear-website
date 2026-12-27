// Convert the existing 120-frame campaign video to independently seekable
// WebP tiles. Run from the website root with node scripts/pack-turn.mjs.
import sharp from 'sharp'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const width = 400, height = 636, cols = 4, rows = 3
const bytes = width * height * rows * cols * 4
const sequence = execFileSync('ffmpeg', [
  '-v','error','-i','public/arena-burgundy-360.mp4',
  '-vf',`scale=${width}:${height}:flags=lanczos,tile=${cols}x${rows}`,
  '-pix_fmt','rgba','-f','rawvideo','-'
], { maxBuffer: 128*1024*1024 })
if (sequence.length !== bytes*10) throw new Error('Expected ten sheets')
mkdirSync('public/turn',{recursive:true})
for (let n=0; n<10; n++){
  const data = sequence.subarray(n*bytes,(n+1)*bytes)
  // Neutral studio whites only. Keep warm tones on the face opaque.
  for(let i=0; i<data.length; i+=4) {
    const minimum = Math.min(data[i],data[i+1],data[i+2])
    const chroma = Math.max(data[i],data[i+1],data[i+2]) - minimum
    const matte = Math.min(1,Math.max(0,(minimum-98-chroma*1.2)/142))
    if (!matte) continue
    data[i+3]=Math.round(255*(1-matte))
    for(let c=i; c<i+3; c++)
      data[c]=matte===1 ? 0 : Math.max(0, Math.round((data[c]-matte*255)/(1-matte)))
  }
  const sheet=sharp(data,{raw:{width:width*cols,height:height*rows,channels:4}})
  await sheet.webp({quality:88,alphaQuality:85}).toFile(`public/turn/${n}.webp`)
  if (!n) await sheet.extract({left:0,top:0,width,height}).webp({quality:92}).toFile('public/turn/front.webp')
}

// One compact 30-view loop while the higher-resolution sheets are in flight.
const tiles=[]
for(let i=0;i<30;i++){
  const input=await sharp('public/turn/'+Math.floor(i/3)+'.webp')
    .extract({left:0,top:(i%3)*height,width,height}).resize(160,254).png().toBuffer()
  tiles.push({input,left:(i%6)*160,top:Math.floor(i/6)*254})
}
await sharp({create:{width:960,height:1270,channels:4,background:'#00000000'}})
  .composite(tiles).webp({quality:71,alphaQuality:72}).toFile('public/turn/loop.webp')
