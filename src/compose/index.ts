// The composer: licks and solos, riffs and rhythm parts, over a progression (from Jam) or the style's own chords,
// in any key, on any tuning. Writes many versions and keeps the most musical one that also sits well on the neck.
import { lickSong, type LickEvent } from '../licks/notation'
import { keyLabel } from '../licks/generator'
import type { Song } from '../tabs/model'
import type { ModeId, ProgChord } from '../theory/progressions'
import { pcName, pc } from '../theory/notes'
import { keyInfo, mod, styleProgression, timeline, type CChord } from './harmony'
import { rng, scoreLine, writeLine, type LNote, type LineOptions, type SeedMotif, type SongForm, type TasteWeights } from './line'
import { placeLine } from './fret'
import { makeRiff } from './riff'
import { arrangeEvents, placeArranged, type ArrLevel } from './arrange'
import { isFingerstyle, style, type StyleDef, type StyleId } from './styles'
import { assignPima, assessPlayability, type PlayabilitySummary } from '../create/pima'

export type Part = 'lead' | 'riff' | 'melody'
export type Difficulty = 'beginner' | 'regular'

export interface ComposeOptions {
  style: StyleId | string
  part: Part
  tonic: string
  mode?: ModeId
  /** the progression (Jam's); without it the style's own progression in this key */
  chords?: ProgChord[]
  bars: number
  level: 1 | 2 | 3
  seed: number
  /** the instrument's tuning, low string first */
  tuning: number[]
  bpm?: number
  /** chord melody: melody only, melody + bass, or the full arrangement */
  arrange?: ArrLevel
  /** explicit Beginner vs Regular mode (overrides level/arrange defaults cleanly for Create) */
  difficulty?: Difficulty
  /** toggle chord/bass layer on or off while keeping the melody */
  chordLayer?: boolean
  /** song-level structure: auto, 8-bar AABA, or Verse -> Chorus */
  form?: SongForm
  /** taste memory weights from 👍/👎 ratings */
  taste?: TasteWeights
  /** Motif Vault seed to weave into the generated melody */
  seedMotif?: SeedMotif
  /** keep an existing melody fixed while changing style, chords, difficulty, or chord layer */
  lockedMelody?: LNote[]
  /** beats in a bar (3 for a waltz); the style's own otherwise */
  meter?: number
  /** force the capo (songbook pieces keep one capo for every section) */
  capo?: number
  /** instrument id for playability scoring */
  instId?: string
}

export interface Composed {
  song: Song
  capo: number
  /** human-friendly capo hint when capo > 0, e.g. "Capo 3 · Play in C" */
  capoHint: string
  key: string
  minor: boolean
  tuning: number[]
  style: StyleDef
  chords: string[]
  /** the underlying melody notes (so Lock Melody, A/B compare, and bar reroll preserve it) */
  melody: LNote[]
  playability: PlayabilitySummary
}

const STANDARD = [40, 45, 50, 55, 59, 64]
const isStandard = (t: number[]) => t.length === 6 && t.every((m, i) => m === STANDARD[i])
const MINORISH: ModeId[] = ['minor', 'dorian', 'phrygian', 'harmonic']

/** The tuning a style is played in on this instrument (slack key retunes a guitar to open G). */
export function tuningFor(st: StyleDef, tuning: number[]): number[] {
  return st.tuning && isStandard(tuning) ? st.tuning : tuning
}

/** Open-string styles (and Beginner mode): find the capo that puts the key in lush open C, G, D, A or E shapes. */
export function capoFor(st: StyleDef, tuning: number[], tonic: number, minor: boolean, forceOpen = false): number {
  if (!forceOpen && st.moves !== 'open' && st.open < .6) return 0
  const steps = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
  // Friendly guitar open keys: C(0), D(2), E(4), G(7), A(9) for major; A(9), D(2), E(4) for minor
  const sweet = minor ? [4, 9, 2] : [0, 7, 2, 9, 4]
  let best = 0, bestC = Infinity
  for (let c = 0; c <= 7; c++) {
    const written = mod(tonic - c)
    const scale = steps.map(x => mod(written + x))
    const fit = tuning.filter(t => scale.includes(mod(t))).length
    const rootOpen = tuning.some(t => mod(t) === written) ? 1 : 0
    const sweetBonus = sweet.includes(written) ? 1.4 : 0
    const cost = (tuning.length - fit) * 2 - rootOpen * 1.5 - sweetBonus + c * .42
    if (cost < bestC) { bestC = cost; best = c }
  }
  return best
}

