// What Claude added to Gemini's Pocket Band window (owner 2026-11-29), kept small: an App / Google AI switch and one
// "More" menu next to Play; the Make-a-backing-track box and the Google AI box open only when asked for; the bubble
// gets Play/Stop and the App/AI switch. Logic in bandExtras.ts.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Ico } from '../components/Icon'
import { openGear } from '../nav'
import type { FloatCtx } from './bus'
import {
  applyFollow, bandPlaying, countingIn, extras, googleState, hasSaved, makeBacking, noteCtx, onExtras, openInBeatMaker, saveWithSong,
  setExtras, setSource, songSeen, toggleBand, tweak, type BandSource, type GoogleOpts,
} from './bandExtras'
import { pocketEngine } from './PocketBandCard'

/** re-render on band / extras changes */
export function useBandExtras(ctx?: FloatCtx) {
  const [, bump] = useState(0)
  useEffect(() => { const f = () => bump(n => n + 1); const a = onExtras(f), b = pocketEngine.onChange(f); return () => { a(); b() } }, [])
  useEffect(() => { if (ctx) noteCtx(ctx) })
  return extras()
}

/** Play / Stop (with the count-in number) for either band */
export function BandPlayButton({ testId = 'band-play' }: { testId?: string }) {
  const n = countingIn()
  const on = bandPlaying()
  return (
    <button className={`btn sm${on ? ' on' : ' primary'}`} onClick={toggleBand} data-testid={testId} aria-label={on ? 'Stop' : 'Play'}>
      <Ico n={on && !n ? 'stop' : 'play'} fill /> {n ? `${n}…` : on ? 'Stop' : 'Play'}
    </button>
  )
}

export function SourceSelect({ small }: { small?: boolean }) {
  const ex = extras()
  return (
    <select className="select sm" style={{ width: 'auto', maxWidth: small ? 92 : 120 }} value={ex.source} aria-label="Who plays: the app's band or Google AI"
      onChange={e => setSource(e.target.value as BandSource)} data-testid={small ? 'band-src-bubble' : 'band-src'} data-no-drag>
      <option value="app">App band</option>
      <option value="google">Google AI</option>
    </select>
  )
}

/** the "More" menu: Make me a backing track, Follow my song, Count-in, Open in beat maker, Save with the song */
export function BandMoreMenu({ onMake }: { onMake: () => void }) {
  const ex = extras()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const wrap = useRef<HTMLSpanElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  // the menu sits on top of everything (outside the card, so the card's edge never cuts it off), kept on screen
  const [at, setAt] = useState<{ left: number; top: number }>({ left: 0, top: 0 })
  const place = () => {
    const r = wrap.current?.getBoundingClientRect()
    if (!r) return
    const w = 240
    setAt({ left: Math.max(8, Math.min(r.right - w, innerWidth - w - 8)), top: Math.min(r.bottom + 4, innerHeight - 260) })
  }
  useEffect(() => {
    if (!open) return
    const f = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('pointerdown', f)
    return () => removeEventListener('pointerdown', f)
  }, [open])
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(''), 3000); return () => clearTimeout(id) }, [note])
  const song = songSeen()
  const item = (label: string, act: () => void, opts: { on?: boolean; testId?: string; disabled?: boolean } = {}) => (
    <button className={`fc-menu-item${opts.on ? ' on' : ''}`} role="menuitem" disabled={opts.disabled} data-testid={opts.testId}
      onClick={() => { act(); setOpen(false) }}>{opts.on !== undefined ? (opts.on ? '✓ ' : '  ') : ''}{label}</button>
  )
  return (
    <span className="fc-menu-wrap" ref={wrap} data-no-drag>
      <button className="btn sm ghost" aria-expanded={open} onClick={() => { place(); setOpen(o => !o) }} data-testid="band-more">More ▾</button>
      {open && createPortal(
        <div className="fc-menu-pop" role="menu" data-testid="band-more-pop" ref={pop} data-no-drag
          style={{ position: 'fixed', left: at.left, top: at.top, right: 'auto', width: 240, zIndex: 9500 }}>
          {item('Make me a backing track…', onMake, { testId: 'band-make' })}
          <div className="fc-menu-sep" />
          {item(song.chords.length ? `Follow my song (${song.title ?? 'its chords'})` : 'Follow my song (key and speed)', () => { setExtras({ follow: !ex.follow }); if (!ex.follow) applyFollow() }, { on: ex.follow, testId: 'band-follow' })}
          {item('Count-in before it starts', () => setExtras({ countIn: !ex.countIn }), { on: ex.countIn, testId: 'band-countin' })}
          <div className="fc-menu-sep" />
          {item('Open in beat maker', openInBeatMaker, { testId: 'band-open-beatmaker', disabled: ex.source === 'google' })}
          {item(song.id ? `Save with ${song.title ?? 'the song'}` : 'Save with the song (open a song in Play)', () => setNote(saveWithSong() ? 'Saved: it comes back when you open this song.' : ''), { testId: 'band-save', disabled: !song.id })}
        </div>, document.body)}
      {note && <span className="band-note" role="status">{note}</span>}
      {!note && song.id && hasSaved(song.id) && <span className="band-note muted" title="This song has its own band settings">saved</span>}
    </span>
  )
}

