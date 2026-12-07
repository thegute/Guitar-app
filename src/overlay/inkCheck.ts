// Check what a reader says against the picture itself (found on real YouTube tab videos, 2026-12-06):
//  - straight marks read as "1": a cursor line, a rhythm stem, a bend arrow, the "TAB" letters. A real 1 is as tall as
//    the other digits; a mark that runs on through the next string is not a digit.
//  - a step put one string off (thick rhythm beams under the tab can make a reader shift a whole run of notes).
//    A fret number is drawn CENTRED on its string's line, so the ink must sit on that line, not between lines.
//  - a note with no ink at all where it's supposed to be.
import type { Gray } from '../scan/image'
import type { OverlayTabStep } from './tabVision'

export interface InkCheckStats { strokes: number; shifted: number; empty: number }

export function checkOnInk(g: Gray, steps: OverlayTabStep[], lines: number[], nStr = 6, stats?: InkCheckStats): OverlayTabStep[] {
  if (lines.length < 2 || !steps.length) return steps
  const ls = [...lines].sort((a, b) => a - b)
  const gap = (ls[ls.length - 1] - ls[0]) / Math.max(1, ls.length - 1)
  if (!(gap >= 3)) return steps
  // the string's line: lines run top (high e) to bottom (low E); string 0 = low E
  const yOf = (s: number) => (ls.length === nStr ? ls[nStr - 1 - s] : ls[ls.length - 1] - s * gap)
  // the paper: median brightness of the staff area
  const sample: number[] = []
  const top = Math.max(0, Math.floor(ls[0] - gap)), bot = Math.min(g.h - 1, Math.ceil(ls[ls.length - 1] + gap))
  for (let y = top; y <= bot; y += 2) for (let x = 0; x < g.w; x += 5) sample.push(g.px[y * g.w + x])
  sample.sort((a, b) => a - b)
  const paper = sample[sample.length >> 1] ?? 1
  const isInk = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= g.w || y >= g.h) return false
    const i = y * g.w + x
    return Math.abs(g.px[i] - paper) > 0.28 || (g.sat !== undefined && g.sat[i] > 80)
  }
  const nearLine = (y: number) => ls.some(l => Math.abs(y - l) <= 1.2)

  /** share of inky pixels in a box centred on the string's line (the line's own rows left out) */
  const centred = (x: number, s: number, wide: boolean): number => {
    if (s < 0 || s >= nStr) return -1
    const y0 = yOf(s)
    const hw = Math.max(2, (wide ? 0.75 : 0.4) * gap), hh = Math.max(1.5, 0.3 * gap)
    let ink = 0, n = 0
    for (let y = Math.round(y0 - hh); y <= Math.round(y0 + hh); y++) {
      if (nearLine(y)) continue
      for (let xx = Math.round(x - hw); xx <= Math.round(x + hw); xx++) { n++; if (isInk(xx, y)) ink++ }
    }
    return n ? ink / n : 0
  }

  /** longest run of ink up and down through the string's line near column x (a line crossing is not a gap) */
  const strokeLen = (x: number, s: number): number => {
    const y0 = Math.round(yOf(s))
    let best = 0
    for (let xx = Math.round(x) - 2; xx <= Math.round(x) + 2; xx++) {
      let up = 0, dn = 0
      for (let y = y0; y >= 0; y--) { if (isInk(xx, y) || nearLine(y)) up++; else break }
      for (let y = y0 + 1; y < g.h; y++) { if (isInk(xx, y) || nearLine(y)) dn++; else break }
      // a run that is only the line itself is no stroke
      if (!isInk(xx, y0) && !isInk(xx, y0 - 1) && !isInk(xx, y0 + 1)) continue
      best = Math.max(best, up + dn)
    }
    return best
  }

  const out: OverlayTabStep[] = []
  for (const st of steps) {
    // 1. strokes that aren't digits
    let notes = st.notes.filter(n => {
      if (n.fret !== 1 && n.fret !== 11) return true
      const long = strokeLen(st.x, n.string) > 1.45 * gap
      if (long && stats) stats.strokes++
      return !long
    })
    // 2. the whole step one string off?
    if (notes.length) {
      const score = (k: number) => notes.reduce((a, n) => a + centred(st.x, n.string + k, n.fret >= 10), 0) / notes.length
      const here = score(0)
      let bestK = 0, bestS = here
      for (const k of [-1, 1]) { const sc = score(k); if (sc > bestS + 0.12 && notes.every(n => n.string + k >= 0 && n.string + k < nStr)) { bestK = k; bestS = sc } }
      if (bestK !== 0) {
        notes = notes.map(n => ({ ...n, string: n.string + bestK }))
        if (stats) stats.shifted++
      }
    }
    // 3. nothing drawn there at all
    notes = notes.filter(n => {
      const ok = centred(st.x, n.string, n.fret >= 10) >= 0.05
      if (!ok && stats) stats.empty++
      return ok
    })
    if (notes.length) out.push({ ...st, notes })
  }
  return out
}
