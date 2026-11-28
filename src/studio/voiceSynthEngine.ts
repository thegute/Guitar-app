// Voice Studio DSP & Music Engine (Vochlea Dubler / DubBox-inspired, built natively for KGuitar).
// Turns live voice, humming, and beatboxing into:
//   1. Velocity-sensitive Drum Kits & Beat Maker loops (zero-training defaults + 4-tap personal voice training)
//   2. Live Synths, Basses, Pads & Guitars with Key/Scale Lock, Auto-Key Detect, Smart Pitch Bend (Anchor / Smooth),
//      1-Note-to-Chords, and live Vowel Formant Wah/Filter (OOO <-> AAA <-> EEE)
//   3. Direct bridges into Beat Maker Tracks, Strum Machine progressions, and playable fingered Guitar Tabs!
// Zero impact on guitar's noteDetect.ts / follow.ts.
import type { Voice } from '../audio/drums'
import { chordNotes, keyChord, type Voicing } from './sounds'
import { newId as newBeatId, STEPS_PER_BAR, totalSteps, type Beat, type DrumRow, type PNote, type Track } from './beat'
import { midiName, SHARPS } from '../theory/notes'
import { scaleInfo } from '../theory/scales'
import type { StrumChart } from '../theory/harmonicFlow'
import { newId as newSongId, type SongDoc } from '../tabs/library'
import { placeAndFinger } from '../hand/engine'
import type { Song, SongBar, SongStep } from '../tabs/model'

export type VoiceStudioMode = 'beatbox' | 'synth' | 'dual' | 'vocoder'
export type VoiceChordMode = 'single' | 'power' | 'triad' | 'seventh' | 'ninth'
export type VoiceBendMode = 'off' | 'anchor' | 'smooth'
export type VowelShape = 'ooo' | 'aaa' | 'eee'

export interface BeatboxSlot {
  voice: Voice
  label: string
  cue: string
  color: string
  defaultEnabled: boolean
}

export const BEATBOX_SLOTS: BeatboxSlot[] = [
  { voice: 'kick', label: 'Kick', cue: '“Buh / Boom”', color: '#f97316', defaultEnabled: true },
  { voice: 'snare', label: 'Snare', cue: '“Pff / Kah”', color: '#ef4444', defaultEnabled: true },
  { voice: 'hat', label: 'Closed Hat', cue: '“Tss” (short)', color: '#eab308', defaultEnabled: true },
  { voice: 'open', label: 'Open Hat', cue: '“Tshhh” (long)', color: '#22c55e', defaultEnabled: true },
  { voice: 'clap', label: 'Clap', cue: '“K-sh / Pah”', color: '#ec4899', defaultEnabled: false },
  { voice: 'rim', label: 'Rim / Tick', cue: '“Tck” (sharp)', color: '#06b6d4', defaultEnabled: false },
  { voice: 'ride', label: 'Ride / Bell', cue: '“Ting / Ch”', color: '#8b5cf6', defaultEnabled: false },
  { voice: 'crash', label: 'Crash', cue: '“Kshhhhh”', color: '#3b82f6', defaultEnabled: false },
]

export const VOICE_SYNTH_PRESETS: { id: string; label: string; group: string; octaveShift: number; chordDefault: VoiceChordMode }[] = [
  { id: 'moogbass', label: 'Moog Funk Bass', group: 'Bass', octaveShift: -1, chordDefault: 'single' },
  { id: 'sub808', label: '808 Sub Bass', group: 'Bass', octaveShift: -1, chordDefault: 'single' },
  { id: 'reesebass', label: 'Reese Sub', group: 'Bass', octaveShift: -1, chordDefault: 'single' },
  { id: 'juno', label: 'Juno 106 Pad', group: 'Synths', octaveShift: 0, chordDefault: 'triad' },
  { id: 'prophet', label: 'Prophet Brass', group: 'Synths', octaveShift: 0, chordDefault: 'triad' },
  { id: 'moogpoly', label: 'Deep Moog Poly', group: 'Synths', octaveShift: 0, chordDefault: 'single' },
  { id: 'wurlitzer', label: 'Wurlitzer EP', group: 'Keys', octaveShift: 0, chordDefault: 'seventh' },
  { id: 'dx7', label: 'DX7 Glass Keys', group: 'Keys', octaveShift: 0, chordDefault: 'triad' },
  { id: 'shimmer', label: 'Shimmer Pad', group: 'Synths', octaveShift: 0, chordDefault: 'ninth' },
  { id: 'lead', label: 'Warm Lead', group: 'Synths', octaveShift: 0, chordDefault: 'single' },
  { id: 'clavinet', label: 'Funk Clavinet', group: 'Keys', octaveShift: 0, chordDefault: 'single' },
  { id: 'epiano', label: 'Electric Piano', group: 'Keys', octaveShift: 0, chordDefault: 'seventh' },
]

