// A beat in the beat maker: drum rows on a 16th-note grid, instrument tracks of notes (the piano roll), tempo, bars,
// swing and kit. Kept in localStorage (small); loop recordings live in IndexedDB (see loops.ts).
import { GROOVES, type KitId, type Voice } from '../audio/drums'
import { pc } from '../theory/notes'
import { CHORD_TYPES, chordNotes } from './sounds'
import { isUserPad, type PadDef, type PadId } from './pads'

export const STEPS_PER_BAR = 16
export interface DrumRow {
  voice: PadId; steps: number[]; mute?: boolean
  /** per step: quick repeats inside the step (2–4; 1 or missing = one hit) */
  rat?: number[]
  /** per step: the chance it plays each time round (0–1; missing = always) */
  prob?: number[]
  /** the row's own length in steps (a polyrhythm: 3 against 4 …); missing = the whole beat */
  len?: number
}
export interface PNote { s: number; l: number; m: number; v: number; /** optional vowel wah filter cutoff Hz */ f?: number }
export interface Track {
  id: string; inst: string; notes: PNote[]; vol: number; mute?: boolean; space: number
  /** the track's own loop length in steps (e.g. 12 * bars for 3/4 waltz); missing = the whole beat */
  len?: number
}
export interface Beat {
  name: string
  bpm: number
  bars: 1 | 2 | 4 | 8
  /** 0 = straight, 0.33 = full triplet swing on the 16ths */
  swing: number
  kit: KitId
  rows: DrumRow[]
  tracks: Track[]
  key: string
  minor: boolean
  drumVol: number
  /** push / pull: each drum a few milliseconds early (−) or late (+), the drummer's "pocket" (owner 2026-11-29, gap 2) */
  nudge?: Partial<Record<string, number>>
  /** time signature / grid (TIMES id); missing = 4/4 in 16ths */
  time?: string
  /** each drum's mix strip (gap 3): pan −1..1, tone low / mid / high in dB (−12..12), punch 0..1 (a compressor) */
  strip?: Partial<Record<string, DrumStrip>>
  /** duck to the kick 0..1: the bass and chords dip for a moment on every kick (sidechain) */
  duck?: number
  /** a drum tuned up or down, semitones (Tune to the key: the kick or 808 on the song's root) (gap 4) */
  tune?: Partial<Record<string, number>>
  /** a drum stacked with others that play with it (clap on the snare, a sub under the kick) (gap 4) */
  stack?: Partial<Record<string, string[]>>
  /** drum layers stacked on the grid: one-tap patterns and each pass you record on the pads */
  layers?: DrumLayer[]
  /** volume of each drum sound (kick, snare…), 1 = normal */
  voiceVol?: Partial<Record<string, number>>
  /** what each pad plays when it isn't the kit's own drum (your recordings, instrument notes and chords, settings) */
  pads?: Partial<Record<string, PadDef>>
  /** patterns A–D: the one you're editing lives in rows / layers / tracks, the others are kept here */
  part?: PartId
  parts?: Partial<Record<PartId, PartContent>>
  /** the song: parts in order (A A B A …), played when chainOn */
  chain?: PartId[]
  chainOn?: boolean
}
export interface DrumStrip { pan?: number; low?: number; mid?: number; high?: number; punch?: number }
export const stripIsFlat = (x?: DrumStrip) => !x || (!x.pan && !x.low && !x.mid && !x.high && !x.punch)
export type PartId = 'A' | 'B' | 'C' | 'D'
export const PART_IDS: PartId[] = ['A', 'B', 'C', 'D']
export interface PartContent { rows: DrumRow[]; layers?: DrumLayer[]; tracks: Track[] }
export interface DrumLayer { id: string; label: string; rows: DrumRow[]; mute?: boolean; vol?: number }
/** Time signatures and grids (owner 2026-11-29, gap 1): steps in a bar, steps per counted beat (the click and the
 *  tempo's beat) and where the count's groups start (the bold columns). 4/4 in 16ths is the default. */
