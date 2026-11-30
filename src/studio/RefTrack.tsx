// Reference track (owner 2026-11-29, gap 5: "I want to be able to upload a YouTube song"): bring in a song you love and
// compare your beat with it, the habit every good producer has. Paste a YouTube link (it plays here and KGuitar records
// the part you play, like Get a sound) or pick a file. Then: loop the part you want, flip My beat / The song / Both at
// matched loudness, and take its tempo and key for your beat. The song stays on this phone (in memory while the app is
// open); nothing is uploaded.
import { useEffect, useRef, useState } from 'react'
import { audio, route } from '../audio/engine'
import { analyse } from '../audio/tempo'
import { Ico } from '../components/Icon'
import { YouTubePlayer } from '../components/YouTubePlayer'
import { startGrab, type GrabSession } from '../scan/grab'
import { soundKey } from './analyse'
import type { Beat } from './beat'
import { decodeFile } from './GetSound'
import type { StudioTransport } from './transport'
import { onRefSong, refSong, setRefSong, type RefSong } from './refStore'
export { refSong, setRefSong, type RefSong }

type SetBeat = (f: Beat | ((b: Beat) => Beat), remember?: boolean) => void
type Hear = 'beat' | 'song' | 'both'

/** loudness-match: the gain that brings the loop to about the level of a finished beat (RMS ≈ 0.12) */
export function matchGain(x: Float32Array, from: number, to: number, sr: number): number {
  const a = Math.max(0, Math.floor(from * sr)), b = Math.min(x.length, Math.floor(to * sr))
  let e = 0, n = 0
  for (let i = a; i < b; i += 4) { e += x[i] * x[i]; n++ }
  const rms = Math.sqrt(e / Math.max(1, n))
  return rms > 1e-4 ? Math.max(0.05, Math.min(6, 0.12 / rms)) : 1
}

