// Core engine for the tactile two-thumb Beat Maker Groovebox:
// - 11 key-locked musical scales (zero wrong notes)
// - Diatonic chord pad generator (triads & 7ths with Roman numerals)
// - 4-lane (Drums, Bass, Chords, Lead) x 8-scene Clip/Scene Matrix synced to Beat
// - 1-tap AI clip filler per lane (scale & style aware)
// - Arpeggiator pattern engine (Up, Down, Up-Down, Random, Chord)
// - Live MIDI-to-Guitar-Neck mapper so every pad, key, chord & arpeggio animates the 3D Ghost Hand
import { GROOVES } from '../audio/drums'
import { singleStepToLiveHand, type LiveHandData } from '../hand/voicingHand'
import { midiName, pc } from '../theory/notes'
import {
  STEPS_PER_BAR,
  newId,
  rowsFromGroove,
  totalSteps,
  type Beat,
  type DrumRow,
  type PNote,
  type Track,
} from './beat'
import { chordNotes, instr } from './sounds'

export type GrooveLaneId = 'drums' | 'bass' | 'chords' | 'lead'
export const GROOVE_LANES: {
  id: GrooveLaneId
  label: string
  short: string
  color: string
  defaultInst: string
}[] = [
  { id: 'drums', label: 'Drums', short: 'DRM', color: '#22d3ee', defaultInst: 'drums' },
  { id: 'bass', label: 'Bass', short: 'BAS', color: '#f59e0b', defaultInst: 'synthbass' },
  { id: 'chords', label: 'Chords', short: 'CHD', color: '#a78bfa', defaultInst: 'juno' },
  { id: 'lead', label: 'Lead', short: 'LED', color: '#34d399', defaultInst: 'pluck' },
]

export type GrooveScaleId =
  | 'major'
  | 'minor'
  | 'pentatonic'
  | 'blues'
  | 'dorian'
  | 'phrygian'
  | 'lydian'
  | 'mixolydian'
  | 'persian'
  | 'wholeTone'
  | 'chromatic'

export interface GrooveScaleDef {
  id: GrooveScaleId
  label: string
  short: string
  intervals: number[]
  minorFeel: boolean
}

export const GROOVE_SCALES: GrooveScaleDef[] = [
  { id: 'major', label: 'Major', short: 'Maj', intervals: [0, 2, 4, 5, 7, 9, 11], minorFeel: false },
  { id: 'minor', label: 'Minor', short: 'Min', intervals: [0, 2, 3, 5, 7, 8, 10], minorFeel: true },
  { id: 'pentatonic', label: 'Pentatonic', short: 'Pent', intervals: [0, 2, 4, 7, 9], minorFeel: false },
  { id: 'blues', label: 'Blues', short: 'Blues', intervals: [0, 3, 5, 6, 7, 10], minorFeel: true },
  { id: 'dorian', label: 'Dorian', short: 'Dor', intervals: [0, 2, 3, 5, 7, 9, 10], minorFeel: true },
  { id: 'phrygian', label: 'Phrygian', short: 'Phr', intervals: [0, 1, 3, 5, 7, 8, 10], minorFeel: true },
  { id: 'lydian', label: 'Lydian', short: 'Lyd', intervals: [0, 2, 4, 6, 7, 9, 11], minorFeel: false },
  { id: 'mixolydian', label: 'Mixolydian', short: 'Mix', intervals: [0, 2, 4, 5, 7, 9, 10], minorFeel: false },
  { id: 'persian', label: 'Persian', short: 'Per', intervals: [0, 1, 4, 5, 6, 8, 11], minorFeel: true },
  { id: 'wholeTone', label: 'Whole Tone', short: 'WT', intervals: [0, 2, 4, 6, 8, 10], minorFeel: false },
  { id: 'chromatic', label: 'Chromatic', short: 'Chr', intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], minorFeel: false },
]

export function scaleById(id: GrooveScaleId): GrooveScaleDef {
  return GROOVE_SCALES.find(s => s.id === id) ?? GROOVE_SCALES[0]
}

