// Create → Sketchpad: hum or play a melody into your phone mic or Sonicake Pocket Master (or receive a loop from Jam),
// capture the notes cleanly on the beat, auto-harmonize chords underneath, and arrange it into any of the 8 fingerstyle styles.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useInstrument } from '../instrument'
import { PitchTracker } from '../audio/pitch'
import { freqToMidi, keyPrefersFlats, midiName } from '../theory/notes'
import type { LNote } from '../compose/line'
import { extractSeedMotif } from '../compose/line'
import { arrangeMelodyToSong, symbolToProgChord, type Difficulty } from '../compose'
import { FINGERSTYLE_IDS, style as styleOf, type StyleId } from '../compose/styles'
import type { ProgChord } from '../theory/progressions'
import { saveSong, type SongDoc } from '../tabs/library'
import { flatten } from '../tabs/model'
import { activeSound, soundForProgram } from '../audio/pluck'
import { TabPlayer } from '../audio/tabPlayer'
import { Chips } from '../components/Controls'
import { TabView } from '../components/TabView'
import { HandShape } from '../components/HandShape'
import { handGroups } from '../play/handShape'
import { openInPlay } from '../nav'
import { autoHarmonizeMelody } from './songArrange'
import { saveMotif } from './store'

interface CapturedNote {
  midi: number
  at: number
  dur: number
}

interface Props {
  initialNotes?: { t: number; dur: number; midi: number }[]
  banner?: string
  onSaved?: () => void
}

