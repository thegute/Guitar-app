// Floating Drum Kit & Editable AI Beat Card:
//   - Tab 1 ("Drum Pads"): 8 tactile playable pads + Kit picker + ● Record Pads snapped tightly in time
//     (Straight / Swing / Human feel) + Undo Pass + Clear Drums
//   - Tab 2 ("AI Beat + Edit"): 1-tap "AI Beat for My Riff" or custom style/prompt + compact editable 16-step grid
//     so you can tweak Kick, Snare, Hi-Hat, Open Hat, Clap, and Tom steps right over your guitar loop!
import { useEffect, useRef, useState } from 'react'
import { audio } from '../audio/engine'
import { KITS, playDrum, type KitId, type Voice } from '../audio/drums'
import { haptic } from '../audio/tapFeel'
import { setBars, stepsPerBar, type Beat, type DrumRow } from '../studio/beat'
import { buildOfflinePromptSong } from '../studio/songCreator'
import { LOOP_VIBES } from '../looper/harmonyDetect'
import { station } from '../looper/station'

const DRUM_PADS: { voice: Voice; label: string; short: string; color: string }[] = [
  { voice: 'kick', label: 'Kick', short: 'KCK', color: '#ef4444' },
  { voice: 'snare', label: 'Snare', short: 'SNR', color: '#f59e0b' },
  { voice: 'hat', label: 'Closed Hat', short: 'CHH', color: '#38bdf8' },
  { voice: 'open', label: 'Open Hat', short: 'OHH', color: '#0ea5e9' },
  { voice: 'clap', label: 'Clap', short: 'CLP', color: '#a855f7' },
  { voice: 'rim', label: 'Rim / Stick', short: 'RIM', color: '#ec4899' },
  { voice: 'tom2', label: 'Mid Tom', short: 'TOM', color: '#10b981' },
  { voice: 'crash', label: 'Crash', short: 'CRS', color: '#eab308' },
]

const GRID_VOICES: { voice: Voice; label: string; color: string }[] = [
  { voice: 'kick', label: 'Kick', color: '#ef4444' },
  { voice: 'snare', label: 'Snare', color: '#f59e0b' },
  { voice: 'hat', label: 'Hi-Hat', color: '#38bdf8' },
  { voice: 'open', label: 'Open', color: '#0ea5e9' },
  { voice: 'clap', label: 'Clap', color: '#a855f7' },
  { voice: 'tom2', label: 'Tom', color: '#10b981' },
]

type QuantMode = 'straight' | 'swing' | 'human'