/** Make me a backing track: a few words (or nothing), then quick changes */
export function BandMakeBox({ onHide }: { onHide: () => void }) {
  const ex = extras()
  const [words, setWords] = useState(ex.source === 'google' ? ex.google.words : '')
  const google = ex.source === 'google'
  return (
    <div className="band-box stack" style={{ gap: 5 }} data-testid="band-make-box">
      <div className="row" style={{ gap: 4, alignItems: 'center' }}>
        <b style={{ flex: 1 }}>Make me a backing track</b>
        <button className="btn sm ghost" onClick={onHide} aria-label="Hide this box">Hide</button>
      </div>
      <div className="row" style={{ gap: 4 }}>
        <input className="input sm" style={{ flex: 1, minWidth: 0 }} value={words} onChange={e => setWords(e.target.value)} data-testid="band-make-words"
          placeholder={google ? 'e.g. dreamy indie, warm keys' : 'e.g. slow bluesy shuffle in A (or leave empty)'}
          onKeyDown={e => { if (e.key === 'Enter') makeBacking(words) }} />
        <button className="btn sm primary" onClick={() => makeBacking(words)} data-testid="band-make-go">Make it</button>
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <button className="btn sm" onClick={() => tweak('energy')} data-testid="band-tweak-energy">More energy</button>
        <button className="btn sm" onClick={() => tweak('calm')} data-testid="band-tweak-calm">Calmer</button>
        <button className="btn sm" onClick={() => tweak('style')} data-testid="band-tweak-style">Different style</button>
        <button className="btn sm" onClick={() => tweak('beat')} data-testid="band-tweak-beat">{google ? 'Brighter / darker' : 'Different beat'}</button>
      </div>
    </div>
  )
}

/** Google AI band: what Google hears and how it plays (in place of the app band's controls) */
export function GoogleBandBox() {
  const ex = extras()
  const g = ex.google
  const st = googleState()
  const set = (p: Partial<GoogleOpts>) => setExtras({ google: { ...g, ...p } })
  const c = pocketEngine.cfg
  return (
    <div className="stack" style={{ gap: 6 }} data-testid="band-google">
      {!st.hasKey && (
        <p className="small" style={{ margin: 0 }}>Google AI needs your free Gemini key. <button className="link-btn" onClick={() => openGear('you')}>Add it in Settings → You → AI helper</button></p>
      )}
      <span className="muted small">Plays in {c.root} {['min', 'm7', 'dorian'].includes(c.quality) ? 'minor' : 'major'} at {c.bpm} BPM. It follows the key and speed, not each chord change.</span>
      <input className="input sm" value={g.words} onChange={e => set({ words: e.target.value })} placeholder="Style words, e.g. warm soul, Rhodes, brushes" data-testid="band-google-words" />
      <div className="row" style={{ gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
        <select className="select sm" style={{ width: 'auto' }} value={g.band} onChange={e => set({ band: e.target.value as GoogleOpts['band'] })} aria-label="Band" data-testid="band-google-band">
          <option value="full">Full band</option>
          <option value="lessDrums">Drums off</option>
          <option value="lessBass">Bass off</option>
          <option value="bassDrums">Just bass and drums</option>
        </select>
        <label className="row small" style={{ gap: 4, alignItems: 'center', flex: '1 1 90px' }}>Busy
          <input type="range" min={0} max={100} value={Math.round(g.density * 100)} onChange={e => set({ density: Number(e.target.value) / 100 })} style={{ flex: 1, minWidth: 50 }} />
        </label>
        <label className="row small" style={{ gap: 4, alignItems: 'center', flex: '1 1 90px' }}>Bright
          <input type="range" min={0} max={100} value={Math.round(g.brightness * 100)} onChange={e => set({ brightness: Number(e.target.value) / 100 })} style={{ flex: 1, minWidth: 50 }} />
        </label>
      </div>
      {st.msg && <span className="muted small" role="status" data-testid="band-google-status">{st.msg}</span>}
    </div>
  )
}

/** on the shrunk bubble: Play/Stop and App / AI, so it can keep playing with the window out of the way */
export function BandBubbleControls({ ctx }: { ctx: FloatCtx }) {
  useBandExtras(ctx)
  return (
    <span className="band-bubble-ctl row" style={{ gap: 4, alignItems: 'center' }} data-no-drag>
      <BandPlayButton testId="band-bubble-play" />
      <SourceSelect small />
    </span>
  )
}