export const VOICE_SCALES: { id: string; label: string; minor: boolean }[] = [
  { id: 'chromatic', label: 'Chromatic (Free)', minor: false },
  { id: 'major', label: 'Major', minor: false },
  { id: 'minor', label: 'Natural Minor', minor: true },
  { id: 'minor pentatonic', label: 'Minor Pentatonic', minor: true },
  { id: 'major pentatonic', label: 'Major Pentatonic', minor: false },
  { id: 'minor hexatonic', label: 'Minor Hexatonic', minor: true },
  { id: 'blues', label: 'Blues', minor: true },
  { id: 'dorian', label: 'Dorian', minor: true },
  { id: 'mixolydian', label: 'Mixolydian', minor: false },
  { id: 'lydian', label: 'Lydian', minor: false },
]

// =====================================================================================
// 1. Acoustic Feature Extraction & Beatbox Trigger Classifier
// =====================================================================================
/** 9-element acoustic fingerprint describing a vocal percussive onset. */
export type BeatboxFeature = [
  number, // 0: sub-bass ratio (40-160 Hz)
  number, // 1: low-mid ratio (160-500 Hz)
  number, // 2: mid ratio (500-1500 Hz)
  number, // 3: presence ratio (1500-4000 Hz)
  number, // 4: sibilant high ratio (4000-10000 Hz)
  number, // 5: zero-crossing rate (0..1)
  number, // 6: normalized spectral centroid (0..1, 0=0Hz, 1=6kHz+)
  number, // 7: spectral flatness (0=tonal, 1=noise)
  number, // 8: tail sustain ratio (0=short click/closed, 1=long sizzle/open)
]

export interface TrainedTrigger {
  voice: Voice
  centroid: BeatboxFeature
  samples: number
  updatedAt: number
}

export interface VoiceStudioProfile {
  version: number
  triggers: Partial<Record<Voice, TrainedTrigger>>
  sensitivity: number // 0.2 .. 1.0
  updatedAt: number
}

export const VOICE_PROFILE_KEY = 'kg:voiceStudioProfile'

export function loadVoiceProfile(): VoiceStudioProfile {
  try {
    const raw = localStorage.getItem(VOICE_PROFILE_KEY)
    if (raw) {
      const p = JSON.parse(raw) as Partial<VoiceStudioProfile>
      if (p && typeof p === 'object') {
        return {
          version: 1,
          triggers: p.triggers && typeof p.triggers === 'object' ? p.triggers : {},
          sensitivity: typeof p.sensitivity === 'number' ? Math.max(0.2, Math.min(1, p.sensitivity)) : 0.6,
          updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
        }
      }
    }
  } catch { /* ignore */ }
  return { version: 1, triggers: {}, sensitivity: 0.6, updatedAt: 0 }
}

export function saveVoiceProfile(p: VoiceStudioProfile) {
  const next: VoiceStudioProfile = { ...p, version: 1, updatedAt: Date.now() }
  try { localStorage.setItem(VOICE_PROFILE_KEY, JSON.stringify(next)) } catch { /* full */ }
}

