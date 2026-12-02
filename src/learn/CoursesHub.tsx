// Unified Courses Hub inside Learn → Courses:
// Brings all 3 course experiences into ONE clear screen:
// 1. Pinned "My Active Courses" bar (started built-in courses + connected downloaded Video Courses like Roy Ziv!)
// 2. Clean 3-way switcher: Built-In Courses (Course Cards) | My Video Courses (Course Studio) | Zero to Hero
import { useEffect, useMemo, useState } from 'react'
import { Ico } from '../components/Icon'
import { COURSE, FINGERSTYLE_COURSE, LOOPING_COURSE, PATHS, PATH_NAMES } from '../course'
import { lessonProgress } from '../course/progress'
import { LessonList, PATH_READY } from './LessonReader'
import { ZeroToHero } from './ZeroToHero'
import { VideoLessons } from '../lessons/VideoLessons'
import { progress as videoProgress, savedFolders } from '../lessons/folders'
import { getCachedCourseMap, resolveCourse } from '../lessons/courseMap'

type CoursesSubView = 'builtin' | 'videos' | 'z2h'

interface ActiveCourseCard {
  id: string
  kind: 'builtin' | 'video'
  title: string
  sub: string
  pct: number
  nextLabel: string
  action: () => void
}

export function CoursesHub({
  instId,
  onOpenLesson,
  onOpenRecordings,
}: {
  instId: string
  onOpenLesson: (id: string) => void
  onOpenRecordings: () => void
}) {
  const [sub, setSub] = useState<CoursesSubView>(() => {
    try {
      const v = sessionStorage.getItem('kg:coursesSubView') as CoursesSubView | null
      return v === 'builtin' || v === 'videos' || v === 'z2h' ? v : 'builtin'
    } catch { return 'builtin' }
  })
  const pickSub = (next: CoursesSubView) => {
    setSub(next)
    try { sessionStorage.setItem('kg:coursesSubView', next) } catch { /* ignore */ }
  }

  const [, setTick] = useState(0)
  useEffect(() => {
    const f = () => setTick(t => t + 1)
    addEventListener('kg-course', f)
    addEventListener('kg-courses-changed', f)
    return () => {
      removeEventListener('kg-course', f)
      removeEventListener('kg-courses-changed', f)
    }
  }, [])

  const isGuitar = instId === 'guitar'

  const activeCourses = useMemo<ActiveCourseCard[]>(() => {
    const out: ActiveCourseCard[] = []

    // 1. Connected downloaded Video Courses (e.g. Roy Ziv Hexatonic)
    const folders = savedFolders()
    const vProg = videoProgress()
    for (const f of folders) {
      const resolved = resolveCourse(f, getCachedCourseMap(f.tree))
      const total = resolved.lessons.length
      if (!total) continue
      const done = resolved.lessons.filter(l => vProg[l.video.uri]?.done).length
      const last = resolved.lessons
        .filter(l => vProg[l.video.uri]?.at)
        .sort((a, b) => (vProg[b.video.uri].at ?? 0) - (vProg[a.video.uri].at ?? 0))[0]
      const next = (last && !vProg[last.video.uri]?.done ? last : resolved.lessons.find(l => !vProg[l.video.uri]?.done)) ?? resolved.lessons[0]
      out.push({
        id: `vid:${f.tree}`,
        kind: 'video',
        title: resolved.title,
        sub: `${done}/${total} videos · Video Course`,
        pct: Math.round((done / total) * 100),
        nextLabel: next ? next.title : 'Open course',
        action: () => pickSub('videos'),
      })
    }

    // 2. Started built-in courses (Theory + Pathways including Making Beats)
    const addBuiltin = (id: string, title: string, list: { id: string; title: string }[]) => {
      if (!list.length) return
      const done = list.filter(l => lessonProgress(l.id).done).length
      const started = done > 0 || list.some(l => lessonProgress(l.id).steps.length > 0)
      if (!started) return
      const next = list.find(l => !lessonProgress(l.id).done) ?? list[0]
      out.push({
        id: `bi:${id}`,
        kind: 'builtin',
        title,
        sub: `${done}/${list.length} lessons done`,
        pct: Math.round((done / list.length) * 100),
        nextLabel: next.title,
        action: () => onOpenLesson(next.id),
      })
    }

    addBuiltin('theory', 'The theory course', COURSE)
    if (isGuitar) {
      addBuiltin('fsMastery', 'Fingerstyle Mastery (8 Styles)', FINGERSTYLE_COURSE)
      addBuiltin('loopMastery', 'Layered Guitar Looping Mastery', LOOPING_COURSE)
      for (const k of Object.keys(PATHS) as (keyof typeof PATHS)[]) {
        if (!PATH_READY[k]) continue
        addBuiltin(k, PATH_NAMES[k], PATHS[k])
      }
    }

    return out
  }, [isGuitar, onOpenLesson]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stack courses-hub" style={{ gap: 12 }} data-testid="courses-hub">
      {/* Pinned My Active Courses Strip */}
      {activeCourses.length > 0 && (
        <section className="panel stack" style={{ gap: 8 }} data-testid="active-courses-strip">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <b>My Active Courses</b>
            <span className="small muted">Jump right back where you left off</span>
          </div>
          <div className="active-courses-row">
            {activeCourses.map(ac => (
              <div key={ac.id} className="active-course-pill">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span className="row" style={{ gap: 5, alignItems: 'center', minWidth: 0 }}>
                    <Ico n={ac.kind === 'video' ? 'film' : 'book'} />
                    <b className="ac-title">{ac.title}</b>
                  </span>
                  <span className="small muted tabular">{ac.pct}%</span>
                </div>
                <span className="small muted ac-sub">{ac.sub}</span>
                <div className="bar" style={{ height: 4 }}><div style={{ width: `${ac.pct}%` }} /></div>
                <button type="button" className="btn sm primary" onClick={ac.action} data-testid={`ac-continue-${ac.id}`}>
                  <Ico n="play" fill /> Continue: {ac.nextLabel}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Clean 3-way switcher uniting ALL course experiences */}
      <div className="seg courses-hub-tabs" role="tablist" aria-label="Course type" data-testid="courses-hub-tabs">
        <button type="button" role="tab" className="btn sm" aria-pressed={sub === 'builtin'} onClick={() => pickSub('builtin')} data-testid="courses-sub-builtin">
          <Ico n="book" /> Built-In Courses
        </button>
        <button type="button" role="tab" className="btn sm" aria-pressed={sub === 'videos'} onClick={() => pickSub('videos')} data-testid="courses-sub-videos">
          <Ico n="film" /> My Video Courses
        </button>
        {isGuitar && (
          <button type="button" role="tab" className="btn sm" aria-pressed={sub === 'z2h'} onClick={() => pickSub('z2h')} data-testid="courses-sub-z2h">
            <Ico n="target" /> Zero to Hero
          </button>
        )}
      </div>

      {sub === 'builtin' && (
        <LessonList instId={instId} onOpen={onOpenLesson} onExit={() => pickSub('builtin')} embedded />
      )}
      {sub === 'videos' && (
        <VideoLessons onExit={() => pickSub('builtin')} />
      )}
      {sub === 'z2h' && isGuitar && (
        <div className="panel">
          <ZeroToHero onRecordings={onOpenRecordings} onBrowseLessons={() => pickSub('builtin')} />
        </div>
      )}
    </div>
  )
}
