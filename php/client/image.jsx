// next/image for the PHP website: the photo in the sizes PHP makes it in
// (lib/images.php), with the same attributes photo() gives it there.

const WIDTHS = [32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920] // as in images.php

const resized = (src, width) => src.replace(/^\/media\/([a-f0-9]{64})\.\w+$/, `/img/${width}/$1.webp`)

export default function Image({ src, width, height, sizes, fill, preload, loading, style, ...rest }) {
  const least = sizes ? 6.4 * Math.min(Infinity, ...[...sizes.matchAll(/(?:^|\s)(1?\d?\d)vw/g)].map((m) => Number(m[1]))) : 0
  const urls = sizes ? WIDTHS.filter((w) => least === Infinity || w >= least).map((w) => `${resized(src, w)} ${w}w`)
    : [1, 2].map((times) => `${resized(src, WIDTHS.find((w) => w >= width * times) || 1920)} ${times}x`)
  const box = fill ? { position: 'absolute', height: '100%', width: '100%', left: 0, top: 0, right: 0, bottom: 0 } : {}
  return <img loading={preload || loading === 'eager' ? undefined : 'lazy'} decoding="async" width={width} height={height}
    style={{ ...box, color: 'transparent', ...style }} sizes={sizes} srcset={urls.join(', ')} {...rest} src={urls.at(-1).split(' ')[0]} />
}
