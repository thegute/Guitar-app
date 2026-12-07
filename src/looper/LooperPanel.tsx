// Jam → Looper: four tracks on the beat maker's clock. One big round button per track does everything
// (record → close the loop → overdub → stop adding); every press lands on the next bar line, shown as ARMED.
// Each track has its waveform with a playhead, a ring that goes round with its loop, volume, pan, mute, solo,
// undo / redo / clear, and extras (backwards, half speed, the bass octave, the lead dipping the others, chop onto pads,
// make it a tab). Part A / B switches the beat and every loop together on the next bar. A footswitch drives it all.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { audio } from '../audio/engine'
import { haptic } from '../audio/tapFeel'
import { usePedals, type PedalAction } from '../controls/pedals'
import { Ico } from '../components/Icon'
import { Win, WinArea } from '../components/Win'
import { Fretboard, type Mark } from '../components/Fretboard'
import { useInstrument } from '../instrument'
import { BeatLight } from '../studio/BeatLight'
import { BarLights } from './BarLights'
import { FxPad } from '../studio/FxPad'
import { MicFxPicker } from '../studio/MicFxPicker'
import { TimingCheck } from './TimingCheck'
import { InputPicker } from '../components/InputPicker'
import { CARDS, openFloatingCard, toggleCard, useShownCards } from '../float/bus'
import { beatInPart, type PartId } from '../studio/beat'
import { beatChords } from '../studio/practice'
import { openJam } from '../nav'
import { lengths, type TriggerSensitivity } from './logic'
import { LOOPER_FX_KEY, ROLES, station, type JamSceneId, type LenChoice, type LoopPart, type LoopStation, type Role } from './station'
import { useScreenCommands, useScreenInfo } from '../assistant/screen'
import { looperCommand } from './commands'
import { chopToPads, resampleToPad, resampleToTrack, saveMix, toScanner } from './bridges'
import { recallLast } from './recall'
import { TrackFxDrawer } from './TrackFxDrawer'
import { JamSoloPanel } from './JamSoloPanel'
import { MyLoopsDrawer } from './MyLoopsDrawer'
import { GuidedLoopCoach } from './GuidedLoopCoach'
import { activeLoopDrill, setActiveLoopDrill } from './loopDrills'

/** The looper, re-rendering when it changes. */
export function useStation(): LoopStation {
  const st = station()
  useSyncExternalStore(f => st.on(f), () => st.version)
  return st
}

type TrackState = 'empty' | 'armed' | 'rec' | 'closing' | 'working' | 'dub' | 'dubArmed' | 'loop'
export function trackState(st: LoopStation, i: number): TrackState {
  const r = st.rec
  if (r && r.track === i && r.part === st.s.part) {
    if (r.status === 'working') return 'working'
    if (r.kind === 'dub') return r.status === 'armed' ? 'dubArmed' : 'dub'
    return r.status === 'armed' ? 'armed' : r.status === 'closing' ? 'closing' : 'rec'
  }
  return st.loopOf(i) ? 'loop' : 'empty'
}
const BUTTON: Record<TrackState, string> = {
  empty: 'Record', armed: 'Starting…', rec: 'Close loop', closing: 'Closing…', working: 'Saving…', dub: 'Stop adding', dubArmed: 'Starting…', loop: 'Overdub',
}

const SCENES: { id: JamSceneId; label: string }[] = [
  { id: 'full', label: 'Full Band' },
  { id: 'rhythmBass', label: 'Rhythm + Bass' },
  { id: 'guitarOnly', label: 'Guitar Only' },
  { id: 'breakdown', label: 'Breakdown' },
  { id: 'solo', label: 'Solo' },
]

const SPEEDS = [0.5, 0.65, 0.75, 0.85, 1, 1.15]