export function makeRef(x: Float32Array, sr: number, name: string): RefSong {
  const a = analyse(x, sr)
  const k = soundKey(x, sr)
  const to = Math.min(x.length / sr, 16)
  return { x, sr, name, bpm: a && a.confidence > 0.15 ? Math.round(a.bpm) : null, key: k && k.sure > 0.05 ? { root: k.key.root, minor: k.key.minor } : null, from: 0, to, gain: matchGain(x, 0, to, sr) }
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function RefTrack({ t, beat, setBeat, playing, play }: { t: StudioTransport; beat: Beat; setBeat: SetBeat; playing: boolean; play: (countIn?: number) => void }) {
  const [ref, setRef] = useState<RefSong | null>(refSong)
  useEffect(() => onRefSong(() => setRef(refSong())), [])
  const [link, setLink] = useState<string | undefined>()
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [rec, setRec] = useState<number | null>(null)
  const [hear, setHear] = useState<Hear>('beat')
  const grab = useRef<GrabSession | null>(null)
  const src = useRef<AudioBufferSourceNode | null>(null)
  const gain = useRef<GainNode | null>(null)

  // the song loop: playing whenever we hear it, at matched loudness
  const stopSong = () => { try { src.current?.stop() } catch { /* stopped */ } src.current = null }
  const startSong = (r: RefSong) => {
    stopSong()
    const ctx = audio()
    const b = ctx.createBuffer(1, r.x.length, r.sr)
    b.copyToChannel(r.x as Float32Array<ArrayBuffer>, 0)
    const s = ctx.createBufferSource()
    s.buffer = b
    s.loop = true
    s.loopStart = r.from
    s.loopEnd = Math.max(r.from + 0.5, r.to)
    if (!gain.current) { gain.current = ctx.createGain(); gain.current.connect(route('band', 'loops')) }
    s.connect(gain.current)
    s.start(ctx.currentTime + 0.02, r.from)
    src.current = s
  }
  useEffect(() => {
    const ctx = audio()
    const now = ctx.currentTime
    const songOn = !!ref && hear !== 'beat'
    if (songOn && !src.current) startSong(ref!)
    if (!songOn) stopSong()
    if (gain.current) gain.current.gain.setTargetAtTime(songOn ? ref!.gain : 0, now, 0.03)
    t.beatBus.gain.setTargetAtTime(hear === 'song' ? 0 : 1, now, 0.03)
  }, [hear, ref]) // eslint-disable-line react-hooks/exhaustive-deps
  // the loop or level changed: restart the song from the new start
  useEffect(() => { if (ref && hear !== 'beat') startSong(ref) }, [ref?.from, ref?.to]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { stopSong(); t.beatBus.gain.setTargetAtTime(1, audio().currentTime, 0.03); void grab.current?.stop().catch(() => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (rec === null) return
    const id = setInterval(() => setRec(s => (s === null ? s : s + 1)), 1000)
    return () => clearInterval(id)
  }, [rec === null]) // eslint-disable-line react-hooks/exhaustive-deps

  const take = (x: Float32Array, sr: number, name: string) => {
    if (x.length < sr * 2) { setMsg('That was too short: get at least a few seconds.'); return }
    const r = makeRef(x, sr, name)
    setRefSong(r)
    setHear('song')
    setMsg('')
  }
  const startRec = async () => {
    setMsg('')
    try {
      grab.current = await startGrab({ fps: 0.5, seconds: 75 })
      grab.current.onStopped(() => void stopRec())
      setRec(0)
    } catch (e) { setMsg(e instanceof Error ? e.message : "Recording didn't start.") }
  }
  const stopRec = async () => {
    const g = grab.current
    grab.current = null
    setRec(null)
    if (!g) return
    setBusy(true); setMsg('Getting the sound…')
    try {
      const got = await g.stop()
      if (!got.sound || got.sound.x.length < got.sound.sr) throw new Error('Nothing was heard. Play the video while recording (on a computer, share this tab with "Share tab audio").')
      take(got.sound.x, got.sound.sr, 'From YouTube')
    } catch (e) { setMsg(e instanceof Error ? e.message : 'It stopped.') }
    setBusy(false)
  }
  const pickFile = async (f?: File) => {
    if (!f) return
    setBusy(true); setMsg('Reading the song…')
    try {
      const c = await decodeFile(f)
      const m = c.chans.length === 1 ? c.chans[0] : c.chans[0].map((v, i) => (v + c.chans[1][i]) / 2)
      take(m, c.sr, c.name)
    } catch (e) { setMsg(e instanceof Error ? e.message : 'It could not be read.') }
    setBusy(false)
  }
  const setLoop = (from: number, to: number) => {
    if (!ref) return
    const len = ref.x.length / ref.sr
    const a = Math.max(0, Math.min(len - 1, from)), b = Math.max(a + 1, Math.min(len, to))
    setRefSong({ ...ref, from: a, to: b, gain: matchGain(ref.x, a, b, ref.sr) })
  }

  if (!ref) {
    return (
      <div className="stack ref-track" style={{ gap: 8 }} data-testid="ref-track">
        <p className="small" style={{ margin: 0 }}>Bring in a song you love and compare your beat with it: is your kick as big, your hats as bright, your tempo the same? It stays on this phone.</p>
        <YouTubePlayer url={link} onUrl={setLink} note="Paste a YouTube link. Play the part you want to compare with, then tap Record it (up to 75 s): KGuitar records only the sound." />
        {link && (rec === null
          ? <button className="btn primary" onClick={() => void startRec()} disabled={busy} data-testid="ref-rec"><Ico n="record" /> Record it</button>
          : <button className="btn primary on" onClick={() => void stopRec()} data-testid="ref-stop"><Ico n="stop" fill /> Stop ({mmss(rec)})</button>)}
        <label className="btn" style={{ justifySelf: 'start' }} data-testid="ref-file">
          <Ico n="file" /> Or pick a song file
          <input type="file" accept="audio/*,video/*" hidden onChange={e => void pickFile(e.target.files?.[0])} />
        </label>
        {msg && <p className="small" role="status" style={{ margin: 0 }}>{msg}</p>}
      </div>
    )
  }
  const len = ref.x.length / ref.sr
  return (
    <div className="stack ref-track" style={{ gap: 10 }} data-testid="ref-track">
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <b className="small">{ref.name}</b>
        <span className="small muted">{mmss(len)}</span>
        <button className="btn sm ghost" onClick={() => { setHear('beat'); setRefSong(null) }} data-testid="ref-change">Use another song</button>
      </div>
      <div className="seg ref-hear" role="group" aria-label="What to hear">
        {([['beat', 'My beat'], ['song', 'The song'], ['both', 'Both']] as [Hear, string][]).map(([k, l]) => (
          <button key={k} aria-pressed={hear === k} onClick={() => { setHear(k); if (k !== 'song' && !playing) play(0) }} data-testid={`ref-hear-${k}`}>{l}</button>
        ))}
      </div>
      <p className="small muted" style={{ margin: 0 }}>Flip back and forth while both play: the song is turned to about the loudness of a finished beat, so you compare the sound, not the volume.</p>
      <label className="ref-row"><span className="small">Loop from</span>
        <input type="range" min={0} max={Math.max(1, len - 1)} step={0.1} value={ref.from} onChange={e => setLoop(Number(e.target.value), ref.to + (Number(e.target.value) - ref.from))} aria-label="Loop start" data-testid="ref-from" />
        <span className="small tabular">{mmss(ref.from)}</span></label>
      <label className="ref-row"><span className="small">Loop length</span>
        <input type="range" min={1} max={Math.max(2, Math.min(60, len - ref.from))} step={0.1} value={ref.to - ref.from} onChange={e => setLoop(ref.from, ref.from + Number(e.target.value))} aria-label="Loop length" data-testid="ref-len" />
        <span className="small tabular">{(ref.to - ref.from).toFixed(1)} s</span></label>
      <label className="ref-row"><span className="small">Song level</span>
        <input type="range" min={0.05} max={6} step={0.05} value={ref.gain} onChange={e => setRefSong({ ...ref, gain: Number(e.target.value) })} aria-label="Song level" />
        <button className="btn sm ghost" onClick={() => setRefSong({ ...ref, gain: matchGain(ref.x, ref.from, ref.to, ref.sr) })}>Match</button></label>
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }} data-testid="ref-facts">
        <span className="small">Tempo: <b>{ref.bpm ? `about ${ref.bpm} BPM` : 'not sure'}</b></span>
        {ref.bpm && ref.bpm !== beat.bpm && <button className="btn sm" onClick={() => setBeat(b => ({ ...b, bpm: ref.bpm! }))} data-testid="ref-use-tempo">Use {ref.bpm} BPM</button>}
        <span className="small">Key: <b>{ref.key ? `${ref.key.root} ${ref.key.minor ? 'minor' : 'major'}` : 'not sure'}</b></span>
        {ref.key && (ref.key.root !== beat.key || ref.key.minor !== beat.minor) && <button className="btn sm" onClick={() => setBeat(b => ({ ...b, key: ref.key!.root, minor: ref.key!.minor }))} data-testid="ref-use-key">Use this key</button>}
        {ref.key && <button className="btn sm ghost" onClick={() => void import('../link/beatLinks').then(m => { m.beatToJam({ key: ref.key!.root, minor: ref.key!.minor, bpm: ref.bpm ?? beat.bpm }); setMsg(`Jam and Scales are now in ${ref.key!.root} ${ref.key!.minor ? 'minor' : 'major'}: solo over the song with the right scale.`) })} data-testid="ref-to-jam">Key to Jam & Scales</button>}
      </div>
      {msg && <p className="small" role="status" style={{ margin: 0 }}>{msg}</p>}
      <p className="small muted" style={{ margin: 0 }}>Listen for: how loud the kick is next to the snare, how bright the hats are, how much low end, and how busy each bar is. Then change one thing in your beat and flip again.</p>
    </div>
  )
}
