// A beat inside a Making-beats lesson: the grid (rows of pads × 16ths with the counts 1 e & a), Play / Stop with a moving
// play line, tap a row's name to mute it (hear what each part does), "vs" = flip to a second version to compare
// (flat vs with dynamics, straight vs swung …), and Open in beat maker to change it yourself.
import { useEffect, useRef, useState } from 'react'
import { Ico } from '../components/Icon'
import type { Go } from '../learn/path'
import { keyName, playRecipe, recipe, rowSteps, type BeatRecipe } from './beatRecipes'

const NAME: Record<string, string> = {
  kick: 'Kick', snare: 'Snare', hat: 'Hi-hat', open: 'Open hat', rim: 'Rim', ride: 'Ride', ghost: 'Ghost', clap: 'Clap', pedal: 'Pedal hat',
  bell: 'Ride bell', crash: 'Crash', tom1: 'High tom', tom2: 'Mid tom', tom3: 'Low tom', tamb: 'Tambourine', cowbell: 'Cowbell', shaker: 'Shaker',
  conga: 'Conga', congalo: 'Low conga', bongo: 'Bongo', bongolo: 'Low bongo', cajon: 'Cajon', cajonslap: 'Cajon slap', clave: 'Clave',
  guiro: 'Guiro', snap: 'Snap', brush: 'Brush', brushtap: 'Brush tap', agogo: 'Agogo', china: 'China', splash: 'Splash', riser: 'Riser', impact: 'Impact',
}
const COUNT = ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a']

export function BeatBlock({ recipe: id, label, vs, mute: startMute, hide, onGo, openLabel }: { recipe: string; label?: string; vs?: string; mute?: string[]; hide?: boolean; onGo: (g: Go) => void; openLabel?: string }) {
  const a = recipe(id), b = vs ? recipe(vs) : undefined
  const [which, setWhich] = useState<'a' | 'b'>('a')
  const rc = (which === 'b' && b) || a
  const [mute, setMute] = useState<string[]>(startMute ?? [])
  const [step, setStep] = useState(-1)
  const [playing, setPlaying] = useState(false)
  // ear training: the grid stays hidden until you've tried to work it out
  const [shown, setShown] = useState(!hide)
  const stopRef = useRef<(() => void) | null>(null)
  useEffect(() => () => stopRef.current?.(), [])
  if (!a || !rc) return null
  const stop = () => { stopRef.current?.(); stopRef.current = null; setPlaying(false); setStep(-1) }
  const play = (r: BeatRecipe = rc, m = mute) => {
    stopRef.current?.()
    const h = playRecipe(r, { loops: 0, mute: m, onStep: setStep })
    stopRef.current = h.stop
    setPlaying(true)
  }
  const restart = (r: BeatRecipe, m: string[]) => { if (playing) play(r, m) }
  const toggleMute = (v: string) => { const m = mute.includes(v) ? mute.filter(x => x !== v) : [...mute, v]; setMute(m); restart(rc, m) }
  const flip = (w: 'a' | 'b') => { setWhich(w); const r = (w === 'b' && b) || a; restart(r, mute) }
  const n = rc.bars * 16
  const shownBars = Math.min(rc.bars, 2)
  const cols = shownBars * 16
  return (
    <div className="beat-block" data-testid={`beat-block-${id}`}>
      <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className={`btn sm${playing ? ' on' : ' primary'}`} onClick={() => (playing ? stop() : play())} data-testid="beat-block-play">
          <Ico n={playing ? 'stop' : 'play'} fill /> {playing ? 'Stop' : label ?? 'Play'}
        </button>
        {b && (
          <span className="seg" role="group" aria-label="Compare">
            <button className="btn sm" aria-pressed={which === 'a'} onClick={() => flip('a')} data-testid="beat-block-a">{shortName(a)}</button>
            <button className="btn sm" aria-pressed={which === 'b'} onClick={() => flip('b')} data-testid="beat-block-b">{shortName(b)}</button>
          </span>
        )}
        <span className="small muted">{rc.bpm} BPM{rc.swing ? ` · swing ${Math.round((rc.swing / 0.33) * 100)}%` : ''}{rc.bass && rc.key ? ` · ${keyName(rc)}` : ''}</span>
        {shown && <button className="btn sm ghost" onClick={() => { stop(); onGo({ beat: rc.id }) }} data-testid="beat-block-open"><Ico n="drum" /> {openLabel ?? 'Open in beat maker'}</button>}
      </div>
      <div className="small muted beat-block-name">{shown ? rc.name : 'Listen and count: where are the kicks and snares? Then build it in the beat maker.'}</div>
      {!shown && <button className="btn sm" onClick={() => setShown(true)} data-testid="beat-block-show">Show me the grid</button>}
      {shown && <div className="beat-grid" style={{ gridTemplateColumns: `minmax(58px, auto) repeat(${cols}, minmax(0, 1fr))` }} role="img" aria-label={`${rc.name}: drum grid`}>
        <span />
        {Array.from({ length: cols }, (_, i) => <span key={i} className={`beat-count${i % 4 === 0 ? ' beat' : ''}`}>{COUNT[i % 16]}</span>)}
        {rc.rows.map(row => {
          const s = rowSteps(row, rc.bars)
          const off = mute.includes(row.v)
          return [
            <button key={row.v + 'n'} className={`beat-row-name${off ? ' off' : ''}`} onClick={() => toggleMute(row.v)} aria-pressed={!off}
              title={off ? 'Tap to hear it again' : 'Tap to mute it'}>{NAME[row.v] ?? row.v}{row.len ? ` (${row.len})` : ''}</button>,
            ...Array.from({ length: cols }, (_, i) => {
              const k = row.len ? i % row.len : i
              const lv = s.steps[k] ?? 0
              const rat = s.rat?.[k] ?? 1
              const here = step >= 0 && step % n === i
              return <span key={row.v + i} className={`beat-cell${i % 4 === 0 ? ' beat' : ''}${here ? ' now' : ''}${off ? ' off' : ''}`}>
                {lv > 0 && <i style={{ opacity: 0.35 + lv * 0.65, transform: `scale(${0.55 + lv * 0.45})` }}>{rat > 1 ? rat : ''}</i>}
              </span>
            }),
          ]
        })}
        {rc.bass && (() => {
          const off = mute.includes('bass')
          const on = new Set(rc.bass.map(x => x[0]))
          return [
            <button key="bassn" className={`beat-row-name${off ? ' off' : ''}`} onClick={() => toggleMute('bass')} aria-pressed={!off}>Bass</button>,
            ...Array.from({ length: cols }, (_, i) => <span key={'bass' + i} className={`beat-cell bass${i % 4 === 0 ? ' beat' : ''}${off ? ' off' : ''}${step >= 0 && step % n === i ? ' now' : ''}`}>{on.has(i) && <i />}</span>),
          ]
        })()}
      </div>}
      {rc.bars > 2 && <span className="small muted">Showing 2 of {rc.bars} bars; Open in beat maker to see them all.</span>}
      <span className="small muted">Tap a name to mute it and hear what that part does.</span>
    </div>
  )
}

const shortName = (r: BeatRecipe) => r.name.split(':')[0]
