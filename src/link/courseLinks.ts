// Cross-App & Cross-Course Linking Engine:
// Connects ALL 11 courses (Theory Levels 1-8 + Technique, Soloing & Improvising, Bluegrass, Acoustic,
// Melodic Prog, Fingerstyle, Slack Key, Funk, Neo-Soul, Reggae) + Sing + Paid Video Courses + every hands-on
// tool (Melodic Improv Gym, Fretboard Game, Speed Builder, Scales & Modal Drone, Strum Machine, AI Beat Maker,
// Voice Studio, Looper, Harmonic Flow, Circle, Fills, Target Notes, Coach, Play, Riff Scanner).
import { COURSE, PATHS, PATH_NAMES, courseLesson, lessonPlace } from '../course'
import { lessonProgress } from '../course/progress'
import type { CourseLesson } from '../course/types'
import type { TroubleKind } from '../coach/trouble'
import type { CardId } from '../float/bus'
import type { Go } from '../learn/path'
import { LICKS } from '../licks/library'
import { SHARPS } from '../theory/notes'
import type { SongDoc } from '../tabs/library'

export type CourseKey = 'theory' | keyof typeof PATHS

export interface CourseCombo {
  id: string
  name: string
  tagline: string
  courses: CourseKey[]
  labs: string[]
}

/** 6 ready-made 2-to-3-course Guitar Journey Combos (users can pick one, switch anytime, or star custom courses). */
export const COURSE_COMBOS: CourseCombo[] = [
  {
    id: 'melodic-lead',
    name: 'Melodic Lead & Modern Soloist',
    tagline: 'Expressive, vocal solos across the neck with modal colour and clean speed.',
    courses: ['improv', 'technique', 'prog'],
    labs: ['Melodic Improv Gym', 'Speed Builder', 'Modal Drone', 'Plini / Mancuso Fills'],
  },
  {
    id: 'campfire-songwriter',
    name: 'Campfire & Songwriter',
    tagline: 'Confident strumming, fingerpicking, songwriting chords, and singing while playing.',
    courses: ['acoustic', 'fingerstyle', 'theory'],
    labs: ['Strum Machine', 'Sing & Play', 'Harmonic Flow', 'Voice Studio'],
  },
  {
    id: 'pocket-groove',
    name: 'Pocket & Groove Player',
    tagline: 'Tight 16th-note pocket, juicy chord embellishments, double stops, and band feel.',
    courses: ['funk', 'neosoul', 'reggae'],
    labs: ['AI Beat Maker', '4-Track Looper', 'Voice Studio Drumify', 'Mayer / Asato Fills'],
  },
  {
    id: 'roots-island',
    name: 'Roots, Flatpicking & Island',
    tagline: 'Crisp bluegrass flatpicking speed paired with lush open-tuning Hawaiian slack key.',
    courses: ['bluegrass', 'slackkey', 'technique'],
    labs: ['Speed Builder', 'Open-G Tuner', 'Bluegrass Fills', 'My Books'],
  },
  {
    id: 'fretboard-master',
    name: 'Complete Fretboard Master',
    tagline: 'Unlock the whole neck so you understand every chord, interval, and scale shape.',
    courses: ['theory', 'improv', 'technique'],
    labs: ['Fretboard Game', 'Circle of Fifths', 'CAGED Warmup', 'Arpeggio Connector'],
  },
  {
    id: 'song-first',
    name: 'Song-First Player',
    tagline: 'Pick real songs and scanned riffs; let Play & Coach pull in the exact lessons you need.',
    courses: ['theory', 'technique', 'improv'],
    labs: ['Play & Coach', 'Riff Scanner', 'Skills in This Song', 'Strum Machine'],
  },
]

const ACTIVE_COURSES_KEY = 'kg:activeCourses'
const ACTIVE_COMBO_KEY = 'kg:courseCombo'