/** Extract a 9-dim normalized acoustic fingerprint from time-domain audio + linear FFT magnitudes. */
export function extractBeatboxFeature(
  timeBuf: Float32Array,
  magBins: Float32Array,
  sampleRate: number,
  tailRatio = 0.25,
): BeatboxFeature {
  const n = timeBuf.length
  let zc = 0
  for (let i = 1; i < n; i++) {
    if ((timeBuf[i - 1] >= 0 && timeBuf[i] < 0) || (timeBuf[i - 1] < 0 && timeBuf[i] >= 0)) zc++
  }
  const zcr = Math.min(1, (zc / Math.max(1, n - 1)) * 4)

  const binHz = sampleRate / (magBins.length * 2)
  let sub = 0, lowMid = 0, mid = 0, pres = 0, high = 0
  let totalE = 0
  let weightedFreq = 0
  let logSum = 0
  let linSum = 0
  let flatCount = 0

  for (let i = 1; i < magBins.length; i++) {
    const f = i * binHz
    if (f > 11000) break
    const m = Math.max(0, magBins[i])
    const e = m * m
    totalE += e
    weightedFreq += f * e
    if (f >= 40 && f < 160) sub += e
    else if (f >= 160 && f < 500) lowMid += e
    else if (f >= 500 && f < 1500) mid += e
    else if (f >= 1500 && f < 4000) pres += e
    else if (f >= 4000 && f <= 10500) high += e
    if (f >= 120 && f <= 8000) {
      logSum += Math.log(m + 1e-6)
      linSum += m + 1e-6
      flatCount++
    }
  }
  const denom = totalE + 1e-9
  const centroidHz = weightedFreq / denom
  const centroid = Math.min(1, centroidHz / 6000)
  const geoMean = flatCount > 0 ? Math.exp(logSum / flatCount) : 0
  const ariMean = flatCount > 0 ? linSum / flatCount : 1
  const flatness = Math.max(0, Math.min(1, geoMean / (ariMean + 1e-9)))

  return [
    sub / denom,
    lowMid / denom,
    mid / denom,
    pres / denom,
    high / denom,
    zcr,
    centroid,
    flatness,
    Math.max(0, Math.min(1, tailRatio)),
  ]
}

/** Average multiple recorded hits into a single trained trigger centroid. */
export function buildTrainedTrigger(voice: Voice, samples: BeatboxFeature[]): TrainedTrigger {
  const out: BeatboxFeature = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  const k = Math.max(1, samples.length)
  for (const s of samples) {
    for (let i = 0; i < 9; i++) out[i] += s[i] / k
  }
  return { voice, centroid: out, samples: samples.length, updatedAt: Date.now() }
}

const FEAT_WEIGHTS: BeatboxFeature = [1.8, 1.3, 1.2, 1.5, 1.8, 1.1, 1.5, 1.1, 1.4]

function featureDistance(a: BeatboxFeature, b: BeatboxFeature): number {
  let sum = 0
  for (let i = 0; i < 9; i++) {
    const d = a[i] - b[i]
    sum += d * d * FEAT_WEIGHTS[i]
  }
  return Math.sqrt(sum)
}

/** Built-in zero-training prototype centroids so Beatbox-to-Drums works immediately on first tap! */
const FALLBACK_PROTO: BeatboxFeature = [0.06, 0.14, 0.30, 0.34, 0.16, 0.45, 0.44, 0.52, 0.34]
const DEFAULT_PROTOTYPES: Partial<Record<Voice, BeatboxFeature>> = {
  kick:  [0.58, 0.28, 0.08, 0.04, 0.02, 0.08, 0.08, 0.14, 0.20],
  snare: [0.06, 0.14, 0.30, 0.34, 0.16, 0.45, 0.44, 0.52, 0.34],
  hat:   [0.01, 0.03, 0.08, 0.26, 0.62, 0.85, 0.82, 0.68, 0.16],
  open:  [0.01, 0.03, 0.10, 0.26, 0.60, 0.84, 0.78, 0.72, 0.78],
  clap:  [0.02, 0.08, 0.38, 0.38, 0.14, 0.50, 0.46, 0.62, 0.28],
  rim:   [0.04, 0.16, 0.52, 0.22, 0.06, 0.32, 0.30, 0.28, 0.10],
  ride:  [0.02, 0.06, 0.22, 0.40, 0.30, 0.60, 0.58, 0.36, 0.62],
  crash: [0.02, 0.08, 0.20, 0.34, 0.36, 0.72, 0.66, 0.78, 0.90],
  ghost: [0.08, 0.16, 0.30, 0.30, 0.16, 0.42, 0.40, 0.48, 0.20],
  pedal: [0.02, 0.06, 0.14, 0.30, 0.48, 0.74, 0.70, 0.60, 0.12],
  bell:  [0.02, 0.06, 0.24, 0.44, 0.24, 0.52, 0.52, 0.26, 0.54],
}

