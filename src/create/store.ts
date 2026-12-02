// Create Studio persistence & app-wide bridges:
//   - Motif Vault (kg:motifs): save 2-bar phrases from Write, Sketchpad, or Song -> Tab
//   - Taste Profile (kg:taste): learns from thumbs up / thumbs down ratings to steer scoreLine
//   - Interconnect Bus: Jam -> Create, Looper -> Sketchpad, Learn -> Create, Play -> Create, Remix -> Create
//   - Song-to-Course Coach & "Why does this work?" lesson matcher
import type { LNote, SeedMotif, TasteWeights } from '../compose/line'
import type { ModeId, ProgChord } from '../theory/progressions'
import type { Song } from '../tabs/model'
import { flatten } from '../tabs/model'
import type { StyleId } from '../compose/styles'

export interface MotifItem {
  id: string
  name: string
  style: string
  key: string
  seed: SeedMotif
  created: number
}

export type CreateSubTab = 'write' | 'song' | 'sketch' | 'vault' | 'creations'

export interface CreateIntent {
  tab?: CreateSubTab
  style?: StyleId | string
  tonic?: string
  mode?: ModeId
  bpm?: number
  chords?: ProgChord[]
  difficulty?: 'beginner' | 'regular'
  chordLayer?: boolean
  bars?: number
  /** pre-loaded melody from Remix, Play trouble-bar drill, or Sketchpad */
  lockedMelody?: LNote[]
  /** pre-loaded audio blob or note events from Jam Looper -> Sketchpad */
  sketchNotes?: { t: number; dur: number; midi: number }[]
  /** title hint (e.g. from Remix or Trouble-Bar drill) */
  title?: string
  /** YouTube query or URL to open straight in Song -> Tab */
  youtubeQuery?: string
  /** optional note banner explaining where the jump came from */
  banner?: string
}

const MOTIF_KEY = 'kg:motifs'
const TASTE_KEY = 'kg:taste'

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) as T : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage full */ }
}

// ───────── Motif Vault
const motifListeners = new Set<() => void>()
export function onMotifs(f: () => void) { motifListeners.add(f); return () => { motifListeners.delete(f) } }
export function loadMotifs(): MotifItem[] { return readJson<MotifItem[]>(MOTIF_KEY, []) }

export function saveMotif(item: Omit<MotifItem, 'id' | 'created'>): MotifItem {
  const list = loadMotifs()
  const full: MotifItem = { ...item, id: `m:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 6)}`, created: Date.now() }
  writeJson(MOTIF_KEY, [full, ...list].slice(0, 60))
  motifListeners.forEach(f => f())
  return full
}

export function deleteMotif(id: string) {
  const list = loadMotifs().filter(m => m.id !== id)
  writeJson(MOTIF_KEY, list)
  motifListeners.forEach(f => f())
}

// ───────── Taste Profile (👍 / 👎 learning)
export interface TasteState extends TasteWeights {
  likes: number
  dislikes: number
}

const DEFAULT_TASTE: TasteState = { density: 0, leapBias: 0, liftBias: 0, likes: 0, dislikes: 0 }

export function loadTaste(): TasteState {
  return { ...DEFAULT_TASTE, ...readJson<Partial<TasteState>>(TASTE_KEY, {}) }
}

export function resetTaste(): TasteState {
  writeJson(TASTE_KEY, DEFAULT_TASTE)
  return DEFAULT_TASTE
}

/** Update taste weights gently from a 👍 (liked=true) or 👎 (liked=false) reaction to a melody. */
export function recordTaste(liked: boolean, notes: LNote[], bars: number): TasteState {
  const cur = loadTaste()
  const ms = notes.filter(n => n.want !== 'x').map(n => n.midi)
  if (ms.length < 2) return cur
  const dir = liked ? 1 : -1
  const notesPerBar = ms.length / Math.max(1, bars)
  const denseSignal = Math.max(-1, Math.min(1, (notesPerBar - 5) / 4))
  let leaps = 0
  for (let i = 1; i < ms.length; i++) if (Math.abs(ms[i] - ms[i - 1]) > 4) leaps++
  const leapSignal = Math.max(-1, Math.min(1, (leaps / (ms.length - 1) - 0.25) * 3))
  const avgMidi = ms.reduce((a, b) => a + b, 0) / ms.length
  const liftSignal = Math.max(-1, Math.min(1, (avgMidi - 64) / 8))
  const clamp = (v: number) => Math.max(-1, Math.min(1, Math.round(v * 100) / 100))
  const next: TasteState = {
    density: clamp(cur.density + dir * denseSignal * 0.18),
    leapBias: clamp(cur.leapBias + dir * leapSignal * 0.18),
    liftBias: clamp(cur.liftBias + dir * liftSignal * 0.15),
    likes: cur.likes + (liked ? 1 : 0),
    dislikes: cur.dislikes + (liked ? 0 : 1),
  }
  writeJson(TASTE_KEY, next)
  return next
}