export function scalePcs(rootPc: number, scaleId: GrooveScaleId): number[] {
  const def = scaleById(scaleId)
  return def.intervals.map(iv => (rootPc + iv) % 12)
}

export interface ScalePad {
  index: number
  midi: number
  note: string
  degree: number
  isRoot: boolean
  isFifth: boolean
}

/** Generate `count` ascending scale-locked pad notes starting at root in `baseOctave` (e.g. 3 for bass, 4 for lead). */
export function scalePadNotes(
  rootKey: string,
  scaleId: GrooveScaleId,
  baseOctave: number,
  count = 16,
  flats = false,
): ScalePad[] {
  const r = pc(rootKey)
  const ivs = scaleById(scaleId).intervals
  const startMidi = (baseOctave + 1) * 12 + r
  const out: ScalePad[] = []
  for (let i = 0; i < count; i++) {
    const oct = Math.floor(i / ivs.length)
    const deg = i % ivs.length
    const iv = ivs[deg]
    const midi = Math.max(24, Math.min(108, startMidi + oct * 12 + iv))
    out.push({
      index: i,
      midi,
      note: midiName(midi, flats),
      degree: deg + 1,
      isRoot: iv === 0,
      isFifth: iv === 7,
    })
  }
  return out
}

export interface ChordPad {
  index: number
  symbol: string
  roman: string
  rootMidi: number
  midis: number[]
  isTonic: boolean
}

const ROMAN_MAJ = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
const ROMAN_MIN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii']

/** Generate 8 scale-locked chord pads (7 diatonic + 1 tonic octave/V7 color) so every thumb press sounds musical. */
export function diatonicChordPads(
  rootKey: string,
  scaleId: GrooveScaleId,
  octave = 4,
  sevenths = false,
  flats = false,
): ChordPad[] {
  const def = scaleById(scaleId)
  const r = pc(rootKey)
  // For 5/6/12-note scales, build chords from the parent 7-note diatonic palette matching minorFeel
  const hept = def.intervals.length === 7
    ? def.intervals
    : def.minorFeel
      ? [0, 2, 3, 5, 7, 8, 10]
      : [0, 2, 4, 5, 7, 9, 11]
  const baseMidi = (octave + 1) * 12 + r
  const pads: ChordPad[] = []

  const mkChord = (deg: number, force7 = false, octShift = 0): ChordPad => {
    const tone = (k: number) => {
      const idx = deg + k
      return hept[idx % 7] + 12 * Math.floor(idx / 7) - hept[deg]
    }
    const use7 = sevenths || force7
    const ivs = use7 ? [0, tone(2), tone(4), tone(6)] : [0, tone(2), tone(4)]
    const third = ivs[1]
    const fifth = ivs[2]
    let q = ''
    let isMin = false
    if (third === 4 && fifth === 7) q = ''
    else if (third === 3 && fifth === 7) { q = 'm'; isMin = true }
    else if (third === 3 && fifth === 6) { q = 'dim'; isMin = true }
    else if (third === 4 && fifth === 8) q = 'aug'
    else if (third <= 2) q = 'sus2'
    else q = 'sus4'

    let suffix = q
    if (use7 && ivs.length >= 4) {
      const sev = ivs[3]
      if (q === 'dim' && sev === 10) suffix = 'm7b5'
      else if (q === 'dim' && sev === 9) suffix = 'dim7'
      else if (q === 'm' && sev === 10) suffix = 'm7'
      else if (q === 'm' && sev === 11) suffix = 'mMaj7'
      else if (q === '' && sev === 11) suffix = 'maj7'
      else if (q === '' && sev === 10) suffix = '7'
      else suffix = q + '7'
    }

    const rootMidi = baseMidi + hept[deg] + octShift * 12
    const rootName = midiName(rootMidi, flats).replace(/-?\d+$/, '')
    const romanBase = isMin ? ROMAN_MIN[deg] : ROMAN_MAJ[deg]
    const roman = q === 'dim' ? `${romanBase}°` : (use7 ? `${romanBase}7` : romanBase)
    return {
      index: pads.length,
      symbol: `${rootName}${suffix}`,
      roman,
      rootMidi,
      midis: chordNotes(rootMidi, ivs, 'close'),
      isTonic: deg === 0,
    }
  }

  for (let d = 0; d < 7; d++) pads.push(mkChord(d))
  // 8th pad: dominant V7 turnaround (or tonic 7th if already 7ths) for instant musical endings
  pads.push(mkChord(4, true, 0))
  return pads
}

