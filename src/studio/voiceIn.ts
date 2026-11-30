// Beatbox it in / Hum a bass line (owner 2026-11-29: "when I make a beat with my mouth I don't understand how to have it
// record and hear me then lay it down in the beat maker"). Pure logic for the guided flow in VoiceInSheet.tsx:
// onsets → drum hits on the grid, a hummed pitch line → bass notes in the key. The sound matching (Boom / Ka / Tss)
// is Gemini's beatbox engine (voiceSynthEngine.ts) and shares its trained voice profile.
import type { Voice } from '../audio/drums'
import { totalSteps, type Beat, type PNote } from './beat'
import { classifyBeatboxHit, extractBeatboxFeature, quantizePitchToScale, type BeatboxFeature, type TrainedTrigger } from './voiceSynthEngine'
import { findLaneTrack, laneTrackId } from './groovebox'

/** the three mouth sounds the flow teaches and listens for */
export const MOUTH: { voice: Voice; say: string; drum: string }[] = [
  { voice: 'kick', say: 'Boom', drum: 'Kick' },
  { voice: 'snare', say: 'Ka', drum: 'Snare' },
  { voice: 'hat', say: 'Tss', drum: 'Hi-hat' },
]
export const TEACH_TIMES = 3
export const mouthOf = (v: Voice) => MOUTH.find(m => m.voice === v) ?? MOUTH[0]
/** Fix a hit: tap it to go Boom → Ka → Tss → gone */
export const nextFix = (v: Voice): Voice | null => (v === 'kick' ? 'snare' : v === 'snare' ? 'hat' : null)

export interface Onset { feat: BeatboxFeature; at: number; peak: number }

/** Finds the start of each mouth sound in analyser frames (same rule as the Voice studio: a jump in loudness over a
 *  quiet floor, at most one every 75 ms); the sound is judged one frame later so its tail tells Tss from Tshhh. */
export class OnsetPicker {
  private prev = 0
  private last = -1
  private pend: { time: Float32Array; mags: Float32Array; at: number; peak: number } | null = null
  floor = 0.012
  sensitivity = 0.6
  feed(time: Float32Array, mags: Float32Array, sr: number, rms: number, at: number): Onset | null {
    let out: Onset | null = null
    if (this.pend && at - this.pend.at >= 0.016) {
      const p = this.pend
      this.pend = null
      out = { feat: extractBeatboxFeature(p.time, p.mags, sr, Math.min(1, rms / Math.max(0.008, p.peak))), at: p.at, peak: p.peak }
    }
    const thresh = Math.max(this.floor * 1.35, 0.024 * (1.45 - this.sensitivity * 0.75))
    if (rms > thresh && rms > this.prev * 1.38 && (this.last < 0 || at - this.last > 0.075)) {
      this.last = at
      this.pend = { time: time.slice(), mags: mags.slice(), at, peak: rms }
    }
    this.prev = rms
    return out
  }
}

export interface MouthHit { voice: Voice; /** seconds from the loop's first beat */ t: number; vel: number }

export const classify = (feat: BeatboxFeature, trained: Partial<Record<Voice, TrainedTrigger>>): Voice =>
  classifyBeatboxHit(feat, MOUTH.map(m => m.voice), trained).voice

/** the grid step of a time in the loop (16ths), wrapped into the loop */
export const stepOfTime = (t: number, bpm: number, nSteps: number) => {
  const s = Math.round(t / (60 / bpm / 4))
  return ((s % nSteps) + nSteps) % nSteps
}

/** Hits snapped to the grid, one per sound per step (the loudest kept), in time order. */
export function snapHits(hits: MouthHit[], bpm: number, nSteps: number): (MouthHit & { step: number })[] {
  const by = new Map<string, MouthHit & { step: number }>()
  for (const h of hits) {
    const step = stepOfTime(h.t, bpm, nSteps)
    const k = `${h.voice}:${step}`
    const was = by.get(k)
    if (!was || was.vel < h.vel) by.set(k, { ...h, step, t: step * (60 / bpm / 4) })
  }
  return [...by.values()].sort((a, b) => a.step - b.step)
}

