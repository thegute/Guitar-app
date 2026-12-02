// Create → Song → Tab: search YouTube right inside KGuitar (reusing kgx:youtube), preview the video,
// pick a section (From/To), optionally lock chords from a chord sheet, analyze melody + chords (Gemini video
// or uploaded/captured audio), fix up any note/chord in a quick editor, arrange into Beginner or Regular
// chord-melody tabs in any of the 8 fingerstyle styles, and get Song-to-Course Coach prep lessons.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useInstrument } from '../instrument'
import { symbolToProgChord, type Difficulty } from '../compose'
import { FINGERSTYLE_IDS, style as styleOf, type StyleId } from '../compose/styles'
import { extractSeedMotif } from '../compose/line'
import { saveSong, youtubeId, type SongDoc } from '../tabs/library'
import { flatten } from '../tabs/model'
import { keyPrefersFlats, midiName } from '../theory/notes'
import { activeSound, soundForProgram } from '../audio/pluck'
import { TabPlayer } from '../audio/tabPlayer'
import { Chips } from '../components/Controls'
import { TabView } from '../components/TabView'
import { HandShape } from '../components/HandShape'
import { YouTubePlayer } from '../components/YouTubePlayer'
import { handGroups } from '../play/handShape'
import { learnGo, openGear, openInPlay, openJam } from '../nav'
import { searchYouTubeSongs, type YtSearchResult } from './youtubeSearch'
import {
  analyzeAudioForChordMelody,
  analyzeYouTubeForChordMelody,
  applyChordSheetLock,
  arrangeDraftToTab,
  type SongAnalysisDraft,
} from './songArrange'
import { coursePrepForSong, saveMotif } from './store'

function parseTimeSec(s: string): number | undefined {
  const t = s.trim()
  if (!t) return undefined
  if (t.includes(':')) {
    const parts = t.split(':').map(Number)
    if (parts.some(Number.isNaN)) return undefined
    return parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0] * 3600 + parts[1] * 60 + parts[2]
  }
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

async function fileToBase64(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  const bytes = new Uint8Array(buf)
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(bin)
}

interface Props {
  initialQuery?: string
  onSaved?: () => void
}