/** Classify a vocal percussive onset into the best matching enabled drum Voice + confidence (0..1). */
export function classifyBeatboxHit(
  feat: BeatboxFeature,
  enabledVoices: Voice[],
  trained: Partial<Record<Voice, TrainedTrigger>> = {},
): { voice: Voice; confidence: number; distance: number } {
  const pool: Voice[] = enabledVoices.length ? enabledVoices : ['kick', 'snare', 'hat', 'open']
  let bestVoice = pool[0]
  let bestDist = Infinity
  let secondDist = Infinity

  for (const v of pool) {
    const proto = trained[v]?.centroid ?? DEFAULT_PROTOTYPES[v] ?? FALLBACK_PROTO
    const d = featureDistance(feat, proto)
    if (d < bestDist) {
      secondDist = bestDist
      bestDist = d
      bestVoice = v
    } else if (d < secondDist) {
      secondDist = d
    }
  }
  const margin = Number.isFinite(secondDist) ? Math.max(0, secondDist - bestDist) : 0.3
  const confidence = Math.max(0.15, Math.min(1, 1 - bestDist * 0.75 + margin * 0.35))
  return { voice: bestVoice, confidence, distance: bestDist }
}

/** Map onset peak RMS (0.01..0.45) to a musical MIDI-style velocity (0.38..1.0). */
export function rmsToVelocity(rms: number, sensitivity = 0.6): number {
  const floor = 0.015 * (1.35 - sensitivity * 0.7)
  const norm = Math.max(0, Math.min(1, (rms - floor) / 0.24))
  return Number((0.38 + Math.pow(norm, 0.72) * 0.62).toFixed(2))
}

/** Estimate natural tempo (60..176 BPM) from a Free-Time beatboxing take's hit timestamps (ms). */
export function estimateBeatboxBpm(hitTimesMs: number[]): number {
  if (hitTimesMs.length < 3) return 100
  const sorted = [...hitTimesMs].sort((a, b) => a - b)
  const iois: number[] = []
  for (let i = 1; i < sorted.length; i++) {
    const dt = sorted[i] - sorted[i - 1]
    if (dt >= 110 && dt <= 1500) iois.push(dt)
  }
  if (!iois.length) return 100

  // Score candidate BPMs (65..170) by how cleanly inter-onset intervals align with 1/4, 1/8, or 1/16 subdivisions
  let bestBpm = 100
  let bestScore = -1
  for (let bpm = 65; bpm <= 170; bpm++) {
    const beatMs = 60000 / bpm
    const stepMs = beatMs / 4
    let score = 0
    for (const dt of iois) {
      const steps = dt / stepMs
      const nearest = Math.max(1, Math.round(steps))
      const err = Math.abs(steps - nearest)
      if (err < 0.22) {
        // Prefer quarter/eighth-note alignment slightly over 16ths so we don't double-time everything
        const subWeight = nearest % 4 === 0 ? 1.35 : nearest % 2 === 0 ? 1.15 : 0.85
        score += (1 - err / 0.22) * subWeight
      }
    }
    if (score > bestScore) {
      bestScore = score
      bestBpm = bpm
    }
  }
  return bestBpm
}

// =====================================================================================
// 2. Melodic Voice-to-Synth, Scale Lock, Auto-Key Detect, Smart Pitch Bend & Vowel Wah
// =====================================================================================

/** Return active pitch classes (0..11) for a scale or custom pitch-wheel selection. */
export function allowedPcsForScale(rootPc: number, scaleId: string, customPcs?: number[] | null): number[] {
  if (customPcs && customPcs.length > 0) {
    return [...new Set(customPcs.map(p => ((p % 12) + 12) % 12))].sort((a, b) => a - b)
  }
  if (scaleId === 'chromatic') return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
  const rootName = SHARPS[((rootPc % 12) + 12) % 12]
  return scaleInfo(rootName, scaleId).pcs
}

