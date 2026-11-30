// Beatbox it in / Hum a bass line: a guided popup over the beat maker (owner 2026-11-29). Five plain steps:
//   1. Teach my voice (beatbox only, once): Boom, Ka, Tss three times each (shared with the Voice studio's profile)
//   2. Record one loop: a 4-click count-in, then a red bar fills while you make the sounds (the beat plays along)
//   3. Listen back: your voice, the drums (or bass) it made, or both together
//   4. Fix a hit: tap a hit to change it (Boom → Ka → Tss → gone); for a hum, tap a note and move it up / down
//   5. Keep it on the Drums (add or replace) / the Bass, or Try again
// Logic in voiceIn.ts.
import { useEffect, useRef, useState } from 'react'
import { audio, keepAwake } from '../audio/engine'
import { openInput, type OpenedInput } from '../audio/input'
import { playDrum, type Voice } from '../audio/drums'
import { Ico } from '../components/Icon'
import { VocalTracker } from '../sing/vocalEngine'
import { midiName, pc } from '../theory/notes'
import { totalSteps, type Beat } from './beat'
import { playInstr } from './sounds'
import type { StudioTransport } from './transport'
import { buildTrainedTrigger, loadVoiceProfile, saveVoiceProfile, type BeatboxFeature } from './voiceSynthEngine'
import { classify, humToNotes, MOUTH, moveInKey, mouthOf, nextFix, OnsetPicker, placeBass, placeBeatbox, snapHits, TEACH_TIMES, type HumNote, type MouthHit, type PitchFrame } from './voiceIn'

type Kind = 'beatbox' | 'hum'
type Stage = 'teach' | 'ready' | 'count' | 'rec' | 'review'
const LAT = 0.03 // the mic's own delay (roughly): onsets are moved this much earlier

