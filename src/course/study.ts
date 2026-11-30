// Study tools across all the courses (owner 2026-11-29, "do it, I like it"):
//  - skill map: every course and unit, coloured by how far you are, so gaps show and the next pick is easy
//  - week plan: the courses you're working through (Gemini's active courses) spread over 7 days, with due reviews first
//  - review cards: on a lesson's review day, a teacher's key point with the clip that shows it
//  - teacher playlists: learn a course's style through one teacher, their best clips in lesson order
// Pure logic; the panel is StudyTools.tsx.
import { COURSE, PATHS, PATH_NAMES } from '.'
import { lessonProgress, reviewDue } from './progress'
import type { CourseLesson } from './types'
import { UNIT_NAMES } from './units'
import { WATCH, type WatchVideo } from './watch'
import { WATCH_EXTRAS } from './watchExtras'
import { WATCH_PATHS } from './watchPaths'
import { WATCH_TECH } from './watchTechnique'
import { WATCH_BEATS } from './watchBeats'

export type CourseId = 'theory' | keyof typeof PATHS
export const courseName = (c: CourseId) => (c === 'theory' ? 'Theory' : PATH_NAMES[c])
export const lessonsFor = (c: CourseId): CourseLesson[] => (c === 'theory' ? COURSE : PATHS[c])
export const videosFor = (id: string): WatchVideo[] => WATCH[id] ?? WATCH_TECH[id] ?? WATCH_PATHS[id] ?? WATCH_BEATS[id] ?? []

type Prog = (id: string) => { done?: number; steps: string[]; reviews: number[] }
const defaultProg: Prog = id => lessonProgress(id)

// ---- skill map
export interface SkillUnit { name: string; lessons: { id: string; title: string; done: boolean; started: boolean }[]; done: number; total: number }
export interface SkillCourse { id: CourseId; name: string; units: SkillUnit[]; done: number; total: number }

export function skillMap(prog: Prog = defaultProg): SkillCourse[] {
  const ids: CourseId[] = ['theory', ...(Object.keys(PATHS) as (keyof typeof PATHS)[])]
  return ids.map(c => {
    const units = new Map<number, SkillUnit>()
    for (const l of lessonsFor(c)) {
      const name = c === 'theory' ? `Level ${l.level}` : UNIT_NAMES[c]?.[l.level - 1] ?? `Unit ${l.level}`
      const u = units.get(l.level) ?? { name, lessons: [], done: 0, total: 0 }
      const p = prog(l.id)
      u.lessons.push({ id: l.id, title: l.title, done: !!p.done, started: !p.done && p.steps.length > 0 })
      u.total++
      if (p.done) u.done++
      units.set(l.level, u)
    }
    const list = [...units.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1])
    return { id: c, name: courseName(c), units: list, done: list.reduce((n, u) => n + u.done, 0), total: list.reduce((n, u) => n + u.total, 0) }
  })
}

// ---- week plan
export interface PlanItem { kind: 'review' | 'lesson'; lessonId: string; title: string; course: CourseId; note: string }
export interface PlanDay { day: number; label: string; items: PlanItem[] }
const DAY = 864e5
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** the next lessons of a course you haven't finished, in order */
export function nextLessons(c: CourseId, prog: Prog = defaultProg): CourseLesson[] {
  return lessonsFor(c).filter(l => !prog(l.id).done)
}

/** 7 days: each day one lesson from your courses in turn (a lesson you've started comes first), and the reviews that fall
 *  due that day before it. Missed days don't pile up: the plan is made fresh from where you are each time it's opened. */
export function weekPlan(courses: CourseId[], now = Date.now(), prog: Prog = defaultProg, days = 7): PlanDay[] {
  const list = courses.length ? courses : (['technique'] as CourseId[])
  const queues = list.map(c => {
    const next = nextLessons(c, prog)
    const started = next.filter(l => prog(l.id).steps.length > 0)
    return [...started, ...next.filter(l => !started.includes(l))]
  })
  const all = list.flatMap(c => lessonsFor(c).map(l => [c, l] as const))
  const plan: PlanDay[] = []
  const reviewed = new Set<string>()
  for (let d = 0; d < days; d++) {
    const t = now + d * DAY
    const items: PlanItem[] = []
    for (const [c, l] of all) {
      if (reviewed.has(l.id)) continue
      if (reviewDue(prog(l.id) as never, t) >= 0) {
        reviewed.add(l.id)
        items.push({ kind: 'review', lessonId: l.id, title: l.title, course: c, note: 'review: the short check and its teacher card' })
      }
      if (items.length >= 2) break
    }
    for (let k = 0; k < list.length; k++) {
      const i = (d + k) % list.length
      const l = queues[i].shift()
      if (!l) continue
      items.push({ kind: 'lesson', lessonId: l.id, title: l.title, course: list[i], note: `${courseName(list[i])}${prog(l.id).steps.length ? ' · carry on' : ''} · about ${l.minutes} min` })
      break
    }
    plan.push({ day: d, label: d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : WEEKDAY[new Date(t).getDay()], items })
  }
  return plan
}

// ---- review cards
export interface ReviewCard { lessonId: string; lessonTitle: string; teacher: string; point: string; videoId: string; videoTitle: string; from: number; to: number }

/** a teacher's key points for a lesson, each with the first part of that teacher's video on it */
export function reviewCards(lesson: CourseLesson, max = 3): ReviewCard[] {
  const out: ReviewCard[] = []
  const teachers = new Set<string>()
  for (const v of videosFor(lesson.id)) {
    if (teachers.has(v.teacher)) continue
    const e = WATCH_EXTRAS[v.id]
    const part = v.parts.find(p => p.step === '') ?? v.parts[0]
    if (!e || !part) continue
    for (const point of e.points) {
      teachers.add(v.teacher)
      out.push({ lessonId: lesson.id, lessonTitle: lesson.title, teacher: v.teacher, point, videoId: v.id, videoTitle: v.title, from: part.from, to: part.to })
      if (out.length >= max) return out
      break // one point per teacher first, so the cards show different teachers
    }
  }
  return out
}

export const dueLessons = (now = Date.now(), prog: Prog = defaultProg): CourseLesson[] =>
  (['theory', ...Object.keys(PATHS)] as CourseId[]).flatMap(lessonsFor).filter(l => reviewDue(prog(l.id) as never, now) >= 0)

// ---- teacher playlists
export interface PlaylistItem { lessonId: string; lessonTitle: string; video: WatchVideo; from: number; to: number; what: string }
export interface TeacherPlaylist { teacher: string; items: PlaylistItem[] }

/** teachers who teach at least `min` lessons of a course, with their clip for each lesson in course order */
export function teacherPlaylists(c: CourseId, min = 3): TeacherPlaylist[] {
  const by = new Map<string, PlaylistItem[]>()
  for (const l of lessonsFor(c)) {
    const seen = new Set<string>()
    for (const v of videosFor(l.id)) {
      const t = v.teacher.trim()
      if (seen.has(t)) continue
      seen.add(t)
      const p = v.parts.find(x => x.step === '') ?? v.parts[0]
      if (!p) continue
      const list = by.get(t) ?? []
      list.push({ lessonId: l.id, lessonTitle: l.title, video: v, from: p.from, to: p.to, what: p.what })
      by.set(t, list)
    }
  }
  return [...by.entries()].filter(([, items]) => items.length >= min)
    .sort((a, b) => b[1].length - a[1].length).map(([teacher, items]) => ({ teacher, items }))
}