export interface TimeSig { id: string; label: string; hint: string; steps: number; perBeat: number; groups: number[]; counts: string[]; /** for MIDI files: numerator, denominator */ sig: [number, number] }
const c16 = (beats: number) => Array.from({ length: beats }, (_, b) => [String(b + 1), 'e', '&', 'a']).flat()
export const TIMES: TimeSig[] = [
  { id: '4/4', label: '4/4 (16ths)', hint: 'Almost every rock, pop, hip hop and dance beat.', steps: 16, perBeat: 4, groups: [0, 4, 8, 12], counts: c16(4), sig: [4, 4] },
  { id: '4/4t', label: '4/4 in triplets (12/8 feel)', hint: 'Every beat split in three: shuffles, slow blues, doo-wop, trap triplet rolls.', steps: 12, perBeat: 3, groups: [0, 3, 6, 9], counts: [1, 2, 3, 4].flatMap(b => [String(b), 'trip', 'let']), sig: [12, 8] },
  { id: '3/4', label: '3/4 (waltz)', hint: 'Three beats in a bar: waltzes, some ballads and folk songs.', steps: 12, perBeat: 4, groups: [0, 4, 8], counts: c16(3), sig: [3, 4] },
  { id: '6/8', label: '6/8', hint: 'Two big beats, each split in three: ballads, folk, Irish jigs, some reggae and metal.', steps: 12, perBeat: 6, groups: [0, 6], counts: ['1', 'e', '&', 'a', '&', 'a', '2', 'e', '&', 'a', '&', 'a'], sig: [6, 8] },
  { id: '5/4', label: '5/4', hint: 'Five beats: prog, film music, jazz.', steps: 20, perBeat: 4, groups: [0, 4, 8, 12, 16], counts: c16(5), sig: [5, 4] },
  { id: '7/8', label: '7/8 (2+2+3)', hint: 'Seven eighth notes, counted 1-2, 1-2, 1-2-3: prog and Balkan music.', steps: 14, perBeat: 4, groups: [0, 4, 8], counts: ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '&', 'a'], sig: [7, 8] },
]
export const timeOf = (b: Pick<Beat, 'time'>): TimeSig => TIMES.find(t => t.id === b.time) ?? TIMES[0]
export const stepsPerBar = (b: Pick<Beat, 'time'>) => timeOf(b).steps
export const totalSteps = (b: Beat) => b.bars * stepsPerBar(b)
export const newId = () => Math.random().toString(36).slice(2, 9)

/** The 16 pads for each kit (the beat's drum rows come from these). */
export const PADS: Record<string, Voice[]> = {
  acoustic: ['kick', 'snare', 'clap', 'rim', 'hat', 'open', 'pedal', 'crash', 'ride', 'bell', 'tom1', 'tom2', 'tom3', 'tamb', 'shaker', 'cowbell'],
  metal: ['kick', 'snare', 'hat', 'open', 'crash', 'china', 'splash', 'ride', 'bell', 'tom1', 'tom2', 'tom3', 'pedal', 'rim', 'clap', 'impact'],
  machine: ['kick', 'snare', 'clap', 'rim', 'hat', 'open', 'pedal', 'crash', 'ride', 'cowbell', 'tom1', 'tom2', 'tom3', 'snap', 'shaker', 'riser'],
  perc: ['conga', 'congalo', 'bongo', 'bongolo', 'cajon', 'cajonslap', 'clave', 'guiro', 'agogo', 'tamb', 'shaker', 'cowbell', 'snap', 'brush', 'brushtap', 'impact'],
}
export const padsFor = (kit: KitId) => (kit === 'metal' ? PADS.metal : kit === '808' || kit === '909' ? PADS.machine : PADS.acoustic)
export const VOICE_LABEL: Partial<Record<Voice, string>> = {
  kick: 'Kick', snare: 'Snare', clap: 'Clap', rim: 'Rim', hat: 'Hi-hat', open: 'Open hat', pedal: 'Pedal hat', crash: 'Crash', ride: 'Ride',
  bell: 'Ride bell', tom1: 'High tom', tom2: 'Mid tom', tom3: 'Floor tom', tamb: 'Tambourine', shaker: 'Shaker', cowbell: 'Cowbell', ghost: 'Ghost snare',
  china: 'China', splash: 'Splash', impact: 'Impact', snap: 'Snap', riser: 'Riser', conga: 'Conga', congalo: 'Low conga', bongo: 'Bongo',
  bongolo: 'Low bongo', cajon: 'Cajón', cajonslap: 'Cajón slap', clave: 'Clave', guiro: 'Guiro', agogo: 'Agogo', brush: 'Brush swish',
  brushtap: 'Brush tap', roto1: 'Roto high', roto2: 'Roto mid', roto3: 'Roto low',
}
export const voiceLabel = (v: string) => VOICE_LABEL[v as Voice] ?? (isUserPad(v) ? `Pad ${v.slice(1)}` : v)
/** A pad's name in this beat: your name for it, else the drum's. */
export const padLabel = (b: Pick<Beat, 'pads'>, v: string) => b.pads?.[v]?.name || voiceLabel(v)