export function LooperPanel() {
  const st = useStation()
  const inst = useInstrument()
  const t = st.transport
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [confirmAll, setConfirmAll] = useState(false)
  const [showMyLoops, setShowMyLoops] = useState(false)
  const meterRef = useRef<HTMLDivElement>(null)

  // Live input level meter bar
  useEffect(() => {
    let raf = 0
    const loop = () => {
      if (meterRef.current) {
        const lv = Math.min(1, st.inputLevel() * 3.2)
        meterRef.current.style.width = `${Math.round(lv * 100)}%`
        meterRef.current.style.background = lv > 0.85 ? '#ef4444' : lv > 0.4 ? '#22c55e' : '#38bdf8'
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [st])

  // the helper sees the looper and takes commands ("record track 2", "chorus", "stop")
  const cmd = useCallback((q: string) => looperCommand(st, q), [st])
  useScreenCommands('looper', cmd)
  useScreenInfo('looper', {
    label: `Looper: ${[0, 1, 2, 3].filter(i => st.loopOf(i)).length} of 4 tracks, part ${st.s.part}`,
    summary: `In Jam → Loop myself (4-track looper on the beat "${t.beat.name}", ${Math.round(t.beat.bpm)} BPM, ${t.beat.bars} bar beat, ${st.playing ? 'playing' : 'stopped'}, part ${st.s.part}). Tracks: ${st.s.tracks.map((tr, i) => `${i + 1} ${ROLES.find(r => r.role === tr.role)?.label}: ${st.lengthOf(i) ? `${st.lengthOf(i)} bars, ${tr.parts[st.s.part]?.takes.length} take(s)${tr.mute ? ', muted' : ''}` : 'empty'}`).join('; ')}. The person can say "record track 2", "overdub", "stop", "undo", "chorus", "mute track 1".`,
  })
  // the mic stays open while the looper is on screen (if it's already allowed), so a press a hair late still starts on the beat
  useEffect(() => {
    let alive = true
    void (navigator.permissions?.query({ name: 'microphone' as PermissionName }).then(p => { if (alive && p.state === 'granted') void st.warmInput() }).catch(() => undefined))
    return () => { alive = false; st.releaseInput() }
  }, [st])

  // footswitch: A record/close/overdub · B stop (hold: clear the track) · C undo (hold: redo) · D part A/B (hold: the effect)
  const down = useRef(new Map<PedalAction, number>())
  const fxHold = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fxOn = useRef(false)
  const HOLD = 550
  usePedals({
    startStop: () => void st.press(),
    record: () => void st.press(),
    restart: () => { down.current.set('restart', performance.now()) },
    loopBar: () => { down.current.set('loopBar', performance.now()) },
    hearIt: () => {
      down.current.set('hearIt', performance.now())
      fxHold.current = setTimeout(() => { fxOn.current = true; haptic('medium'); t.fx.engage('stutter', 0.5, 0.6) }, HOLD)
    },
    up: a => {
      const t0 = down.current.get(a)
      down.current.delete(a)
      if (t0 === undefined) return
      const held = performance.now() - t0 >= HOLD
      if (a === 'restart') { if (held) st.clear(); else st.stop() }
      if (a === 'loopBar') { if (held) st.redo(); else st.undo() }
      if (a === 'hearIt') {
        if (fxHold.current) clearTimeout(fxHold.current)
        if (fxOn.current) { fxOn.current = false; t.fx.release() } else st.switchPart()
      }
    },
  })

  const run = async (label: string, f: (onWait: (s: number) => void) => Promise<string>) => {
    if (busy) return
    setBusy(label); setMsg('')
    try { setMsg(await f(s => setBusy(`${label} (${Math.ceil(s)} s)`))) } catch (e) { setMsg(e instanceof Error ? e.message : 'It stopped.') }
    setBusy(null)
  }
  const bpm = t.beat.bpm
  const setBpm = (v: number) => {
    const b = Math.max(40, Math.min(240, Math.round(v)))
    st.s.baseBpm = b
    st.s.speed = 1
    st.useBeat({ ...t.beat, bpm: b })
  }
  const empty = !st.hasAudio()
  const curSpeed = st.s.speed ?? 1

  return (
    <div className="stack looper-page" style={{ gap: 10 }} data-testid="looper">
      {/* Interactive Guided Looping Course Coach (shows when launched from a lesson or "Guided Coach" button) */}
      <GuidedLoopCoach st={st} onMsg={setMsg} />

      {/* My Saved Loops & WAV Export Drawer */}
      {showMyLoops && <MyLoopsDrawer st={st} onMsg={setMsg} onClose={() => setShowMyLoops(false)} />}

      <WinArea area="looper" defaultHidden={['lp-fx']}>
        <Win id="lp-tracks" title="4-track looper & jam rig" className="panel" bodyClass="stack" bodyStyle={{ gap: 10 }}
          hint="Tap a track's round button to record. Press it again where the loop should end, and tap ✂ Trim to snip any dead ending. Open 🥁 Drum Kit, 🎹 Synths & Strings, or 🎛 FX on any track!">
          {/* Top Transport + Quick Launchers + Floating Cards Menu */}
          <div className="lp-top" data-tour="looper-top">
            <button className={`btn primary lp-play${st.playing ? ' on' : ''}`} onClick={() => (st.playing ? st.stop() : st.start(0))} aria-label={st.playing ? (st.stopAt ? 'Stop now' : 'Stop at the end of the bar') : 'Play'} data-testid="lp-play">
              {st.playing ? <Ico n="stop" fill /> : <Ico n="play" fill />}
            </button>
            <button className="btn sm ghost" disabled={!st.playing} onClick={() => st.fadeOut(2)} title="Smooth 2-bar studio fade-out" data-testid="lp-fade-2">
              Fade 2b
            </button>
            <button className="btn sm ghost" disabled={!st.playing} onClick={() => st.fadeOut(4)} title="Smooth 4-bar studio fade-out" data-testid="lp-fade-4">
              Fade 4b
            </button>
            <BeatLight t={t} playing={st.playing} big />
            <BarLights t={t} playing={st.playing} recording={!!st.rec && st.rec.status === 'rec'} />
            <span className="lp-tempo" role="group" aria-label="Tempo">
              <button className="btn sm ghost" onClick={() => setBpm(bpm - 1)} aria-label="Slower"><Ico n="minus" /></button>
              <b className="tabular" data-testid="lp-bpm">{Math.round(bpm)}</b><span className="small muted">BPM</span>
              <button className="btn sm ghost" onClick={() => setBpm(bpm + 1)} aria-label="Faster"><Ico n="plus" /></button>
            </span>
            <span className="seg lp-parts" role="group" aria-label="Part">
              {(['A', 'B'] as LoopPart[]).map(p => (
                <button key={p} aria-pressed={st.s.part === p} className={st.partAt?.part === p ? 'armed' : ''} onClick={() => st.switchPart(p)} data-testid={`lp-part-${p}`}>
                  {p}<span className="small"> {p === 'A' ? 'verse' : 'chorus'}</span>
                </button>
              ))}
            </span>
            <button
              className="btn sm ghost"
              disabled={empty}
              onClick={() => setMsg(st.copyPart(st.s.part, st.s.part === 'A' ? 'B' : 'A'))}
              title="Clone all loops & drums to the other part so building a Chorus takes 1 tap"
              data-testid="lp-copy-part"
            >
              Copy {st.s.part}→{st.s.part === 'A' ? 'B' : 'A'}
            </button>
            <InputPicker />
            {/* Live Input Signal Meter */}
            <div title="Live mic/guitar input level" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span className="small muted" style={{ fontSize: 10 }}>In</span>
              <div style={{ width: 46, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                <div ref={meterRef} style={{ width: '0%', height: '100%', background: '#38bdf8', transition: 'width 40ms linear' }} />
              </div>
            </div>
            <label className="lp-toggle"><input type="checkbox" checked={st.s.beatOn} onChange={e => st.set({ beatOn: e.target.checked })} /> Beat</label>
            <label className="lp-toggle"><input type="checkbox" checked={st.s.click} onChange={e => st.set({ click: e.target.checked })} /> Click</label>
          </div>

          {/* One-Stop-Shop Quick Studio Strip: Drum Kit, Synths/Strings, Auto-Bass, Dashcam, My Loops, Guided Coach & Float Picker */}
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }} data-tour="looper-tools">
            <button className="btn sm primary" onClick={() => openFloatingCard('drumkit', 'loop')} data-testid="lp-open-drumkit">
              🥁 Drum Kit & AI Beat
            </button>
            <button className="btn sm primary" onClick={() => openFloatingCard('synthkeys', 'loop')} data-testid="lp-open-synthkeys">
              🎹 Synths, Piano & Strings
            </button>
            <button className="btn sm" onClick={() => setMsg(st.addAutoBass())} data-testid="lp-auto-bass" title="Generate a punchy bassline locked to your riff's chords">
              🎸 Auto-Bass
            </button>
            <button className="btn sm" onClick={() => setMsg(st.beatFollowsLoop())} data-testid="lp-follow-beat" title="A beat whose kick lands where you dig in on your loop">
              Beat follows my loop
            </button>
            {st.beforeFollow && <button className="btn sm" onClick={() => setMsg(st.putBeatBack())} data-testid="lp-follow-undo">Put my beat back</button>}
            <button className="btn sm" onClick={() => void st.keepDashcam(4, 3).then(setMsg)} data-testid="lp-dashcam" title="Save the last 4 bars you just soloed onto Track 4!">
              🎬 Keep Last 4 Bars
            </button>
            <button className="btn sm" onClick={() => void recallLast('pad').then(setMsg)} data-testid="lp-recall-pad" title="The last 30 seconds you played (the quiet trimmed off) onto a free pad">
              Last 30 s onto a pad
            </button>
            <button className="btn sm" onClick={() => void recallLast('recordings').then(setMsg)} data-testid="lp-recall-keep" title="The last 30 seconds you played into My recordings">
              Last 30 s to My recordings
            </button>
            <button className={`btn sm${showMyLoops ? ' primary' : ''}`} onClick={() => setShowMyLoops(s => !s)} data-testid="lp-my-loops">
              💾 My Loops
            </button>
            <button
              className={`btn sm${activeLoopDrill() ? ' primary' : ' ghost'}`}
              onClick={() => setActiveLoopDrill(activeLoopDrill() ? null : 'lp-d1')}
              data-testid="lp-guided-coach-btn"
              title="Open step-by-step Looping Coach (works with guitar OR away-from-guitar practice clips!)"
            >
              🎓 Loop Coach
            </button>
            <LoopFloatMenu />
          </div>

          {/* Whole-Mix Speed Bar + Loop vs Beat Volume Balance + Auto-Mix */}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', padding: '6px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)' }}>
            <span className="small muted" style={{ fontWeight: 600 }}>Speed:</span>
            <div className="seg small" role="group" aria-label="Whole-mix speed">
              {SPEEDS.map(r => (
                <button
                  key={r}
                  aria-pressed={Math.abs(curSpeed - r) < 0.03}
                  onClick={() => st.setSpeed(r)}
                  data-testid={`lp-speed-${Math.round(r * 100)}`}
                >
                  {Math.round(r * 100)}%
                </button>
              ))}
            </div>
            <label className="row small" style={{ gap: 5, alignItems: 'center', minWidth: 130, flex: '1 1 130px' }}>
              <span className="muted">Loops</span>
              <input
                type="range"
                min={0.2}
                max={2.2}
                step={0.05}
                value={st.s.loopVol ?? 1.25}
                onChange={e => st.set({ loopVol: Number(e.target.value) })}
                style={{ flex: 1 }}
                aria-label="Master loop volume"
                data-testid="lp-master-vol"
              />
              <span>{Math.round((st.s.loopVol ?? 1.25) * 100)}%</span>
            </label>
            <label className="row small" style={{ gap: 5, alignItems: 'center', minWidth: 120, flex: '1 1 120px' }}>
              <span className="muted">Beat</span>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={st.s.beatVol ?? 0.85}
                onChange={e => st.set({ beatVol: Number(e.target.value) })}
                style={{ flex: 1 }}
                aria-label="Beat backing volume"
              />
              <span>{Math.round((st.s.beatVol ?? 0.85) * 100)}%</span>
            </label>
            <button className="btn sm ghost" onClick={() => st.autoMix()} data-testid="lp-auto-mix">
              ✨ Auto-Mix
            </button>
          </div>

          {/* Live Jam Scenes Strip */}
          <div className="row" style={{ gap: 5, flexWrap: 'wrap', alignItems: 'center' }} data-tour="looper-scenes">
            <span className="small muted" style={{ fontWeight: 600 }}>Scenes:</span>
            {SCENES.map(sc => (
              <button
                key={sc.id}
                className={`chip${st.s.scene === sc.id ? ' on' : ''}`}
                style={{ fontSize: 11, padding: '3px 8px' }}
                onClick={() => st.applyScene(sc.id)}
                data-testid={`lp-scene-${sc.id}`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          {(st.note || st.rec) && <p className={`small lp-note${st.rec?.status === 'armed' ? ' armed' : st.rec ? ' rec' : ''}`} role="status" data-testid="lp-note">{st.note}</p>}

          {!st.rec && (
            <div className="lp-start small" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span>Start with</span>
              <span className="seg" role="group" aria-label="How recording starts">
                <button aria-pressed={st.s.start === 'play'} onClick={() => st.set({ start: 'play' })} data-testid="lp-play-start">When I play</button>
                <button aria-pressed={st.s.start === 'count'} onClick={() => st.set({ start: 'count' })}>Count-in bar</button>
                <button aria-pressed={st.s.start === 'free'} onClick={() => st.set({ start: 'free' })} data-testid="lp-free">Free tempo</button>
              </span>
              {st.s.start === 'play' && (
                <span className="row" style={{ gap: 4, alignItems: 'center' }}>
                  <span className="muted">Trigger:</span>
                  <span className="seg" role="group" aria-label="Auto-start trigger sensitivity">
                    {(['light', 'normal', 'firm'] as TriggerSensitivity[]).map(lv => (
                      <button
                        key={lv}
                        aria-pressed={(st.s.sens ?? 'normal') === lv}
                        onClick={() => st.set({ sens: lv })}
                        data-testid={`lp-sens-${lv}`}
                      >
                        {lv === 'light' ? 'Light' : lv === 'firm' ? 'Firm' : 'Normal'}
                      </button>
                    ))}
                  </span>
                </span>
              )}
            </div>
          )}

          <div className="lp-tracks" data-tour="looper-tracks">
            {[0, 1, 2, 3].map(i => <TrackCard key={i} st={st} i={i} onMsg={setMsg} busy={busy} setBusy={setBusy} />)}
          </div>
          {msg && <p className="small" role="status" style={{ margin: 0 }}>{msg}</p>}
        </Win>

        {/* Smart Key & Style Recognition + Pentatonic Neck + Famous Suggested Licks + Floating 3D Hand Follow */}
        <Win id="lp-solo" title="Smart Key, Licks & 3D Hand Jam Guide" className="panel" bodyClass="stack" bodyStyle={{ gap: 8 }}
          hint="Detects your loop's key & style, lights up the matching Pentatonic neck, and suggests legendary guitarist licks that step in sync on the Floating 3D Ghost Hand (muted by default!).">
          <JamSoloPanel st={st} tuning={inst.midis} onMsg={setMsg} />
        </Win>

        <Win id="lp-neck" title="Beat Chords on the Neck" className="panel" bodyClass="stack" bodyStyle={{ gap: 6 }}
          hint="The chords of the beat, bar by bar, follow the loop: gold notes are the chord's notes (land on these), the cyan ring is the next chord's 3rd just before it changes.">
          <NowNeck st={st} tuning={inst.midis} />
        </Win>

        <Win id="lp-fx" title="Live Performance XY FX Pad (Master)" className="panel" bodyClass="stack" bodyStyle={{ gap: 8 }}>
          <p className="small muted" style={{ margin: 0 }}>
            Live DJ/performance XY pad over the whole mix! For permanent stackable pedals on an individual loop track (Overdrive, Chorus, Dotted-8th Delay, Shimmer, Auto-Wah…), tap <b>🎛 FX</b> right on any track card above.
          </p>
          <FxPad t={t} playing={st.playing} play={c => st.start(c ?? 0)} />
        </Win>

        <Win id="lp-mix" title="Resample, Save & Export" className="panel" bodyClass="stack" bodyStyle={{ gap: 8 }}>
          <p className="small muted" style={{ margin: 0 }}>Records what you hear (the beat, every loop and the effects) for one time round the longest loop, starting on the next bar — or export a stereo WAV mix immediately.</p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn primary" onClick={() => setShowMyLoops(true)} data-testid="lp-open-saved">💾 Save / Load My Loops</button>
            <button className="btn" disabled={empty} onClick={() => void st.exportFullMixWav().then(setMsg)} data-testid="lp-export-wav">⬇ Export WAV Mix</button>
            <button className="btn" disabled={empty} onClick={() => void st.exportStems().then(setMsg)} data-testid="lp-export-stems" title="Each track as its own WAV file, all the same length">Export each track</button>
            <button className="btn" disabled={!!busy} onClick={() => void run('Resampling', resampleToPad)} data-testid="lp-resample-pad"><Ico n="disc" /> Onto a pad</button>
            <button className="btn" disabled={!!busy} onClick={() => void run('Resampling', resampleToTrack)} data-testid="lp-resample-track"><Ico n="layers" /> Onto an empty track</button>
            <button className="btn" disabled={!!busy} onClick={() => void run('Saving', saveMix)} data-testid="lp-save"><Ico n="save" /> Save to My recordings</button>
          </div>
          {busy && <p className="small" role="status" style={{ margin: 0 }}>{busy}…</p>}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {!confirmAll ? <button className="btn ghost sm" disabled={empty} onClick={() => setConfirmAll(true)}><Ico n="trash" /> Clear everything</button> : (
              <>
                <span className="small">Every track in both parts goes. Sure?</span>
                <button className="btn sm" onClick={() => { void st.clearAll(); setConfirmAll(false) }} data-testid="lp-clear-all">Yes, clear it all</button>
                <button className="btn sm ghost" onClick={() => setConfirmAll(false)}>Keep them</button>
              </>
            )}
          </div>
        </Win>

        <Win id="lp-set" title="Settings and footswitch" className="panel" bodyClass="stack" bodyStyle={{ gap: 8 }}>
          <TimingCheck />
          <MicFxPicker storeKey={LOOPER_FX_KEY} label="Effect on what you record" />
          <label className="ex-check"><input type="checkbox" checked={st.s.align} onChange={e => st.set({ align: e.target.checked })} /> Auto-align: nudge a new loop onto the beat (up to 90 ms)</label>
          <label className="ex-check"><input type="checkbox" checked={st.s.advance} onChange={e => st.set({ advance: e.target.checked })} /> After a new loop, the footswitch moves to the next empty track</label>
          <div className="lp-pedals small">
            <b>Footswitch (4 buttons, or a page turner's two — including M-VAVE Chocolate):</b>
            <ul className="plain">
              <li><b>A</b> (right): record, close the loop, overdub, stop adding, on the selected track</li>
              <li><b>B</b> (left): stop at the end of the bar (press twice: now). Hold: clear the selected track</li>
              <li><b>C</b>: undo the last take. Hold: redo it</li>
              <li><b>D</b>: switch part A / B on the next bar. Hold: stutter effect while held</li>
            </ul>
            <span className="muted">Teach KGuitar your pedal's buttons in Settings → Sound → Hands-free. Wear headphones (or plug in your amp) so the mic only hears your guitar, not the loops.</span>
          </div>
        </Win>
      </WinArea>
    </div>
  )
}

function TrackCard({ st, i, onMsg, busy, setBusy }: { st: LoopStation; i: number; onMsg: (m: string) => void; busy: string | null; setBusy: (b: string | null) => void }) {
  const tr = st.s.tracks[i]
  const state = trackState(st, i)
  const role = ROLES.find(r => r.role === tr.role)!
  const [more, setMore] = useState(false)
  const [fxOpen, setFxOpen] = useState(false)
  const len = st.lengthOf(i)
  const sel = st.s.sel === i
  const has = state === 'loop' || state === 'dub' || state === 'dubArmed'
  const activeFxCount = (tr.fx ?? []).filter(s => s.on).length + (tr.convertInst ? 1 : 0)
  const ring = useRef<SVGCircleElement>(null)
  const head = useRef<HTMLDivElement>(null)
  // the ring and the playhead follow the audio clock
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const p = st.progress(i)
      if (ring.current) ring.current.style.strokeDashoffset = String(p === null ? 100 : 100 - p * 100)
      if (head.current) { head.current.style.opacity = p === null ? '0' : '1'; head.current.style.left = `${(p ?? 0) * 100}%` }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [st, i])
  const lenItems: { id: LenChoice; label: string }[] = [{ id: 'auto', label: 'Auto' }, ...lengths(st.base).map(b => ({ id: b, label: `${b} bar${b > 1 ? 's' : ''}` }))]
  const chop = async (how: 'hits' | 'beats') => { setBusy('Chopping'); onMsg(await chopToPads(i, how)); setBusy(null) }
  return (
    <section className={`lp-track r-${tr.role} s-${state}${sel ? ' sel' : ''}${tr.mute ? ' muted' : ''}`} data-testid={`lp-track-${i}`} aria-label={`Track ${i + 1}: ${role.label}`}
      onPointerDown={() => { if (!sel) st.select(i) }}>
      <header className="lp-th">
        <span className="lp-num" aria-hidden>{i + 1}</span>
        <b>{role.label}{tr.convertInst ? ` → ${tr.convertInst}` : ''}</b>
        <span className="small muted lp-len">{len ? `${len} bar${len > 1 ? 's' : ''}` : 'empty'}{tr.parts[st.s.part]?.takes.length && tr.parts[st.s.part]!.takes.length > 1 ? ` · ${tr.parts[st.s.part]!.takes.length} takes` : ''}</span>
        <button className="btn sm ghost lp-ms" aria-pressed={tr.mute} onClick={() => st.setTrack(i, { mute: !tr.mute })} aria-label={`Mute track ${i + 1}`}>M</button>
        <button className="btn sm ghost lp-ms" aria-pressed={tr.solo} onClick={() => st.setTrack(i, { solo: !tr.solo })} aria-label={`Solo track ${i + 1}`}>S</button>
      </header>
      <div className="lp-body">
        <button className="lp-rec" onClick={() => void st.press(i)} disabled={state === 'working' || (!!st.rec && st.rec.track !== i)} data-testid={`lp-rec-${i}`} aria-label={`${BUTTON[state]}, track ${i + 1}`}>
          <svg viewBox="0 0 40 40" aria-hidden>
            <circle className="lp-ring-bg" cx="20" cy="20" r="17" pathLength={100} />
            <circle className="lp-ring" ref={ring} cx="20" cy="20" r="17" pathLength={100} strokeDasharray="100" strokeDashoffset="100" />
          </svg>
          <span className="lp-dot" />
          <span className="lp-lab">{BUTTON[state]}</span>
        </button>
        <div className="lp-wave-wrap">
          <Wave peaks={st.peaksOf(i)} />
          <div className="lp-head" ref={head} aria-hidden />
          {!has && state === 'empty' && <span className="lp-hint small muted">{role.hint}</span>}
        </div>
      </div>
      {state === 'empty' && (
        <div className="seg lp-lens" role="group" aria-label="Loop length">
          {lenItems.map(it => <button key={String(it.id)} aria-pressed={tr.lenChoice === it.id} onClick={() => st.setTrack(i, { lenChoice: it.id })}>{it.label}</button>)}
        </div>
      )}
      <div className="lp-faders">
        <label className="lp-fader small"><span>Vol</span><input type="range" min={0} max={2.5} step={0.05} value={tr.vol} onChange={e => st.setTrack(i, { vol: Number(e.target.value) })} aria-label={`Track ${i + 1} volume`} /></label>
        <label className="lp-fader small"><span>L</span><input type="range" min={-1} max={1} step={0.05} value={tr.pan} onChange={e => st.setTrack(i, { pan: Number(e.target.value) })} onDoubleClick={() => st.setTrack(i, { pan: 0 })} aria-label={`Track ${i + 1} pan`} /><span>R</span></label>
      </div>
      <div className="lp-actions" style={{ flexWrap: 'wrap' }}>
        <button className="btn sm ghost" onClick={() => st.undo(i)} disabled={!has && !(st.rec?.track === i)} aria-label={`Undo track ${i + 1}`}><Ico n="undo" /> Undo</button>
        <button className="btn sm ghost" onClick={() => st.redo(i)} disabled={!st.canRedo(i)} aria-label={`Redo track ${i + 1}`}><Ico n="redo" /></button>
        <button className="btn sm ghost" onClick={() => st.clear(i)} disabled={!has} aria-label={`Clear track ${i + 1}`}><Ico n="trash" /></button>
        {has && (
          <button
            className="btn sm"
            onClick={() => onMsg(st.smartTrimTail(i))}
            title="Snip trailing dead space / fix awkward gap at the end of the loop"
            data-testid={`lp-quick-trim-${i}`}
          >
            ✂ Trim
          </button>
        )}
        <button
          className={`btn sm ${fxOpen || activeFxCount > 0 ? 'primary' : 'ghost'}`}
          onClick={() => setFxOpen(o => !o)}
          aria-expanded={fxOpen}
          data-testid={`lp-fx-btn-${i}`}
          data-tour={i === 0 ? 'looper-fx' : undefined}
        >
          🎛 FX{activeFxCount > 0 ? ` (${activeFxCount})` : ''}
        </button>
        <span className="lp-sp" />
        <button className="btn sm ghost" aria-expanded={more} onClick={() => setMore(!more)} data-testid={`lp-more-${i}`}>More <Ico n="more" /></button>
      </div>
      {fxOpen && <TrackFxDrawer st={st} i={i} has={has} onMsg={onMsg} onClose={() => setFxOpen(false)} />}
      {more && (
        <div className="lp-more stack" style={{ gap: 6 }}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button className="chip" aria-pressed={tr.rev} onClick={() => st.setTrack(i, { rev: !tr.rev })}>Backwards</button>
            <button className="chip" aria-pressed={tr.half} onClick={() => st.setTrack(i, { half: !tr.half })} title="Half the speed, same pitch: twice as long">Half speed</button>
            {tr.role === 'bass' && <button className="chip" aria-pressed={!!tr.smart && st.hasSmartBass(i)} disabled={!has || !!busy} data-testid="lp-smartbass"
              title="The notes you played, played by a real recorded bass (your take stays: tap again to hear it)"
              onClick={() => { if (tr.smart && st.hasSmartBass(i)) { st.setTrack(i, { smart: false }); return } if (st.hasSmartBass(i)) { st.setTrack(i, { smart: true }); return } setBusy('Listening to your bass line'); void st.makeSmartBass(i).then(m => { onMsg(m); setBusy(null) }).catch(() => { onMsg("Couldn't hear the notes this time."); setBusy(null) }) }}>Real bass</button>}
            {tr.role === 'bass' && <button className="chip" aria-pressed={tr.octave} onClick={() => st.setTrack(i, { octave: !tr.octave })} data-testid="lp-octave">Bass octave (−12)</button>}
            {tr.role === 'lead' && <button className="chip" aria-pressed={tr.duck} onClick={() => st.setTrack(i, { duck: !tr.duck })} data-testid="lp-duck">Others dip while it plays</button>}
          </div>
          <div className="row small" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="chip" aria-pressed={tr.tone !== false} onClick={() => st.setTrack(i, { tone: tr.tone === false })} title="Each part gets its own space: rhythm a little back and less boomy, lead forward, bass without the fizz" data-testid={`lp-tone-${i}`}>{role.label} tone</button>
            <label className="lp-fader small" style={{ flex: 1, minWidth: 140 }}><span>Room</span><input type="range" min={0} max={0.6} step={0.02} value={tr.room ?? ({ rhythm: 0.1, embellish: 0.22, bass: 0, lead: 0.2 } as Record<Role, number>)[tr.role]} onChange={e => st.setTrack(i, { room: Number(e.target.value) })} aria-label={`Track ${i + 1} room`} /></label>
          </div>
          <label className="row small" style={{ gap: 6, alignItems: 'center' }}>Role
            <select className="select sm" value={tr.role} onChange={e => { const r = e.target.value as Role; st.setTrack(i, { role: r, octave: r === 'bass', duck: r === 'lead' }) }}>
              {ROLES.map(r => <option key={r.role} value={r.role}>{r.label}</option>)}
            </select>
          </label>
          {has && <TrimEditor st={st} i={i} onMsg={onMsg} />}
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button className="btn sm" disabled={!has || !!busy} onClick={() => void chop('hits')} data-testid={`lp-chop-${i}`}><Ico n="scissors" /> Chop onto pads: at each note</button>
            <button className="btn sm" disabled={!has || !!busy} onClick={() => void chop('beats')}><Ico n="scissors" /> on the beat</button>
            <button className="btn sm" disabled={!has} onClick={() => { if (!toScanner(i)) onMsg('Record something first.') }} data-testid={`lp-tab-${i}`}><Ico n="scan" /> Make it a tab</button>
          </div>
        </div>
      )}
    </section>
  )
}

/** Cut the dead space and move the start: the whole recording with the part that loops lit up, a handle at each end.
 *  The length always stays whole beats (or bars) so the loop keeps time with the beat and the other tracks. */
function TrimEditor({ st, i, onMsg }: { st: LoopStation; i: number; onMsg: (m: string) => void }) {
  const v = st.trimView(i)
  const [snap, setSnap] = useState<'bar' | 'beat' | 'free'>('bar')
  const box = useRef<SVGSVGElement>(null)
  const drag = useRef<{ which: 'start' | 'end' | 'move'; x0: number; start: number; len: number } | null>(null)
  const [live, setLive] = useState<{ start: number; len: number } | null>(null)
  if (!v) return null
  const W = 1000
  const span = Math.max(v.fullSec, v.start + v.lenSec)
  const cur = live ?? { start: v.start, len: v.lenSec }
  const xOf = (sec: number) => (sec / span) * W
  const beat = v.barSec / 4
  const snapStart = (sec: number) => Math.max(0, snap === 'free' ? sec : Math.round(sec / (snap === 'bar' ? v.barSec : beat)) * (snap === 'bar' ? v.barSec : beat))
  const snapLen = (sec: number) => Math.max(beat, Math.round(sec / (snap === 'bar' ? v.barSec : beat)) * (snap === 'bar' ? v.barSec : beat))
  const secAt = (clientX: number) => { const r = box.current!.getBoundingClientRect(); return ((clientX - r.left) / r.width) * span }
  const down = (which: 'start' | 'end' | 'move') => (e: React.PointerEvent) => {
    e.stopPropagation(); (e.target as Element).setPointerCapture?.(e.pointerId)
    drag.current = { which, x0: secAt(e.clientX), start: cur.start, len: cur.len }
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = secAt(e.clientX) - d.x0
    if (d.which === 'start') { const s0 = Math.min(snapStart(d.start + dx), d.start + d.len - beat); setLive({ start: s0, len: d.len - (s0 - d.start) }) }
    else if (d.which === 'end') setLive({ start: d.start, len: d.len + dx })
    else setLive({ start: snapStart(d.start + dx), len: d.len })
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d || !live) return
    const len = snapLen(live.len)
    st.setTrim(i, live.start, len / v.barSec)
    setLive(null)
  }
  const bars = cur.len / v.barSec
  const label = Number.isInteger(Math.round(bars * 4) / 4) ? `${Math.round(bars * 4) / 4} bar${bars > 1 ? 's' : ''}` : `${Math.round(bars * 4)} beats`
  return (
    <div className="lp-trim stack" style={{ gap: 6 }} data-testid={`lp-trim-${i}`}>
      <div className="row small" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <b>Trim</b><span className="muted">{label}{cur.start > 0.004 ? ` · starts ${Math.round(cur.start * 1000)} ms in` : ''}</span>
        <span className="lp-sp" />
        <div className="seg sm" role="group" aria-label="Snap the ends to">
          {(['bar', 'beat', 'free'] as const).map(k => <button key={k} aria-pressed={snap === k} onClick={() => setSnap(k)}>{k === 'bar' ? 'Bars' : k === 'beat' ? 'Beats' : 'Free start'}</button>)}
        </div>
      </div>
      <svg ref={box} className="lp-trim-wave" viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label="The recording, with the part that loops lit up">
        {Array.from({ length: Math.ceil(span / beat) + 1 }, (_, k) => <line key={k} x1={xOf(k * beat)} x2={xOf(k * beat)} y1={0} y2={100} className={k % 4 === 0 ? 'bar' : 'beat'} />)}
        {Array.from(v.peaks, (p, k) => { const x = (k / v.peaks.length) * xOf(v.fullSec); return <rect key={k} x={x} width={Math.max(1, xOf(v.fullSec) / v.peaks.length - 0.6)} y={50 - p * 46} height={Math.max(1.5, p * 92)} className="pk" /> })}
        <rect className="lp-trim-sel" x={xOf(cur.start)} width={Math.max(2, xOf(cur.len))} y={0} height={100} onPointerDown={down('move')} />
        <rect className="lp-trim-h" x={Math.max(0, Math.min(W - 40, xOf(cur.start) - 20))} width={40} y={0} height={100} onPointerDown={down('start')} data-testid={`lp-trim-start-${i}`} />
        <rect className="lp-trim-h" x={Math.max(0, Math.min(W - 40, xOf(cur.start + cur.len) - 20))} width={40} y={0} height={100} onPointerDown={down('end')} data-testid={`lp-trim-end-${i}`} />
      </svg>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <button className="btn sm" onClick={() => onMsg(st.autoTrim(i, snap === 'beat' ? 'beat' : 'bar'))} data-testid={`lp-autotrim-${i}`}>Trim the dead space</button>
        <button className="btn sm" onClick={() => onMsg(st.lineUp(i))} data-testid={`lp-lineup-${i}`}>Line it up with the beat</button>
        <button className="btn sm ghost" onClick={() => st.resetTrim(i)} disabled={v.start === 0 && Math.abs(v.lenSec - v.fullSec) < 1e-3}>As recorded</button>
      </div>
    </div>
  )
}

function Wave({ peaks }: { peaks: Float32Array | null }) {
  if (!peaks) return <div className="lp-wave empty" />
  return (
    <svg className="lp-wave" viewBox={`0 0 ${peaks.length} 100`} preserveAspectRatio="none" aria-hidden>
      {Array.from(peaks, (p, k) => <rect key={k} x={k + 0.15} width={0.7} y={50 - p * 46} height={Math.max(1.5, p * 92)} />)}
    </svg>
  )
}

/** The chord of the bar playing now (from the beat's keys and bass), its notes in gold, the next chord's 3rd coming. */
function NowNeck({ st, tuning }: { st: LoopStation; tuning: number[] }) {
  const t = st.transport
  const part: PartId = (st.s.part as PartId)
  const chords = useMemo(() => beatChords(beatInPart(t.beat, part)), [t.beat, part])
  const [pos, setPos] = useState({ bar: 0, beat: 0 })
  const [emb, setEmb] = useState(() => st.s.tracks[st.s.sel]?.role === 'embellish')
  useEffect(() => {
    let raf = 0, last = ''
    const tick = () => {
      const now = audio().currentTime
      const b = st.playing && now >= t.t0 ? st.barNow(now) : 0
      const bar = Math.floor(b), beat = Math.floor((b - bar) * 4)
      const key = `${bar}.${beat}`
      if (key !== last) { last = key; setPos({ bar, beat }) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [st, t])
  if (!chords.some(Boolean)) return <p className="small muted" style={{ margin: 0 }}>Give the beat some chords (Beat maker → Keyboard, or a style under Start from, or Jam → Loop it) and this neck shows what to play over each bar.</p>
  const n = chords.length
  const idx = ((pos.bar % n) + n) % n
  const now = chords[idx] ?? chords.find(Boolean)!
  const next = chords[(idx + 1) % n]
  const changing = next && next.name !== now.name && pos.beat >= 2
  const third = next ? next.pcs.find(p => (p - next.root + 12) % 12 === 3 || (p - next.root + 12) % 12 === 4) : undefined
  const minor = now.pcs.includes((now.root + 3) % 12)
  // the notes a free finger adds over the chord: 9 (add9 / sus2), 4 (sus4), 6
  const EMB: [number, string][] = [[2, '9'], [5, '4'], [9, minor ? '' : '6']]
  const markFor = (midi: number): Mark | null => {
    const p = midi % 12
    if (changing && third !== undefined && p === third) return { label: '3', role: 'next' }
    if (p === now.root) return { label: 'R', role: 'root' }
    if (now.pcs.includes(p)) return { label: '', role: 'target' }
    if (emb) { const e = EMB.find(([iv, l]) => l && (now.root + iv) % 12 === p); if (e) return { label: e[1], role: 'embel' } }
    return null
  }
  return (
    <>
      <div className="row lp-chords" style={{ gap: 6, flexWrap: 'wrap' }} aria-label="The beat's chords">
        {chords.map((c, k) => <span key={k} className={`chip${k === idx ? ' on' : ''}`} data-chord={c?.name || undefined}>{c?.name ?? '–'}</span>)}
      </div>
      <label className="ex-check small"><input type="checkbox" checked={emb} onChange={e => setEmb(e.target.checked)} data-testid="lp-emb" /> Show the embellishments too (violet: 9, 4 and 6 a free finger can add)</label>
      <Fretboard tuning={tuning} fromFret={0} toFret={12} markFor={markFor} compact zoomId="looper-neck" />
      <span className="small muted">Now: <b>{now.name}</b>{next && next.name !== now.name ? <> → next <b>{next.name}</b></> : null}</span>
    </>
  )
}

/** A slim looper strip for Play, Scales and the beat maker: play/stop, A/B, the four tracks, open the looper. */
export function LooperBar({ always = false }: { always?: boolean }) {
  const st = useStation()
  const edge = useRef<HTMLDivElement>(null)
  if (!always && !st.hasAudio() && !st.rec) return null
  return (
    <div className="looper-bar" ref={edge} data-testid="looper-bar" role="group" aria-label="Looper">
      <BarLights t={st.transport} playing={st.playing} recording={!!st.rec && st.rec.status === 'rec'} edgeRef={edge} />
      <button className={`btn sm${st.playing ? ' on' : ''}`} onClick={() => (st.playing ? st.stop() : st.start(0))} aria-label={st.playing ? 'Stop the looper' : 'Play the looper'}>
        {st.playing ? <Ico n="stop" fill /> : <Ico n="play" fill />}
      </button>
      <BeatLight t={st.transport} playing={st.playing} />
      <button className={`btn sm lb-part${st.partAt ? ' armed' : ''}`} onClick={() => st.switchPart()} aria-label={`Part ${st.s.part}: switch`}>{st.s.part}</button>
      {[0, 1, 2, 3].map(i => {
        const s = trackState(st, i)
        return <button key={i} className={`lb-track s-${s}${st.s.sel === i ? ' sel' : ''}`} onClick={() => void st.press(i)} aria-label={`Track ${i + 1}: ${BUTTON[s]}`} data-testid={`lb-track-${i}`}>{i + 1}</button>
      })}
      <button className="btn sm ghost" onClick={() => openJam('loop')}>Looper</button>
    </div>
  )
}

/** Zero-cycle floating cards menu right inside the Looper (imports only from float/bus). */
function LoopFloatMenu() {
  const [open, setOpen] = useState(false)
  const shown = useShownCards('loop')
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <button className={`btn sm${shown.length ? ' primary' : ' ghost'}`} onClick={() => setOpen(o => !o)} aria-expanded={open} data-testid="lp-float-menu">
        Float Cards{shown.length ? ` (${shown.length})` : ''} ▾
      </button>
      {open && (
        <div
          className="panel stack"
          style={{ position: 'absolute', right: 0, top: '100%', zIndex: 40, minWidth: 230, maxHeight: 280, overflowY: 'auto', padding: 6, gap: 3, marginTop: 4 }}
        >
          {CARDS.filter(c => c.id !== 'looper').map(c => {
            const on = shown.includes(c.id)
            return (
              <button
                key={c.id}
                className={`btn sm ${on ? 'primary' : 'ghost'}`}
                style={{ justifyContent: 'flex-start', textAlign: 'left', fontSize: 12 }}
                onClick={() => {
                  if (on) toggleCard('loop', c.id)
                  else openFloatingCard(c.id, 'loop')
                  setOpen(false)
                }}
              >
                {on ? '✓ ' : '+ '}{c.title}
              </button>
            )
          })}
        </div>
      )}
    </span>
  )
}
