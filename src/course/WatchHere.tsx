// "Watch" inside a course lesson step: the videos the owner's favourite teachers made on exactly this step's idea
// (LoG Sounds first, then Signals Music Studio), from src/course/watch.ts. Each part is a button that plays just that
// stretch of the video (m:ss–m:ss) right here, with a line on what it shows. Parts that cover the lesson as a whole sit on
// the lesson's first Learn step, together with the matching lessons from his own video courses (Roy Ziv, Paul Davids,
// Mancuso …, found by the lesson's topics through Gemini's course maps; they open in the floating course-video window).
// Guitar only: the teachers play guitar (ukulele and baritone keep the lesson's own videos).
import { useState } from 'react'
import { openFloatingCard } from '../float/bus'
import { setActiveCourseVideo, useCourseMatches, type CourseMatch } from '../lessons/courseIndex'
import { Ico } from '../components/Icon'
import { videoThumb, videoUrl } from '../learn/lessonExtras'
import type { CourseLesson, Step, Task } from './types'
import { WATCH_EXTRAS } from './watchExtras'
import { WatchThenPlay, bestTaskFor, practiceTasks } from './WatchThenPlay'
import { WATCH, type WatchPart, type WatchVideo } from './watch'
import { WATCH_PATHS } from './watchPaths'
import { WATCH_TECH } from './watchTechnique'
import { WATCH_BEATS } from './watchBeats'
import { formatTimeRange, setActiveWatchClip } from '../link/videoMoments'
import { addToPracticeQueue } from '../link/sessionContext'

const LEVEL_LABEL = { beginner: 'easier', intermediate: '', advanced: 'going further' } as const
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** the videos (with only their parts for this step) to show on a step */
export function watchFor(lesson: CourseLesson, step: Step): WatchVideo[] {
  const firstLearn = lesson.steps.find(s => s.kind === 'learn')
  const here = (p: WatchPart) => p.step === step.title || (p.step === '' && step === firstLearn)
  return (WATCH[lesson.id] ?? WATCH_TECH[lesson.id] ?? WATCH_PATHS[lesson.id] ?? WATCH_BEATS[lesson.id] ?? []).map(v => ({ ...v, parts: v.parts.filter(here) })).filter(v => v.parts.length)
}

export function WatchHere({ lesson, step, guitar, runTask }: { lesson: CourseLesson; step: Step; guitar: boolean; runTask?: (t: Task) => void }) {
  const vids = guitar ? watchFor(lesson, step) : []
  const first = step === lesson.steps.find(s => s.kind === 'learn')
  // his own course lessons: the ones Gemini linked to this exact lesson (clips tagged with the lesson id, from the linked course
  // map he syncs from Drive) come first, then the best topic matches
  const { matches } = useCourseMatches(guitar && first ? [lesson.id, ...lesson.topics] : [], { max: 3 })
  const mine = guitar && first ? matches : []
  const n = vids.length + mine.length
  if (!n) return null
  return (
    <div className="watch-here" data-testid="watch-here">
      <h3 className="watch-head"><Ico n="film" /> Watch: {n === 1 ? 'a teacher on this' : `${n} teachers on this`}</h3>
      {first && (() => {
        const easy = vids.find(v => WATCH_EXTRAS[v.id]?.level === 'beginner'), hard = vids.find(v => WATCH_EXTRAS[v.id]?.level === 'advanced')
        return easy && hard ? <p className="small muted watch-ease" data-testid="watch-ease">Too hard? Start with {easy.teacher}'s video. Ready for more? {hard.teacher} goes further.</p>
          : easy && vids.length > 1 ? <p className="small muted watch-ease" data-testid="watch-ease">New to this? {easy.teacher}'s video is the easiest way in.</p> : null
      })()}
      {mine.map(m => <CourseCard key={`${m.item.folder.tree}:${m.item.lesson.id}`} m={m} />)}
      {vids.map(v => <WatchCard key={v.id} v={v} lesson={lesson} runTask={runTask} />)}
    </div>
  )
}

/** a lesson from one of his own video courses: plays in the floating course-video window */
function CourseCard({ m }: { m: CourseMatch }) {
  const ls = m.item.lesson
  const play = () => {
    setActiveCourseVideo({ folder: m.item.folder, courseTitle: m.item.courseTitle, instructor: m.item.instructor, lesson: ls, startSec: m.clip?.startSec, clipLabel: m.clip?.label })
    openFloatingCard('course-video')
  }
  return (
    <div className="watch-card" data-testid="watch-course">
      <div className="watch-meta">
        <b className="small">{ls.title}</b>
        <span className="small muted">{m.item.instructor || m.item.courseTitle} · {m.item.courseTitle}{ls.chapterTitle ? ` · ${ls.chapterTitle}` : ''}</span>
      </div>
      <div className="watch-parts">
        <button className="watch-part" onClick={play}>
          <span className="watch-time"><Ico n="play" /> {m.clip ? `${mmss(m.clip.startSec)}${m.clip.endSec ? `–${mmss(m.clip.endSec)}` : ''}` : 'Play the lesson'}</span>
          <span className="small">{m.clip ? `${m.clip.label} ` : ''}From your course: opens in the floating video window, so you can play along.</span>
        </button>
      </div>
    </div>
  )
}

