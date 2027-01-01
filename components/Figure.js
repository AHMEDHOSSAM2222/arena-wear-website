import Image from 'next/image'
import GarmentArt from './GarmentArt.js'
import { placeOf } from '../lib/lineup.js'

// A photo in the design: the model alone when the photo has a cut-out, else
// the photo whole; the drawing of the piece when there is no photo.
export default function Figure({ picture, art, label, sizes, className = '', ...rest }) {
  if (!picture) return <GarmentArt {...art} label={label} />
  const { src, cut } = picture
  const place = `figure ${placeOf(cut)} ${className}`
  return cut ? <Image src={cut.src} width={cut.width} height={cut.height} alt={label} sizes={sizes} className={place} {...rest} />
    : <Image src={src} fill alt={label} sizes={sizes} className={place} {...rest} />
}