export function SongToTab({ initialQuery, onSaved }: Props) {
  const inst = useInstrument()
  const [query, setQuery] = useState(initialQuery ?? '')
  const [searching, setSearching] = useState(false)
  const [searchErr, setSearchErr] = useState('')
  const [needYtKey, setNeedYtKey] = useState(false)
  const [results, setResults] = useState<YtSearchResult[]>([])

  const [ytUrl, setYtUrl] = useState<string | undefined>(undefined)
  const [pickedTitle, setPickedTitle] = useState('')
  const [urlInput, setUrlInput] = useState('')
  const [fromStr, setFromStr] = useState('')
  const [toStr, setToStr] = useState('')
  const [chordSheet, setChordSheet] = useState('')
  const [showSheetBox, setShowSheetBox] = useState(false)

  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')
  const [needGemini, setNeedGemini] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const [draft, setDraft] = useState<SongAnalysisDraft | null>(null)
  const [showFixup, setShowFixup] = useState(false)
  const [styleId, setStyleId] = useState<StyleId>('fingerstyle')
  const [difficulty, setDifficulty] = useState<Difficulty>('beginner')
  const [chordLayer, setChordLayer] = useState(true)
  const [showPima, setShowPima] = useState(true)
  const [toast, setToast] = useState('')

  const [playAt, setPlayAt] = useState(-1)
  const playerRef = useRef<TabPlayer | null>(null)
  useEffect(() => () => { abortRef.current?.abort(); playerRef.current?.stop() }, [])

  const flashToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(t => (t === msg ? '' : t)), 2600)
  }

  const doSearch = async () => {
    const q = query.trim()
    if (!q) return
    // If the user pasted a YouTube link straight into the search bar, load it immediately
    if (youtubeId(q)) {
      setYtUrl(q)
      setPickedTitle('YouTube song')
      setResults([])
      setSearchErr('')
      return
    }
    setSearching(true)
    setSearchErr('')
    setNeedYtKey(false)
    const res = await searchYouTubeSongs(q)
    setSearching(false)
    setResults(res.results)
    if (res.error) setSearchErr(res.error)
    if (res.needKey) setNeedYtKey(true)
  }

  const pickResult = (r: YtSearchResult) => {
    setYtUrl(`https://www.youtube.com/watch?v=${r.id}`)
    setPickedTitle(r.title)
    setErr('')
  }

  const runYouTubeAnalyze = async () => {
    if (!ytUrl) { setErr('Pick a YouTube song above or paste a YouTube URL first.'); return }
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setBusy(true)
    setErr('')
    setNeedGemini(false)
    setStatus('Listening to melody & chords with Gemini…')
    const res = await analyzeYouTubeForChordMelody({
      url: ytUrl,
      title: pickedTitle || 'YouTube song',
      fromSec: parseTimeSec(fromStr),
      toSec: parseTimeSec(toStr),
      signal: ac.signal,
    })
    setBusy(false)
    setStatus('')
    if (res.needGemini) setNeedGemini(true)
    if (res.error || !res.draft) { setErr(res.error ?? 'Could not analyze that video.'); return }
    let next = res.draft
    if (chordSheet.trim()) {
      const locked = applyChordSheetLock(next, chordSheet)
      if (locked) next = locked
    }
    setDraft(next)
    setShowFixup(false)
    flashToast(`Heard ${next.melody.length} melody notes in ${next.tonic}${next.minor ? 'm' : ''} (${next.bpm} BPM)`)
  }

  const runAudioUpload = async (file: File) => {
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setBusy(true)
    setErr('')
    setNeedGemini(false)
    setStatus(`Analyzing ${file.name}…`)
    try {
      const b64 = await fileToBase64(file)
      const res = await analyzeAudioForChordMelody({
        b64,
        mime: file.type || 'audio/mpeg',
        title: file.name.replace(/\.[^.]+$/, ''),
        youtubeUrl: ytUrl,
        signal: ac.signal,
      })
      if (res.needGemini) setNeedGemini(true)
      if (res.error || !res.draft) setErr(res.error ?? 'Could not analyze audio file.')
      else {
        let next = res.draft
        if (chordSheet.trim()) {
          const locked = applyChordSheetLock(next, chordSheet)
          if (locked) next = locked
        }
        setDraft(next)
        flashToast(`Analyzed ${next.title}`)
      }
    } finally {
      setBusy(false)
      setStatus('')
    }
  }

  // Build chord-melody arrangement from the edited draft
  const arranged = useMemo(() => {
    if (!draft) return null
    return arrangeDraftToTab(draft, {
      styleId,
      difficulty,
      chordLayer,
      tuning: inst.midis,
      instId: inst.id,
    })
  }, [draft, styleId, difficulty, chordLayer, inst.midis, inst.id])

  const track = arranged?.song.tracks[0]
  const flat = useMemo(() => (track ? flatten(track) : []), [track])
  const states = useMemo(() => new Uint8Array(flat.length), [flat])
  const groups = useMemo(() => (flat.length ? handGroups(flat, { inst: inst.id }) : []), [flat, inst.id])
  const prepLessons = useMemo(() => (arranged ? coursePrepForSong(arranged.song, styleId) : []), [arranged, styleId])

  const toggleHear = () => {
    if (!arranged) return
    const p = (playerRef.current ??= new TabPlayer())
    if (p.playing) { p.stop(); setPlayAt(-1); return }
    p.onStep = i => setPlayAt(i)
    p.onEnd = () => setPlayAt(-1)
    p.sound = activeSound(soundForProgram(arranged.song.tracks[0].program))
    p.play(flat, 0, arranged.song.tempo ?? 85)
    setPlayAt(0)
  }

  const nudgeNote = (idx: number, delta: number) => {
    if (!draft) return
    const nextMel = draft.melody.map((n, i) => (i === idx ? { ...n, midi: Math.max(40, Math.min(88, n.midi + delta)) } : n))
    setDraft({ ...draft, melody: nextMel })
  }

  const deleteNote = (idx: number) => {
    if (!draft || draft.melody.length <= 2) return
    setDraft({ ...draft, melody: draft.melody.filter((_, i) => i !== idx) })
  }

  const updateBarChord = (barIdx: number, val: string) => {
    if (!draft) return
    const next = draft.chords.slice()
    next[barIdx] = val
    setDraft({ ...draft, chords: next })
  }

  const lockChordsNow = () => {
    if (!draft || !chordSheet.trim()) return
    const locked = applyChordSheetLock(draft, chordSheet)
    if (!locked) { flashToast('No valid chord symbols found in that text.'); return }
    setDraft(locked)
    flashToast('Chords locked from your chord sheet!')
  }

  const openPlay = async () => {
    if (!arranged || !draft) return
    playerRef.current?.stop()
    setPlayAt(-1)
    const doc: SongDoc = {
      id: `create:yt:${Date.now().toString(36)}`,
      title: arranged.song.title,
      artist: draft.artist,
      source: 'jam',
      origin: 'scan',
      inst: inst.id,
      song: arranged.song,
      youtube: draft.youtubeUrl ?? ytUrl,
      key: { root: draft.tonic, minor: draft.minor },
      createMeta: {
        style: styleId,
        difficulty,
        chordLayer,
        part: 'melody',
        seed: 23,
        tonic: draft.tonic,
        mode: draft.minor ? 'minor' : 'major',
        chords: draft.chords,
      },
      updated: Date.now(),
    }
    await saveSong(doc)
    onSaved?.()
    openInPlay(doc)
  }

  const sendToJam = () => {
    if (!draft) return
    const prog = draft.chords.map(sym => symbolToProgChord(sym, draft.tonic, draft.meter))
    try {
      localStorage.setItem('kg:jamProg', JSON.stringify(prog))
      localStorage.setItem('kg:progKey', JSON.stringify(draft.tonic))
      localStorage.setItem('kg:progMode', JSON.stringify(draft.minor ? 'minor' : 'major'))
      localStorage.setItem('kg:progBpm', JSON.stringify(draft.bpm))
    } catch { /* ignore */ }
    openJam('jam')
  }

  return (
    <div className="stack" style={{ gap: 12 }}>
      {/* Step 1: Search YouTube directly in KGuitar */}
      <div className="panel stack" style={{ gap: 10 }} data-tour="create-yt-search">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <b>1. Search a song on YouTube</b>
          <span className="small muted">Uses your saved YouTube key · or paste any link</span>
        </div>
        <form className="row" style={{ gap: 6 }} onSubmit={e => { e.preventDefault(); void doSearch() }}>
          <input
            className="input"
            style={{ flex: 1 }}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search a song (e.g. Blackbird, Autumn Leaves, Let It Be) or paste YouTube URL…"
            aria-label="Search YouTube songs"
          />
          <button className="btn primary" type="submit" disabled={searching}>{searching ? 'Searching…' : 'Search'}</button>
        </form>

        {searchErr && (
          <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="small" style={{ color: 'var(--coral)' }}>{searchErr}</span>
            {needYtKey && <button className="btn sm" onClick={() => openGear('you')}>Open Settings → You</button>}
          </div>
        )}

        {results.length > 0 && (
          <div className="yt-results stack" style={{ gap: 6 }}>
            {results.map(r => (
              <button
                key={r.id}
                type="button"
                className="panel row"
                style={{ gap: 10, alignItems: 'center', textAlign: 'left', padding: 8, cursor: 'pointer', borderColor: ytUrl?.includes(r.id) ? 'var(--accent)' : undefined }}
                onClick={() => pickResult(r)}
              >
                <img src={r.thumb} alt="" style={{ width: 96, height: 54, objectFit: 'cover', borderRadius: 6, flex: 'none' }} />
                <div className="stack" style={{ gap: 2, minWidth: 0, flex: 1 }}>
                  <b className="small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</b>
                  <span className="small muted">
                    {r.channel}{r.durationLabel ? ` · ${r.durationLabel}` : ''}{!r.embeddable ? ' · opens in YouTube' : ''}
                  </span>
                </div>
                <span className="btn sm">Select</span>
              </button>
            ))}
          </div>
        )}

        {/* Direct URL + Audio Upload Row */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            className="input"
            style={{ flex: '1 1 200px' }}
            value={urlInput}
            onChange={e => setUrlInput(e.target.value)}
            placeholder="Or paste a YouTube URL directly…"
            aria-label="Paste YouTube URL"
          />
          <button className="btn sm" onClick={() => { if (youtubeId(urlInput)) { setYtUrl(urlInput.trim()); setPickedTitle('YouTube song'); setUrlInput('') } }}>Load link</button>
          <label className="btn sm" style={{ cursor: 'pointer' }}>
            Upload audio file
            <input type="file" accept="audio/*" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) void runAudioUpload(f) }} />
          </label>
        </div>
      </div>

      {/* Step 2: Preview video + Pick Section + Optional Chord-Sheet Lock + Analyze */}
      {ytUrl && (
        <div className="panel stack" style={{ gap: 10 }} data-tour="create-yt-analyze">
          <b>2. Preview &amp; pick the section to arrange</b>
          <YouTubePlayer url={ytUrl} onUrl={setYtUrl} note="Watch to find the Chorus or Verse times, then type From / To below." />
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label className="row small" style={{ gap: 4 }}>
              From
              <input className="input" style={{ width: 76 }} value={fromStr} onChange={e => setFromStr(e.target.value)} placeholder="0:30" />
            </label>
            <label className="row small" style={{ gap: 4 }}>
              To
              <input className="input" style={{ width: 76 }} value={toStr} onChange={e => setToStr(e.target.value)} placeholder="1:05" />
            </label>
            <button className="btn sm ghost" onClick={() => setShowSheetBox(v => !v)}>
              {showSheetBox ? 'Hide Chord-Sheet Lock' : '+ Optional: Lock chords from a chord sheet'}
            </button>
          </div>

          {showSheetBox && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="small muted">Paste chords (e.g. <code>G | D | Em | C</code> or chords over lyrics) — locks 100% accurate chords even on jazzy songs.</span>
              <textarea
                className="input"
                rows={3}
                value={chordSheet}
                onChange={e => setChordSheet(e.target.value)}
                placeholder="G | D | Em | C&#10;G | D | C | G"
              />
              {draft && <button className="btn sm" onClick={lockChordsNow}>Apply chord sheet to current draft</button>}
            </div>
          )}

          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="btn primary" disabled={busy} onClick={() => void runYouTubeAnalyze()}>
              {busy ? status || 'Analyzing…' : '✨ Analyze Melody & Chords → Chord Melody'}
            </button>
            {busy && <button className="btn sm" onClick={() => { abortRef.current?.abort(); setBusy(false) }}>Cancel</button>}
          </div>
          {err && (
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="small" style={{ color: 'var(--coral)' }}>{err}</span>
              {needGemini && <button className="btn sm" onClick={() => openGear('you')}>Set Gemini key</button>}
            </div>
          )}
        </div>
      )}

      {/* Step 3: Quick Fix-Up + Beginner/Regular Fingerstyle Arrangement + Song-to-Course Coach */}
      {draft && arranged && track && (
        <div className="panel stack" style={{ gap: 10 }} data-tour="create-yt-result">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <div className="stack" style={{ gap: 2 }}>
              <b>3. {draft.title}{draft.artist ? ` — ${draft.artist}` : ''}</b>
              <span className="small muted">{draft.sourceNote} · Key {draft.tonic}{draft.minor ? 'm' : ''} · {draft.bpm} BPM</span>
            </div>
            <button className="btn sm" onClick={() => setShowFixup(v => !v)}>
              {showFixup ? 'Hide Quick Fix-Up' : '✎ Quick Fix-Up (Notes & Chords)'}
            </button>
          </div>

          {showFixup && (
            <div className="panel stack" style={{ gap: 8, background: 'var(--bg)' }}>
              <b className="small">Fix bar chords</b>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {draft.chords.map((c, bi) => (
                  <label key={bi} className="row small" style={{ gap: 4 }}>
                    <span className="muted">B{bi + 1}</span>
                    <input className="input" style={{ width: 64, padding: '3px 6px' }} value={c} onChange={e => updateBarChord(bi, e.target.value)} />
                  </label>
                ))}
              </div>
              <b className="small">Nudge detected melody notes (±1 semitone, ±1 octave, or remove stray note)</b>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap', maxHeight: 160, overflowY: 'auto' }}>
                {draft.melody.slice(0, 48).map((n, idx) => (
                  <span key={idx} className="panel row" style={{ gap: 3, padding: '3px 6px', alignItems: 'center', fontSize: 12 }}>
                    <b>{midiName(n.midi)}</b>
                    <button className="btn sm ghost" style={{ padding: '0 4px' }} onClick={() => nudgeNote(idx, 1)} title="+1 semitone">+</button>
                    <button className="btn sm ghost" style={{ padding: '0 4px' }} onClick={() => nudgeNote(idx, -1)} title="-1 semitone">−</button>
                    <button className="btn sm ghost" style={{ padding: '0 4px' }} onClick={() => nudgeNote(idx, 12)} title="+1 octave">8↑</button>
                    <button className="btn sm ghost" style={{ padding: '0 4px' }} onClick={() => nudgeNote(idx, -12)} title="-1 octave">8↓</button>
                    <button className="btn sm ghost" style={{ padding: '0 4px' }} onClick={() => deleteNote(idx)} title="Delete note">×</button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Arrangement Controls: 8 Fingerstyle Styles + Beginner/Regular + Melody/+Chord Layer */}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select className="select" value={styleId} onChange={e => setStyleId(e.target.value as StyleId)} aria-label="Arrangement fingerstyle">
              {FINGERSTYLE_IDS.map(id => <option key={id} value={id}>{styleOf(id).label}</option>)}
            </select>
            <Chips label="Version" value={difficulty} onChange={v => setDifficulty(v as Difficulty)} items={[
              { id: 'beginner', label: 'Beginner' },
              { id: 'regular', label: 'Regular' },
            ]} />
            <Chips label="Layer" value={chordLayer ? 'on' : 'off'} onChange={v => setChordLayer(v === 'on')} items={[
              { id: 'off', label: 'Melody only' },
              { id: 'on', label: '+ Chord layer' },
            ]} />
            <button className={`btn sm${showPima ? ' on' : ''}`} onClick={() => setShowPima(v => !v)}>{showPima ? '✓ p i m a' : 'p i m a'}</button>
          </div>

          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <button className={`btn sm hear${playAt >= 0 ? ' on' : ''}`} onClick={toggleHear}>{playAt >= 0 ? '■ Stop' : '▶ Hear arrangement'}</button>
              {arranged.capoHint && <span className="badge" style={{ background: 'var(--accent)', color: 'var(--bg)' }}>{arranged.capoHint}</span>}
            </div>
            <span className="small muted">{arranged.playability.comfortable ? '✓ ' : '⚠ '}{arranged.playability.badge}</span>
          </div>

          <TabView
            track={track}
            mode="fret"
            flats={keyPrefersFlats(draft.tonic, draft.minor)}
            cursor={playAt}
            playing={playAt >= 0}
            states={states}
            version={0}
            spans={[]}
            showPima={showPima}
            onTap={() => {}}
          />

          {groups[0] && (
            <HandShape
              group={groups[0]}
              next={groups[1] ?? null}
              moveSoon={groups.length > 1}
              expected={flat[0]?.step.notes ?? []}
              nStr={track.tuning.length}
              stringNames={inst.tuning.notes}
              compact
            />
          )}

          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button className="btn primary" onClick={() => void openPlay()}>Open in Play (with YouTube) →</button>
            <button className="btn sm" onClick={sendToJam}>Jam over these chords</button>
            <button className="btn sm" onClick={() => {
              const seed = extractSeedMotif(draft.melody, draft.meter)
              if (seed) { saveMotif({ name: `${draft.title} hook`, style: styleId, key: `${draft.tonic}${draft.minor ? 'm' : ''}`, seed }); flashToast('Saved song hook to Motif Vault!') }
            }}>Save hook to Motif Vault</button>
          </div>

          {/* Song-to-Course Coach */}
          {prepLessons.length > 0 && (
            <div className="panel stack" style={{ gap: 6, borderColor: 'var(--gold)' }}>
              <b className="small">Song-to-Course Coach — prep lessons for this arrangement</b>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {prepLessons.map(l => (
                  <button key={l.id} className="btn sm" onClick={() => learnGo({ lesson: l.id })} title={l.why}>
                    {l.title} →
                  </button>
                ))}
              </div>
            </div>
          )}
          {toast && <p className="small" role="status" style={{ margin: 0, color: 'var(--accent)' }}>{toast}</p>}
        </div>
      )}
    </div>
  )
}
