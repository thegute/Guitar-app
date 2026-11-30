// "The teachers' beats" on a Making-beats lesson's "In the beat maker" step: each groove a teacher shows in this lesson's
// videos, written out for you (teacherBeat.ts). Play it, watch the part of the video it comes from, load it into the beat
// maker, and say whether it sounds right: a beat you mark wrong folds away (you can still open it or undo).
import { useState } from 'react'
import { Ico } from '../components/Icon'
import { openFloatingCard } from '../float/bus'
import type { Go } from '../learn/path'
import { formatTimeRange, setActiveWatchClip } from '../link/videoMoments'
import { BeatBlock } from './BeatBlock'
import { beatVotes, setBeatVote, teacherBeatsFor, type BeatVote, type TeacherBeat } from './teacherBeat'
import type { CourseLesson } from './types'

export function TeacherBeats({ lesson, onGo }: { lesson: CourseLesson; onGo: (g: Go) => void }) {
  const beats = teacherBeatsFor(lesson.id)
  const [votes, setVotes] = useState(beatVotes)
  if (!beats.length) return null
  const vote = (id: string, v: BeatVote | null) => { setBeatVote(id, v); setVotes(beatVotes()) }
  return (
    <div className="teacher-beats" data-testid="teacher-beats">
      <h3 className="watch-head"><Ico n="film" /> The teachers' beats</h3>
      <p className="small muted" style={{ margin: 0 }}>
        The grooves the teachers show in this lesson's videos, written out for the beat maker. They were read off the video by AI and
        double-checked, but trust your ears: play the video part, play the beat, and say if it sounds right.
      </p>
      {beats.map(b => <OneBeat key={b.id} b={b} vote={votes[b.id]} setVote={v => vote(b.id, v)} lesson={lesson} onGo={onGo} />)}
    </div>
  )
}

function OneBeat({ b, vote, setVote, lesson, onGo }: { b: TeacherBeat; vote?: BeatVote; setVote: (v: BeatVote | null) => void; lesson: CourseLesson; onGo: (g: Go) => void }) {
  const [peek, setPeek] = useState(false)
  const watch = () => {
    setActiveWatchClip({ videoId: b.video, videoTitle: b.videoTitle, teacher: b.teacher, from: Math.max(0, b.from - 3), to: b.to + 3,
      what: `${b.name}: the beat as the teacher shows it.`, lessonId: lesson.id, lessonTitle: lesson.title, step: 'In the beat maker' })
    openFloatingCard('watch-clip')
  }
  const folded = vote === 'wrong' && !peek
  return (
    <div className={`teacher-beat${vote ? ` ${vote}` : ''}`} data-testid="teacher-beat" data-beat={b.id}>
      <div className="row" style={{ gap: 6, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <b className="small">{b.teacher}'s beat</b>
        <span className="small muted">from "{b.videoTitle}" at {formatTimeRange(b.from, b.to)}</span>
      </div>
      {folded ? (
        <p className="small muted" style={{ margin: 0 }} data-testid="teacher-beat-folded">
          You said this one sounds wrong, so it's folded away.{' '}
          <button className="btn sm ghost" onClick={() => setPeek(true)}>Show it anyway</button>
          <button className="btn sm ghost" onClick={() => setVote(null)} data-testid="teacher-beat-undo"><Ico n="undo" /> Undo</button>
        </p>
      ) : (
        <>
          <BeatBlock recipe={b.id} label={b.name} onGo={onGo} openLabel="Load the teacher's beat" />
          <div className="row teacher-beat-vote" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="btn sm" onClick={watch} data-testid="teacher-beat-watch"><Ico n="film" /> Watch that part</button>
            <span className="small muted">Does it match the video?</span>
            <button className={`btn sm${vote === 'right' ? ' on' : ''}`} aria-pressed={vote === 'right'} onClick={() => setVote(vote === 'right' ? null : 'right')} data-testid="teacher-beat-right">
              <Ico n="check" /> Sounds right
            </button>
            <button className={`btn sm${vote === 'wrong' ? ' on' : ''}`} aria-pressed={vote === 'wrong'} onClick={() => { setPeek(false); setVote('wrong') }} data-testid="teacher-beat-wrong">
              <Ico n="x" /> Sounds wrong
            </button>
          </div>
        </>
      )}
    </div>
  )
}