export function loadActiveCourses(): CourseKey[] {
  try {
    const raw = localStorage.getItem(ACTIVE_COURSES_KEY)
    if (raw) {
      const arr = JSON.parse(raw) as CourseKey[]
      if (Array.isArray(arr) && arr.length) return arr
    }
  } catch { /* ignore */ }
  return ['theory', 'technique', 'improv']
}

export function saveActiveCourses(courses: CourseKey[], comboId = 'custom') {
  const uniq = [...new Set(courses)]
  try {
    localStorage.setItem(ACTIVE_COURSES_KEY, JSON.stringify(uniq.length ? uniq : ['theory']))
    localStorage.setItem(ACTIVE_COMBO_KEY, JSON.stringify(comboId))
  } catch { /* full */ }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event('kg-active-courses'))
  }
}

export function loadActiveComboId(): string {
  try {
    const raw = localStorage.getItem(ACTIVE_COMBO_KEY)
    return raw ? (JSON.parse(raw) as string) : 'fretboard-master'
  } catch {
    return 'fretboard-master'
  }
}

export function selectCourseCombo(comboId: string): CourseCombo | null {
  const found = COURSE_COMBOS.find(c => c.id === comboId)
  if (!found) return null
  saveActiveCourses(found.courses, found.id)
  return found
}

export function hasChosenActiveCourses(): boolean {
  try { return !!localStorage.getItem(ACTIVE_COURSES_KEY) } catch { return false }
}

export function courseDisplayName(k: CourseKey): string {
  return k === 'theory' ? 'Theory (Levels 1–8)' : PATH_NAMES[k]
}

export function allCourseLessons(): CourseLesson[] {
  return [...COURSE, ...Object.values(PATHS).flat()]
}

import { liveCourseKeys } from './videoMoments'

function lessonsInCourse(k: CourseKey): CourseLesson[] {
  return k === 'theory' ? COURSE : (PATHS[k] ?? [])
}

function isCourseAvailableForPlan(k: CourseKey): boolean {
  if (liveCourseKeys().includes(k)) return true
  try { if (localStorage.getItem('kg:previewPaths') === '1') return true } catch { /* ignore */ }
  // Also include if the guitarist has already started any lesson inside this course
  return lessonsInCourse(k).some(l => {
    const p = lessonProgress(l.id)
    return Boolean(p.done || p.steps.length > 0)
  })
}

/** Picks the next unfinished lesson from the user's active Guitar Journey Combo (in-progress first, then next unstarted). */
export function nextCourseLessonForActive(): { course: CourseKey; courseName: string; lesson: CourseLesson; inProgress: boolean } | null {
  const active = loadActiveCourses().filter(isCourseAvailableForPlan)
  if (!active.length) return null
  // First pass: prefer a lesson already started so Today's Practice finishes what you began
  for (const k of active) {
    const list = lessonsInCourse(k)
    const started = list.find(l => {
      const p = lessonProgress(l.id)
      return !p.done && p.steps.length > 0
    })
    if (started) return { course: k, courseName: courseDisplayName(k), lesson: started, inProgress: true }
  }
  // Second pass: next unstarted lesson in the first active course with remaining lessons
  for (const k of active) {
    const list = lessonsInCourse(k)
    const next = list.find(l => !lessonProgress(l.id).done)
    if (next) return { course: k, courseName: courseDisplayName(k), lesson: next, inProgress: false }
  }
  return null
}

// =====================================================================================
// 1. Pre-Tuned Hands-On Practice Tools for ANY Lesson (Popup-First + Full-Screen Go)
// =====================================================================================
export interface LessonToolLink {
  id: string
  label: string
  why: string
  /** Opens as a floating popup right over the lesson when present! */
  cardId?: CardId
  /** Full-screen destination (also used by ↗ Full Screen, saving exact CourseReturnPoint) */
  fullGo: Go
  /** Optional localStorage pre-configuration applied right before opening the tool */
  preset?: {
    improvGame?: string
    improvStyle?: string
    fretLens?: 'notes' | 'intervals' | 'chordtones' | 'degrees' | 'triads'
    scaleId?: string
    keyRoot?: string
    minor?: boolean
    bpm?: number
    strumStyle?: string
    tuningNote?: string
  }
}