/** Format a friendly capo hint, e.g. "Capo 3 · Play in C". */
export function formatCapoHint(capo: number, tonic: string, minor: boolean): string {
  if (capo <= 0) return ''
  const writtenPc = mod(pc(tonic) - capo)
  const writtenName = pcName(writtenPc, false) + (minor ? 'm' : '')
  return `Capo ${capo} · Play in ${writtenName}`
}

/** Simplify jazz/extended chord symbols for Beginner mode (e.g. Cmaj7 -> C, Am9 -> Am, G13 -> G7). */
export function simplifyChordSymbol(sym: string): string {
  const m = /^([A-G][#b]?)(.*)$/.exec(sym.trim())
  if (!m) return sym
  const [, root, rest] = m
  if (/^m(?!aj)/i.test(rest)) return `${root}m`
  if (/^(7|9|11|13|alt)/i.test(rest)) return `${root}7`
  return root
}

/** Simplify a ProgChord array for Beginner mode while preserving durations. */
export function simplifyProgChords(chords: ProgChord[]): ProgChord[] {
  return chords.map(c => ({ ...c, symbol: simplifyChordSymbol(c.symbol) }))
}

/** clip overlaps and keep notes playable */
function tidy(notes: LNote[], lo: number, hi: number): LNote[] {
  const s = notes.filter(n => n.dur > 1e-3 && (n.want === 'x' || (n.midi >= lo && n.midi <= hi))).sort((a, b) => a.at - b.at)
  const out: LNote[] = []
  for (const n of s) {
    const p = out[out.length - 1]
    if (p && n.at < p.at + p.dur - 1e-6) {
      p.dur = Math.round((n.at - p.at) * 1e4) / 1e4
      if (p.dur <= 1e-3) out.pop()
    }
    out.push({ ...n, under: n.under !== undefined && n.under >= lo ? n.under : undefined })
  }
  return out
}

/** Simplify fast melody runs for Beginner mode: merge sub-eighth runs onto the eighth/quarter grid. */
function simplifyMelodyForBeginner(notes: LNote[]): LNote[] {
  const out: LNote[] = []
  for (const n of notes) {
    if (n.want === 'x') continue
    const prev = out[out.length - 1]
    if (prev && n.at - prev.at < 0.45 && !n.strong) {
      prev.dur = Math.round((prev.dur + n.dur) * 1e4) / 1e4
      continue
    }
    out.push({ ...n, under: undefined, want: n.want === 'harm' ? undefined : n.want })
  }
  return out
}

export function lineOptions(
  st: StyleDef,
  tl: CChord[],
  tonic: string,
  mode: ModeId,
  bars: number,
  level: 1 | 2 | 3,
  eff: number[],
  meter: number,
  singable = false,
  extra?: { form?: SongForm; taste?: TasteWeights; seedMotif?: SeedMotif; beginner?: boolean },
): LineOptions {
  const n = eff.length
  const zl = extra?.beginner ? 0 : st.zone[0]
  const zh = extra?.beginner ? 5 : st.zone[1]
  const lo = eff[0] + (extra?.beginner || st.moves === 'open' ? 0 : Math.max(0, zl - 2))
  const hi = eff[n - 1] + (extra?.beginner ? 5 : Math.min(zh, n === 4 ? 15 : 22))
  const ref = eff[Math.max(0, n - 3)]
  const center = extra?.beginner
    ? Math.round(ref + 3) + (singable ? 2 : 0)
    : Math.round(st.moves === 'open' ? ref + 4 : ref + zl + (zh - zl) * .38 + 1) + (singable ? 3 : 0)
  return {
    st,
    key: keyInfo(tonic, mode),
    tl,
    bars,
    level: extra?.beginner ? 1 : level,
    meter,
    lo,
    hi: Math.max(hi, lo + 12),
    center: Math.min(center, hi - (extra?.beginner ? 3 : 5)),
    singable,
    form: extra?.form,
    taste: extra?.taste,
    seedMotif: extra?.seedMotif,
  }
}

function applyChordLabels(song: Song, tl: CChord[], meter: number) {
  const bars0 = song.tracks[0].bars
  for (const c of tl) {
    const b = Math.floor(c.start / meter + 1e-6)
    const bar = bars0[b]
    if (!bar) continue
    let t = b * meter
    for (const s of bar.steps) {
      if (c.start >= t - 1e-6 && c.start < t + s.dur - 1e-6) { s.chord ??= c.name; break }
      t += s.dur
    }
  }
}

/** Licks, solos, riffs and chord melodies. */
export function compose(o: ComposeOptions): Composed {
  const st = style(o.style)
  const beginner = o.difficulty === 'beginner' || (o.difficulty === undefined && o.level === 1 && o.arrange === 'bass')
  const mode: ModeId = o.mode ?? (st.minor ? 'minor' : 'major')
  const minor = MINORISH.includes(mode)
  const rawChords = o.chords?.length ? o.chords : styleProgression(st, o.tonic, mode)
  const chords = beginner ? simplifyProgChords(rawChords) : rawChords
  const meter = o.meter ?? st.meter ?? 4
  const bars = Math.max(1, Math.min(32, o.bars))
  const tl = timeline(chords, o.tonic, mode, bars, meter)
  const tuning = tuningFor(st, o.tuning)
  const capo = o.capo ?? capoFor(st, tuning, pc(o.tonic), minor, beginner)
  const eff = tuning.map(t => t + capo)
  const key = keyLabel(o.tonic, minor)
  const capoHint = formatCapoHint(capo, o.tonic, minor)
  let events: LickEvent[] = []
  let chosenMelody: LNote[] = []

  // Resolve arrangement level from explicit chordLayer + difficulty, or legacy arrange option
  let arrLevel: ArrLevel = o.arrange ?? (o.level === 1 ? 'bass' : 'full')
  if (o.chordLayer === false) arrLevel = 'melody'
  else if (o.chordLayer === true) arrLevel = beginner ? 'bass' : 'full'
  else if (o.difficulty === 'beginner' && arrLevel === 'full') arrLevel = 'bass'
  else if (o.difficulty === 'regular' && o.arrange === undefined) arrLevel = 'full'

  const fingerStyle = isFingerstyle(st.id) || st.id === 'slackkey'
  const arranged = o.part === 'melody' || (o.part === 'lead' && fingerStyle) || o.chordLayer !== undefined

  if (arranged) {
    const singable = o.part === 'melody' || fingerStyle
    const lo = lineOptions(st, tl, o.tonic, mode, bars, singable ? (Math.min(o.level, 2) as 1 | 2) : o.level, eff, meter, singable, {
      form: o.form,
      taste: o.taste,
      seedMotif: o.seedMotif,
      beginner,
    })
    if (o.lockedMelody?.length) {
      const r = rng(o.seed)
      const base = beginner ? simplifyMelodyForBeginner(o.lockedMelody) : o.lockedMelody
      const notes = tidy(base, eff[0], eff[eff.length - 1] + (beginner ? 8 : 17))
      const evs = arrangeEvents(notes, tl, st.melody, arrLevel, eff, meter, r)
      const placed = placeArranged(evs, eff, st, beginner)
      const lead = evs.length && evs[0].at > 1e-6 ? [{ notes: [], dur: evs[0].at }] : []
      events = [...lead, ...placed.events]
      chosenMelody = o.lockedMelody
    } else {
      let best: { ev: LickEvent[]; score: number; mel: LNote[] } | null = null
      for (let t = 0; t < 16; t++) {
        const r = rng(o.seed + t * 7919)
        const rawNotes = writeLine(r, lo)
        const base = beginner ? simplifyMelodyForBeginner(rawNotes) : rawNotes
        const notes = tidy(base, eff[0], eff[eff.length - 1] + (beginner ? 8 : 17))
        if (notes.length < 2) continue
        const evs = arrangeEvents(notes, tl, st.melody, arrLevel, eff, meter, r)
        const placed = placeArranged(evs, eff, st, beginner)
        if (!placed.events.some(e => e.notes.length)) continue
        const lead = evs.length && evs[0].at > 1e-6 ? [{ notes: [], dur: evs[0].at }] : []
        // Penalise large stretches in playability check
        let stretchPen = 0
        for (const pe of placed.events) {
          const fr = pe.notes.filter(x => x.fret > 0).map(x => x.fret)
          if (fr.length > 1) {
            const sp = Math.max(...fr) - Math.min(...fr)
            if (sp > (beginner ? 3 : 4)) stretchPen += (sp - (beginner ? 3 : 4)) * 3
          }
        }
        const score = scoreLine(notes, lo) - placed.cost * 1.2 - stretchPen
        if (!best || score > best.score) best = { ev: [...lead, ...placed.events], score, mel: rawNotes }
      }
      events = best?.ev ?? []
      chosenMelody = best?.mel ?? []
    }
  } else if (o.part === 'riff' && ['power', 'gallop', 'djent', 'funk16', 'skank', 'dub'].includes(st.riff)) {
    events = makeRiff(st.riff, tl, bars, meter, eff, o.level, rng(o.seed))
  } else {
    const lo = lineOptions(st, tl, o.tonic, mode, bars, o.level, eff, meter, false, { form: o.form, taste: o.taste, seedMotif: o.seedMotif, beginner })
    let best: { ev: LickEvent[]; score: number; mel: LNote[] } | null = null
    const tries = bars > 8 ? 12 : 24
    for (let t = 0; t < tries; t++) {
      const r = rng(o.seed + t * 7919)
      const rawNotes = writeLine(r, lo)
      const notes = tidy(rawNotes, eff[0], eff[eff.length - 1] + 24)
      if (notes.length < 2) continue
      const placed = placeLine(notes, tuning, st, r, meter, capo)
      if (!placed.events.some(e => e.notes.length)) continue
      const score = scoreLine(notes, lo) - placed.cost * 1.5
      if (!best || score > best.score) best = { ev: placed.events, score, mel: rawNotes }
    }
    events = best?.ev ?? []
    chosenMelody = best?.mel ?? []
  }

  if (!events.some(e => e.notes.length)) events = fallback(tl, eff, bars, meter)
  const kind = o.part === 'riff' ? 'riff' : o.part === 'melody' ? 'chord melody' : bars <= 2 ? 'lick' : 'solo'
  const short = st.label.replace(/ \(.*\)$/, '')
  const diffTag = o.difficulty === 'beginner' ? ' · Beginner' : ''
  const title = o.part === 'melody'
    ? `Chord melody (${short}${diffTag}) in ${key}: ${chords.map(c => c.symbol).join(' – ')}`
    : `${short} ${kind}${diffTag} in ${key}`
  const tempo = Math.round((o.bpm ?? st.bpm) * (beginner ? .82 : o.level === 1 ? .85 : o.level === 3 ? 1.08 : 1))
  const song = lickSong(events, { tuning, capo, title, tempo, program: st.program, meter })
  applyChordLabels(song, tl, meter)
  if (fingerStyle || o.part === 'melody') assignPima(song.tracks[0])
  const playability = assessPlayability(song, o.instId)
  return { song, capo, capoHint, key, minor, tuning, style: st, chords: chords.map(c => c.symbol), melody: chosenMelody, playability }
}

/** Re-roll just a single bar of a melody while keeping every other bar intact. */
export function rerollBarMelody(melody: LNote[], barIdx: number, o: ComposeOptions): LNote[] {
  const meter = o.meter ?? style(o.style).meter ?? 4
  const start = barIdx * meter
  const end = start + meter
  const fresh = compose({ ...o, lockedMelody: undefined, seed: o.seed + (barIdx + 1) * 104729 }).melody
  const kept = melody.filter(n => n.at < start - 1e-6 || n.at >= end - 1e-6)
  const replacement = fresh.filter(n => n.at >= start - 1e-6 && n.at < end - 1e-6)
  return [...kept, ...replacement].sort((a, b) => a.at - b.at)
}

/** Parse any chord symbol (e.g. "Am7", "G", "F#m9", "D/F#") into a valid ProgChord for timeline/Jam. */
export function symbolToProgChord(sym: string, tonic = 'C', beats = 4): ProgChord {
  const clean = sym.trim().split('/')[0]
  const m = /^([A-G][#b]?)(.*)$/.exec(clean)
  const root = m ? m[1] : tonic
  const type = m ? m[2] : ''
  const semi = mod(pc(root) - pc(tonic))
  return { symbol: sym.trim() || root, root, semi, type, roman: '', beats }
}

/** Extract the top melody voice and chord progression from any Song so it can be Remixed into any fingerstyle style. */
export function extractMelodyFromSong(song: Song, tonic = 'G'): { melody: LNote[]; chords: ProgChord[]; bars: number; meter: number } {
  const track = song.tracks[0]
  const meter = song.meter ?? 4
  if (!track || !track.bars.length) return { melody: [], chords: [], bars: 4, meter }
  const melody: LNote[] = []
  const chords: ProgChord[] = []
  let lastChord = ''
  track.bars.forEach((bar, bi) => {
    let bt = bi * meter
    let barChord = ''
    for (const step of bar.steps) {
      if (step.chord && !barChord) barChord = step.chord
      if (step.notes.length) {
        const top = step.notes.reduce((a, b) => (b.midi > a.midi ? b : a), step.notes[0])
        melody.push({
          at: Math.round(bt * 1000) / 1000,
          dur: Math.max(0.25, step.dur),
          midi: top.midi,
          strong: Math.abs(bt - Math.round(bt)) < 1e-6 && Math.round(bt) % 2 === 0,
          role: 'chord',
        })
      }
      bt += step.dur
    }
    const sym = barChord || lastChord || tonic
    lastChord = sym
    chords.push(symbolToProgChord(sym, tonic, meter))
  })
  return { melody, chords, bars: track.bars.length, meter }
}

/** Arrange an external melody (from YouTube analysis, Sketchpad, or Remix) into a playable fingerstyle Song. */
export function arrangeMelodyToSong(o: {
  title: string
  melody: LNote[]
  chords: ProgChord[]
  tonic: string
  mode?: ModeId
  styleId: StyleId | string
  difficulty: Difficulty
  chordLayer: boolean
  tuning: number[]
  bpm: number
  meter?: number
  seed?: number
  capo?: number
  instId?: string
}): Composed {
  const meter = o.meter ?? 4
  const bars = Math.max(1, Math.min(32, o.chords.length || Math.ceil(Math.max(...o.melody.map(n => n.at + n.dur), meter) / meter)))
  const res = compose({
    style: o.styleId,
    part: 'melody',
    tonic: o.tonic,
    mode: o.mode ?? 'major',
    chords: o.chords,
    bars,
    level: o.difficulty === 'beginner' ? 1 : 2,
    difficulty: o.difficulty,
    chordLayer: o.chordLayer,
    lockedMelody: o.melody,
    seed: o.seed ?? 17,
    tuning: o.tuning,
    bpm: o.bpm,
    meter,
    capo: o.capo,
    instId: o.instId,
  })
  res.song.title = o.title
  return res
}

/** Never nothing: the chord roots, one per beat, as a last resort. */
function fallback(tl: CChord[], eff: number[], bars: number, meter: number): LickEvent[] {
  const ev: LickEvent[] = []
  for (let t = 0; t < bars * meter; t++) {
    const c = tl.find(x => t >= x.start && t < x.start + x.beats) ?? tl[0]
    const s = eff.findIndex(o => { const f = mod(c.root - o); return f <= 7 })
    const ss = s < 0 ? 0 : Math.min(s + 1, eff.length - 1)
    ev.push({ notes: [{ string: ss, fret: mod(c.root - eff[ss]) }], dur: 1 })
  }
  return ev
}
