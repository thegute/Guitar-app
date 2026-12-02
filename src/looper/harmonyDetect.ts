// Smart Loop Harmony & Style Intelligence:
//   - Detects Key, Mode (major/minor), Bar-by-Bar Chords, and Vibe/Style from any recorded guitar loop
//   - Recommends matching Must-Know Licks (transposed to the loop's exact key & mode!)
//   - Generates 1-tap AI Bassline & AI Synth/Piano/Strings chord-pad layers locked to the loop's chords
//   - Provides creative "Solo Idea" dice prompts over your loop
import { detectSongKeyAndChords } from '../sing/vocalEngine'
import { SHARPS, pc } from '../theory/notes'
import { parseSymbol } from '../theory/chords'
import { LICKS, type LickDef } from '../licks/library'
import { lickMinor } from '../licks/chain'
import type { LickStyleId } from '../licks/styles'
import type { PNote } from '../studio/beat'

export type LoopVibeId = 'rock' | 'metal' | 'blues' | 'funk' | 'acoustic' | 'pop' | 'jazz' | 'reggae'

export interface LoopVibeDef {
  id: LoopVibeId
  label: string
  aiStyle: string
  lickStyles: LickStyleId[]
  scale: string
}

export const LOOP_VIBES: LoopVibeDef[] = [
  { id: 'rock', label: 'Rock / Power Chords', aiStyle: 'classic-rock', lickStyles: ['rock', 'blues', 'metal', 'altrock'], scale: 'minor pentatonic' },
  { id: 'metal', label: 'Heavy Metal / Riff', aiStyle: 'metal', lickStyles: ['metal', 'progmetal', 'rock'], scale: 'minor pentatonic' },
  { id: 'blues', label: 'Blues / Blues-Rock', aiStyle: 'blues-shuffle', lickStyles: ['blues', 'mayer', 'rock'], scale: 'minor blues' },
  { id: 'funk', label: 'Funk / Pocket', aiStyle: 'funk', lickStyles: ['funk', 'neosoul', 'mayer'], scale: 'dorian' },
  { id: 'acoustic', label: 'Acoustic / Fingerstyle', aiStyle: 'acoustic', lickStyles: ['acoustic', 'fingerstyle', 'mayer', 'popsoul'], scale: 'major pentatonic' },
  { id: 'pop', label: 'Pop / Neo-Soul', aiStyle: 'neo-soul', lickStyles: ['popsoul', 'neosoul', 'mayer', 'altrock'], scale: 'major pentatonic' },
  { id: 'jazz', label: 'Jazz / Chord Melody', aiStyle: 'jazz', lickStyles: ['jazz', 'neosoul', 'blues'], scale: 'dorian' },
  { id: 'reggae', label: 'Reggae / Island', aiStyle: 'reggae', lickStyles: ['reggaerock', 'funk', 'blues'], scale: 'minor pentatonic' },
]

export interface DetectedLoopInfo {
  key: string
  minor: boolean
  /** 1 chord symbol per bar */
  chords: string[]
  vibe: LoopVibeId
  bpm: number
  scale: string
}

/** Classify guitar vibe from audio energy, spectral brightness (zero-crossing rate), tempo, and chord quality. */
function guessVibe(mono: Float32Array, sr: number, bpm: number, minor: boolean, chords: string[]): LoopVibeId {
  let rmsSum = 0, zcr = 0
  const n = Math.min(mono.length, sr * 12)
  for (let i = 1; i < n; i++) {
    const v = mono[i]
    rmsSum += v * v
    if ((v >= 0) !== (mono[i - 1] >= 0)) zcr++
  }
  const rms = Math.sqrt(rmsSum / Math.max(1, n))
  const zcrHz = (zcr / Math.max(1, n)) * sr * 0.5
  const hasPower = chords.some(c => /5$/.test(c))
  const has7th = chords.some(c => /7|9|maj7/.test(c))
  if (hasPower || (zcrHz > 1100 && rms > 0.14)) return bpm >= 132 ? 'metal' : 'rock'
  if (has7th && bpm < 110) return 'jazz'
  if (bpm >= 95 && bpm <= 122 && zcrHz > 850 && !minor) return 'funk'
  if (minor && bpm < 92) return 'blues'
  if (!minor && bpm < 105) return 'acoustic'
  return minor ? 'rock' : 'pop'
}