export interface LessonGrooveDefaults {
  key: string
  minor: boolean
  scale: string
  chords: string[]
  style: string
  bpm: number
}

/** Infer musical defaults (key, scale, progression, style, BPM) for any lesson across all 11 courses! */
export function lessonGrooveDefaults(lesson: CourseLesson, rootPc = 9): LessonGrooveDefaults {
  const t = new Set(lesson.topics.map(x => x.toLowerCase()))
  const key = SHARPS[((rootPc % 12) + 12) % 12]
  const c = lesson.course ?? 'theory'

  if (t.has('dorian')) return { key, minor: true, scale: 'dorian', chords: [`${key}m7`, `${SHARPS[(rootPc + 5) % 12]}7`], style: 'dorian', bpm: 95 }
  if (t.has('mixolydian')) return { key, minor: false, scale: 'mixolydian', chords: [`${key}7`, `${SHARPS[(rootPc + 10) % 12]}`, `${SHARPS[(rootPc + 5) % 12]}`], style: 'mixolydian', bpm: 100 }
  if (t.has('lydian')) return { key, minor: false, scale: 'lydian', chords: [`${key}maj7`, `${SHARPS[(rootPc + 2) % 12]}`], style: 'lydian', bpm: 92 }
  if (t.has('hexatonic') || c === 'prog') return { key, minor: true, scale: 'minor hexatonic', chords: [`${key}m9`, `${SHARPS[(rootPc + 8) % 12]}maj7`, `${SHARPS[(rootPc + 5) % 12]}maj7`], style: 'modernfusion', bpm: 102 }
  if (t.has('blues') || lesson.id === 'i1-pent' || lesson.id === 'i5-blues') return { key, minor: true, scale: 'minor pentatonic', chords: [`${key}7`, `${SHARPS[(rootPc + 5) % 12]}7`, `${SHARPS[(rootPc + 7) % 12]}7`], style: 'blues', bpm: 88 }
  if (c === 'bluegrass' || t.has('bluegrass')) return { key: 'G', minor: false, scale: 'major pentatonic', chords: ['G', 'C', 'D', 'G'], style: 'bluegrass', bpm: 112 }
  if (c === 'funk' || t.has('funk')) return { key: 'E', minor: true, scale: 'dorian', chords: ['E9', 'A13'], style: 'funk', bpm: 104 }
  if (c === 'neosoul' || t.has('soul')) return { key: 'A', minor: true, scale: 'minor pentatonic', chords: ['Am9', 'Dm9', 'G13', 'Cmaj9'], style: 'neosoul', bpm: 84 }
  if (c === 'reggae' || t.has('reggae')) return { key: 'A', minor: true, scale: 'minor', chords: ['Am', 'Dm', 'Em', 'Am'], style: 'reggae', bpm: 78 }
  if (c === 'acoustic' || c === 'fingerstyle' || c === 'slackkey') return { key: 'G', minor: false, scale: 'major', chords: ['G', 'Em', 'C', 'D'], style: 'acoustic', bpm: 92 }
  return { key, minor: t.has('minor') || t.has('pentatonic'), scale: t.has('pentatonic') ? 'minor pentatonic' : 'major', chords: t.has('minor') ? [`${key}m`, `${SHARPS[(rootPc + 8) % 12]}`, `${SHARPS[(rootPc + 3) % 12]}`, `${SHARPS[(rootPc + 10) % 12]}`] : [`${key}`, `${SHARPS[(rootPc + 7) % 12]}`, `${SHARPS[(rootPc + 9) % 12]}m`, `${SHARPS[(rootPc + 5) % 12]}`], style: 'rock', bpm: 96 }
}