/** Snap a floating-point sung MIDI pitch to the nearest allowed note in the active scale. */
export function quantizePitchToScale(
  midiFloat: number,
  rootPc: number,
  scaleId: string,
  customPcs?: number[] | null,
): { midi: number; centsOff: number } {
  const allowed = new Set(allowedPcsForScale(rootPc, scaleId, customPcs))
  const nearestInt = Math.round(midiFloat)
  let bestMidi = nearestInt
  let bestDist = Infinity
  for (let d = -3; d <= 3; d++) {
    const cand = nearestInt + d
    if (!allowed.has(((cand % 12) + 12) % 12)) continue
    const dist = Math.abs(midiFloat - cand)
    if (dist < bestDist) {
      bestDist = dist
      bestMidi = cand
    }
  }
  return { midi: bestMidi, centsOff: (midiFloat - bestMidi) * 100 }
}

/** Auto-detect the most likely key & scale (Major or Natural Minor) from a list of sung MIDI notes. */
export function detectSungKey(midis: number[]): { rootPc: number; scaleId: 'major' | 'minor'; confidence: number } {
  if (!midis.length) return { rootPc: 9, scaleId: 'minor', confidence: 0 }
  const hist = new Array(12).fill(0)
  for (const m of midis) hist[((Math.round(m) % 12) + 12) % 12]++
  const total = midis.length
  const lastPc = ((Math.round(midis[midis.length - 1]) % 12) + 12) % 12

  const majIvs = new Set([0, 2, 4, 5, 7, 9, 11])
  const minIvs = new Set([0, 2, 3, 5, 7, 8, 10])
  let bestRoot = 0
  let bestScale: 'major' | 'minor' = 'major'
  let bestScore = -1

  for (let r = 0; r < 12; r++) {
    for (const sc of ['major', 'minor'] as const) {
      const set = sc === 'major' ? majIvs : minIvs
      let inCount = 0
      for (let p = 0; p < 12; p++) {
        if (set.has((p - r + 12) % 12)) inCount += hist[p]
      }
      // Bonus if the tonic or dominant appeared strongly, or if melody resolved on the tonic
      const tonicBonus = (hist[r] / total) * 0.2 + (lastPc === r ? 0.12 : 0)
      const score = inCount / total + tonicBonus
      if (score > bestScore) {
        bestScore = score
        bestRoot = r
        bestScale = sc
      }
    }
  }
  return { rootPc: bestRoot, scaleId: bestScale, confidence: Math.min(1, bestScore) }
}

/** Stateful sticky pitch stabilizer supporting Anchor (IntelliBend) & Smooth (TruBend) modes. */
export class VoiceNoteStabilizer {
  private currentMidi: number | null = null
  private candidateMidi: number | null = null
  private candidateFrames = 0

  reset() {
    this.currentMidi = null
    this.candidateMidi = null
    this.candidateFrames = 0
  }

  /**
   * Process one sung pitch frame and return the active quantized note + pitch-bend cents to apply.
   * Returns `changed: true` when a fresh synth note should be triggered.
   */
  step(
    midiFloat: number | null,
    rootPc: number,
    scaleId: string,
    bendMode: VoiceBendMode,
    customPcs?: number[] | null,
  ): { midi: number | null; bendCents: number; changed: boolean } {
    if (midiFloat === null) {
      const had = this.currentMidi !== null
      this.reset()
      return { midi: null, bendCents: 0, changed: had }
    }
    const q = quantizePitchToScale(midiFloat, rootPc, scaleId, customPcs)
    if (this.currentMidi === null) {
      this.currentMidi = q.midi
      this.candidateMidi = null
      this.candidateFrames = 0
      return { midi: q.midi, bendCents: bendMode === 'smooth' ? q.centsOff : 0, changed: true }
    }

    const diffFromCurrent = (midiFloat - this.currentMidi) * 100 // cents
    // Hysteresis: stay locked to current note unless clearly moving to a new scale note (>= 65 cents) for 2 consecutive frames
    if (q.midi !== this.currentMidi && Math.abs(diffFromCurrent) >= 65) {
      if (this.candidateMidi === q.midi) this.candidateFrames++
      else { this.candidateMidi = q.midi; this.candidateFrames = 1 }
      if (this.candidateFrames >= 2) {
        this.currentMidi = q.midi
        this.candidateMidi = null
        this.candidateFrames = 0
        return { midi: q.midi, bendCents: bendMode === 'smooth' ? q.centsOff : 0, changed: true }
      }
    } else {
      this.candidateMidi = null
      this.candidateFrames = 0
    }

    let bendCents = 0
    if (bendMode === 'smooth') {
      bendCents = Math.max(-200, Math.min(200, diffFromCurrent))
    } else if (bendMode === 'anchor') {
      // IntelliBend: deadzone of ±28 cents around the anchored note; smoothly bends beyond that!
      if (Math.abs(diffFromCurrent) > 28) {
        bendCents = Math.sign(diffFromCurrent) * Math.min(200, Math.abs(diffFromCurrent) - 28)
      }
    }
    return { midi: this.currentMidi, bendCents, changed: false }
  }
}

