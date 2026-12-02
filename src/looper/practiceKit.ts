// Away-From-Guitar Practice Kit: synthesizes clean, musical guitar riffs, basslines, muted body percussion,
// and ambient shimmer chords on the fly into Take buffers so you can practice looping, trimming, layering,
// FX mixing, A/B transitions, and breakdowns anywhere on headphones without your guitar (0 KB APK bloat!).
import { midiToFreq } from '../theory/notes'
import type { Take } from './take'

export type PracticeClipKind =
  | 'power-riff'
  | 'acoustic-strum'
  | 'funk-chops'
  | 'fingerstyle-arp'
  | 'body-perc'
  | 'bass-groove'
  | 'ambient-swell'
  | 'lead-melody'

export interface PracticeClipSpec {
  id: string
  label: string
  kind: PracticeClipKind
  track: number
  bars: number
  bpm: number
  /** root MIDI (e.g. 40 = E2, 45 = A2, 43 = G2) */
  rootMidi?: number
  minor?: boolean
  /** optional intentional trailing dead space in seconds (for practicing Trim / Fix Gap!) */
  extraDeadSec?: number
}

/** Synthesize a single Karplus-Strong plucked string burst into `out` at `offset` samples. */
function pluckInto(out: Float32Array, sr: number, offset: number, freq: number, durSec: number, amp: number, bright = 0.55, drive = 0) {
  const period = Math.max(8, Math.round(sr / Math.max(40, freq)))
  const delay = new Float32Array(period)
  for (let i = 0; i < period; i++) delay[i] = (Math.random() * 2 - 1) * amp
  const len = Math.min(out.length - offset, Math.round(durSec * sr))
  if (len <= 0) return
  let idx = 0
  const damp = 0.992 - (1 - bright) * 0.012
  for (let i = 0; i < len; i++) {
    const next = (idx + 1) % period
    const s = (delay[idx] + delay[next]) * 0.5 * damp
    delay[idx] = s
    idx = next
    const rel = i > len - Math.round(sr * 0.025) ? (len - i) / Math.max(1, Math.round(sr * 0.025)) : 1
    let v = s * rel
    if (drive > 0) v = Math.tanh(v * (1 + drive * 4.5)) * 0.62
    out[offset + i] += v
  }
}

/** Synthesize a percussive guitar-body knock (kick) or string chuck (snare). */
function percInto(out: Float32Array, sr: number, offset: number, kind: 'knock' | 'chuck', amp: number) {
  const dur = kind === 'knock' ? 0.14 : 0.07
  const len = Math.min(out.length - offset, Math.round(dur * sr))
  for (let i = 0; i < len; i++) {
    const t = i / sr
    if (kind === 'knock') {
      const f = 115 * Math.exp(-t * 28) + 48
      out[offset + i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 24) * amp
    } else {
      const noise = (Math.random() * 2 - 1) * Math.exp(-t * 55)
      out[offset + i] += noise * amp * 0.75
    }
  }
}

