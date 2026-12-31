// The size finder: a size from height and weight, and the drawing of how
// each size sits on that body. The chart is Arena's own:
//   S 50–65 kg / 160–170 cm, M 65–75 kg / 170–178 cm,
//   L 75–85 kg / 178–185 cm, XL 85–100 kg / 185–195 cm.
export const SIZES = ['S', 'M', 'L', 'XL']
export const LIMITS = { height: [150, 200, 175], weight: [45, 120, 72] } // min, max, start
const LENGTH_CM = [69, 71, 73, 75]

// The index in SIZES. Weight counts a little more than height.
export function recommend(height, weight) {
  const byWeight = weight < 65 ? 0 : weight < 75 ? 1 : weight < 85 ? 2 : 3
  const byHeight = height <= 170 ? 0 : height <= 178 ? 1 : height <= 185 ? 2 : 3
  return Math.round(byWeight * 0.6 + byHeight * 0.4)
}
export const aboveRange = (height, weight) => weight > 100 || height > 195

// ---------- The figure, in a 240 × 420 drawing standing on FLOOR ----------
const C = 120
const FLOOR = 405
const SCALE = 380 / 200 // drawing units per cm
export const heightLine = (cm) => FLOOR - cm * SCALE

const at = (points) => points.map((p) => p.map((n) => n.toFixed(1)).join(' '))
const mirrored = (points) => points.map(([x, y]) => [2 * C - x, y])
const straight = (points) => `M${at(points).join('L')}Z`
// A smooth closed line through the points.
function smooth(points) {
  const n = points.length
  const p = (i) => points[(i + n) % n]
  let d = `M${at([points[0]])}`
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
    d += `C${at([[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6], c]).join(' ')}`
  }
  return `${d}Z`
}

// The body, and the garment in size `size` on it, where `fitting` is the
// size that fits this body. `length` says if it sits short or long.
export function figure(height, weight, size, fitting) {
  const H = height * SCALE
  const k = H / 360
  const bmi = weight / (height / 100) ** 2
  const wide = Math.max(0.78, Math.min(1.6, 1 + (bmi - 22.5) * 0.05))
  const belly = 1 + Math.max(0, bmi - 25) * 0.04
  const y = (part) => FLOOR - H + part * H

  const [neck, shoulder, chest, waist, hip, crotch, knee, ankle] = [0.125, 0.185, 0.27, 0.41, 0.5, 0.555, 0.76, 0.965].map(y)
  const neckW = 6 * k * Math.sqrt(wide)
  const shoulderW = 33 * k * wide ** 0.6
  const chestW = 28 * k * wide
  const waistW = 23 * k * wide * belly
  const hipW = 27 * k * wide
  const kneeW = 4 * k + 12.5 * k * wide
  const ankleW = 11 * k
  const arm = 10 * k * wide ** 0.75

  const right = [
    [C + neckW, neck - 0.02 * H], [C + neckW, shoulder - 0.01 * H], [C + shoulderW, shoulder + 0.015 * H],
    [C + chestW, chest], [C + waistW, waist], [C + hipW, hip], [C + hipW * 0.92, crotch + 0.04 * H],
    [C + kneeW, knee], [C + ankleW, ankle], [C + ankleW + 4 * k, FLOOR], [C + 3 * k, FLOOR], [C + 3 * k, ankle], [C + 3.5 * k, knee],
  ]

  const looser = size - fitting
  const ease = (3 + 5 * looser) * k
  const topW = Math.max(chestW - 1.5 * k, chestW + ease)
  const midW = Math.max(waistW - 1.5 * k, topW - (looser < 1 ? 2 * k : 0))
  const drop = Math.max(0, ease) * 0.7
  const hem = shoulder + LENGTH_CM[size] * SCALE * 0.97
  const cuff = shoulder + 0.15 * H + Math.max(0, looser) * 0.012 * H
  const cuffW = shoulderW + drop + arm * 0.9 + 4 * k
  const garment = [
    [C, shoulder + 0.03 * H], [C + neckW + 2.5 * k, shoulder - 0.012 * H], [C + shoulderW + drop, shoulder + 0.02 * H + drop * 0.4],
    [C + cuffW, cuff], [C + cuffW - arm - 4 * k, cuff + 0.012 * H], [C + topW, chest + 0.035 * H], [C + midW, waist],
    [C + Math.max(midW, hipW + 0.5 * k) + Math.max(0, looser) * 1.5 * k, hem],
  ]

  return {
    top: y(0),
    head: { cx: C, cy: y(0) + 0.062 * H, r: 0.062 * H },
    body: smooth([...right, [C, crotch], ...mirrored([...right].reverse())]),
    arms: [-1, 1].map((s) => `M${C + s * (shoulderW - 4 * k)} ${shoulder + 0.03 * H}Q${C + s * (chestW + arm * 0.9)} ${waist} ${C + s * (hipW + arm * 0.7)} ${crotch + 0.03 * H}`),
    arm,
    garment: straight([...garment, ...mirrored(garment.slice(1).reverse())]),
    label: { x: C, y: chest + 0.07 * H, size: 10 * k * Math.min(1.15, wide) },
    length: hem < hip - 0.01 * H ? 'short' : hem > crotch + 0.05 * H ? 'long' : null,
  }
}
