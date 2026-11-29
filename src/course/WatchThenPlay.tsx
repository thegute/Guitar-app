// Watch, then play (owner 2026-11-29): a drill part of a teacher's video loops right in the lesson (up to three times),
// with what the teacher warns about and the teacher's tempo, then one tap opens the matching practice from the lesson
// (an exercise starts at the teacher's starting tempo) so you play it straight away with the mic listening.
import { useEffect, useRef, useState } from 'react'
import { TakeRecorder } from '../audio/takeRecorder'
import { keepRecording } from '../audio/recordings'
import { Ico } from '../components/Icon'
import type { CourseLesson, Task } from './types'
import type { WatchPart, WatchVideo } from './watch'
import { setTempoGoal, startFor } from './tempoGoals'

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const PLAYS = 3

/** every practice task of a lesson: its goals' tasks and the challenge, quizzes left out */
export function practiceTasks(lesson: CourseLesson): Task[] {
  const out: Task[] = []
  for (const s of lesson.steps) {
    if (s.kind !== 'practice') continue
    for (const g of s.goals) out.push(...g.tasks)
    if (s.challenge) out.push(s.challenge)
  }
  return out.filter(t => !('quiz' in t))
}

const STOP = new Set('the a an and or of to in on for with your you this that it is are play practice practise drill slowly then each one two'.split(' '))
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)))

/** the practice task that best fits a drill's description (words in common; things you play beat tools; else the first) */
export function bestTaskFor(tasks: Task[], text: string): Task | undefined {
  const want = words(text)
  let best: Task | undefined, score = -1
  for (const t of tasks) {
    const w = words(`${t.label} ${'note' in t ? t.note ?? '' : ''}`)
    let s = 0
    for (const x of w) if (want.has(x)) s += 2
    if ('exercise' in t || 'ex' in t) s += 1
    if (s > score) { score = s; best = t }
  }
  return best
}

export function WatchThenPlay({ v, part, lesson, task, tasks, tempo, mistakes, runTask, onClose }: {
  v: WatchVideo; part: WatchPart; lesson: CourseLesson; task?: Task; tasks: Task[]
  tempo?: { start?: number; goal: number }; mistakes: string[]; runTask: (t: Task) => void; onClose: () => void
}) {
  const [play, setPlay] = useState(1)
  const [pick, setPick] = useState<Task | undefined>(task)
  const len = Math.max(5, part.to - part.from)
  // replay the stretch: YouTube's own loop ignores start/end, so the player is reloaded when the part has played
  useEffect(() => {
    if (play >= PLAYS) return
    const id = setTimeout(() => setPlay(n => n + 1), (len + 2) * 1000)
    return () => clearTimeout(id)
  }, [play, len])
  const origin = typeof location !== 'undefined' && /^https?:/.test(location.origin) ? location.origin : ''
  const go = (t: Task) => {
    if (tempo && 'exercise' in t) setTempoGoal(t.exercise, tempo, v.teacher, v.id, part.from)
    onClose()
    runTask(t)
  }
  return (
    <div className="wtp panel" data-testid="wtp">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <b className="small"><Ico n="loop" /> Watch it {PLAYS} times, then play it</b>
        <button className="btn sm ghost" onClick={onClose} aria-label="Close">Close</button>
      </div>
      <div className="lv-frame watch-frame">
        <iframe key={`${part.from}:${play}`} data-testid="wtp-player"
          src={`https://www.youtube.com/embed/${v.id}?playsinline=1&rel=0&autoplay=1&start=${part.from}&end=${part.to}${origin ? `&origin=${encodeURIComponent(origin)}` : ''}`}
          title={v.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      </div>
      <div className="row small" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <span data-testid="wtp-count">{mmss(part.from)}–{mmss(part.to)} · watching {Math.min(play, PLAYS)} of {PLAYS}</span>
        <button className="btn sm ghost" onClick={() => setPlay(1)}>Watch again</button>
      </div>
      <YouVsTeacher title={`${v.teacher}: ${part.what.split(':')[0].slice(0, 60)}`} seconds={len} onTeacher={() => setPlay(1)} />
      {mistakes.length > 0 && (
        <div className="wtp-watch" data-testid="wtp-checklist">
          <b className="small">Check before you play</b>
          <ul className="small">{mistakes.map(m => <li key={m}>{m}</li>)}</ul>
        </div>
      )}
      {tempo && (
        <p className="small" style={{ margin: 0 }} data-testid="wtp-tempo">
          <Ico n="timer" /> {v.teacher}'s tempo: start at {startFor(tempo)} BPM, aim for {tempo.goal} BPM.
          {pick && 'exercise' in pick ? ' The exercise opens at the starting tempo and keeps the goal.' : ''}
        </p>
      )}
      {pick && (
        <button className="btn primary" onClick={() => go(pick)} data-testid="wtp-go">
          <Ico n="guitar" /> Now play it: {pick.label}
        </button>
      )}
      {tasks.length > 1 && (
        <label className="small row" style={{ gap: 6, alignItems: 'center' }}>
          Or play
          <select value={pick ? tasks.indexOf(pick) : 0} onChange={e => setPick(tasks[Number(e.target.value)])} data-testid="wtp-pick">
            {tasks.map((t, i) => <option key={i} value={i}>{t.label}</option>)}
          </select>
        </label>
      )}
      <span className="small muted">From {lesson.title}.</span>
    </div>
  )
}

/** You vs the teacher: record your try at the drill, hear it right after the teacher's clip, keep it in My recordings. */
function YouVsTeacher({ title, seconds, onTeacher }: { title: string; seconds: number; onTeacher: () => void }) {
  const rec = useRef<TakeRecorder | null>(null)
  const [state, setState] = useState<'idle' | 'rec' | 'done'>('idle')
  const [take, setTake] = useState<{ blob: Blob; url: string; seconds: number } | null>(null)
  const [kept, setKept] = useState(false)
  const [err, setErr] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); void rec.current?.stop(); if (take) URL.revokeObjectURL(take.url) }, [take])
  const stop = async () => {
    if (timer.current) clearTimeout(timer.current)
    const r = await rec.current?.stop()
    rec.current = null
    if (r) { setTake({ ...r, url: URL.createObjectURL(r.blob) }); setState('done') } else setState('idle')
  }
  const start = async () => {
    setErr(''); setKept(false)
    try {
      rec.current = new TakeRecorder()
      await rec.current.start()
      setState('rec')
      timer.current = setTimeout(() => void stop(), Math.min(120, seconds + 10) * 1000)
    } catch { setErr('The mic could not open.'); setState('idle') }
  }
  return (
    <div className="wtp-you" data-testid="wtp-you">
      <b className="small">You vs the teacher</b>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {state === 'rec'
          ? <button className="btn sm on" onClick={() => void stop()}><Ico n="stop" /> Stop</button>
          : <button className="btn sm" onClick={() => void start()} data-testid="wtp-record"><Ico n="record" /> {take ? 'Try again' : 'Record my try'}</button>}
        {take && <>
          <button className="btn sm ghost" onClick={onTeacher}><Ico n="film" /> Teacher</button>
          <audio src={take.url} controls style={{ height: 32, maxWidth: '100%' }} />
          <button className="btn sm ghost" disabled={kept} onClick={() => { void keepRecording(take.blob, `My try: ${title}`, take.seconds).then(() => setKept(true)) }}>{kept ? 'Kept' : 'Keep it'}</button>
        </>}
        {state === 'rec' && <span className="small muted">Recording… play it now</span>}
      </div>
      {err && <span className="small" style={{ color: 'var(--coral)' }}>{err}</span>}
    </div>
  )
}
