// Universal Live Audio -> 3D Ghost Hand Bus:
// Any playable feature in KGuitar (Beat Maker playback, Lesson audio examples, Fills Workshop,
// Must-Know Licks, Lick Chainer, Call & Response, Ear Training, Fretboard taps, Circle chords,
// Speed Builder Lab, Voice Studio, Sing vocal melodies) emits its sounded MIDI notes here.
// When the Floating 3D Hand Coach is open, it follows along automatically in real time —
// coalescing simultaneous notes into chords and mapping melodies smoothly into your chosen neck zone.
import { useEffect, useState } from 'react'
import { FLATS, SHARPS, midiName } from '../theory/notes'
import { singleStepToLiveHand, type LiveHandData } from './voicingHand'
import { audio } from '../audio/engine'

export type LiveAudioSource = 'guitar' | 'chord' | 'bass' | 'keys' | 'synth' | 'vocal'

export interface LiveAudioEvent {
  id: number
  at: number
  midis: number[]
  stringHint?: number
  chordSymbol?: string
  source: LiveAudioSource
}

const CHORD_TEMPLATES: { suffix: string; ivs: number[] }[] = [
  { suffix: '', ivs: [0, 4, 7] },
  { suffix: 'm', ivs: [0, 3, 7] },
  { suffix: '7', ivs: [0, 4, 7, 10] },
  { suffix: 'maj7', ivs: [0, 4, 7, 11] },
  { suffix: 'm7', ivs: [0, 3, 7, 10] },
  { suffix: 'sus4', ivs: [0, 5, 7] },
  { suffix: 'sus2', ivs: [0, 2, 7] },
  { suffix: 'dim', ivs: [0, 3, 6] },
  { suffix: 'aug', ivs: [0, 4, 8] },
  { suffix: '6', ivs: [0, 4, 7, 9] },
  { suffix: 'm6', ivs: [0, 3, 7, 9] },
  { suffix: 'add9', ivs: [0, 2, 4, 7] },
]

/** Recognize a standard guitar chord symbol from a set of simultaneously played MIDI notes. */
export function recognizeChordSymbol(midis: number[], flats = false): string | undefined {
  if (midis.length < 2) return undefined
  const sorted = [...new Set(midis.map(m => Math.round(m)))].sort((a, b) => a - b)
  const pcs = [...new Set(sorted.map(m => ((m % 12) + 12) % 12))]
  const names = flats ? FLATS : SHARPS

  // Power chord (root + fifth, optional octave)
  if (pcs.length === 2) {
    const bassPc = ((sorted[0] % 12) + 12) % 12
    const otherPc = pcs.find(p => p !== bassPc)!
    if ((otherPc - bassPc + 12) % 12 === 7) return `${names[bassPc]}5`
    return undefined
  }
  if (pcs.length < 3 || pcs.length > 5) return undefined

  const bassPc = ((sorted[0] % 12) + 12) % 12
  const pcSet = new Set(pcs)
  let best: { symbol: string; score: number } | null = null

  // Prefer the lowest sounding note as root, then check inversions
  const rootOrder = [bassPc, ...pcs.filter(p => p !== bassPc)]
  for (const root of rootOrder) {
    for (const tpl of CHORD_TEMPLATES) {
      if (tpl.ivs.length !== pcs.length) continue
      const match = tpl.ivs.every(iv => pcSet.has((root + iv) % 12))
      if (!match) continue
      const score = (root === bassPc ? 10 : 0) + (tpl.suffix === '' || tpl.suffix === 'm' ? 3 : 1)
      if (!best || score > best.score) {
        best = { symbol: `${names[root]}${tpl.suffix}`, score }
      }
    }
  }
  return best?.symbol
}

