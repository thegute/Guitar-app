// Voice Studio Pro FX & Power Packs (all 6 packs):
//   Pack 1: Anti-Glitch & Polish (Room Noise Gate, Voice Register Low/Mid/High/Guitar, Auto Ghost-Cleanup,
//           Groove Tightness slider 0..100%, Multiple Named Beatbox Profiles)
//   Pack 2: OVox / Synth Magic (Voice Arpeggiator Up/Down/Bounce/Random, Chord Rhythm Patterns Pad/Stabs/Offbeat/Pulse/Arp,
//           Breath Swell ENV, Vowel FX Target Wah/Stutter/Drive/Shimmer)
//   Pack 3: Real On-Device Vocoder (Daft Punk 10-band) / Talkbox / 4-Part Bon Iver Choir / Lo-Fi Robot renderer
//   Pack 4: Koala-Style Voice Synth Pad (play your own voice as a keyboard) & Auto Vocal-Chop Pads
//   Pack 5: Drumify (tap/clap/hum ANY rhythm -> full orchestrated Kick/Snare/Hat/Ghost drum groove)
//   Pack 6: Guitar-to-Synth Input Register & Bridge
import type { Voice } from '../audio/drums'
import { audio, masterInput } from '../audio/engine'
import { midiToFreq, SHARPS } from '../theory/notes'
import { newId as newBeatId, totalSteps, type Beat, type DrumRow, type PNote, type Track } from './beat'
import { detectRoot, sliceAtOnsets, trimSilence, USER_PADS, type PadDef, type PadId } from './pads'
import { saveSample } from './padSamples'
import { chordNotes, keyChord, type Voicing } from './sounds'
import {
  buildVoiceChord,
  type RecordedBeatboxHit,
  type RecordedVoiceNote,
  type TrainedTrigger,
  type VoiceChordMode,
} from './voiceSynthEngine'

// =====================================================================================
// Pack 1: Anti-Glitch, Voice Register, Groove Tightness & Named Voice Profiles
// =====================================================================================
export type VoiceRegister = 'low' | 'mid' | 'high' | 'guitar'
export type InputSource = 'voice' | 'guitar'

export const REGISTER_RANGE: Record<VoiceRegister, [number, number]> = {
  low: [38, 67],    // D2 – G4 (baritone / bass voice)
  mid: [45, 76],    // A2 – E5 (standard voice)
  high: [55, 88],   // G3 – E6 (tenor / alto / soprano / whistle)
  guitar: [40, 86], // E2 – D6 (guitar standard range)
}

/** Keep detected pitch inside the chosen vocal/guitar register (folds octave jumps cleanly). */
export function fitMidiToRegister(midi: number, reg: VoiceRegister): number {
  const [lo, hi] = REGISTER_RANGE[reg]
  let m = midi
  while (m < lo) m += 12
  while (m > hi) m -= 12
  return m
}

/** Strip stray breath pops, room-noise glitches, and accidental <65ms double-triggers from beatbox hits. */
export function cleanBeatboxHits(
  hits: RecordedBeatboxHit[],
  opts: { minGapMs?: number; minVel?: number } = {},
): RecordedBeatboxHit[] {
  const minGap = opts.minGapMs ?? 65
  const minVel = opts.minVel ?? 0.36
  const sorted = [...hits].sort((a, b) => a.timeMs - b.timeMs)
  const out: RecordedBeatboxHit[] = []
  for (const h of sorted) {
    if (h.vel < minVel) continue
    const prev = out[out.length - 1]
    if (prev && h.timeMs - prev.timeMs < minGap) {
      if (h.vel > prev.vel) out[out.length - 1] = h
      continue
    }
    out.push({ ...h })
  }
  return out
}

/** Strip <55ms vocal pitch glitches and merge adjacent micro-splits of the same note. */
export function cleanVoiceNotes(
  notes: RecordedVoiceNote[],
  opts: { minDurMs?: number; mergeGapMs?: number } = {},
): RecordedVoiceNote[] {
  const minDur = opts.minDurMs ?? 55
  const mergeGap = opts.mergeGapMs ?? 45
  const sorted = [...notes].filter(n => n.durMs >= minDur).sort((a, b) => a.startMs - b.startMs)
  const out: RecordedVoiceNote[] = []
  for (const n of sorted) {
    const prev = out[out.length - 1]
    if (prev && prev.midi === n.midi && n.startMs - (prev.startMs + prev.durMs) <= mergeGap) {
      prev.durMs = Math.max(prev.durMs, n.startMs + n.durMs - prev.startMs)
      prev.vel = Math.max(prev.vel, n.vel)
      continue
    }
    out.push({ ...n })
  }
  return out
}

