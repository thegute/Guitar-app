// Gear setup: a two-minute walk-through that tunes note detection and timing to your input
// (phone mic for acoustic, or a USB pedal / interface such as the Pocket Master for electric). Saved per input kind.
import { micWhere } from '../audio/input'
import { Ico } from './Icon'
import { useEffect, useRef, useState } from 'react'
import { NoteListener } from '../tabs/follow'
import { InputRecorder, calibrateTiming, type CalibrationMethod } from '../audio/looper'
import { getChoice, listInputs, setChoice, type InputChoice, type InputDevice } from '../audio/input'
import { gateFrom, gear, kindOf, latencyMs, setGear, type InputKind } from '../audio/gear'
import { audio } from '../audio/engine'
import { stringName, useInstrument } from '../instrument'
import { SHARPS } from '../theory/notes'

type Step = 'input' | 'quiet' | 'low' | 'high' | 'timing' | 'done'
const ORDER: Step[] = ['input', 'quiet', 'low', 'high', 'timing', 'done']

export function GearSetup({ onClose }: { onClose: () => void }) {
  const inst = useInstrument()
  const [step, setStep] = useState<Step>('input')
  const [devs, setDevs] = useState<InputDevice[]>([])
  const [choice, setC] = useState<InputChoice>(getChoice())
  const [kind, setKind] = useState<InputKind>('mic')
  const [label, setLabel] = useState('')
  const [level, setLevel] = useState(0)
  const [msg, setMsg] = useState('')
  const [running, setRunning] = useState(false)
  const [noise, setNoise] = useState<number | null>(null)
  const [peak, setPeak] = useState<number | null>(null)
  const [gate, setGateV] = useState<number | null>(null)
  const [heardHigh, setHeardHigh] = useState<string | null>(null)
  const [lat, setLat] = useState<number | null>(null)
  const [spread, setSpread] = useState<number | null>(null)
  const [timingMethod, setTimingMethod] = useState<CalibrationMethod | null>(null)
  const [phaseInfo, setPhaseInfo] = useState<{ phase: 'count-in' | 'click'; index: number; total: number } | null>(null)
  const [loopbackFailed, setLoopbackFailed] = useState(false)
  const listener = useRef<NoteListener | null>(null)
  const rec = useRef<InputRecorder | null>(null)

  const low = inst.midis.reduce((a, m, s) => (m < inst.midis[a] ? s : a), 0)
  const high = inst.midis.reduce((a, m, s) => (m > inst.midis[a] ? s : a), 0)
  const lowName = stringName(inst.midis, low)
  const highName = stringName(inst.midis, high)

  useEffect(() => { void listInputs(true).then(setDevs) }, [])
  useEffect(() => () => { listener.current?.stop(); rec.current?.stop() }, [])

  /** Listen with a very low threshold so we can see raw levels. */
  async function openListener(g = 0.3) {
    listener.current?.stop()
    const l = new NoteListener('gear-setup', { autoGate: false, gate: g, suppressBleed: false })
    await audio().resume()
    await l.start()
    listener.current = l
    setKind(kindOf(l.input?.external))
    setLabel(l.input?.label ?? '')
    return l
  }
  function collect(l: NoteListener, ms: number, onLevel?: (v: number) => void): Promise<number[]> {
    return new Promise(resolve => {
      const levels: number[] = []
      l.onFrame = f => { levels.push(f.level); setLevel(f.level); onLevel?.(f.level) }
      setTimeout(() => { l.onFrame = undefined; resolve(levels) }, ms)
    })
  }

  async function runQuiet() {
    setMsg(''); setRunning(true)
    try {
      const l = await openListener()
      const lv = (await collect(l, 2500)).sort((a, b) => a - b)
      setNoise(lv[Math.floor(lv.length / 2)] ?? 0.002)
      setStep('low')
    } catch {
      setMsg(`Couldn't open the microphone. Allow microphone access for KGuitar ${micWhere()}, then try again.`)
    } finally { setRunning(false) }
  }

  async function runLow() {
    setMsg(''); setRunning(true)
    try {
      const l = listener.current ?? await openListener()
      let hit: number | null = null
      l.onNote = e => { if (hit === null) hit = e.midi }
      const lv = await collect(l, 4000)
      const sorted = [...lv].sort((a, b) => a - b)
      const top = sorted[Math.floor(sorted.length * 0.97)] ?? 0
      if (top < (noise ?? 0.002) * 4) { setMsg(`That was very quiet. Pick the ${lowName} string firmly (or turn the amp's volume up) and try again.`); return }
      setPeak(top)
      const g = gateFrom(noise ?? 0.002, top)
      setGateV(g)
      setStep('high')
      if (hit !== null && (hit - inst.midis[low]) % 12 !== 0) setMsg(`Heard ${SHARPS[hit % 12]} rather than ${SHARPS[inst.midis[low] % 12]}: is your ${inst.noun} in tune? The level is saved either way.`)
    } finally { setRunning(false) }
  }

  async function runHigh() {
    setMsg(''); setRunning(true); setHeardHigh(null)
    try {
      const l = listener.current ?? await openListener()
      l.gate = gate ?? 1
      const want = inst.midis[high] % 12
      const got = await new Promise<number | null>(resolve => {
        const t = setTimeout(() => resolve(null), 6000)
        l.onNote = e => { if (e.midi % 12 === want) { clearTimeout(t); resolve(e.midi) } }
        l.onFrame = f => setLevel(f.level)
      })
      if (got === null) {
        setMsg(`Didn't catch the ${highName} string clearly. I'll make detection a bit more sensitive: try once more.`)
        setGateV(g => Math.max(0.4, Math.round(((g ?? 1) * 0.75) * 100) / 100))
        return
      }
      setHeardHigh(SHARPS[got % 12])
      setStep('timing')
    } finally { setRunning(false) }
  }

  const activeMethod: CalibrationMethod = timingMethod ?? (kind === 'mic' ? 'loopback' : 'strum')

  async function runTiming(overrideMethod?: CalibrationMethod) {
    const m = overrideMethod ?? activeMethod
    if (overrideMethod) setTimingMethod(overrideMethod)
    setMsg(''); setRunning(true); setPhaseInfo(null); setLoopbackFailed(false)
    listener.current?.stop(); listener.current = null
    try {
      rec.current ??= new InputRecorder()
      await rec.current.start()
      const res = await calibrateTiming(rec.current, {
        method: m,
        onPhase: (phase, index, total) => setPhaseInfo({ phase, index, total }),
      })
      rec.current.stop()
      if (!res.ok || res.latencyMs === null) {
        setMsg(res.message)
        if (m === 'loopback') setLoopbackFailed(true)
        return
      }
      setLat(res.latencyMs)
      setSpread(res.spreadMs)
      finish(res.latencyMs, res.spreadMs, res.method)
    } catch {
      setMsg("Couldn't open the input for the timing check.")
    } finally { setRunning(false); setPhaseInfo(null) }
  }

  function finish(ms: number | null, sp: number | null = null, method?: CalibrationMethod) {
    setGear(kind, {
      gate: gate ?? gear(kind).gate,
      noise: noise ?? undefined,
      level: peak ?? undefined,
      ...(ms !== null ? { latencyMs: ms } : {}),
      ...(sp !== null ? { spreadMs: sp } : {}),
      ...(method ? { method } : {}),
      setAt: Date.now(),
      label,
    })
    setStep('done')
  }

  const meter = (
    <div className="gear-meter" aria-hidden>
      <div style={{ width: `${Math.min(100, Math.sqrt(level) * 260)}%` }} />
      {gate !== null && <i style={{ left: `${Math.min(100, Math.sqrt(gate * Math.max(0.006, (noise ?? 0.002) * 3)) * 260)}%` }} />}
    </div>
  )
  const n = ORDER.indexOf(step)

  return (
    <div className="sheet-backdrop" onClick={() => !running && onClose()}>
      <div className="sheet gear" role="dialog" aria-modal="true" aria-label="Set up your input" onClick={e => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>Set up your input</h2>
          <button className="btn sm" onClick={onClose} disabled={running}>{step === 'done' ? 'Done' : 'Close'}</button>
        </div>
        <div className="gear-steps" aria-label={`Step ${n + 1} of ${ORDER.length}`}>{ORDER.map((s, i) => <i key={s} className={i < n ? 'done' : i === n ? 'on' : ''} />)}</div>

        {step === 'input' && (
          <div className="stack" style={{ gap: 10 }}>
            <p style={{ margin: 0 }}>Which sound should KGuitar listen to? Plug in your amp first if you're playing electric. Each input gets its own settings, so run this once for the phone mic and once for the amp.</p>
            <ul className="song-list">
              <li className={choice === 'auto' ? 'on' : ''}><button className="song-open" onClick={() => { setChoice('auto'); setC('auto') }}><b>Automatic</b><span className="small muted">The amp when it's plugged in, otherwise the phone mic</span></button></li>
              <li className={choice === 'mic' ? 'on' : ''}><button className="song-open" onClick={() => { setChoice('mic'); setC('mic') }}><b><Ico n="mic" /> Phone microphone</b><span className="small muted">Acoustic guitar or ukulele</span></button></li>
              {devs.filter(d => d.external).map(d => (
                <li key={d.id} className={choice === d.id ? 'on' : ''}><button className="song-open" onClick={() => { setChoice(d.id); setC(d.id) }}><b><Ico n="guitar" /> {d.label}</b><span className="small muted">USB amp or interface</span></button></li>
              ))}
            </ul>
            {!devs.some(d => d.external) && <p className="small muted" style={{ margin: 0 }}>No USB pedal or interface found. Plug in the Pocket Master with its USB-C cable and it will show up here.</p>}
            <button className="btn primary big" onClick={() => setStep('quiet')}>Next</button>
          </div>
        )}

        {step === 'quiet' && (
          <div className="stack" style={{ gap: 10 }}>
            <p style={{ margin: 0 }}><b>Step 1: the room.</b> Hold the {inst.noun} the way you play, mute the strings with your hand and stay quiet for a few seconds.</p>
            {meter}
            <button className="btn primary big" onClick={() => void runQuiet()} disabled={running}>{running ? 'Listening…' : 'Start'}</button>
          </div>
        )}

        {step === 'low' && (
          <div className="stack" style={{ gap: 10 }}>
            <p style={{ margin: 0 }}><b>Step 2: a note.</b> Tap Start, then pick the open <b>{lowName}</b> string at your normal strength and let it ring.</p>
            {meter}
            <button className="btn primary big" onClick={() => void runLow()} disabled={running}>{running ? 'Listening… play now' : 'Start'}</button>
          </div>
        )}

        {step === 'high' && (
          <div className="stack" style={{ gap: 10 }}>
            <p style={{ margin: 0 }}><b>Step 3: check.</b> Now pick the open <b>{highName}</b> string. KGuitar should name it.</p>
            {meter}
            <button className="btn primary big" onClick={() => void runHigh()} disabled={running}>{running ? 'Listening… play now' : 'Start'}</button>
          </div>
        )}

        {step === 'timing' && (
          <div className="stack" style={{ gap: 10 }}>
            <p className="small" style={{ margin: 0 }}>✓ Heard {heardHigh}. Note detection is tuned for this {kind === 'mic' ? 'mic' : kind === 'pedal' ? 'mono setup' : 'pedal or amp'}.</p>
            {kind === 'mic' && (
              <div className="chips" role="group" aria-label="Calibration mode">
                <button className="chip" aria-pressed={activeMethod === 'loopback'} disabled={running} onClick={() => { setTimingMethod('loopback'); setMsg('') }}>Speaker click check (hands-free)</button>
                <button className="chip" aria-pressed={activeMethod === 'strum'} disabled={running} onClick={() => { setTimingMethod('strum'); setMsg('') }}>8-click strum check (with headphones)</button>
              </div>
            )}
            <p style={{ margin: 0 }}>
              <b>Step 4: timing.</b>{' '}
              {activeMethod === 'loopback'
                ? 'Unplug headphones, turn your speaker volume up, mute your strings and stay quiet: the phone plays 6 clicks and listens for them itself.'
                : 'Put on the headphones or wireless you play with. You will hear a 4-beat count-in ("1, 2, 3, 4"), then 8 clicks: play a short, crisp muted strum right on each of the 8 clicks.'}
            </p>
            {running && phaseInfo && (
              <p className="readout" style={{ fontSize: 36, margin: 0 }}>
                {phaseInfo.phase === 'count-in'
                  ? `Get ready… ${phaseInfo.index + 1} / ${phaseInfo.total}`
                  : activeMethod === 'loopback'
                    ? `Click ${phaseInfo.index + 1} / ${phaseInfo.total}`
                    : `Strum! ${phaseInfo.index + 1} / ${phaseInfo.total}`}
              </p>
            )}
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <button className="btn primary big" onClick={() => void runTiming()} disabled={running}>{running ? (phaseInfo?.phase === 'count-in' ? 'Counting in…' : 'Listening…') : 'Start'}</button>
              {loopbackFailed && activeMethod === 'loopback' && (
                <button className="btn" onClick={() => void runTiming('strum')} disabled={running}>Switch to 8-click strum check</button>
              )}
              <button className="btn ghost" onClick={() => finish(null)} disabled={running}>Skip (use an estimate)</button>
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="stack" style={{ gap: 8 }}>
            <p style={{ margin: 0 }}>
              <b>All set.</b> {label ? `${label}: ` : ''}detection sensitivity {gear(kind).gate}, timing delay{' '}
              {lat !== null ? `${lat} ms${spread !== null ? ` (±${spread} ms)` : ''} (measured)` : `${latencyMs(kind)} ms (estimated)`}.
            </p>
            <p className="small muted" style={{ margin: 0 }}>Play-along, quizzes, ear training, Target notes, the looper and the rhythm trainer all use this profile automatically now. Run it again if you change amps, rooms or headphones.</p>
          </div>
        )}
        {msg && <p className="notice small" role="status" style={{ margin: 0 }}>{msg}</p>}
      </div>
    </div>
  )
}
