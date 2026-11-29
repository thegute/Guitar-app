// Shared Practice Spine ("Now" Context) + Gentle "Ask First" Sync + Exact "Back to Lesson" Return Stack.
// Changing key, progression, style, or BPM in one place publishes a gentle sync offer that other screens can
// accept with 1 tap (or auto-follow if the user turns on Auto-sync) — never silently hijacking a screen.
import { useEffect, useState } from 'react'

export interface NowContext {
  key: string
  minor: boolean
  scale: string
  chords: string[]
  style: string
  bpm: number
  source: string
  updatedAt: number
}

export interface CourseReturnPoint {
  lessonId: string
  title: string
  place: string
  stepIndex: number
  scrollY: number
  at: number
}

const NOW_KEY = 'kg:nowContext'
const AUTO_SYNC_KEY = 'kg:nowAutoSync'
const RETURN_KEY = 'kg:courseReturn'
const QUEUE_KEY = 'kg:practiceQueue'

export interface PracticeQueueItem {
  id: string
  title: string
  kind: 'song' | 'lesson' | 'clip' | 'riff' | 'jam'
  go?: Record<string, unknown>
  addedAt: number
}

const nowListeners = new Set<() => void>()
const returnListeners = new Set<() => void>()
const queueListeners = new Set<() => void>()

function emitNow() { nowListeners.forEach(f => f()) }
function emitReturn() { returnListeners.forEach(f => f()) }
function emitQueue() {
  queueListeners.forEach(f => f())
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event('kg-practice-queue'))
  }
}

export function loadNowContext(): NowContext | null {
  try {
    const raw = localStorage.getItem(NOW_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<NowContext>
    if (!parsed || typeof parsed.key !== 'string') return null
    return {
      key: parsed.key,
      minor: !!parsed.minor,
      scale: typeof parsed.scale === 'string' ? parsed.scale : (parsed.minor ? 'minor pentatonic' : 'major'),
      chords: Array.isArray(parsed.chords) ? parsed.chords.filter((x): x is string => typeof x === 'string').slice(0, 12) : [],
      style: typeof parsed.style === 'string' ? parsed.style : 'rock',
      bpm: typeof parsed.bpm === 'number' && Number.isFinite(parsed.bpm) ? Math.max(45, Math.min(220, Math.round(parsed.bpm))) : 95,
      source: typeof parsed.source === 'string' ? parsed.source : 'App',
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    }
  } catch {
    return null
  }
}

export function publishNowContext(patch: Partial<NowContext> & { key: string; source: string }): NowContext {
  const prev = loadNowContext()
  const minor = patch.minor ?? prev?.minor ?? false
  const next: NowContext = {
    key: patch.key,
    minor,
    scale: patch.scale ?? (minor ? 'minor pentatonic' : 'major'),
    chords: patch.chords ?? prev?.chords ?? [],
    style: patch.style ?? prev?.style ?? 'rock',
    bpm: Math.max(45, Math.min(220, Math.round(patch.bpm ?? prev?.bpm ?? 95))),
    source: patch.source,
    updatedAt: Date.now(),
  }
  try { localStorage.setItem(NOW_KEY, JSON.stringify(next)) } catch { /* private */ }
  emitNow()
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('kg-now-context', { detail: next }))
  }
  return next
}

export function getAutoSync(): boolean {
  try { return localStorage.getItem(AUTO_SYNC_KEY) === '1' } catch { return false }
}

export function setAutoSync(v: boolean) {
  try { localStorage.setItem(AUTO_SYNC_KEY, v ? '1' : '0') } catch { /* private */ }
  emitNow()
}

export function useNowContext(): { ctx: NowContext | null; autoSync: boolean; setAuto: (v: boolean) => void } {
  const [, bump] = useState(0)
  useEffect(() => {
    const f = () => bump(n => n + 1)
    nowListeners.add(f)
    return () => { nowListeners.delete(f) }
  }, [])
  return { ctx: loadNowContext(), autoSync: getAutoSync(), setAuto: setAutoSync }
}