/** Map 1–4 sounded MIDI notes onto the guitar neck near `anchorFret` (or on `stringHint` if provided). */
export function mapMidisToGuitarLiveHand(
  midis: number[],
  tuning: number[],
  anchorFret: number,
  flats = false,
  stringHint?: number,
): { liveHand: LiveHandData; fret: number; label: string } | null {
  if (!midis.length || !tuning.length) return null
  const loStr = tuning[0]
  const hiStr = tuning[tuning.length - 1] + 20
  const normMidi = (raw: number) => {
    let m = Math.round(raw)
    while (m < loStr && m + 12 <= hiStr) m += 12
    while (m > hiStr && m - 12 >= loStr) m -= 12
    return m
  }

  const unique = [...new Set(midis.map(normMidi))].sort((a, b) => a - b).slice(0, Math.min(4, tuning.length))
  const usedStrings = new Set<number>()
  const placed: { string: number; fret: number; midi: number }[] = []

  for (let idx = 0; idx < unique.length; idx++) {
    const m = unique[idx]
    // Honor explicit guitar string hint when playing a single note from a tab/exercise
    if (idx === 0 && typeof stringHint === 'number' && stringHint >= 0 && stringHint < tuning.length) {
      const f = m - tuning[stringHint]
      if (f >= 0 && f <= 20) {
        usedStrings.add(stringHint)
        placed.push({ string: stringHint, fret: f, midi: m })
        continue
      }
    }
    let best: { string: number; fret: number; cost: number } | null = null
    for (let s = 0; s < tuning.length; s++) {
      if (usedStrings.has(s)) continue
      const f = m - tuning[s]
      if (f < 0 || f > 20) continue
      const dist = Math.abs(f - anchorFret)
      const openBonus = f === 0 && anchorFret <= 4 ? -1.2 : 0
      const highPenalty = f > 15 ? (f - 15) * 1.5 : 0
      const cost = dist + openBonus + highPenalty + (placed.length ? Math.abs(f - placed[0].fret) * 0.6 : 0)
      if (!best || cost < best.cost) best = { string: s, fret: f, cost }
    }
    if (best) {
      usedStrings.add(best.string)
      placed.push({ string: best.string, fret: best.fret, midi: m })
    }
  }
  if (!placed.length) return null

  const fretted = placed.filter(p => p.fret > 0).map(p => p.fret)
  const minF = fretted.length ? Math.min(...fretted) : 0
  const label = placed.length === 1
    ? `${midiName(placed[0].midi, flats).replace(/\d+$/, '')}${placed[0].fret > 0 ? ` · Fr ${placed[0].fret}` : ' · Open'}`
    : placed.map(p => midiName(p.midi, flats).replace(/\d+$/, '')).join(' + ')

  const mappedNotes = placed.map(p => ({ string: p.string, fret: p.fret }))
  const liveHand = singleStepToLiveHand({
    label,
    boxNotes: mappedNotes,
    active: mappedNotes,
    nStr: tuning.length,
    cue: placed.length === 1
      ? (placed[0].fret === 0 ? `Open string · ${label}` : `Press fret ${placed[0].fret} (${midiName(placed[0].midi, flats)})`)
      : `Hold ${placed.length} notes (${label})`,
  })
  return { liveHand, fret: minF, label }
}

// ---------- Scheduled real-time event bus (O(1) no-op when no Hand Coach is listening) ----------
let nextId = 1
let latest: LiveAudioEvent | null = null
const listeners = new Set<() => void>()

interface Bucket {
  dueMs: number
  midis: number[]
  stringHint?: number
  source: LiveAudioSource
  flats?: boolean
  timer: ReturnType<typeof setTimeout>
}
const pending: Bucket[] = []

function emitLatest(ev: LiveAudioEvent) {
  latest = ev
  listeners.forEach(fn => fn())
}

function nowAudioSec(): number {
  try {
    return audio().currentTime
  } catch {
    return 0
  }
}

/**
 * Notify the live 3D Hand Coach that MIDI note(s) will sound at WebAudio time `whenSec`.
 * Short-circuits immediately if no Hand Coach subscriber is mounted.
 */
export function notifyLiveAudioNotes(
  whenSec: number,
  midis: number[],
  opts: { string?: number; source?: LiveAudioSource; flats?: boolean } = {},
) {
  if (!listeners.size || !midis.length) return
  const valid = midis.filter(m => Number.isFinite(m) && m >= 24 && m <= 108)
  if (!valid.length) return

  const aNow = nowAudioSec()
  const delayMs = whenSec > 0 && aNow > 0 ? Math.max(0, Math.round((whenSec - aNow) * 1000)) : 0
  // Ignore notes scheduled impossibly far in the future (> 4s)
  if (delayMs > 4000) return
  const dueMs = Date.now() + delayMs
  const source: LiveAudioSource = opts.source ?? (valid.length >= 3 ? 'chord' : 'guitar')

  // Coalesce notes landing within 45ms so multi-note chords/strums emit ONE unified chord event
  const hit = pending.find(b => Math.abs(b.dueMs - dueMs) <= 45)
  if (hit) {
    for (const m of valid) if (!hit.midis.includes(m)) hit.midis.push(m)
    if (hit.midis.length >= 3) hit.source = 'chord'
    return
  }

  // Bound queue to avoid memory buildup on very dense playback
  if (pending.length >= 48) {
    const old = pending.shift()
    if (old) clearTimeout(old.timer)
  }

  const bucket: Bucket = {
    dueMs,
    midis: [...valid],
    stringHint: valid.length === 1 ? opts.string : undefined,
    source,
    flats: opts.flats,
    timer: setTimeout(() => {
      const i = pending.indexOf(bucket)
      if (i >= 0) pending.splice(i, 1)
      const sorted = [...new Set(bucket.midis.map(m => Math.round(m)))].sort((a, b) => a - b)
      const chordSymbol = recognizeChordSymbol(sorted, !!bucket.flats)
      emitLatest({
        id: nextId++,
        at: Date.now(),
        midis: sorted,
        stringHint: sorted.length === 1 ? bucket.stringHint : undefined,
        chordSymbol,
        source: chordSymbol ? 'chord' : bucket.source,
      })
    }, Math.max(12, delayMs)),
  }
  pending.push(bucket)
}

export function clearLiveAudioHand() {
  while (pending.length) {
    const b = pending.pop()
    if (b) clearTimeout(b.timer)
  }
  if (latest !== null) {
    latest = null
    listeners.forEach(fn => fn())
  }
}

export function getLiveAudioHand(): LiveAudioEvent | null {
  return latest
}

export function subscribeLiveAudioHand(fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export function useLiveAudioHand(): LiveAudioEvent | null {
  const [ev, setEv] = useState<LiveAudioEvent | null>(() => latest)
  useEffect(() => subscribeLiveAudioHand(() => setEv(latest)), [])
  return ev
}