export function DrumKitFloatBody() {
  const st = station()
  const [, bump] = useState(0)
  useEffect(() => st.on(() => bump(n => n + 1)), [st])

  const [tab, setTab] = useState<'pads' | 'ai'>('pads')
  const [recPads, setRecPads] = useState(false)
  const [quant, setQuant] = useState<QuantMode>('straight')
  const [flash, setFlash] = useState<string | null>(null)
  const [prompt, setPrompt] = useState('')
  const [status, setStatus] = useState('')
  const [editBar, setEditBar] = useState(0)
  const undoStack = useRef<DrumRow[][]>([])

  const beat = st.beat
  const spb = stepsPerBar(beat)
  const total = beat.bars * spb

  const pushUndo = (rows: DrumRow[]) => {
    undoStack.current.push(rows.map(r => ({ ...r, steps: [...r.steps] })))
    if (undoStack.current.length > 16) undoStack.current.shift()
  }

  const updateBeat = (next: Beat) => {
    st.useBeat(next)
    if (!st.s.beatOn) st.set({ beatOn: true })
  }

  const hitPad = (voice: Voice) => {
    const ctx = audio()
    void ctx.resume()
    playDrum(voice, ctx.currentTime, 0.95, st.transport.beatBus, beat.kit)
    haptic('light')
    setFlash(voice)
    setTimeout(() => setFlash(f => (f === voice ? null : f)), 120)

    if (!recPads) return
    if (!st.playing) st.start(0)
    // Snap live hit cleanly onto the nearest grid step (with optional swing/human feel)
    const now = ctx.currentTime
    const stepF = (now - st.transport.t0) / st.transport.stepDur
    const rawStep = Math.round(stepF)
    const idx = ((rawStep % total) + total) % total
    const nextRows = beat.rows.map(r => ({ ...r, steps: [...r.steps] }))
    let row = nextRows.find(r => r.voice === voice)
    if (!row) {
      row = { voice, steps: Array(total).fill(0) }
      nextRows.push(row)
    }
    while (row.steps.length < total) row.steps.push(0)
    const vel = quant === 'human' ? 0.72 + Math.random() * 0.28 : 0.92
    row.steps[idx] = Math.max(row.steps[idx], vel)
    const swing = quant === 'swing' ? 0.24 : quant === 'straight' ? 0 : beat.swing
    updateBeat({ ...beat, rows: nextRows, swing })
  }

  const toggleRecPads = () => {
    if (!recPads) {
      pushUndo(beat.rows)
      if (!st.playing) st.start(0)
      setRecPads(true)
      setStatus('Tap any drum pad in time — snaps cleanly to your loop!')
    } else {
      setRecPads(false)
      setStatus('Drum pass saved to your loop.')
    }
  }

  const undoPass = () => {
    const prev = undoStack.current.pop()
    if (!prev) { setStatus('Nothing to undo.'); return }
    updateBeat({ ...beat, rows: prev })
    setStatus('Undid last drum pass.')
  }

  const clearDrums = () => {
    pushUndo(beat.rows)
    updateBeat({ ...beat, rows: [] })
    setStatus('Drums cleared (tap Undo to bring back).')
  }

  const makeAiBeat = (styleHint?: string) => {
    pushUndo(beat.rows)
    const det = st.s.detected
    const vibeDef = LOOP_VIBES.find(v => v.id === det?.vibe)
    const query = (styleHint ?? prompt).trim() || (vibeDef ? vibeDef.label : 'rock groove')
    const res = buildOfflinePromptSong(query, {
      fallbackStyleId: vibeDef?.aiStyle ?? 'classic-rock',
      key: det?.key ?? beat.key,
      minor: det?.minor ?? beat.minor,
      bpm: Math.round(beat.bpm),
      shape: 'loop',
    })
    // Keep the user's current BPM, bars, and existing synth/bass tracks while dropping in the fresh AI drums!
    const targetBars = Math.min(4, Math.max(1, beat.bars)) as Beat['bars']
    const merged = setBars({
      ...beat,
      kit: res.beat.kit,
      swing: res.beat.swing,
      rows: res.beat.rows,
    }, targetBars)
    updateBeat(merged)
    if (!st.playing && st.hasAudio()) st.start(0)
    setStatus(`✨ AI beat ready (${query}) at ${Math.round(beat.bpm)} BPM — edit any step below!`)
  }

  const toggleStep = (voice: Voice, stepInBar: number) => {
    const abs = editBar * spb + stepInBar
    const nextRows = beat.rows.map(r => ({ ...r, steps: [...r.steps] }))
    let row = nextRows.find(r => r.voice === voice)
    if (!row) {
      row = { voice, steps: Array(total).fill(0) }
      nextRows.push(row)
    }
    while (row.steps.length < total) row.steps.push(0)
    const on = row.steps[abs] > 0
    row.steps[abs] = on ? 0 : 0.9
    if (!on) playDrum(voice, audio().currentTime, 0.75, st.transport.beatBus, beat.kit)
    updateBeat({ ...beat, rows: nextRows })
  }

  const addBarFill = () => {
    pushUndo(beat.rows)
    const lastBarStart = (beat.bars - 1) * spb
    const nextRows = beat.rows.map(r => ({ ...r, steps: [...r.steps] }))
    const ensure = (v: Voice) => {
      let row = nextRows.find(r => r.voice === v)
      if (!row) { row = { voice: v, steps: Array(total).fill(0) }; nextRows.push(row) }
      while (row.steps.length < total) row.steps.push(0)
      return row
    }
    const sn = ensure('snare')
    const tm = ensure('tom2')
    const cr = ensure('crash')
    for (let s = 8; s < Math.min(12, spb); s++) sn.steps[lastBarStart + s] = s % 2 === 0 ? 0.9 : 0.65
    for (let s = 12; s < spb; s++) tm.steps[lastBarStart + s] = 0.88
    cr.steps[0] = 0.95
    updateBeat({ ...beat, rows: nextRows })
    setStatus('Added a punchy snare + tom turnaround fill on the last bar!')
  }

  const stepOf = (voice: Voice, stepInBar: number) => {
    const row = beat.rows.find(r => r.voice === voice)
    return (row?.steps[editBar * spb + stepInBar] ?? 0) > 0
  }

  return (
    <div className="dk-float" style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="drumkit-float">
      <div className="row" style={{ gap: 4, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div className="row" style={{ gap: 4 }}>
          <button className={`chip${tab === 'pads' ? ' on' : ''}`} onClick={() => setTab('pads')} data-testid="dk-tab-pads">🥁 Drum Pads</button>
          <button className={`chip${tab === 'ai' ? ' on' : ''}`} onClick={() => setTab('ai')} data-testid="dk-tab-ai">✨ AI Beat + Edit</button>
        </div>
        <select
          className="select"
          style={{ width: 'auto', minWidth: 96, padding: '4px 8px', fontSize: 12 }}
          value={beat.kit}
          onChange={e => updateBeat({ ...beat, kit: e.target.value as KitId })}
          aria-label="Drum kit sound"
        >
          {KITS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </div>

      {tab === 'pads' ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
            {DRUM_PADS.map(p => (
              <button
                key={p.voice}
                onPointerDown={e => { e.preventDefault(); hitPad(p.voice) }}
                style={{
                  minHeight: 54,
                  borderRadius: 10,
                  border: `1.5px solid ${p.color}`,
                  background: flash === p.voice ? p.color : 'rgba(255,255,255,0.04)',
                  color: flash === p.voice ? '#09090b' : 'var(--ink)',
                  fontWeight: 700,
                  fontSize: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  cursor: 'pointer',
                  touchAction: 'manipulation',
                }}
                data-testid={`dk-pad-${p.voice}`}
              >
                <span>{p.label}</span>
                <span style={{ fontSize: 10, opacity: 0.7 }}>{p.short}</span>
              </button>
            ))}
          </div>

          <div className="row" style={{ gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              className={`btn ${recPads ? 'danger' : 'primary'}`}
              style={{ padding: '6px 10px', fontSize: 12 }}
              onClick={toggleRecPads}
              data-testid="dk-rec-btn"
            >
              {recPads ? '⏹ Stop Pad Rec' : '● Record Pads'}
            </button>
            <div className="seg" role="group" aria-label="Quantize feel">
              {(['straight', 'swing', 'human'] as const).map(q => (
                <button key={q} className={quant === q ? 'on' : ''} style={{ padding: '4px 7px', fontSize: 11 }} onClick={() => setQuant(q)}>
                  {q === 'straight' ? 'Tight' : q === 'swing' ? 'Swing' : 'Human'}
                </button>
              ))}
            </div>
            <button className="btn ghost" style={{ padding: '4px 8px', fontSize: 11 }} onClick={undoPass}>Undo</button>
            <button className="btn ghost" style={{ padding: '4px 8px', fontSize: 11 }} onClick={clearDrums}>Clear</button>
          </div>
        </>
      ) : (
        <>
          <div className="row" style={{ gap: 5 }}>
            <input
              className="input"
              style={{ flex: 1, fontSize: 12, padding: '6px 8px' }}
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Describe beat (e.g. punchy rock, funky pocket, slow blues)…"
              data-testid="dk-ai-prompt"
            />
            <button className="btn primary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => makeAiBeat()} data-testid="dk-ai-go">
              ✨ AI Beat
            </button>
          </div>
          <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
            {(['Rock', 'Blues', 'Metal', 'Funk', 'Acoustic', 'Pop', 'Reggae'] as const).map(s => (
              <button key={s} className="chip" style={{ fontSize: 11, padding: '3px 7px' }} onClick={() => makeAiBeat(s)}>{s}</button>
            ))}
            <button className="chip" style={{ fontSize: 11, padding: '3px 7px' }} onClick={addBarFill}>+ Fill</button>
          </div>

          {beat.bars > 1 && (
            <div className="row" style={{ gap: 4, alignItems: 'center' }}>
              <span className="small muted">Edit bar:</span>
              {Array.from({ length: beat.bars }, (_, b) => (
                <button key={b} className={`chip${editBar === b ? ' on' : ''}`} style={{ padding: '2px 7px', fontSize: 11 }} onClick={() => setEditBar(b)}>
                  Bar {b + 1}
                </button>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, overflowX: 'auto' }} data-testid="dk-step-grid">
            {GRID_VOICES.map(g => (
              <div key={g.voice} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 42, fontSize: 11, fontWeight: 600, color: 'var(--muted)', flexShrink: 0 }}>{g.label}</span>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${spb}, minmax(13px, 1fr))`, gap: 2, flex: 1 }}>
                  {Array.from({ length: spb }, (_, s) => {
                    const active = stepOf(g.voice, s)
                    const downbeat = s % 4 === 0
                    return (
                      <button
                        key={s}
                        onClick={() => toggleStep(g.voice, s)}
                        aria-label={`${g.label} step ${s + 1}`}
                        aria-pressed={active}
                        style={{
                          height: 20,
                          borderRadius: 4,
                          border: downbeat ? '1px solid rgba(255,255,255,0.22)' : '1px solid rgba(255,255,255,0.08)',
                          background: active ? g.color : downbeat ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.02)',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      />
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="row" style={{ gap: 8, alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: 6 }}>
        <label className="row" style={{ gap: 6, flex: 1, fontSize: 11 }}>
          <span className="muted">Drums Vol</span>
          <input
            type="range"
            min={0}
            max={1.5}
            step={0.05}
            value={st.s.beatVol ?? 0.85}
            onChange={e => st.set({ beatVol: Number(e.target.value), beatOn: true })}
            style={{ flex: 1 }}
          />
          <span>{Math.round((st.s.beatVol ?? 0.85) * 100)}%</span>
        </label>
        <button className={`chip${st.s.beatOn ? ' on' : ''}`} style={{ fontSize: 11, padding: '3px 7px' }} onClick={() => st.set({ beatOn: !st.s.beatOn })}>
          {st.s.beatOn ? 'Drums ON' : 'Muted'}
        </button>
      </div>
      {status && <p className="small muted" style={{ margin: 0 }}>{status}</p>}
    </div>
  )
}