/** Lay the take into the beat's drum rows: added to what's there, or replacing the drums. */
export function placeBeatbox(b: Beat, hits: { voice: Voice; step: number; vel: number }[], mode: 'add' | 'replace'): Beat {
  const n = totalSteps(b)
  const rows = mode === 'replace' ? b.rows.map(r => ({ ...r, steps: Array(n).fill(0) })) : b.rows.map(r => ({ ...r, steps: [...r.steps] }))
  for (const h of hits) {
    let r = rows.find(x => x.voice === h.voice)
    if (!r) { r = { voice: h.voice, steps: Array(n).fill(0) }; rows.push(r) }
    r.steps[h.step % n] = Math.max(r.steps[h.step % n] ?? 0, Math.min(1, Math.max(0.4, h.vel)))
  }
  return { ...b, rows, layers: mode === 'replace' ? [] : b.layers }
}

// ---- Hum a bass line
export interface PitchFrame { t: number; midi: number | null; level: number }
export interface HumNote { step: number; len: number; midi: number }

/** A hummed line → bass notes: each held pitch becomes a note on the 16th grid, snapped into the key, moved down to bass
 *  range (around E1–E3), short blips (under a 16th) left out. */
export function humToNotes(frames: PitchFrame[], o: { bpm: number; nSteps: number; rootPc: number; minor: boolean }): HumNote[] {
  const stepDur = 60 / o.bpm / 4
  const scale = o.minor ? 'minor' : 'major'
  // runs of the same snapped note
  const runs: { from: number; to: number; midi: number }[] = []
  for (const f of frames) {
    if (f.midi == null || f.level < 0.05) continue
    const q = quantizePitchToScale(f.midi, o.rootPc, scale).midi
    const last = runs[runs.length - 1]
    if (last && last.midi === q && f.t - last.to < stepDur * 0.9) last.to = f.t
    else runs.push({ from: f.t, to: f.t, midi: q })
  }
  const notes: HumNote[] = []
  for (const r of runs) {
    if (r.to - r.from < stepDur * 0.4) continue // a blip, not a note
    const len = Math.max(1, Math.round((r.to - r.from) / stepDur + 0.25))
    const step = Math.round(r.from / stepDur)
    if (step >= o.nSteps) continue
    const prev = notes[notes.length - 1]
    if (prev && prev.step === step) { if (len > prev.len) Object.assign(prev, { len, midi: r.midi }); continue }
    if (prev && prev.step + prev.len > step) prev.len = Math.max(1, step - prev.step)
    notes.push({ step, len: Math.min(len, o.nSteps - step), midi: r.midi })
  }
  if (!notes.length) return notes
  // one octave move for the whole line, so the tune keeps its shape: middle of the line near A1–A2
  const mid = [...notes].map(n => n.midi).sort((a, b) => a - b)[Math.floor(notes.length / 2)]
  let shift = 0
  while (mid + shift > 50) shift -= 12
  while (mid + shift < 33) shift += 12
  return notes.map(n => ({ ...n, midi: Math.max(28, Math.min(64, n.midi + shift)) }))
}

/** a scale step up or down (for "fix a note") */
export function moveInKey(midi: number, dir: 1 | -1, rootPc: number, minor: boolean): number {
  const set = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
  for (let m = midi + dir; Math.abs(m - midi) <= 3; m += dir) if (set.includes(((m - rootPc) % 12 + 12) % 12)) return m
  return midi + dir
}

/** Put the hummed line on the beat maker's Bass lane (this loop's bass notes are replaced). */
export function placeBass(b: Beat, notes: HumNote[], inst: string): Beat {
  const pn: PNote[] = notes.map(n => ({ s: n.step, l: n.len, m: n.midi, v: 0.85 }))
  const tr = findLaneTrack(b, 'bass')
  if (!tr) return { ...b, tracks: [...b.tracks, { id: laneTrackId('bass'), inst, notes: pn, vol: 0.88, space: 0.05 }] }
  return { ...b, tracks: b.tracks.map(x => (x.id === tr.id ? { ...x, notes: pn } : x)) }
}
