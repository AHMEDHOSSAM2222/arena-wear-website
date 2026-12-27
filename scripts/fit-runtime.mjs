// Always serve MediaPipe's WASM from the shop's own origin.
import {mkdirSync,copyFileSync,readdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const source=join(dirname(fileURLToPath(import.meta.resolve('@mediapipe/tasks-vision'))),'wasm')
const out='public/fitting/wasm'
mkdirSync(out,{recursive:true})
for(const file of readdirSync(source))copyFileSync(join(source,file),join(out,file))