/** Build 3-5 pre-tuned hands-on tools for ANY lesson across ALL 11 courses (popup-first + full-screen fallback). */
export function toolsForLesson(lesson: CourseLesson, rootPc = 9): LessonToolLink[] {
  const t = new Set(lesson.topics.map(x => x.toLowerCase()))
  const c = lesson.course ?? 'theory'
  const def = lessonGrooveDefaults(lesson, rootPc)
  const out: LessonToolLink[] = []
  const add = (item: LessonToolLink) => {
    if (!out.some(x => x.id === item.id)) out.push(item)
  }

  // 1. Soloing & Improvising + Melodic Prog + Modal/Chord-Tone lessons -> Melodic Improv Gym (exact game!)
  if (c === 'improv' || c === 'prog' || t.has('improv') || t.has('soloing') || t.has('phrasing') || t.has('chord-tones') || t.has('modes') || t.has('hexatonic')) {
    const game =
      (t.has('chord-tones') || t.has('target-notes') || lesson.id === 'i6-changes') ? { id: 'sniper', name: 'Chord-Tone Sniper' }
      : (t.has('positions') || t.has('skipping-shapes') || lesson.id === 'i4-neck') ? { id: 'teleporter', name: 'Neck Teleporter' }
      : (t.has('call-and-response')) ? { id: 'callresp', name: 'Call & Response Duel' }
      : (t.has('phrasing') || t.has('motifs') || lesson.id === 'i2-phrase') ? { id: 'space', name: 'Play / Rest Space' }
      : (t.has('hexatonic') || c === 'prog') ? { id: 'hexatonic', name: 'Hexatonic & 2NPS' }
      : { id: 'director', name: 'Live Solo Director' }
    add({
      id: 'improv-gym',
      label: `Improv Gym: ${game.name}`,
      why: `Pre-set to ${def.key} ${def.scale}`,
      cardId: 'improv-gym',
      fullGo: { jam: 'improv' },
      preset: { improvGame: game.id, improvStyle: def.style, keyRoot: def.key, minor: def.minor, scaleId: def.scale, bpm: def.bpm },
    })
  }

  // 2. Technique / Speed / Bluegrass / Prog -> Speed Builder Lab (popup!)
  if (c === 'technique' || c === 'bluegrass' || c === 'prog' || t.has('speed') || t.has('alternate-picking') || t.has('legato') || t.has('burst-speed') || t.has('sequences') || t.has('tapping') || t.has('sweeps')) {
    add({
      id: 'speedlab',
      label: 'Speed Builder Lab',
      why: 'Burst & ramp tempo ladder',
      cardId: 'speedlab',
      fullGo: { learn: 'exercises' },
      preset: { keyRoot: def.key, scaleId: def.scale, bpm: def.bpm },
    })
  }

  // 3. Fretboard / Notes / Intervals / Triads / CAGED / Scales -> Fretboard Game (popup!)
  if (c === 'theory' || t.has('fretboard') || t.has('triads') || t.has('intervals') || t.has('caged') || t.has('arpeggios') || t.has('positions') || t.has('notes')) {
    const lens: NonNullable<LessonToolLink['preset']>['fretLens'] =
      t.has('triads') ? 'triads'
      : t.has('chord-tones') || t.has('arpeggios') ? 'chordtones'
      : t.has('intervals') ? 'intervals'
      : t.has('modes') || t.has('pentatonic') || t.has('hexatonic') ? 'degrees'
      : 'notes'
    const lensLabel = lens === 'triads' ? 'Triads' : lens === 'chordtones' ? 'Chord Tones' : lens === 'intervals' ? 'Intervals' : lens === 'degrees' ? 'Scale Degrees' : 'Notes'
    add({
      id: 'fretgame',
      label: `Fretboard Game: ${lensLabel}`,
      why: `Train ${lensLabel.toLowerCase()} across the neck`,
      cardId: 'fretgame',
      fullGo: { tool: 'fretgame' },
      preset: { fretLens: lens, keyRoot: def.key, scaleId: def.scale },
    })
  }

  // 4. Modes / Hexatonic / Scales -> 5-Layer Fretboard + Modal Drone
  if (t.has('modes') || t.has('dorian') || t.has('mixolydian') || t.has('lydian') || t.has('hexatonic') || t.has('pentatonic')) {
    add({
      id: 'scales-drone',
      label: `Scales & Drone (${def.scale})`,
      why: 'Hear the colour note over a root drone',
      cardId: 'neck',
      fullGo: { tool: 'caged' },
      preset: { keyRoot: def.key, scaleId: def.scale },
    })
  }

  // 5. Acoustic / Bluegrass / Funk / Neo-Soul / Reggae / Rhythm / Chords -> Strum Machine & Beat Maker
  if (c === 'acoustic' || c === 'bluegrass' || c === 'funk' || c === 'neosoul' || c === 'reggae' || t.has('strumming') || t.has('rhythm') || t.has('chords') || t.has('chord-changes')) {
    add({
      id: 'strum',
      label: `Strum Machine (${def.style})`,
      why: `${def.chords.slice(0, 4).join('–')} at ${def.bpm} BPM`,
      cardId: 'strum',
      fullGo: { jam: 'strum' },
      preset: { keyRoot: def.key, minor: def.minor, strumStyle: def.style, bpm: def.bpm },
    })
  }

  if (c === 'beats' || c === 'funk' || c === 'neosoul' || c === 'reggae' || t.has('groove') || t.has('sixteenths') || t.has('pocket')) {
    add({
      id: 'beats',
      label: 'AI Beat Maker',
      why: 'Lock in with drums, bass & keys',
      cardId: 'beats',
      fullGo: { jam: 'beats' },
      preset: { keyRoot: def.key, minor: def.minor, bpm: def.bpm },
    })
  }

  // 6. Chord Theory / Progressions / Songwriting -> Harmonic Flow & Circle
  if (c === 'theory' || c === 'acoustic' || c === 'neosoul' || t.has('chords') || t.has('voicings') || t.has('extended-chords') || t.has('composing')) {
    add({
      id: 'flow',
      label: 'Harmonic Flow',
      why: 'Hear & build chord progressions',
      cardId: 'flow',
      fullGo: { jam: 'flow' },
    })
  }

  // 7. Sing & Play / Ear Training / Hum-to-Tab / Groove ideas -> Voice Studio & Sing
  if (t.has('ear-training') || t.has('transcribing') || lesson.id === 'i9-ear' || c === 'funk' || c === 'reggae' || c === 'acoustic') {
    add({
      id: 'voice-studio',
      label: lesson.id === 'i9-ear' ? 'Voice Studio (Sing → Tab)' : 'Voice Studio (Groove & Chords)',
      why: 'Hum a line or beatbox a groove on speakers',
      cardId: 'voice-studio',
      fullGo: { jam: 'beats' },
      preset: { keyRoot: def.key, minor: def.minor, scaleId: def.scale, bpm: def.bpm },
    })
  }
  if (lesson.id === 'a9-sing' || t.has('singing') || t.has('singer-songwriter')) {
    add({
      id: 'sing-play',
      label: 'Sing & Play Studio',
      why: '5-stage singing & strumming ladder',
      fullGo: { tab: 'sing' },
    })
  }

  // 8. Slack Key & Fingerstyle alternate tunings -> Quick Tuner popup + Looper
  if (c === 'slackkey' || c === 'fingerstyle' || t.has('open-g') || t.has('dadgad') || t.has('drop-d')) {
    add({
      id: 'tuner',
      label: c === 'slackkey' ? 'Quick Tuner (Open G / Wahine)' : 'Quick Tuner (Drop D / DADGAD)',
      why: 'Check alternate tuning without leaving the lesson',
      cardId: 'tuner',
      fullGo: { tab: 'tuner' },
    })
  }

  // 9. Bends / Fills / Looper / Licks
  if (t.has('bends') || t.has('vibrato')) {
    add({ id: 'bends', label: 'Bends Trainer', why: 'Live pitch meter for in-tune bends', fullGo: { tool: 'bends' } })
  }
  if (t.has('fills') || t.has('double-stops') || c === 'neosoul' || c === 'bluegrass' || c === 'fingerstyle') {
    add({ id: 'licks', label: 'Licks & Fills', why: 'Transposed live to your key', cardId: 'licks', fullGo: { tool: 'fills' } })
  }
  if (out.length < 4) {
    add({ id: 'looper', label: '4-Track Looper', why: 'Record a backing & practise over it', cardId: 'looper', fullGo: { jam: 'loop' } })
  }

  return out.slice(0, 5)
}

