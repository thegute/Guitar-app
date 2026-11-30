// "A beat for my song" floating card (owner 2026-11-29): bring it up over a neck or a scale and jam. It follows the
// song's (or Jam's) chords and key, or a suggested change in the key, or your own; Play / Stop with a count-in; follows
// Play's speed slider; Simpler / Busier, a fill every 4 bars, bass on/off, just drums or the full band, Different beat;
// Open in beat maker; Save with the song. It drives Gemini's Pocket Band engine (one clock, no clashing beats).
import { useEffect, useMemo, useState } from 'react'
import { Ico } from '../components/Icon'
import { audio } from '../audio/engine'
import { loadKit } from '../audio/drums'
import { scheduleCountIn } from '../audio/metronome'
import { planCountIn } from '../engine/clock'
import { jamProgression } from '../tabs/fromProgression'
import { KEYS } from '../theory/notes'
import { loadBeat, saveBeat } from '../studio/beat'
import { openJam } from '../nav'
import { pocketEngine } from './PocketBandCard'
import type { FloatCtx } from './bus'
import {
  busier, different, grooveById, groupFor, keyOf, ladder, loadSongBeat, parseChords, saveSongBeat, simpler, STYLE_GROUPS,
  suggestions, toBeat, type ChordSource, type SongBeat,
} from './songBeat'

const startedHere = { on: false }

