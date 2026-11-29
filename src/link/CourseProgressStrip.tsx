// Compact Course Progress Strip:
// Shows live progress across all switched-on KGuitar courses (Theory, Technique, Bluegrass, Acoustic, Improv,
// plus any future course Claude turns on) AND connected local paid courses — with a 1-tap "Resume next" button.
import { useEffect, useState } from 'react'
import { COURSE, PATHS } from '../course'
import { lessonProgress } from '../course/progress'
import { courseDisplayName, loadActiveCourses, nextCourseLessonForActive, type CourseKey } from './courseLinks'
import { liveCourseKeys } from './videoMoments'
import { indexConnectedCourses, onCourseIndexChange, type IndexedLesson } from '../lessons/courseIndex'
import { learnGo } from '../nav'

function courseStats(k: CourseKey): { done: number; total: number; nextId: string; pct: number } {
  const list = k === 'theory' ? COURSE : (PATHS[k] ?? [])
  let done = 0
  let nextId = list[0]?.id ?? ''
  for (const l of list) {
    if (lessonProgress(l.id).done) done++
    else if (!nextId || lessonProgress(nextId).done) nextId = l.id
  }
  const total = list.length || 1
  return { done, total, nextId, pct: Math.round((done / total) * 100) }
}

export function CourseProgressStrip({ onOpen }: { onOpen: (lessonId: string) => void }) {
  const [, bump] = useState(0)
  const [paidItems, setPaidItems] = useState<IndexedLesson[]>([])

  useEffect(() => {
    let alive = true
    const loadPaid = () => { void indexConnectedCourses().then(list => { if (alive) setPaidItems(list) }).catch(() => { /* ignore */ }) }
    loadPaid()
    const offPaid = onCourseIndexChange(loadPaid)
    const f = () => bump(n => n + 1)
    addEventListener('kg-course', f)
    addEventListener('kg-active-courses', f)
    return () => {
      alive = false
      offPaid()
      removeEventListener('kg-course', f)
      removeEventListener('kg-active-courses', f)
    }
  }, [])

  const live = liveCourseKeys()
  const active = new Set(loadActiveCourses())
  const nextActive = nextCourseLessonForActive()

  // Count distinct connected local paid courses
  const paidCourses = new Set(paidItems.map(x => x.courseTitle)).size

  return (
    <section className="panel stack course-progress-strip" style={{ gap: 8 }} data-testid="course-progress-strip">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <div>
          <b>Your courses at a glance</b>
          <span className="small muted" style={{ marginLeft: 8 }}>
            {live.length} live courses{paidCourses > 0 ? ` · ${paidCourses} connected video ${paidCourses === 1 ? 'course' : 'courses'}` : ''}
          </span>
        </div>
        {nextActive && (
          <button
            type="button"
            className="btn sm primary"
            onClick={() => onOpen(nextActive.lesson.id)}
            data-testid="course-strip-resume"
          >
            {nextActive.inProgress ? 'Resume' : 'Next'}: {nextActive.lesson.title}
          </button>
        )}
      </div>

      <div className="course-prog-pills">
        {live.map(k => {
          const st = courseStats(k)
          const focused = active.has(k)
          return (
            <button
              key={k}
              type="button"
              className={`course-prog-pill${focused ? ' focused' : ''}`}
              onClick={() => st.nextId && onOpen(st.nextId)}
              data-testid={`course-prog-${k}`}
              title={`Open next lesson in ${courseDisplayName(k)}`}
            >
              <span className="course-prog-name">{courseDisplayName(k)}</span>
              <span className="small muted">{st.done}/{st.total}</span>
              <span className="course-prog-bar" aria-hidden="true">
                <span style={{ width: `${st.pct}%` }} />
              </span>
            </button>
          )
        })}
        {paidCourses > 0 && (
          <button
            type="button"
            className="course-prog-pill"
            onClick={() => learnGo({ tool: 'videos' })}
            data-testid="course-prog-paid"
            title="Open your connected local video courses"
          >
            <span className="course-prog-name">Your video courses</span>
            <span className="small muted">{paidItems.length} clips</span>
            <span className="course-prog-bar" aria-hidden="true">
              <span style={{ width: '100%' }} />
            </span>
          </button>
        )}
      </div>
    </section>
  )
}
