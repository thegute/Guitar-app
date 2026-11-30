// Teacher Video Moments Index & Floating Watch Clip Bus:
// Indexes every reviewed YouTube teaching moment across Theory (WATCH), Technique (WATCH_TECH),
// and all live Style/Soloing pathways (WATCH_PATHS: Bluegrass, Acoustic, Improv, and any future
// courses Claude switches on) — powering:
//   1. Floating "Float" pin on any Watch video part (keeps teacher clip open over Play/Jam/Improv Gym)
//   2. Search inside videos (jump straight to teacher + exact timestamp from Ask / Search)
//   3. Coach -> "Watch [Teacher] (m:ss)" floating fix clips right over Play
//   4. AI Helper grounding in all reviewed teacher moments
//   5. Auto-detection of live pathway courses for Today's Practice & Course Progress Strip
import { useEffect, useState } from 'react'
import { COURSE, PATHS, PATH_NAMES, courseLesson } from '../course'
import { WATCH, type WatchVideo } from '../course/watch'
import { WATCH_TECH } from '../course/watchTechnique'
import { WATCH_BEATS } from '../course/watchBeats'
import { WATCH_PATHS } from '../course/watchPaths'
import type { TroubleKind } from '../coach/trouble'
import type { CourseKey } from './courseLinks'

export interface TeacherMoment {
  id: string
  lessonId: string
  lessonTitle: string
  courseKey: CourseKey
  courseName: string
  videoId: string
  videoTitle: string
  teacher: string
  step: string
  from: number
  to: number
  what: string
  topics: string[]
}

export interface ActiveWatchClip {
  videoId: string
  videoTitle: string
  teacher: string
  from: number
  to: number
  what: string
  lessonId?: string
  lessonTitle?: string
  step?: string
}

export const formatMmSs = (sec: number) => `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`
export const formatTimeRange = (from: number, to: number) => (to > from ? `${formatMmSs(from)}–${formatMmSs(to)}` : formatMmSs(from))

