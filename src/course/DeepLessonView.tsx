// A deep course lesson, one step at a time: a progress rail (sideways strip on the phone, a column beside the lesson on
// wide screens), the step itself, and Back / Next. Steps: why · learn · worked examples · hear it · mistakes · practice
// week · use it · check (recall, apply, hear, play + explain it back to the teacher) · go deeper. Finishing schedules
// short reviews after 1, 3, 7 and 30 days.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { TeachBack } from '../coach/TeachBack'
import type { Instrument } from '../instrument'
import type { Go } from '../learn/path'
import type { LessonEx } from '../learn/lessonExtras'
import { BlockView, LessonVideoCard, SpotsBlock, rich } from '../learn/LessonReader'
import { KeyChip, LessonKeyProvider, homeOf, useLessonKey } from '../learn/lessonKey'
import { circleChapterFor, openCircleForLesson } from '../circle/links'
import { lessonHome } from './home'
import { stars, usePracticeTimer } from '../learn/progress'
import { Ico } from '../components/Icon'
import { askAssistant } from '../assistant/bus'
import { useScreenInfo } from '../assistant/screen'
import { STEP_LABEL, type CourseLesson, type Step, type Task, type WorkedExample } from './types'
import { REVIEW_DAYS, finishLesson, lessonProgress, nextReviewAt, reviewDone, reviewDue, setAt, stepDone, toggleDay } from './progress'
import { Fretboard } from '../components/Fretboard'
import { playNote } from '../audio/pluck'
import { InYourBooks } from '../books/InYourBooks'
import { lessonPlace, lessonsOf } from './index'
import { useBooks } from '../books/useBooks'
import { TeacherBeats } from './TeacherBeats'
import { WatchHere } from './WatchHere'
import { LessonSongs } from './LessonSongs'
import { openCreate, openExercise, openJam } from '../nav'
import { setActiveLoopDrill } from '../looper/loopDrills'
import { LessonIntegrationBar } from '../link/LessonIntegrationBar'
import { saveCourseReturn, setActiveLessonPoint, type CourseReturnPoint } from '../link/sessionContext'

const KIND_ICON: Record<Step['kind'], Parameters<typeof Ico>[0]['n']> = {
  why: 'target', learn: 'book', examples: 'puzzle', hear: 'ear', mistakes: 'zap', practice: 'calendar', use: 'music', check: 'check', deeper: 'gem',
}

function useCourseProgress(id: string) {
  const [p, setP] = useState(() => lessonProgress(id))
  useEffect(() => { const f = () => setP(lessonProgress(id)); addEventListener('kg-course', f); f(); return () => removeEventListener('kg-course', f) }, [id])
  return p
}

function taskGo(t: Task): Go | null {
  if ('quiz' in t) return { quiz: t.quiz }
  if ('tool' in t) return t.tool === 'jam' ? { tab: 'progressions' } : t.tool === 'tuner' ? { tab: 'tuner' } : { tool: t.tool }
  if ('go' in t) return t.go
  return null
}

/** open one library exercise from a lesson, and bring its card into view (the Exercises page opens on its own section) */
function openLessonExercise(code: string) {
  saveCourseReturn()
  openExercise(code)
  let tries = 0
  const find = () => {
    const head = [...document.querySelectorAll('.ex-card-head')].find(h => new RegExp(`\\b${code}\\b`).test(h.textContent ?? ''))
    if (head) { head.scrollIntoView({ block: 'start', behavior: 'smooth' }); return }
    if (++tries < 30) setTimeout(find, 100)
  }
  setTimeout(find, 150)
}

