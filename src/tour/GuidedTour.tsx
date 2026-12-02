// Live Interactive Guided Walkthrough overlay:
//   - Navigates to each step's real live screen / sub-tab / settings panel
//   - Spotlights the real live UI control with a non-blocking glowing highlight ring (so you can tap & try it!)
//   - Narrates aloud in Sulafat (warm) Gemini AI voice (with instant phone-voice fallback when offline)
//   - Lets you step clip-by-clip with Next / Back / Replay / Pause, switch chapters, or drive hands-free via footswitch
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GEMINI_VOICES, geminiVoice, isPreparingVoice, onVoicePrep, setGeminiVoice, speak, stopSpeaking } from '../assistant/speak'
import { onPedal } from '../controls/pedals'
import { onStartTour, onStopTour } from './bus'
import { TOUR_CHAPTERS } from './chapters'

interface Rect { top: number; left: number; width: number; height: number }

function findTarget(selector: string): HTMLElement | null {
  for (const part of selector.split(',')) {
    const sel = part.trim()
    if (!sel) continue
    const el = document.querySelector<HTMLElement>(sel)
    if (el) {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) return el
    }
  }
  return null
}

export function GuidedTour() {
  const [active, setActive] = useState(false)
  const [chapIdx, setChapIdx] = useState(0)
  const [stepIdx, setStepIdx] = useState(0)
  const [voice, setVoice] = useState<string>(() => geminiVoice() || 'Sulafat')
  const [muted, setMuted] = useState(false)
  const [prepping, setPrepping] = useState(isPreparingVoice)
  const [rect, setRect] = useState<Rect | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const mountedStepRef = useRef('')

  const chapter = TOUR_CHAPTERS[chapIdx] ?? TOUR_CHAPTERS[0]
  const step = chapter.steps[stepIdx] ?? chapter.steps[0]

  const totalSteps = useMemo(() => TOUR_CHAPTERS.reduce((a, c) => a + c.steps.length, 0), [])
  const globalIndex = useMemo(() => {
    let n = 0
    for (let i = 0; i < chapIdx; i++) n += TOUR_CHAPTERS[i].steps.length
    return n + stepIdx + 1
  }, [chapIdx, stepIdx])

  useEffect(() => onVoicePrep(setPrepping), [])

  useEffect(() => onStartTour(req => {
    const ci = req.chapterId ? Math.max(0, TOUR_CHAPTERS.findIndex(c => c.id === req.chapterId)) : 0
    setChapIdx(ci)
    setStepIdx(Math.max(0, Math.min(TOUR_CHAPTERS[ci].steps.length - 1, req.stepIndex ?? 0)))
    setActive(true)
  }), [])

  useEffect(() => onStopTour(() => {
    stopSpeaking()
    setSpeaking(false)
    setActive(false)
  }), [])

  const close = useCallback(() => {
    stopSpeaking()
    setSpeaking(false)
    setActive(false)
  }, [])

  const narrate = useCallback((text: string, v: string) => {
    stopSpeaking()
    if (muted) { setSpeaking(false); return }
    setSpeaking(true)
    void speak(text, { gemini: true, voice: v }).finally(() => setSpeaking(false))
  }, [muted])

  // Navigate to the step's live screen, track its real element, and speak its script
  useEffect(() => {
    if (!active) return
    const key = `${chapter.id}:${step.id}`
    mountedStepRef.current = key
    step.open()

    let raf = 0
    let attempts = 0
    let scrolled = false

    const measure = () => {
      if (mountedStepRef.current !== key) return
      const el = findTarget(step.selector)
      if (el) {
        if (!scrolled) {
          scrolled = true
          try { el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' }) } catch { /* ignore */ }
        }
        const r = el.getBoundingClientRect()
        const pad = 6
        setRect({
          top: Math.max(4, r.top - pad),
          left: Math.max(4, r.left - pad),
          width: Math.min(window.innerWidth - 8, r.width + pad * 2),
          height: Math.min(window.innerHeight - 8, r.height + pad * 2),
        })
      } else {
        setRect(null)
        if (attempts++ < 25) {
          raf = requestAnimationFrame(measure)
        }
      }
    }

    const t1 = setTimeout(measure, 120)
    const t2 = setTimeout(measure, 420)
    const onMove = () => measure()
    window.addEventListener('resize', onMove, { passive: true })
    window.addEventListener('scroll', onMove, { passive: true, capture: true })

    if (!muted) narrate(step.script, voice)

    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, { capture: true })
      stopSpeaking()
    }
  }, [active, chapter.id, step, voice, muted, narrate])

  const hasPrev = chapIdx > 0 || stepIdx > 0
  const hasNext = chapIdx < TOUR_CHAPTERS.length - 1 || stepIdx < chapter.steps.length - 1

  const goNext = useCallback(() => {
    if (stepIdx + 1 < chapter.steps.length) { setStepIdx(s => s + 1); return }
    if (chapIdx + 1 < TOUR_CHAPTERS.length) { setChapIdx(c => c + 1); setStepIdx(0); return }
    close()
  }, [chapIdx, stepIdx, chapter.steps.length, close])

  const goPrev = useCallback(() => {
    if (stepIdx > 0) { setStepIdx(s => s - 1); return }
    if (chapIdx > 0) {
      const prevChap = TOUR_CHAPTERS[chapIdx - 1]
      setChapIdx(chapIdx - 1)
      setStepIdx(prevChap.steps.length - 1)
    }
  }, [chapIdx, stepIdx])

  // Escape key & M-Vave Chocolate Plus footswitch support while Guided Tour is active
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight') goNext()
      else if (e.key === 'ArrowLeft') goPrev()
    }
    window.addEventListener('keydown', onKey)
    const offPedal = onPedal(a => {
      if (a === 'nextBar') { goNext(); return true }
      if (a === 'prevBar') { goPrev(); return true }
      if (a === 'startStop' || a === 'hearIt') { narrate(step.script, voice); return true }
      return false
    })
    return () => { window.removeEventListener('keydown', onKey); offPedal() }
  }, [active, close, goNext, goPrev, narrate, step.script, voice])

  if (!active) return null

  // Place narrator card opposite the spotlight so it never blocks the highlighted control
  const placeTop = rect ? rect.top > window.innerHeight * 0.48 : false

  return (
    <>
      {rect && (
        <div
          className="tour-spotlight"
          aria-hidden="true"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
        />
      )}

      <aside
        className={`guided-tour-card${placeTop ? ' top' : ' bottom'}`}
        role="dialog"
        aria-label="KGuitar Interactive Guided Tour"
        data-testid="guided-tour"
      >
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <select
            className="select"
            style={{ fontSize: 12, padding: '3px 6px', maxWidth: 210 }}
            value={chapter.id}
            aria-label="Tour chapter"
            onChange={e => {
              const i = TOUR_CHAPTERS.findIndex(c => c.id === e.target.value)
              if (i >= 0) { setChapIdx(i); setStepIdx(0) }
            }}
          >
            {TOUR_CHAPTERS.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <span className="small muted">
            Step {stepIdx + 1}/{chapter.steps.length} · ({globalIndex}/{totalSteps})
          </span>
          <button className="btn sm ghost" onClick={close} aria-label="Close guided tour" data-testid="tour-close">✕</button>
        </div>

        <div className="stack" style={{ gap: 4 }}>
          <b style={{ fontSize: 16 }}>{step.title}</b>
          <p className="small" style={{ margin: 0, lineHeight: 1.45 }}>{step.script}</p>
          {step.tryIt && (
            <span className="small" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              ✨ Try it live: {step.tryIt}
            </span>
          )}
        </div>

        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <div className="row" style={{ gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              className="btn sm"
              onClick={() => {
                if (speaking) { stopSpeaking(); setSpeaking(false) }
                else { setMuted(false); narrate(step.script, voice) }
              }}
            >
              {prepping ? 'Getting voice…' : speaking ? '■ Pause' : '▶ Replay'}
            </button>
            <button
              className={`btn sm${muted ? ' on' : ' ghost'}`}
              onClick={() => {
                const next = !muted
                setMuted(next)
                if (next) { stopSpeaking(); setSpeaking(false) }
                else narrate(step.script, voice)
              }}
            >
              {muted ? '🔇 Muted' : '🔊 Voice'}
            </button>
            <select
              className="select"
              style={{ fontSize: 11, padding: '2px 5px' }}
              value={voice}
              aria-label="Narrator voice"
              onChange={e => {
                const v = e.target.value
                setVoice(v)
                setGeminiVoice(v)
                if (!muted) narrate(step.script, v)
              }}
            >
              {GEMINI_VOICES.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
              <option value="phone">Phone voice</option>
            </select>
          </div>

          <div className="row" style={{ gap: 6 }}>
            <button className="btn sm" disabled={!hasPrev} onClick={goPrev} data-testid="tour-prev">← Back</button>
            <button className="btn sm primary" onClick={goNext} data-testid="tour-next">
              {hasNext ? 'Next →' : 'Finish Tour ✓'}
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