/**
 * Blend raw beatbox hit timing partway toward the nearest grid step!
 * tightness = 0 -> raw human timing; 0.6 -> natural pocket; 1.0 -> locked 100% to grid.
 */
export function applyGrooveTightness(
  hits: RecordedBeatboxHit[],
  bpm: number,
  tightness: number,
  quantizeSteps: 1 | 2 | 4 = 1,
): RecordedBeatboxHit[] {
  const stepMs = (60000 / Math.max(40, bpm)) / 4
  const qMs = stepMs * quantizeSteps
  const t = Math.max(0, Math.min(1, tightness))
  return hits.map(h => {
    const snapped = Math.round(h.timeMs / qMs) * qMs
    const blended = h.timeMs + (snapped - h.timeMs) * t
    return { ...h, timeMs: Math.max(0, blended) }
  })
}

export interface NamedVoiceProfile {
  id: string
  name: string
  triggers: Partial<Record<Voice, TrainedTrigger>>
  sensitivity: number
  roomFloor: number
  updatedAt: number
}

const PROFILES_KEY = 'kg:voiceStudioProfiles'

export function loadNamedProfiles(): NamedVoiceProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as NamedVoiceProfile[]
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch { /* ignore */ }
  return [
    { id: 'default', name: 'Default Beatbox', triggers: {}, sensitivity: 0.6, roomFloor: 0.012, updatedAt: 0 },
  ]
}

export function saveNamedProfiles(list: NamedVoiceProfile[]) {
  try { localStorage.setItem(PROFILES_KEY, JSON.stringify(list.slice(0, 12))) } catch { /* full */ }
}

// =====================================================================================
// Pack 2: OVox / Synth Magic (Voice Arpeggiator, Chord Rhythms, Vowel FX Target, ENV)
// =====================================================================================
export type ArpMode = 'off' | 'up' | 'down' | 'bounce' | 'random'
export type ArpRate = '8th' | '16th'
export type ChordRhythm = 'pad' | 'stabs' | 'offbeat' | 'pulse' | 'arp'
export type VowelFxTarget = 'wah' | 'stutter' | 'drive' | 'shimmer'