/** Apply a LessonToolLink's preset hints to localStorage before opening the tool popup or full page. */
export function applyToolPreset(preset?: LessonToolLink['preset']) {
  if (!preset) return
  try {
    if (preset.improvGame) localStorage.setItem('kg:improvGame', JSON.stringify(preset.improvGame))
    if (preset.improvStyle) localStorage.setItem('kg:improvStyle', JSON.stringify(preset.improvStyle))
    if (preset.fretLens) localStorage.setItem('kg:fretGameLens', JSON.stringify(preset.fretLens))
    if (preset.keyRoot) {
      localStorage.setItem('kg:scaleRoot', JSON.stringify(preset.keyRoot))
      localStorage.setItem('kg:sb:key', JSON.stringify(preset.keyRoot))
      const rootIdx = SHARPS.indexOf(preset.keyRoot)
      if (rootIdx >= 0) localStorage.setItem('kg:voiceKeyPc', JSON.stringify(rootIdx))
    }
    if (preset.scaleId) {
      localStorage.setItem('kg:scaleId', JSON.stringify(preset.scaleId))
      localStorage.setItem('kg:sb:scale', JSON.stringify(preset.scaleId))
      localStorage.setItem('kg:voiceScaleId', JSON.stringify(preset.scaleId))
    }
    if (preset.bpm) localStorage.setItem('kg:sb:bpm', JSON.stringify(preset.bpm))
  } catch { /* private */ }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('kg-tool-preset', { detail: preset }))
  }
}