function TaskButton({ t, onGo, onExercise, done, defGoal }: { t: Task; onGo: (g: Go) => void; onExercise: (ex: LessonEx, shift?: number) => void; done?: boolean; defGoal?: boolean }) {
  const goal = t.goal ?? (defGoal ? ('quiz' in t ? '2 stars' : 'ex' in t ? 'a clean run with the mic' : '') : '')
  const icon = 'quiz' in t ? (t.how === 'play' ? 'mic' : 'puzzle') : 'tool' in t ? (t.tool === 'jam' ? 'drum' : t.tool === 'tuner' ? 'ear' : 'sparkle') : 'play'
  const { shift } = useLessonKey()
  return (
    <button className={`deep-task${done ? ' done' : ''}`} data-testid="deep-task"
      onClick={() => { if ('ex' in t) onExercise(t.ex, shift); else if ('exercise' in t) openLessonExercise(t.exercise); else { const g = taskGo(t); if (g) onGo(g) } }}>
      <span className="deep-task-ico" aria-hidden="true"><Ico n={done ? 'check' : icon} /></span>
      <span className="deep-task-text">
        <b>{t.label}</b>
        <span className="small muted">
          {[t.minutes ? `${t.minutes} min` : '', 'ex' in t ? 'opens in Play, the mic follows you' : 'exercise' in t ? `exercise ${t.exercise}: tempo, Play and the Speed Builder Lab` : 'go' in t ? (t.note ?? '') : 'quiz' in t ? (t.how === 'play' ? 'answer by playing' : 'quiz') : 'tool' in t && t.tool === 'jam' ? 'Jam band' : '', goal ? `goal: ${goal}` : ''].filter(Boolean).join(' · ')}
        </span>
      </span>
    </button>
  )
}

function SpotsFigure({ spots, inst }: { spots: NonNullable<WorkedExample['spots']>; inst: Instrument }) {
  return <SpotsBlock spots={spots} inst={inst} tight />
}

function Example({ ex, inst, n }: { ex: WorkedExample; inst: Instrument; n: number }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="deep-example">
      <p className="deep-example-q"><span className="deep-num">{n}</span>{rich(ex.q)}</p>
      {!open ? (
        <button className="btn sm" data-testid="deep-show" onClick={() => setOpen(true)}>Show me how</button>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          <ol className="deep-example-steps">{ex.steps.map((s, i) => <li key={i}>{rich(s)}</li>)}</ol>
          <p className="deep-answer"><Ico n="check" /> {rich(ex.answer)}</p>
          {ex.spots && <SpotsFigure spots={ex.spots} inst={inst} />}
        </div>
      )}
    </div>
  )
}

function StepBody({ step, inst, lesson, onGo, onExercise }: { step: Step; inst: Instrument; lesson: CourseLesson; onGo: (g: Go) => void; onExercise: (ex: LessonEx, shift?: number) => void }) {
  const p = useCourseProgress(lesson.id)
  const books = useBooks()
  const blocks = (bs: Extract<Step, { blocks: unknown }>['blocks']) => <div className="lesson-body">{bs.map((b, k) => <BlockView key={k} b={b} inst={inst} onGo={onGo} />)}</div>
  const tasks = (ts: Task[]) => <div className="deep-tasks">{ts.map((t, k) => <TaskButton key={k} t={t} onGo={onGo} onExercise={onExercise} />)}</div>
  switch (step.kind) {
    case 'why': case 'learn': return blocks(step.blocks)
    case 'examples': return (
      <div className="stack">
        {step.intro && <p className="small muted" style={{ margin: 0 }}>{step.intro}</p>}
        {step.examples.map((ex, i) => <Example key={i} ex={ex} inst={inst} n={i + 1} />)}
      </div>
    )
    case 'hear': return <div className="stack">{blocks(step.blocks)}<h3 className="deep-sub">Ear drills</h3>{tasks(step.drills)}</div>
    case 'mistakes': return (
      <ul className="deep-mistakes">
        {step.items.map((m, i) => (
          <li key={i}>
            <p className="deep-wrong"><span aria-hidden="true">✗</span> {rich(m.wrong)}</p>
            <p className="deep-right"><span aria-hidden="true">✓</span> {rich(m.right)}</p>
          </li>
        ))}
      </ul>
    )
    case 'practice': return <PracticeStep step={step} lesson={lesson} done={p.steps} onGo={onGo} onExercise={onExercise} />
    case 'use': return <div className="stack">{blocks(step.blocks)}{tasks(step.tasks)}</div>
    case 'check': return <CheckStep step={step} lessonId={lesson.id} onGo={onGo} onExercise={onExercise} />
    case 'deeper': return (
      <div className="stack">
        {step.video && <LessonVideoCard video={step.video} />}
        <InYourBooks topics={lesson.topics} refs={step.books.map(b => ({ book: b.book, where: b.where }))} max={6} onOpen={(id, page) => onGo({ books: { id, page } })} />
        <h3 className="deep-sub">{books.length ? 'Why these pages' : 'In your books'}</h3>
        <ul className="deep-books">
          {step.books.map((b, i) => <li key={i}><Ico n="book" /> <span><b>{b.book}</b>, {b.where}. <span className="muted">{b.why}</span></span></li>)}
        </ul>
        {blocks(step.blocks)}
      </div>
    )
  }
}