/** One bar of a groove as drum rows (positions rounded to the 16th grid). */
export function rowsFromGroove(id: string, bars: number): DrumRow[] {
  const g = GROOVES.find(x => x.id === id)
  if (!g) return []
  const by = new Map<Voice, number[]>()
  for (const [b, v, l] of g.hits) {
    const step = Math.round(b * 4)
    if (step >= 16) continue
    const row = by.get(v) ?? Array(16).fill(0)
    row[step] = Math.max(row[step], Math.min(1, l))
    by.set(v, row)
  }
  return [...by.entries()].map(([voice, one]) => ({ voice, steps: Array.from({ length: bars }, () => one).flat() }))
}

/** Notes for a chord progression: each chord a bar long, as a pattern ("hold", "stabs" on the beats, "arp" up in 8ths). */
export function chordNotesFor(prog: [number, string][], key: string, octaveRoot: number, pattern: 'hold' | 'stabs' | 'offbeat' | 'arp' | 'pulse', voicing: 'close' | 'open' = 'close', barSteps: 12 | 16 = 16): PNote[] {
  const out: PNote[] = []
  const k = pc(key)
  prog.forEach(([semi, type], bar) => {
    const root = octaveRoot + ((k + semi) % 12)
    const ivs = CHORD_TYPES.find(c => c.id === type)?.ivs ?? [0, 4, 7]
    const ns = chordNotes(root, ivs, voicing)
    const s0 = bar * barSteps
    if (pattern === 'hold') ns.forEach(m => out.push({ s: s0, l: barSteps, m, v: 0.7 }))
    else if (pattern === 'stabs') (barSteps === 12 ? [0, 4, 8] : [0, 4, 8, 12]).forEach(s => ns.forEach(m => out.push({ s: s0 + s, l: 2, m, v: 0.75 })))
    else if (pattern === 'offbeat') (barSteps === 12 ? [2, 6, 10] : [2, 6, 10, 14]).forEach(s => ns.forEach(m => out.push({ s: s0 + s, l: 1, m, v: 0.7 })))
    else if (pattern === 'pulse') (barSteps === 12 ? [0, 4, 6, 8, 10] : [0, 3, 6, 8, 11, 14]).forEach(s => ns.forEach(m => out.push({ s: s0 + s, l: 2, m, v: 0.7 })))
    else ns.concat(ns.slice(1, -1).reverse()).concat(ns).slice(0, barSteps / 2).forEach((m, i) => out.push({ s: s0 + i * 2, l: 2, m, v: 0.7 }))
  })
  return out
}
/** A bass line: the root of each chord, on a rhythm. */
export function bassNotesFor(prog: [number, string][], key: string, low: number, rhythm: number[], len = 2, barSteps: 12 | 16 = 16): PNote[] {
  const k = pc(key)
  const hits = rhythm.filter(s => s >= 0 && s < barSteps)
  return prog.flatMap(([semi], bar) => hits.map(s => ({ s: bar * barSteps + s, l: len, m: low + ((k + semi) % 12), v: 0.85 })))
}

/** Starter beats for the styles you asked about: drums, chords and bass in a key, ready to change. */
export interface Starter { id: string; label: string; make: () => Beat }
const T = (inst: string, notes: PNote[], vol = 0.8, space = 0.2): Track => ({ id: newId(), inst, notes, vol, space })
const B = (name: string, bpm: number, kit: KitId, groove: string, key: string, minor: boolean, tracks: Track[], bars: Beat['bars'] = 4, swing = 0): Beat =>
  ({ name, bpm, bars, swing, kit, rows: rowsFromGroove(groove, bars), tracks, key, minor, drumVol: 0.9 })