/** Expand a single sung root MIDI note into a full playable chord in the active key/scale. */
export function buildVoiceChord(
  rootMidi: number,
  keyPc: number,
  minor: boolean,
  mode: VoiceChordMode,
  voicing: Voicing = 'close',
): { midis: number[]; symbol: string } {
  const rootName = SHARPS[((rootMidi % 12) + 12) % 12]
  if (mode === 'single') return { midis: [rootMidi], symbol: midiName(rootMidi) }
  if (mode === 'power') return { midis: [rootMidi, rootMidi + 7, rootMidi + 12], symbol: `${rootName}5` }

  const diatonic = keyChord(rootMidi, keyPc, minor, mode === 'seventh' || mode === 'ninth')
  let ivs = diatonic?.ivs ?? (minor ? [0, 3, 7] : [0, 4, 7])
  let suffix = diatonic?.label ?? (minor ? 'm' : '')
  if (mode === 'ninth') {
    ivs = [...ivs, 14]
    suffix = suffix.includes('m7') ? 'm9' : suffix.includes('maj7') ? 'maj9' : suffix.includes('7') ? '9' : `${suffix}add9`
  }
  return {
    midis: chordNotes(rootMidi, ivs, voicing),
    symbol: `${rootName}${suffix}`,
  }
}

/** Real-time Vowel Formant Analyzer (OOO / AAA / EEE) from FFT linear magnitude bins -> filter cutoff Hz. */
export function analyzeVowelFromBins(
  magBins: Float32Array,
  sampleRate: number,
): { vowel: VowelShape; openness: number; cutoffHz: number } {
  const binHz = sampleRate / (magBins.length * 2)
  let f1Low = 0   // 220-550 Hz (OOO strong)
  let f1Mid = 0   // 600-1300 Hz (AAA strong)
  let f2High = 0  // 1800-3600 Hz (EEE strong)

  for (let i = 1; i < magBins.length; i++) {
    const f = i * binHz
    if (f > 4000) break
    const e = magBins[i] * magBins[i]
    if (f >= 220 && f < 560) f1Low += e
    else if (f >= 580 && f < 1450) f1Mid += e
    else if (f >= 1750 && f <= 3600) f2High += e
  }
  const sum = f1Low + f1Mid + f2High + 1e-9
  const rLow = f1Low / sum
  const rMid = f1Mid / sum
  const rHigh = f2High / sum

  let vowel: VowelShape = 'aaa'
  if (rHigh >= 0.24 && rHigh >= rMid * 0.7) vowel = 'eee'
  else if (rLow >= 0.58 && rMid < 0.34) vowel = 'ooo'
  else vowel = 'aaa'

  // Continuous openness 0 (dark OOO) -> 0.5 (warm AAA) -> 1.0 (bright EEE)
  const openness = Math.max(0, Math.min(1, rMid * 0.65 + rHigh * 1.45))
  // Exponential filter sweep 440 Hz .. 6000 Hz
  const cutoffHz = Math.round(440 * Math.pow(6000 / 440, openness))
  return { vowel, openness, cutoffHz }
}

// =====================================================================================
// 3. Bridges into KGuitar Beat Maker, Play (Guitar Tab), and Strum Machine
// =====================================================================================

export interface RecordedBeatboxHit {
  voice: Voice
  timeMs: number
  vel: number
}