/** Practice goals (not days): reach them in one sitting or several, then move on. Quiz goals tick themselves at 2 stars.
 *  A 2–3 minute warm-up carries over from the lesson before; an optional challenge round sits on top. */
function PracticeStep({ step, lesson, done, onGo, onExercise }: { step: Extract<Step, { kind: 'practice' }>; lesson: CourseLesson; done: string[]; onGo: (g: Go) => void; onExercise: (ex: LessonEx, shift?: number) => void }) {
  const st = stars()
  const passed = (t: Task) => 'quiz' in t && (st[t.quiz] ?? 0) >= 2
  const list = lessonsOf(lesson)
  const i = list.findIndex(l => l.id === lesson.id)
  const prev = i > 0 ? list[i - 1] : null
  const prevCheck = prev?.steps.find(x => x.kind === 'check')
  const warm = prevCheck && prevCheck.kind === 'check' ? (prevCheck.tasks.find(t => t.skill === 'Play') ?? prevCheck.tasks[0]) : null
  return (
    <div className="stack">
      <p style={{ margin: 0 }}>Reach these goals in one sitting or over a few, then move on. Quiz goals tick themselves when you pass them.</p>
      <p className="small muted" style={{ margin: 0 }}>{rich(step.intro)}</p>
      {warm && prev && (
        <section className="deep-day deep-warm" data-testid="deep-warmup">
          <header className="deep-day-head"><b>Warm-up</b><span className="muted"> · 2–3 minutes from {prev.title}</span></header>
          <TaskButton t={warm} onGo={onGo} onExercise={onExercise} done={passed(warm)} />
        </section>
      )}
      {step.goals.map((g, k) => {
        const auto = g.tasks.length > 0 && g.tasks.every(t => 'quiz' in t) && g.tasks.every(passed)
        const ok = auto || done.includes('day:' + k)
        return (
          <section key={k} className={`deep-day${ok ? ' done' : ''}`} data-testid="deep-goal">
            <header className="deep-day-head">
              <b>Goal {k + 1}</b><span className="muted"> · {g.focus}</span>
              <label className="deep-day-tick"><input type="checkbox" checked={ok} disabled={auto} onChange={() => toggleDay(lesson.id, k)} /> Reached</label>
            </header>
            <div className="deep-tasks">{g.tasks.map((t, j) => <TaskButton key={j} t={t} onGo={onGo} onExercise={onExercise} done={passed(t)} defGoal />)}</div>
          </section>
        )
      })}
      {step.challenge && (
        <section className="deep-day deep-challenge" data-testid="deep-challenge">
          <header className="deep-day-head"><b><Ico n="zap" /> Challenge round</b><span className="muted"> · optional, for when it feels easy</span></header>
          <p className="small" style={{ margin: 0 }}>{rich(step.challenge.why)}</p>
          <TaskButton t={step.challenge} onGo={onGo} onExercise={onExercise} done={passed(step.challenge)} defGoal />
        </section>
      )}
    </div>
  )
}

function CheckStep({ step, lessonId, onGo, onExercise }: { step: Extract<Step, { kind: 'check' }>; lessonId: string; onGo: (g: Go) => void; onExercise: (ex: LessonEx, shift?: number) => void }) {
  const st = stars()
  const [showPoints, setShowPoints] = useState(false)
  return (
    <div className="stack">
      <p style={{ margin: 0 }}>{step.intro}</p>
      <div className="deep-checks">
        {step.tasks.map((t, i) => {
          const passed = 'quiz' in t && (st[t.quiz] ?? 0) >= 2
          return (
            <div key={i} className={`deep-check${passed ? ' passed' : ''}`}>
              <span className="deep-skill">{t.skill}</span>
              <TaskButton t={t} onGo={onGo} onExercise={onExercise} done={passed} />
            </div>
          )
        })}
      </div>
      <section className="deep-explain">
        <h3 className="deep-sub"><Ico n="talk" /> Explain it back</h3>
        <p className="small" style={{ margin: 0 }}>The best test of understanding: explain it in your own words. The teacher asks you, one question at a time, and tells you what you missed.</p>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn primary sm" data-testid="deep-explain" onClick={() => askAssistant(step.explain.prompt, 'general')}>Explain it to the teacher</button>
          <button className="btn sm ghost" onClick={() => setShowPoints(v => !v)}>{showPoints ? 'Hide' : 'What a good answer covers'}</button>
        </div>
        {showPoints && <ul className="lesson-list">{step.explain.points.map((x, i) => <li key={i}>{x}</li>)}</ul>}
        <TeachBack id={`lesson:${lessonId}`} title="it" points={step.explain.points} />
      </section>
    </div>
  )
}

