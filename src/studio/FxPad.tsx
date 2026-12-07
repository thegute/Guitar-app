// The effects pad: pick an effect, touch and drag (filter, echo, reverb, stutter, crush, gate, dub, tape stop) over the beat and the
// loops; Latch keeps it on. Used in the beat maker and the looper.
import { useEffect, useRef, useState } from 'react'
import { audio } from '../audio/engine'
import { haptic } from '../audio/tapFeel'
import { usePersist } from '../components/Controls'
import { Ico } from '../components/Icon'
import { FX, dueMoves, tidyMoves, type FxKind, type FxMove } from './fx'
import type { StudioTransport } from './transport'

export function FxPad({ t, playing, play }: { t: StudioTransport; playing: boolean; play: (c?: number) => void }) {
  const [kind, setKind] = usePersist<FxKind>('studioFx', 'filter')
  const [latch, setLatch] = usePersist('studioFxLatch', false)
  const [on, setOn] = useState(false)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  // recorded moves (from Liquid Looper): one time round the loop, played back every time round
  const [moves, setMoves] = usePersist<FxMove[]>('studioFxMoves', [])
  const [movesOn, setMovesOn] = usePersist('studioFxMovesOn', true)
  const [recMoves, setRecMoves] = useState(false)
  const recBuf = useRef<FxMove[]>([])
  const touching = useRef(false)
  const loopPos = () => { const L = t.loopDur || 1; return ((((audio().currentTime - t.t0) % L) + L) % L) / L }
  const note = (type: FxMove['type'], p: { x: number; y: number }) => { if (recMoves) recBuf.current.push({ at: loopPos(), type, kind, x: p.x, y: p.y }) }
  const startRecMoves = () => {
    if (!playing) play(0)
    recBuf.current = []
    setRecMoves(true)
    haptic('medium')
    // exactly one time round the loop, from now
    const ms = (t.loopDur || 2) * 1000
    window.setTimeout(() => {
      setRecMoves(false)
      const got = tidyMoves(recBuf.current)
      if (got.length) { setMoves(got); setMovesOn(true) }
    }, ms)
  }
  useEffect(() => {
    if (!movesOn || !playing || recMoves || !moves.length) return
    let prev = loopPos()
    const id = window.setInterval(() => {
      const cur = loopPos()
      if (!touching.current) for (const m of dueMoves(moves, prev, cur)) {
        if (m.type === 'down') { t.fx.engage(m.kind, m.x, m.y); setPos({ x: m.x, y: m.y }); setOn(true) }
        else if (m.type === 'move') { t.fx.move(m.x, m.y); setPos({ x: m.x, y: m.y }) }
        else { t.fx.release(); setOn(false); setPos(null) }
      }
      prev = cur
    }, 20)
    return () => { clearInterval(id); if (!touching.current) { t.fx.release(); setOn(false); setPos(null) } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movesOn, playing, recMoves, moves, t])
  const xy = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)) } }
  useEffect(() => () => t.fx.release(), [t])
  const info = FX.find(f => f.id === kind)!
  return (
    <>
      <div className="st-fx-kinds" role="group" aria-label="Effect">
        {FX.map(f => <button key={f.id} className={`chip${kind === f.id ? ' on' : ''}`} aria-pressed={kind === f.id} onClick={() => { t.fx.release(); setOn(false); setPos(null); setKind(f.id) }}>{f.label}</button>)}
      </div>
      <div className={`st-xy${on ? ' on' : ''}`} ref={box} data-testid="fx-pad" role="application" aria-label={`${info.label} effect pad: drag your finger around`}
        onPointerDown={e => {
          e.preventDefault()
          try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* noop */ }
          void audio().resume()
          const p = xy(e)
          touching.current = true
          if (latch && on) { t.fx.move(p.x, p.y); setPos(p); note('move', p); return }
          haptic('medium')
          t.fx.engage(kind, p.x, p.y); setOn(true); setPos(p); note('down', p)
        }}
        onPointerMove={e => { if (!on || e.buttons === 0) return; const p = xy(e); t.fx.move(p.x, p.y); setPos(p); note('move', p) }}
        onPointerUp={() => { touching.current = false; if (!latch) { t.fx.release(); setOn(false); note('up', pos ?? { x: 0, y: 0 }); setPos(null) } }}
        onPointerCancel={() => { touching.current = false; if (!latch) { t.fx.release(); setOn(false); note('up', pos ?? { x: 0, y: 0 }); setPos(null) } }}>
        {pos && <span className="st-xy-dot" style={{ left: `${pos.x * 100}%`, top: `${(1 - pos.y) * 100}%` }} aria-hidden />}
        <span className="st-xy-x small">{info.x}</span>
        <span className="st-xy-y small">{info.y} ↑</span>
        {!on && <span className="st-xy-hint">{playing ? 'Touch and drag' : 'Press ▶, then touch and drag'}</span>}
      </div>
      <div className="row" style={{ gap: 8 }}>
        {!playing && <button className="btn sm" onClick={() => play(0)}><Ico n="play" fill /> Play the beat</button>}
        <label className="ex-check"><input type="checkbox" checked={latch} onChange={e => { setLatch(e.target.checked); if (!e.target.checked) { t.fx.release(); setOn(false); setPos(null) } }} /> Latch: keep it on when I let go</label>
        {latch && on && <button className="btn sm" onClick={() => { t.fx.release(); setOn(false); setPos(null) }}>Effect off</button>}
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }} data-testid="fx-moves">
        <button className={`btn sm${recMoves ? ' primary' : ''}`} disabled={recMoves} onClick={startRecMoves} data-testid="fx-rec-moves">
          <Ico n="disc" /> {recMoves ? 'Recording your moves… (one time round)' : moves.length ? 'Record new moves' : 'Record my moves'}
        </button>
        {moves.length > 0 && !recMoves && (
          <>
            <label className="ex-check"><input type="checkbox" checked={movesOn} onChange={e => setMovesOn(e.target.checked)} data-testid="fx-moves-on" /> Play my moves every time round</label>
            <button className="btn sm ghost" onClick={() => { setMoves([]); t.fx.release(); setOn(false); setPos(null) }} data-testid="fx-moves-clear">Clear moves</button>
          </>
        )}
      </div>
      <p className="small muted" style={{ margin: 0 }}>The effect goes over the whole beat and your loops while your finger is down, then back to normal (echo and reverb ring out). Stutter repeats the bit you touched, on the beat. Dub throws a dub-reggae echo; Tape stop slows everything to a halt. Record my moves keeps what your finger does for one time round the loop and plays it back every time round (touch the pad to take over).</p>
        </>
  )
}
