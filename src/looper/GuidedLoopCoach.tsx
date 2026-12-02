// Interactive "Hold My Hand" Guided Loop Coach Banner inside LooperPanel:
//   - Launches when the user taps "Practice This Loop With Me" from any Looping Mastery Course lesson
//     (or chooses a guided drill right inside the Looper!)
//   - Toggle between 🎸 My Guitar (real instrument mic/USB) and 🎧 Practice Kit (No Guitar) with 1-tap
//     synthesized guitar/bass/percussion clips so you can master looping anywhere!
import { useEffect, useState } from 'react'
import { activeLoopDrill, LOOP_DRILLS, onLoopDrill, setActiveLoopDrill } from './loopDrills'
import type { LoopStation } from './station'

export function GuidedLoopCoach({ st, onMsg }: { st: LoopStation; onMsg: (m: string) => void }) {
  const [drill, setDrill] = useState(() => activeLoopDrill())
  const [mode, setMode] = useState<'guitar' | 'kit'>('guitar')
  const [stepIdx, setStepIdx] = useState(0)
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const f = () => {
      const next = activeLoopDrill()
      setDrill(next)
      setStepIdx(0)
      setDoneIds(new Set())
    }
    return onLoopDrill(f)
  }, [])

  // Auto-tick completed steps as the user performs them in the Looper!
  useEffect(() => {
    if (!drill) return
    const cur = drill.steps[stepIdx]
    if (!cur?.check) return
    if (cur.check(st) && !doneIds.has(cur.id)) {
      setDoneIds(prev => {
        const next = new Set(prev)
        next.add(cur.id)
        return next
      })
    }
  }, [drill, stepIdx, st, st.version, doneIds])

  if (!drill) return null

  const step = drill.steps[stepIdx] ?? drill.steps[0]
  const allDone = drill.steps.every(s => doneIds.has(s.id))

  const dropClip = async () => {
    if (!step.clip) return
    setBusy(true)
    try {
      const m = await st.dropPracticeClip(step.clip)
      onMsg(m)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="panel stack"
      style={{
        gap: 8,
        padding: 12,
        border: '1.5px solid var(--accent)',
        background: 'linear-gradient(135deg, rgba(245,158,11,0.12), rgba(15,23,42,0.86))',
      }}
      data-testid="guided-loop-coach"
    >
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <div className="row" style={{ gap: 6, alignItems: 'center' }}>
          <b>🎓 Guided Loop Coach · Level {drill.level}: {drill.title}</b>
        </div>
        <div className="row" style={{ gap: 6, alignItems: 'center' }}>
          <div className="seg small" role="group" aria-label="Practice mode">
            <button aria-pressed={mode === 'guitar'} onClick={() => setMode('guitar')} data-testid="coach-mode-guitar">
              🎸 My Guitar
            </button>
            <button aria-pressed={mode === 'kit'} onClick={() => setMode('kit')} data-testid="coach-mode-kit">
              🎧 Practice Kit (No Guitar)
            </button>
          </div>
          <select
            className="select sm"
            style={{ width: 'auto', maxWidth: 180 }}
            value={drill.id}
            onChange={e => setActiveLoopDrill(e.target.value)}
            aria-label="Switch guided drill"
          >
            {LOOP_DRILLS.map(d => (
              <option key={d.id} value={d.id}>L{d.level}: {d.title}</option>
            ))}
          </select>
          <button className="btn sm ghost" onClick={() => setActiveLoopDrill(null)} aria-label="Close Guided Coach">✕</button>
        </div>
      </div>

      {/* Step Pills */}
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        {drill.steps.map((s, idx) => {
          const ok = doneIds.has(s.id)
          const cur = idx === stepIdx
          return (
            <button
              key={s.id}
              className={`chip${cur || ok ? ' on' : ''}`}
              style={{ fontSize: 11, padding: '3px 8px' }}
              onClick={() => setStepIdx(idx)}
            >
              {ok ? '✓ ' : `${idx + 1}. `}{s.title}
            </button>
          )
        })}
      </div>

      {/* Active Step Instruction */}
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 240px' }}>
          <div className="small" style={{ fontWeight: 700, marginBottom: 2 }}>
            Step {stepIdx + 1} of {drill.steps.length}: {step.title}
          </div>
          <div className="small muted">
            {mode === 'guitar' ? step.guitarHint : step.kitHint}
          </div>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {mode === 'kit' && step.clip && (
            <button
              className="btn sm primary"
              disabled={busy}
              onClick={() => void dropClip()}
              data-testid="coach-drop-clip"
            >
              🎧 Drop "{step.clip.label}"
            </button>
          )}
          <button
            className="btn sm"
            onClick={() => {
              setDoneIds(prev => new Set(prev).add(step.id))
              if (stepIdx < drill.steps.length - 1) setStepIdx(stepIdx + 1)
            }}
            data-testid="coach-next-step"
          >
            {stepIdx < drill.steps.length - 1 ? 'Next Step →' : allDone ? '✓ Drill Complete!' : 'Mark Done ✓'}
          </button>
        </div>
      </div>
    </div>
  )
}