// ───────────────────────── Arpeggiator Engine
export type ArpMode = 'off' | 'up' | 'down' | 'updown' | 'random'
export type ArpRate = '1/4' | '1/8' | '1/16' | '1/8T'

export const ARP_MODES: { id: ArpMode; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'up', label: 'Up' },
  { id: 'down', label: 'Down' },
  { id: 'updown', label: 'Up/Dn' },
  { id: 'random', label: 'Rand' },
]

export const ARP_RATES: { id: ArpRate; label: string; beats: number }[] = [
  { id: '1/4', label: '1/4', beats: 1 },
  { id: '1/8', label: '1/8', beats: 0.5 },
  { id: '1/16', label: '1/16', beats: 0.25 },
  { id: '1/8T', label: '1/8T', beats: 1 / 3 },
]

export function arpIntervalMs(bpm: number, rate: ArpRate): number {
  const r = ARP_RATES.find(x => x.id === rate) ?? ARP_RATES[1]
  return Math.max(45, Math.round((60000 / Math.max(40, bpm)) * r.beats))
}

/** Pure selector for the next MIDI note in an arpeggio sequence. */
export function nextArpNote(heldMidis: number[], mode: ArpMode, stepIdx: number): number | null {
  if (!heldMidis.length) return null
  const sorted = [...new Set(heldMidis)].sort((a, b) => a - b)
  if (sorted.length === 1) return sorted[0]
  if (mode === 'up') return sorted[stepIdx % sorted.length]
  if (mode === 'down') return sorted[sorted.length - 1 - (stepIdx % sorted.length)]
  if (mode === 'updown') {
    const cycle = [...sorted, ...sorted.slice(1, -1).reverse()]
    return cycle[stepIdx % cycle.length]
  }
  if (mode === 'random') {
    const idx = Math.abs((stepIdx * 7 + 3) % sorted.length)
    return sorted[idx]
  }
  return sorted[stepIdx % sorted.length]
}

// ───────────────────────── Track Tone (Real-time Synth Sculpting)
export interface TrackTone {
  /** Low-pass filter cutoff Hz (180 .. 18000) */
  cutoff: number
  /** Filter resonance Q (0.5 .. 14) */
  res: number
  /** Tempo-synced delay send (0 .. 0.85) */
  delay: number
  /** Reverb space send (0 .. 0.9) */
  space: number
  /** Velocity / punch multiplier (0.4 .. 1.4) */
  punch: number
}

export const DEFAULT_TONE: TrackTone = {
  cutoff: 16000,
  res: 0.9,
  delay: 0,
  space: 0.22,
  punch: 1.0,
}

// ───────────────────────── 4-Lane x 8-Scene Clip Matrix
export const SCENE_LABELS = ['Intro', 'Verse', 'Build', 'Chorus', 'Bridge', 'Drop', 'Solo', 'Outro'] as const
export const NUM_SCENES = SCENE_LABELS.length

export interface GrooveClip {
  id: string
  name: string
  rows?: DrumRow[]
  notes?: PNote[]
  inst?: string
}

export interface GrooveDeckState {
  scale: GrooveScaleId
  activeLane: GrooveLaneId
  activeScene: number
  /** Active clip index (0..7, or -1 = muted/stopped) per lane */
  playingClip: Record<GrooveLaneId, number>
  /** Lane instrument IDs (for bass, chords, lead) */
  laneInst: Record<Exclude<GrooveLaneId, 'drums'>, string>
  /** Per-lane synth tone settings */
  tones: Record<GrooveLaneId, TrackTone>
  /** 8 clip slots per lane */
  clips: Record<GrooveLaneId, (GrooveClip | null)[]>
}