function keyFromCtx(c: FloatCtx): { root: string; minor: boolean } | null {
  if (c.songKey) return c.songKey
  const m = c.keyName && /^([A-G][#b]?)\s*(m(?!aj)|min)?/i.exec(c.keyName)
  return m ? { root: m[1], minor: !!m[2] } : null
}

export function SongBeatBody({ ctx }: { ctx: FloatCtx }) {
  const [, bump] = useState(0)
  useEffect(() => pocketEngine.onChange(() => bump(n => n + 1)), [])
  // what the song / Jam offers, kept while the band plays (the band takes over the cards' "now" info then)
  const [song, setSong] = useState<{ id?: string; title?: string; chords: string[]; key: { root: string; minor: boolean } | null; bpm?: number }>(
    () => ({ id: ctx.songId, title: ctx.title, chords: ctx.songChords ?? [], key: keyFromCtx(ctx), bpm: ctx.bpm }))
  useEffect(() => {
    if (ctx.songChords?.length && (ctx.songId !== song.id || ctx.songChords.join() !== song.chords.join()))
      setSong({ id: ctx.songId, title: ctx.title, chords: ctx.songChords, key: keyFromCtx(ctx), bpm: ctx.bpm })
  }, [ctx.songId, ctx.songChords, ctx.title]) // eslint-disable-line react-hooks/exhaustive-deps
  const jam = useMemo(() => jamProgression(), [])
  const saved = song.id ? loadSongBeat(song.id) : null

  const firstSource: ChordSource = saved?.source ?? (song.chords.length ? 'song' : jam ? 'jam' : 'suggest')
  const [source, setSource] = useState<ChordSource>(firstSource)
  const [own, setOwn] = useState(saved?.own ?? '')
  const jamKey = jam ? { root: jam.tonic, minor: /min|aeolian|dorian|phrygian/i.test(jam.mode) } : null
  const [key, setKey] = useState<{ root: string; minor: boolean }>(() =>
    saved?.root ? { root: saved.root, minor: !!saved.minor } : song.key ?? keyOf(song.chords) ?? jamKey ?? { root: 'G', minor: false })
  const sugs = suggestions(key.root, key.minor)
  const [sugId, setSugId] = useState(sugs[0].id)
  const [groove, setGroove] = useState(() => saved?.groove ?? ladder(groupFor(ctx.band?.style))[1]?.id ?? 'pop')
  const [fill, setFill] = useState(saved?.fill ?? true)
  const [bass, setBass] = useState(saved?.bass ?? true)
  const [band, setBand] = useState(saved?.band ?? false)
  const [countIn, setCountIn] = useState(true)
  const [ownBpm, setOwnBpm] = useState(() => Math.round(ctx.bpm ? ctx.bpm * (ctx.speed ?? 1) : jam?.bpm ?? 92))
  const [note, setNote] = useState('')
  const [starting, setStarting] = useState(0)

  const chords = source === 'song' && song.chords.length ? song.chords
    : source === 'jam' && jam ? jam.chords.map(c => c.symbol)
      : source === 'own' ? parseChords(own)
        : (sugs.find(s => s.id === sugId) ?? sugs[0]).chords
  // the key that goes with the chords in use (the song's, Jam's, the one you picked, or your own chords' first chord)
  const useKey = source === 'song' && song.chords.length ? song.key ?? keyOf(chords) ?? key
    : source === 'jam' && jamKey ? jamKey : source === 'own' ? keyOf(chords) ?? key : key
  // follows Play's speed slider while you're on Play
  // (kept from the last time Play said it: while the band plays, the cards' "now" info comes from the band)
  const [followBpm, setFollowBpm] = useState<number | null>(() => (ctx.speed !== undefined && ctx.bpm ? Math.round(ctx.bpm * ctx.speed) : null))
  useEffect(() => { if (ctx.speed !== undefined && ctx.bpm) setFollowBpm(Math.round(ctx.bpm * ctx.speed)) }, [ctx.speed, ctx.bpm])
  const bpm = followBpm ?? ownBpm
  const g = grooveById(groove)
  const playing = pocketEngine.playing && pocketEngine.owner === 'band'

  const cfg = () => ({
    bpm, drumsOn: true, drumSource: 'groove' as const, grooveId: groove, kitId: g.kit ?? 'studio', autoFill: (fill ? 4 : 0) as 0 | 4,
    mode: 'prog' as const, chords: chords.length ? chords : [`${useKey.root}${useKey.minor ? 'm' : ''}`], root: useKey.root, quality: useKey.minor ? 'min' : 'maj',
    bassOn: bass, chordsOn: band, droneOn: false, clickOn: false, gapMode: 0 as const,
  })
  // changes while it plays go straight to the band
  useEffect(() => { if (playing) pocketEngine.set(cfg()) }, [bpm, groove, fill, bass, band, chords.join(' '), useKey.root, useKey.minor]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    pocketEngine.set(cfg())
    void loadKit(g.kit ?? 'studio')
    startedHere.on = true
    if (!countIn) { pocketEngine.start('band'); return }
    const ctxA = audio()
    void ctxA.resume()
    const plan = planCountIn({ beats: 4, bpm, meter: 4 })
    const t = ctxA.currentTime + 0.08
    scheduleCountIn(t, plan, 'wood', 1)
    setStarting(4)
    const beat = 60 / bpm
    for (let k = 1; k < 4; k++) setTimeout(() => setStarting(4 - k), k * beat * 1000)
    // start the band so its first beat lands right after the 4th click (on the audio clock)
    setTimeout(() => {
      setStarting(0)
      pocketEngine.start('band')
      const firstAt = t + plan.durationSec
      ;(pocketEngine as unknown as { nextStepTime: number }).nextStepTime = Math.max(audio().currentTime + 0.01, firstAt)
    }, Math.max(0, (plan.durationSec - 0.15) * 1000))
  }
  const toggle = () => (playing ? pocketEngine.stop() : starting ? undefined : start())
  // closing the card stops the band it started (not one the Pocket Band card started)
  useEffect(() => () => { if (startedHere.on && pocketEngine.playing) pocketEngine.stop(); startedHere.on = false }, [])

  const openInBeatMaker = () => {
    pocketEngine.stop()
    const b = toBeat({ groove, chords, bpm, root: useKey.root, minor: useKey.minor, bass, name: song.title ? `Beat for ${song.title}` : 'Beat for my song' }, loadBeat())
    saveBeat(b)
    try { localStorage.setItem('kg:studioStage', '"deck"') } catch { /* private */ }
    openJam('beats', { fullPage: true })
  }
  const save = () => {
    if (!song.id) return
    const sb: SongBeat = { groove, chords, source, fill, bass, band, own, root: useKey.root, minor: useKey.minor }
    saveSongBeat(song.id, sb)
    setNote(`Saved with ${song.title ?? 'the song'}: it comes back when you open this card on it.`)
    setTimeout(() => setNote(''), 3500)
  }

  return (
    <div className="stack small sbeat" style={{ gap: 6 }} data-testid="fc-songbeat">
      <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className={`btn${playing ? ' on' : ' primary'}`} onClick={toggle} data-testid="sb-play" aria-label={playing ? 'Stop' : 'Play'}>
          <Ico n={playing ? 'stop' : 'play'} fill /> {starting ? `${starting}…` : playing ? 'Stop' : 'Play'}
        </button>
        <label className="row" style={{ gap: 4, alignItems: 'center' }}>
          <input type="checkbox" checked={countIn} onChange={e => setCountIn(e.target.checked)} data-testid="sb-countin" /> Count-in
        </label>
        {followBpm
          ? <span className="muted" data-testid="sb-bpm">{bpm} BPM · follows your speed</span>
          : <span className="row" style={{ gap: 3, alignItems: 'center' }}>
              <button className="btn sm ghost" onClick={() => setOwnBpm(v => Math.max(40, v - 4))} aria-label="Slower">−</button>
              <b data-testid="sb-bpm">{bpm}</b>
              <button className="btn sm ghost" onClick={() => setOwnBpm(v => Math.min(220, v + 4))} aria-label="Faster">+</button>
            </span>}
      </div>

      <label className="stack" style={{ gap: 2 }}>
        <span className="muted">Chords</span>
        <select className="select sm" value={source === 'suggest' ? `s:${sugId}` : source} data-testid="sb-source"
          onChange={e => { const v = e.target.value; if (v.startsWith('s:')) { setSource('suggest'); setSugId(v.slice(2)) } else setSource(v as ChordSource) }}>
          {song.chords.length > 0 && <option value="song">This song: {song.chords.slice(0, 6).join(' ')}{song.chords.length > 6 ? ' …' : ''}</option>}
          {jam && <option value="jam">Jam's chords: {jam.chords.slice(0, 6).map(c => c.symbol).join(' ')}</option>}
          <optgroup label={`Suggested in ${key.root} ${key.minor ? 'minor' : 'major'}`}>
            {sugs.map(s => <option key={s.id} value={`s:${s.id}`}>{s.label} ({s.chords.join(' ')})</option>)}
          </optgroup>
          <option value="own">My own changes…</option>
        </select>
      </label>
      {source === 'own' && (
        <input className="input sm" placeholder="Type chords, e.g. G D Em C" value={own} onChange={e => setOwn(e.target.value)} data-testid="sb-own" />
      )}
      {source === 'suggest' && (
        <label className="row" style={{ gap: 4, alignItems: 'center' }}>
          <span className="muted">Key</span>
          <select className="select sm" style={{ width: 'auto' }} value={`${key.root}${key.minor ? 'm' : ''}`} data-testid="sb-key"
            onChange={e => { const v = e.target.value; setKey({ root: v.replace(/m$/, ''), minor: v.endsWith('m') }) }}>
            <optgroup label="Major">{KEYS.map(r => <option key={r} value={r}>{r} major</option>)}</optgroup>
            <optgroup label="Minor">{KEYS.map(r => <option key={`${r}m`} value={`${r}m`}>{r} minor</option>)}</optgroup>
          </select>
        </label>
      )}
      <div className="sbeat-chords" data-testid="sb-chords">
        {chords.length ? chords.map((c, i) => <span key={i} className={`chip${playing && pocketEngine.cfg.chords.length && i === pocketEngine.bar % chords.length ? ' on' : ''}`} data-chord={c}>{c}</span>)
          : <span className="muted">Type some chords above.</span>}
      </div>

      <div className="row" style={{ gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
        <select className="select sm" style={{ width: 'auto' }} value={g.group} aria-label="Style" data-testid="sb-style"
          onChange={e => setGroove(ladder(e.target.value)[1]?.id ?? ladder(e.target.value)[0].id)}>
          {STYLE_GROUPS.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <span className="muted" data-testid="sb-groove">{g.label}</span>
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <button className="btn sm" onClick={() => setGroove(simpler(groove))} data-testid="sb-simpler">Simpler</button>
        <button className="btn sm" onClick={() => setGroove(busier(groove))} data-testid="sb-busier">Busier</button>
        <button className="btn sm" onClick={() => setGroove(different(groove))} data-testid="sb-different"><Ico n="shuffle" /> Different beat</button>
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <button className="btn sm" aria-pressed={fill} onClick={() => setFill(!fill)} data-testid="sb-fill">Fill every 4 bars</button>
        <button className="btn sm" aria-pressed={bass} onClick={() => setBass(!bass)} data-testid="sb-bass">Bass</button>
        <span className="seg" role="group" aria-label="Band">
          <button className="btn sm" aria-pressed={!band} onClick={() => setBand(false)} data-testid="sb-drums-only">Just drums</button>
          <button className="btn sm" aria-pressed={band} onClick={() => setBand(true)} data-testid="sb-full-band">Full band</button>
        </span>
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <button className="btn sm" onClick={openInBeatMaker} data-testid="sb-open-beatmaker"><Ico n="drum" /> Open in beat maker</button>
        {song.id && <button className="btn sm" onClick={save} data-testid="sb-save"><Ico n="save" /> Save with the song</button>}
      </div>
      {note && <span className="muted" role="status">{note}</span>}
    </div>
  )
}
