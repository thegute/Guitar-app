// Global Exact "← Back to [Lesson]" Return Bar + Reusable Gentle "Ask First" Key/BPM Sync Chip.
import { useEffect, useState } from 'react'
import { learnGo } from '../nav'
import {
  clearCourseReturn,
  formatNowSummary,
  useCourseReturn,
  useNowContext,
  type NowContext,
} from './sessionContext'
import { setAt } from '../course/progress'

/** Persistent top return strip shown whenever you jump full-screen out of a Course lesson. */
export function CourseReturnBar({ activeTab }: { activeTab: string }) {
  const ret = useCourseReturn()
  if (!ret) return null
  // Hide if the user is already viewing the exact lesson in Learn
  if (activeTab === 'learn' && typeof document !== 'undefined' && document.querySelector(`[data-lesson-id="${ret.lessonId}"]`)) {
    return null
  }

  const goBack = () => {
    setAt(ret.lessonId, ret.stepIndex)
    const target = { ...ret }
    clearCourseReturn()
    learnGo({ lesson: target.lessonId })
    // Restore exact step & scroll position once DeepLessonView mounts
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('kg-course-restore', { detail: target }))
      const main = document.getElementById('main')
      if (main && target.scrollY > 0) main.scrollTo({ top: target.scrollY, behavior: 'auto' })
    }, 120)
  }

  return (
    <div className="course-return-bar" role="region" aria-label="Return to course lesson" data-testid="course-return-bar">
      <button type="button" className="btn sm primary" onClick={goBack} data-testid="course-return-btn">
        ← Back to {ret.title}
      </button>
      <span className="small muted course-return-meta">
        {ret.place} · Step {ret.stepIndex + 1}
      </span>
      <button
        type="button"
        className="btn sm ghost"
        onClick={clearCourseReturn}
        aria-label="Dismiss return bar"
        title="Dismiss"
        data-testid="course-return-dismiss"
      >
        ×
      </button>
    </div>
  )
}

/**
 * Gentle "Ask First" Sync Chip:
 * Shown when another screen published a newer key/scale/progression/BPM than what this screen is using.
 * Never silently overwrites unless the user taps "Use here" (or turns on Auto-sync).
 */
export function SyncPromptChip({
  screenSource,
  currentKey,
  currentBpm,
  onApply,
}: {
  screenSource: string
  currentKey?: string
  currentBpm?: number
  onApply: (ctx: NowContext) => void
}) {
  const { ctx, autoSync, setAuto } = useNowContext()
  const [dismissedAt, setDismissedAt] = useState(0)

  const sameKey = !!(ctx && currentKey && currentKey.toUpperCase() === ctx.key.toUpperCase())
  const sameBpm = !!(ctx && (currentBpm === undefined || Math.abs(currentBpm - ctx.bpm) <= 1))

  useEffect(() => {
    if (!ctx || !autoSync || ctx.source === screenSource || ctx.updatedAt <= dismissedAt) return
    if (sameKey && sameBpm) return
    onApply(ctx)
    setDismissedAt(ctx.updatedAt)
  }, [autoSync, ctx, dismissedAt, onApply, sameBpm, sameKey, screenSource])

  if (!ctx) return null
  if (ctx.source === screenSource) return null
  if (ctx.updatedAt <= dismissedAt) return null
  if (sameKey && sameBpm) return null

  return (
    <div className="sync-prompt-chip" role="status" data-testid="sync-prompt-chip">
      <span className="small">
        From <b>{ctx.source}</b>: {formatNowSummary(ctx)}
      </span>
      <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
        <button
          type="button"
          className="btn sm primary"
          onClick={() => { onApply(ctx); setDismissedAt(ctx.updatedAt) }}
          data-testid="sync-prompt-apply"
        >
          Use here
        </button>
        <button
          type="button"
          className={`btn sm${autoSync ? ' primary' : ' ghost'}`}
          onClick={() => setAuto(!autoSync)}
          title="Automatically sync key and tempo across screens without asking"
          data-testid="sync-prompt-auto"
        >
          {autoSync ? 'Auto: ON' : 'Auto'}
        </button>
        <button
          type="button"
          className="btn sm ghost"
          onClick={() => setDismissedAt(ctx.updatedAt)}
          aria-label="Dismiss sync offer"
        >
          ×
        </button>
      </div>
    </div>
  )
}