type DeepProps = { lesson: CourseLesson; inst: Instrument; onExit: () => void; onGo: (g: Go) => void; onExercise: (ex: LessonEx, shift?: number) => void }
export function DeepLessonView(props: DeepProps) {
  return <LessonKeyProvider key={props.lesson.id} id={props.lesson.id}><DeepLessonBody {...props} /></LessonKeyProvider>
}
/** The key the lesson's pictures are written in: the root of its first neck picture. */
function DeepLessonBody({ lesson, inst, onExit, onGo, onExercise }: DeepProps) {
  const p = useCourseProgress(lesson.id)
  const [at, setAtState] = useState(() => Math.min(lessonProgress(lesson.id).at ?? 0, lesson.steps.length - 1))
  const [justDone, setJustDone] = useState(false)
  const top = useRef<HTMLElement>(null)
  usePracticeTimer('theory', true, false)
  const step = lesson.steps[at]
  const home = useMemo(() => lessonHome(lesson, inst.midis), [lesson, inst.midis])
  const circleCh = circleChapterFor(lesson.id)
  const { shift } = useLessonKey()

  // Keep exact lesson/step snapshot active while inside this lesson so any full-screen jump can return right here!
  useEffect(() => {
    setActiveLessonPoint({
      lessonId: lesson.id,
      title: lesson.title,
      place: lessonPlace(lesson),
      stepIndex: at,
      scrollY: 0,
      at: Date.now(),
    })
    return () => setActiveLessonPoint(null)
  }, [at, lesson])

  useEffect(() => {
    const onRestore = (e: Event) => {
      const pt = (e as CustomEvent<CourseReturnPoint>).detail
      if (pt && pt.lessonId === lesson.id) {
        const idx = Math.max(0, Math.min(lesson.steps.length - 1, pt.stepIndex))
        setAtState(idx)
        setAt(lesson.id, idx)
      }
    }
    addEventListener('kg-course-restore', onRestore)
    return () => removeEventListener('kg-course-restore', onRestore)
  }, [lesson.id, lesson.steps.length])

  const captureReturn = () => {
    const main = document.getElementById('main')
    saveCourseReturn({
      lessonId: lesson.id,
      title: lesson.title,
      place: lessonPlace(lesson),
      stepIndex: at,
      scrollY: main?.scrollTop ?? 0,
      at: Date.now(),
    })
  }
  const goAndRemember = (g: Go) => { captureReturn(); onGo(g) }
  const exerciseAndRemember = (ex: LessonEx, sh?: number) => { captureReturn(); onExercise(ex, sh) }

  const go = (i: number) => {
    setAtState(i); setAt(lesson.id, i)
    top.current?.scrollIntoView({ block: 'start' })
    document.querySelector(`[data-step="${i}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }
  const next = () => { stepDone(lesson.id, at); if (at < lesson.steps.length - 1) go(at + 1) }
  const due = reviewDue(p)
  const nextReview = nextReviewAt(p)
  const lessonText = useMemo(() => lesson.steps.flatMap(s => 'blocks' in s ? s.blocks.flatMap(b => 'p' in b ? [b.p] : 'tip' in b ? [b.tip] : 'list' in b ? b.list : []) : []).join(' ').replace(/\*\*/g, ''), [lesson])
  useScreenInfo('lesson', {
    label: `Theory course lesson "${lesson.title}"`,
    summary: `${lessonPlace(lesson)}: "${lesson.title}". Goal: ${lesson.goal} On step ${at + 1} of ${lesson.steps.length} (${STEP_LABEL[step.kind]}: ${step.title}).${p.done ? ' Finished.' : ''} The lesson says: ${lessonText.slice(0, 1800)}`,
  })
  const doneCount = lesson.steps.filter((_, i) => p.steps.includes(String(i))).length
  const pct = Math.round((doneCount / lesson.steps.length) * 100)
  let card: ReactNode = null
  if (due >= 0) card = (
    <div className="deep-review" data-testid="deep-review">
      <b>Review time ({REVIEW_DAYS[due]} day{REVIEW_DAYS[due] > 1 ? 's' : ''} since you finished)</b>
      <span className="small">5 minutes: the Hear it drills and the Check. It's what makes this stick for good.</span>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn sm" onClick={() => go(lesson.steps.findIndex(s => s.kind === 'check'))}>Go to the Check</button>
        <button className="btn sm primary" onClick={() => reviewDone(lesson.id)}>I've done the review</button>
      </div>
    </div>
  )
  return (
    <article className="deep" ref={top} data-lesson-id={lesson.id}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button className="btn sm" onClick={onExit}>← Back</button>
        <span className="small muted">{lessonPlace(lesson)}</span>
      </div>
      <header className="deep-head">
        <h1>{lesson.title}</h1>
        <div className="deep-goal">
          <Ico n="target" />
          <span>
            <b>By the end:</b> {lesson.goal}
            <span className="deep-goal-meta">About {lesson.minutes} minutes to read and listen, then a few practice goals (one sitting or several).{lesson.builds?.length ? ` Builds on: ${lesson.builds.join(', ')}.` : ''}</span>
          </span>
        </div>
        {inst.id !== 'guitar' && <p className="notice small" style={{ margin: 0 }}>The pictures, tabs and quizzes follow your {inst.label.toLowerCase()}'s tuning; the string names in the text are the guitar's.</p>}
        <div className="deep-key small"><KeyChip home={home} /><span className="muted">Every picture, sound and exercise in this lesson moves to the key you pick.</span></div>
        {circleCh && <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => { captureReturn(); openCircleForLesson(lesson.id, (home ?? 0) + shift) }} data-testid="lesson-to-circle"><Ico n="target" /> Practise this on the Circle (Ch {circleCh.num}: {circleCh.title})</button>}
        {lesson.createPractice && (
          <button
            className="btn sm primary"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => {
              captureReturn()
              openCreate({
                tab: 'write',
                style: lesson.createPractice!.style,
                tonic: lesson.createPractice!.tonic,
                difficulty: lesson.createPractice!.difficulty ?? 'beginner',
                chordLayer: true,
              })
            }}
            data-testid="lesson-to-create"
          >
            <Ico n="sparkle" /> {lesson.createPractice.label ?? 'Practice infinite etudes in Create →'}
          </button>
        )}
        {lesson.loopPractice && (
          <button
            className="btn sm primary"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => {
              captureReturn()
              setActiveLoopDrill(lesson.loopPractice!.drillId)
              openJam('loop', { fullPage: true })
            }}
            data-testid="lesson-to-looper"
          >
            <Ico n="loop" /> {lesson.loopPractice.label ?? 'Practice This Loop With Me →'}
          </button>
        )}
        <div className="deep-bar" aria-label={`${pct}% done`}><span style={{ width: `${pct}%` }} /></div>
      </header>
      {inst.id === 'guitar' && (
        <LessonIntegrationBar
          lesson={lesson}
          stepIndex={at}
          rootPc={(((home ?? 9) + shift) % 12 + 12) % 12}
          onGo={goAndRemember}
        />
      )}
      {card}
      {p.done && !justDone && nextReview && due < 0 && <p className="small muted" style={{ margin: 0 }}><Ico n="calendar" /> Finished. Next review: {new Date(nextReview).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}.</p>}
      {/* Simpler 3-Stage Lesson Bar: 1. Learn & Watch -> 2. Practice It -> 3. Check & Pass */}
      {(() => {
        const stageOf = (k: Step['kind']): 0 | 1 | 2 => (k === 'practice' || k === 'use' ? 1 : k === 'check' || k === 'deeper' ? 2 : 0)
        const stages = [
          { n: 1, label: 'Learn & Watch', idxs: lesson.steps.map((s, i) => (stageOf(s.kind) === 0 ? i : -1)).filter(i => i >= 0) },
          { n: 2, label: 'Practice It', idxs: lesson.steps.map((s, i) => (stageOf(s.kind) === 1 ? i : -1)).filter(i => i >= 0) },
          { n: 3, label: 'Check & Pass', idxs: lesson.steps.map((s, i) => (stageOf(s.kind) === 2 ? i : -1)).filter(i => i >= 0) },
        ].filter(st => st.idxs.length > 0)
        const curStage = stageOf(step.kind)
        return (
          <div className="deep-stages" role="tablist" aria-label="Lesson stages" data-testid="deep-stages">
            {stages.map(st => {
              const isCur = st.n - 1 === curStage
              const allDone = st.idxs.every(i => p.steps.includes(String(i)))
              const doneIn = st.idxs.filter(i => p.steps.includes(String(i))).length
              return (
                <button
                  key={st.n}
                  type="button"
                  role="tab"
                  aria-selected={isCur}
                  className={`deep-stage-btn${isCur ? ' on' : ''}${allDone ? ' done' : ''}`}
                  onClick={() => go(st.idxs[0])}
                  data-testid={`deep-stage-${st.n}`}
                >
                  <span className="deep-stage-num">{allDone ? '✓' : st.n}</span>
                  <span className="deep-stage-lbl">{st.label}</span>
                  <span className="small muted tabular">{doneIn}/{st.idxs.length}</span>
                </button>
              )
            })}
          </div>
        )
      })()}
      <div className="deep-layout">
        <nav className="deep-rail" aria-label="Lesson steps">
          {lesson.steps.map((s, i) => (
            <button key={i} data-step={i} className={`deep-rail-step${i === at ? ' on' : ''}${p.steps.includes(String(i)) ? ' done' : ''}`} onClick={() => go(i)} aria-current={i === at ? 'step' : undefined}>
              <span className="deep-rail-ico" aria-hidden="true"><Ico n={p.steps.includes(String(i)) ? 'check' : KIND_ICON[s.kind]} /></span>
              <span className="deep-rail-text">{s.title !== STEP_LABEL[s.kind] && <span className="deep-rail-kind">{STEP_LABEL[s.kind]}</span>}<span className="deep-rail-title">{s.title}</span></span>
            </button>
          ))}
        </nav>
        <section className="deep-step" data-testid="deep-step" key={at}>
          <p className="deep-eyebrow"><Ico n={KIND_ICON[step.kind]} /> {STEP_LABEL[step.kind]} · step {at + 1} of {lesson.steps.length}</p>
          <h2>{step.title}</h2>
          <StepBody step={step} inst={inst} lesson={lesson} onGo={goAndRemember} onExercise={exerciseAndRemember} />
          {lesson.course === 'beats' && step.title === 'In the beat maker' && <TeacherBeats lesson={lesson} onGo={goAndRemember} />}
          <WatchHere lesson={lesson} step={step} guitar={inst.id === 'guitar' || lesson.course === 'beats'}
            runTask={t => { if ('ex' in t) exerciseAndRemember(t.ex); else if ('exercise' in t) openLessonExercise(t.exercise); else { const g = taskGo(t); if (g) goAndRemember(g) } }} />
          {step.kind === 'use' && <LessonSongs lesson={lesson} inst={inst} onGo={goAndRemember} />}
          <footer className="deep-nav deep-nav-sticky">
            {at > 0 ? <button className="btn ghost" onClick={() => go(at - 1)}>← {lesson.steps[at - 1].title}</button> : <span />}
            {at < lesson.steps.length - 1
              ? <button className="btn primary" data-testid="deep-next" onClick={next}>Next: {lesson.steps[at + 1].title} →</button>
              : p.done
                ? <span className="small"><Ico n="check" /> Lesson finished</span>
                : <button className="btn primary" data-testid="deep-finish" onClick={() => { stepDone(lesson.id, at); setJustDone(finishLesson(lesson.id)) }}>Finish the lesson ✓</button>}
          </footer>
          {justDone && (
            <div className="deep-done" data-testid="deep-done">
              <b>Lesson finished. Nice work.</b>
              <span className="small">It comes back for short reviews in {REVIEW_DAYS.join(', ')} days so it sticks. Keep going with the practice goals.</span>
            </div>
          )}
        </section>
      </div>
    </article>
  )
}