/** Write a recorded beatboxing take onto a Beat Maker Beat (quantizing onto the 16-step-per-bar grid). */
export function commitBeatboxHitsToBeat(
  baseBeat: Beat,
  hits: RecordedBeatboxHit[],
  bpm: number,
  quantizeSteps: 1 | 2 | 4 = 1,
  replaceDrums = false,
): Beat {
  const nSteps = totalSteps(baseBeat)
  const stepMs = (60000 / Math.max(40, bpm)) / 4
  const byVoice = new Map<Voice, number[]>()

  if (!replaceDrums) {
    for (const r of baseBeat.rows) {
      byVoice.set(r.voice as Voice, [...r.steps.slice(0, nSteps)])
    }
  }

  for (const h of hits) {
    const rawStep = h.timeMs / stepMs
    const snapped = Math.round(rawStep / quantizeSteps) * quantizeSteps
    const idx = ((snapped % nSteps) + nSteps) % nSteps
    let arr = byVoice.get(h.voice)
    if (!arr) {
      arr = new Array(nSteps).fill(0)
      byVoice.set(h.voice, arr)
    }
    arr[idx] = Math.max(arr[idx], Math.min(1, Math.max(0.35, h.vel)))
  }

  const rows: DrumRow[] = []
  const existingOrder = baseBeat.rows.map(r => r.voice as Voice)
  const allVoices = [...new Set([...existingOrder, ...byVoice.keys()])]
  for (const v of allVoices) {
    const steps = byVoice.get(v)
    if (!steps || !steps.some(x => x > 0)) continue
    const prev = baseBeat.rows.find(r => r.voice === v)
    rows.push({
      ...(prev ?? { voice: v }),
      voice: v,
      steps: steps.length === nSteps ? steps : [...steps, ...new Array(Math.max(0, nSteps - steps.length)).fill(0)].slice(0, nSteps),
    })
  }

  return {
    ...baseBeat,
    bpm: Math.round(bpm),
    rows,
  }
}

export interface RecordedVoiceNote {
  midi: number
  startMs: number
  durMs: number
  vel: number
  chordMidis?: number[]
  symbol?: string
  /** Optional vowel wah filter cutoff Hz recorded from mouth shape (OOO <-> AAA <-> EEE) */
  cutoffHz?: number
}

/** Add or update a sung synth/bass/chord melody as a playable Track inside Beat Maker! */
export function commitVoiceTakeToBeat(
  baseBeat: Beat,
  notes: RecordedVoiceNote[],
  opts: {
    instrId: string
    bpm: number
    octaveShift?: number
    chordMode?: VoiceChordMode
    voicing?: Voicing
    keyPc?: number
    minor?: boolean
    replaceSameInst?: boolean
  },
): Beat {
  const nSteps = totalSteps(baseBeat)
  const stepMs = (60000 / Math.max(40, opts.bpm)) / 4
  const shift = (opts.octaveShift ?? 0) * 12
  const pnotes: PNote[] = []

  for (const n of notes) {
    const s = ((Math.round(n.startMs / stepMs) % nSteps) + nSteps) % nSteps
    const l = Math.max(1, Math.min(nSteps - s, Math.round(n.durMs / stepMs) || 2))
    const midis = n.chordMidis?.length
      ? n.chordMidis.map(m => m + shift)
      : opts.chordMode && opts.chordMode !== 'single'
        ? buildVoiceChord(n.midi + shift, opts.keyPc ?? 0, !!opts.minor, opts.chordMode, opts.voicing ?? 'close').midis
        : [n.midi + shift]
    for (const m of midis) {
      pnotes.push({
        s,
        l,
        m: Math.max(28, Math.min(96, m)),
        v: Math.max(0.35, Math.min(1, n.vel)),
        ...(typeof n.cutoffHz === 'number' ? { f: Math.round(n.cutoffHz) } : {}),
      })
    }
  }

  const existingIdx = opts.replaceSameInst !== false
    ? baseBeat.tracks.findIndex(t => t.inst === opts.instrId)
    : -1
  const nextTrack: Track = {
    id: existingIdx >= 0 ? baseBeat.tracks[existingIdx].id : newBeatId(),
    inst: opts.instrId,
    vol: existingIdx >= 0 ? baseBeat.tracks[existingIdx].vol : 0.85,
    space: existingIdx >= 0 ? baseBeat.tracks[existingIdx].space : 0.14,
    notes: pnotes,
  }
  const tracks = existingIdx >= 0
    ? baseBeat.tracks.map((t, i) => (i === existingIdx ? nextTrack : t))
    : [...baseBeat.tracks, nextTrack]

  return { ...baseBeat, bpm: Math.round(opts.bpm), tracks }
}