// =====================================================================================
// 2. Cross-Course Skill Web & Shared Skill Credit (All 11 Courses Talk to Each Other!)
// =====================================================================================
export interface RelatedLesson {
  lesson: CourseLesson
  place: string
  sharedTopics: string[]
  practiced: boolean
}

const GENERIC_TOPICS = new Set(['guitar', 'technique', 'improv', 'rhythm', 'melody', 'chords'])

/** Find related lessons in OTHER courses that share specific skills with this lesson. */
export function relatedLessonsFor(lesson: CourseLesson, max = 5): RelatedLesson[] {
  const myCourse = lesson.course ?? 'theory'
  const myTopics = new Set(lesson.topics.map(x => x.toLowerCase()))
  const scored: { lesson: CourseLesson; score: number; shared: string[] }[] = []

  for (const other of allCourseLessons()) {
    if (other.id === lesson.id) continue
    const otherCourse = other.course ?? 'theory'
    if (otherCourse === myCourse) continue
    const shared = other.topics.filter(tp => myTopics.has(tp.toLowerCase()))
    if (!shared.length) continue
    const score = shared.reduce((acc, tp) => acc + (GENERIC_TOPICS.has(tp.toLowerCase()) ? 1 : 3), 0)
    if (score >= 3) scored.push({ lesson: other, score, shared })
  }

  scored.sort((a, b) => b.score - a.score)
  const out: RelatedLesson[] = []
  const seenCourses = new Set<string>()
  for (const s of scored) {
    const ck = s.lesson.course ?? 'theory'
    // Diversify across courses first
    if (seenCourses.has(ck) && out.length < max - 1) continue
    seenCourses.add(ck)
    const prog = lessonProgress(s.lesson.id)
    out.push({
      lesson: s.lesson,
      place: lessonPlace(s.lesson),
      sharedTopics: s.shared,
      practiced: Boolean(prog.done || prog.steps.length >= 2),
    })
    if (out.length >= max) break
  }
  return out
}