const DECK_KEY = 'kg:grooveDeck:v1'

export function laneTrackId(lane: Exclude<GrooveLaneId, 'drums'>): string {
  return `gb-${lane}`
}

/** Find the track in `beat.tracks` corresponding to a groovebox lane, or null if absent. */
export function findLaneTrack(beat: Beat, lane: Exclude<GrooveLaneId, 'drums'>): Track | null {
  const exact = beat.tracks.find(t => t.id === laneTrackId(lane))
  if (exact) return exact
  if (lane === 'bass') return beat.tracks.find(t => instr(t.inst).group === 'Bass') ?? null
  if (lane === 'chords') {
    return beat.tracks.find(t => {
      const g = instr(t.inst).group
      return g === 'Keys' || g === 'Synths' || g === 'Guitars' || g === 'Strings'
    }) ?? null
  }
  // lead: second melodic track that isn't bass or chords
  const bassId = findLaneTrack(beat, 'bass')?.id
  const chordsId = findLaneTrack(beat, 'chords')?.id
  return beat.tracks.find(t => t.id !== bassId && t.id !== chordsId) ?? null
}

/** Build an initial GrooveDeck seeded from the current Beat so nothing in the user's current beat is lost! */
export function initGrooveDeckFromBeat(beat: Beat): GrooveDeckState {
  const bassTr = findLaneTrack(beat, 'bass')
  const chordsTr = findLaneTrack(beat, 'chords')
  const leadTr = findLaneTrack(beat, 'lead')
  const empty8 = (): (GrooveClip | null)[] => Array.from({ length: NUM_SCENES }, () => null)

  const drums = empty8()
  const bass = empty8()
  const chords = empty8()
  const lead = empty8()

  if (beat.rows.length) {
    drums[0] = { id: newId(), name: 'Main Beat', rows: beat.rows }
  }
  if (bassTr && bassTr.notes.length) {
    bass[0] = { id: newId(), name: 'Main Bass', notes: bassTr.notes, inst: bassTr.inst }
  }
  if (chordsTr && chordsTr.notes.length) {
    chords[0] = { id: newId(), name: 'Main Chords', notes: chordsTr.notes, inst: chordsTr.inst }
  }
  if (leadTr && leadTr.notes.length) {
    lead[0] = { id: newId(), name: 'Main Lead', notes: leadTr.notes, inst: leadTr.inst }
  }

  return {
    scale: beat.minor ? 'minor' : 'major',
    activeLane: 'drums',
    activeScene: 0,
    playingClip: {
      drums: drums[0] ? 0 : -1,
      bass: bass[0] ? 0 : -1,
      chords: chords[0] ? 0 : -1,
      lead: lead[0] ? 0 : -1,
    },
    laneInst: {
      bass: bassTr?.inst ?? 'synthbass',
      chords: chordsTr?.inst ?? 'juno',
      lead: leadTr?.inst ?? 'pluck',
    },
    tones: {
      drums: { ...DEFAULT_TONE, space: 0.08 },
      bass: { ...DEFAULT_TONE, cutoff: 4200, space: 0.04 },
      chords: { ...DEFAULT_TONE, cutoff: 9500, space: 0.3 },
      lead: { ...DEFAULT_TONE, cutoff: 12000, delay: 0.2, space: 0.25 },
    },
    clips: { drums, bass, chords, lead },
  }
}

export function loadGrooveDeck(beat: Beat): GrooveDeckState {
  try {
    const raw = localStorage.getItem(DECK_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as GrooveDeckState
      if (parsed && parsed.clips && parsed.clips.drums?.length === NUM_SCENES) {
        return parsed
      }
    }
  } catch { /* ignore storage errors */ }
  return initGrooveDeckFromBeat(beat)
}

export function saveGrooveDeck(deck: GrooveDeckState) {
  try {
    localStorage.setItem(DECK_KEY, JSON.stringify(deck))
  } catch { /* ignore quota */ }
}