/** Expand recorded voice notes into Beat Maker PNote[] supporting Arp, Chord Rhythms & Vowel FX Targets! */
export function buildAdvancedVoiceTrack(
  baseBeat: Beat,
  notes: RecordedVoiceNote[],
  opts: {
    instrId: string
    bpm: number
    octaveShift?: number
    chordMode: VoiceChordMode
    voicing: Voicing
    chordRhythm: ChordRhythm
    arpMode: ArpMode
    arpRate: ArpRate
    vowelTarget: VowelFxTarget
    vowelOn: boolean
    keyPc: number
    minor: boolean
    replaceSameInst?: boolean
  },
): Beat {
  const nSteps = totalSteps(baseBeat)
  const stepMs = (60000 / Math.max(40, opts.bpm)) / 4
  const shift = (opts.octaveShift ?? 0) * 12
  const cleaned = cleanVoiceNotes(notes)
  const pnotes: PNote[] = []

  const arpStepLen = opts.arpRate === '16th' ? 1 : 2

  for (let ni = 0; ni < cleaned.length; ni++) {
    const n = cleaned[ni]
    const startStep = ((Math.round(n.startMs / stepMs) % nSteps) + nSteps) % nSteps
    const totalLen = Math.max(1, Math.min(nSteps - startStep, Math.round(n.durMs / stepMs) || 2))
    const baseMidi = n.midi + shift
    const chord = opts.chordMode === 'single'
      ? { midis: [baseMidi], symbol: '' }
      : buildVoiceChord(baseMidi, opts.keyPc, opts.minor, opts.chordMode, opts.voicing)
    const chordMidis = chord.midis.map(m => Math.max(28, Math.min(96, m)))

    // Vowel brightness 0..1 from recorded cutoffHz (440..6000)
    const cutoff = typeof n.cutoffHz === 'number' ? n.cutoffHz : 2000
    const bright = Math.max(0, Math.min(1, (cutoff - 440) / 5560))
    const velBase = opts.vowelOn && opts.vowelTarget === 'drive'
      ? Math.min(1, n.vel * (0.85 + bright * 0.35))
      : Math.max(0.35, Math.min(1, n.vel))
    const noteFilter = opts.vowelOn && (opts.vowelTarget === 'wah' || opts.vowelTarget === 'drive')
      ? Math.round(opts.vowelTarget === 'drive' ? Math.max(1200, cutoff) : cutoff)
      : undefined

    // 1. Voice Arpeggiator (or Chord Rhythm === 'arp')
    if (opts.arpMode !== 'off' || opts.chordRhythm === 'arp') {
      const pool = chordMidis.length >= 2
        ? [...chordMidis, Math.min(96, chordMidis[0] + 12)]
        : [baseMidi, Math.min(96, baseMidi + (opts.minor ? 3 : 4)), Math.min(96, baseMidi + 7), Math.min(96, baseMidi + 12)]
      const seq = opts.arpMode === 'down'
        ? [...pool].reverse()
        : opts.arpMode === 'bounce'
          ? [...pool, ...pool.slice(1, -1).reverse()]
          : pool
      const count = Math.max(1, Math.floor(totalLen / arpStepLen))
      for (let k = 0; k < count; k++) {
        const s = (startStep + k * arpStepLen) % nSteps
        const pickIdx = opts.arpMode === 'random' ? ((ni * 7 + k * 3) % seq.length) : (k % seq.length)
        const m = Math.max(28, Math.min(96, seq[pickIdx]))
        pnotes.push({ s, l: arpStepLen, m, v: velBase, ...(noteFilter ? { f: noteFilter } : {}) })
      }
      continue
    }

    // 2. Vowel Stutter Gate (bright EEE triggers rhythmic 16th stutters!)
    if (opts.vowelOn && opts.vowelTarget === 'stutter' && bright >= 0.45 && totalLen >= 2) {
      for (let k = 0; k < totalLen; k += 2) {
        const s = (startStep + k) % nSteps
        for (const m of chordMidis) {
          pnotes.push({ s, l: 1, m, v: velBase })
        }
      }
      continue
    }

    // 3. Chord Rhythm Patterns (Stabs / Offbeat / Pulse / Pad)
    const addChordAt = (s: number, l: number, v: number) => {
      for (const m of chordMidis) {
        pnotes.push({ s: s % nSteps, l: Math.max(1, l), m, v, ...(noteFilter ? { f: noteFilter } : {}) })
      }
      // Vowel Shimmer: adds glowing upper octave when mouth opens toward EEE!
      if (opts.vowelOn && opts.vowelTarget === 'shimmer' && bright >= 0.5) {
        pnotes.push({ s: s % nSteps, l: Math.max(1, l), m: Math.min(96, chordMidis[chordMidis.length - 1] + 12), v: v * 0.72 })
      }
    }

    if (opts.chordRhythm === 'stabs' && totalLen >= 3) {
      addChordAt(startStep, 2, velBase)
      if (totalLen >= 4) addChordAt(startStep + 3, 1, velBase * 0.85)
      if (totalLen >= 7) addChordAt(startStep + 6, 2, velBase * 0.9)
    } else if (opts.chordRhythm === 'offbeat' && totalLen >= 4) {
      for (let k = 2; k < totalLen; k += 4) addChordAt(startStep + k, 2, velBase * 0.92)
    } else if (opts.chordRhythm === 'pulse' && totalLen >= 2) {
      for (let k = 0; k < totalLen; k += 2) addChordAt(startStep + k, 1, k === 0 ? velBase : velBase * 0.78)
    } else {
      addChordAt(startStep, totalLen, velBase)
    }
  }

  const existingIdx = opts.replaceSameInst !== false
    ? baseBeat.tracks.findIndex(t => t.inst === opts.instrId)
    : -1
  const nextTrack: Track = {
    id: existingIdx >= 0 ? baseBeat.tracks[existingIdx].id : newBeatId(),
    inst: opts.instrId,
    vol: existingIdx >= 0 ? baseBeat.tracks[existingIdx].vol : 0.85,
    space: existingIdx >= 0 ? baseBeat.tracks[existingIdx].space : (opts.vowelTarget === 'shimmer' ? 0.35 : 0.16),
    notes: pnotes,
  }
  const tracks = existingIdx >= 0
    ? baseBeat.tracks.map((t, i) => (i === existingIdx ? nextTrack : t))
    : [...baseBeat.tracks, nextTrack]

  return { ...baseBeat, bpm: Math.round(opts.bpm), tracks }
}

