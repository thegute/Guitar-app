// Smart "Practice Tools for This Lesson" + "Where This Shows Up & Related Courses" bar inside DeepLessonView.
// Never changes Claude's lesson text or videos — purely adds popup-first tool launchers, exact full-screen return,
// lesson key/groove publishing, shared cross-course skill credit, and cross-course/song/lick discovery.
import { useEffect, useMemo, useState } from 'react'
import { openFloatingCard } from '../float/bus'
import type { CourseLesson } from '../course/types'
import { lessonPlace } from '../course'
import type { Go } from '../learn/path'
import { listSongs, type SongDoc } from '../tabs/library'
import {
  applyToolPreset,
  lessonGrooveDefaults,
  sharedSkillCredit,
  toolsForLesson,
  whereThisShowsUp,
  type LessonToolLink,
} from './courseLinks'
import { addToPracticeQueue, publishNowContext, saveCourseReturn } from './sessionContext'

export function LessonIntegrationBar({
  lesson,
  stepIndex,
  rootPc,
  onGo,
}: {
  lesson: CourseLesson
  stepIndex: number
  rootPc: number
  onGo: (g: Go) => void
}) {
  const [showMore, setShowMore] = useState(false)
  const [songs, setSongs] = useState<SongDoc[]>([])
  const [toast, setToast] = useState('')

  useEffect(() => {
    let alive = true
    void listSongs().then(list => { if (alive) setSongs(list) }).catch(() => { /* ignore */ })
    return () => { alive = false }
  }, [])

  const tools = useMemo(() => toolsForLesson(lesson, rootPc), [lesson, rootPc])
  const groove = useMemo(() => lessonGrooveDefaults(lesson, rootPc), [lesson, rootPc])
  const credit = useMemo(() => sharedSkillCredit(lesson), [lesson])
  const where = useMemo(() => (showMore ? whereThisShowsUp(lesson, songs) : null), [lesson, showMore, songs])

  const captureReturn = () => {
    const main = document.getElementById('main')
    saveCourseReturn({
      lessonId: lesson.id,
      title: lesson.title,
      place: lessonPlace(lesson),
      stepIndex,
      scrollY: main?.scrollTop ?? 0,
      at: Date.now(),
    })
  }

  const openToolPopup = (tool: LessonToolLink) => {
    applyToolPreset(tool.preset)
    if (tool.cardId) {
      openFloatingCard(tool.cardId)
      setToast(`Opened ${tool.label} as a floating window (tap ↗ on its bar for full screen).`)
    } else {
      captureReturn()
      onGo(tool.fullGo)
    }
  }

  const openToolFull = (tool: LessonToolLink) => {
    applyToolPreset(tool.preset)
    captureReturn()
    if (tool.id === 'voice-studio') {
      try { localStorage.setItem('kg:studioStage', JSON.stringify('voice')) } catch { /* private */ }
    }
    onGo(tool.fullGo)
  }

  const publishLessonGroove = () => {
    publishNowContext({
      key: groove.key,
      minor: groove.minor,
      scale: groove.scale,
      chords: groove.chords,
      style: groove.style,
      bpm: groove.bpm,
      source: lesson.title,
    })
    setToast(`Session key offered: ${groove.key} ${groove.minor ? 'minor' : 'major'} · ${groove.scale} · ${groove.bpm} BPM. Other screens will ask before syncing.`)
  }

  const queueLesson = () => {
    addToPracticeQueue({
      id: `lesson:${lesson.id}`,
      title: lesson.title,
      kind: 'lesson',
      go: { lesson: lesson.id },
    })
    setToast(`Added "${lesson.title}" to Today's Practice queue.`)
  }

  return (
    <section className="lesson-link-box stack" style={{ gap: 8 }} data-testid="lesson-integration-bar" aria-label="Practice tools and related links">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <b className="small">Practice tools for this lesson</b>
          <span className="small muted">(pops up here · ↗ opens full screen)</span>
        </div>
        <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn sm ghost"
            onClick={publishLessonGroove}
            data-testid="lesson-load-groove"
            title="Share this lesson's key, scale, chords, and tempo so other tools offer to sync"
          >
            Share key ({groove.key} {groove.scale} · {groove.bpm} BPM)
          </button>
          <button
            type="button"
            className="btn sm ghost"
            onClick={queueLesson}
            data-testid="lesson-queue-btn"
            title="Add this lesson to Today's Practice"
          >
            + Practice queue
          </button>
          <button
            type="button"
            className={`btn sm${showMore ? ' primary' : ' ghost'}`}
            onClick={() => setShowMore(v => !v)}
            data-testid="lesson-where-toggle"
          >
            {showMore ? 'Hide related ▴' : 'Where this shows up ▾'}
          </button>
        </div>
      </div>

      {/* Shared cross-course skill credit */}
      {credit && (
        <div className="small lesson-credit-pill" data-testid="lesson-skill-credit">
          <span>✓ Already practised in <b>{credit.fromPlace}</b> ({credit.fromTitle})</span>
          <button
            type="button"
            className="btn sm ghost"
            onClick={() => { captureReturn(); onGo({ lesson: credit.fromId }) }}
          >
            Open
          </button>
        </div>
      )}

      {/* Popup-first tool strip with optional ↗ Full Screen button */}
      <div className="lesson-tool-strip">
        {tools.map(tool => (
          <div key={tool.id} className="lesson-tool-pill" data-testid={`lesson-tool-${tool.id}`}>
            <button
              type="button"
              className="lesson-tool-main"
              onClick={() => openToolPopup(tool)}
              title={`${tool.why}${tool.cardId ? ' (opens as popup)' : ''}`}
            >
              <b>{tool.label}</b>
              <span className="small muted">{tool.why}</span>
            </button>
            {tool.cardId && (
              <button
                type="button"
                className="lesson-tool-full"
                onClick={() => openToolFull(tool)}
                aria-label={`Open ${tool.label} full screen`}
                title="Open full screen (with Back to lesson button)"
                data-testid={`lesson-tool-full-${tool.id}`}
              >
                ↗
              </button>
            )}
          </div>
        ))}
      </div>

      {toast && <p className="small muted" style={{ margin: 0 }} data-testid="lesson-link-toast">{toast}</p>}

      {/* Collapsible "Where this shows up & Related courses" drawer */}
      {showMore && where && (
        <div className="lesson-where-drawer stack" style={{ gap: 8 }} data-testid="lesson-where-drawer">
          {where.related.length > 0 && (
            <div className="stack" style={{ gap: 4 }}>
              <span className="small muted"><b>Related across your other courses</b></span>
              <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                {where.related.map(r => (
                  <button
                    key={r.lesson.id}
                    type="button"
                    className="btn sm"
                    onClick={() => { captureReturn(); onGo({ lesson: r.lesson.id }) }}
                    data-testid={`related-lesson-${r.lesson.id}`}
                  >
                    {r.practiced ? '✓ ' : ''}{r.place}: {r.lesson.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          {where.songs.length > 0 && (
            <div className="stack" style={{ gap: 4 }}>
              <span className="small muted"><b>Songs in your library using this skill</b></span>
              <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                {where.songs.map(s => (
                  <button
                    key={s.id}
                    type="button"
                    className="btn sm ghost"
                    onClick={() => { captureReturn(); onGo({ song: s.id }) }}
                  >
                    {s.title} ({s.reason})
                  </button>
                ))}
              </div>
            </div>
          )}

          {where.licks.length > 0 && (
            <div className="stack" style={{ gap: 4 }}>
              <span className="small muted"><b>Must-know licks</b></span>
              <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
                {where.licks.map((lk, i) => (
                  <button
                    key={`${lk.style}-${i}`}
                    type="button"
                    className="btn sm ghost"
                    onClick={() => { captureReturn(); onGo({ licks: lk.style }) }}
                  >
                    {lk.title} ({lk.style})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