/** Generate a musical Take buffer for Away-From-Guitar looping drills. */
export function synthPracticeClip(spec: PracticeClipSpec, sr = 44100): Take {
  const beatSec = 60 / Math.max(45, Math.min(220, spec.bpm))
  const barSec = beatSec * 4
  const totalSec = spec.bars * barSec + (spec.extraDeadSec ?? 0)
  const n = Math.max(1024, Math.round(totalSec * sr))
  const l = new Float32Array(n)
  const root = spec.rootMidi ?? 40 // E2
  const minor = spec.minor ?? true
  // 4-bar chord roots in semitones from root (i - VI - III - VII or I - V - vi - IV)
  const prog = minor ? [0, 8, 3, 10] : [0, 7, 9, 5]
  const third = (deg: number) => (minor ? (deg === 0 ? 3 : 4) : (deg === 9 ? 3 : 4))

  if (spec.kind === 'body-perc') {
    for (let bar = 0; bar < spec.bars; bar++) {
      const b0 = bar * barSec
      percInto(l, sr, Math.round(b0 * sr), 'knock', 0.85)
      percInto(l, sr, Math.round((b0 + beatSec * 1) * sr), 'chuck', 0.65)
      percInto(l, sr, Math.round((b0 + beatSec * 2) * sr), 'knock', 0.75)
      percInto(l, sr, Math.round((b0 + beatSec * 2.5) * sr), 'knock', 0.55)
      percInto(l, sr, Math.round((b0 + beatSec * 3) * sr), 'chuck', 0.72)
    }
  } else if (spec.kind === 'power-riff') {
    for (let bar = 0; bar < spec.bars; bar++) {
      const r = root + prog[bar % prog.length]
      const hits = [0, 0.5, 1.5, 2, 3, 3.5]
      for (const h of hits) {
        const at = Math.round((bar * barSec + h * beatSec) * sr)
        const dur = h === 0.5 || h === 3.5 ? beatSec * 0.45 : beatSec * 0.85
        pluckInto(l, sr, at, midiToFreq(r), dur, 0.45, 0.7, 0.8)
        pluckInto(l, sr, at + Math.round(sr * 0.008), midiToFreq(r + 7), dur, 0.4, 0.75, 0.8)
        pluckInto(l, sr, at + Math.round(sr * 0.015), midiToFreq(r + 12), dur, 0.32, 0.8, 0.7)
      }
    }
  } else if (spec.kind === 'acoustic-strum') {
    for (let bar = 0; bar < spec.bars; bar++) {
      const deg = prog[bar % prog.length]
      const r = root + deg
      const notes = [r, r + 7, r + 12, r + 12 + third(deg), r + 19]
      const pattern = [0, 1, 1.5, 2.5, 3, 3.5]
      for (const h of pattern) {
        const at = Math.round((bar * barSec + h * beatSec) * sr)
        notes.forEach((m, k) => pluckInto(l, sr, at + k * Math.round(sr * 0.012), midiToFreq(m), beatSec * 0.9, 0.22, 0.65))
      }
    }
  } else if (spec.kind === 'funk-chops') {
    for (let bar = 0; bar < spec.bars; bar++) {
      const deg = prog[bar % prog.length]
      const r = root + 12 + deg
      const notes = [r + third(deg), r + 7, r + 10, r + 14]
      for (const h of [0.5, 1.25, 2.5, 3.25]) {
        const at = Math.round((bar * barSec + h * beatSec) * sr)
        notes.forEach((m, k) => pluckInto(l, sr, at + k * Math.round(sr * 0.006), midiToFreq(m), beatSec * 0.22, 0.24, 0.85))
      }
    }
  } else if (spec.kind === 'fingerstyle-arp') {
    for (let bar = 0; bar < spec.bars; bar++) {
      const deg = prog[bar % prog.length]
      const r = root + deg
      const seq = [r, r + 12, r + 12 + third(deg), r + 19, r + 7, r + 19, r + 12 + third(deg), r + 12]
      seq.forEach((m, k) => {
        const at = Math.round((bar * barSec + k * 0.5 * beatSec) * sr)
        pluckInto(l, sr, at, midiToFreq(m), beatSec * 1.4, k % 4 === 0 ? 0.4 : 0.28, 0.6)
      })
    }
  } else if (spec.kind === 'bass-groove') {
    for (let bar = 0; bar < spec.bars; bar++) {
      const r = root - 12 + prog[bar % prog.length]
      const bassRoot = r < 28 ? r + 12 : r
      const notes = [
        { b: 0, m: bassRoot, d: 1.4 },
        { b: 1.5, m: bassRoot, d: 0.45 },
        { b: 2, m: bassRoot + 7, d: 0.9 },
        { b: 3, m: bassRoot + (minor ? 10 : 9), d: 0.45 },
        { b: 3.5, m: bassRoot + 7, d: 0.45 },
      ]
      for (const nt of notes) {
        const at = Math.round((bar * barSec + nt.b * beatSec) * sr)
        const dur = nt.d * beatSec
        const f = midiToFreq(nt.m)
        const len = Math.min(l.length - at, Math.round(dur * sr))
        for (let i = 0; i < len; i++) {
          const t = i / sr
          const env = Math.min(1, t / 0.008) * Math.exp(-t * 2.4)
          // Fundamental + 2nd & 3rd harmonic warmth so bass hits cleanly on phone speakers
          const v = (Math.sin(2 * Math.PI * f * t) * 0.65 + Math.sin(4 * Math.PI * f * t) * 0.28 + Math.sin(6 * Math.PI * f * t) * 0.12) * env * 0.55
          l[at + i] += v
        }
      }
    }
  } else if (spec.kind === 'ambient-swell') {
    for (let bar = 0; bar < spec.bars; bar++) {
      const deg = prog[bar % prog.length]
      const notes = [root + 12 + deg, root + 19 + deg, root + 24 + deg + third(deg)]
      const at = Math.round(bar * barSec * sr)
      const len = Math.min(l.length - at, Math.round(barSec * sr))
      for (let i = 0; i < len; i++) {
        const p = i / Math.max(1, len)
        const env = Math.sin(Math.PI * p) * Math.sin(Math.PI * p)
        const t = i / sr
        let v = 0
        for (const m of notes) v += Math.sin(2 * Math.PI * midiToFreq(m) * t) * 0.16 + Math.sin(4 * Math.PI * midiToFreq(m) * t) * 0.05
        l[at + i] += v * env
      }
    }
  } else {
    // lead-melody (pentatonic phrase)
    const scale = minor ? [0, 3, 5, 7, 10, 12, 15] : [0, 2, 4, 7, 9, 12, 14]
    const motif = [0, 2, 3, 5, 4, 3, 2, 0]
    for (let bar = 0; bar < spec.bars; bar++) {
      for (let k = 0; k < 4; k++) {
        const deg = scale[motif[(bar * 2 + k) % motif.length] % scale.length]
        const at = Math.round((bar * barSec + (k * 0.75 + 0.25) * beatSec) * sr)
        pluckInto(l, sr, at, midiToFreq(root + 24 + deg), beatSec * 0.7, 0.35, 0.75, 0.25)
      }
    }
  }

  // Soft-limit & clean 4 ms seam fade
  const fade = Math.min(Math.round(sr * 0.004), l.length >> 2)
  for (let i = 0; i < l.length; i++) {
    let v = Math.tanh(l[i] * 1.15) * 0.85
    if (i < fade) v *= i / fade
    else if (i > l.length - fade) v *= (l.length - i) / fade
    l[i] = v
  }
  return { l, r: null }
}