export const STARTERS: Starter[] = [
  { id: 'empty', label: 'Empty (start from scratch)', make: () => ({ name: 'My beat', bpm: 90, bars: 2, swing: 0, kit: 'studio', rows: [], tracks: [], key: 'A', minor: true, drumVol: 0.9 }) },
  { id: 'trap', label: 'Rap: trap', make: () => B('Trap', 140, '808', 'trap', 'F', true, [
    T('sub808', bassNotesFor([[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']], 'F', 29, [0, 6, 10], 3), 0.9, 0),
    T('glock', [[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']].flatMap(([semi], bar) => [0, 3, 6, 10, 12].map((s, i) => ({ s: (bar as number) * 16 + s, l: 2, m: 77 + (((pc('F') + (semi as number)) % 12)) + [0, 7, 3, 7, 12][i], v: 0.6 }))), 0.55, 0.35),
  ]) },
  { id: 'boombap', label: 'Rap: boom bap', make: () => B('Boom bap', 90, 'lofi', 'boombap', 'D', true, [
    T('upright', chordNotesFor([[0, 'm9'], [5, '9'], [0, 'm9'], [7, 'm7']], 'D', 50, 'hold'), 0.6, 0.25),
    T('upbass', bassNotesFor([[0, 'min'], [5, 'maj'], [0, 'min'], [7, 'min']], 'D', 38, [0, 7, 10]), 0.85, 0.05),
  ], 4, 0.18) },
  { id: 'pop', label: 'Pop', make: () => B('Pop', 104, 'studio', 'pop', 'C', false, [
    T('grand', chordNotesFor([[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], 'C', 60, 'pulse'), 0.6, 0.2),
    T('synthbass', bassNotesFor([[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], 'C', 36, [0, 3, 6, 8, 11, 14]), 0.7, 0.02),
    T('strings', chordNotesFor([[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], 'C', 60, 'hold', 'open'), 0.35, 0.4),
  ]) },
  { id: 'edm', label: 'EDM / house', make: () => B('House', 124, '909', 'house', 'A', true, [
    T('supersaw', chordNotesFor([[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']], 'A', 57, 'offbeat'), 0.55, 0.35),
    T('sub808', bassNotesFor([[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']], 'A', 33, [2, 6, 10, 14], 1), 0.8, 0),
    T('pluck', chordNotesFor([[0, 'm7'], [8, 'maj7'], [3, 'maj'], [10, '7']], 'A', 69, 'arp'), 0.4, 0.35),
  ]) },
  { id: 'rock', label: 'Rock', make: () => B('Rock', 112, 'rock', 'rock', 'E', false, [
    T('crunch', chordNotesFor([[0, '5'], [10, '5'], [5, '5'], [0, '5']], 'E', 40, 'stabs'), 0.7, 0.08),
    T('bass', bassNotesFor([[0, 'maj'], [10, 'maj'], [5, 'maj'], [0, 'maj']], 'E', 28, [0, 2, 4, 6, 8, 10, 12, 14]), 0.85, 0.02),
  ]) },
  { id: 'progmetal', label: 'Prog metal', make: () => B('Prog metal', 120, 'metal', 'djent', 'D', true, [
    T('metal', [0, 3, 6, 8, 11, 14].flatMap(s => [0, 1, 2, 3].map(bar => ({ s: bar * 16 + s, l: 1, m: bar === 3 && s > 8 ? 41 : 38, v: 0.9 }))), 0.75, 0.05),
    T('bass', [0, 3, 6, 8, 11, 14].flatMap(s => [0, 1, 2, 3].map(bar => ({ s: bar * 16 + s, l: 1, m: bar === 3 && s > 8 ? 29 : 26, v: 0.85 }))), 0.8, 0.02),
    T('ambient', chordNotesFor([[0, 'add9'], [10, 'add9'], [8, 'maj7'], [3, 'add9']], 'D', 62, 'hold', 'open'), 0.35, 0.7),
  ]) },
  { id: 'country', label: 'Country', make: () => B('Country', 112, 'vintage', 'train', 'G', false, [
    T('acoustic', chordNotesFor([[0, 'maj'], [0, 'maj'], [5, 'maj'], [7, 'maj']], 'G', 55, 'offbeat'), 0.6, 0.15),
    T('upbass', bassNotesFor([[0, 'maj'], [0, 'maj'], [5, 'maj'], [7, 'maj']], 'G', 31, [0, 8]).flatMap(n => [n, { ...n, s: n.s + 4, m: n.m + 7 }]), 0.85, 0.05),
    T('steel', [[0, 0, 71], [4, 0, 74], [8, 4, 76], [16, 8, 74], [24, 4, 71], [32, 8, 72], [40, 4, 76], [48, 8, 74], [56, 4, 71]].map(([s, , m]) => ({ s, l: 6, m, v: 0.6 })), 0.45, 0.3),
  ]) },
  { id: 'hawaiian', label: 'Hawaiian / island', make: () => B('Island', 88, 'studio', 'island', 'G', false, [
    T('nylon', chordNotesFor([[0, 'maj'], [5, 'maj'], [7, 'maj'], [5, 'maj']], 'G', 60, 'offbeat'), 0.6, 0.2),
    T('bass', bassNotesFor([[0, 'maj'], [5, 'maj'], [7, 'maj'], [5, 'maj']], 'G', 31, [0, 6, 8, 12]), 0.85, 0.05),
    T('steel', [[0, 79], [6, 76], [8, 74], [16, 81], [22, 77], [32, 79], [40, 74], [48, 77], [56, 76]].map(([s, m]) => ({ s, l: 6, m, v: 0.55 })), 0.4, 0.35),
  ], 4, 0.12) },
  { id: 'reggaerock', label: 'Reggae rock / dub', make: () => B('Reggae rock', 90, 'vintage', 'rockers', 'G', false, [
    T('clean', chordNotesFor([[0, 'maj'], [5, 'maj'], [0, 'maj'], [7, 'maj']], 'G', 55, 'offbeat'), 0.6, 0.25),
    T('bass', bassNotesFor([[0, 'maj'], [5, 'maj'], [0, 'maj'], [7, 'maj']], 'G', 31, [0, 3, 6, 10]), 0.9, 0.05),
    T('church', chordNotesFor([[0, 'maj'], [5, 'maj'], [0, 'maj'], [7, 'maj']], 'G', 60, 'offbeat'), 0.25, 0.3),
  ]) },
  { id: 'funkpop', label: 'Funk-pop', make: () => B('Funk-pop', 112, 'studio', 'funk', 'E', true, [
    T('clean', chordNotesFor([[0, 'm7'], [5, '9'], [0, 'm7'], [5, '9']], 'E', 52, 'pulse'), 0.55, 0.1),
    T('synthbass', bassNotesFor([[0, 'min'], [5, 'maj'], [0, 'min'], [5, 'maj']], 'E', 28, [0, 3, 7, 10, 14]), 0.8, 0.02),
    T('horns', chordNotesFor([[0, 'm7'], [5, '9'], [0, 'm7'], [5, '9']], 'E', 60, 'stabs'), 0.35, 0.25),
  ]) },
  { id: 'popballad', label: 'Pop ballad', make: () => B('Pop ballad', 72, 'studio', 'halftime', 'C', false, [
    T('grand', chordNotesFor([[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], 'C', 48, 'arp'), 0.65, 0.3),
    T('strings', chordNotesFor([[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], 'C', 60, 'hold', 'open'), 0.35, 0.5),
    T('upbass', bassNotesFor([[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], 'C', 36, [0, 8]), 0.7, 0.05),
  ]) },
  { id: 'acoustic', label: 'Acoustic singer-songwriter', make: () => B('Acoustic', 84, 'vintage', 'brushfolk', 'G', false, [
    T('acoustic', chordNotesFor([[4, 'min'], [0, 'maj'], [7, 'maj'], [5, 'maj']].map(([s, t]) => [s, t]) as [number, string][], 'G', 52, 'arp'), 0.7, 0.2),
    T('upbass', bassNotesFor([[4, 'min'], [0, 'maj'], [7, 'maj'], [5, 'maj']], 'G', 31, [0, 8]), 0.7, 0.05),
  ]) },
  { id: 'mathrock', label: 'Math rock / melodic prog', make: () => B('Math rock', 118, 'rock', 'motorik', 'A', false, [
    T('clean', chordNotesFor([[0, 'maj7'], [9, 'm7'], [5, 'maj7'], [7, 'add9']], 'A', 57, 'arp'), 0.6, 0.25),
    T('bass', bassNotesFor([[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']], 'A', 33, [0, 6, 10]), 0.8, 0.03),
  ]) },
  { id: 'lofi', label: 'Lo-fi chill', make: () => B('Lo-fi', 78, 'lofi', 'hiphop', 'F', false, [
    T('epiano', chordNotesFor([[0, 'maj7'], [9, 'm7'], [2, 'm7'], [7, '9']], 'F', 53, 'hold'), 0.55, 0.3),
    T('upbass', bassNotesFor([[0, 'maj'], [9, 'min'], [2, 'min'], [7, 'maj']], 'F', 29, [0, 10]), 0.8, 0.05),
  ], 4, 0.2) },
  { id: 'ambient', label: 'Ambient backing (no drums)', make: () => ({ ...B('Ambient', 70, 'studio', 'off', 'D', false, [
    T('ambient', chordNotesFor([[0, 'add9'], [7, 'add9'], [9, 'm7'], [5, 'maj7']], 'D', 50, 'hold', 'open'), 0.5, 0.75),
    T('strings', chordNotesFor([[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], 'D', 62, 'hold', 'open'), 0.35, 0.5),
    T('choir', chordNotesFor([[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], 'D', 62, 'hold'), 0.3, 0.55),
  ]), rows: [] }) },
]

// ---- storage
const KEY = 'kg:studioBeat'
const SAVED = 'kg:studioBeats'
export function loadBeat(): Beat {
  try { const b = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Beat | null; if (b && Array.isArray(b.rows)) return b } catch { /* fall through */ }
  return STARTERS.find(s => s.id === 'pop')!.make()
}
export function saveBeat(b: Beat) { try { localStorage.setItem(KEY, JSON.stringify(b)) } catch { /* storage full */ } }
export function savedBeats(): Beat[] { try { return JSON.parse(localStorage.getItem(SAVED) ?? '[]') as Beat[] } catch { return [] } }
export function storeBeat(b: Beat) {
  const list = savedBeats().filter(x => x.name !== b.name)
  try { localStorage.setItem(SAVED, JSON.stringify([...list, b].slice(-40))) } catch { /* storage full */ }
}
export function deleteStored(name: string) { try { localStorage.setItem(SAVED, JSON.stringify(savedBeats().filter(x => x.name !== name))) } catch { /* noop */ } }

/** Change the number of bars, repeating what's there (or cutting it), in every part. */
export function setBars(b: Beat, bars: Beat['bars']): Beat {
  const n = bars * stepsPerBar(b), old = totalSteps(b)
  const fit = (c: PartContent): PartContent => ({
    rows: c.rows.map(r => ({ ...r, steps: Array.from({ length: n }, (_, i) => r.steps[i % old] ?? 0), ...(r.rat ? { rat: Array.from({ length: n }, (_, i) => r.rat![i % old] ?? 1) } : {}), ...(r.prob ? { prob: Array.from({ length: n }, (_, i) => r.prob![i % old] ?? 1) } : {}), ...(r.len && r.len > n ? { len: n } : {}) })),
    layers: (c.layers ?? []).map(L => ({ ...L, rows: L.rows.map(r => ({ ...r, steps: Array.from({ length: n }, (_, i) => r.steps[i % old] ?? 0) })) })),
    tracks: c.tracks.map(t => {
      const oldLen = t.len ?? old
      const nextLen = t.len ? Math.max(1, Math.round((t.len * bars) / b.bars)) : n
      const notes = nextLen > oldLen
        ? Array.from({ length: Math.ceil(nextLen / oldLen) }, (_, k) => t.notes.map(x => ({ ...x, s: x.s + k * oldLen }))).flat().filter(x => x.s < nextLen)
        : t.notes.filter(x => x.s < nextLen)
      return { ...t, notes, ...(t.len ? { len: nextLen } : {}) }
    }),
  })
  const parts = b.parts ? Object.fromEntries(Object.entries(b.parts).map(([k, c]) => [k, c ? fit(c) : c])) as Beat['parts'] : undefined
  return { ...b, bars, ...fit({ rows: b.rows, layers: b.layers, tracks: b.tracks }), ...(parts ? { parts } : {}) }
}

// ---- patterns A–D and the song chain
export const curPart = (b: Beat): PartId => b.part ?? 'A'
/** A part's content (the one being edited is the beat's own rows, layers and tracks). */
export function partOf(b: Beat, id: PartId): PartContent | null {
  if (id === curPart(b)) return { rows: b.rows, layers: b.layers, tracks: b.tracks }
  return b.parts?.[id] ?? null
}
/** The parts that exist, in order. */
export const partsMade = (b: Beat): PartId[] => PART_IDS.filter(p => !!partOf(b, p))
/** Edit another part. A new part starts as a copy of this one (or empty), so a chorus can grow out of the verse. */
export function switchPart(b: Beat, id: PartId, start: 'copy' | 'empty' = 'copy'): Beat {
  const cur = curPart(b)
  if (id === cur) return b
  const parts = { ...b.parts, [cur]: { rows: b.rows, layers: b.layers, tracks: b.tracks } }
  const n = totalSteps(b)
  const next = b.parts?.[id] ?? (start === 'copy'
    ? { rows: b.rows.map(r => ({ ...r, steps: [...r.steps] })), layers: (b.layers ?? []).map(l => ({ ...l, id: newId(), rows: l.rows.map(r => ({ ...r, steps: [...r.steps] })) })), tracks: b.tracks.map(t => ({ ...t, notes: [...t.notes] })) }
    : { rows: b.rows.map(r => ({ ...r, steps: Array(n).fill(0) })), layers: [], tracks: b.tracks.map(t => ({ ...t, notes: [] })) })
  delete parts[id]
  return { ...b, part: id, parts, rows: next.rows, layers: next.layers ?? [], tracks: next.tracks }
}
/** Remove a part (not the one you're editing); it leaves the song too. */
export function deletePart(b: Beat, id: PartId): Beat {
  if (id === curPart(b)) return b
  const parts = { ...b.parts }
  delete parts[id]
  return { ...b, parts, chain: (b.chain ?? []).filter(p => p !== id) }
}
/** The order the beat plays in: the song when it's on, else just the part you're editing. */
export function playOrder(b: Beat): PartId[] {
  const made = new Set(partsMade(b))
  const c = (b.chain ?? []).filter(p => made.has(p))
  return b.chainOn && c.length ? c : [curPart(b)]
}
/** A beat as it sounds in one part (for the player and Practise over it). */
export function beatInPart(b: Beat, id: PartId): Beat {
  const c = partOf(b, id)
  return c ? { ...b, rows: c.rows, layers: c.layers, tracks: c.tracks } : b
}

// listeners: the assistant (and other screens) can change the beat while the beat maker is open
const listeners = new Set<(b: Beat) => void>()
export function onBeatChange(f: (b: Beat) => void) { listeners.add(f); return () => { listeners.delete(f) } }
/** Replace the beat from outside (the assistant); the beat maker picks it up if it's open. */
export function pushBeat(b: Beat) { saveBeat(b); listeners.forEach(f => f(b)) }

/** One-tap drum patterns, each added as its own layer (so you don't have to tap a hi-hat 64 times). */
export interface Pattern { id: string; label: string; voice: Voice; hits: [number, number][] }
const every = (n: number, off: number, v = 0.8, accent = 0): [number, number][] => Array.from({ length: 16 / n }, (_, i) => [off + i * n, accent && (off + i * n) % 4 === 0 ? accent : v] as [number, number])
export const PATTERNS: Pattern[] = [
  { id: 'hat8', label: 'Hi-hat 8ths', voice: 'hat', hits: every(2, 0, 0.6, 0.85) },
  { id: 'hatoff', label: 'Off-beat hi-hat', voice: 'open', hits: every(4, 2, 0.7) },
  { id: 'hat16', label: 'Hi-hat 16ths', voice: 'hat', hits: every(1, 0, 0.45, 0.8) },
  { id: 'hat4', label: 'Hi-hat on the beat', voice: 'hat', hits: every(4, 0, 0.75) },
  { id: 'kick4', label: 'Four-on-the-floor kick', voice: 'kick', hits: every(4, 0, 0.95) },
  { id: 'kickrock', label: 'Rock kick (1 and 3)', voice: 'kick', hits: [[0, 0.95], [8, 0.9], [10, 0.7]] },
  { id: 'snare24', label: 'Snare on 2 and 4', voice: 'snare', hits: [[4, 0.9], [12, 0.9]] },
  { id: 'clap24', label: 'Clap on 2 and 4', voice: 'clap', hits: [[4, 0.9], [12, 0.9]] },
  { id: 'ride4', label: 'Ride on the beat', voice: 'ride', hits: every(4, 0, 0.7) },
  { id: 'shaker16', label: 'Shaker 16ths', voice: 'shaker', hits: every(1, 0, 0.4, 0.7) },
  { id: 'tamb24', label: 'Tambourine on 2 and 4', voice: 'tamb', hits: [[4, 0.8], [12, 0.8]] },
]
export function patternLayer(p: Pattern, bars: number): DrumLayer {
  const one = Array(16).fill(0) as number[]
  for (const [s, v] of p.hits) one[s] = v
  return { id: newId(), label: p.label, rows: [{ voice: p.voice, steps: Array.from({ length: bars }, () => one).flat() }] }
}
/** Every drum row that plays: the grid plus the layers that aren't muted (with their volume). */
export function allRows(b: Beat): { voice: PadId; steps: number[]; gain: number; rat?: number[]; prob?: number[]; len?: number }[] {
  const vv = (v: string) => b.voiceVol?.[v] ?? 1
  const out: ReturnType<typeof allRows> = b.rows.filter(r => !r.mute).map(r => ({ voice: r.voice, steps: r.steps, gain: vv(r.voice), rat: r.rat, prob: r.prob, len: r.len }))
  for (const L of b.layers ?? []) if (!L.mute) for (const r of L.rows) if (!r.mute) out.push({ voice: r.voice, steps: r.steps, gain: (L.vol ?? 1) * vv(r.voice) })
  return out
}

/** Apply a change the assistant suggested (a new starter, tempo, key, swing, pattern layers) to the current beat. */
export function applyBeatChange(c: { starter?: string | null; bpm?: number | null; key?: string | null; minor?: boolean | null; patterns?: string[]; swing?: number | null }) {
  let b = c.starter ? STARTERS.find(s => s.id === c.starter)?.make() ?? loadBeat() : loadBeat()
  if (c.bpm) b = { ...b, bpm: Math.max(40, Math.min(220, Math.round(c.bpm))) }
  if (c.key) b = { ...b, key: c.key }
  if (c.minor !== undefined && c.minor !== null) b = { ...b, minor: c.minor }
  if (c.swing !== undefined && c.swing !== null) b = { ...b, swing: Math.max(0, Math.min(0.33, c.swing)) }
  for (const id of c.patterns ?? []) { const p = PATTERNS.find(x => x.id === id); if (p && !(b.layers ?? []).some(l => l.label === p.label)) b = { ...b, layers: [...(b.layers ?? []), patternLayer(p, b.bars)] } }
  pushBeat(b)
}

/** Auto-build a song from part A: B = a bigger chorus (crash on each 4 bars, open hats, a touch louder), C = a break
 *  (no kick, snare or clap), D = an ending (the last bar cut to one hit and a crash); played A A B A B C B D. */
export function buildSong(b0: Beat): Beat {
  const b = curPart(b0) === 'A' ? b0 : switchPart(b0, 'A')
  const n = totalSteps(b)
  const A: PartContent = { rows: b.rows, layers: b.layers ?? [], tracks: b.tracks }
  const clone = (c: PartContent): PartContent => JSON.parse(JSON.stringify(c)) as PartContent
  const add = (rows: DrumRow[], voice: Voice, f: (i: number) => number): DrumRow[] => {
    const steps = Array.from({ length: n }, (_, i) => f(i))
    return rows.some(r => r.voice === voice) ? rows.map(r => (r.voice === voice ? { ...r, steps: r.steps.map((v, i) => Math.max(v, steps[i])) } : r)) : [...rows, { voice, steps }]
  }
  const every = Math.min(n, 64)
  const B = clone(A)
  B.rows = add(add(B.rows, 'crash', i => (i % every === 0 ? 0.9 : 0)), 'open', i => (i % 4 === 2 ? 0.55 : 0))
  B.tracks = B.tracks.map(t => ({ ...t, vol: Math.min(1.3, t.vol * 1.12) }))
  const loud = ['kick', 'snare', 'clap']
  const C = clone(A)
  C.rows = C.rows.filter(r => !loud.includes(r.voice))
  C.layers = (C.layers ?? []).map(l => ({ ...l, rows: l.rows.filter(r => !loud.includes(r.voice)) }))
  const D = clone(A)
  const last = n - 16
  const cut = (r: DrumRow): DrumRow => ({ ...r, steps: r.steps.map((v, i) => (i > last ? 0 : v)) })
  D.rows = add(D.rows.map(cut), 'crash', i => (i === last ? 1 : 0))
  D.layers = (D.layers ?? []).map(l => ({ ...l, rows: l.rows.map(cut) }))
  D.tracks = D.tracks.map(t => ({ ...t, notes: t.notes.filter(x => x.s <= last) }))
  return { ...b, part: 'A', parts: { B, C, D }, chain: ['A', 'A', 'B', 'A', 'B', 'C', 'B', 'D'], chainOn: true }
}

/** Change the time signature: every row gets the new length (what was there is kept where it still fits). */
export function setTime(b: Beat, id: string): Beat {
  const nt = TIMES.find(t => t.id === id) ?? TIMES[0]
  if (nt.id === timeOf(b).id) return b
  const oldSpb = stepsPerBar(b), n = b.bars * nt.steps
  const map = (arr: number[] | undefined, fill: number) => arr ? Array.from({ length: n }, (_, i) => { const bar = Math.floor(i / nt.steps), k = i % nt.steps; return k < oldSpb ? arr[bar * oldSpb + k] ?? fill : fill }) : undefined
  const fixRow = (r: DrumRow): DrumRow => ({ ...r, steps: map(r.steps, 0)!, ...(r.rat ? { rat: map(r.rat, 1) } : {}), ...(r.prob ? { prob: map(r.prob, 1) } : {}), len: undefined })
  const fixTrack = (t: Track): Track => ({ ...t, len: undefined, notes: t.notes.map(x => { const bar = Math.floor(x.s / oldSpb), k = x.s % oldSpb; return k < nt.steps ? { ...x, s: bar * nt.steps + k } : null }).filter((x): x is PNote => !!x) })
  return { ...b, time: nt.id === '4/4' ? undefined : nt.id, swing: nt.perBeat === 3 || nt.perBeat === 6 ? 0 : b.swing, rows: b.rows.map(fixRow), layers: (b.layers ?? []).map(L => ({ ...L, rows: L.rows.map(fixRow) })), tracks: b.tracks.map(fixTrack), parts: undefined, chain: undefined, chainOn: false }
}