/** Quiet credit badge when you already completed/practised an overlapping skill in another course! */
export function sharedSkillCredit(lesson: CourseLesson): { fromTitle: string; fromPlace: string; fromId: string; topics: string[] } | null {
  const rel = relatedLessonsFor(lesson, 8).find(r => r.practiced)
  if (!rel) return null
  return { fromTitle: rel.lesson.title, fromPlace: rel.place, fromId: rel.lesson.id, topics: rel.sharedTopics }
}

// =====================================================================================
// 3. "Where This Shows Up" (Songs + Licks + Cross-Course Links for any Lesson)
// =====================================================================================
export interface WhereShowsUp {
  songs: { id: string; title: string; reason: string }[]
  licks: { style: string; title: string }[]
  related: RelatedLesson[]
}

export function whereThisShowsUp(lesson: CourseLesson, songs: SongDoc[]): WhereShowsUp {
  const t = new Set(lesson.topics.map(x => x.toLowerCase()))
  const words = [...t, lesson.course ?? ''].filter(Boolean)

  // Match library songs by title/artist/techniques
  const matchedSongs: { id: string; title: string; reason: string }[] = []
  for (const doc of songs) {
    const hay = `${doc.title} ${doc.artist ?? ''}`.toLowerCase()
    const hitWord = words.find(w => w.length >= 4 && hay.includes(w.replace(/-/g, ' ')))
    const songSkills = skillsInSong(doc)
    const hitSkill = songSkills.find(sk => sk.topics.some(tp => t.has(tp)))
    if (hitWord || hitSkill) {
      matchedSongs.push({
        id: doc.id,
        title: doc.title,
        reason: hitSkill ? `Uses ${hitSkill.label.toLowerCase()}` : `Matches ${hitWord}`,
      })
    }
    if (matchedSongs.length >= 4) break
  }

  // Match must-know licks by style/name/kind
  const matchedLicks: { style: string; title: string }[] = []
  for (const lk of LICKS) {
    const hay = `${lk.style} ${lk.name} ${lk.kind}`.toLowerCase()
    if (words.some(w => w.length >= 4 && hay.includes(w.replace(/-/g, ' ')))) {
      matchedLicks.push({ style: lk.style, title: lk.name })
    }
    if (matchedLicks.length >= 4) break
  }

  return {
    songs: matchedSongs,
    licks: matchedLicks,
    related: relatedLessonsFor(lesson, 5),
  }
}

// =====================================================================================
// 4. Coach & Report Card -> Exact Course Lesson + Fixing Trainer
// =====================================================================================
export interface CoachLessonLink {
  lessonId: string
  lessonTitle: string
  lessonPlace: string
  trainerLabel: string
  trainerGo: Go
  trainerCardId?: CardId
}

const COACH_MAP: Record<TroubleKind, { lessonId: string; trainerLabel: string; trainerGo: Go; trainerCardId?: CardId }> = {
  bend: { lessonId: 't4-bend', trainerLabel: 'Bends Trainer', trainerGo: { tool: 'bends' } },
  legato: { lessonId: 't3-hopo', trainerLabel: 'Speed Builder Lab', trainerGo: { learn: 'exercises' }, trainerCardId: 'speedlab' },
  shift: { lessonId: 't2-stretch', trainerLabel: 'Fretboard Game', trainerGo: { tool: 'fretgame' }, trainerCardId: 'fretgame' },
  stretch: { lessonId: 't2-stretch', trainerLabel: 'Speed Builder Lab', trainerGo: { learn: 'exercises' }, trainerCardId: 'speedlab' },
  jump: { lessonId: 't7-skip', trainerLabel: 'Speed Builder Lab', trainerGo: { learn: 'exercises' }, trainerCardId: 'speedlab' },
  rush: { lessonId: 't10-speed', trainerLabel: 'Rhythm Trainer', trainerGo: { tool: 'rhythm' } },
  drag: { lessonId: 't2-sync', trainerLabel: 'Rhythm Trainer', trainerGo: { tool: 'rhythm' } },
  chord: { lessonId: 'a1-anchor', trainerLabel: 'Chord Changes', trainerGo: { tool: 'changes' } },
  notes: { lessonId: 't1-alt1', trainerLabel: 'Fretboard Game', trainerGo: { tool: 'fretgame' }, trainerCardId: 'fretgame' },
}

