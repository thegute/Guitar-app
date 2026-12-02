// Fingerstyle Mastery Course card: shown in Learn → Course and in the Lessons browser.
// Displays Continue (next unfinished lesson) and all 4 levels (Beginner → Advanced) with completion ticks.
import { useEffect, useState } from 'react'
import { FINGERSTYLE_COURSE, FS_LEVEL_NAMES } from './fingerstyleMastery'
import { lessonProgress } from './progress'
import { openCreate } from '../nav'

export function FingerstyleCourseCard({ onOpen }: { onOpen: (id: string) => void }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    const f = () => setTick(t => t + 1)
    addEventListener('kg-course', f)
    return () => removeEventListener('kg-course', f)
  }, [])

  const prog = (id: string) => lessonProgress(id)
  const next = FINGERSTYLE_COURSE.find(l => !prog(l.id).done) ?? FINGERSTYLE_COURSE[0]
  const np = prog(next.id)
  const totalDone = FINGERSTYLE_COURSE.filter(l => prog(l.id).done).length
  const levels = [1, 2, 3, 4] as const

  return (
    <section className="course-levels stack" style={{ gap: 10 }} data-tour="fingerstyle-course">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }}>
        <h2 style={{ margin: 0 }}>Fingerstyle Mastery (Beginner → Advanced)</h2>
        <span className="small muted">{totalDone}/{FINGERSTYLE_COURSE.length} lessons done</span>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        Four in-depth levels covering p-i-m-a foundations, Ballad, Folk, Travis / Chet Atkins, Marco Cirillo melodic fingerstyle,
        Pop covers, Celtic in standard tuning, Boom-Chuck (Tommy Emmanuel), Jazz chord melody, and arranging any song by ear — with
        curated YouTube lessons, playable Play drills, Floating Hand guidance, and spaced reviews.
      </p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="continue-card deep-preview" style={{ flex: '1 1 240px' }} data-testid="fs-course-continue" onClick={() => onOpen(next.id)}>
          <span className="small muted">
            {np.steps.length ? 'Continue' : totalDone > 0 ? 'Next lesson' : 'Start Fingerstyle Mastery'} · Level {next.level}, lesson {next.n}
          </span>
          <b>{next.title}</b>
          <span className="small muted">{next.goal}</span>
        </button>
      </div>

      {levels.map(lv => {
        const ls = FINGERSTYLE_COURSE.filter(l => l.level === lv)
        const done = ls.filter(l => prog(l.id).done).length
        return (
          <section key={lv} className="chapter">
            <h3 style={{ margin: '4px 0' }}>
              Level {lv} · {FS_LEVEL_NAMES[lv - 1]} <span className="small muted">{done}/{ls.length}</span>
            </h3>
            <ul className="lesson-index">
              {ls.map(l => {
                const p = prog(l.id)
                const pct = Math.round((p.steps.filter(x => !x.startsWith('day:')).length / l.steps.length) * 100)
                return (
                  <li key={l.id}>
                    <button onClick={() => onOpen(l.id)} className={p.done ? 'read' : ''} data-testid={`course-lesson-${l.id}`}>
                      <span className="tick" aria-label={p.done ? 'finished' : 'not finished'}>{p.done ? '✓' : ''}</span>
                      <span>{l.n}. {l.title}</span>
                      <span className="small muted">{p.done ? 'done' : pct ? `${pct}%` : `${l.minutes} min`}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="btn sm primary" onClick={() => openCreate({ tab: 'write', style: 'fingerstyle', difficulty: 'beginner' })}>
          Practice any style in Create Studio →
        </button>
      </div>
    </section>
  )
}
