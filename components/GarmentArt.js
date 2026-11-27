// A drawing of a piece in its colour, used until the product has real
// photos (phase 2). Front, back, or a close-up of the print.

function rgb(hex) {
  const h = String(hex || '#999999').replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function mix(hex, toward, amount) {
  const a = rgb(hex)
  const b = rgb(toward)
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * amount))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}
export function isDark(hex) {
  const [r, g, b] = rgb(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 140
}

function tones(hex) {
  const dark = isDark(hex)
  return {
    base: hex,
    shade: dark ? mix(hex, '#000000', 0.25) : mix(hex, '#000000', 0.12),
    seam: dark ? mix(hex, '#ffffff', 0.16) : mix(hex, '#000000', 0.22),
    inner: mix(hex, '#000000', dark ? 0.45 : 0.3),
    print: dark ? '#E2C77F' : '#1B1A18',
    contrast: dark ? '#F1EEE6' : '#1B1A18',
  }
}

const DISPLAY = { fontFamily: 'var(--font-display), Georgia, serif' }

// The body outlines, on a 400 × 480 drawing.
const TEE = 'M150 62 C170 80 230 80 250 62 L318 84 C334 90 346 100 352 112 L386 178 L338 202 L314 160 L314 436 C314 442 310 446 304 446 L96 446 C90 446 86 442 86 436 L86 160 L62 202 L14 178 L48 112 C54 100 66 90 82 84 Z'
const LONG = 'M150 62 C170 80 230 80 250 62 L318 84 C334 90 346 100 350 114 L370 300 L380 410 L340 414 L328 300 L314 184 L314 436 C314 442 310 446 304 446 L96 446 C90 446 86 442 86 436 L86 184 L72 300 L60 414 L20 410 L30 300 L50 114 C54 100 66 90 82 84 Z'

function Tops({ kind, t, view, print, sleeves }) {
  const long = kind !== 'tee'
  const hooded = kind === 'hoodie' || kind === 'zip'
  const front = view !== 'back'
  return (
    <g>
      <path d={long ? LONG : TEE} fill={t.base} stroke={t.seam} strokeWidth="2" strokeLinejoin="round" />
      {/* Contrast sleeves (varsity). */}
      {sleeves && (
        <g fill={sleeves} stroke={t.seam} strokeWidth="2" strokeLinejoin="round">
          <path d="M318 84 C334 90 346 100 350 114 L370 300 L380 410 L340 414 L328 300 L314 184 L300 92 Z" />
          <path d="M82 84 C66 90 54 100 50 114 L30 300 L20 410 L60 414 L72 300 L86 184 L100 92 Z" />
        </g>
      )}
      {/* Volume: a soft light on one side, shade on the other. */}
      <path d="M112 120 L150 110 L150 440 L112 440 Z" fill="#ffffff" opacity="0.06" />
      <path d="M270 110 L314 150 L314 440 L270 440 Z" fill="#000000" opacity="0.06" />
      {/* Folds. */}
      <path d="M132 300 C146 336 138 388 148 430" fill="none" stroke={t.seam} strokeWidth="1.5" opacity="0.35" />
      <path d="M262 250 C252 300 266 360 256 428" fill="none" stroke={t.seam} strokeWidth="1.5" opacity="0.3" />
      {/* Hem and cuffs. */}
      {kind === 'tee' ? (
        <g fill="none" stroke={t.seam} strokeWidth="1.5" opacity="0.7">
          <path d="M88 428 L312 428" />
          <path d="M22 166 L68 190" />
          <path d="M378 166 L332 190" />
        </g>
      ) : (
        <g fill={sleeves ? t.base : t.shade} stroke={t.seam} strokeWidth="1.5" strokeLinejoin="round">
          <path d="M86 420 L314 420 L314 436 C314 442 310 446 304 446 L96 446 C90 446 86 442 86 436 Z" />
          <path d="M22 386 L62 390 L60 414 L20 410 Z" />
          <path d="M378 386 L338 390 L340 414 L380 410 Z" />
          {kind === 'varsity' && (
            <g fill="none" stroke={t.contrast} strokeWidth="3">
              <path d="M88 431 L312 431" />
              <path d="M21 398 L61 402" />
              <path d="M379 398 L339 402" />
            </g>
          )}
        </g>
      )}

      {/* Neck: collar, or the hood. */}
      {hooded ? (
        front ? (
          <g strokeLinejoin="round">
            <path d="M136 76 C114 4 286 4 264 76 C252 104 230 122 200 126 C170 122 148 104 136 76 Z" fill={t.base} stroke={t.seam} strokeWidth="2" />
            <path d="M158 72 C160 34 240 34 242 72 C236 94 220 108 200 110 C180 108 164 94 158 72 Z" fill={t.inner} />
            <g stroke={t.contrast === '#F1EEE6' ? '#D9D4C7' : '#1B1A18'} strokeWidth="3" strokeLinecap="round" opacity="0.85">
              <path d="M186 116 L180 196" />
              <path d="M214 116 L220 196" />
            </g>
          </g>
        ) : (
          <g strokeLinejoin="round">
            <path d="M138 70 C126 36 274 36 262 70 L252 150 C232 178 168 178 148 150 Z" fill={t.base} stroke={t.seam} strokeWidth="2" />
            <path d="M200 44 L200 172" stroke={t.seam} strokeWidth="1.5" opacity="0.7" />
            <path d="M148 150 C168 178 232 178 252 150" fill="none" stroke={t.seam} strokeWidth="1.5" />
          </g>
        )
      ) : kind === 'windbreaker' ? (
        <path d="M144 58 C150 40 250 40 256 58 L258 84 C232 98 168 98 142 84 Z" fill={t.shade} stroke={t.seam} strokeWidth="2" strokeLinejoin="round" />
      ) : front ? (
        <g>
          <path d="M150 62 C170 74 230 74 250 62 C232 92 168 92 150 62 Z" fill={t.inner} />
          <path d="M148 61 C166 96 234 96 252 61" fill="none" stroke={kind === 'varsity' ? t.contrast : t.shade} strokeWidth="9" strokeLinecap="round" />
        </g>
      ) : (
        <path d="M149 61 C168 78 232 78 251 61" fill="none" stroke={t.shade} strokeWidth="9" strokeLinecap="round" />
      )}

      {/* Front openings: zip, or snap buttons. */}
      {front && (kind === 'zip' || kind === 'windbreaker') && (
        <path d={`M200 ${kind === 'zip' ? 126 : 92} L200 446`} stroke="#8E8B84" strokeWidth="3" />
      )}
      {front && kind === 'varsity' && (
        <g>
          <path d="M200 90 L200 446" stroke={t.seam} strokeWidth="2" />
          {[134, 184, 234, 284, 334, 384].map((y) => <circle key={y} cx="200" cy={y} r="5" fill={t.contrast} stroke={t.seam} strokeWidth="1" />)}
        </g>
      )}
      {/* Pockets. */}
      {front && kind === 'hoodie' && (
        <path d="M130 300 L270 300 L290 384 L110 384 Z M130 300 C122 330 116 360 110 384 M270 300 C278 330 284 360 290 384" fill={t.base} stroke={t.seam} strokeWidth="1.8" strokeLinejoin="round" />
      )}
      {front && (kind === 'zip' || kind === 'windbreaker') && (
        <g fill="none" stroke={t.seam} strokeWidth="1.8" strokeLinecap="round">
          <path d="M120 320 L148 386" />
          <path d="M280 320 L252 386" />
        </g>
      )}
      {front && kind === 'windbreaker' && <path d="M86 196 L314 196" stroke={t.seam} strokeWidth="1.8" />}

      <TopPrint kind={kind} t={t} view={view} print={print} />
    </g>
  )
}

function TopPrint({ kind, t, view, print }) {
  if (print === 'none') return null
  const front = view !== 'back'
  const chestY = kind === 'hoodie' || kind === 'zip' ? 178 : 162
  if (front) {
    if (print === 'wordmark') {
      return <text x="200" y={chestY + 20} textAnchor="middle" fontSize="30" fontWeight="600" letterSpacing="5" fill={t.print} style={DISPLAY}>ARENA WEAR</text>
    }
    if (print === 'arch') {
      return <text x={kind === 'zip' ? 150 : 152} y={chestY} textAnchor="middle" fontSize="15" fontWeight="600" letterSpacing="3" fill={t.print} style={DISPLAY}>ARENA</text>
    }
    return <text x="150" y={chestY + 6} textAnchor="middle" fontSize="34" fontWeight="600" fill={t.print} style={DISPLAY}>A</text>
  }
  if (print === 'arch') {
    const top = kind === 'hoodie' || kind === 'zip' ? 236 : 176
    return (
      <g fill={t.print} style={DISPLAY}>
        {'ARENA WEAR'.split('').map((ch, i, all) => {
          const angle = -50 + (100 / (all.length - 1)) * i
          const rad = (angle * Math.PI) / 180
          const x = 200 + 150 * Math.sin(rad)
          const y = top + 150 - 150 * Math.cos(rad)
          return <text key={i} x={x} y={y} textAnchor="middle" fontSize="34" fontWeight="700" transform={`rotate(${angle} ${x} ${y})`}>{ch}</text>
        })}
        <text x="200" y={top + 74} textAnchor="middle" fontSize="40" fontWeight="600">A</text>
      </g>
    )
  }
  const y = kind === 'hoodie' || kind === 'zip' ? 200 : 112
  return <text x="200" y={y} textAnchor="middle" fontSize="13" fontWeight="600" letterSpacing="4" fill={t.print} style={DISPLAY}>ARENA WEAR</text>
}

function Pants({ t, view, print, wide }) {
  const front = view !== 'back'
  const legs = wide
    ? 'M110 60 L290 60 L304 190 L318 444 L224 444 L200 196 L176 444 L82 444 L96 190 Z'
    : 'M110 60 L290 60 L302 190 L296 424 L216 424 L201 170 L199 170 L184 424 L104 424 L98 190 Z'
  return (
    <g strokeLinejoin="round">
      <path d={legs} fill={t.base} stroke={t.seam} strokeWidth="2" />
      <path d="M130 120 L150 420" fill="none" stroke="#ffffff" strokeWidth="18" opacity="0.06" />
      <path d="M272 120 L258 420" fill="none" stroke="#000000" strokeWidth="18" opacity="0.06" />
      <path d="M150 210 C160 260 150 320 162 400" fill="none" stroke={t.seam} strokeWidth="1.5" opacity="0.35" />
      <path d="M252 220 C244 280 256 340 246 400" fill="none" stroke={t.seam} strokeWidth="1.5" opacity="0.35" />
      <path d="M106 30 L294 30 C298 30 300 32 300 36 L300 62 L100 62 L100 36 C100 32 102 30 106 30 Z" fill={t.shade} stroke={t.seam} strokeWidth="2" />
      <path d="M200 62 L200 168" stroke={t.seam} strokeWidth="1.5" />
      {!wide && (
        <g fill={t.shade} stroke={t.seam} strokeWidth="1.5">
          <path d="M106 420 L182 420 L180 452 L108 452 Z" />
          <path d="M294 420 L218 420 L220 452 L292 452 Z" />
        </g>
      )}
      {front ? (
        <g>
          <g fill="none" stroke={t.seam} strokeWidth="1.8" strokeLinecap="round">
            <path d="M116 70 C126 100 136 124 146 146" />
            <path d="M284 70 C274 100 264 124 254 146" />
          </g>
          <g stroke={t.contrast === '#F1EEE6' ? '#D9D4C7' : '#1B1A18'} strokeWidth="3" strokeLinecap="round" opacity="0.85">
            <path d="M193 58 L186 118" />
            <path d="M207 58 L214 118" />
          </g>
          {print !== 'none' && <text x="140" y="200" textAnchor="middle" fontSize="26" fontWeight="600" fill={t.print} style={DISPLAY}>A</text>}
        </g>
      ) : (
        <path d="M222 96 L270 96 L272 150 C258 156 236 156 224 150 Z" fill={t.base} stroke={t.seam} strokeWidth="1.8" />
      )}
    </g>
  )
}

function Cap({ t, view }) {
  const front = view !== 'back'
  return (
    <g strokeLinejoin="round">
      <path d="M92 300 C88 150 312 150 308 300 Z" fill={t.base} stroke={t.seam} strokeWidth="2" />
      <path d="M200 166 L200 300 M200 166 C160 190 140 240 136 300 M200 166 C240 190 260 240 264 300" fill="none" stroke={t.seam} strokeWidth="1.5" opacity="0.7" />
      <path d="M120 190 C110 220 106 260 108 296" fill="none" stroke="#ffffff" strokeWidth="14" opacity="0.07" />
      <circle cx="200" cy="164" r="7" fill={t.shade} stroke={t.seam} strokeWidth="1.5" />
      {front ? (
        <g>
          <path d="M78 300 C130 340 270 340 322 300 C312 336 268 358 200 360 C132 358 88 336 78 300 Z" fill={t.shade} stroke={t.seam} strokeWidth="2" />
          <text x="200" y="262" textAnchor="middle" fontSize="44" fontWeight="600" fill={t.print} style={DISPLAY}>A</text>
        </g>
      ) : (
        <g>
          <path d="M160 300 C160 262 240 262 240 300 Z" fill="#1B1A18" opacity="0.55" />
          <path d="M150 292 L250 292" stroke={t.shade} strokeWidth="8" strokeLinecap="round" />
          <rect x="212" y="286" width="18" height="12" rx="2" fill="#8E8B84" />
        </g>
      )}
    </g>
  )
}

function Tote({ t, view, print }) {
  return (
    <g strokeLinejoin="round">
      <g fill="none" stroke={t.shade} strokeWidth="14" strokeLinecap="round">
        <path d="M146 180 C146 70 184 70 184 180" />
        <path d="M216 180 C216 70 254 70 254 180" />
      </g>
      <path d="M96 172 L304 172 L312 432 C312 438 308 442 302 442 L98 442 C92 442 88 438 88 432 Z" fill={t.base} stroke={t.seam} strokeWidth="2" />
      <path d="M98 190 L302 190" stroke={t.seam} strokeWidth="1.5" opacity="0.6" />
      <path d="M120 200 L116 430" stroke="#ffffff" strokeWidth="16" opacity="0.06" />
      {view !== 'back' && print !== 'none' && (
        <g fill={t.print} style={DISPLAY} textAnchor="middle">
          <text x="200" y="300" fontSize="40" fontWeight="600" letterSpacing="6">ARENA</text>
          <text x="200" y="342" fontSize="22" fontWeight="600" letterSpacing="10">WEAR</text>
        </g>
      )}
    </g>
  )
}

// The part of the drawing a close-up shows, per kind of piece.
const DETAIL_BOX = {
  tee: '96 100 208 250', longsleeve: '96 100 208 250', hoodie: '96 110 208 250', zip: '96 110 208 250',
  varsity: '96 100 208 250', windbreaker: '96 90 208 250', sweatpants: '70 20 200 240', cap: '110 180 180 216', tote: '100 230 200 240',
}

export default function GarmentArt({ kind = 'tee', color = '#1B1A18', print = 'mark', view = 'front', wide = false, label }) {
  const t = tones(color)
  const sleeves = kind === 'varsity' ? (isDark(color) ? '#F1EEE6' : '#1B1A18') : null
  const viewBox = view === 'detail' ? DETAIL_BOX[kind] || DETAIL_BOX.tee : '0 0 400 480'
  const drawnView = view === 'detail' ? 'front' : view
  return (
    <svg className="garment-art" viewBox={viewBox} role="img" aria-label={label} focusable="false">
      {view !== 'detail' && (
        <g>
          <ellipse cx="200" cy="462" rx="150" ry="9" fill="#000000" opacity="0.07" />
          <ellipse cx="200" cy="462" rx="100" ry="5" fill="#000000" opacity="0.06" />
        </g>
      )}
      {kind === 'sweatpants' ? <Pants t={t} view={drawnView} print={print} wide={wide} />
        : kind === 'cap' ? <Cap t={t} view={drawnView} />
          : kind === 'tote' ? <Tote t={t} view={drawnView} print={print} />
            : <Tops kind={kind} t={t} view={drawnView} print={print} sleeves={sleeves} />}
    </svg>
  )
}
