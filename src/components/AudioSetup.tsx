// Audio setups (rig.ts) on screen: what the setup does now, the one-tap stereo switch for wired headphones on the pedal,
// "this is my pedal" for an input with a generic name, playback of your guitar for interfaces, and the timing check
// per setup. Shown in the Sound input sheet, Settings → Sound, the beat maker (chip) and as a notice when the pedal is
// plugged in.
import { useEffect, useState } from 'react'
import { useBack } from '../back'
import { Ico } from './Icon'
import { GearSetup } from './GearSetup'
import { listInputs, filtersStillOn, type InputDevice } from '../audio/input'
import { ampPlugged, boxName, isPedal, knownByName, markPedal, monitorVol, monoChoice, pedalPlugged, rigLabel, setMonitor, setMonitorVol, setMono, setStereoWithPedal, stereoOverride, switchedAt, useRig, onRig } from '../audio/rig'
import { latencyMs, timingChecked, useGear, type InputKind } from '../audio/gear'
import { checkHearsItself } from '../audio/selfHear'
import { BODY_CAB_IRS, liveBodyIrChoice, setLiveBodyIrChoice, type BodyCabIrId } from '../engine/bodyCabIr'

function useMonitor() {
  const [, bump] = useState(0)
  useEffect(() => onRig(() => bump(n => n + 1)), [])
  try { return (JSON.parse(localStorage.getItem('kg:rig') ?? '{}') as { monitor?: boolean }).monitor === true } catch { return false }
}

