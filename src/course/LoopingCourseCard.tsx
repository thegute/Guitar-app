// Layered Guitar Looping Mastery Course card: shown in Learn → Course and the Course Cards grid.
// Displays Continue, all 4 levels (Beginner → Pro) with completion ticks, and 1-tap Interactive Loop Coach launch.
import { useEffect, useState } from 'react'
import { LOOPING_COURSE, LOOP_LEVEL_NAMES } from './loopingMastery'
import { lessonProgress } from './progress'
import { setActiveLoopDrill } from '../looper/loopDrills'
import { openJam } from '../nav'

export function LoopingCourseCard({ onOpen }: { onOpen: (id: string) => void }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    const f = () => setTick(t => t + 1)
    addEventListener('kg-course', f)
    return () => removeEventListener('kg-course', f)
  }, [])

  const prog = (id: string) => lessonProgress(id)
  const next = LOOPING_COURSE.find(l => !prog(l.id).done) ?? LOOPING_COURSE[0]
  const np = prog(next.id)
  const totalDone = LOOPING_COURSE.filter(l => prog(l.id).done).length
  const levels = [1, 2, 3, 4] as const

  const launchCoach = (drillId: string) => {
    setActiveLoopDrill(drillId)
    openJam('loop', { fullPage: true })
  }

  return (
    <section className="course-levels stack" style={{ gap: 10 }} data-tour="looping-course" data-testid="looping-course-card">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }}>
        <h2 style={{ margin: 0 }}>Layered Guitar Looping Mastery (Beginner → Pro)</h2>
        <span className="small muted">{totalDone}/{LOOPING_COURSE.length} lessons done</span>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        Four in-depth levels (16 lessons + YouTube breakdowns + Hold-My-Hand interactive drills) covering zero-gap seams,
        guitar body percussion, editable AI drums, punchy basslines, synths/piano/strings, per-track pedalboard FX, Verse→Chorus
        Copy A→B, Live Jam Scenes, Smart Key + 3D Hand soloing, Ambient Shimmer/Reverse, M-VAVE stagecraft, and 4-Bar Solo Dashcam.
        Works BOTH with your real guitar AND away from your guitar using built-in Practice Kit clips!
      </p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="continue-card deep-preview" style={{ flex: '1 1 240px' }} data-testid="loop-course-continue" onClick={() => onOpen(next.id)}>
          <span className="small muted">
            {np.steps.length ? 'Continue' : totalDone > 0 ? 'Next lesson' : 'Start Layered Looping Mastery'} · Level {next.level}, lesson {next.n}
          </span>
          <b>{next.title}</b>
          <span className="small muted">{next.goal}</span>
        </button>
      </div>

      {levels.map(lv => {
        const ls = LOOPING_COURSE.filter(l => l.level === lv)
        const done = ls.filter(l => prog(l.id).done).length
        return (
          <section key={lv} className="chapter">
            <h3 style={{ margin: '4px 0' }}>
              Level {lv} · {LOOP_LEVEL_NAMES[lv - 1]} <span className="small muted">{done}/{ls.length}</span>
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
        <button className="btn sm primary" onClick={() => launchCoach(next.loopPractice?.drillId ?? 'lp-d1')} data-testid="loop-course-launch-coach">
          🎓 Open Interactive Loop Coach (Guitar or Practice Kit) →
        </button>
      </div>
    </section>
  )
}