function WatchCard({ v, lesson, runTask }: { v: WatchVideo; lesson: CourseLesson; runTask?: (t: Task) => void }) {
  const [part, setPart] = useState<WatchPart | null>(null)
  const [wtp, setWtp] = useState<WatchPart | null>(null)
  const extra = WATCH_EXTRAS[v.id]
  const tasks = runTask ? practiceTasks(lesson) : []
  const [queued, setQueued] = useState(false)
  const origin = typeof location !== 'undefined' && /^https?:/.test(location.origin) ? location.origin : ''
  const activePart = part ?? v.parts[0]

  const floatPart = (p: WatchPart) => {
    setPart(null)
    setActiveWatchClip({
      videoId: v.id,
      videoTitle: v.title,
      teacher: v.teacher,
      from: p.from,
      to: p.to,
      what: p.what,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      step: p.step,
    })
    openFloatingCard('watch-clip')
  }

  const queueClip = () => {
    const p = activePart
    addToPracticeQueue({
      id: `watch:${v.id}:${p.from}`,
      title: `${v.teacher}: ${lesson.title} (${formatTimeRange(p.from, p.to)})`,
      kind: 'clip',
      go: { lesson: lesson.id },
    })
    setQueued(true)
  }

  return (
    <div className="watch-card" data-testid="watch-card">
      <div className="watch-top">
        {part ? (
          <div className="lv-frame watch-frame">
            <iframe key={`${part.from}`} data-testid="watch-player"
              src={`https://www.youtube.com/embed/${v.id}?playsinline=1&rel=0&autoplay=1&start=${part.from}&end=${part.to}${origin ? `&origin=${encodeURIComponent(origin)}` : ''}`}
              title={v.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          </div>
        ) : (
          <button className="watch-thumb" onClick={() => setPart(v.parts[0])} aria-label={`Play ${v.title} from ${mmss(v.parts[0].from)}`}>
            <img src={videoThumb(v.id)} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none' }} />
            <span className="lv-play" aria-hidden="true"><Ico n="play" fill /></span>
          </button>
        )}
        <div className="watch-meta">
          <b className="small">{v.title}</b>
          <span className="small muted">{v.teacher}{extra?.level && LEVEL_LABEL[extra.level] ? <> · <span className={`watch-level ${extra.level}`} data-testid="watch-level">{LEVEL_LABEL[extra.level]}</span></> : null}</span>
        </div>
      </div>
      <div className="watch-parts">
        {v.parts.map(p => (
          <div key={`${p.from}-${p.step}`} className="watch-part-row">
            <button className={`watch-part${part === p ? ' on' : ''}`} onClick={() => setPart(p)} data-testid="watch-part">
              <span className="watch-time"><Ico n="play" /> {mmss(p.from)}–{mmss(p.to)}</span>
              <span className="small">{p.what}</span>
              {extra?.tempo[String(p.from)] && <span className="small watch-tempo" data-testid="watch-tempo"><Ico n="timer" /> Teacher's tempo: {extra.tempo[String(p.from)].start ? `${extra.tempo[String(p.from)].start} → ` : ''}{extra.tempo[String(p.from)].goal} BPM</span>}
            </button>
            {p.step && tasks.length > 0 && (
              <button type="button" className="btn sm watch-wtp-btn" onClick={() => { setPart(null); setWtp(wtp === p ? null : p) }} data-testid="watch-then-play"
                title="Loop this part, then play it yourself with the mic">
                Watch, then play
              </button>
            )}
            <button
              type="button"
              className="btn sm ghost watch-float-btn"
              onClick={() => floatPart(p)}
              title="Float this clip in a movable window while you play"
              data-testid={`watch-float-${v.id}-${p.from}`}
            >
              Float
            </button>
          </div>
        ))}
      </div>
      {wtp && runTask && (
        <WatchThenPlay v={v} part={wtp} lesson={lesson} task={bestTaskFor(tasks, wtp.what)} tasks={tasks}
          tempo={extra?.tempo[String(wtp.from)]} mistakes={extra?.mistakes ?? []} runTask={runTask} onClose={() => setWtp(null)} />
      )}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <a className="small" href={`${videoUrl(v.id)}${part ? `&t=${part.from}s` : ''}`} target="_blank" rel="noreferrer">Open in YouTube ↗</a>
        <button
          type="button"
          className={`btn sm${queued ? ' primary' : ' ghost'}`}
          onClick={queueClip}
          data-testid={`watch-queue-${v.id}`}
          style={{ padding: '2px 8px', fontSize: 11.5 }}
        >
          {queued ? '✓ In Today\'s Practice' : '+ Practice queue'}
        </button>
      </div>
    </div>
  )
}