// =====================================================================================
// Pack 3: Real On-Device Vocoder / Talkbox / 4-Part Bon Iver Choir / Lo-Fi Robot DSP
// =====================================================================================
export type VocoderPreset = 'vocoder' | 'talkbox' | 'choir' | 'robot'

/** Resample mono audio by pitch ratio (e.g., 1.2599 = +4 semitones) with linear interpolation + fade. */
export function pitchShiftMono(src: Float32Array, semis: number): Float32Array {
  const ratio = Math.pow(2, semis / 12)
  const out = new Float32Array(src.length)
  // Simple overlap-add granular time-preserving pitch shift (40ms Hann grains) so chord harmonies stay in sync!
  const grain = 1800
  const hopOut = 450
  const n = src.length
  const win = new Float32Array(grain)
  for (let i = 0; i < grain; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (grain - 1))

  const norm = new Float32Array(n)
  for (let pos = 0; pos + grain < n; pos += hopOut) {
    for (let i = 0; i < grain; i++) {
      const readIdx = pos + i * ratio
      const idx0 = Math.floor(readIdx)
      if (idx0 >= 0 && idx0 + 1 < n) {
        const frac = readIdx - idx0
        const sample = src[idx0] * (1 - frac) + src[idx0 + 1] * frac
        out[pos + i] += sample * win[i]
        norm[pos + i] += win[i]
      }
    }
  }
  for (let i = 0; i < n; i++) {
    if (norm[i] > 0.01) out[i] /= norm[i]
  }
  return out
}

/** 2-pole biquad bandpass filter in pure JS for deterministic, instant, zero-latency 10-band Vocoder! */
function runBandpass(input: Float32Array, sr: number, freq: number, q: number): Float32Array {
  const out = new Float32Array(input.length)
  const w0 = (2 * Math.PI * Math.min(sr * 0.45, Math.max(40, freq))) / sr
  const alpha = Math.sin(w0) / (2 * q)
  const cosw = Math.cos(w0)
  const b0 = alpha
  const b2 = -alpha
  const a0 = 1 + alpha
  const a1 = -2 * cosw
  const a2 = 1 - alpha
  const nb0 = b0 / a0, nb2 = b2 / a0, na1 = a1 / a0, na2 = a2 / a0

  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i]
    const y0 = nb0 * x0 + nb2 * x2 - na1 * y1 - na2 * y2
    out[i] = y0
    x2 = x1; x1 = x0; y2 = y1; y1 = y0
  }
  return out
}

