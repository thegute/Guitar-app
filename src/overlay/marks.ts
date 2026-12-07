// Playing marks printed with the numbers (found on Ichika Nito / Beat It tab videos, 2026-12-06):
//  - "T" above a note = TAPPED with the picking hand. The fretting hand stays where it is; the hand window must not
//    jump up to fret 17, 19, 21 for them.
//  (harmonics "<12>": their brackets are only ~4 px at phone sizes; not judged here yet)
// Works on the picture itself, after any reader: dark marks on light paper (light-on-dark tabs are turned round).
import type { Gray } from '../scan/image'
import type { OverlayTabStep } from './tabVision'

export interface MarkStats { taps: number }

/** dark-on-light copy of a light-on-dark picture */
function darkOnLight(g: Gray): Gray {
  let sum = 0
  for (let i = 0; i < g.px.length; i += 7) sum += g.px[i]
  return sum / Math.ceil(g.px.length / 7) < 0.45 ? { ...g, px: g.px.map(v => 1 - v) } : g
}

interface Comp { x0: number; x1: number; y0: number; y1: number; n: number; pts: number[] }

/** ink blobs in a box (4-connected) */
function blobs(ink: (x: number, y: number) => boolean, X0: number, Y0: number, X1: number, Y1: number, maxPts = 4000): Comp[] {
  const w = X1 - X0 + 1, h = Y1 - Y0 + 1
  if (w <= 0 || h <= 0) return []
  const seen = new Uint8Array(w * h)
  const out: Comp[] = []
  const stack: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (seen[i] || !ink(x + X0, y + Y0)) continue
    const c: Comp = { x0: x, x1: x, y0: y, y1: y, n: 0, pts: [] }
    seen[i] = 1
    stack.push(i)
    while (stack.length) {
      const j = stack.pop()!
      const jx = j % w, jy = (j - jx) / w
      c.n++
      if (c.pts.length < maxPts) c.pts.push(j)
      if (jx < c.x0) c.x0 = jx
      if (jx > c.x1) c.x1 = jx
      if (jy < c.y0) c.y0 = jy
      if (jy > c.y1) c.y1 = jy
      const nb = [jx > 0 ? j - 1 : -1, jx < w - 1 ? j + 1 : -1, jy > 0 ? j - w : -1, jy < h - 1 ? j + w : -1]
      for (const k of nb) if (k >= 0 && !seen[k] && ink((k % w) + X0, ((k - (k % w)) / w) + Y0)) { seen[k] = 1; stack.push(k) }
    }
    c.x0 += X0; c.x1 += X0; c.y0 += Y0; c.y1 += Y0
    c.pts = c.pts.map(j => ((j - (j % w)) / w + Y0) * 100000 + (j % w) + X0)
    out.push(c)
  }
  return out
}

/** Is this blob a capital T? (a bar across the top, one stem down the middle) */
function isT(c: Comp, gap: number): boolean {
  const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1
  if (h < Math.max(3, 0.5 * gap) || h > 1.8 * gap || w < Math.max(3, 0.35 * gap) || w > 1.5 * gap) return false
  if (w > h * 1.3 || w < h * 0.45) return false
  const rows = new Map<number, number[]>()
  for (const p of c.pts) { const y = Math.floor(p / 100000), x = p % 100000; (rows.get(y) ?? rows.set(y, []).get(y)!).push(x) }
  const topRows = Math.max(1, Math.round(h * 0.2))
  // the bar: some row in the top fifth spans most of the width
  let bar = false
  for (let y = c.y0; y < c.y0 + topRows + 1; y++) {
    const xs = rows.get(y)
    if (xs && Math.max(...xs) - Math.min(...xs) + 1 >= 0.75 * w) { bar = true; break }
  }
  if (!bar) return false
  // the stem: every row in the lower part is narrow and near the middle
  const mid = (c.x0 + c.x1) / 2
  let lower = 0
  for (let y = c.y0 + Math.ceil(h * 0.4); y <= c.y1; y++) {
    const xs = rows.get(y)
    if (!xs) return false // the stem doesn't break
    const span = Math.max(...xs) - Math.min(...xs) + 1
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2
    if (span > Math.max(2, 0.42 * w) || Math.abs(cx - mid) > Math.max(1.2, 0.22 * w)) return false
    lower++
  }
  return lower >= 2
}

/**
 * Mark tapped notes ("T" above them). `lines`: the staff's string lines (snapshot rows, top = high e).
 * Steps' x = the middle of their numbers.
 */
export function readMarks(g0: Gray, steps: OverlayTabStep[], lines: number[], nStr = 6, stats?: MarkStats): OverlayTabStep[] {
  void nStr
  if (lines.length < 2 || !steps.length) return steps
  const g = darkOnLight(g0)
  const ls = [...lines].sort((a, b) => a - b)
  const gap = (ls[ls.length - 1] - ls[0]) / Math.max(1, ls.length - 1)
  if (!(gap >= 4)) return steps
  const top = ls[0]
  const xs = steps.map(st => st.x)
  const X0 = Math.max(0, Math.floor(Math.min(...xs) - gap * 2)), X1 = Math.min(g.w - 1, Math.ceil(Math.max(...xs) + gap * 2))

  // the strip above the top line (letters sit 0.5–4 lines above it); its paper can be shaded differently
  const tY0 = Math.max(0, Math.round(top - gap * 4.2)), tY1 = Math.max(0, Math.round(top - gap * 0.45))
  const taps = new Set<number>()
  if (tY1 - tY0 >= 3) {
    const v: number[] = []
    for (let y = tY0; y <= tY1; y += 2) for (let x = X0; x <= X1; x += 4) v.push(g.px[y * g.w + x])
    v.sort((a, b) => a - b)
    const paper = v[Math.floor(v.length * 0.6)] ?? 1
    // ink = clearly darker than the paper there (shaded bars and coloured cursors are not)
    const ink = (x: number, y: number) => g.px[y * g.w + x] < paper - 0.32
    for (const c of blobs(ink, X0, tY0, X1, tY1)) {
      if (!isT(c, gap)) continue
      const cx = (c.x0 + c.x1) / 2
      let best = -1, bd = Infinity
      steps.forEach((st, i) => { const d = Math.abs(st.x - cx); if (d < bd) { bd = d; best = i } })
      if (best >= 0 && bd <= gap * 1.25) taps.add(best)
    }
  }

  const out: OverlayTabStep[] = steps.map((st, i) => {
    if (!taps.has(i) || !st.notes.length) return st
    // the tapped note is the top one of the step (a tap plays one string)
    const topStr = Math.max(...st.notes.map(n => n.string))
    const n = st.notes.find(m => m.string === topStr)!
    if (n.fret <= 0) return st
    if (stats) stats.taps++
    return { ...st, notes: st.notes.map(m => (m === n ? { ...m, tech: 'T' } : m)) }
  })
  // only printed T's count: guessing the rest of a tapping run put taps on fretted notes in Beat It's solo
  return out
}
