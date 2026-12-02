// Per-Track Guitar Pedalboard FX Drawer:
//   - 9 curated 1-tap presets (Clean, Rock Rhythm, Punchy Bass, Warm Acoustic, Funk Auto-Wah, Ambient Shimmer,
//     Soaring Lead, Lo-Fi Tape, 12-String Sparkle)
//   - 22 stackable pedals grouped into Drive & Tone, Modulation, Delay & Reverb, and Pitch & Synth
//   - Per-pedal intensity slider, non-destructive Guitar -> Instrument converter, and "Bake FX into loop"
import { useState } from 'react'
import { FX_GROUP_LABEL, TRACK_FX, TRACK_FX_PRESETS, type TrackFxGroup, type TrackFxId, type TrackFxState } from './fxChain'
import type { LoopStation } from './station'

const CONVERT_CHOICES: { id: string; label: string }[] = [
  { id: 'juno', label: 'Juno Synth' },
  { id: 'strings', label: 'Strings' },
  { id: 'grand', label: 'Grand Piano' },
  { id: 'epiano', label: 'Electric Piano' },
  { id: 'organ', label: 'Hammond Organ' },
  { id: 'choir', label: 'Choir "Aah"' },
  { id: 'shimmer', label: 'Shimmer Pad' },
  { id: 'bass', label: 'Real Bass' },
]

export function TrackFxDrawer({
  st,
  i,
  has,
  onMsg,
  onClose,
}: {
  st: LoopStation
  i: number
  has: boolean
  onMsg: (m: string) => void
  onClose: () => void
}) {
  const tr = st.s.tracks[i]
  const slots = tr.fx ?? []
  const [group, setGroup] = useState<TrackFxGroup>('drive')
  const [busy, setBusy] = useState(false)

  const togglePedal = (id: TrackFxId) => {
    const def = TRACK_FX.find(f => f.id === id)
    if (!def) return
    const cur = slots.find(s => s.id === id)
    const next: TrackFxState[] = cur
      ? slots.filter(s => s.id !== id)
      : [...slots, { id, on: true, amount: def.defaultAmt }]
    st.setTrackFx(i, next)
  }

  const setAmount = (id: TrackFxId, amount: number) => {
    st.setTrackFx(i, slots.map(s => (s.id === id ? { ...s, amount } : s)))
  }

  const convert = async (instId: string | null) => {
    setBusy(true)
    try { onMsg(await st.convertTrackToInstrument(i, instId)) } finally { setBusy(false) }
  }

  const bake = async () => {
    setBusy(true)
    try { onMsg(await st.bakeTrackFx(i)) } finally { setBusy(false) }
  }

  const activeSlots = slots.filter(s => s.on)

  return (
    <div
      className="lp-fx-drawer stack"
      style={{
        gap: 8,
        padding: 10,
        borderRadius: 10,
        background: 'rgba(15,23,42,0.72)',
        border: '1px solid var(--line)',
      }}
      data-testid={`lp-fx-drawer-${i}`}
    >
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <b className="small">🎛 Track {i + 1} Pedalboard FX {activeSlots.length > 0 ? `(${activeSlots.length} active)` : '(Dry)'}</b>
        <div className="row" style={{ gap: 4 }}>
          {activeSlots.length > 0 && (
            <button className="btn sm ghost" onClick={() => st.setTrackFx(i, [])}>Bypass All</button>
          )}
          <button className="btn sm ghost" onClick={onClose} aria-label="Close FX drawer">✕</button>
        </div>
      </div>

      {/* 1-Tap Presets */}
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        {TRACK_FX_PRESETS.map(p => (
          <button
            key={p.id}
            className="chip"
            style={{ fontSize: 11, padding: '3px 7px' }}
            title={p.hint}
            onClick={() => st.applyTrackPreset(i, p.id)}
            data-testid={`lp-fx-preset-${i}-${p.id}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Group Tabs */}
      <div className="seg small" role="group" aria-label="Pedal category">
        {(['drive', 'mod', 'space', 'pitch'] as TrackFxGroup[]).map(g => (
          <button key={g} aria-pressed={group === g} onClick={() => setGroup(g)}>
            {FX_GROUP_LABEL[g]}
          </button>
        ))}
      </div>

      {/* Pedal Chips in Selected Group */}
      <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
        {TRACK_FX.filter(f => f.group === group).map(f => {
          const active = slots.some(s => s.id === f.id && s.on)
          return (
            <button
              key={f.id}
              className={`chip${active ? ' on' : ''}`}
              aria-pressed={active}
              title={f.hint}
              onClick={() => togglePedal(f.id)}
              data-testid={`lp-fx-pedal-${i}-${f.id}`}
            >
              {active ? '● ' : '+ '}{f.label}
            </button>
          )
        })}
      </div>

      {/* Active Pedal Intensity Sliders */}
      {activeSlots.length > 0 && (
        <div className="stack" style={{ gap: 5, paddingTop: 4, borderTop: '1px solid var(--line)' }}>
          {activeSlots.map(s => {
            const def = TRACK_FX.find(f => f.id === s.id)
            if (!def) return null
            return (
              <label key={s.id} className="row small" style={{ gap: 8, alignItems: 'center' }}>
                <span style={{ minWidth: 112, fontWeight: 600 }}>{def.label}</span>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={s.amount}
                  onChange={e => setAmount(s.id, Number(e.target.value))}
                  style={{ flex: 1 }}
                  aria-label={`${def.label} amount`}
                />
                <span className="muted" style={{ minWidth: 32, textAlign: 'right' }}>{Math.round(s.amount * 100)}%</span>
                <button className="btn sm ghost" onClick={() => togglePedal(s.id)} aria-label={`Remove ${def.label}`}>✕</button>
              </label>
            )
          })}
          {has && (
            <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
              <button className="btn sm" disabled={busy} onClick={() => void bake()} data-testid={`lp-fx-bake-${i}`}>
                Bake FX into Loop
              </button>
            </div>
          )}
        </div>
      )}

      {/* Non-Destructive Guitar -> Synth/Strings/Piano/Organ/Choir Converter */}
      <div className="stack" style={{ gap: 4, paddingTop: 6, borderTop: '1px solid var(--line)' }}>
        <span className="small muted">🎹 Transform Track {i + 1} Guitar → Other Instrument (non-destructive):</span>
        <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
          <button
            className={`chip${!tr.convertInst ? ' on' : ''}`}
            style={{ fontSize: 11, padding: '3px 7px' }}
            disabled={busy}
            onClick={() => void convert(null)}
          >
            Original Guitar
          </button>
          {CONVERT_CHOICES.map(c => (
            <button
              key={c.id}
              className={`chip${tr.convertInst === c.id ? ' on' : ''}`}
              style={{ fontSize: 11, padding: '3px 7px' }}
              disabled={!has || busy}
              onClick={() => void convert(c.id)}
              data-testid={`lp-fx-conv-${i}-${c.id}`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