/** Turn a hummed/sung melody take into a fingered guitar SongDoc ready for KGuitar Play & Game Mode! */
export function voiceMelodyToGuitarSongDoc(
  notes: RecordedVoiceNote[],
  opts: { key: string; scaleLabel: string; bpm: number; tuning: number[]; title?: string },
): SongDoc {
  const beatMs = 60000 / Math.max(40, opts.bpm)
  const tuning = opts.tuning.length ? opts.tuning : [40, 45, 50, 55, 59, 64]
  const lowMidi = tuning[0]
  const highMidi = tuning[tuning.length - 1] + 17

  const pSteps = notes.map(n => {
    let m = Math.round(n.midi)
    while (m < lowMidi) m += 12
    while (m > highMidi) m -= 12
    const dur = Math.max(0.5, Math.min(2, Math.round((n.durMs / beatMs) * 2) / 2))
    return { midis: [m], dur }
  })

  const rawSteps: SongStep[] = []
  if (pSteps.length) {
    try {
      const placed = placeAndFinger(pSteps, { tuning, scale: 648, maxFret: 17 })
      for (let i = 0; i < pSteps.length; i++) {
        const hn = placed.notes[i]?.[0]
        const m = pSteps[i].midis[0]
        if (hn) {
          rawSteps.push({ notes: [{ string: hn.string, fret: hn.fret, midi: m }], dur: pSteps[i].dur })
        } else {
          rawSteps.push({ notes: [{ string: 2, fret: Math.max(0, m - tuning[2]), midi: m }], dur: pSteps[i].dur })
        }
      }
    } catch {
      for (const ps of pSteps) {
        const m = ps.midis[0]
        let bestStr = 0, bestFret = 0, bestScore = Infinity
        for (let s = 0; s < tuning.length; s++) {
          const f = m - tuning[s]
          if (f < 0 || f > 17) continue
          const sc = Math.abs(f - 6)
          if (sc < bestScore) { bestScore = sc; bestStr = s; bestFret = f }
        }
        rawSteps.push({ notes: [{ string: bestStr, fret: bestFret, midi: m }], dur: ps.dur })
      }
    }
  }

  // Group into 4-beat bars
  const bars: SongBar[] = []
  let cur: SongStep[] = []
  let beatAcc = 0
  for (const st of rawSteps) {
    if (beatAcc + st.dur > 4.01 && cur.length) {
      bars.push({ steps: cur })
      cur = []
      beatAcc = 0
    }
    cur.push(st)
    beatAcc += st.dur
  }
  if (cur.length) bars.push({ steps: cur })
  if (!bars.length) bars.push({ steps: [{ notes: [{ string: 3, fret: 2, midi: tuning[3] + 2 }], dur: 1 }] })

  const song: Song = {
    title: opts.title ?? `Hummed Riff (${opts.key} ${opts.scaleLabel})`,
    artist: 'Voice Studio',
    tempo: Math.round(opts.bpm),
    meter: 4,
    tracks: [{ name: 'Guitar', tuning, capo: 0, bars }],
  }

  return {
    id: newSongId(),
    title: song.title,
    artist: 'Voice Studio',
    source: 'lesson',
    inst: 'guitar',
    song,
    updated: Date.now(),
  }
}

/** Turn a sequence of hummed chords into a playable Strum Machine chart. */
export function voiceChordsToStrumChart(
  chords: string[],
  tonic: string,
  minor: boolean,
  bpm: number,
): StrumChart {
  const clean = chords.filter(Boolean)
  const bars = (clean.length ? clean : [minor ? `${tonic}m` : tonic]).slice(0, 16).map((c, i) => ({
    chords: [c],
    ...(i === 0 ? { section: 'Voice Idea' } : {}),
  }))
  while (bars.length < 4) bars.push({ chords: [bars[bars.length % bars.length].chords[0]] })
  return {
    id: `voice-${Date.now().toString(36)}`,
    name: `Hummed Progression (${tonic}${minor ? 'm' : ''})`,
    tonic,
    minor,
    capo: 0,
    bpm: Math.round(bpm),
    style: 'rock',
    bars,
  }
}

export { STEPS_PER_BAR }
