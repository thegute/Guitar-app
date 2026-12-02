// The Pin-Open-Across-Pages Mini Loop Deck (loaded from the floating looper bubble on ANY screen):
//   - 📌 Pin toggle so it stays open across tabs while your loop keeps playing until you stop it!
//   - Big one-button Record / Close / Overdub + Track 1–4 select & quick Mute pills + Beat mute
//   - Play / Stop, Fade 2b, Speed (75% · 85% · 100%), Part A/B, Detected Key pill
//   - 1-tap open Floating Drum Kit, Floating Synths & Strings, or Full Looper!
import { useRef } from 'react'
import { Ico } from '../components/Icon'
import { openFloatingCard } from '../float/bus'
import { openJam } from '../nav'
import { countUse } from '../usage'
import { BarLights } from './BarLights'
import { useStation, trackState } from './LooperPanel'

const BIG: Record<string, string> = {
  empty: 'Record', armed: 'Get ready…', rec: 'Close the loop', closing: 'Closing…',
  working: 'Saving…', dub: 'Stop adding', dubArmed: 'Get ready…', loop: 'Overdub',
}

export default function FloatingCard({
  onClose,
  pinned = false,
  onTogglePin,
}: {
  onClose: () => void
  pinned?: boolean
  onTogglePin?: () => void
}) {
  const st = useStation()
  const edge = useRef<HTMLDivElement>(null)
  const sel = st.s.sel
  const state = trackState(st, sel)
  const waiting = !!st.rec?.wait
  const recording = !!st.rec && (st.rec.status === 'rec' || st.rec.status === 'closing')
  const det = st.s.detected
  const speed = st.s.speed ?? 1

  return (
    <div className="float-looper" ref={edge} data-testid="float-looper" role="dialog" aria-label="Looper Mini Deck">
      <div className="row fl-head" style={{ gap: 4 }}>
        <b>Loop Deck</b>
        {det && <span className="chip" style={{ fontSize: 10, padding: '1px 6px' }}>{det.key}{det.minor ? 'm' : ''}</span>}
        <BarLights t={st.transport} playing={st.playing} recording={recording} edgeRef={edge} />
        {onTogglePin && (
          <button
            className={`btn sm ${pinned ? 'primary' : 'ghost'}`}
            onClick={onTogglePin}
            title={pinned ? 'Pinned open across pages' : 'Pin open across pages while jamming'}
            aria-pressed={pinned}
            data-testid="fl-pin"
          >
            📌
          </button>
        )}
        <button className="btn sm ghost" aria-label="Close the looper card" onClick={onClose}>✕</button>
      </div>

      <button
        className={`btn fl-big s-${state}${waiting ? ' waiting' : ''}`}
        data-testid="fl-big"
        onClick={() => { countUse('looper:float-press'); void st.press(sel) }}
      >
        {waiting ? 'Listening… start playing' : `${BIG[state] ?? 'Record'} (track ${sel + 1})`}
      </button>

      {/* Tracks + Play/Stop + Fade + Undo */}
      <div className="row fl-tracks" style={{ flexWrap: 'wrap' }}>
        {[0, 1, 2, 3].map(i => {
          const s = trackState(st, i)
          const muted = st.s.tracks[i].mute
          return (
            <button
              key={i}
              className={`lb-track s-${s}${sel === i ? ' sel' : ''}`}
              style={{ opacity: muted ? 0.42 : 1 }}
              aria-label={`Track ${i + 1}`}
              data-testid={`fl-track-${i}`}
              onClick={() => {
                if (sel === i && st.loopOf(i)) st.setTrack(i, { mute: !muted })
                else st.set({ sel: i })
              }}
              title={sel === i && st.loopOf(i) ? 'Tap again to mute/unmute' : `Select Track ${i + 1}`}
            >
              {i + 1}{muted ? '×' : ''}
            </button>
          )
        })}
        <button className="btn sm" aria-label={st.playing ? 'Stop' : 'Play'} data-testid="fl-play" onClick={() => (st.playing ? st.stop() : st.start(0))}>
          {st.playing ? <Ico n="stop" fill /> : <Ico n="play" fill />}
        </button>
        {st.playing && (
          <button className="btn sm ghost" onClick={() => st.fadeOut(2)} title="Smooth 2-bar fade out" data-testid="fl-fade">
            Fade
          </button>
        )}
        <button className="btn sm" aria-label="Undo the last take" onClick={() => st.undo(sel)}>Undo</button>
      </div>

      {/* Speed + Part A/B + Beat Mute */}
      <div className="row" style={{ gap: 4, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="seg small" role="group" aria-label="Loop speed">
          {[0.75, 0.85, 1].map(r => (
            <button key={r} aria-pressed={Math.abs(speed - r) < 0.03} style={{ padding: '2px 6px', fontSize: 11 }} onClick={() => st.setSpeed(r)}>
              {Math.round(r * 100)}%
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 4 }}>
          <button className="chip" style={{ fontSize: 11, padding: '2px 7px' }} aria-pressed={st.s.beatOn} onClick={() => st.set({ beatOn: !st.s.beatOn })}>
            Drums
          </button>
          <button className="chip" style={{ fontSize: 11, padding: '2px 7px' }} onClick={() => st.switchPart()}>
            Part {st.s.part}
          </button>
        </div>
      </div>

      {!st.rec && (
        <div className="seg fl-start small" role="group" aria-label="How recording starts">
          <button aria-pressed={st.s.start === 'play'} data-testid="fl-start-play" onClick={() => st.set({ start: 'play' })}>When I play</button>
          <button aria-pressed={st.s.start === 'count'} onClick={() => st.set({ start: 'count' })}>Count-in bar</button>
          <button aria-pressed={st.s.start === 'free'} onClick={() => st.set({ start: 'free' })}>Free</button>
        </div>
      )}

      {st.note && <p className="small fl-note" role="status" data-testid="fl-note">{st.note}</p>}

      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <button className="btn sm ghost" style={{ fontSize: 11 }} onClick={() => openFloatingCard('drumkit')}>🥁 Drums</button>
        <button className="btn sm ghost" style={{ fontSize: 11 }} onClick={() => openFloatingCard('synthkeys')}>🎹 Synths</button>
        <button className="btn sm ghost" style={{ fontSize: 11, flex: 1 }} onClick={() => { if (!pinned) onClose(); openJam('loop') }}>
          Full Looper ↗
        </button>
      </div>
    </div>
  )
}