const STOP = new Set('the a an and or of to in on for is are it this that what why how do does i my me you your with be as at by from can when which'.split(' '))
const tokenize = (s: string) => s.toLowerCase().replace(/[^a-z0-9# ]/g, ' ').split(/\s+/).filter(w => w.length >= 2 && !STOP.has(w))

/** Automatically detects which courses have reviewed videos live right now (updates automatically as Claude enables more courses). */
export function liveCourseKeys(): CourseKey[] {
  const live: CourseKey[] = ['theory']
  for (const [k, list] of Object.entries(PATHS) as [keyof typeof PATHS, (typeof COURSE)[number][]][]) {
    if (k === 'technique') {
      if (list.some(l => (WATCH_TECH[l.id]?.length ?? 0) > 0)) live.push(k)
    } else if (list.some(l => (WATCH_PATHS[l.id]?.length ?? WATCH_BEATS[l.id]?.length ?? 0) > 0)) {
      live.push(k)
    }
  }
  return live
}

let cachedMoments: (TeacherMoment & { _hay: Set<string>; _head: Set<string> })[] | null = null

function buildIndex() {
  if (cachedMoments) return cachedMoments
  const out: (TeacherMoment & { _hay: Set<string>; _head: Set<string> })[] = []
  const pushMap = (map: Record<string, WatchVideo[]>) => {
    for (const [lessonId, videos] of Object.entries(map)) {
      const lesson = courseLesson(lessonId)
      if (!lesson) continue
      const courseKey = (lesson.course ?? 'theory') as CourseKey
      const courseName = courseKey === 'theory' ? 'Theory (Levels 1–8)' : PATH_NAMES[courseKey]
      for (const v of videos) {
        for (const p of v.parts) {
          const headText = `${v.teacher} ${v.title} ${lesson.title} ${lesson.topics.join(' ')}`
          const fullText = `${headText} ${p.step} ${p.what} ${courseName}`
          out.push({
            id: `${lessonId}:${v.id}:${p.from}`,
            lessonId,
            lessonTitle: lesson.title,
            courseKey,
            courseName,
            videoId: v.id,
            videoTitle: v.title,
            teacher: v.teacher,
            step: p.step,
            from: p.from,
            to: p.to,
            what: p.what,
            topics: lesson.topics,
            _hay: new Set(tokenize(fullText)),
            _head: new Set(tokenize(headText)),
          })
        }
      }
    }
  }
  pushMap(WATCH)
  pushMap(WATCH_TECH)
  pushMap(WATCH_PATHS)
  pushMap(WATCH_BEATS)
  cachedMoments = out
  return cachedMoments
}

export function allTeacherMoments(): TeacherMoment[] {
  return buildIndex()
}

/** Fast scored search across every reviewed teacher video moment (teacher name, topic, technique, lesson, description). */
export function searchTeacherMoments(query: string, limit = 4): (TeacherMoment & { score: number })[] {
  const qs = [...new Set(tokenize(query))]
  if (!qs.length) return []
  const idx = buildIndex()
  const hits: (TeacherMoment & { score: number })[] = []
  for (const m of idx) {
    let matched = 0
    let score = 0
    for (const q of qs) {
      if (m._head.has(q)) { matched++; score += 3 }
      else if (m._hay.has(q)) { matched++; score += 1.6 }
      else if (q.length >= 4) {
        // prefix match for partial typing like "sutton" / "pentaton" / "bluegr"
        for (const t of m._hay) {
          if (t.startsWith(q)) { matched++; score += 1.1; break }
        }
      }
    }
    if (!matched) continue
    // Require strong coverage for multi-word queries so irrelevant clips never clutter Search
    const coverage = matched / qs.length
    if (qs.length >= 2 && coverage < 0.5) continue
    if (qs.length === 1 && score < 2.5) continue
    hits.push({ ...m, score: score * (0.5 + coverage) })
  }
  hits.sort((a, b) => b.score - a.score)
  // Deduplicate by videoId + lessonId so one long video doesn't hog all slots
  const seen = new Set<string>()
  const unique: (TeacherMoment & { score: number })[] = []
  for (const h of hits) {
    const key = `${h.lessonId}:${h.videoId}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(h)
    if (unique.length >= limit) break
  }
  return unique
}

/** Best reviewed teacher moment for a specific lesson (optionally nudged by a hint word). */
export function bestMomentForLesson(lessonId: string, hint?: string): TeacherMoment | null {
  const all = buildIndex().filter(m => m.lessonId === lessonId)
  if (!all.length) return null
  if (!hint) return all[0]
  const hq = tokenize(hint)
  let best = all[0]
  let bestScore = -1
  for (const m of all) {
    const s = hq.reduce((acc, w) => acc + (m._hay.has(w) ? 1 : 0), 0)
    if (s > bestScore) { bestScore = s; best = m }
  }
  return best
}

const TROUBLE_LESSON_MAP: Record<TroubleKind, { lessonId: string; hint: string }> = {
  bend: { lessonId: 't4-bend', hint: 'bend pitch intonat' },
  legato: { lessonId: 't3-hopo', hint: 'hammer pull legato' },
  shift: { lessonId: 't2-sync', hint: 'shift sync hand' },
  stretch: { lessonId: 't2-stretch', hint: 'stretch thumb finger' },
  jump: { lessonId: 't7-skip', hint: 'string skipping jump' },
  rush: { lessonId: 't9-rud', hint: 'rhythm tempo groove' },
  drag: { lessonId: 't10-speed', hint: 'speed burst clean' },
  chord: { lessonId: 'a1-anchor', hint: 'chord change anchor' },
  notes: { lessonId: 't1-alt1', hint: 'picking clean accuracy' },
}

/** Picks the best reviewed teacher video moment for any Play Coach trouble kind. */
export function bestMomentForTrouble(kind: TroubleKind): TeacherMoment | null {
  const cfg = TROUBLE_LESSON_MAP[kind]
  return bestMomentForLesson(cfg.lessonId, cfg.hint) ?? bestMomentForLesson('t1-alt1')
}

// =====================================================================================
// Active Floating Watch Clip Bus (for floating YouTube clips over Play/Jam/Lessons)
// =====================================================================================
const WATCH_CLIP_KEY = 'kg:activeWatchClip'
const watchClipListeners = new Set<() => void>()

export function loadActiveWatchClip(): ActiveWatchClip | null {
  try {
    const raw = localStorage.getItem(WATCH_CLIP_KEY)
    return raw ? (JSON.parse(raw) as ActiveWatchClip) : null
  } catch {
    return null
  }
}

export function setActiveWatchClip(clip: ActiveWatchClip | null) {
  try {
    if (clip) localStorage.setItem(WATCH_CLIP_KEY, JSON.stringify(clip))
    else localStorage.removeItem(WATCH_CLIP_KEY)
  } catch { /* private */ }
  watchClipListeners.forEach(f => f())
}

export function useActiveWatchClip(): ActiveWatchClip | null {
  const [, bump] = useState(0)
  useEffect(() => {
    const f = () => bump(n => n + 1)
    watchClipListeners.add(f)
    return () => { watchClipListeners.delete(f) }
  }, [])
  return loadActiveWatchClip()
}