// ───────── Create Deep-Link Bus
let pendingIntent: CreateIntent | null = null
const intentListeners = new Set<(i: CreateIntent) => void>()

export function onCreateIntent(f: (i: CreateIntent) => void) {
  intentListeners.add(f)
  return () => { intentListeners.delete(f) }
}

export function emitCreateIntent(intent: CreateIntent) {
  pendingIntent = intent
  intentListeners.forEach(f => f(intent))
}

export function takePendingCreateIntent(): CreateIntent | null {
  const p = pendingIntent
  pendingIntent = null
  return p
}

// ───────── "Why does this work?" Lesson Mapper (Create -> Learn)
export interface LessonLink {
  id: string
  title: string
  why: string
}

const STYLE_LESSON: Record<string, LessonLink> = {
  fingerstyle: { id: 'fs2-cirillo', title: 'Marco Cirillo Melodic Style & Harmonics', why: 'Cascading p-i-m-a arpeggios, add9/sus2 voicings, and natural harmonics' },
  travis: { id: 'fs2-travis', title: 'Travis / Chet Atkins Alternating Thumb', why: 'Locking the root-fifth thumb engine while the melody floats on top' },
  emmanuel: { id: 'fs3-boomchuck', title: 'Boom-Chuck Grooves (Tommy Emmanuel)', why: 'Palm-muted boom-chuck thumb, walking bass transitions & syncopated accents' },
  popfinger: { id: 'fs2-pop', title: 'Pop Fingerstyle Arrangements', why: 'Placing vocal hooks on the top strings over a steady acoustic groove' },
  folkfinger: { id: 'fs1-folk', title: 'Folk Fingerpicking & Open Drones', why: 'Rolling arpeggio patterns, open drone strings, and chordal hammer-ons' },
  celtic: { id: 'fs3-celtic', title: 'Celtic Fingerstyle in Standard Tuning', why: 'Modal Dorian/Mixolydian shapes, open E/A/D bass drones, and grace ornaments' },
  jazzcm: { id: 'fs4-jazz1', title: 'Jazz Chord Melody: Shell Voicings', why: 'Placing 3rd-and-7th guide tones directly beneath the melody line' },
  ballad: { id: 'fs1-ballad', title: 'Ballad Chord Melody Foundations', why: 'Singing melodies with generous sustain over a clean beat-1 bass foundation' },
  classical: { id: 'fs1-arpeggios', title: 'Open Arpeggios & Voice Separation', why: 'Classical p-i-m-a finger independence and clean treble/bass balance' },
}

export function whyLessonFor(styleId: string): LessonLink {
  return STYLE_LESSON[styleId] ?? { id: 'fs1-pima', title: 'Right-Hand Foundations (p i m a)', why: 'Building clean tone and finger independence for any chord-melody piece' }
}

// ───────── Song-to-Course Coach (inspects a tab's real techniques & recommends prep lessons)
export function coursePrepForSong(song: Song, styleId?: string): LessonLink[] {
  const track = song.tracks[0]
  if (!track) return [STYLE_LESSON.fingerstyle]
  const flats = flatten(track)
  const picks: LessonLink[] = []
  const add = (l: LessonLink) => { if (!picks.some(x => x.id === l.id)) picks.push(l) }

  if (styleId && STYLE_LESSON[styleId]) add(STYLE_LESSON[styleId])

  let hasSimultaneous = false, hasHarmonics = false, hasLegato = false, hasPm = false, maxFret = 0, alternatingBass = 0, lastBassStr = -1
  for (const f of flats) {
    if (f.step.notes.length >= 2) hasSimultaneous = true
    for (const n of f.step.notes) {
      if (n.fret > maxFret) maxFret = n.fret
      if (n.tech?.includes('harm')) hasHarmonics = true
      if (n.tech?.includes('h') || n.tech?.includes('p')) hasLegato = true
      if (n.tech?.includes('pm')) hasPm = true
      if (n.string <= 2) {
        if (lastBassStr >= 0 && lastBassStr !== n.string) alternatingBass++
        lastBassStr = n.string
      }
    }
  }
  if (alternatingBass >= 4) add(STYLE_LESSON.travis)
  if (hasPm) add(STYLE_LESSON.emmanuel)
  if (hasSimultaneous) add({ id: 'fs2-syncopation', title: 'Pinches & Off-Beat Syncopation', why: 'Coordinating thumb bass with simultaneous pinches and off-beat melody notes' })
  if (hasHarmonics) add(STYLE_LESSON.fingerstyle)
  if (hasLegato) add(STYLE_LESSON.celtic)
  if (maxFret >= 7) add({ id: 'fs3-caged', title: 'Movable CAGED Chord-Melody Shapes', why: 'Keeping the melody on top smoothly as your hand climbs past fret 5' })
  if (picks.length < 2) add({ id: 'fs1-pima', title: 'Right-Hand Foundations (p i m a)', why: 'Home-string finger assignment and clean fingerstyle attack' })
  return picks.slice(0, 4)
}