/** Apply a specific lane's clip onto a Beat cleanly (preserving all other tracks & settings). */
export function applyLaneClipToBeat(
  beat: Beat,
  lane: GrooveLaneId,
  clip: GrooveClip | null,
  laneInstId: string,
  tone: TrackTone,
): Beat {
  if (lane === 'drums') {
    return { ...beat, rows: clip?.rows ? clip.rows.map(r => ({ ...r, steps: [...r.steps] })) : [] }
  }
  const target = findLaneTrack(beat, lane)
  const id = target?.id ?? laneTrackId(lane)
  const inst = clip?.inst ?? target?.inst ?? laneInstId
  const notes = clip?.notes ? clip.notes.map(n => ({ ...n })) : []
  const exists = beat.tracks.some(t => t.id === id)
  if (!exists) {
    if (!notes.length) return beat
    return {
      ...beat,
      tracks: [...beat.tracks, { id, inst, notes, vol: lane === 'bass' ? 0.88 : 0.78, space: tone.space }],
    }
  }
  return {
    ...beat,
    tracks: beat.tracks.map(t => (t.id === id ? { ...t, inst, notes, space: tone.space } : t)),
  }
}

// ───────────────────────── 1-Tap AI Clip Filler per Lane
const PROG_PATTERNS: number[][] = [
  [0, 4, 5, 3], // I - V - vi - IV
  [0, 5, 3, 4], // I - vi - IV - V
  [0, 3, 4, 3], // I - IV - V - IV
  [0, 2, 5, 3], // I - iii - vi - IV
  [0, 6, 5, 4], // i - VII - VI - V
]

/** Generate a musical, in-key clip for any empty slot in 1 tap. */
export function generateLaneClip(
  lane: GrooveLaneId,
  beat: Beat,
  scaleId: GrooveScaleId,
  sceneIdx: number,
  laneInstId: string,
): GrooveClip {
  const bars = beat.bars
  const steps = totalSteps(beat)
  const flats = beat.key.includes('b')

  if (lane === 'drums') {
    const groovePool = GROOVES.filter(g => g.hits.length >= 4)
    const g = groovePool[(sceneIdx * 3 + Math.floor(beat.bpm / 15)) % groovePool.length] ?? GROOVES[0]
    let rows = rowsFromGroove(g.id, bars)
    // Scene 0 (Intro) = sparser, Scene 3/5 (Chorus/Drop) = fuller energy
    if (sceneIdx === 0) {
      rows = rows.filter(r => r.voice === 'hat' || r.voice === 'shaker' || r.voice === 'kick')
    } else if (sceneIdx === 3 || sceneIdx === 5) {
      // Add crash on bar 1 beat 1
      const hasCrash = rows.some(r => r.voice === 'crash')
      if (!hasCrash) {
        const st = Array(steps).fill(0)
        st[0] = 0.85
        rows = [...rows, { voice: 'crash', steps: st }]
      }
    }
    return { id: newId(), name: g.label.slice(0, 14), rows }
  }

  const chords = diatonicChordPads(beat.key, scaleId, 4, sceneIdx >= 3, flats)
  const prog = PROG_PATTERNS[sceneIdx % PROG_PATTERNS.length]

  if (lane === 'chords') {
    const notes: PNote[] = []
    const rhythm = sceneIdx === 0 ? [0] : sceneIdx % 2 === 0 ? [0, 6, 12] : [0, 4, 8, 12]
    const dur = sceneIdx === 0 ? 16 : sceneIdx % 2 === 0 ? 4 : 3
    for (let bar = 0; bar < bars; bar++) {
      const ch = chords[prog[bar % prog.length] % chords.length]
      for (const st of rhythm) {
        for (const m of ch.midis) {
          notes.push({ s: bar * STEPS_PER_BAR + st, l: dur, m, v: 0.72 })
        }
      }
    }
    return { id: newId(), name: `${SCENE_LABELS[sceneIdx]} Chd`, notes, inst: laneInstId }
  }

  if (lane === 'bass') {
    const notes: PNote[] = []
    const rhythm = sceneIdx === 0 ? [0, 8] : sceneIdx === 3 || sceneIdx === 5 ? [0, 3, 6, 8, 10, 14] : [0, 6, 8, 12]
    for (let bar = 0; bar < bars; bar++) {
      const ch = chords[prog[bar % prog.length] % chords.length]
      const rootLow = Math.max(28, ch.rootMidi - 24)
      rhythm.forEach((st, idx) => {
        const midi = idx === rhythm.length - 1 && sceneIdx >= 2 ? rootLow + 7 : rootLow
        notes.push({ s: bar * STEPS_PER_BAR + st, l: 2, m: midi, v: idx === 0 ? 0.9 : 0.78 })
      })
    }
    return { id: newId(), name: `${SCENE_LABELS[sceneIdx]} Bass`, notes, inst: laneInstId }
  }

  // Lead melody locked strictly to the chosen scale
  const pads = scalePadNotes(beat.key, scaleId, 4, 12, flats)
  const notes: PNote[] = []
  const motifSteps = sceneIdx % 2 === 0 ? [0, 2, 4, 7, 10, 12, 14] : [0, 3, 6, 8, 11, 14]
  const degCurve = [0, 2, 4, 3, 5, 4, 2, 1]
  for (let bar = 0; bar < bars; bar++) {
    motifSteps.forEach((st, idx) => {
      const pad = pads[(degCurve[(idx + bar + sceneIdx) % degCurve.length]) % pads.length]
      notes.push({ s: bar * STEPS_PER_BAR + st, l: 2, m: pad.midi, v: idx === 0 ? 0.85 : 0.72 })
    })
  }
  return { id: newId(), name: `${SCENE_LABELS[sceneIdx]} Lead`, notes, inst: laneInstId }
}

