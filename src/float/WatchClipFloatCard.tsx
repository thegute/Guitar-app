// Floating YouTube Teacher Clip Card:
// Keeps any reviewed teacher video clip pinned at its exact m:ss-m:ss timestamp right over Play, Jam,
// Improv Gym, Exercises, or Course Lessons. Unmounts cleanly when closed so audio never lingers.
import { useEffect, useState } from 'react'
import { formatTimeRange, setActiveWatchClip, useActiveWatchClip } from '../link/videoMoments'
import { addToPracticeQueue, saveCourseReturn } from '../link/sessionContext'
import { videoUrl } from '../learn/lessonExtras'
import { learnGo } from '../nav'

export function WatchClipFloatBody() {
  const clip = useActiveWatchClip()
  const [queued, setQueued] = useState(false)
  const [replayKey, setReplayKey] = useState(0)

  // Reset queued feedback whenever clip changes
  useEffect(() => { setQueued(false) }, [clip?.videoId, clip?.from])

  if (!clip) {
    return (
      <p className="small muted" style={{ margin: 0 }} data-testid="watch-clip-empty">
        Tap Float on any teacher clip inside a course lesson, Coach card, or Search to pin it here while you play.
      </p>
    )
  }

  const origin = typeof location !== 'undefined' && /^https?:/.test(location.origin) ? location.origin : ''
  const endParam = clip.to > clip.from ? `&end=${Math.floor(clip.to)}` : ''
  const embedSrc = `https://www.youtube.com/embed/${clip.videoId}?playsinline=1&rel=0&autoplay=1&start=${Math.floor(clip.from)}${endParam}${origin ? `&origin=${encodeURIComponent(origin)}` : ''}`

  const pinToQueue = () => {
    addToPracticeQueue({
      id: `watch:${clip.videoId}:${clip.from}`,
      title: `${clip.teacher}: ${clip.lessonTitle || clip.videoTitle} (${formatTimeRange(clip.from, clip.to)})`,
      kind: 'clip',
      go: clip.lessonId ? { lesson: clip.lessonId } : { tool: 'lessons' },
    })
    setQueued(true)
  }

  const openLesson = () => {
    if (!clip.lessonId) return
    saveCourseReturn()
    learnGo({ lesson: clip.lessonId })
  }

  return (
    <div className="stack" style={{ gap: 8 }} data-testid="watch-clip-float-body">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0, flex: '1 1 180px' }}>
          <b className="small" style={{ display: 'block' }}>{clip.teacher} · {formatTimeRange(clip.from, clip.to)}</b>
          <span className="small muted" style={{ display: 'block' }}>{clip.videoTitle}</span>
        </div>
        <button
          type="button"
          className="btn sm ghost"
          onClick={() => setReplayKey(k => k + 1)}
          title="Replay this exact clip stretch from its start timestamp"
          data-testid="watch-clip-replay"
        >
          Replay clip
        </button>
      </div>

      <div className="lv-frame watch-frame" style={{ borderRadius: 10, overflow: 'hidden' }}>
        <iframe
          key={`${clip.videoId}:${clip.from}:${replayKey}`}
          data-testid="watch-clip-iframe"
          src={embedSrc}
          title={clip.videoTitle}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>

      {clip.what && (
        <p className="small" style={{ margin: 0, lineHeight: 1.35 }} data-testid="watch-clip-what">
          {clip.what}
        </p>
      )}

      <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {clip.lessonId && (
          <button
            type="button"
            className="btn sm"
            onClick={openLesson}
            data-testid="watch-clip-open-lesson"
          >
            Open lesson{clip.lessonTitle ? `: ${clip.lessonTitle}` : ''}
          </button>
        )}
        <button
          type="button"
          className={`btn sm${queued ? ' primary' : ' ghost'}`}
          onClick={pinToQueue}
          data-testid="watch-clip-queue"
        >
          {queued ? '✓ In Today\'s Practice' : '+ Practice queue'}
        </button>
        <a
          className="btn sm ghost"
          href={`${videoUrl(clip.videoId)}&t=${Math.floor(clip.from)}s`}
          target="_blank"
          rel="noreferrer"
          onClick={() => setActiveWatchClip(clip)}
        >
          YouTube ↗
        </a>
      </div>
    </div>
  )
}