/** Given a Coach trouble kind (bend, legato, shift, jump, stretch, rush, drag, chord, notes), return exact course lesson + fixing trainer! */
export function coachLinksForTrouble(kind: TroubleKind): CoachLessonLink {
  const m = COACH_MAP[kind] ?? COACH_MAP.notes
  const found = courseLesson(m.lessonId) ?? courseLesson('t1-alt1')
  return {
    lessonId: found?.id ?? m.lessonId,
    lessonTitle: found?.title ?? 'Clean picking & fretting',
    lessonPlace: found ? lessonPlace(found) : 'Technique',
    trainerLabel: m.trainerLabel,
    trainerGo: m.trainerGo,
    trainerCardId: m.trainerCardId,
  }
}

// =====================================================================================
// 5. "Skills in This Song" (Analyzes ANY SongDoc -> Clickable Skill Chips -> Lessons)
// =====================================================================================
export interface SongSkillChip {
  id: string
  label: string
  count: number
  topics: string[]
  lessonId: string
  go: Go
}

export function skillsInSong(doc: SongDoc): SongSkillChip[] {
  const track = doc.song.tracks[0]
  if (!track) return []
  let bends = 0, legato = 0, slides = 0, mutes = 0, chords = 0, doubleStops = 0, fastNotes = 0
  for (const bar of track.bars) {
    if (bar.steps.length >= 8) fastNotes += bar.steps.length
    for (const st of bar.steps) {
      if (st.notes.length >= 3) chords++
      else if (st.notes.length === 2) doubleStops++
      for (const n of st.notes) {
        if (n.tech === 'b') bends++
        else if (n.tech === 'h' || n.tech === 'p') legato++
        else if (n.tech === '/' || n.tech === '\\') slides++
        else if (n.tech === 'pm' || n.tech === 'x') mutes++
      }
    }
  }

  const tempo = doc.song.tempo ?? 100
  const chips: SongSkillChip[] = []
  if (bends >= 1) chips.push({ id: 'bends', label: 'Bends', count: bends, topics: ['bends', 'vibrato'], lessonId: 't4-bend', go: { lesson: 't4-bend' } })
  if (legato >= 2) chips.push({ id: 'legato', label: 'Hammer-ons / Pull-offs', count: legato, topics: ['legato'], lessonId: 't3-hopo', go: { lesson: 't3-hopo' } })
  if (slides >= 2) chips.push({ id: 'slides', label: 'Slides', count: slides, topics: ['slides', 'positions'], lessonId: 't3-flow', go: { lesson: 't3-flow' } })
  if (mutes >= 2) chips.push({ id: 'muting', label: 'Muting', count: mutes, topics: ['muting'], lessonId: 't9-mute', go: { lesson: 't9-mute' } })
  if (doubleStops >= 2) chips.push({ id: 'doublestops', label: 'Double Stops', count: doubleStops, topics: ['double-stops'], lessonId: 't4-expr', go: { lesson: 't4-expr' } })
  if (chords >= 3) chips.push({ id: 'chords', label: 'Chord Changes', count: chords, topics: ['chords', 'chord-changes'], lessonId: 'a1-anchor', go: { lesson: 'a1-anchor' } })
  if (fastNotes >= 16 || tempo >= 125) chips.push({ id: 'speed', label: 'Alternate Picking & Speed', count: fastNotes || tempo, topics: ['alternate-picking', 'speed'], lessonId: 't1-alt1', go: { lesson: 't1-alt1' } })

  return chips.slice(0, 5)
}