/** Analyze a recorded guitar loop buffer to detect Key, Minor/Major, Bar-by-Bar Chords, and Vibe. */
export function analyzeLoopAudio(mono: Float32Array, sr: number, bars: number, bpm: number): DetectedLoopInfo {
  const res = detectSongKeyAndChords(mono, sr)
  const key = SHARPS[((res.keyRoot % 12) + 12) % 12] ?? 'E'
  const minor = res.keyMinor
  const barSec = (240 / Math.max(40, bpm))
  const count = Math.max(1, Math.min(16, Math.round(bars)))
  const barChords: string[] = []
  for (let b = 0; b < count; b++) {
    const mid = (b + 0.5) * barSec
    const hit = res.chords.find(c => mid >= c.t0 && mid < c.t1) ?? res.chords[b % Math.max(1, res.chords.length)]
    barChords.push(hit?.name ?? `${key}${minor ? 'm' : ''}`)
  }
  const vibe = guessVibe(mono, sr, bpm, minor, barChords)
  const vDef = LOOP_VIBES.find(v => v.id === vibe) ?? LOOP_VIBES[0]
  return {
    key,
    minor,
    chords: barChords,
    vibe,
    bpm: Math.round(bpm),
    scale: minor ? (vibe === 'blues' ? 'minor blues' : vibe === 'funk' || vibe === 'jazz' ? 'dorian' : 'minor pentatonic') : vDef.scale,
  }
}

/** Pick top Must-Know Licks matching a loop's detected vibe & major/minor quality (automatically transposable in UI). */
export function suggestedLicksForLoop(info: Pick<DetectedLoopInfo, 'key' | 'minor' | 'vibe'>, limit = 14): { lick: LickDef; shift: number }[] {
  const vDef = LOOP_VIBES.find(v => v.id === info.vibe) ?? LOOP_VIBES[0]
  const targetPc = pc(info.key)
  const scored = LICKS
    .filter(l => !!l.must && l.tab.trim().length > 0)
    .map(lick => {
      const styleIdx = vDef.lickStyles.indexOf(lick.style)
      const isMin = lickMinor(lick)
      let score = 0
      if (styleIdx >= 0) score += 30 - styleIdx * 6
      if (isMin === info.minor) score += 18
      // Bonus for signature / famous guitarist licks
      if (/^(cl-|pro-|leg-)/.test(lick.id)) score += 10
      // Prefer moderate transposition shift so tabs stay ergonomic
      const lPc = pc(lick.ref)
      let shift = ((targetPc - lPc) % 12 + 12) % 12
      if (shift > 6) shift -= 12
      score -= Math.abs(shift) * 0.4
      return { lick, shift, score }
    })
    .sort((a, b) => b.score - a.score)

  // Diversify across styles & levels
  const out: { lick: LickDef; shift: number }[] = []
  const seen = new Set<string>()
  for (const item of scored) {
    if (seen.has(item.lick.id)) continue
    seen.add(item.lick.id)
    out.push({ lick: item.lick, shift: item.shift })
    if (out.length >= limit) break
  }
  return out
}

/** Generate Beat Maker bassline PNotes locked to detected bar chords (1-tap AI Auto-Bass). */
export function buildLoopBassNotes(chords: string[], vibe: LoopVibeId, stepsPerBar = 16): PNote[] {
  const notes: PNote[] = []
  const list = chords.length ? chords : ['Em']
  for (let b = 0; b < list.length; b++) {
    const parsed = parseSymbol(list[b])
    const rootPc = parsed ? pc(parsed.root) : 4
    const root = 28 + ((rootPc - 4 + 12) % 12) // E1 (28) .. D#2 (39)
    const fifth = root + 7 <= 48 ? root + 7 : root - 5
    const base = b * stepsPerBar
    if (vibe === 'rock' || vibe === 'metal') {
      // Driving 8th-note rock/metal bass locking with power chords
      for (let s = 0; s < stepsPerBar; s += 2) {
        notes.push({ s: base + s, m: s === 14 ? fifth : root, l: 2, v: s % 4 === 0 ? 0.95 : 0.78 })
      }
    } else if (vibe === 'funk') {
      notes.push({ s: base + 0, m: root, l: 3, v: 0.95 })
      notes.push({ s: base + 6, m: root + 12, l: 2, v: 0.82 })
      notes.push({ s: base + 8, m: root, l: 2, v: 0.88 })
      notes.push({ s: base + 12, m: fifth, l: 2, v: 0.85 })
      notes.push({ s: base + 14, m: root + 10, l: 2, v: 0.8 })
    } else if (vibe === 'reggae') {
      notes.push({ s: base + 4, m: root, l: 4, v: 0.92 })
      notes.push({ s: base + 10, m: fifth, l: 3, v: 0.84 })
      notes.push({ s: base + 14, m: root, l: 2, v: 0.8 })
    } else {
      // Warm groove: beat 1, 2&, 3, 4&
      notes.push({ s: base + 0, m: root, l: 5, v: 0.94 })
      notes.push({ s: base + 6, m: root, l: 2, v: 0.78 })
      notes.push({ s: base + 8, m: fifth, l: 4, v: 0.86 })
      notes.push({ s: base + 14, m: fifth, l: 2, v: 0.8 })
    }
  }
  return notes
}

