// A beat that follows your loop (from Liquid Looper's "match the beat to my guitar", 2026-12-07): where you dig in
// on the guitar, the kick lands; the snare keeps 2 and 4 so it still feels like a beat; the hi-hat plays 8ths, a
// little louder where the guitar leaves space. Pure functions on a mono loop, so tests can run them.
import type { DrumRow } from '../studio/beat'

/** How hard the guitar hits on each 16th of a bar (0..1), averaged over every bar of the loop. */
export function accentsPerStep(x: Float32Array, sr: number, bars: number, steps = 16): number[] {
  const out = new Array<number>(steps).fill(0)
  if (!x.length || bars < 1) return out
  // 10 ms loudness frames, then how much each frame jumps over the one before (a pick or strum attack)
  const hop = Math.max(1, Math.round(sr * 0.01))
  const nF = Math.floor(x.length / hop)
  const rms = new Float32Array(nF)
  for (let f = 0; f < nF; f++) {
    let s = 0
    for (let i = f * hop, e = i + hop; i < e; i++) s += x[i] * x[i]
    rms[f] = Math.sqrt(s / hop)
  }
  const rise = new Float32Array(nF)
  for (let f = 1; f < nF; f++) rise[f] = Math.max(0, rms[f] - Math.max(rms[f - 1], f > 1 ? rms[f - 2] : 0))
  const stepFrames = nF / (bars * steps)
  for (let b = 0; b < bars; b++) {
    for (let k = 0; k < steps; k++) {
      // a hit counts for the step it's closest to: from a quarter step early to three quarters late
      const c = (b * steps + k) * stepFrames
      const f0 = Math.max(0, Math.floor(c - stepFrames * 0.25)), f1 = Math.min(nF - 1, Math.ceil(c + stepFrames * 0.5))
      let m = 0
      for (let f = f0; f <= f1; f++) if (rise[f] > m) m = rise[f]
      out[k] += m / bars
    }
  }
  const top = Math.max(...out)
  return top > 1e-6 ? out.map(v => v / top) : out
}

/** Kick, snare and hi-hat rows (one bar, repeated over `bars`) that follow the accents. */
export function followRows(acc: number[], bars: number, opts: { maxKicks?: number } = {}): DrumRow[] {
  const steps = acc.length
  const beat = steps / 4
  const snareAt = new Set([beat, beat * 3])
  // the kick: always on 1, then the strongest accents that aren't the snare's, at least an 8th apart
  const kick = new Array<number>(steps).fill(0)
  kick[0] = 0.95
  const cand = acc.map((a, k) => ({ a, k })).filter(c => c.k !== 0 && !snareAt.has(c.k) && c.a >= 0.55).sort((p, q) => q.a - p.a)
  let n = 1
  for (const c of cand) {
    if (n >= (opts.maxKicks ?? 4)) break
    if ([-1, 1].some(d => kick[(c.k + d + steps) % steps] > 0)) continue
    kick[c.k] = Math.round((0.7 + 0.25 * c.a) * 100) / 100
    n++
  }
  const snare = new Array<number>(steps).fill(0)
  for (const s of snareAt) snare[s] = 0.9
  // hats on the 8ths, louder where the guitar is quiet (it fills the space), softer on top of big hits
  const hat = new Array<number>(steps).fill(0)
  for (let k = 0; k < steps; k += 2) hat[k] = Math.round((k % beat === 0 ? 0.75 : 0.6) * (1.1 - 0.35 * acc[k]) * 100) / 100
  const rep = (one: number[]) => Array.from({ length: steps * bars }, (_, i) => one[i % steps])
  return [
    { voice: 'kick', steps: rep(kick) },
    { voice: 'snare', steps: rep(snare) },
    { voice: 'hat', steps: rep(hat) },
  ]
}