/** Render a recorded vocal phrase through Vocoder, Talkbox, 4-Part Choir, or Lo-Fi Robot! */
export function renderVocalEffect(
  rawMono: Float32Array,
  sr: number,
  preset: VocoderPreset,
  opts: { rootPc: number; minor: boolean; wet?: number },
): Float32Array {
  const n = rawMono.length
  if (!n) return new Float32Array(0)
  const wet = Math.max(0, Math.min(1, opts.wet ?? 0.88))
  const out = new Float32Array(n)

  const rootMidi = 48 + (((opts.rootPc % 12) + 12) % 12) // C3..B3
  const chord = keyChord(rootMidi, opts.rootPc, opts.minor, true)
  const ivs = chord?.ivs ?? (opts.minor ? [0, 3, 7, 10] : [0, 4, 7, 11])
  const carrierMidis = chordNotes(rootMidi, ivs, 'open')

  if (preset === 'vocoder' || preset === 'talkbox') {
    // Build rich harmonically dense sawtooth/pulse chord carrier
    const carrier = new Float32Array(n)
    const freqs = preset === 'talkbox'
      ? [midiToFreq(rootMidi), midiToFreq(rootMidi + 12), midiToFreq(rootMidi + 7)]
      : carrierMidis.map(m => midiToFreq(m))
    const phases = new Float32Array(freqs.length)
    const incs = freqs.map(f => f / sr)
    for (let i = 0; i < n; i++) {
      let s = 0
      for (let k = 0; k < freqs.length; k++) {
        phases[k] = (phases[k] + incs[k]) % 1
        // Band-rich saw wave
        s += (phases[k] * 2 - 1)
      }
      const norm = s / freqs.length
      carrier[i] = preset === 'talkbox' ? Math.tanh(norm * 2.6) : norm
    }

    // 10-band vocoder filterbank (160 Hz .. 5200 Hz)
    const bands = preset === 'talkbox'
      ? [260, 420, 680, 1050, 1550, 2200, 3100, 4400]
      : [160, 250, 390, 600, 920, 1400, 2100, 3100, 4200, 5400]
    const q = preset === 'talkbox' ? 4.2 : 3.2
    const rel = Math.exp(-1 / (sr * 0.018))
    const att = Math.exp(-1 / (sr * 0.004))

    for (const f of bands) {
      const modBand = runBandpass(rawMono, sr, f, q)
      const carBand = runBandpass(carrier, sr, f, q)
      let env = 0
      for (let i = 0; i < n; i++) {
        const rect = Math.abs(modBand[i])
        env = rect > env ? att * env + (1 - att) * rect : rel * env + (1 - rel) * rect
        out[i] += carBand[i] * env * 6.5
      }
    }
  } else if (preset === 'choir') {
    // 4-part Bon Iver / Imogen Heap diatonic vocal choir (Root, 3rd, 5th, +12ve)
    const third = opts.minor ? 3 : 4
    const v1 = rawMono
    const v2 = pitchShiftMono(rawMono, third)
    const v3 = pitchShiftMono(rawMono, 7)
    const v4 = pitchShiftMono(rawMono, -12)
    // Add subtle chorus delay (18ms) + soft hall tail
    const delay1 = Math.floor(sr * 0.018)
    const delay2 = Math.floor(sr * 0.031)
    for (let i = 0; i < n; i++) {
      const d1 = i >= delay1 ? v2[i - delay1] : 0
      const d2 = i >= delay2 ? v3[i - delay2] : 0
      out[i] = v1[i] * 0.48 + d1 * 0.34 + d2 * 0.32 + v4[i] * 0.24
    }
  } else {
    // Lo-Fi Radio Robot: ring-modulated carrier + crisp bandpass telephone/radio character
    const modFreq = midiToFreq(rootMidi)
    const rawBand = runBandpass(rawMono, sr, 1350, 1.4)
    for (let i = 0; i < n; i++) {
      const ring = Math.sin((2 * Math.PI * modFreq * i) / sr)
      const crushed = Math.round((rawBand[i] * (0.45 + 0.55 * ring)) * 24) / 24
      out[i] = Math.tanh(crushed * 2.2)
    }
  }

  // Normalize wet output gently and mix dry + wet
  let peak = 0
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]))
  const gain = peak > 0.001 ? Math.min(2.2, 0.85 / peak) : 1
  for (let i = 0; i < n; i++) {
    out[i] = Math.max(-0.98, Math.min(0.98, rawMono[i] * (1 - wet) + out[i] * gain * wet))
  }
  return out
}

// =====================================================================================
// Pack 4: Koala-Style Voice Synth Pad & Auto Vocal-Chop Sampler
// =====================================================================================
export interface VoicePadSample {
  data: Float32Array
  sr: number
  rootMidi: number
  label: string
}

export interface VocalChopSlice {
  id: string
  label: string
  data: Float32Array
  sr: number
  startSec: number
  endSec: number
}

/** Trim & smooth a single sung note into a playable Voice Synth Pad with detected root pitch! */
export function buildVoiceSynthPad(rawMono: Float32Array, sr: number, fallbackMidi = 60): VoicePadSample {
  const { start, end } = trimSilence(rawMono, sr, 0.05)
  const s0 = Math.max(0, Math.floor(start * sr))
  const s1 = Math.min(rawMono.length, Math.max(s0 + Math.floor(sr * 0.15), Math.floor(end * sr)))
  const slice = rawMono.slice(s0, s1)
  // Smooth 18ms fade-in & 45ms fade-out so playing chords never clicks
  const fi = Math.min(Math.floor(sr * 0.018), Math.floor(slice.length / 4))
  const fo = Math.min(Math.floor(sr * 0.045), Math.floor(slice.length / 3))
  for (let i = 0; i < fi; i++) slice[i] *= i / Math.max(1, fi)
  for (let i = 0; i < fo; i++) slice[slice.length - 1 - i] *= i / Math.max(1, fo)

  let peak = 0
  for (let i = 0; i < slice.length; i++) peak = Math.max(peak, Math.abs(slice[i]))
  if (peak > 0.002) {
    const g = 0.88 / peak
    for (let i = 0; i < slice.length; i++) slice[i] *= g
  }
  const rootMidi = detectRoot(slice, sr) ?? fallbackMidi
  return { data: slice, sr, rootMidi, label: `Voice Pad (${SHARPS[((rootMidi % 12) + 12) % 12]})` }
}