// ───────────────────────── Live MIDI → Guitar Neck 3D Ghost Hand Mapper
/**
 * Map a single played MIDI note (from Beat Maker Scale Pads, Keyboard, or live Arpeggiator)
 * onto the most comfortable fret on the user's guitar tuning (staying near `anchorFret`),
 * returning a ready-to-render LiveHandData for the Floating 3D Ghost Hand!
 */
export function midiToGuitarHand(
  midi: number,
  tuningMidis: number[],
  anchorFret = 5,
  flats = false,
): { liveHand: LiveHandData; string: number; fret: number; noteLabel: string } | null {
  if (!tuningMidis.length) return null
  const candidates: { string: number; fret: number; cost: number }[] = []
  // Keep very low bass notes playable by shifting up octaves into guitar range if needed
  const minOpen = Math.min(...tuningMidis)
  const maxPlay = Math.max(...tuningMidis) + 17
  let target = midi
  while (target < minOpen) target += 12
  while (target > maxPlay) target -= 12

  for (let s = 0; s < tuningMidis.length; s++) {
    const f = target - tuningMidis[s]
    if (f < 0 || f > 17) continue
    // Prefer staying within a 4-fret box of the anchor fret, slightly favoring frets 2..12 over extreme stretches
    const dist = Math.abs(f - anchorFret)
    const highPen = f > 14 ? (f - 14) * 1.5 : 0
    const openBonus = f === 0 && anchorFret <= 4 ? -0.4 : 0
    candidates.push({ string: s, fret: f, cost: dist + highPen + openBonus })
  }
  if (!candidates.length) return null
  candidates.sort((a, b) => a.cost - b.cost)
  const best = candidates[0]
  const base = best.fret === 0 ? 1 : Math.max(1, Math.min(15, best.fret <= 4 ? 1 : best.fret - 1))
  const noteLabel = midiName(target, flats)
  const liveHand = singleStepToLiveHand({
    label: `${noteLabel} · Fr ${best.fret}`,
    boxNotes: [{ string: best.string, fret: best.fret }],
    active: [{ string: best.string, fret: best.fret }],
    base,
    nStr: tuningMidis.length,
  })
  return { liveHand, string: best.string, fret: best.fret, noteLabel }
}
