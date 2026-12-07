// "Does KGuitar hear itself?" (owner 2026-12-07, Hotone Pulze Mini): some USB amps and interfaces have a "loopback"
// setting that sends the phone's own sound back into the input. Then KGuitar hears its backing, click and Hear it as if
// you played them (wrong notes in Play, the backing doubled in your loops). The check plays four short high beeps and
// listens on the input for them; keep the strings quiet while it runs.
import { audio, finalOut } from './engine'
import { InputRecorder } from './looper'

/** the beeps: high and pure, far above anything a muted guitar makes */
export const BEEP_HZ = 2349
export const BEEPS = [0, 0.3, 0.6, 0.9]
export const BEEP_LEN = 0.08

/** Power of one frequency in x[a..b) (Goertzel), per sample. */
function tonePower(x: Float32Array, a: number, b: number, sr: number, hz: number): number {
  a = Math.max(0, Math.floor(a)); b = Math.min(x.length, Math.floor(b))
  if (b - a < 16) return 0
  const w = (2 * Math.PI * hz) / sr, c = 2 * Math.cos(w)
  let s1 = 0, s2 = 0
  for (let i = a; i < b; i++) { const s0 = x[i] + c * s1 - s2; s2 = s1; s1 = s0 }
  return (s1 * s1 + s2 * s2 - c * s1 * s2) / ((b - a) * (b - a))
}

/** Pure: did the input catch the beeps? Looks for the beep tone in each beep window (any delay up to `maxLag` s) against
 *  the gaps between beeps. True when every beep stands well above the gaps. */
export function heardBeeps(x: Float32Array, sr: number, maxLag = 0.12): { heard: boolean; ratio: number; lag: number } {
  let best = { heard: false, ratio: 0, lag: 0 }
  const n = Math.round(BEEP_LEN * sr)
  for (let lag = 0; lag <= maxLag; lag += 0.005) {
    const on = BEEPS.map(t => tonePower(x, (t + lag) * sr, (t + lag) * sr + n, sr, BEEP_HZ))
    const off = BEEPS.map(t => tonePower(x, (t + lag + 0.15) * sr, (t + lag + 0.15) * sr + n, sr, BEEP_HZ))
    const floor = Math.max(1e-12, ...off)
    const ratio = Math.min(...on) / floor
    if (ratio > best.ratio) best = { heard: ratio > 20 && Math.min(...on) > 1e-8, ratio, lag }
  }
  return best
}

/** Plays the beeps and listens on the open input. "yes" = loopback is on, "no" = it isn't, "mic" = the phone's mic is the
 *  input (it hears the speaker anyway, so the check means nothing). */
export async function checkHearsItself(): Promise<'yes' | 'no' | 'mic'> {
  const rec = new InputRecorder()
  await rec.start()
  try {
    if (!rec.input?.external) return 'mic'
    const ctx = audio()
    const t0 = ctx.currentTime + 0.25
    const out = finalOut()
    for (const t of BEEPS) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = BEEP_HZ
      g.gain.setValueAtTime(0, t0 + t)
      g.gain.linearRampToValueAtTime(0.25, t0 + t + 0.005)
      g.gain.setValueAtTime(0.25, t0 + t + BEEP_LEN - 0.005)
      g.gain.linearRampToValueAtTime(0, t0 + t + BEEP_LEN)
      o.connect(g).connect(out)
      o.start(t0 + t); o.stop(t0 + t + BEEP_LEN + 0.01)
    }
    const x = await rec.capture(t0, BEEPS[BEEPS.length - 1] + BEEP_LEN + 0.3)
    return heardBeeps(x, ctx.sampleRate).heard ? 'yes' : 'no'
  } finally {
    rec.stop()
  }
}