/** Auto-slice a sung vocal phrase into 4–8 playable Koala-style Vocal Chop pads! */
export function buildVocalChopPads(rawMono: Float32Array, sr: number, maxChops = 6): VocalChopSlice[] {
  const rawSlices = sliceAtOnsets(rawMono, sr, maxChops, 0.12)
  const out: VocalChopSlice[] = []
  const slices = rawSlices.length >= 2
    ? rawSlices
    : (() => {
        // Fallback: split trimmed audio into 4 equal musical chops
        const { start, end } = trimSilence(rawMono, sr, 0.05)
        const dur = Math.max(0.4, end - start)
        const step = dur / 4
        return Array.from({ length: 4 }, (_, i) => ({ start: start + i * step, end: start + (i + 1) * step }))
      })()

  slices.slice(0, maxChops).forEach((sl, idx) => {
    const a = Math.max(0, Math.floor(sl.start * sr))
    const b = Math.min(rawMono.length, Math.max(a + Math.floor(sr * 0.08), Math.floor(sl.end * sr)))
    const buf = rawMono.slice(a, b)
    const fade = Math.min(Math.floor(sr * 0.012), Math.floor(buf.length / 4))
    for (let i = 0; i < fade; i++) {
      buf[i] *= i / Math.max(1, fade)
      buf[buf.length - 1 - i] *= i / Math.max(1, fade)
    }
    let pk = 0
    for (let i = 0; i < buf.length; i++) pk = Math.max(pk, Math.abs(buf[i]))
    if (pk > 0.002) {
      const g = 0.88 / pk
      for (let i = 0; i < buf.length; i++) buf[i] *= g
    }
    out.push({
      id: `chop-${idx + 1}`,
      label: `Chop ${idx + 1}`,
      data: buf,
      sr,
      startSec: sl.start,
      endSec: sl.end,
    })
  })
  return out
}

/** Play a Float32Array sample buffer at a given pitch shift (semitones) immediately through KGuitar audio! */
export function playFloatSample(data: Float32Array, sr: number, semis = 0, vel = 0.9) {
  if (!data.length) return
  const ctx = audio()
  if (ctx.state === 'suspended') void ctx.resume()
  const ab = ctx.createBuffer(1, data.length, sr)
  ab.getChannelData(0).set(data)
  const src = ctx.createBufferSource()
  src.buffer = ab
  src.playbackRate.value = Math.pow(2, semis / 12)
  const g = ctx.createGain()
  g.gain.value = Math.max(0.1, Math.min(1, vel))
  src.connect(g).connect(masterInput())
  src.start()
}

/** Save one or more rendered vocal samples/chops onto Beat Maker user pads (u1..u32) so they work in Beat Studio! */
export async function saveVocalSamplesToBeatPads(
  baseBeat: Beat,
  items: { data: Float32Array; sr: number; label: string; rootMidi?: number; mode?: PadDef['mode'] }[],
): Promise<{ beat: Beat; padIds: PadId[] }> {
  const pads: Partial<Record<PadId, PadDef>> = { ...(baseBeat.pads ?? {}) }
  const assigned: PadId[] = []
  let cursor = 0

  for (const item of items) {
    while (cursor < USER_PADS.length && pads[USER_PADS[cursor]]?.sample) cursor++
    const padId = USER_PADS[cursor < USER_PADS.length ? cursor : assigned.length % USER_PADS.length]
    cursor++
    const sampleId = `vs-${Date.now().toString(36)}-${assigned.length}`
    await saveSample(sampleId, item.data, item.sr)
    pads[padId] = {
      src: 'rec',
      sample: sampleId,
      name: item.label,
      mode: item.mode ?? 'oneshot',
      start: 0,
      end: item.data.length / item.sr,
      ...(typeof item.rootMidi === 'number' ? { root: item.rootMidi } : {}),
    }
    assigned.push(padId)
  }

  return { beat: { ...baseBeat, pads }, padIds: assigned }
}

