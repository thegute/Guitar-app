// Create → Write: compose fresh melodies, chord melodies, riffs and solos in all 8 fingerstyle styles
// (plus every other style in KGuitar), with Beginner/Regular & Melody/+Chord layer toggles, Capo Auto-Optimizer,
// Lock Melody / Lock Chords, Bar-by-Bar Reroll, Instant A/B Compare, Floating Hand preview, p-i-m-a cues,
// Taste Memory (👍/👎), Motif Vault injection, Footswitch support, and one-tap Jam / Learn / Play bridges.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useInstrument } from '../instrument'
import { compose, rerollBarMelody, type Composed, type Difficulty, type Part } from '../compose'
import { GROUPS, STYLES, isFingerstyle, style as styleOf, type StyleId } from '../compose/styles'
import { extractSeedMotif, type LNote, type SongForm } from '../compose/line'
import { styleProgression } from '../compose/harmony'
import type { ModeId, ProgChord } from '../theory/progressions'
import { saveSong, type SongDoc } from '../tabs/library'
import { flatten } from '../tabs/model'
import { jamProgression } from '../tabs/fromProgression'
import { keyPrefersFlats } from '../theory/notes'
import { activeSound, soundForProgram } from '../audio/pluck'
import { TabPlayer } from '../audio/tabPlayer'
import { haptic } from '../audio/tapFeel'
import { Chips, KeyPicker, usePersist } from '../components/Controls'
import { TabView } from '../components/TabView'
import { HandShape } from '../components/HandShape'
import { Ico } from '../components/Icon'
import { handGroups } from '../play/handShape'
import { learnGo, openInPlay, openJam } from '../nav'
import { onPedal } from '../controls/pedals'
import { saveSession, savedSessions } from '../sessions/session'
import { loadMotifs, loadTaste, onMotifs, recordTaste, resetTaste, saveMotif, whyLessonFor, type CreateIntent } from './store'

const FINGER_QUICK: { id: StyleId; short: string }[] = [
  { id: 'fingerstyle', short: 'Marco Cirillo' },
  { id: 'travis', short: 'Travis / Chet' },
  { id: 'emmanuel', short: 'Boom-Chuck (Tommy)' },
  { id: 'popfinger', short: 'Pop fingerstyle' },
  { id: 'folkfinger', short: 'Folk' },
  { id: 'celtic', short: 'Celtic (std)' },
  { id: 'jazzcm', short: 'Jazz CM' },
  { id: 'ballad', short: 'Ballad' },
]

interface Props {
  intent?: CreateIntent | null
  onClearIntent?: () => void
  onSaved?: () => void
}