export function VoiceInSheet({ kind, beat, setBeat, t, play, stop, bassInst, onClose }: {
  kind: Kind; beat: Beat; setBeat: (b: Beat | ((b: Beat) => Beat)) => void; t: StudioTransport
  play: (countIn?: number) => void; stop: () => void; bassInst: string; onClose: (said?: string) => void
}) {
  const trainedNow = () => { const p = loadVoiceProfile(); return MOUTH.every(m => !!p.triggers[m.voice]) }
  const [stage, setStage] = useState<Stage>(kind === 'beatbox' && !trainedNow() ? 'teach' : 'ready')
  const [teachIdx, setTeachIdx] = useState(0)
  const [teachCount, setTeachCount] = useState(0)
  const [flash, setFlash] = useState<Voice | null>(null)
  const [count, setCount] = useState(0)
  const [progress, setProgress] = useState(0)
  const [hits, setHits] = useState<(MouthHit & { step: number })[]>([])
  const [notes, setNotes] = useState<HumNote[]>([])
  const [pick, setPick] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const [level, setLevel] = useState(0)
  const nSteps = totalSteps(beat)
  const rootPc = pc(beat.key)

  // ---- the mic (open while the sheet is open)
  const mic = useRef<{ input: OpenedInput; an: AnalyserNode; sp: ScriptProcessorNode; raf: number; tracker: VocalTracker } | null>(null)
  const st = useRef({ stage, teachIdx, teachCount })
  st.current = { stage, teachIdx, teachCount }
  const picker = useRef(new OnsetPicker())
  const teachFeats = useRef<BeatboxFeature[]>([])
  const take = useRef<{ t0: number; dur: number; hits: MouthHit[]; frames: PitchFrame[]; pcm: { at: number; data: Float32Array }[]; clickWas: boolean } | null>(null)
  const voiceBuf = useRef<AudioBuffer | null>(null)

  useEffect(() => {
    let dead = false
    void (async () => {
      try {
        const ctx = audio()
        if (ctx.state === 'suspended') await ctx.resume()
        const input = await openInput({ echoCancel: true })
        if (dead) { input.stream.getTracks().forEach(x => x.stop()); return }
        const src = ctx.createMediaStreamSource(input.stream)
        const an = ctx.createAnalyser()
        an.fftSize = 2048
        an.smoothingTimeConstant = 0.2
        src.connect(an)
        const sp = ctx.createScriptProcessor(4096, 1, 1)
        const sink = ctx.createGain(); sink.gain.value = 0
        sp.onaudioprocess = ev => {
          const tk = take.current
          if (!tk) return
          const d = ev.inputBuffer.getChannelData(0)
          tk.pcm.push({ at: ctx.currentTime - d.length / ctx.sampleRate - LAT, data: new Float32Array(d) })
        }
        src.connect(sp); sp.connect(sink); sink.connect(ctx.destination)
        const tracker = new VocalTracker(ctx.sampleRate, 2048)
        const time = new Float32Array(2048), db = new Float32Array(an.frequencyBinCount), mags = new Float32Array(an.frequencyBinCount)
        const loop = () => {
          if (!mic.current) return
          an.getFloatTimeDomainData(time)
          an.getFloatFrequencyData(db)
          let sq = 0
          for (let i = 0; i < time.length; i++) sq += time[i] * time[i]
          const rms = Math.sqrt(sq / time.length)
          setLevel(Math.min(1, rms * 5))
          for (let i = 0; i < db.length; i++) mags[i] = Number.isFinite(db[i]) && db[i] > -110 ? Math.pow(10, db[i] / 20) : 0
          const now = ctx.currentTime
          const s = st.current
          if (kind === 'beatbox') {
            const o = picker.current.feed(time, mags, ctx.sampleRate, rms, now)
            if (o) fns.current.onOnset(o.feat, o.at, o.peak)
          }
          const tk = take.current
          if (tk) {
            const rel = now - tk.t0 - LAT
            if (kind === 'hum' && rel >= -0.05 && rel <= tk.dur) {
              const f = tracker.process(time, now)
              tk.frames.push({ t: rel, midi: f.pitchClarity > 0.55 ? f.centerMidi ?? f.midi : null, level: f.level })
            }
            if (s.stage === 'count') {
              const left = tk.t0 - now
              if (left <= 0) setStage('rec')
              else setCount(Math.ceil(left / (60 / beat.bpm)))
            } else if (s.stage === 'rec') {
              setProgress(Math.min(1, rel / tk.dur))
              if (rel > tk.dur + 0.12) fns.current.finishTake()
            }
          }
          mic.current.raf = requestAnimationFrame(loop)
        }
        mic.current = { input, an, sp, raf: requestAnimationFrame(loop), tracker }
        void keepAwake(true)
      } catch {
        setErr('The mic could not open. Check that KGuitar may use the microphone.')
      }
    })()
    return () => {
      dead = true
      const m = mic.current
      mic.current = null
      if (m) { cancelAnimationFrame(m.raf); m.sp.disconnect(); m.input.stream.getTracks().forEach(x => x.stop()) }
      if (take.current) { t.click = take.current.clickWas; take.current = null; stop() }
      void keepAwake(false)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const onOnset = (feat: BeatboxFeature, at: number, peak: number) => {
    const s = st.current
    if (s.stage === 'teach') {
      const m = MOUTH[s.teachIdx]
      teachFeats.current.push(feat)
      setFlash(m.voice); setTimeout(() => setFlash(null), 160)
      const n = s.teachCount + 1
      if (n < TEACH_TIMES) { setTeachCount(n); return }
      const p = loadVoiceProfile()
      saveVoiceProfile({ ...p, triggers: { ...p.triggers, [m.voice]: buildTrainedTrigger(m.voice, teachFeats.current) } })
      teachFeats.current = []
      setTeachCount(0)
      if (s.teachIdx + 1 < MOUTH.length) setTeachIdx(s.teachIdx + 1)
      else setStage('ready')
      return
    }
    const tk = take.current
    if (!tk) {
      // between takes: light the matching sound so you can try your mouth sounds
      const v = classify(feat, loadVoiceProfile().triggers)
      setFlash(v); setTimeout(() => setFlash(null), 160)
      return
    }
    const rel = at - tk.t0 - LAT
    if (rel < -0.08 || rel > tk.dur) return
    const v = classify(feat, loadVoiceProfile().triggers)
    tk.hits.push({ voice: v, t: Math.max(0, rel), vel: Math.min(1, 0.45 + peak * 2.4) })
    setFlash(v); setTimeout(() => setFlash(null), 140)
  }

  const record = () => {
    setErr(''); setPick(null)
    const clickWas = t.click
    t.click = true
    play(4)
    take.current = { t0: t.t0, dur: t.loopDur, hits: [], frames: [], pcm: [], clickWas }
    picker.current = new OnsetPicker()
    setProgress(0)
    setCount(4)
    setStage('count')
  }
  const finishTake = () => {
    const tk = take.current
    if (!tk) return
    take.current = null
    t.click = tk.clickWas
    stop()
    // your voice for listening back: from the loop's first beat, one loop long
    const ctx = audio()
    const len = Math.ceil(tk.dur * ctx.sampleRate)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const out = buf.getChannelData(0)
    for (const c of tk.pcm) {
      const off = Math.round((c.at - tk.t0) * ctx.sampleRate)
      for (let i = 0; i < c.data.length; i++) { const k = off + i; if (k >= 0 && k < len) out[k] = c.data[i] }
    }
    voiceBuf.current = buf
    if (kind === 'beatbox') setHits(snapHits(tk.hits, beat.bpm, nSteps))
    else setNotes(humToNotes(tk.frames, { bpm: beat.bpm, nSteps, rootPc, minor: beat.minor }))
    setStage('review')
  }

  const fns = useRef({ onOnset, finishTake })
  fns.current = { onOnset, finishTake }

  // ---- listen back
  const listen = (what: 'voice' | 'made' | 'both') => {
    const ctx = audio()
    const at = ctx.currentTime + 0.08
    const step = 60 / beat.bpm / 4
    if ((what === 'voice' || what === 'both') && voiceBuf.current) {
      const s = ctx.createBufferSource(); s.buffer = voiceBuf.current
      const g = ctx.createGain(); g.gain.value = what === 'both' ? 0.8 : 1.2
      s.connect(g); g.connect(ctx.destination); s.start(at)
    }
    if (what === 'made' || what === 'both') {
      if (kind === 'beatbox') for (const h of hits) playDrum(h.voice, at + h.step * step, h.vel, undefined, beat.kit)
      else for (const n of notes) playInstr(bassInst, n.midi, at + n.step * step, 0.85, { dur: n.len * step * 0.95 })
    }
  }

  const keepDrums = (mode: 'add' | 'replace') => { setBeat(b => placeBeatbox(b, hits, mode)); onClose(mode === 'add' ? 'Your beatbox is added to the drums. Undo takes it back.' : 'Your beatbox is now the drums. Undo takes it back.') }
  const keepBass = () => { setBeat(b => placeBass(b, notes, bassInst)); onClose('Your bass line is on the Bass lane. Undo takes it back.') }

  const flats = /b/.test(beat.key)
  const busy = stage === 'count' || stage === 'rec'
  const stepNo = stage === 'teach' ? 1 : stage === 'review' ? 3 : 2
  const steps = kind === 'beatbox'
    ? ['Teach my voice', 'Record one loop', 'Listen, fix, keep']
    : ['', 'Record one loop', 'Listen, fix, keep']
  return (
    <div className="vin-backdrop" role="dialog" aria-label={kind === 'beatbox' ? 'Beatbox it in' : 'Hum a bass line'} data-testid="voice-in">
      <div className="vin-card">
        <div className="vin-head">
          <b>{kind === 'beatbox' ? 'Beatbox it in' : 'Hum a bass line'}</b>
          <button type="button" className="gb-hw-btn" onClick={() => onClose()} aria-label="Close" data-testid="vin-close"><Ico n="x" /></button>
        </div>
        <ol className="vin-steps">
          {steps.map((s, i) => s && <li key={s} className={i + 1 === stepNo ? 'on' : i + 1 < stepNo ? 'done' : ''}>{s}</li>)}
        </ol>
        <div className="vin-meter" aria-hidden><span style={{ width: `${Math.round(level * 100)}%` }} /></div>
        {err && <p className="vin-err">{err}</p>}

        {stage === 'teach' && (
          <div className="vin-body" data-testid="vin-teach">
            <p>Make each sound {TEACH_TIMES} times so KGuitar learns your voice. Headphones help.</p>
            <div className="vin-mouths">
              {MOUTH.map((m, i) => (
                <div key={m.voice} className={`vin-mouth${i === teachIdx ? ' on' : i < teachIdx ? ' done' : ''}${flash === m.voice ? ' flash' : ''}`}>
                  <b>“{m.say}”</b><span>{m.drum}</span>
                  <span className="vin-dots">{Array.from({ length: TEACH_TIMES }, (_, k) => <i key={k} className={i < teachIdx || (i === teachIdx && k < teachCount) ? 'on' : ''} />)}</span>
                </div>
              ))}
            </div>
            <p className="vin-say">Now say “{MOUTH[teachIdx].say}” ({teachCount} of {TEACH_TIMES})</p>
            <button type="button" className="gb-hw-btn" onClick={() => setStage('ready')} data-testid="vin-skip-teach">Skip: use the built-in sounds</button>
          </div>
        )}

        {(stage === 'ready' || busy) && (
          <div className="vin-body" data-testid="vin-record">
            {kind === 'beatbox'
              ? <p>Tap Record. You'll hear 4 clicks, then make your beat (Boom, Ka, Tss) until the red bar is full. The beat and a click play along.</p>
              : <p>Tap Record. You'll hear 4 clicks, then hum your bass line over the beat until the red bar is full. Hum each note clearly; it's put in {beat.key} {beat.minor ? 'minor' : 'major'}.</p>}
            {kind === 'beatbox' && (
              <div className="vin-mouths small">
                {MOUTH.map(m => <div key={m.voice} className={`vin-mouth${flash === m.voice ? ' flash' : ''}`}><b>“{m.say}”</b><span>{m.drum}</span></div>)}
              </div>
            )}
            {stage === 'count' && <div className="vin-count" data-testid="vin-count">{count}</div>}
            <div className="vin-bar" data-testid="vin-bar"><span style={{ width: `${Math.round(progress * 100)}%` }} /></div>
            {!busy
              ? <button type="button" className="gb-hw-btn rec-on vin-big" onClick={record} disabled={!!err} data-testid="vin-rec"><Ico n="record" /> Record one loop</button>
              : <button type="button" className="gb-hw-btn vin-big" onClick={finishTake}><Ico n="stop" /> Stop</button>}
            {kind === 'beatbox' && !busy && <button type="button" className="gb-hw-btn" onClick={() => { setTeachIdx(0); setTeachCount(0); teachFeats.current = []; setStage('teach') }}>Teach my voice again</button>}
          </div>
        )}

        {stage === 'review' && (
          <div className="vin-body" data-testid="vin-review">
            <div className="vin-row">
              <span>Listen:</span>
              <button type="button" className="gb-hw-btn" onClick={() => listen('voice')} data-testid="vin-hear-voice"><Ico n="mic" /> My voice</button>
              <button type="button" className="gb-hw-btn" onClick={() => listen('made')} data-testid="vin-hear-made"><Ico n={kind === 'beatbox' ? 'drum' : 'music'} /> {kind === 'beatbox' ? 'Drums' : 'Bass'}</button>
              <button type="button" className="gb-hw-btn" onClick={() => listen('both')} data-testid="vin-hear-both">Both</button>
            </div>
            {kind === 'beatbox' ? (
              <>
                <p className="vin-hint">{hits.length ? 'Fix a hit: tap it to change it (Boom → Ka → Tss → gone).' : 'No sounds heard. Try again a little louder, closer to the phone.'}</p>
                <div className="vin-grid" style={{ gridTemplateColumns: `repeat(${nSteps}, minmax(0, 1fr))` }} data-testid="vin-hits">
                  {MOUTH.map(m => Array.from({ length: nSteps }, (_, s) => {
                    const h = hits.find(x => x.step === s && x.voice === m.voice)
                    return (
                      <button key={m.voice + s} type="button" className={`vin-cell${s % 4 === 0 ? ' beat' : ''}${h ? ` on v-${m.voice}` : ''}`} disabled={!h}
                        aria-label={h ? `${m.say} at step ${s + 1}` : undefined} data-testid={h ? 'vin-hit' : undefined}
                        onClick={() => h && setHits(hs => {
                          const nv = nextFix(h.voice)
                          const rest = hs.filter(x => x !== h && !(nv && x.voice === nv && x.step === h.step))
                          return nv ? [...rest, { ...h, voice: nv }].sort((a, b) => a.step - b.step) : rest
                        })}>{h ? mouthOf(h.voice).say[0] : ''}</button>
                    )
                  }))}
                </div>
                <div className="vin-row">
                  <button type="button" className="gb-hw-btn accent-on vin-big" disabled={!hits.length} onClick={() => keepDrums('add')} data-testid="vin-keep-add">Keep: add to my drums</button>
                  <button type="button" className="gb-hw-btn" disabled={!hits.length} onClick={() => keepDrums('replace')} data-testid="vin-keep-replace">Replace my drums</button>
                  <button type="button" className="gb-hw-btn" onClick={() => setStage('ready')} data-testid="vin-again"><Ico n="again" /> Try again</button>
                </div>
              </>
            ) : (
              <>
                <p className="vin-hint">{notes.length ? 'Fix a note: tap it, then move it up or down, or take it out.' : 'No notes heard. Try again: hum a little louder, one clear note at a time.'}</p>
                <div className="vin-notes" data-testid="vin-notes">
                  {notes.map((n, i) => (
                    <button key={i} type="button" className={`vin-note${pick === i ? ' on' : ''}`} style={{ left: `${(n.step / nSteps) * 100}%`, width: `${Math.max(3, (n.len / nSteps) * 100)}%` }}
                      onClick={() => setPick(pick === i ? null : i)} data-testid="vin-note">{midiName(n.midi, flats)}</button>
                  ))}
                </div>
                {pick !== null && notes[pick] && (
                  <div className="vin-row">
                    <button type="button" className="gb-hw-btn" onClick={() => setNotes(ns => ns.map((n, i) => (i === pick ? { ...n, midi: moveInKey(n.midi, 1, rootPc, beat.minor) } : n)))}><Ico n="up" /> Up</button>
                    <button type="button" className="gb-hw-btn" onClick={() => setNotes(ns => ns.map((n, i) => (i === pick ? { ...n, midi: moveInKey(n.midi, -1, rootPc, beat.minor) } : n)))}><Ico n="down" /> Down</button>
                    <button type="button" className="gb-hw-btn" onClick={() => { setNotes(ns => ns.filter((_, i) => i !== pick)); setPick(null) }}><Ico n="trash" /> Take it out</button>
                  </div>
                )}
                <div className="vin-row">
                  <button type="button" className="gb-hw-btn accent-on vin-big" disabled={!notes.length} onClick={keepBass} data-testid="vin-keep-bass">Keep: put it on the Bass</button>
                  <button type="button" className="gb-hw-btn" onClick={() => setStage('ready')} data-testid="vin-again"><Ico n="again" /> Try again</button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