// =====================================================================================
// Pack 5: Drumify (Tap / Clap / Hum ANY Rhythm -> Full Orchestrated Drum Groove!)
// =====================================================================================
export type DrumifyStyle = 'rock' | 'hiphop' | 'funk' | 'lofi' | 'house'

export interface RhythmOnset {
  timeMs: number
  vel: number
}

/** Turn ANY tapped, clapped, or hummed rhythm into a musical Kick + Snare + Hat + Ghost groove! */
export function drumifyOnsetsToBeat(
  baseBeat: Beat,
  onsets: RhythmOnset[],
  bpm: number,
  style: DrumifyStyle,
  replaceDrums = true,
): Beat {
  const nSteps = totalSteps(baseBeat)
  const stepMs = (60000 / Math.max(40, bpm)) / 4
  const kick = new Array<number>(nSteps).fill(0)
  const snare = new Array<number>(nSteps).fill(0)
  const hat = new Array<number>(nSteps).fill(0)
  const open = new Array<number>(nSteps).fill(0)

  // Map each user rhythm onset to the most musical drum piece for its beat position!
  for (const o of onsets) {
    const idx = ((Math.round(o.timeMs / stepMs) % nSteps) + nSteps) % nSteps
    const posInBar = idx % 16
    const v = Math.max(0.45, Math.min(1, o.vel))
    if (posInBar === 4 || posInBar === 12) {
      // Backbeats 2 & 4 -> Snare!
      snare[idx] = Math.max(snare[idx], v)
    } else if (posInBar === 0 || posInBar === 8 || posInBar === 6 || posInBar === 10) {
      // Downbeats & syncopated anchors -> Kick!
      kick[idx] = Math.max(kick[idx], v)
    } else if (v >= 0.72) {
      kick[idx] = Math.max(kick[idx], v * 0.9)
    } else {
      // Light offbeat taps -> funky ghost snares or crisp hats!
      if (style === 'funk' || style === 'lofi') snare[idx] = Math.max(snare[idx], 0.36)
      hat[idx] = Math.max(hat[idx], v * 0.75)
    }
  }

  // Ensure a solid groove anchor & style-appropriate hi-hat bed around the user's rhythm
  for (let bar = 0; bar < baseBeat.bars; bar++) {
    const off = bar * 16
    if (kick[off] === 0 && style !== 'hiphop') kick[off] = 0.85
    if (snare[off + 4] === 0) snare[off + 4] = style === 'house' ? 0.75 : 0.88
    if (snare[off + 12] === 0) snare[off + 12] = 0.9

    if (style === 'house') {
      for (const s of [0, 4, 8, 12]) kick[off + s] = Math.max(kick[off + s], 0.92)
      for (const s of [2, 6, 10, 14]) open[off + s] = 0.65
    } else if (style === 'hiphop') {
      for (let s = 0; s < 16; s += 2) hat[off + s] = Math.max(hat[off + s], s % 4 === 0 ? 0.68 : 0.48)
      open[off + 14] = Math.max(open[off + 14], 0.58)
    } else if (style === 'funk') {
      for (let s = 0; s < 16; s++) hat[off + s] = Math.max(hat[off + s], s % 4 === 0 ? 0.72 : s % 2 === 0 ? 0.5 : 0.34)
      open[off + 14] = Math.max(open[off + 14], 0.62)
    } else if (style === 'lofi') {
      for (let s = 0; s < 16; s += 2) hat[off + s] = Math.max(hat[off + s], s % 4 === 0 ? 0.56 : 0.38)
    } else {
      // Rock
      for (let s = 0; s < 16; s += 2) hat[off + s] = Math.max(hat[off + s], s % 4 === 0 ? 0.75 : 0.55)
      open[off + 14] = Math.max(open[off + 14], 0.6)
    }
  }

  const newRows: DrumRow[] = [
    { voice: 'kick', steps: kick },
    { voice: 'snare', steps: snare },
    { voice: 'hat', steps: hat },
  ]
  if (open.some(x => x > 0)) newRows.push({ voice: 'open', steps: open })

  const rows = replaceDrums
    ? newRows
    : [...baseBeat.rows.filter(r => !['kick', 'snare', 'hat', 'open'].includes(r.voice)), ...newRows]

  return {
    ...baseBeat,
    bpm: Math.round(bpm),
    swing: style === 'lofi' ? 0.2 : style === 'funk' ? 0.14 : baseBeat.swing,
    rows,
  }
}
