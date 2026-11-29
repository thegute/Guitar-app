// Your paid video courses as a map (owner 2026-11-29: "since it's a course, I want it to do all videos so I don't skip
// any"): every chapter and every video, what you've watched, what you've practised, and what comes next. Pure logic here;
// the panel is PaidCourseMap.tsx. Watching comes from Video lessons' own progress (kg:lessonProgress, Gemini's);
// practising counts when you played that video's tab in Play, finished a KGuitar lesson it's linked to, or ticked
// "I practised this" (kg:paidPracticed). Course files stay on the phone; nothing here copies them.
import type { IndexedLesson } from '../lessons/courseIndex'
import type { Watch } from '../lessons/folders'

export const PRACTICED_KEY = 'kg:paidPracticed'

export interface MapVideo {
  uri: string
  title: string
  item: IndexedLesson
  watchedPct: number
  watched: boolean
  started: boolean
  practised: boolean
  /** why it counts as practised: 'tab' (played its tab), 'lesson' (a linked KGuitar lesson is done), 'mark' (ticked) */
  how?: 'tab' | 'lesson' | 'mark'
  /** KGuitar lessons this video is linked to (from the linked course map's clips) */
  links: string[]
  hasTab: boolean
}
export interface MapChapter { id: string; title: string; videos: MapVideo[]; watched: number; practised: number }
export interface MapCourse {
  title: string
  instructor: string
  chapters: MapChapter[]
  total: number
  watched: number
  practised: number
  /** first video not watched yet, in course order (never skips one) */
  nextWatch?: MapVideo
  /** first watched video you haven't practised yet */
  nextPractise?: MapVideo
}

export interface PracticeInfo {
  /** video uris whose tab was played in Play at least once */
  tabPlayed: Set<string>
  /** KGuitar course lesson ids that are finished */
  lessonDone: (id: string) => boolean
  /** video uris ticked "I practised this" */
  marked: Set<string>
}

const LESSON_ID = /^(c\d+|t\d+|[abpfsknri]\d+)-[a-z0-9-]+$/

export function linkedLessons(item: IndexedLesson): string[] {
  const out = new Set<string>()
  for (const c of item.lesson.clips ?? []) for (const t of c.topics ?? []) if (LESSON_ID.test(t)) out.add(t)
  for (const t of item.lesson.topics ?? []) if (LESSON_ID.test(t)) out.add(t)
  return [...out]
}

/** Build the map for every connected course, keeping the course's own order of chapters and videos. */
export function buildPaidMap(items: IndexedLesson[], watched: Record<string, Watch>, info: PracticeInfo): MapCourse[] {
  const courses = new Map<string, MapCourse>()
  for (const item of items) {
    const key = item.courseTitle
    let c = courses.get(key)
    if (!c) { c = { title: item.courseTitle, instructor: item.instructor, chapters: [], total: 0, watched: 0, practised: 0 }; courses.set(key, c) }
    let ch = c.chapters.find(x => x.id === item.lesson.chapterId)
    if (!ch) { ch = { id: item.lesson.chapterId, title: item.lesson.chapterTitle, videos: [], watched: 0, practised: 0 }; c.chapters.push(ch) }
    const uri = item.lesson.video.uri
    const w = watched[uri]
    const pct = w?.done ? 100 : w?.d ? Math.min(100, Math.round((w.t / w.d) * 100)) : 0
    const links = linkedLessons(item)
    const how: MapVideo['how'] = info.tabPlayed.has(uri) ? 'tab' : info.marked.has(uri) ? 'mark' : links.some(info.lessonDone) ? 'lesson' : undefined
    const v: MapVideo = {
      uri, title: item.lesson.title, item, watchedPct: pct, watched: !!w?.done, started: !!w && (w.t ?? 0) > 5,
      practised: !!how, how, links, hasTab: item.lesson.gpTabs.length > 0 || item.lesson.images.length > 0 || !!item.lesson.pdf,
    }
    ch.videos.push(v)
  }
  for (const c of courses.values()) {
    for (const ch of c.chapters) {
      ch.watched = ch.videos.filter(v => v.watched).length
      ch.practised = ch.videos.filter(v => v.practised).length
      c.total += ch.videos.length
      c.watched += ch.watched
      c.practised += ch.practised
    }
    const all = c.chapters.flatMap(ch => ch.videos)
    c.nextWatch = all.find(v => !v.watched)
    c.nextPractise = all.find(v => v.watched && !v.practised)
  }
  return [...courses.values()]
}

export function loadMarked(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(PRACTICED_KEY) ?? '[]') as string[]) } catch { return new Set() }
}
export function setMarked(uri: string, on: boolean) {
  const s = loadMarked()
  if (on) s.add(uri); else s.delete(uri)
  try { localStorage.setItem(PRACTICED_KEY, JSON.stringify([...s])) } catch { /* storage unavailable */ }
  dispatchEvent(new Event('kg-paid-map'))
}

export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0)
