// The drum mix strip (owner 2026-11-29, gap 3): for one drum at a time, where it sits left-right (pan), its tone
// (low / mid / high) and its punch (a compressor), plus Duck to the kick for the bass and chords (sidechain).
// Plain words, with what each one is for; every move can be undone.
import { useState } from 'react'
import { voiceLabel, type Beat, type DrumStrip } from './beat'

type SetBeat = (f: Beat | ((b: Beat) => Beat), remember?: boolean) => void
const KNOBS: { k: keyof DrumStrip; label: string; min: number; max: number; step: number; show: (v: number) => string; hint: string }[] = [
  { k: 'pan', label: 'Left / right', min: -1, max: 1, step: 0.05, show: v => (Math.abs(v) < 0.03 ? 'middle' : v < 0 ? `${Math.round(-v * 100)}% left` : `${Math.round(v * 100)}% right`), hint: 'Kick, snare and bass stay in the middle; hats, shakers and toms a little to the sides make it wide.' },
  { k: 'low', label: 'Low (boom)', min: -12, max: 12, step: 1, show: v => `${v > 0 ? '+' : ''}${v} dB`, hint: 'More for a fat kick; cut it on hats and snares so they don\'t muddy the bass.' },
  { k: 'mid', label: 'Middle (body)', min: -12, max: 12, step: 1, show: v => `${v > 0 ? '+' : ''}${v} dB`, hint: 'A small cut here clears room for your guitar.' },
  { k: 'high', label: 'High (snap, sizzle)', min: -12, max: 12, step: 1, show: v => `${v > 0 ? '+' : ''}${v} dB`, hint: 'More for a snare crack or kick click; less if the hats hurt.' },
  { k: 'punch', label: 'Punch', min: 0, max: 1, step: 0.05, show: v => (v < 0.03 ? 'off' : `${Math.round(v * 100)}%`), hint: 'Evens the hits and brings out the attack: kicks and snares love it.' },
]

export function DrumMix({ beat, setBeat }: { beat: Beat; setBeat: SetBeat }) {
  const voices = beat.rows.map(r => r.voice)
  const [pick, setPick] = useState<string>(voices.includes('kick') ? 'kick' : voices[0] ?? 'kick')
  const st = beat.strip?.[pick] ?? {}
  const set = (k: keyof DrumStrip, v: number, remember = false) => setBeat(b => ({ ...b, strip: { ...(b.strip ?? {}), [pick]: { ...(b.strip?.[pick] ?? {}), [k]: v } } }), remember)
  return (
    <section className="drum-mix" data-testid="drum-mix">
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <b className="small">Drum mix</b>
        <select className="select" value={pick} onChange={e => setPick(e.target.value)} aria-label="Which drum" data-testid="mix-drum-pick">
          {voices.map(v => <option key={v} value={v}>{voiceLabel(v)}</option>)}
        </select>
        <button className="btn sm ghost" onClick={() => setBeat(b => { const s2 = { ...(b.strip ?? {}) }; delete s2[pick]; return { ...b, strip: s2 } })}>Reset this drum</button>
      </div>
      {KNOBS.map(n => {
        const v = Number(st[n.k] ?? 0)
        return (
          <label key={n.k} className="drum-mix-row" title={n.hint}>
            <span className="small">{n.label}</span>
            <input type="range" min={n.min} max={n.max} step={n.step} value={v} aria-label={`${voiceLabel(pick)} ${n.label}`} data-testid={`mix-${n.k}`}
              onChange={e => set(n.k, Number(e.target.value))} onPointerUp={() => set(n.k, v, true)} />
            <span className="small tabular drum-mix-val">{n.show(v)}</span>
          </label>
        )
      })}
      <p className="small muted" style={{ margin: 0 }}>{KNOBS.find(n => n.k === 'punch')!.hint}</p>
      <label className="drum-mix-row" title="Sidechain: the bass and chords dip for a split second on each kick, so the kick punches through and they pump.">
        <span className="small"><b>Duck to the kick</b></span>
        <input type="range" min={0} max={1} step={0.05} value={beat.duck ?? 0} aria-label="Duck to the kick" data-testid="mix-duck"
          onChange={e => setBeat(b => ({ ...b, duck: Number(e.target.value) }), false)} />
        <span className="small tabular drum-mix-val">{(beat.duck ?? 0) < 0.03 ? 'off' : `${Math.round((beat.duck ?? 0) * 100)}%`}</span>
      </label>
      <p className="small muted" style={{ margin: 0 }}>Duck to the kick: the bass and chords dip for a moment on every kick, so the kick cuts through. A little (20–40%) for any style; a lot for the pumping EDM sound.</p>
    </section>
  )
}
