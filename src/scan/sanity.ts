// "Guitarist brain" check on a scanned tab (from Fretly's Tab Eye, owner 2026-12-06: "the best of both apps"). A misread
// number often makes a shape no hand can play: fretted notes more than 6 frets apart in one chord, or a lone note 9+ frets
// away from everything around it (a stray 19 in an open-position riff). KGuitar keeps such notes but marks them unsure, so
// the tab shows them in amber, the video's sound can settle them and the note fixer stops on them; nothing is thrown away.
import type { SongBar } from '../tabs/model'

type N = { fret: number; tech?: string; unsure?: boolean }

/** Marks implausible notes unsure. Returns how many it marked. */
export function markImplausible(bars: SongBar[]): number {
  const steps = bars.flatMap(b => b.steps).filter(st => st.notes.length)
  const fretted = steps.flatMap(st => (st.notes as N[]).filter(n => n.fret > 0 && n.tech !== 'x').map(n => n.fret)).sort((a, b) => a - b)
  if (fretted.length < 4) return 0
  const med = fretted[fretted.length >> 1]
  let marked = 0
  const mark = (n: N) => { if (!n.unsure) { n.unsure = true; marked++ } }
  // 1. a chord no hand can hold: the fretted notes furthest from where the riff sits are the suspects
  for (const st of steps) {
    const f = (st.notes as N[]).filter(n => n.fret > 0 && n.tech !== 'x')
    if (f.length < 2) continue
    const lo = Math.min(...f.map(n => n.fret)), hi = Math.max(...f.map(n => n.fret))
    if (hi - lo <= 6) continue
    for (const n of f) if (Math.abs(n.fret - med) > 5) mark(n)
  }
  // 2. a lone single note far from the riff and from both neighbours
  // (a neighbour's suspect note doesn't count as where the riff is)
  const top = (i: number) => { const ok = (steps[i].notes as N[]).filter(n => !n.unsure); return ok.length ? Math.max(...ok.map(n => n.fret)) : med }
  for (let i = 0; i < steps.length; i++) {
    const ns = steps[i].notes as N[]
    if (ns.length !== 1 || ns[0].fret < 10) continue
    const f = ns[0].fret
    const prev = i > 0 ? top(i - 1) : med, next = i + 1 < steps.length ? top(i + 1) : med
    if (Math.abs(f - med) >= 9 && Math.abs(f - prev) >= 9 && Math.abs(f - next) >= 9) mark(ns[0])
  }
  return marked
}