export function formatNowSummary(ctx: NowContext): string {
  const parts = [`${ctx.key}${ctx.minor ? ' minor' : ' major'}`]
  if (ctx.scale && !/^(major|minor)$/i.test(ctx.scale)) parts.push(ctx.scale)
  if (ctx.chords.length) parts.push(ctx.chords.slice(0, 4).join('–'))
  if (ctx.bpm) parts.push(`${ctx.bpm} BPM`)
  return parts.join(' · ')
}

// =====================================================================================
// Exact "Back to [Lesson]" Return Stack
// =====================================================================================
let activeLessonSnapshot: CourseReturnPoint | null = null

/** Called continuously while inside DeepLessonView so even clicking ↗ Full Page on a floating card knows exact spot! */
export function setActiveLessonPoint(pt: CourseReturnPoint | null) {
  activeLessonSnapshot = pt
}

export function getActiveLessonPoint(): CourseReturnPoint | null {
  return activeLessonSnapshot
}

export function loadCourseReturn(): CourseReturnPoint | null {
  try {
    const raw = localStorage.getItem(RETURN_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<CourseReturnPoint>
    if (!p?.lessonId || !p.title) return null
    return {
      lessonId: p.lessonId,
      title: p.title,
      place: p.place ?? 'Course',
      stepIndex: typeof p.stepIndex === 'number' ? p.stepIndex : 0,
      scrollY: typeof p.scrollY === 'number' ? p.scrollY : 0,
      at: typeof p.at === 'number' ? p.at : Date.now(),
    }
  } catch {
    return null
  }
}

export function saveCourseReturn(pt?: CourseReturnPoint | null) {
  const target = pt ?? activeLessonSnapshot
  if (!target) return
  const mainEl = typeof document !== 'undefined' ? document.getElementById('main') : null
  const saved: CourseReturnPoint = {
    ...target,
    scrollY: typeof target.scrollY === 'number' && target.scrollY > 0 ? target.scrollY : (mainEl?.scrollTop ?? 0),
    at: Date.now(),
  }
  try { localStorage.setItem(RETURN_KEY, JSON.stringify(saved)) } catch { /* private */ }
  emitReturn()
}

export function clearCourseReturn() {
  try { localStorage.removeItem(RETURN_KEY) } catch { /* private */ }
  emitReturn()
}

export function useCourseReturn(): CourseReturnPoint | null {
  const [, bump] = useState(0)
  useEffect(() => {
    const f = () => bump(n => n + 1)
    returnListeners.add(f)
    return () => { returnListeners.delete(f) }
  }, [])
  return loadCourseReturn()
}

// =====================================================================================
// Today's Practice Queue (Pin riffs, songs, clips, or lessons into your next Practice!)
// =====================================================================================
export function loadPracticeQueue(): PracticeQueueItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    const arr = raw ? (JSON.parse(raw) as PracticeQueueItem[]) : []
    return Array.isArray(arr) ? arr.slice(0, 12) : []
  } catch {
    return []
  }
}

export function addToPracticeQueue(item: Omit<PracticeQueueItem, 'addedAt'>): PracticeQueueItem[] {
  const cur = loadPracticeQueue().filter(x => x.id !== item.id)
  const next = [{ ...item, addedAt: Date.now() }, ...cur].slice(0, 12)
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(next)) } catch { /* private */ }
  emitQueue()
  return next
}

export function removeFromPracticeQueue(id: string): PracticeQueueItem[] {
  const next = loadPracticeQueue().filter(x => x.id !== id)
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(next)) } catch { /* private */ }
  emitQueue()
  return next
}

export function usePracticeQueue(): PracticeQueueItem[] {
  const [, bump] = useState(0)
  useEffect(() => {
    const f = () => bump(n => n + 1)
    queueListeners.add(f)
    return () => { queueListeners.delete(f) }
  }, [])
  return loadPracticeQueue()
}
