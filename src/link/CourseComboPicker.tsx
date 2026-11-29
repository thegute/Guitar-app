// 1-Tap "Guitar Journey Combos" Picker + Active Courses Focus (feeds Today's Practice & cross-course links).
import { useEffect, useState } from 'react'
import {
  COURSE_COMBOS,
  courseDisplayName,
  loadActiveComboId,
  loadActiveCourses,
  saveActiveCourses,
  selectCourseCombo,
  type CourseKey,
} from './courseLinks'
import { liveCourseKeys } from './videoMoments'
import { PATHS } from '../course'

const ALL_KEYS: CourseKey[] = ['theory', ...(Object.keys(PATHS) as (keyof typeof PATHS)[])]

export function CourseComboPicker() {
  const [comboId, setComboId] = useState(() => loadActiveComboId())
  const [active, setActive] = useState<CourseKey[]>(() => loadActiveCourses())
  const [open, setOpen] = useState(false)
  const liveSet = new Set(liveCourseKeys())

  useEffect(() => {
    const sync = () => {
      setComboId(loadActiveComboId())
      setActive(loadActiveCourses())
    }
    addEventListener('kg-active-courses', sync)
    return () => removeEventListener('kg-active-courses', sync)
  }, [])

  const curCombo = COURSE_COMBOS.find(c => c.id === comboId)

  const pickCombo = (id: string) => {
    const found = selectCourseCombo(id)
    if (found) {
      setComboId(found.id)
      setActive(found.courses)
    }
  }

  const toggleCourse = (k: CourseKey) => {
    const next = active.includes(k)
      ? (active.length > 1 ? active.filter(x => x !== k) : active)
      : [...active, k]
    saveActiveCourses(next, 'custom')
    setComboId('custom')
    setActive(next)
  }

  return (
    <section className="panel stack course-combo-box" style={{ gap: 8 }} data-testid="course-combo-picker">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <div>
          <b>Your active course focus</b>
          <div className="small muted">
            {curCombo ? `${curCombo.name} · ` : ''}
            {active.map(courseDisplayName).join(' + ')}
          </div>
        </div>
        <button
          type="button"
          className={`btn sm${open ? ' primary' : ''}`}
          onClick={() => setOpen(v => !v)}
          data-testid="course-combo-toggle"
        >
          {open ? 'Done' : 'Pick a combo ▾'}
        </button>
      </div>

      {open && (
        <div className="stack" style={{ gap: 10 }}>
          <div className="course-combo-grid">
            {COURSE_COMBOS.map(c => {
              const sel = comboId === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`course-combo-card${sel ? ' on' : ''}`}
                  onClick={() => pickCombo(c.id)}
                  data-testid={`course-combo-${c.id}`}
                >
                  <b>{sel ? '✓ ' : ''}{c.name}</b>
                  <span className="small muted">{c.tagline}</span>
                  <span className="small" style={{ opacity: 0.9 }}>
                    {c.courses.map(k => liveSet.has(k) ? courseDisplayName(k) : `${courseDisplayName(k)} (soon)`).join(' · ')}
                  </span>
                  <span className="small muted">Labs: {c.labs.join(', ')}</span>
                </button>
              )
            })}
          </div>

          <div className="stack" style={{ gap: 4 }}>
            <span className="small muted"><b>Or mix your own active courses</b> (feeds Today&apos;s Practice):</span>
            <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
              {ALL_KEYS.map(k => {
                const on = active.includes(k)
                const ready = liveSet.has(k)
                return (
                  <button
                    key={k}
                    type="button"
                    className={`btn sm${on ? ' primary' : ' ghost'}`}
                    onClick={() => toggleCourse(k)}
                    data-testid={`course-star-${k}`}
                    title={ready ? `${courseDisplayName(k)} (live with teacher videos)` : `${courseDisplayName(k)} (videos coming soon)`}
                  >
                    {on ? '✓ ' : '+ '}{courseDisplayName(k)}{ready ? '' : ' (videos coming)'}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