export function Sketchpad({ initialNotes, banner, onSaved }: Props) {
  const inst = useInstrument()
  const [recording, setRecording] = useState(false)
  const [liveNote, setLiveNote] = useState('')
  const [bpm, setBpm] = useState(88)
  const [notes, setNotes] = useState<CapturedNote[]>(() =>
    initialNotes?.length
      ? initialNotes.map(n => ({ midi: n.midi, at: Math.round(n.t * 4) / 4, dur: Math.max(0.25, Math.round(n.dur * 4) / 4) }))
      : [],
  )
  const [styleId, setStyleId] = useState<StyleId>('fingerstyle')
  const [difficulty, setDifficulty] = useState<Difficulty>('beginner')
  const [chordLayer, setChordLayer] = useState(true)
  const [title, setTitle] = useState('My Sketchpad Idea')
  const [err, setErr] = useState('')
  const [toast, setToast] = useState('')

  const trackerRef = useRef<PitchTracker | null>(null)
  const startTimeRef = useRef(0)
  const holdRef = useRef<{ midi: number; startSec: number; lastSec: number; count: number } | null>(null)
  const [playAt, setPlayAt] = useState(-1)
  const playerRef = useRef<TabPlayer | null>(null)

  useEffect(() => {
    if (initialNotes?.length) {
      setNotes(initialNotes.map(n => ({ midi: n.midi, at: Math.round(n.t * 4) / 4, dur: Math.max(0.25, Math.round(n.dur * 4) / 4) })))
    }
  }, [initialNotes])

  useEffect(() => () => {
    trackerRef.current?.stop()
    playerRef.current?.stop()
  }, [])

  const flashToast = (m: string) => { setToast(m); setTimeout(() => setToast(t => (t === m ? '' : t)), 2400) }

  const flushHold = (nowSec: number) => {
    const h = holdRef.current
    if (!h) return
    if (h.count >= 2 && nowSec - h.startSec >= 0.08) {
      const beatSec = 60 / bpm
      const at = Math.max(0, Math.round(((h.startSec - startTimeRef.current) / beatSec) * 2) / 2)
      const dur = Math.max(0.5, Math.min(2, Math.round(((nowSec - h.startSec) / beatSec) * 2) / 2))
      // Keep inside guitar melody register
      let midi = h.midi
      while (midi < 52) midi += 12
      while (midi > 79) midi -= 12
      setNotes(prev => {
        const last = prev[prev.length - 1]
        const nextAt = last && at <= last.at ? last.at + last.dur : at
        return [...prev, { midi, at: nextAt, dur }]
      })
    }
    holdRef.current = null
  }

  const toggleRecord = async () => {
    if (recording) {
      flushHold(performance.now() / 1000)
      trackerRef.current?.stop()
      trackerRef.current = null
      setRecording(false)
      setLiveNote('')
      return
    }
    setErr('')
    try {
      const tr = new PitchTracker({ filter: true })
      startTimeRef.current = performance.now() / 1000
      holdRef.current = null
      tr.onReading = r => {
        const now = performance.now() / 1000
        if (!r || r.clarity < 0.82 || r.level < 0.015) {
          if (holdRef.current && now - holdRef.current.lastSec > 0.14) flushHold(now)
          setLiveNote('')
          return
        }
        const midi = Math.round(freqToMidi(r.freq))
        if (midi < 36 || midi > 92) return
        setLiveNote(midiName(midi))
        if (!holdRef.current) {
          holdRef.current = { midi, startSec: now, lastSec: now, count: 1 }
        } else if (Math.abs(holdRef.current.midi - midi) <= 1) {
          holdRef.current.lastSec = now
          holdRef.current.count++
        } else {
          flushHold(now)
          holdRef.current = { midi, startSec: now, lastSec: now, count: 1 }
        }
      }
      await tr.start()
      trackerRef.current = tr
      setRecording(true)
    } catch (e) {
      setErr(`Couldn't open mic / Pocket Master (${e instanceof Error ? e.message : String(e)}). You can also tap notes in below.`)
    }
  }

  const melody: LNote[] = useMemo(() => {
    const sorted = [...notes].sort((a, b) => a.at - b.at)
    return sorted.map((n, i) => {
      const next = sorted[i + 1]
      const dur = next && next.at > n.at ? Math.min(n.dur, next.at - n.at) : n.dur
      return { at: n.at, dur: Math.max(0.25, dur), midi: n.midi, strong: Math.abs(n.at % 2) < 1e-6, role: 'chord' as const }
    })
  }, [notes])

  const bars = useMemo(() => Math.max(2, Math.min(16, Math.ceil(Math.max(...melody.map(n => n.at + n.dur), 8) / 4))), [melody])
  const harm = useMemo(() => autoHarmonizeMelody(melody, bars, 4), [melody, bars])

  const arranged = useMemo(() => {
    if (melody.length < 2) return null
    const prog: ProgChord[] = harm.chords.map(symbol => symbolToProgChord(symbol, harm.tonic, 4))
    return arrangeMelodyToSong({
      title: `${title} (${difficulty === 'beginner' ? 'Beginner' : 'Regular'})`,
      melody,
      chords: prog,
      tonic: harm.tonic,
      mode: harm.minor ? 'minor' : 'major',
      styleId,
      difficulty,
      chordLayer,
      tuning: inst.midis,
      bpm,
      meter: 4,
      instId: inst.id,
    })
  }, [melody, harm, title, difficulty, styleId, chordLayer, inst.midis, inst.id, bpm])

  const track = arranged?.song.tracks[0]
  const flat = useMemo(() => (track ? flatten(track) : []), [track])
  const states = useMemo(() => new Uint8Array(flat.length), [flat])
  const groups = useMemo(() => (flat.length ? handGroups(flat, { inst: inst.id }) : []), [flat, inst.id])

  const addQuickNote = (midi: number) => {
    setNotes(prev => {
      const last = prev[prev.length - 1]
      const at = last ? last.at + last.dur : 0
      return [...prev, { midi, at, dur: 1 }]
    })
  }

  const toggleHear = () => {
    if (!arranged) return
    const p = (playerRef.current ??= new TabPlayer())
    if (p.playing) { p.stop(); setPlayAt(-1); return }
    p.onStep = i => setPlayAt(i)
    p.onEnd = () => setPlayAt(-1)
    p.sound = activeSound(soundForProgram(arranged.song.tracks[0].program))
    p.play(flat, 0, bpm)
    setPlayAt(0)
  }

  const openPlay = async () => {
    if (!arranged) return
    playerRef.current?.stop()
    const doc: SongDoc = {
      id: `create:sketch:${Date.now().toString(36)}`,
      title: arranged.song.title,
      source: 'jam',
      origin: 'recording',
      inst: inst.id,
      song: arranged.song,
      key: { root: harm.tonic, minor: harm.minor },
      createMeta: { style: styleId, difficulty, chordLayer, part: 'melody', seed: 17, tonic: harm.tonic, mode: harm.minor ? 'minor' : 'major', chords: harm.chords },
      updated: Date.now(),
    }
    await saveSong(doc)
    onSaved?.()
    openInPlay(doc)
  }

  return (
    <div className="stack" style={{ gap: 12 }} data-tour="create-sketchpad">
      {banner && <div className="panel small"><b>{banner}</b></div>}

      <div className="panel stack" style={{ gap: 10 }}>
        <b>Hum or play a melody — KGuitar harmonizes &amp; arranges it</b>
        <span className="small muted">Uses your phone mic (acoustic / humming) or Sonicake Pocket Master (USB-C). Tap notes below if you&apos;re away from your guitar.</span>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className={`btn ${recording ? 'on' : 'primary'}`} onClick={() => void toggleRecord()}>
            {recording ? `■ Stop recording${liveNote ? ` (${liveNote})` : ''}` : '● Record / Hum melody'}
          </button>
          <label className="row small" style={{ gap: 4 }}>
            BPM
            <input className="input" type="number" min={50} max={180} value={bpm} onChange={e => setBpm(Number(e.target.value) || 88)} style={{ width: 70 }} />
          </label>
          <input className="input" value={title} onChange={e => setTitle(e.target.value)} aria-label="Sketch title" style={{ flex: '1 1 160px' }} />
          {notes.length > 0 && <button className="btn sm ghost" onClick={() => setNotes([])}>Clear</button>}
        </div>
        {err && <span className="small" style={{ color: 'var(--coral)' }}>{err}</span>}

        {/* Quick tap-in melody bar (G major scale on treble strings) */}
        <div className="row" style={{ gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="small muted">Quick tap notes:</span>
          {[55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72].map(m => (
            <button key={m} className="btn sm" style={{ padding: '3px 7px', fontSize: 12 }} onClick={() => addQuickNote(m)}>
              {midiName(m)}
            </button>
          ))}
          {notes.length > 0 && <button className="btn sm ghost" onClick={() => setNotes(n => n.slice(0, -1))}>⌫ Undo</button>}
        </div>

        {notes.length > 0 && (
          <div className="small muted">
            Captured {notes.length} notes · Detected key: <b>{harm.tonic}{harm.minor ? 'm' : ''}</b> · Auto-chords: <b>{harm.chords.join(' – ')}</b>
          </div>
        )}
      </div>

      {arranged && track && (
        <div className="panel stack" style={{ gap: 10 }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select className="select" value={styleId} onChange={e => setStyleId(e.target.value as StyleId)}>
              {FINGERSTYLE_IDS.map(id => <option key={id} value={id}>{styleOf(id).label}</option>)}
            </select>
            <Chips label="Difficulty" value={difficulty} onChange={v => setDifficulty(v as Difficulty)} items={[
              { id: 'beginner', label: 'Beginner' },
              { id: 'regular', label: 'Regular' },
            ]} />
            <Chips label="Chord layer" value={chordLayer ? 'on' : 'off'} onChange={v => setChordLayer(v === 'on')} items={[
              { id: 'off', label: 'Melody only' },
              { id: 'on', label: '+ Chord layer' },
            ]} />
          </div>

          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <div className="row" style={{ gap: 6, alignItems: 'center' }}>
              <button className={`btn sm hear${playAt >= 0 ? ' on' : ''}`} onClick={toggleHear}>{playAt >= 0 ? '■ Stop' : '▶ Hear it'}</button>
              {arranged.capoHint && <span className="badge" style={{ background: 'var(--accent)', color: 'var(--bg)' }}>{arranged.capoHint}</span>}
            </div>
            <span className="small muted">{arranged.playability.badge}</span>
          </div>

          <TabView track={track} mode="fret" flats={keyPrefersFlats(harm.tonic, harm.minor)} cursor={playAt} playing={playAt >= 0} states={states} version={0} spans={[]} showPima onTap={() => {}} />

          {groups[0] && (
            <HandShape group={groups[0]} next={groups[1] ?? null} moveSoon={groups.length > 1} expected={flat[0]?.step.notes ?? []} nStr={track.tuning.length} stringNames={inst.tuning.notes} compact />
          )}

          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button className="btn primary" onClick={() => void openPlay()}>Open in Play →</button>
            <button className="btn sm" onClick={() => {
              const s = extractSeedMotif(melody, 4)
              if (s) { saveMotif({ name: title, style: styleId, key: `${harm.tonic}${harm.minor ? 'm' : ''}`, seed: s }); flashToast('Saved phrase to Motif Vault!') }
            }}>Save to Motif Vault</button>
          </div>
          {toast && <span className="small" style={{ color: 'var(--accent)' }}>{toast}</span>}
        </div>
      )}
    </div>
  )
}
