// Skill map, this week's plan and review cards, under the course list in Learn (study.ts has the logic), plus the
// "learn it with one teacher" playlists each course shows (TeacherPlaylists).
import { useEffect, useState } from 'react'
import { Fold } from '../components/Fold'
import { Ico } from '../components/Icon'
import { openFloatingCard } from '../float/bus'
import { loadActiveCourses } from '../link/courseLinks'
import { setActiveWatchClip } from '../link/videoMoments'
import { reviewDone } from './progress'
import { dueLessons, reviewCards, skillMap, teacherPlaylists, weekPlan, type CourseId } from './study'

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0)

function useCourseTick() {
  const [, setT] = useState(0)
  useEffect(() => {
    const f = () => setT(n => n + 1)
    addEventListener('kg-course', f); addEventListener('kg-active-courses', f)
    return () => { removeEventListener('kg-course', f); removeEventListener('kg-active-courses', f) }
  }, [])
}

function floatClip(c: { videoId: string; videoTitle: string; teacher: string; from: number; to: number; what: string; lessonId: string; lessonTitle: string }) {
  setActiveWatchClip({ ...c, step: '' })
  openFloatingCard('watch-clip')
}

export function StudyTools({ onOpen }: { onOpen: (id: string) => void }) {
  useCourseTick()
  const due = dueLessons()
  const active = loadActiveCourses() as CourseId[]
  const plan = weekPlan(active)
  const map = skillMap()
  const started = map.filter(c => c.done > 0 || c.units.some(u => u.lessons.some(l => l.started)))
  return (
    <section className="stack study-tools" style={{ gap: 8 }} data-testid="study-tools">
      {due.length > 0 && (
        <Fold id="studyCards" title="Review cards" summary={`${due.length} lesson${due.length > 1 ? 's' : ''} due`} defaultOpen
          hint="On a lesson's review day: what its teachers stress, each with the clip that shows it. Then do the lesson's short check.">
          <ReviewCards ids={due.map(l => l.id)} onOpen={onOpen} />
        </Fold>
      )}
      <Fold id="studyWeek" title="Your week" summary={plan[0]?.items[plan[0].items.length - 1]?.title ? `Today: ${plan[0].items[plan[0].items.length - 1].title}` : undefined}
        hint="The courses you're working through (pick them with the course combos), one lesson a day in turn, reviews first. It's made fresh each time, so a missed day never piles up.">
        <div className="stack" style={{ gap: 6 }} data-testid="study-week">
          {plan.map(d => (
            <div key={d.day} className="week-day">
              <b className="small">{d.label}</b>
              <div className="stack" style={{ gap: 4 }}>
                {d.items.length ? d.items.map(it => (
                  <button key={it.kind + it.lessonId} className="week-item" onClick={() => onOpen(it.lessonId)}>
                    <Ico n={it.kind === 'review' ? 'again' : 'book'} />
                    <span><b className="small">{it.title}</b><span className="small muted"> · {it.note}</span></span>
                  </button>
                )) : <span className="small muted">Rest, or anything you like</span>}
              </div>
            </div>
          ))}
        </div>
      </Fold>
      <Fold id="studySkills" title="Your skill map" summary={`${map.reduce((n, c) => n + c.done, 0)} of ${map.reduce((n, c) => n + c.total, 0)} lessons`}
        hint="Every course and unit, coloured by how far you are. Tap a unit to open its next lesson.">
        <div className="stack" style={{ gap: 8 }} data-testid="skill-map">
          {(started.length ? [...started, ...map.filter(c => !started.includes(c))] : map).map(c => (
            <div key={c.id} className="skill-course">
              <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
                <b className="small">{c.name}</b><span className="small muted">{c.done}/{c.total}</span>
              </div>
              <div className="skill-units">
                {c.units.map(u => {
                  const next = u.lessons.find(l => !l.done) ?? u.lessons[0]
                  const p = pct(u.done, u.total)
                  const started = u.lessons.some(l => l.started)
                  return (
                    <button key={u.name} className={`skill-unit${p === 100 ? ' full' : p > 0 || started ? ' some' : ''}`} onClick={() => next && onOpen(next.id)}
                      title={`${u.name}: ${u.done} of ${u.total} lessons`} data-testid="skill-unit">
                      <span className="skill-fill" style={{ height: `${Math.max(p, started ? 12 : 0)}%` }} />
                      <span className="skill-name">{u.name}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </Fold>
    </section>
  )
}

function ReviewCards({ ids, onOpen }: { ids: string[]; onOpen: (id: string) => void }) {
  const lessons = dueLessons().filter(l => ids.includes(l.id)).slice(0, 4)
  return (
    <div className="stack" style={{ gap: 8 }} data-testid="review-cards">
      {lessons.map(l => {
        const cards = reviewCards(l)
        return (
          <div key={l.id} className="review-lesson stack" style={{ gap: 6 }}>
            <b className="small">{l.title}</b>
            {cards.length ? cards.map(c => <Card key={c.videoId} c={c} />) : <span className="small muted">No teacher cards for this one yet: do its check.</span>}
            <div className="row" style={{ gap: 6 }}>
              <button className="btn sm" onClick={() => onOpen(l.id)}>Open the lesson's check</button>
              <button className="btn sm ghost" onClick={() => reviewDone(l.id)} data-testid="review-done">I remember it</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Card({ c }: { c: ReturnType<typeof reviewCards>[number] }) {
  const [flip, setFlip] = useState(false)
  return (
    <div className={`review-card${flip ? ' flip' : ''}`} data-testid="review-card">
      {flip ? (
        <>
          <span>{c.point}</span>
          <button className="btn sm" onClick={() => floatClip({ ...c, what: c.point })}><Ico n="film" /> {c.teacher} shows it</button>
        </>
      ) : (
        <button className="review-front" onClick={() => setFlip(true)}>
          <span className="small muted">{c.teacher}</span>
          <b>What does {c.teacher} stress here?</b>
          <span className="small muted">Think, then tap to see</span>
        </button>
      )}
    </div>
  )
}

/** "Learn it with one teacher": a course's teachers who cover several of its lessons, their clips in lesson order */
export function TeacherPlaylists({ course, onOpen }: { course: CourseId; onOpen: (id: string) => void }) {
  const lists = teacherPlaylists(course)
  const [open, setOpen] = useState<string | null>(null)
  if (!lists.length) return null
  const cur = lists.find(t => t.teacher === open)
  return (
    <div className="teacher-lists" data-testid={`teacher-lists-${course}`}>
      <span className="small muted">Learn it with one teacher:</span>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        {lists.slice(0, 6).map(t => (
          <button key={t.teacher} className="chip" aria-pressed={open === t.teacher} onClick={() => setOpen(open === t.teacher ? null : t.teacher)} data-testid="teacher-chip">
            {t.teacher} <span className="small muted">{t.items.length}</span>
          </button>
        ))}
      </div>
      {cur && (
        <ol className="teacher-list small" data-testid="teacher-list">
          {cur.items.map(it => (
            <li key={it.lessonId}>
              <button className="link-btn" onClick={() => floatClip({ videoId: it.video.id, videoTitle: it.video.title, teacher: cur.teacher, from: it.from, to: it.to, what: it.what, lessonId: it.lessonId, lessonTitle: it.lessonTitle })}>
                <Ico n="play" /> {it.lessonTitle}
              </button>
              <button className="link-btn muted" onClick={() => onOpen(it.lessonId)}>lesson</button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