/** Generate smooth voice-led Synth / Piano / Strings chord-pad PNotes locked to detected bar chords. */
export function buildLoopInstrumentLayer(
  chords: string[],
  style: 'pad' | 'piano' | 'arp' | 'stabs' = 'pad',
  stepsPerBar = 16,
): PNote[] {
  const notes: PNote[] = []
  const list = chords.length ? chords : ['Em']
  for (let b = 0; b < list.length; b++) {
    const parsed = parseSymbol(list[b])
    const rootPc = parsed ? pc(parsed.root) : 4
    const isMin = parsed ? /m(?!aj)/i.test(list[b]) : true
    const r = 48 + ((rootPc + 12) % 12) // C3..B3
    const voicing = [r, r + (isMin ? 3 : 4), r + 7, r + 12]
    const base = b * stepsPerBar
    if (style === 'pad') {
      for (const m of voicing) notes.push({ s: base, m, l: stepsPerBar, v: 0.62 })
    } else if (style === 'piano') {
      for (const hit of [0, 6, 10]) {
        for (const m of voicing) notes.push({ s: base + hit, m, l: hit === 10 ? 6 : 4, v: hit === 0 ? 0.78 : 0.64 })
      }
    } else if (style === 'stabs') {
      for (const hit of [2, 6, 10, 14]) {
        for (const m of voicing) notes.push({ s: base + hit, m: m + 12, l: 2, v: 0.72 })
      }
    } else {
      // Smooth 8th-note arpeggio
      for (let k = 0; k < 8; k++) {
        const m = voicing[k % voicing.length] + (k >= 4 ? 12 : 0)
        notes.push({ s: base + k * 2, m, l: 2, v: 0.68 })
      }
    }
  }
  return notes
}

/** Creative 1-line "Solo Idea" challenges to break out of pentatonic ruts over your own loop. */
export const SOLO_IDEAS: string[] = [
  'Start your next 4 bars by sliding into the 3rd of the first chord on beat 1.',
  'Limit yourself to ONLY 3 notes on the B and high-E strings for 4 bars — focus on rhythm & bends.',
  'Call and response: play a 1-bar question phrase, then leave a full bar of silence before answering.',
  'Play a repeating 3-note motif over the first two bars, then move it up an octave for bars 3–4.',
  'Use a double-stop (two strings together) on beat 1 of every chord change.',
  'Start super quiet with your thumb or soft pick, and build volume across 4 bars to a huge bend.',
  'Play every phrase starting on the upbeat ("and of 1") instead of beat 1.',
  'Target the root note on beat 1, then immediately bend a whole step up and hold with vibrato.',
  'Connect two adjacent pentatonic boxes using one long slide on the G string.',
  'Rhythm first: mute the strings and strum a funky 1-bar rhythm, then play that exact rhythm with scale notes.',
  'Drop down to the D and A strings for a dark, vocal low-register solo pass.',
  'End your 4-bar solo with a dramatic half-step slide right onto the home root note.',
]

export function randomSoloIdea(exclude?: string): string {
  const pool = SOLO_IDEAS.filter(x => x !== exclude)
  return pool[Math.floor(Math.random() * pool.length)] ?? SOLO_IDEAS[0]
}