/** The whole setup panel. */
export function AudioSetup({ compact = false }: { compact?: boolean }) {
  const r = useRig()
  useGear()
  const monitorOn = useMonitor()
  const [devs, setDevs] = useState<InputDevice[]>([])
  const [check, setCheck] = useState(false)
  const [selfHear, setSelfHear] = useState<'' | 'busy' | 'yes' | 'no' | 'mic' | 'err'>('')
  useEffect(() => {
    let alive = true
    const refresh = () => void listInputs().then(d => { if (alive) setDevs(d) }).catch(() => {})
    refresh()
    const md = navigator.mediaDevices
    md?.addEventListener?.('devicechange', refresh)
    return () => { alive = false; md?.removeEventListener?.('devicechange', refresh) }
  }, [])
  const pedal = pedalPlugged()
  const kind: InputKind = r === 'pedal' ? 'pedal' : 'usb'
  const unknown = devs.filter(d => d.external && !isPedal(d.label))
  const marked = devs.filter(d => d.external && isPedal(d.label) && !knownByName(d.label))
  const amp = ampPlugged()
  const filters = filtersStillOn()

  return (
    <div className="stack audio-setup" style={{ gap: 8 }} data-testid="audio-setup">
      <p className="row" style={{ gap: 8, margin: 0, alignItems: 'center' }}>
        <Ico n={r === 'pedal' ? 'guitar' : 'headphones'} />
        <b data-testid="rig-now">{rigLabel(r)}</b>
      </p>
      {pedal && amp ? (
        <p className="small muted" style={{ margin: 0 }}>
          Your {boxName()} is plugged in. KGuitar never plays your guitar back: the amp already lets you hear it. Stereo through its
          speaker or headphones; switch Mono on below when you listen through a plug that only hears one side.
        </p>
      ) : pedal ? (
        <>
          <p className="small muted" style={{ margin: 0 }}>
            {r === 'pedal'
              ? <>Your Pocket Master is plugged in, so everything KGuitar plays (backing, drums, loops, Hear it) is mono, the same on both sides, and your wireless hears all of it. KGuitar never plays your guitar back: the pedal already sends it to your ears with no delay.</>
              : <>Stereo while you use wired headphones in the pedal. Switch back before you use the wireless (it only hears the left side).</>}
          </p>
          <button className={`btn sm${r === 'pedal' ? '' : ' primary'}`} onClick={() => setStereoWithPedal(!stereoOverride())} data-testid="rig-switch">
            {r === 'pedal' ? 'Using wired headphones? Switch to stereo' : 'Back to mono (wireless)'}
          </button>
        </>
      ) : (
        <p className="small muted" style={{ margin: 0 }}>{r === 'pedal' ? 'Mono: everything KGuitar plays is the same on both sides.' : 'Stereo.'} When a Pocket Master is plugged in, KGuitar switches to mono for its wireless by itself.</p>
      )}
      {(!pedal || amp) && (
        <label className="row small" style={{ gap: 8 }}>
          <input type="checkbox" checked={monoChoice()} onChange={e => setMono(e.target.checked)} data-testid="rig-mono" />
          <span><b>Mono</b><span className="muted"> Everything the same on both sides, for a plug that only hears one side: a wireless headset's transmitter in a headphone jack (like the Spark NEO), a mono cable, or one earbud. With a wireless headset, set it to a clean, flat sound so its own amp sound doesn't go on top.</span></span>
        </label>
      )}

      {unknown.map(d => (
        <div key={d.id} className="row small" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>Is <b>{d.label}</b> your Pocket Master or your Pulze Mini?</span>
          <button className="btn sm" onClick={() => markPedal(d.label, true)} data-testid="rig-mark">Yes, my Pocket Master</button>
          <button className="btn sm" onClick={() => markPedal(d.label, true, true)} data-testid="rig-mark-amp">Yes, my Pulze Mini</button>
        </div>
      ))}
      {marked.map(d => (
        <div key={d.id} className="row small" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span><b>{d.label}</b> is {boxName(d.label)}.</span>
          <button className="btn sm ghost" onClick={() => markPedal(d.label, false)}>It isn't</button>
        </div>
      ))}

      {(pedal || devs.some(d => d.external)) && (
        <div className="stack" style={{ gap: 4 }}>
          <div className="row small" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>Does KGuitar hear itself through {pedal ? boxName() : 'your USB input'}?</span>
            <button className="btn sm" disabled={selfHear === 'busy'} data-testid="rig-selfhear"
              onClick={() => { setSelfHear('busy'); void checkHearsItself().then(setSelfHear).catch(() => setSelfHear('err')) }}>
              {selfHear === 'busy' ? 'Listening…' : 'Check (keep the strings quiet)'}
            </button>
          </div>
          {selfHear === 'yes' && <p className="small notice" style={{ margin: 0 }} data-testid="rig-selfhear-yes"><b>Yes: loopback is on.</b> Your {pedal ? boxName() : 'input'} sends the phone's sound back in, so KGuitar would hear its own backing, click and Hear it as your playing, and your loops would record the backing twice. Turn off Loopback (it may be called USB monitor or Re-amp) in its settings or its app, then check again.</p>}
          {selfHear === 'no' && <p className="small muted" style={{ margin: 0 }} data-testid="rig-selfhear-no">No: KGuitar only hears your guitar. All good.</p>}
          {selfHear === 'mic' && <p className="small muted" style={{ margin: 0 }}>The phone's mic is the input right now (it always hears the speaker). Choose your USB input first.</p>}
          {selfHear === 'err' && <p className="small muted" style={{ margin: 0 }}>Couldn't open the input. Allow the microphone and try again.</p>}
        </div>
      )}
      <div className="row small" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span>Timing for this setup: <b data-testid="rig-timing">{latencyMs(kind)} ms</b> {timingChecked(kind) ? '(checked)' : '(a guess)'}</span>
        <button className={`btn sm${timingChecked(kind) ? ' ghost' : ' primary'}`} onClick={() => setCheck(true)}>{timingChecked(kind) ? 'Check again' : 'Check the timing'}</button>
      </div>
      {!compact && r === 'pedal' && !timingChecked('pedal') && (
        <p className="small muted" style={{ margin: 0 }}>Put the wireless in and your headphones on, then strum muted on each of the clicks. It takes about 10 seconds and keeps your loops on the beat.</p>
      )}

      {r !== 'pedal' && !amp && !compact && (
        <label className="row small" style={{ gap: 8 }}>
          <input type="checkbox" checked={monitorOn} onChange={e => setMonitor(e.target.checked)} data-testid="rig-monitor" />
          <span><b>Hear my guitar through KGuitar</b><span className="muted"> Only for a computer audio interface with no headphone mix of its own. It adds a small delay, so leave it off when your pedal or amp lets you hear yourself. Never with the phone mic (it would howl).</span></span>
        </label>
      )}
      {r === 'interface' && (
        <div className="stack" style={{ gap: 6 }}>
          <label className="row small" style={{ gap: 8, alignItems: 'center' }}>
            <span>Your guitar's level</span>
            <input type="range" min={0} max={1.5} step={0.05} defaultValue={monitorVol()} onChange={e => setMonitorVol(Number(e.target.value))} style={{ flex: 1 }} aria-label="Your guitar's level" />
          </label>
          <label className="row small" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>Acoustic body sculpt (live guitar)</span>
            <select
              className="select sm"
              defaultValue={liveBodyIrChoice()}
              onChange={e => setLiveBodyIrChoice(e.target.value as BodyCabIrId)}
              data-testid="rig-body-ir"
              aria-label="Acoustic body sculpt for live interface guitar"
            >
              <option value="off">Off (direct guitar)</option>
              {BODY_CAB_IRS.filter(x => x.kind === 'acoustic').map(x => (
                <option key={x.id} value={x.id}>{x.label}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      {filters.length > 0 && (
        <p className="small notice" style={{ margin: 0 }}>The {filters.join(' and ')} filter{filters.length > 1 ? 's' : ''} stayed on (the phone ignored KGuitar asking to turn {filters.length > 1 ? 'them' : 'it'} off): long notes may be heard as shorter. Plugging in by USB usually avoids it.</p>
      )}
      {check && <GearSetup onClose={() => setCheck(false)} />}
    </div>
  )
}

/** Global compact quick-check pill (App top bar): shows Mic / Pedal / Interface, ms latency, green/amber dot, and opens AudioSetup on tap. */
export function RigPill() {
  const r = useRig()
  useGear()
  const [open, setOpen] = useState(false)
  const [devs, setDevs] = useState<InputDevice[]>([])
  useBack(open, () => setOpen(false))
  useEffect(() => {
    let alive = true
    const refresh = () => void listInputs().then(d => { if (alive) setDevs(d) }).catch(() => {})
    refresh()
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined
    md?.addEventListener?.('devicechange', refresh)
    return () => { alive = false; md?.removeEventListener?.('devicechange', refresh) }
  }, [])
  const pedal = pedalPlugged()
  const hasUsb = !!pedal || devs.some(d => d.external)
  const kind: InputKind = r === 'pedal' ? 'pedal' : hasUsb ? 'usb' : 'mic'
  const ms = latencyMs(kind)
  const checked = timingChecked(kind)
  const shortLabel = r === 'pedal' ? `${boxName()} · Mono` : r === 'interface' ? 'Interface' : pedal ? `${boxName()} · Stereo` : hasUsb ? 'USB input' : 'Phone mic'
  return (
    <>
      <button
        className={`rig-pill${checked ? ' ok' : ' guess'}${r === 'pedal' ? ' pedal' : ''}`}
        onClick={() => setOpen(true)}
        data-testid="rig-pill"
        aria-label={`Guitar setup: ${shortLabel}, ${ms} ms${checked ? ' (calibrated)' : ' (tap to calibrate)'}`}
      >
        <span className="rp-dot" aria-hidden />
        <Ico n={r === 'pedal' ? 'guitar' : hasUsb ? 'headphones' : 'mic'} />
        <span className="rp-text">{shortLabel} · <b>{ms} ms</b></span>
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Guitar and audio setup" onClick={e => e.stopPropagation()} data-testid="rig-sheet">
            <div className="sheet-head"><h2>Guitar &amp; audio setup</h2><button className="btn sm" onClick={() => setOpen(false)}>Done</button></div>
            <AudioSetup />
          </div>
        </div>
      )}
    </>
  )
}

/** A small chip with the setup's name that opens the panel (the beat maker and anywhere without the Sound input sheet). */
export function RigChip() {
  const r = useRig()
  const [open, setOpen] = useState(false)
  if (!pedalPlugged() && r === 'stereo') return null
  return (
    <>
      <button className={`btn sm${r === 'pedal' ? ' on' : ''}`} onClick={() => setOpen(true)} data-testid="rig-chip" aria-label={`Audio setup: ${rigLabel(r)}`}>
        <Ico n={r === 'pedal' ? 'guitar' : 'headphones'} /> {r === 'pedal' ? 'Mono' : r === 'interface' ? 'Hearing you' : 'Stereo'}
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Audio setup" onClick={e => e.stopPropagation()}>
            <div className="sheet-head"><h2>Audio setup</h2><button className="btn sm" onClick={() => setOpen(false)}>Done</button></div>
            <AudioSetup />
          </div>
        </div>
      )}
    </>
  )
}

/** The notice when the pedal is plugged in (it switches to mono by itself): a few seconds, with the stereo switch. */
export function RigNotice() {
  const r = useRig()
  const [shown, setShown] = useState(0)
  const at = switchedAt()
  useEffect(() => {
    if (!at || at === shown) return
    const id = setTimeout(() => setShown(at), 9000)
    return () => clearTimeout(id)
  }, [at, shown])
  if (!at || at === shown || !pedalPlugged()) return null
  return (
    <div className="rig-notice notice small" role="status" data-testid="rig-notice">
      <Ico n="guitar" />
      {ampPlugged() ? (
        <>
          <span><b>{boxName()} plugged in.</b> {r === 'pedal' ? 'Mono.' : 'Stereo through its speaker or headphones.'}</span>
          <button className="btn sm" onClick={() => setMono(!monoChoice())}>{r === 'pedal' ? 'Back to stereo' : 'Wireless headset in its jack? Mono'}</button>
        </>
      ) : (
        <>
          <span><b>Pocket Master plugged in.</b> {r === 'pedal' ? 'Sound is mono for your wireless, and KGuitar won\'t play your guitar back.' : 'Stereo for wired headphones.'}</span>
          <button className="btn sm" onClick={() => setStereoWithPedal(!stereoOverride())}>{r === 'pedal' ? 'Wired headphones? Stereo' : 'Back to mono'}</button>
        </>
      )}
      <button className="btn sm ghost" onClick={() => setShown(at)} aria-label="Close">✕</button>
    </div>
  )
}
