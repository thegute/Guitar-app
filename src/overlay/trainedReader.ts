// The trained tab reader (KGuitar's tab_crnn, trained on the owner's Mac: tools/scanner-train in KGuitar) as a voter for
// Tab Eye. It is slow (about a second a snapshot in the web view) but very sure, so the tracker gives its votes more
// weight than the fast readers' (TabEyeTracker.readSteps). Pure: the app passes the model runner (trainedModel.ts),
// the bench passes its own.
import { readTabCrnn, type CrnnRun } from '../scan/crnnRead'
import { cropGrayBox, type Gray } from '../scan/image'
import type { OverlayTabStep, StaffBounds } from './tabVision'
import { checkOnInk } from './inkCheck'
import { readMarks } from './marks'

/** The reader learned dark numbers on a light page: light-on-dark tabs are turned round first. */
export function lightUp(g: Gray): Gray {
  let sum = 0
  for (let i = 0; i < g.px.length; i += 7) sum += g.px[i]
  return sum / Math.ceil(g.px.length / 7) < 0.45 ? { ...g, px: g.px.map(v => 1 - v) } : g
}

export interface TrainedRead { steps: OverlayTabStep[]; bounds: StaffBounds; lines: number[] }

/** Read one snapshot with the trained reader. `band`: the staff's rows the tracker is following (the system there is
 *  taken; otherwise the one with the most notes). null when it finds no tab. */
export async function readWithTrained(
  g: Gray,
  run: CrnnRun,
  nStr = 6,
  band?: { top: number; bottom: number } | null,
  /** read only this part (snapshot x range): a quick first look where the hand needs notes now */
  xRange?: { x0: number; x1: number } | null,
): Promise<TrainedRead | null> {
  if (xRange) {
    const part = cropGrayBox(g, xRange.x0, 0, xRange.x1, g.h - 1)
    const r = await readWithTrained(part.crop, run, nStr, band, null)
    if (!r) return null
    const dx = part.ox
    return {
      steps: r.steps.map(st => ({ ...st, x: st.x + dx })),
      bounds: { ...r.bounds, left: r.bounds.left + dx, right: r.bounds.right + dx },
      lines: r.lines,
    }
  }
  const r = await readTabCrnn(lightUp(g), run, { strings: nStr })
  if (!r.systems.length) return null
  let best = r.systems[0], bestScore = -Infinity
  for (const sys of r.systems) {
    const ls = [...sys.lines].sort((a, b) => a - b)
    const notes = sys.bars.reduce((a, b) => a + b.steps.reduce((c, st) => c + st.notes.length, 0), 0)
    let score = notes
    if (band) {
      const overlap = Math.max(0, Math.min(band.bottom, ls[ls.length - 1]) - Math.max(band.top, ls[0]))
      score = overlap * 1000 + notes
    }
    if (score > bestScore) { bestScore = score; best = sys }
  }
  const lines = [...best.lines].sort((a, b) => a - b)
  const gap = best.gap || (lines[lines.length - 1] - lines[0]) / Math.max(1, lines.length - 1)
  const bounds: StaffBounds = {
    top: Math.max(0, Math.round(lines[0] - gap * 1.15)),
    bottom: Math.min(g.h - 1, Math.round(lines[lines.length - 1] + gap * 1.15)),
    left: Math.max(0, Math.round(best.left)),
    right: Math.min(g.w - 1, Math.round(best.right)),
  }
  const steps: OverlayTabStep[] = []
  best.bars.forEach((bar, bi) => {
    for (const st of bar.steps) {
      const byStr = new Map<number, { string: number; fret: number; sure: number }>()
      for (const n of st.notes) {
        if (n.dead || !Number.isFinite(n.fret) || n.fret < 0 || n.fret > 24 || n.string < 0 || n.string >= nStr) continue
        const prev = byStr.get(n.string)
        if (!prev || n.sure > prev.sure) byStr.set(n.string, { string: n.string, fret: Math.round(n.fret), sure: Math.max(0.6, n.sure) })
      }
      if (byStr.size) steps.push({ x: st.x, notes: [...byStr.values()].sort((a, b) => a.string - b.string), dur: st.dur || 0.5, barIdx: bi })
    }
  })
  // check every note against the picture (straight marks read as 1s, a run of notes one string off; real videos)
  // then the playing marks: "T" = tapped (picking hand), "<12>" = harmonic (and brackets read as numbers go)
  const checked = readMarks(g, checkOnInk(g, steps.sort((a, b) => a.x - b.x), lines, nStr), lines, nStr)
  return checked.length ? { steps: checked, bounds, lines } : null
}
