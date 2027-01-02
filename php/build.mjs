// Makes the PHP website ready to upload: node build.mjs
//
// php/site/ is the folder that goes on the hosting. This adds to it what
// comes from the rest of the project, so both versions of the website share
// one design: the words and the sample products (app/data), the styles,
// fonts and browser parts (assets), and the public pictures. Then it packs
// it all into php/arena-website.zip, one file for cPanel's File Manager.

import { build, transform } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getDictionary } from '../lib/i18n.js'
import sampleCatalog from '../data/sample-catalog.js'
import sampleSite from '../data/sample-site.js'

const here = dirname(fileURLToPath(import.meta.url))
const at = (...path) => join(here, ...path)
const site = (...path) => at('site', ...path)

for (const folder of ['assets', 'app/data']) {
  rmSync(site(folder), { recursive: true, force: true })
  mkdirSync(site(folder), { recursive: true })
}

// A name with the content's mark in it, so browsers can keep the file for a year.
function asset(name, ext, content) {
  const path = `/assets/${name}.${createHash('sha256').update(content).digest('hex').slice(0, 10)}.${ext}`
  writeFileSync(site(path), content)
  return path
}
const data = (name, value) => writeFileSync(site('app/data', `${name}.json`), JSON.stringify(value))

// ---------- The fonts, as next/font takes them from Google ----------

const LETTERS = ['arabic', 'latin-ext', 'latin']

async function fontFaces(family) {
  const r = await fetch(`https://fonts.googleapis.com/css2?family=${family}&display=swap`, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/104.0.0.0 Safari/537.36' } })
  if (!r.ok) throw new Error(`Google Fonts answered ${r.status}`)
  const faces = []
  for (const [, letters, face] of (await r.text()).matchAll(/\/\* ([\w-]+) \*\/\s*(@font-face \{[^}]*\})/g)) {
    if (!LETTERS.includes(letters)) continue
    const url = face.match(/url\(([^)]+)\)/)[1]
    const path = asset(`font-${letters}`, 'woff2', Buffer.from(await (await fetch(url)).arrayBuffer()))
    faces.push({ letters, path, css: face.replace(url, path) })
  }
  return faces
}

const latin = await fontFaces('Schibsted+Grotesk:wght@400..900')
const arabic = await fontFaces('IBM+Plex+Sans+Arabic:wght@400;500;600;700')
const paths = (faces, letters) => faces.filter((f) => f.letters === letters).map((f) => f.path)
const first = { en: paths(latin, 'latin'), ar: [...paths(latin, 'latin'), ...paths(arabic, 'arabic')] }

// ---------- Styles and browser parts ----------

const css = `${[...latin, ...arabic].map((f) => f.css).join('\n')}
:root { --font-latin: 'Schibsted Grotesk'; --font-arabic: 'IBM Plex Sans Arabic'; }
${readFileSync(at('../app/globals.css'), 'utf8')}`
const style = asset('style', 'css', (await transform(css, { loader: 'css', minify: true, target: ['safari15', 'chrome100'] })).code)

const swaps = {
  react: 'preact/compat', 'react-dom': 'preact/compat', 'react/jsx-runtime': 'preact/jsx-runtime',
  'next/link': at('client/next.jsx'), 'next/navigation': at('client/next.jsx'), 'next/image': at('client/image.jsx'),
}
const bundle = await build({
  entryPoints: [at('client/main.js')], bundle: true, write: false, minify: true, format: 'iife', target: ['safari15', 'chrome100'],
  loader: { '.js': 'jsx' }, jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [at('node_modules')], alias: swaps, legalComments: 'none',
  plugins: [{
    name: 'the-bag',
    setup: (b) => b.onResolve({ filter: /\/CartProvider\.js$/ }, () => ({ path: at('client/cart.jsx') })),
  }],
})
const script = asset('app', 'js', bundle.outputFiles[0].contents)

// ---------- Words, samples, pictures ----------

for (const lang of ['en', 'ar']) data(lang, getDictionary(lang))
data('sample-catalog', sampleCatalog)
data('sample-site', sampleSite)
data('build', { style, script, fonts: first })
for (const file of readdirSync(at('../public'))) copyFileSync(at('../public', file), site(file))
copyFileSync(at('../app/icon.svg'), site('icon.svg'))

rmSync(at('arena-website.zip'), { force: true })
execFileSync('zip', ['-q', '-r', '-X', at('arena-website.zip'), '.', '-x', 'img/*', 'app/storage/*'], { cwd: site() })
console.log(`php/site is ready; php/arena-website.zip: ${Math.round(readFileSync(at('arena-website.zip')).length / 1024)} KB`)
console.log(`styles ${Math.round(readFileSync(site(style)).length / 1024)} KB, browser parts ${Math.round(bundle.outputFiles[0].contents.length / 1024)} KB`)
