// Settings → Sound → Fast pads (from Liquid Looper, the owner's "middle way"): a speed test that taps a click both ways
// (KGuitar's normal sound and straight through Android) and listens with the phone's mic, then the switch.
import { useState } from 'react'
import { audio, masterInput } from '../audio/engine'
import { InputRecorder } from '../audio/looper'
import { fastPadsAvailable, fastPadsOn, fastPadsPossible, fastPlayNow, fastPrepare, heardAfter, median, setFastPads } from './fastPads'

function clickBuffer(): AudioBuffer {
  const ctx = audio(), sr = ctx.sampleRate, n = Math.round(sr * 0.03)
  const b = ctx.createBuffer(1, n, sr)
  const d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.sin((2 * Math.PI * 1800 * i) / sr) * Math.exp(-i / (sr * 0.006)) * 0.95
  return b
}

export function FastPadsPanel() {
  const [on, setOn] = useState(fastPadsOn())
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<string>('')
  if (!fastPadsPossible()) return <p className="small muted" style={{ margin: 0 }}>Fast pads are for the phone app (in a browser, pads always play the normal way).</p>
  const run = async () => {
    setBusy(true); setRes('')
    const rec = new InputRecorder()
    try {
      if (!(await fastPadsAvailable())) { setRes('Fast pads aren\'t available on this phone.'); return }
      const ctx = audio()
      await ctx.resume()
      const click = clickBuffer()
      if (!(await fastPrepare(click))) { setRes('Android couldn\'t get the test sound ready. Try again.'); return }
      await rec.start()
      if (rec.input?.external) { setRes('Unplug your amp or pedal for the test: the phone\'s own mic has to hear the phone\'s speaker.'); return }
      await new Promise(r => setTimeout(r, 400))
      const t0 = ctx.currentTime
      const taps: { way: 'normal' | 'fast'; at: number }[] = []
      for (let k = 0; k < 12; k++) {
        await new Promise(r => setTimeout(r, 350))
        const way = k % 2 ? 'fast' : 'normal'
        const at = ctx.currentTime
        if (way === 'normal') { const s = ctx.createBufferSource(); s.buffer = click; s.connect(masterInput()); s.start(0) } else fastPlayNow(click)
        taps.push({ way, at })
      }
      await new Promise(r => setTimeout(r, 500))
      const x = await rec.capture(t0, ctx.currentTime - t0 - 0.05)
      const delays = { normal: [] as number[], fast: [] as number[] }
      for (const tp of taps) { const d = heardAfter(x, ctx.sampleRate, tp.at - t0, tp.at - t0 + 0.3); if (d !== null) delays[tp.way].push(d * 1000) }
      const a = median(delays.normal), b = median(delays.fast)
      if (a === null || b === null) { setRes('The mic didn\'t hear the clicks. Turn the phone\'s volume up, use its speaker (no headphones) and try again in a quiet room.'); return }
      const diff = Math.round(a - b)
      setRes(diff >= 10
        ? `Normal: ${Math.round(a)} ms · Fast: ${Math.round(b)} ms. Fast pads are ${diff} ms quicker on this phone: worth switching on.`
        : `Normal: ${Math.round(a)} ms · Fast: ${Math.round(b)} ms. Hardly any difference on this phone: you can leave fast pads off.`)
    } catch {
      setRes('The test couldn\'t use the mic. Allow the microphone and try again.')
    } finally { rec.stop(); setBusy(false) }
  }
  return (
    <div className="stack" style={{ gap: 8 }} data-testid="fastpads-panel">
      <p className="small muted" style={{ margin: 0 }}>When you tap a pad, the phone can play it straight through Android instead of through KGuitar's own mixer,
        which can feel quicker for finger drumming. KGuitar switches back to the normal way by itself whenever the pad needs to be in the mix:
        an effect on the effects pad, a bounce or resample, or a pad with its own mix settings, fades or choke.</p>
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn sm" disabled={busy} onClick={() => void run()} data-testid="fastpads-test">{busy ? 'Listening…' : 'Run the speed test'}</button>
        <label className="ex-check"><input type="checkbox" checked={on} onChange={e => { setFastPads(e.target.checked); setOn(e.target.checked) }} data-testid="fastpads-on" /> Fast pads</label>
      </div>
      <p className="small muted" style={{ margin: 0 }}>The test plays 12 clicks through the phone's speaker and listens with its mic: unplug headphones and amps, turn the volume up, keep the room quiet.</p>
      {res && <p className="small" style={{ margin: 0 }} data-testid="fastpads-result">{res}</p>}
    </div>
  )
}