export function WriteStudio({ intent, onClearIntent, onSaved }: Props) {
  const inst = useInstrument()
  const jam = useMemo(() => jamProgression(), [])

  const [styleRaw, setStyle] = usePersist<string>('cr:style', 'fingerstyle')
  const [part, setPart] = usePersist<Part>('cr:part', 'melody')
  const [difficulty, setDifficulty] = usePersist<Difficulty>('cr:diff', 'beginner')
  const [chordLayer, setChordLayer] = usePersist<boolean>('cr:chordLayer', true)
  const [form, setForm] = usePersist<SongForm>('cr:form', 'auto')
  const [bars, setBars] = usePersist<number>('cr:bars', 4)
  const [tonic, setTonic] = usePersist<string>('cr:tonic', jam?.tonic ?? 'G')
  const [mode, setMode] = usePersist<ModeId>('cr:mode', jam?.mode ?? 'major')
  const [useJam, setUseJam] = usePersist<boolean>('cr:useJam', false)
  const [showPima, setShowPima] = usePersist<boolean>('cr:pima', true)
  const [seed, setSeed] = useState(1)

  const [lockMelody, setLockMelody] = useState(false)
  const [lockChords, setLockChords] = useState(false)
  const [customChords, setCustomChords] = useState<ProgChord[] | undefined>(undefined)
  const [lockedMel, setLockedMel] = useState<LNote[] | undefined>(undefined)
  const [customTitle, setCustomTitle] = useState<string | undefined>(undefined)
  const [banner, setBanner] = useState<string>('')

  const [motifs, setMotifs] = useState(loadMotifs)
  const [motifId, setMotifId] = useState<string>('')
  const [taste, setTaste] = useState(loadTaste)
  const [rated, setRated] = useState<'' | 'up' | 'down'>('')
  const [toast, setToast] = useState('')

  // Playback & A/B compare state
  const [playAt, setPlayAt] = useState(-1)
  const [abMode, setAbMode] = useState<'' | 'A' | 'B'>('')
  const [handGroupIdx, setHandGroupIdx] = useState(0)
  const playerRef = useRef<TabPlayer | null>(null)
  useEffect(() => () => playerRef.current?.stop(), [])
  useEffect(() => onMotifs(() => setMotifs(loadMotifs())), [])

  // Apply deep-link intent (from Jam -> Create, Learn -> Create, Play trouble-bar drill, or Remix)
  useEffect(() => {
    if (!intent) return
    if (intent.style) setStyle(intent.style)
    if (intent.tonic) setTonic(intent.tonic)
    if (intent.mode) setMode(intent.mode)
    if (intent.difficulty) setDifficulty(intent.difficulty)
    if (intent.chordLayer !== undefined) setChordLayer(intent.chordLayer)
    if (intent.bars) setBars(intent.bars)
    if (intent.chords?.length) { setCustomChords(intent.chords); setUseJam(false); setLockChords(true) }
    if (intent.lockedMelody?.length) { setLockedMel(intent.lockedMelody); setLockMelody(true); setPart('melody') }
    if (intent.title) setCustomTitle(intent.title)
    if (intent.banner) setBanner(intent.banner)
    onClearIntent?.()
  }, [intent, onClearIntent, setBars, setChordLayer, setDifficulty, setMode, setPart, setStyle, setTonic, setUseJam])

  const st = styleOf(styleRaw)
  const activeMotif = useMemo(() => motifs.find(m => m.id === motifId)?.seed, [motifs, motifId])
  const effectiveChords = useMemo(() => {
    if (customChords?.length) return customChords
    if (useJam && jam?.chords.length) return jam.chords
    return undefined
  }, [customChords, useJam, jam])

  const composed: Composed = useMemo(() => {
    const res = compose({
      style: st.id,
      part,
      tonic,
      mode,
      chords: effectiveChords,
      bars,
      level: difficulty === 'beginner' ? 1 : 2,
      difficulty,
      chordLayer: part === 'melody' || isFingerstyle(st.id) ? chordLayer : undefined,
      form,
      taste,
      seedMotif: activeMotif,
      lockedMelody: lockMelody && lockedMel?.length ? lockedMel : undefined,
      seed,
      tuning: inst.midis,
      bpm: useJam && jam ? jam.bpm : undefined,
      instId: inst.id,
    })
    if (customTitle) res.song.title = customTitle
    return res
  }, [st.id, part, tonic, mode, effectiveChords, bars, difficulty, chordLayer, form, taste, activeMotif, lockMelody, lockedMel, seed, inst.midis, inst.id, useJam, jam, customTitle])

  // Whenever melody is unlocked, remember the latest generated melody so toggling Melody/+Chord or Beginner/Regular keeps it smoothly!
  const latestMelRef = useRef<LNote[]>(composed.melody)
  latestMelRef.current = composed.melody

  const track = composed.song.tracks[0]
  const flat = useMemo(() => flatten(track), [track])
  const states = useMemo(() => new Uint8Array(flat.length), [flat])
  const groups = useMemo(() => handGroups(flat, { inst: inst.id }), [flat, inst.id])

  // Keep hand preview synced with playhead when playing
  const curGroupIdx = useMemo(() => {
    if (playAt >= 0) {
      const idx = groups.findIndex(g => playAt >= g.from && playAt < g.to)
      if (idx >= 0) return idx
    }
    return Math.min(handGroupIdx, Math.max(0, groups.length - 1))
  }, [playAt, groups, handGroupIdx])
  const curGroup = groups[curGroupIdx]

  const flashToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(t => (t === msg ? '' : t)), 2600)
  }

  const stopPlay = () => {
    playerRef.current?.stop()
    setPlayAt(-1)
    setAbMode('')
  }

  const playComposed = (target: Composed = composed, onDone?: () => void) => {
    const p = (playerRef.current ??= new TabPlayer())
    if (p.playing && !onDone) { stopPlay(); return }
    p.stop()
    const f = flatten(target.song.tracks[0])
    p.onStep = i => setPlayAt(i)
    p.onEnd = () => {
      setPlayAt(-1)
      if (onDone) onDone()
      else setAbMode('')
    }
    p.sound = activeSound(soundForProgram(target.song.tracks[0].program))
    p.play(f, 0, target.song.tempo ?? 80)
    setPlayAt(0)
  }

  const rerollAll = () => {
    haptic('light')
    stopPlay()
    if (!lockMelody) setLockedMel(undefined)
    if (!lockChords) setCustomChords(undefined)
    setCustomTitle(undefined)
    setRated('')
    setSeed(s => s + 1)
  }

  const rerollSingleBar = (barIdx: number) => {
    haptic('light')
    stopPlay()
    const nextMel = rerollBarMelody(composed.melody, barIdx, {
      style: st.id,
      part,
      tonic,
      mode,
      chords: effectiveChords,
      bars,
      level: difficulty === 'beginner' ? 1 : 2,
      difficulty,
      chordLayer,
      form,
      taste,
      seed: seed + barIdx + Date.now() % 997,
      tuning: inst.midis,
      instId: inst.id,
    })
    setLockedMel(nextMel)
    setLockMelody(true)
    flashToast(`Bar ${barIdx + 1} re-rolled`)
  }

  // Toggle Difficulty or Chord Layer while preserving the exact current melody!
  const toggleDifficulty = (d: Difficulty) => {
    stopPlay()
    if (!lockMelody && latestMelRef.current.length) {
      setLockedMel(latestMelRef.current)
      setLockMelody(true)
    }
    setDifficulty(d)
  }

  const toggleChordLayer = (on: boolean) => {
    stopPlay()
    if (!lockMelody && latestMelRef.current.length) {
      setLockedMel(latestMelRef.current)
      setLockMelody(true)
    }
    setChordLayer(on)
  }

  // Instant A/B compare: plays current version (A), then immediately plays the opposite Difficulty (or Chord Layer) (B)
  const runABCompare = () => {
    const p = (playerRef.current ??= new TabPlayer())
    if (p.playing) { stopPlay(); return }
    const otherDiff: Difficulty = difficulty === 'beginner' ? 'regular' : 'beginner'
    const other = compose({
      style: st.id,
      part,
      tonic,
      mode,
      chords: effectiveChords,
      bars: Math.min(bars, 4),
      level: otherDiff === 'beginner' ? 1 : 2,
      difficulty: otherDiff,
      chordLayer,
      lockedMelody: composed.melody,
      seed,
      tuning: inst.midis,
      bpm: composed.song.tempo,
      instId: inst.id,
    })
    const first = compose({
      style: st.id,
      part,
      tonic,
      mode,
      chords: effectiveChords,
      bars: Math.min(bars, 4),
      level: difficulty === 'beginner' ? 1 : 2,
      difficulty,
      chordLayer,
      lockedMelody: composed.melody,
      seed,
      tuning: inst.midis,
      bpm: composed.song.tempo,
      instId: inst.id,
    })
    setAbMode('A')
    playComposed(first, () => {
      setAbMode('B')
      playComposed(other, () => setAbMode(''))
    })
  }

  const buildDoc = (): SongDoc => ({
    id: `create:${st.id}:${difficulty}:${chordLayer ? 'cm' : 'mel'}:${seed}:${Date.now().toString(36)}`,
    title: composed.song.title,
    source: 'jam',
    inst: inst.id,
    song: composed.song,
    key: { root: tonic, minor: composed.minor },
    createMeta: {
      style: st.id,
      difficulty,
      chordLayer,
      part,
      seed,
      tonic,
      mode,
      chords: composed.chords,
    },
    updated: Date.now(),
  })

  const openPlay = async () => {
    stopPlay()
    const doc = buildDoc()
    await saveSong(doc)
    onSaved?.()
    openInPlay(doc)
  }

  const saveToCreations = async () => {
    const doc = buildDoc()
    await saveSong(doc)
    onSaved?.()
    flashToast('Saved to My Creations')
  }

  const sendToJam = () => {
    stopPlay()
    const prog = effectiveChords ?? styleProgression(st, tonic, mode)
    try {
      localStorage.setItem('kg:jamProg', JSON.stringify(prog))
      localStorage.setItem('kg:progKey', JSON.stringify(tonic))
      localStorage.setItem('kg:progMode', JSON.stringify(mode))
      localStorage.setItem('kg:progBpm', JSON.stringify(composed.song.tempo ?? st.bpm))
    } catch { /* ignore */ }
    openJam('jam')
  }

  const addToTodayRoutine = async () => {
    const doc = buildDoc()
    await saveSong(doc)
    onSaved?.()
    const existing = savedSessions().find(s => s.id === 'create-routine')
    const step = {
      title: `Practice: ${doc.title}`,
      minutes: 5,
      target: { play: { mode: 'wait' as const } },
      tip: `${st.label} (${difficulty === 'beginner' ? 'Beginner' : 'Regular'}) · Focus on clean right-hand p-i-m-a and smooth hand shifts.`,
    }
    saveSession({
      id: 'create-routine',
      title: 'My Create Routine',
      steps: [...(existing?.steps ?? []).slice(-5), step],
    })
    flashToast('Added to Today\'s Routine (My Create Routine)')
  }

  const saveCurrentMotif = () => {
    const extracted = extractSeedMotif(composed.melody, composed.song.meter ?? 4)
    if (!extracted) { flashToast('Need at least 2 melody notes to save a motif'); return }
    saveMotif({
      name: `${st.label.replace(/ \(.*\)$/, '')} in ${composed.key}`,
      style: st.id,
      key: composed.key,
      seed: extracted,
    })
    flashToast('Saved 1-bar phrase to Motif Vault')
  }

  const rate = (liked: boolean) => {
    const next = recordTaste(liked, composed.melody, bars)
    setTaste(next)
    setRated(liked ? 'up' : 'down')
    flashToast(liked ? '👍 Taste memory updated (more like this)' : '👎 Noted — steering away from this feel')
  }

  // M-Vave Chocolate Plus footswitch support inside Write Studio
  useEffect(() => onPedal(a => {
    if (a === 'startStop' || a === 'hearIt') { playComposed(); return true }
    if (a === 'nextBar') { rerollAll(); return true }
    if (a === 'loopBar') { runABCompare(); return true }
    return false
  }), [composed, difficulty, chordLayer, seed, lockMelody, lockChords]) // eslint-disable-line react-hooks/exhaustive-deps

  const whyLesson = whyLessonFor(st.id)

  return (
    <div className="stack" style={{ gap: 12 }}>
      {banner && (
        <div className="panel row" style={{ justifyContent: 'space-between', alignItems: 'center', borderColor: 'var(--accent)' }}>
          <span className="small"><b>Loaded:</b> {banner}</span>
          <button className="btn sm ghost" onClick={() => setBanner('')}>Dismiss</button>
        </div>
      )}

      {/* Quick 8 Fingerstyle Styles Strip */}
      <div className="panel stack" style={{ gap: 10 }} data-tour="create-styles">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <b>Fingerstyle styles</b>
          <span className="small muted">Or pick any of KGuitar&apos;s {STYLES.length} styles below</span>
        </div>
        <div className="chips" role="group" aria-label="Fingerstyle quick styles">
          {FINGER_QUICK.map(f => (
            <button
              key={f.id}
              type="button"
              className={`chip${st.id === f.id ? ' on' : ''}`}
              aria-pressed={st.id === f.id}
              onClick={() => { stopPlay(); setStyle(f.id); if (part !== 'melody') setPart('melody') }}
            >
              {f.short}
            </button>
          ))}
        </div>

        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="select" value={st.id} onChange={e => { stopPlay(); setStyle(e.target.value) }} aria-label="All styles" style={{ flex: '1 1 200px' }}>
            {GROUPS.map(g => (
              <optgroup key={g} label={g}>
                {STYLES.filter(x => x.group === g).map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
              </optgroup>
            ))}
          </select>
          <Chips label="Part" value={part} onChange={p => { stopPlay(); setPart(p as Part) }} items={[
            { id: 'melody', label: 'Chord melody' },
            { id: 'lead', label: 'Lead' },
            { id: 'riff', label: 'Riff' },
          ]} />
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          <b>{st.label}</b> ({st.artists}) — {st.feel}
        </p>
      </div>

      {/* Main Toggles: Beginner/Regular, Melody/+Chord Layer, Key, Form, Locks */}
      <div className="panel stack" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div data-tour="create-difficulty">
            <Chips label="Difficulty" value={difficulty} onChange={v => toggleDifficulty(v as Difficulty)} items={[
              { id: 'beginner', label: 'Beginner' },
              { id: 'regular', label: 'Regular' },
            ]} />
          </div>
          <div data-tour="create-chordlayer">
            <Chips label="Chord layer" value={chordLayer ? 'on' : 'off'} onChange={v => toggleChordLayer(v === 'on')} items={[
              { id: 'off', label: 'Melody only' },
              { id: 'on', label: '+ Chord layer' },
            ]} />
          </div>
          <Chips label="Bars" value={bars} onChange={b => { stopPlay(); setLockedMel(undefined); setLockMelody(false); setBars(Number(b)) }} items={[
            { id: 4, label: '4 bars' },
            { id: 8, label: '8 bars' },
            { id: 16, label: '16 bars' },
          ]} />
          {bars >= 8 && (
            <Chips label="Song form" value={form} onChange={f => { stopPlay(); setLockedMel(undefined); setForm(f as SongForm) }} items={[
              { id: 'auto', label: 'Flow' },
              { id: 'aaba', label: 'AABA' },
              { id: 'verse-chorus', label: 'Verse → Chorus' },
            ]} />
          )}
        </div>

        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <KeyPicker value={tonic} onChange={k => { stopPlay(); setLockedMel(undefined); setLockMelody(false); setTonic(k) }} />
          <Chips label="Mode" value={mode} onChange={m => { stopPlay(); setLockedMel(undefined); setMode(m as ModeId) }} items={[
            { id: 'major', label: 'Major' },
            { id: 'minor', label: 'Minor' },
            { id: 'dorian', label: 'Dorian' },
            { id: 'mixolydian', label: 'Mixolydian' },
          ]} />
          {jam && jam.chords.length > 0 && (
            <button className={`btn sm${useJam && !customChords ? ' primary' : ''}`} onClick={() => { setCustomChords(undefined); setUseJam(u => !u) }}>
              {useJam && !customChords ? '✓ Using Jam chords' : `Use Jam chords (${jam.chords.map(c => c.symbol).join('–')})`}
            </button>
          )}
          {motifs.length > 0 && (
            <select className="select" value={motifId} onChange={e => { setLockMelody(false); setLockedMel(undefined); setMotifId(e.target.value) }} aria-label="Weave saved motif">
              <option value="">No Motif Vault seed</option>
              {motifs.map(m => <option key={m.id} value={m.id}>Motif: {m.name}</option>)}
            </select>
          )}
        </div>

        {/* Locks, Reroll, A/B Compare, Taste */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }} data-tour="create-controls">
          <button className="btn primary sm" onClick={rerollAll}>↻ Write another</button>
          <button className={`btn sm${lockMelody ? ' on' : ''}`} aria-pressed={lockMelody} onClick={() => {
            if (!lockMelody) setLockedMel(composed.melody)
            setLockMelody(v => !v)
          }}>{lockMelody ? '🔒 Melody locked' : '🔓 Lock melody'}</button>
          <button className={`btn sm${lockChords ? ' on' : ''}`} aria-pressed={lockChords} onClick={() => {
            if (!lockChords && !customChords) setCustomChords(effectiveChords ?? styleProgression(st, tonic, mode))
            setLockChords(v => !v)
          }}>{lockChords ? '🔒 Chords locked' : '🔓 Lock chords'}</button>
          <button className={`btn sm${abMode ? ' on' : ''}`} onClick={runABCompare}>
            {abMode ? `■ Playing ${abMode === 'A' ? difficulty : difficulty === 'beginner' ? 'regular' : 'beginner'}…` : '⇄ A/B Compare'}
          </button>
          <button className={`btn sm${showPima ? ' on' : ''}`} aria-pressed={showPima} onClick={() => setShowPima(v => !v)}>
            {showPima ? '✓ p i m a' : 'p i m a'}
          </button>
          <button className={`btn sm${rated === 'up' ? ' primary' : ''}`} onClick={() => rate(true)} aria-label="More like this">👍</button>
          <button className={`btn sm${rated === 'down' ? ' on' : ''}`} onClick={() => rate(false)} aria-label="Less like this">👎</button>
          {(taste.likes + taste.dislikes) > 0 && (
            <button className="btn sm ghost" onClick={() => { setTaste(resetTaste()); flashToast('Taste memory reset') }} title="Reset learned taste weights">
              Taste ({taste.likes}👍/{taste.dislikes}👎)
            </button>
          )}
        </div>
      </div>

      {/* Live Tab + Playability + Floating Hand Preview */}
      <div className="panel stack" style={{ gap: 10 }} data-tour="create-preview">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className={`btn sm hear${playAt >= 0 && !abMode ? ' on' : ''}`} onClick={() => playComposed()}>
              {playAt >= 0 ? '■ Stop' : '▶ Hear it'}
            </button>
            <span className="small"><b>{composed.chords.join(' – ')}</b></span>
            <span className="small muted">{composed.song.tempo} BPM</span>
            {composed.capoHint && <span className="badge" style={{ background: 'var(--accent)', color: 'var(--bg)' }}>{composed.capoHint}</span>}
          </div>
          <span className="small muted" data-tour="create-playability">
            {composed.playability.comfortable ? '✓ ' : '⚠ '}
            {composed.playability.badge}
          </span>
        </div>

        {/* Bar-by-bar reroll chips */}
        <div className="row" style={{ gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="small muted">Re-roll one bar:</span>
          {Array.from({ length: track.bars.length }, (_, bi) => (
            <button key={bi} className="btn sm ghost" style={{ padding: '2px 7px', fontSize: 12 }} onClick={() => rerollSingleBar(bi)}>
              ↻ Bar {bi + 1}
            </button>
          ))}
        </div>

        <TabView
          track={track}
          mode="fret"
          flats={keyPrefersFlats(tonic, composed.minor)}
          cursor={playAt}
          playing={playAt >= 0}
          states={states}
          version={0}
          spans={[]}
          showPima={showPima}
          onTap={idx => {
            const gIdx = groups.findIndex(g => idx >= g.from && idx < g.to)
            if (gIdx >= 0) setHandGroupIdx(gIdx)
          }}
        />

        {/* Live Floating Hand preview right inside Create */}
        {curGroup && (
          <div className="row" style={{ gap: 12, alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid var(--hairline)', paddingTop: 10 }} data-tour="create-hand">
            <HandShape
              group={curGroup}
              next={groups[curGroupIdx + 1] ?? null}
              moveSoon={curGroupIdx + 1 < groups.length}
              expected={playAt >= 0 ? (flat[playAt]?.step.notes ?? []) : (flat[curGroup.from]?.step.notes ?? [])}
              nStr={track.tuning.length}
              stringNames={inst.tuning.notes}
              compact
            />
            <div className="stack" style={{ gap: 4, flex: '1 1 180px' }}>
              <b className="small">Floating Hand Preview ({curGroupIdx + 1}/{groups.length})</b>
              <span className="small muted">
                {curGroup.open ? 'Open position — fingers 1–4 line up on frets 1–4.' : `Hand anchors at fret ${curGroup.base}.`}
                {showPima && ' Right hand: p = thumb (E/A/D), i = index (G), m = middle (B), a = ring (e).'}
              </span>
              {groups.length > 1 && (
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn sm" disabled={curGroupIdx <= 0} onClick={() => setHandGroupIdx(i => Math.max(0, i - 1))}>← Prev shape</button>
                  <button className="btn sm" disabled={curGroupIdx >= groups.length - 1} onClick={() => setHandGroupIdx(i => Math.min(groups.length - 1, i + 1))}>Next shape →</button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Action & Interconnection Bar */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', paddingTop: 4 }} data-tour="create-actions">
          <button className="btn primary" onClick={() => void openPlay()}>Open in Play →</button>
          <button className="btn sm" onClick={() => void saveToCreations()}>Save</button>
          <button className="btn sm" onClick={saveCurrentMotif}><Ico n="sparkle" /> Save Motif</button>
          <button className="btn sm" onClick={sendToJam}>Jam over chords</button>
          <button className="btn sm" onClick={() => void addToTodayRoutine()}>+ Today&apos;s Routine</button>
          <button className="btn sm ghost" onClick={() => learnGo({ lesson: whyLesson.id })} title={whyLesson.why}>
            Why does this work? →
          </button>
        </div>
        {toast && <p className="small" role="status" style={{ margin: 0, color: 'var(--accent)' }}>{toast}</p>}
      </div>
    </div>
  )
}
