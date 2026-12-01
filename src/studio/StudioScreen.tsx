// The beat maker: finger-drum on lit pads (several fingers at once), play chords on a keyboard with a chord helper,
// record loops that lock to the beat (by foot with a pedal), and practise guitar over what you made. Edit mode has the
// step grid, the piano roll and the mix. One clock runs it all (transport.ts); hits recorded while ● is on snap to
// the grid. Inner Fold screen: pads and keys side by side. Half-folded: the grid on top, pads on the bottom half.
import { sharedTransport } from './shared'
import { station, stationMade } from '../looper/station'
import { LooperBar, useStation } from '../looper/LooperPanel'
import { openJam, openStrumGrid } from '../nav'
import { strumMachine } from '../audio/strumMachine'
import { parseChordQual } from '../theory/harmonicFlow'
import { FxPad } from './FxPad'
import { BeatLight } from './BeatLight'
import { VoiceSynthStudio } from './VoiceSynthStudio'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { haptic, quietForMic } from '../audio/tapFeel'
import { Ico, type IconName } from '../components/Icon'
import { clearFloat, publishFloat, setFloatResting, setFloatScreen, setShownInstances, toggleCard, useShownInstances, type CardId } from '../float/bus'
import { audio } from '../audio/engine'
import { KITS, kitInfo, prepareKit, type KitId, type Voice } from '../audio/drums'
import { InputRecorder } from '../audio/looper'
import { kindOf, latencyMs } from '../audio/gear'
import { RigChip } from '../components/AudioSetup'
import { usePersist } from '../components/Controls'
import { Fold } from '../components/Fold'
import { Win, WinArea, useWinShow } from '../components/Win'
import { ChromeBar, clampChromeOpacity } from '../components/ChromeBar'
import { FloatCard } from '../components/FloatCard'
import { Fretboard } from '../components/Fretboard'
import { TabView } from '../components/TabView'
import { HandGuide } from '../components/HandGuide'
import { usePedals, type PedalAction } from '../controls/pedals'
import { useFoldPosture } from '../play/fold'
import { useInstrument } from '../instrument'
import { shapesFor as shapesForChord } from '../theory/shapes'
import { exerciseCatalog } from '../exercises/catalog'
import { FLATS, KEYS, SHARPS, keyPrefersFlats, pc } from '../theory/notes'
import { scaleById, scaleInfo } from '../theory/scales'
import { askAssistant } from '../assistant/bus'
import {
  PADS, STARTERS, deleteStored, loadBeat, newId, onBeatChange, padLabel, padsFor, saveBeat, savedBeats, setBars, storeBeat, totalSteps, voiceLabel,
  PATTERNS, patternLayer, type Beat, type DrumLayer, type PNote, type Pattern, type Track,
  PART_IDS, timeOf, TIMES, setTime, beatInPart, buildSong, curPart, deletePart, partsMade, switchPart, type DrumRow, type PartId,
} from './beat'
import { CHORD_TYPES, INSTR_GROUPS, allInstrs, chordNotes, instr, keyChord, loadInstr, type Voicing } from './sounds'
import type { StudioTransport } from './transport'
import { beatChords, scalesFor } from './practice'
import { guessPads, loadMyPads, loadSample, mySounds, mySoundsAvailable, pickSoundFolder, saveMySounds, type MySounds } from './mySounds'
import { BANKS, detectRoot, isUserPad, trimSilence, type BankId, type PadId } from './pads'
import { saveSample } from './padSamples'
import { PadEditor } from './PadEditor'
import { ChopSheet } from './ChopSheet'
import { GetSound } from './GetSound'
import { MatchVibe } from './MatchVibe'
import { applyMicFx, MIC_FX_KEY, type MicFx } from './micFx'
import { MicFxPicker } from './MicFxPicker'
/** the mic effect chosen now (read when a recording is kept) */
const micFx = (): MicFx => { try { return (JSON.parse(localStorage.getItem(`kg:${MIC_FX_KEY}`) ?? '"none"') as MicFx) || 'none' } catch { return 'none' } }
import { BounceSave } from './BounceSave'
import type { Handle } from '../audio/pluck'
import { BeatGuideCoach, BeatHelperBar, FloatingBeatTransport, TrackStrip } from './BeatStudioUI'
import { BeatStageView } from './BeatStageView'
import { RefTrack } from './RefTrack'
import { beatCommand } from './beatCommands'
import { useScreenCommands } from '../assistant/screen'
import { DrumMix } from './DrumMix'
import { BeatMakerDeck, type BeatToolPopupId } from './BeatMakerDeck'
import { AiSongCreatorModal } from './AiSongCreatorModal'
import { midiToGuitarHand } from './groovebox'
import { BackingVolumeBar } from '../jam/BackingVolumeBar'
import { clearAllDrums, clearDrumRow, copyBar1ToRest, fillDrumRow, stepRulerLabel } from './beatHelper'

type SetBeat = (f: Beat | ((b: Beat) => Beat), remember?: boolean) => void
const QUANT: { id: number; label: string }[] = [{ id: 1, label: '1/16' }, { id: 2, label: '1/8' }, { id: 4, label: '1/4' }, { id: 0, label: 'Off' }]
const noteName = (m: number, flats: boolean) => (flats ? FLATS : SHARPS)[m % 12] + (Math.floor(m / 12) - 1)
/** The speaker's own delay (what a finger hears late): taken off hits recorded on the pads and keys. */
const outLatency = () => { const c = audio() as AudioContext & { outputLatency?: number }; return (c.outputLatency || 0) + (c.baseLatency || 0.01) }
/** Restart a CSS animation without a forced layout: switch between two classes that run the same keyframes. */
function flash(el: Element, cls: string) {
  const b = cls + '-b'
  if (el.classList.contains(cls)) { el.classList.remove(cls); el.classList.add(b) } else { el.classList.remove(b); el.classList.add(cls) }
}
const useStep = (t: StudioTransport) => useSyncExternalStore(f => t.onStep(f), () => t.step)

export function StudioScreen({ active, compact = false }: { active: boolean; compact?: boolean }) {
  const [beat, setBeatRaw] = useState<Beat>(() => loadBeat())
  const [view, setView] = usePersist<'pads' | 'keys'>('studioTableView', 'pads')
  const [playing, setPlaying] = useState(false)
  const [recording, setRecording] = useState(false)
  const [quant, setQuant] = usePersist('studioQuant', 1)
  const [msg, setMsg] = useState('')
  const [settings, setSettings] = usePersist('studioSettings', false)
  const [width, setWidth] = useState(400)
  const box = useRef<HTMLDivElement>(null)
  const posture = useFoldPosture()
  const t = useRef<StudioTransport | null>(null)
  const tr = () => (t.current ??= sharedTransport())
  const history = useRef<Beat[]>([])
  const future = useRef<Beat[]>([])
  const cur = useRef(beat)
  cur.current = beat

  const setBeat: SetBeat = useCallback((next, remember = true) => {
    setBeatRaw(prev => {
      const b = typeof next === 'function' ? next(prev) : next
      if (remember && b !== prev) { history.current.push(prev); if (history.current.length > 60) history.current.shift(); future.current = [] }
      return b
    })
  }, [])
  const guitar = useInstrument()
  useEffect(() => {
    if (!active) return
    tr().beatBus.gain.setTargetAtTime(1, audio().currentTime, 0.02)
    // inside a floating window (compact) the page under it keeps its own floating cards: switching the float screen to
    // 'studio' there swapped the window itself out (the beat maker card closed and other cards opened)
    if (compact) return
    setFloatScreen('studio')
    setFloatResting('studio', false)
    return () => { setFloatScreen('jam'); clearFloat('studio') }
  }, [active, compact])
  useEffect(() => {
    if (!active) return
    const chords = beatChords(beat)
    const keyLabel = `${beat.key} ${beat.minor ? 'minor' : 'major'}`
    publishFloat('studio', {
      title: beat.name || 'Beat maker',
      keyName: keyLabel,
      keyPcs: scaleInfo(beat.key, beat.minor ? 'minor' : 'major').pcs,
      chordNow: chords[0]?.name ?? `${beat.key}${beat.minor ? 'm' : ''}`,
      chordNext: chords[1]?.name,
      bpm: beat.bpm,
      tuning: guitar.midis,
      flats: keyPrefersFlats(beat.key, beat.minor),
    })
  }, [active, beat, guitar.midis])
  useEffect(() => { tr().setBeat(beat); const id = setTimeout(() => saveBeat(beat), 300); return () => clearTimeout(id) }, [beat]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onBeatChange(b => setBeat(b)), [setBeat])
  useEffect(() => { void prepareKit(beat.kit) }, [beat.kit])
  // leaving the beat maker stops the beat, unless the looper has loops going on it (the looper bar keeps it)
  useEffect(() => () => { if (!t.current?.keep()) t.current?.stop() }, [])
  useEffect(() => { if (!active && t.current?.playing && !t.current.keep()) { t.current.stop(); setPlaying(false); setRecording(false) } }, [active])
  // the shared clock can be started and stopped from the looper too
  useEffect(() => { const id = setInterval(() => { const p = !!t.current?.playing; setPlaying(v => (v === p ? v : p)) }, 250); return () => clearInterval(id) }, [])
  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  // your own pad sounds (phone)
  const [mine, setMine] = useState<MySounds>(mySounds)
  useEffect(() => { void loadMyPads(mine).then(m => { tr().custom = m }) }, [mine]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    for (const d of Object.values(beat.pads ?? {})) if (d?.src === 'file' && d.file && !tr().files.has(d.file.uri)) void loadSample(d.file).then(b => { if (b) tr().files.set(d.file!.uri, b) })
  }, [beat.pads]) // eslint-disable-line react-hooks/exhaustive-deps

  const play = (countIn = 0) => { void audio().resume(); tr().start(countIn); setPlaying(true) }
  const stop = () => { if (stationMade()) station().stopNow(); else t.current?.stop(); setPlaying(false); setRecording(false) }
  const toggleRecord = () => {
    take.current = null
    if (recording) { setRecording(false); setMsg(''); return }
    setRecording(true)
    if (!tr().playing) play(4)
    setMsg('Recording Pads: 4-beat count-in, then tap Kick / Snare / Hat pads — every hit lights up right on the Step Grid!')
  }
  const makeBlankBeat = () => {
    setBeat(b => ({
      ...b,
      name: 'My beat',
      rows: [],
      layers: [],
      tracks: [],
      parts: undefined,
      chain: undefined,
      chainOn: false,
    }))
    setMsg('Blank beat ready! Tap ● Rec Pads (4-beat count-in) or tap Step Grid squares to build your groove.')
  }
  // Pads recorded with ● Rec Pads now write DIRECTLY into the visible Step Grid (`beat.rows`)
  // so every drum hit you tap immediately lights up on screen! Each new loop pass saves an Undo snapshot.
  const take = useRef<{ pass: number; hits: number } | null>(null)
  const recordHit = (voice: PadId, vel: number) => {
    const s = recStep()
    const x = t.current
    if (s === null || !x) return
    const pass = Math.floor((audio().currentTime - outLatency() - x.t0 + x.stepDur / 2) / x.loopDur)
    let tk = take.current
    const fresh = !tk || (tk.pass !== pass && tk.hits > 0)
    if (fresh) tk = take.current = { pass, hits: 0 }
    tk!.pass = pass
    tk!.hits++
    setBeat(b => {
      const n = totalSteps(b)
      const hasRow = b.rows.some(r => r.voice === voice)
      const baseRows = hasRow ? b.rows : [...b.rows, { voice, steps: Array(n).fill(0) }]
      const rows = baseRows.map(r =>
        r.voice === voice
          ? { ...r, steps: r.steps.map((v, i) => (i === s ? Math.max(v, vel) : v)) }
          : r,
      )
      return { ...b, rows }
    }, fresh)
  }
  const undo = () => { const p = history.current.pop(); if (p) { future.current.push(cur.current); setBeat(p, false) } }
  const redo = () => { const n = future.current.pop(); if (n) { history.current.push(cur.current); setBeatRaw(n) } }
  // Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) on a keyboard
  const ur = useRef({ undo, redo })
  ur.current = { undo, redo }
  useEffect(() => {
    if (!active) return
    const k = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
      if (typing || !(e.ctrlKey || e.metaKey)) return
      const key = e.key.toLowerCase()
      if (key === 'z' && !e.shiftKey) { e.preventDefault(); ur.current.undo() }
      else if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); ur.current.redo() }
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [active])
  /** The step a hit made right now belongs to (snapped to the grid), or null when not recording. */
  const recStep = (): number | null => {
    const x = t.current
    const looping = loopRec.current
    if (!(recording || looping) || !x?.playing) return null
    if (looping) loopHits.current++
    const n = totalSteps(beat)
    const pos = x.position(audio().currentTime - outLatency())
    if (!quant) return Math.floor(pos) % n
    return (Math.round(pos / quant) * quant) % n
  }
  // while the looper records, what you play on the on-screen keys and pads is saved as notes, in time (not the speaker's sound)
  const loopRec = useRef(false)
  const loopHits = useRef(0)

  const st = useStation()
  loopRec.current = !!st.rec && st.rec.status === 'rec'
  // the looper's tracks, for Bounce (a bounce lands on an empty track and mutes the others)
  const loops = {
    layers: [0, 1, 2, 3].filter(i => st.loopOf(i)).map(i => ({ id: String(i), mute: st.s.tracks[i].mute })),
    addRaw: async (x: Float32Array, bars: number) => { const i = [0, 1, 2, 3].find(k => !st.loopOf(k)); if (i === undefined) return ''; await st.putOn(i, x, bars, 0); return String(i) },
    setMutes: (m: Record<string, boolean>) => Object.entries(m).forEach(([id, mu]) => st.setTrack(Number(id), { mute: mu })),
    remove: (id: string) => st.clear(Number(id)),
  }
  // foot pedal: press = record / overdub on the looper's selected track, the other pedal = undo, hold = stop (or plain start/stop)
  const [pedalMode, setPedalMode] = usePersist<'loop' | 'play'>('studioPedal', 'loop')
  usePedals({
    startStop: () => { if (pedalMode === 'loop') void st.press(); else if (tr().playing) stop(); else play(0) },
    record: () => void st.press(),
    restart: () => { if (pedalMode === 'loop') st.undo(); else if (tr().playing) play(0) },
    hold: (a: PedalAction) => { if (a === 'startStop' || a === 'record') stop() },
  })

  // Clean tactile Beat Maker ('deck') is the default view: all existing tools open as floating windows from tidy top dropdowns.
  // One-time migration ensures returning installs that had legacy 'stage'/'studio' saved in localStorage upgrade to 'deck' once.
  const [stageMode, setStageMode] = useState<'deck' | 'stage' | 'studio' | 'voice'>(() => {
    if (compact) return 'deck'
    try {
      const migrated = localStorage.getItem('kg:studioDeckDefaultV1') === '1'
      if (!migrated) {
        localStorage.setItem('kg:studioDeckDefaultV1', '1')
        localStorage.setItem('kg:studioStage', '"deck"')
        return 'deck'
      }
      const saved = localStorage.getItem('kg:studioStage')
      if (saved === '"studio"') return 'studio'
      if (saved === '"voice"') return 'voice'
      if (saved === '"stage"') return 'stage'
      if (saved === '"deck"') return 'deck'
    } catch { /* private */ }
    return 'deck'
  })
  const setStage = (next: 'deck' | 'stage' | 'studio' | 'voice') => {
    setStageMode(next)
    try {
      localStorage.setItem('kg:studioDeckDefaultV1', '1')
      localStorage.setItem('kg:studioStage', JSON.stringify(next))
    } catch { /* private */ }
  }
  // the cockpit (full screen) is inside Beat Studio; Leave goes back to the windows
  const [cockpit, setCockpit] = usePersist('studioCockpit', true)
  const [guideOpen, setGuideOpen] = usePersist('studioGuideOpen', false)
  const [helperTip, setHelperTip] = useState('')
  const [vibeOpen, setVibeOpen] = useState(false)
  const wide = width >= 720
  const flats = keyPrefersFlats(beat.key, beat.minor)

  const importFromStrum = useCallback(() => {
    const sState = strumMachine.getState()
    const chart = sState.chart
    const barsToUse = Math.min(8, Math.max(1, chart.bars.length <= 2 ? chart.bars.length : chart.bars.length <= 4 ? 4 : 8)) as 1 | 2 | 4 | 8
    const qualMap: Record<string, number[]> = {
      '': [0, 4, 7], m: [0, 3, 7], '5': [0, 7, 12], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10],
      maj7: [0, 4, 7, 11], dim: [0, 3, 6], sus4: [0, 5, 7], add9: [0, 2, 4, 7],
    }
    const notes: PNote[] = []
    for (let bi = 0; bi < barsToUse; bi++) {
      const bar = chart.bars[bi % chart.bars.length]
      const segLen = bar.chords.length > 1 ? 8 : 16
      bar.chords.slice(0, 2).forEach((sym, si) => {
        const parsed = parseChordQual(sym)
        if (!parsed) return
        const ivs = qualMap[parsed.qual] ?? [0, 4, 7]
        const rootMidi = 48 + parsed.rootPc
        for (const iv of ivs) {
          notes.push({ s: bi * 16 + si * segLen, l: segLen - 1, m: rootMidi + iv, v: 0.78 })
        }
      })
    }
    const cv = strumMachine.effectiveChordVoice()
    const instId = cv === 'orchestra' || cv === 'cinematic' ? 'strings' : cv === 'rhodes' ? 'epiano' : cv === 'grand' ? 'grand' : cv === 'organ' ? 'organ' : cv === 'ambient' ? 'ambient' : cv === 'banjo' ? 'banjo' : allInstrs().some(x => x.id === cv) ? cv : 'acoustic'
    setBeat(b => {
      const sized = setBars({ ...b, bpm: sState.bpm, key: chart.tonic, minor: chart.minor }, barsToUse)
      const rest = sized.tracks.filter(x => x.inst !== instId)
      const track: Track = { id: newId(), inst: instId, notes, vol: 0.85, space: instr(instId).space }
      return { ...sized, tracks: [...rest, track] }
    })
    setMsg(`Imported "${chart.name}" (${barsToUse} bars, ${sState.bpm} BPM) into Beat Maker!`)
  }, [setBeat])

  // the helper can change the beat by words ("snare a bit late", "more swing", "make it trap", "120 bpm" …)
  const cmdRef = useRef({ beat, setBeat, play, stop, undo })
  cmdRef.current = { beat, setBeat, play, stop, undo }
  const runBeatCmd = useCallback((q: string) => {
    const c = beatCommand(cmdRef.current.beat, q)
    if (!c) return null
    if (c.undo) cmdRef.current.undo()
    if (c.beat) cmdRef.current.setBeat(c.beat)
    if (c.stop) cmdRef.current.stop()
    if (c.play && !tr().playing) cmdRef.current.play(0)
    if (c.fill) { const x = tr(); x.fillOn = true; setTimeout(() => { x.fillOn = false }, Math.max(400, x.barDur * 1000)) }
    return c.say
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useScreenCommands('beatmaker', runBeatCmd)

  const recBanner = recording ? (
    <div className="st-rec-banner row" role="status" data-testid="st-rec-banner">
      <span><b>● RECORDING PADS LIVE</b> — Tap Kick / Snare / Hat pads (hits appear right on the Step Grid!)</span>
      <span className="row" style={{ gap: 6 }}>
        <button className="btn sm" onClick={undo} disabled={!history.current.length}>↶ Undo Pass</button>
        <button className="btn sm" onClick={makeBlankBeat}>🧹 Blank</button>
        <button className="btn sm primary" onClick={toggleRecord}>✓ Done</button>
      </span>
    </div>
  ) : null

  const header = (
    <Win id="top" title="Controls" className="panel st-top" bodyClass="">
      <div className="st-transport">
        <button className={`btn primary st-play${playing ? ' on' : ''}`} onClick={() => (playing ? stop() : play())} aria-label={playing ? 'Stop' : 'Play'}>{playing ? '■' : '▶'}</button>
        <button className={`btn st-rec${recording ? ' on' : ''}`} onClick={toggleRecord} aria-pressed={recording} aria-label="Record what you play into the beat" data-testid="st-rec-pads">
          {recording ? '● Rec On' : '● Rec Pads'}
        </button>
        <button className="btn sm" onClick={makeBlankBeat} title="Clear everything and start a blank beat from scratch" data-testid="st-blank-beat">🧹 Blank</button>
        <BeatLight t={tr()} playing={playing} />
        <Tempo bpm={beat.bpm} onChange={bpm => setBeat(b => ({ ...b, bpm }))} />
        <span className="st-spacer" />
        <button className="btn sm primary" onClick={() => setStage('deck')} data-testid="st-back-deck">🎛 Beat Maker</button>
        <button className="btn sm" onClick={() => setStage('stage')} data-testid="st-back-stage">🎸 Jam Stage</button>
        <button className="btn sm" onClick={() => setStage('voice')} data-testid="st-open-voice" title="Turn your voice into beats, basslines, synths & chords">🎤 Voice Studio</button>
        <RigChip />
        <button className="btn sm" onClick={undo} disabled={!history.current.length} aria-label="Undo" title="Undo">↶</button>
        <button className="btn sm" onClick={redo} disabled={!future.current.length} aria-label="Redo" title="Redo">↷</button>
        <button className={`btn sm${guideOpen ? ' on' : ''}`} aria-pressed={guideOpen} onClick={() => setGuideOpen(!guideOpen)} data-testid="st-guide">🧭 Guide Me</button>
        <button className="btn sm" onClick={() => setVibeOpen(true)} data-testid="st-vibe"><Ico n="film" /> Song vibe</button>
        <button className="btn sm" onClick={() => askAssistant(`Give me ideas for my beat "${beat.name}"`, 'beat')}><Ico n="sparkles" /> Ideas</button>
        {!cockpit && active && <button className="btn sm" onClick={() => setCockpit(true)} data-testid="st-cockpit"><Ico n="expand" /> Full screen</button>}
      </div>
      {recBanner}
      <BackingVolumeBar compact />
      <PartsBar t={tr()} beat={beat} setBeat={setBeat} />
      <div className="st-row">
        <label className="field st-field"><span>Start from</span>
          <select className="select" value="" onChange={e => { const s = STARTERS.find(x => x.id === e.target.value); if (s) { setBeat(s.make()); setMsg(`${s.label}: press ▶, then change anything.`) } }}>
            <option value="">A style…</option>
            {STARTERS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <label className="field st-field"><span>Drum kit</span>
          <select className="select" value={beat.kit} onChange={e => setBeat(b => ({ ...b, kit: e.target.value as KitId }))} title={kitInfo(beat.kit).hint}>
            {KITS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </label>
        <VolumesButton />
        <button
          className="btn sm"
          onClick={importFromStrum}
          title="Import the active Strum Machine chord progression into Beat Maker"
        >
          ← From Strum Machine
        </button>
        <button className="btn sm" onClick={() => openStrumGrid()} title="Open Strum Machine backing tracks">
          Strum Machine ↗
        </button>
        <button className="btn sm st-more" aria-expanded={settings} onClick={() => setSettings(!settings)}>{settings ? 'Fewer settings' : 'Key, bars, save…'}</button>
      </div>
      {settings && (
        <>
          <div className="st-row">
            <label className="field st-field"><span>Key</span>
              <select className="select" value={`${beat.key}${beat.minor ? 'm' : ''}`} onChange={e => { const v = e.target.value; setBeat(b => ({ ...b, key: v.replace('m', ''), minor: v.endsWith('m') })) }}>
                {KEYS.flatMap(k => [k, k + 'm']).map(k => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
            <label className="field st-field"><span>Bars</span>
              <span className="seg st-bars" role="group" aria-label="Bars">
                {([1, 2, 4, 8] as const).map(n => <button key={n} aria-pressed={beat.bars === n} onClick={() => setBeat(b => setBars(b, n))}>{n}</button>)}
              </span>
            </label>
            <label className="field st-field st-swing"><span>Swing {Math.round((beat.swing / 0.33) * 100)}%</span>
              <input type="range" min={0} max={0.33} step={0.01} value={beat.swing} onChange={e => setBeat(b => ({ ...b, swing: Number(e.target.value) }), false)} />
            </label>
            <label className="field st-field"><span>Recording snaps to</span>
              <select className="select" value={quant} onChange={e => setQuant(Number(e.target.value))}>
                {QUANT.map(q => <option key={q.id} value={q.id}>{q.label}</option>)}
              </select>
            </label>
          </div>
          <SaveRow beat={beat} setBeat={b => { setBeat(b); setMsg(`Opened "${b.name}".`) }} />
        </>
      )}
      {msg && <p className="small muted" style={{ margin: 0 }} role="status">{msg}</p>}
    </Win>
  )

  const pads = <Pads t={tr()} beat={beat} setBeat={setBeat} recordHit={recordHit} mine={mine} setMine={setMine} undo={undo} canUndo={history.current.length > 0} />

  const keys = <Keys t={tr()} beat={beat} setBeat={setBeat} recStep={recStep} quant={quant} />
  const tabletop = active && !compact && posture.tabletop

  const floatingPlay = !compact ? (
    <FloatingBeatTransport
      active={active}
      t={tr()}
      bpm={beat.bpm}
      playing={playing}
      recording={recording}
      canUndo={history.current.length > 0}
      onPlay={() => play()}
      onStop={stop}
      onToggleRecord={toggleRecord}
      onBpm={bpm => setBeat(b => ({ ...b, bpm }))}
      onUndo={undo}
    />
  ) : null

  const renderToolPopup = (id: Exclude<BeatToolPopupId, null>, onClose: () => void) => {
    switch (id) {
      case 'pads16':
        return <Pads t={tr()} beat={beat} setBeat={setBeat} recordHit={recordHit} mine={mine} setMine={setMine} undo={undo} canUndo={history.current.length > 0} bare />
      case 'keys':
        return <Keys t={tr()} beat={beat} setBeat={setBeat} recStep={recStep} quant={quant} bare />
      case 'steps':
        return <Steps beat={beat} setBeat={setBeat} t={tr()} onTip={setHelperTip} />
      case 'roll':
        return <Roll t={tr()} beat={beat} setBeat={setBeat} />
      case 'layers':
        return <Layers beat={beat} setBeat={setBeat} />
      case 'voice':
        return (
          <VoiceSynthStudio
            compact
            beat={beat}
            playing={playing}
            onTogglePlay={() => (playing ? stop() : play(0))}
            onUpdateBeat={(next, autoPlay) => {
              setBeat(next)
              if (autoPlay) {
                tr().setBeat(next)
                if (!playing) play(0)
              }
            }}
            onOpenStage={onClose}
            onOpenBeatStudio={() => { onClose(); setStage('studio'); setCockpit(false) }}
          />
        )
      case 'looper':
        return <LoopWin pedalMode={pedalMode} setPedalMode={setPedalMode} />
      case 'helper':
        return (
          <div className="stack" style={{ gap: 10 }}>
            <BeatHelperBar beat={beat} setBeat={setBeat} tip={helperTip} onTip={setHelperTip} canUndo={history.current.length > 0} onUndo={undo} />
            <BeatGuideCoach beat={beat} setBeat={setBeat} onTip={setHelperTip} onClose={onClose} />
          </div>
        )
      case 'aisong':
        return (
          <AiSongCreatorModal
            beat={beat}
            onApplyBeat={(next, autoPlay) => {
              setBeat(next)
              if (autoPlay) {
                tr().setBeat(next)
                if (!playing) play(0)
              }
            }}
            onClose={onClose}
          />
        )
      case 'stage':
        return (
          <BeatStageView
            t={tr()}
            beat={beat}
            setBeat={setBeat}
            playing={playing}
            play={play}
            stop={stop}
            compact
            onOpenVoice={() => { onClose(); setStage('voice') }}
            onOpenStudio={() => { onClose(); setStage('studio'); setCockpit(false) }}
          />
        )
      case 'vibe':
        return <MatchVibe beat={beat} setBeat={setBeat} playing={playing} play={() => play()} stop={stop} />
      case 'practice':
        return <Practice t={tr()} beat={beat} flats={flats} />
      case 'fxpad':
        return <Effects t={tr()} playing={playing} play={play} />
      case 'reference':
        return <RefTrack t={tr()} beat={beat} setBeat={setBeat} playing={playing} play={play} />
      case 'mix':
        return (
          <div className="stack" style={{ gap: 10 }}>
            <BackingVolumeBar compact />
            <Mix t={tr()} beat={beat} setBeat={setBeat} />
            <DrumMix beat={beat} setBeat={setBeat} />
          </div>
        )
      case 'export':
        return (
          <div className="stack" style={{ gap: 10 }}>
            <SaveRow beat={beat} setBeat={b => { setBeat(b); setMsg(`Opened "${b.name}".`) }} />
            <BounceSave t={tr()} beat={beat} setBeat={setBeat} loops={loops} play={play} stop={stop} />
            <SongBeatSave beat={beat} />
            <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="btn" data-testid="save-midi" onClick={() => { void import('./beatMidi').then(m => m.saveBeatMidi(beat)).then(n => setMsg(`Saved ${n}: open it in GarageBand, Logic, Ableton or Gig Performer.`)).catch(() => setMsg('Couldn\'t save the MIDI file.')) }}>
                <Ico n="file" /> Save as MIDI
              </button>
              <span className="small muted">The notes, not the sound: open it in another music app and keep editing (4 times round).</span>
            </div>
          </div>
        )
      case 'settings':
        return (
          <div className="stack" style={{ gap: 12 }}>
            <div className="st-row">
              <label className="field st-field"><span>Bars</span>
                <span className="seg st-bars" role="group" aria-label="Bars">
                  {([1, 2, 4, 8] as const).map(n => <button key={n} aria-pressed={beat.bars === n} onClick={() => setBeat(b => setBars(b, n))}>{n}</button>)}
                </span>
              </label>
              <label className="field st-field" title={timeOf(beat).hint}><span>Time</span>
                <select className="select" value={timeOf(beat).id} onChange={e => setBeat(b => setTime(b, e.target.value))} aria-label="Time signature" data-testid="gb-time">
                  {TIMES.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
                </select>
              </label>
              <label className="field st-field st-swing"><span>Swing {Math.round((beat.swing / 0.33) * 100)}{timeOf(beat).perBeat !== 4 ? ' (16ths only)' : ''}</span>
                <input type="range" min={0} max={0.33} step={0.01} value={beat.swing} aria-label="Swing" data-testid="gb-swing"
                  onChange={e => setBeat(b => ({ ...b, swing: Number(e.target.value) }), false)} />
              </label>
              <label className="field st-field"><span>Recording snaps to</span>
                <select className="select" value={quant} onChange={e => setQuant(Number(e.target.value))}>
                  {QUANT.map(q => <option key={q.id} value={q.id}>{q.label}</option>)}
                </select>
              </label>
              <label className="field st-field"><span>Foot pedal</span>
                <select className="select" value={pedalMode} onChange={e => setPedalMode(e.target.value as 'loop' | 'play')}>
                  <option value="loop">Looper record / undo</option>
                  <option value="play">Beat Play / Stop</option>
                </select>
              </label>
            </div>
            <div className="st-row">
              <label className="field st-field"><span>Start from a preset style</span>
                <select className="select" value="" onChange={e => { const s = STARTERS.find(x => x.id === e.target.value); if (s) { setBeat(s.make()); setMsg(`${s.label}: press ▶, then change anything.`); onClose() } }}>
                  <option value="">Choose preset…</option>
                  {STARTERS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </label>
              <RigChip />
              <VolumesButton />
              <button className="btn sm" onClick={() => { openStrumGrid(); onClose() }}>Strum Machine ↗</button>
            </div>
          </div>
        )
    }
  }

  if (stageMode === 'deck') {
    return (
      <div className="stack studio" style={{ gap: compact ? 6 : 8 }} ref={box}>
        <BeatMakerDeck
          t={tr()}
          beat={beat}
          setBeat={setBeat}
          playing={playing}
          recording={recording}
          play={play}
          stop={stop}
          toggleRecord={toggleRecord}
          recStep={recStep}
          recordHit={recordHit}
          undo={undo}
          canUndo={history.current.length > 0}
          redo={redo}
          canRedo={future.current.length > 0}
          makeBlankBeat={makeBlankBeat}
          importFromStrum={importFromStrum}
          compact={compact}
          statusMsg={msg}
          renderToolPopup={renderToolPopup}
          onOpenClassicStudio={() => { setStage('studio'); setCockpit(false) }}
        />
      </div>
    )
  }

  if (stageMode === 'voice') {
    return (
      <div className="stack studio" style={{ gap: compact ? 8 : 10 }} ref={box}>
        <VoiceSynthStudio
          compact={compact}
          beat={beat}
          playing={playing}
          onTogglePlay={() => (playing ? stop() : play(0))}
          onUpdateBeat={(next, autoPlay) => {
            setBeat(next)
            if (autoPlay) {
              tr().setBeat(next)
              if (!playing) play(0)
            }
          }}
          onOpenStage={() => setStage('deck')}
          onOpenBeatStudio={() => { setStage('studio'); setCockpit(false) }}
        />
      </div>
    )
  }

  if (stageMode === 'stage') {
    return (
      <div className="stack studio" style={{ gap: compact ? 8 : 10 }} ref={box}>
        <BeatStageView
          t={tr()}
          beat={beat}
          setBeat={setBeat}
          playing={playing}
          play={play}
          stop={stop}
          compact={compact}
          onOpenVoice={() => setStage('voice')}
          onOpenStudio={() => setStage('deck')}
        />
        {floatingPlay}
      </div>
    )
  }

  if (active && cockpit && !compact) return (
    <div className="stack studio" ref={box}>
      {recBanner}
      <Cockpit t={tr()} beat={beat} setBeat={setBeat} playing={playing} recording={recording} play={play} stop={stop} toggleRecord={toggleRecord}
        undo={undo} redo={redo} canUndo={history.current.length > 0} canRedo={future.current.length > 0} msg={msg} onLeave={() => setCockpit(false)}
        helperTip={helperTip} onHelperTip={setHelperTip} guideOpen={guideOpen} setGuideOpen={setGuideOpen}
        pads={o => <Pads t={tr()} beat={beat} setBeat={setBeat} recordHit={recordHit} mine={mine} setMine={setMine} undo={undo} canUndo={history.current.length > 0} bare ck={o} />}
        keys={<Keys t={tr()} beat={beat} setBeat={setBeat} recStep={recStep} quant={quant} bare />}
        more={header} mixEl={<Mix t={tr()} beat={beat} setBeat={setBeat} />} saveEl={<BounceSave t={tr()} beat={beat} setBeat={setBeat} loops={loops} play={play} stop={stop} />} />
      {floatingPlay}
    </div>
  )
  return (
    <div className="stack studio" style={{ gap: 10 }} ref={box}>
      {floatingPlay}
      {vibeOpen && (
        <div className="sheet-backdrop" onClick={() => setVibeOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Match a song's vibe" onClick={e => e.stopPropagation()}>
            <div className="sheet-head"><h2>Match a song's vibe</h2><button className="btn sm" onClick={() => setVibeOpen(false)}>Close</button></div>
            <MatchVibe beat={beat} setBeat={setBeat} playing={playing} play={() => play()} stop={stop} />
          </div>
        </div>
      )}
      <ChromeBar id="beat-helper" label="Beat Helper" edge="top" pillAlign="left" minH={44} maxH={220} active={active}>
        <BeatHelperBar
          beat={beat}
          setBeat={setBeat}
          tip={helperTip}
          onTip={setHelperTip}
          canUndo={history.current.length > 0}
          onUndo={undo}
        />
      </ChromeBar>
      {guideOpen && (
        <BeatGuideCoach
          beat={beat}
          setBeat={setBeat}
          onTip={setHelperTip}
          onClose={() => setGuideOpen(false)}
        />
      )}
      <WinArea area="studio" className={`st-wins${wide ? ' wide' : ''}`} defaultHidden={['roll', 'mix']}>
        {header}
        <Win id="steps" title="Step grid" className="panel"><Steps beat={beat} setBeat={setBeat} t={tr()} onTip={setHelperTip} /></Win>
        {pads}
        <Win id="layers" title="Drum layers" className="panel" bodyClass="stack" bodyStyle={{ gap: 8 }}><Layers beat={beat} setBeat={setBeat} /></Win>
        {keys}
        <LoopWin pedalMode={pedalMode} setPedalMode={setPedalMode} />
        <Effects t={tr()} playing={playing} play={play} />
        <BounceSave t={tr()} beat={beat} setBeat={setBeat} loops={loops} play={play} stop={stop} />
        <Roll t={tr()} beat={beat} setBeat={setBeat} />
        <Mix t={tr()} beat={beat} setBeat={setBeat} />
        <Practice t={tr()} beat={beat} flats={flats} />
      </WinArea>
      {tabletop && (
        <div className="st-table" style={{ gridTemplateRows: `${posture.top}px ${posture.hinge}px 1fr` }} role="region" aria-label="Beat maker, half-folded">
          <div className="st-table-top">
            <div className="st-transport">
              <button className={`btn primary st-play${playing ? ' on' : ''}`} onClick={() => (playing ? stop() : play())} aria-label={playing ? 'Stop' : 'Play'}>{playing ? '■' : '▶'}</button>
              <button className={`btn st-rec${recording ? ' on' : ''}`} onClick={toggleRecord} aria-pressed={recording} aria-label="Record what you play into the beat">●</button>
              <BeatLight t={tr()} playing={playing} />
              <Tempo bpm={beat.bpm} onChange={bpm => setBeat(b => ({ ...b, bpm }))} />
              <span className="st-spacer" />
              <div className="seg" role="group" aria-label="Bottom half">
                <button aria-pressed={view === 'pads'} onClick={() => setView('pads')}>Pads</button>
                <button aria-pressed={view === 'keys'} onClick={() => setView('keys')}>Keys</button>
              </div>
            </div>
            <Steps beat={beat} setBeat={setBeat} t={tr()} compact />
          </div>
          <div aria-hidden />
          <div className="st-table-bottom">{view === 'keys' ? keys : pads}</div>
        </div>
      )}
    </div>
  )
}

// ───────────────────────── the beat light: count-in numbers, then a flash on every beat (bar 1 brighter)
// ───────────────────────── tempo with tap
function Tempo({ bpm, onChange }: { bpm: number; onChange: (b: number) => void }) {
  const taps = useRef<number[]>([])
  const set = (b: number) => onChange(Math.max(40, Math.min(220, Math.round(b))))
  // type freely (the number can be "1" on the way to "120"); it's applied when you tap Done or away
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => { const v = Number(draft); if (draft && v > 0) set(v); setDraft(null) }
  // hold − or + and it keeps going, faster the longer you hold
  const cur = useRef(bpm)
  cur.current = bpm
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stopHold = () => { if (timer.current) clearTimeout(timer.current); timer.current = null }
  useEffect(() => stopHold, [])
  const hold = (dir: 1 | -1) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      stopHold()
      let n = 0
      const step = () => { set(cur.current + dir * (n > 12 ? 5 : 1)); cur.current = Math.max(40, Math.min(220, cur.current + dir * (n > 12 ? 5 : 1))); n++; timer.current = setTimeout(step, n === 1 ? 420 : n > 12 ? 90 : 110) }
      step()
    },
    onPointerUp: stopHold, onPointerLeave: stopHold, onPointerCancel: stopHold,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  return (
    <div className="st-tempo" role="group" aria-label="Tempo">
      <button className="btn sm st-hold" {...hold(-1)} aria-label="Slower (hold to keep going)">−</button>
      <input className="input" inputMode="numeric" enterKeyHint="done" value={draft ?? String(bpm)} aria-label="Beats per minute"
        onFocus={e => { setDraft(String(bpm)); e.currentTarget.select() }}
        onChange={e => setDraft(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
        onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <button className="btn sm st-hold" {...hold(1)} aria-label="Faster (hold to keep going)">+</button>
      <button className="btn sm" onPointerDown={() => {
        const now = performance.now()
        taps.current = [...taps.current.filter(x => now - x < 2500), now].slice(-6)
        if (taps.current.length >= 3) { const d = (taps.current[taps.current.length - 1] - taps.current[0]) / (taps.current.length - 1); set(60000 / d) }
      }}>Tap</button>
    </div>
  )
}

// ───────────────────────── name / save / open
function SaveRow({ beat, setBeat }: { beat: Beat; setBeat: (b: Beat) => void }) {
  const [list, setList] = useState(savedBeats)
  const [name, setName] = useState(beat.name)
  useEffect(() => setName(beat.name), [beat.name])
  return (
    <div className="st-row">
      <label className="field st-field"><span>Name</span>
        <input className="input" value={name} onChange={e => setName(e.target.value)} onBlur={() => name.trim() && name.trim() !== beat.name && setBeat({ ...beat, name: name.trim() })} />
      </label>
      <button className="btn sm" onClick={() => { const b = { ...beat, name: name.trim() || beat.name }; storeBeat(b); setList(savedBeats()) }}>Save</button>
      {list.length > 0 && (
        <label className="field st-field"><span>My beats</span>
          <select className="select" value="" onChange={e => { const b = list.find(x => x.name === e.target.value); if (b) setBeat(b) }}>
            <option value="">Open…</option>
            {list.map(b => <option key={b.name} value={b.name}>{b.name} ({b.bpm} BPM)</option>)}
          </select>
        </label>
      )}
      {list.some(b => b.name === beat.name) && <button className="btn sm ghost" onClick={() => { deleteStored(beat.name); setList(savedBeats()) }}>Delete saved</button>}
    </div>
  )
}

// ───────────────────────── pads (finger drumming)
const PAD_HUE: Partial<Record<Voice, number>> = { kick: 0, snare: 28, clap: 45, rim: 60, ghost: 28, hat: 180, open: 195, pedal: 170, crash: 210, ride: 225, bell: 240, china: 255, splash: 215, tom1: 300, tom2: 310, tom3: 320, impact: 350, riser: 270, snap: 140 }
const MAIN: Voice[] = ['kick', 'snare', 'hat']
type PadPage = 'kit' | 'perc' | 'mine' | 'levels'
interface CockpitPadOpts {
  /** a pad was played: the cockpit makes it the selected sound */
  onPick?: (v: PadId) => void
  /** Mute mode: a tap mutes or unmutes that sound instead of playing it */
  muteMode?: boolean
  /** 16 Levels plays this sound */
  levelsOf?: PadId
}
function Pads({ t, beat, setBeat, recordHit, mine, setMine, undo, canUndo, bare, ck }: { t: StudioTransport; beat: Beat; setBeat: SetBeat; recordHit: (v: PadId, vel: number) => void; mine: MySounds; setMine: (m: MySounds) => void; undo: () => void; canUndo: boolean; bare?: boolean; ck?: CockpitPadOpts }) {
  const [page, setPage] = usePersist<PadPage>('studioPadPage', 'kit')
  const [repeat, setRepeat] = usePersist<number>('studioRepeat', 0)
  const [size, setSize] = usePersist<'s' | 'm' | 'l'>('studioPadSize', 'm')
  const [bank, setBank] = usePersist<BankId>('studioBank', 'A')
  // the three you use most come first, as big pads with room between them
  const voices: PadId[] = page === 'kit' || page === 'levels' ? [...MAIN, ...padsFor(beat.kit).filter(v => !MAIN.includes(v))] : page === 'perc' ? PADS.perc : BANKS[bank] ?? BANKS.A
  const grid = useRef<HTMLDivElement>(null)
  const repeats = useRef(new Map<number, ReturnType<typeof setInterval>>())
  const held = useRef(new Map<number, Handle>())
  const rows = useRef(beat.rows)
  rows.current = beat.rows
  // Sample mode: hold a pad to record onto it (a quick tap never records). Edit pads: tap a pad to open its settings.
  // Two separate modes on purpose (owner: telling a tap from a hold was unreliable, taps started recordings).
  const sampler = useSampler(t, beat, setBeat)
  const [editMode, setEditMode] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [chop, setChop] = useState(false)
  const [getSound, setGetSound] = useState(false)
  const [chopMsg, setChopMsg] = useState('')
  const lastPad = useRef<string>('kick')
  // light up the pads the beat plays, straight on the page (no redraw of the screen on every step)
  useEffect(() => t.onStep(step => {
    const el = grid.current
    if (!el || step < 0) return
    for (const r of rows.current) {
      if (r.mute || !(r.steps[step] > 0)) continue
      const pad = el.querySelector(`[data-voice="${r.voice}"]`)
      if (pad) flash(pad, 'lit')
    }
  }), [t])
  // a pedal records onto the last pad you touched while Sample mode is on: press to start, let go to stop
  usePedals(sampler.on ? {
    startStop: () => { void sampler.down(lastPad.current) },
    record: () => { void sampler.down(lastPad.current) },
    up: () => { void sampler.up(lastPad.current, true) },
  } : {})
  const down = (e: React.PointerEvent<HTMLButtonElement>, voice: PadId) => {
    lastPad.current = voice
    const needsHold = sampler.on || repeat > 0 || (beat.pads?.[voice]?.mode ?? 'oneshot') !== 'oneshot'
    if (needsHold) {
      e.preventDefault()
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* noop */ }
    }
    if (editMode) { flash(e.currentTarget, 'hit'); haptic('light'); return }
    if (ck?.muteMode) { flash(e.currentTarget, 'hit'); haptic('light'); setBeat(b => toggleMute(b, voice)); ck.onPick?.(voice); return }
    ck?.onPick?.(voice)
    if (sampler.on) { flash(e.currentTarget, 'hit'); void sampler.down(voice); return }
    // the sound first, before anything else
    const r = e.currentTarget.getBoundingClientRect()
    const vel = e.pressure > 0 && e.pressure !== 0.5 ? Math.max(0.35, Math.min(1, e.pressure * 1.4)) : 0.55 + 0.45 * Math.min(1, Math.max(0, (r.bottom - e.clientY) / r.height))
    const h = t.hit(voice, vel)
    haptic('light')
    if (h && (beat.pads?.[voice]?.mode ?? 'oneshot') !== 'oneshot') held.current.set(e.pointerId, h)
    flash(e.currentTarget, 'hit')
    recordHit(voice, vel)
    if (repeat > 0) {
      // note repeat: keeps hitting on the grid while you hold the pad (in time with the beat when it's running)
      const every = t.stepDur * repeat
      const ctx = audio()
      let next = t.playing ? t.t0 + Math.ceil((ctx.currentTime - t.t0) / every) * every : ctx.currentTime + every
      const id = setInterval(() => { while (next < ctx.currentTime + 0.05) { t.hit(voice, vel * 0.85); next += every } }, 10)
      repeats.current.set(e.pointerId, id)
    }
  }
  const up = (e: React.PointerEvent<HTMLButtonElement>, voice: string) => {
    if (editMode) { setEditing(voice); return }
    if (sampler.on) { void sampler.up(voice); return }
    const id = repeats.current.get(e.pointerId)
    if (id) { clearInterval(id); repeats.current.delete(e.pointerId) }
    const h = held.current.get(e.pointerId)
    if (h) { h.stop(); held.current.delete(e.pointerId) }
  }
  useEffect(() => () => repeats.current.forEach(clearInterval), [])
  const muted = (v: string) => beat.rows.some(r => r.voice === v && r.mute)
  const levels = page === 'levels' && ck?.levelsOf
  const body = (
    <>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div className="seg" role="group" aria-label="Pad page">
          <button aria-pressed={page === 'kit'} onClick={() => setPage('kit')}>Drums</button>
          <button aria-pressed={page === 'perc'} onClick={() => setPage('perc')}>Percussion</button>
          <button aria-pressed={page === 'mine'} onClick={() => setPage('mine')}>Your pads</button>
          {ck?.levelsOf && <button aria-pressed={page === 'levels'} onClick={() => setPage('levels')} data-testid="pads-levels">16 Levels</button>}
        </div>
        {page === 'mine' && (
          <div className="seg" role="group" aria-label="Bank" data-testid="pad-bank">
            {(['A', 'B'] as const).map(k => <button key={k} aria-pressed={bank === k} onClick={() => setBank(k)} title={`Bank ${k}: pads ${k === 'A' ? '1–16' : '17–32'}`}>Bank {k}{BANKS[k].some(p => beat.pads?.[p]) ? ' •' : ''}</button>)}
          </div>
        )}
        <div className="row" style={{ gap: 6 }}>
          <button className={`btn sm st-sample${sampler.on ? ' on' : ''}`} aria-pressed={sampler.on} onClick={() => { setEditMode(false); void sampler.toggle() }} data-testid="sample-mode" title="Hold a pad to record your microphone onto that single pad">
            <Ico n="mic" /> {sampler.on ? 'Sampling: done' : 'Sample Mic'}
          </button>
          <button className={`btn sm st-editmode${editMode ? ' on' : ''}`} aria-pressed={editMode} data-testid="edit-pads"
            onClick={() => { if (sampler.on) void sampler.toggle(); setEditMode(m => !m) }}>
            <Ico n="sliders" /> {editMode ? 'Editing: done' : 'Edit pads'}
          </button>
        </div>
      </div>
      {sampler.on ? (
        <div className="st-sample-bar" role="status">
          <span className="st-meter" style={{ ['--lv' as string]: String(Math.min(1, sampler.level * 3)) }} aria-hidden />
          <span className="small">{sampler.msg || <><b>Hold a pad</b> and make a sound, let go to stop. A quick tap never records. To trim or change a pad, use <b>Edit pads</b>.</>}</span>
          <MicFxPicker compact />
          {canUndo && <button className="btn sm" onClick={undo}>↶ Undo</button>}
        </div>
      ) : editMode ? (
        <div className="st-sample-bar st-edit-bar" role="status">
          <span className="small"><b>Tap a pad</b> to open its settings: trim, pitch, volume, backwards, how it plays, or put a note, chord or file on it.</span>
          {canUndo && <button className="btn sm" onClick={undo}>↶ Undo</button>}
        </div>
      ) : bare ? (
        <label className="field st-field st-inline"><span>Hold to repeat</span>
          <select className="select sm" value={repeat} onChange={e => setRepeat(Number(e.target.value))}>
            <option value={0}>Off</option><option value={4}>1/4</option><option value={2}>1/8</option><option value={1}>1/16</option><option value={0.5}>1/32</option>
          </select>
        </label>
      ) : (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div className="seg" role="group" aria-label="Pad size">
            {(['s', 'm', 'l'] as const).map(z => <button key={z} aria-pressed={size === z} onClick={() => setSize(z)}>{z === 's' ? 'Small' : z === 'm' ? 'Medium' : 'Big'}</button>)}
          </div>
          <label className="field st-field st-inline"><span>Hold to repeat</span>
            <select className="select sm" value={repeat} onChange={e => setRepeat(Number(e.target.value))}>
              <option value={0}>Off</option><option value={4}>1/4</option><option value={2}>1/8</option><option value={1}>1/16</option><option value={0.5}>1/32</option>
            </select>
          </label>
        </div>
      )}
      {levels && (
        <div className="st-pads size-m ck-levels" data-testid="levels-grid">
          {Array.from({ length: 16 }, (_, i) => {
            const vel = Math.round(((i + 1) / 16) * 100) / 100
            return (
              <button key={i} className="st-pad" style={{ ['--h' as string]: String(PAD_HUE[ck!.levelsOf as Voice] ?? 300), opacity: 0.45 + vel * 0.55 }}
                onPointerDown={e => { e.preventDefault(); t.hit(ck!.levelsOf!, vel); haptic('light'); flash(e.currentTarget, 'hit'); recordHit(ck!.levelsOf!, vel) }} aria-label={`${padLabel(beat, ck!.levelsOf!)} at ${Math.round(vel * 100)}%`}>
                <span>{Math.round(vel * 100)}%</span>
              </button>
            )
          })}
        </div>
      )}
      <div className={`st-pads size-${size}${sampler.on ? ' sampling' : ''}${repeat > 0 ? ' hold-repeat' : ''}${editMode ? ' editing' : ''}${ck?.muteMode ? ' mute-mode' : ''}`} ref={grid} hidden={!!levels}>
        {voices.map(v => {
          const d = beat.pads?.[v]
          const empty = isUserPad(v) && !d
          return (
            <button key={v} data-voice={v} className={`st-pad${ck?.muteMode && muted(v) ? ' is-muted' : ''}${page === 'kit' && MAIN.includes(v as Voice) ? ' big' : ''}${mine.map[v as Voice] || (d && d.src !== 'kit') ? ' mine' : ''}${empty ? ' empty' : ''}${sampler.recPad === v ? ' recording' : ''}`}
              style={{ ['--h' as string]: String(PAD_HUE[v as Voice] ?? (isUserPad(v) ? (Number(v.slice(1)) * 37) % 360 : 120)) }}
              onPointerDown={e => down(e, v)} onPointerUp={e => up(e, v)} onPointerCancel={e => up(e, v)} onContextMenu={e => e.preventDefault()}
              aria-label={`${padLabel(beat, v)}${editMode ? ': tap for its settings' : sampler.on ? ': hold to record' : ''}`}>
              {sampler.on && <Ico n={sampler.recPad === v ? 'record' : 'mic'} fill={sampler.recPad === v} className="st-pad-mic" />}
              {editMode && <Ico n="sliders" className="st-pad-mic" />}
              <span>{empty && !sampler.on ? '+' : padLabel(beat, v)}</span>
              {d && d.src !== 'kit' && <small className="st-pad-src">{d.src === 'rec' ? 'yours' : d.src === 'file' ? 'file' : d.src === 'chord' ? 'chord' : 'note'}</small>}
            </button>
          )
        })}
      </div>
      {page === 'mine' && !sampler.on && (
        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm" onClick={() => setGetSound(true)} data-testid="gs-open"><Ico n="upload" /> Get a sound</button>
          <button className="btn sm" onClick={() => setChop(true)} data-testid="chop-open"><Ico n="guitar" /> Chop a riff onto pads</button>
          {chopMsg && <span className="small" role="status">{chopMsg}</span>}
        </div>
      )}
      {getSound && <GetSound beat={beat} setBeat={(f, r) => setBeat(f, r)} onClose={() => setGetSound(false)} onDone={m => { setGetSound(false); setChopMsg(m) }} />}
      {chop && <ChopSheet setBeat={(f, r) => setBeat(f, r)} onClose={() => setChop(false)} onDone={n => { setChop(false); setChopMsg(`${n} notes are on Your pads. Play them, or pick "Your pads" as the Keyboard's sound to play one up and down.`) }} />}
      {page === 'mine' && !sampler.on && !voices.some(v => beat.pads?.[v]) && <p className="small muted" style={{ margin: 0 }}>Your own 32 pads, in banks A and B. Tap <b>Sample</b>, then hold a pad and make a sound. Or tap <b>Edit pads</b>, then a pad, to put an instrument note, chord or file on it.</p>}
      <LagNote />
      {mySoundsAvailable() && <MySoundsPanel pads={voices.filter(v => !isUserPad(v)) as Voice[]} mine={mine} setMine={setMine} />}
      {editing && (
        <PadEditor pad={editing} beat={beat} setBeat={(f, r) => setBeat(f, r)} t={t} mine={mine} onClose={() => setEditing(null)}
          onRecord={d => { if (d) void sampler.down(editing); else void sampler.up(editing, true) }} recording={sampler.recPad === editing} level={sampler.level} />
      )}
    </>
  )
  return bare ? <div className="stack ck-padbody" style={{ gap: 8 }}>{body}</div> : <Win id="pads" title="Drum pads" className="panel st-padpanel" bodyClass="stack" bodyStyle={{ gap: 8 }}>{body}</Win>
}

/** mute or unmute a sound everywhere it plays (its grid row and its rows in the layers) */
function toggleMute(b: Beat, v: string): Beat {
  const on = !(b.rows.find(r => r.voice === v)?.mute ?? (b.layers ?? []).some(l => l.rows.some(r => r.voice === v && r.mute)))
  return { ...b, rows: b.rows.map(r => (r.voice === v ? { ...r, mute: on } : r)), layers: (b.layers ?? []).map(l => ({ ...l, rows: l.rows.map(r => (r.voice === v ? { ...r, mute: on } : r)) })) }
}

/** Sample mode: the input stays open (nothing cut off at the start); hold = record, a quick tap does nothing. */
function useSampler(t: StudioTransport, beat: Beat, setBeat: SetBeat) {
  const [on, setOn] = useState(false)
  const [recPad, setRecPad] = useState<string | null>(null)
  const [level, setLevel] = useState(0)
  const [msg, setMsg] = useState('')
  const rec = useRef<InputRecorder | null>(null)
  const startAt = useRef<{ pad: string; t: number } | null>(null)
  const beatRef = useRef(beat)
  beatRef.current = beat
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => setLevel(rec.current?.level ?? 0), 80)
    return () => clearInterval(id)
  }, [on])
  useEffect(() => () => rec.current?.stop(), [])
  const open = async () => {
    if (rec.current?.open) return true
    try { rec.current ??= new InputRecorder(); await rec.current.start(); return true } catch { setMsg('The microphone couldn\'t be opened. Allow microphone access for KGuitar, then try again.'); return false }
  }
  const toggle = async () => {
    if (on) { setOn(false); setMsg(''); rec.current?.stop(); return }
    setOn(true)
    setMsg('')
    await open()
  }
  const down = async (pad: string) => {
    if (startAt.current) return
    if (!(await open())) return
    haptic('medium')
    quietForMic(true)
    startAt.current = { pad, t: audio().currentTime }
    setRecPad(pad)
  }
  /** Stop: returns 'tap' for a quick tap (no recording), 'rec' when a sound went onto the pad. */
  const up = async (pad: string, force = false): Promise<'tap' | 'rec' | 'none'> => {
    const s = startAt.current
    startAt.current = null
    setRecPad(null)
    if (s) quietForMic(false)
    if (!s || s.pad !== pad) return 'none'
    const ctx = audio()
    const held = ctx.currentTime - s.t
    // a quick tap never records (and never touches what's on the pad)
    if (held < 0.35 && !force) { setMsg('Hold the pad while you make the sound (a quick tap doesn\'t record).'); return 'tap' }
    const lat = latencyMs(kindOf(rec.current?.input?.external)) / 1000
    try {
      const pre = 0.06
      const raw = await rec.current!.capture(Math.max(0, s.t - pre - lat), held + pre + 0.12)
      const sr = ctx.sampleRate
      const cut = trimSilence(raw, sr)
      let peak = 0
      for (let i = 0; i < raw.length; i++) peak = Math.max(peak, Math.abs(raw[i]))
      if (peak < 0.004) { setMsg('That was too quiet to use: get closer to the mic and try again.'); return 'rec' }
      // level it so a quiet "tss" is as loud as the kit
      const gain = Math.min(8, 0.85 / peak)
      // the mic effect goes onto the recording
      const data = await applyMicFx(raw.map(v => v * gain), sr, micFx())
      if (data.length !== raw.length) { const c2 = trimSilence(data, sr); cut.start = c2.start; cut.end = c2.end }
      const id = newId()
      await saveSample(id, data, sr)
      const piece = data.subarray(Math.round(cut.start * sr), Math.round(cut.end * sr))
      const root = detectRoot(piece, sr) ?? undefined
      const prev = beatRef.current.pads?.[pad]
      setBeat(b => ({ ...b, pads: { ...b.pads, [pad]: { src: 'rec', sample: id, start: cut.start, end: cut.end, root, name: prev?.name, choke: prev?.choke, mode: prev?.mode, vol: prev?.vol } } }))
      haptic('success')
      setMsg(`Recorded onto ${padLabel(beatRef.current, pad)} (${(cut.end - cut.start).toFixed(1)} s). Hold another pad, or use Edit pads to trim it and change its pitch.`)
      // hear it once
      setTimeout(() => { t.hit(pad, 0.9) }, 60)
      return 'rec'
    } catch { setMsg("Couldn't record that. Check the microphone and try again."); return 'none' }
  }
  return { on, toggle, down, up, recPad, level, msg }
}

/** Only when the phone's sound output is slow (usually Bluetooth headphones): says so, with the measured delay. */
function LagNote() {
  const [ms, setMs] = useState(0)
  useEffect(() => {
    const c = audio() as AudioContext & { outputLatency?: number }
    const read = () => setMs(Math.round(((c.outputLatency || 0) + (c.baseLatency || 0)) * 1000))
    read()
    const id = setInterval(read, 3000)
    return () => clearInterval(id)
  }, [])
  if (ms < 90) return null
  return <p className="small st-lag" role="note">Your sound output adds about {ms} ms, so the pads will feel late. That's usually Bluetooth headphones: the phone speaker, wired or USB-C headphones, or your amp are much quicker.</p>
}

function MySoundsPanel({ pads, mine, setMine }: { pads: Voice[]; mine: MySounds; setMine: (m: MySounds) => void }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const count = Object.keys(mine.map).length
  const choose = async () => {
    setBusy(true)
    try {
      const r = await pickSoundFolder()
      if (!r) { setBusy(false); return }
      const guess = guessPads(r.files, [...new Set([...pads, ...PADS.perc])])
      const map: MySounds['map'] = {}
      for (const [v, i] of Object.entries(guess)) map[v as Voice] = r.files[i as number]
      const next = { folder: r.folder, files: r.files, map }
      saveMySounds(next)
      setMine(next)
      setNote(r.files.length ? `Found ${r.files.length} sounds; ${Object.keys(map).length} matched to pads by their names. Change any below.` : 'No audio files (up to 2 MB each) in that folder.')
    } catch { setNote("Couldn't open that folder.") }
    setBusy(false)
  }
  const assign = (v: Voice, uri: string) => {
    const f = mine.files.find(x => x.uri === uri)
    const map = { ...mine.map }
    if (f) map[v] = f; else delete map[v]
    const next = { ...mine, map }
    saveMySounds(next)
    setMine(next)
    if (f) void loadSample(f)
  }
  return (
    <Fold id="studioMine" title="Your own sounds" summary={count ? `${count} pad${count > 1 ? 's' : ''} from ${mine.folder?.name ?? 'your folder'}` : 'use drum samples on your phone'}
      hint="Pick a folder of drum samples on your phone (WAV or MP3 one-shots). They're played from where they are: never copied into the app, a backup or the web version.">
      <div className="stack" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn" onClick={() => void choose()} disabled={busy}>{busy ? 'Reading…' : mine.folder ? 'Choose another folder' : 'Choose a folder of sounds'}</button>
          {count > 0 && <button className="btn ghost sm" onClick={() => { const next = { ...mine, map: {} }; saveMySounds(next); setMine(next) }}>Back to the kit's sounds</button>}
        </div>
        {note && <p className="small" style={{ margin: 0 }} role="status">{note}</p>}
        {mine.files.length > 0 && (
          <div className="st-mine">
            {pads.map(v => (
              <label key={v} className="field st-field"><span>{voiceLabel(v)}</span>
                <select className="select sm" value={mine.map[v]?.uri ?? ''} onChange={e => assign(v, e.target.value)}>
                  <option value="">Kit sound</option>
                  {mine.files.map(f => <option key={f.uri} value={f.uri}>{f.name}</option>)}
                </select>
              </label>
            ))}
          </div>
        )}
      </div>
    </Fold>
  )
}

// ───────────────────────── step grid
const PAINT = [{ v: 0.45, label: 'Soft' }, { v: 0.8, label: 'Normal' }, { v: 1, label: 'Accent' }]
function Steps({ beat, setBeat, t, compact = false, onTip }: { beat: Beat; setBeat: SetBeat; t: StudioTransport; compact?: boolean; onTip?: (tip: string) => void }) {
  const n = totalSteps(beat)
  const step = useStep(t)
  const [paint, setPaint] = useState(0.8)
  const [page, setPage] = useState(0)
  const [wide, setWide] = useState(false)
  const [tools, setTools] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const swipeRef = useRef<{ voice: string; val: number } | null>(null)
  // hold a box: quick repeats (×2 ×3 ×4, hi-hat rolls) and the chance it plays
  const [opts, setOpts] = useState<{ voice: string; i: number } | null>(null)
  const [feel, setFeel] = useState(false)
  const holdRef = useRef<number>(0)
  const cancelHold = () => { if (holdRef.current) { clearTimeout(holdRef.current); holdRef.current = 0 } }
  const editRow = (voice: string, f: (r: DrumRow) => DrumRow) => setBeat(b => ({ ...b, rows: b.rows.map(r => (r.voice === voice ? f({ ...r, steps: [...r.steps], ...(r.rat ? { rat: [...r.rat] } : {}), ...(r.prob ? { prob: [...r.prob] } : {}) }) : r)) }))
  useEffect(() => {
    const clearSwipe = () => { swipeRef.current = null; cancelHold() }
    addEventListener('pointerup', clearSwipe)
    addEventListener('pointercancel', clearSwipe)
    return () => { removeEventListener('pointerup', clearSwipe); removeEventListener('pointercancel', clearSwipe) }
  }, [])
  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setWide(el.clientWidth >= 720))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const ts = timeOf(beat), spb = ts.steps
  const lab = (i: number) => ts.counts[i % spb] ?? ''
  const isBeat = (i: number) => ts.groups.includes(i % spb)
  const grpOdd = (i: number) => { const k = i % spb; let g = 0; ts.groups.forEach((st, j) => { if (k >= st) g = j }); return g % 2 === 1 }
  const perPage = wide ? Math.min(n, spb * 2) : spb
  const pages = Math.ceil(n / perPage)
  // half-folded: the grid follows the playhead
  const shown = compact && step >= 0 ? Math.floor(step / perPage) : Math.min(page, pages - 1)
  const from = shown * perPage
  const cells = Array.from({ length: perPage }, (_, i) => from + i).filter(i => i < n)
  const setCell = (voice: string, i: number, val: number) =>
    setBeat(b => ({ ...b, rows: b.rows.map(r => (r.voice === voice ? { ...r, steps: r.steps.map((v, k) => (k === i ? val : v)) } : r)) }))
  const fill = (voice: string, every: number, offset = 0) => setBeat(b => ({ ...b, rows: b.rows.map(r => (r.voice === voice ? { ...r, steps: r.steps.map((_, k) => (k % every === offset ? paint : 0)) } : r)) }))
  const addable = [...new Set([...padsFor(beat.kit), ...PADS.perc])].filter(v => !beat.rows.some(r => r.voice === v))
  const showTools = !compact && (wide || tools)
  const tip = onTip ?? (() => {})
  return (
    <section className="stack" style={{ gap: 8 }} ref={box}>
      {!compact && <TrackStrip beat={beat} setBeat={setBeat} onTip={tip} />}
      {!compact && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="seg" role="group" aria-label="Tap paints">
            {PAINT.map(p => <button key={p.v} aria-pressed={paint === p.v} onClick={() => setPaint(p.v)}>{p.label}</button>)}
          </div>
          {!wide && <button className="btn sm" aria-pressed={tools} onClick={() => setTools(!tools)}>{tools ? 'Done' : 'Row tools'}</button>}
          <button className="btn sm" aria-pressed={feel} onClick={() => setFeel(!feel)} data-testid="st-feel" data-tip="Push / pull: play a drum a little early (urgent) or late (laid back), like a real drummer's pocket.">Push / pull</button>
          {pages > 1 && (
            <div className="seg" role="group" aria-label="Which bars">
              {Array.from({ length: pages }, (_, k) => <button key={k} aria-pressed={shown === k} onClick={() => setPage(k)}>{perPage === spb ? `Bar ${k + 1}` : `Bars ${k * 2 + 1}–${k * 2 + 2}`}</button>)}
            </div>
          )}
          <span className="st-spacer" />
          <button
            className="btn sm ghost"
            onClick={() => { let msg = ''; setBeat(b => { const r = copyBar1ToRest(b); msg = r.tip; return r.beat }); if (msg) tip(msg) }}
            title="Copy Bar 1 across all bars"
            data-testid="st-copy-bar1"
          >
            Copy Bar 1→All
          </button>
          <button
            className="btn sm ghost"
            onClick={() => { let msg = ''; setBeat(b => { const r = clearAllDrums(b); msg = r.tip; return r.beat }); if (msg) tip(msg) }}
            title="Clear all drum steps (Undoable)"
            data-testid="st-clear-drums"
          >
            Clear Beat
          </button>
        </div>
      )}
      {beat.rows.length === 0 && <p className="muted small" style={{ margin: 0 }}>No drums yet: tap a Style or ✨ Helper above, add a sound below, or play the pads with ● on.</p>}
      <div className={`st-grid${showTools ? ' tools' : ''}`} style={{ ['--cols' as string]: String(cells.length) }}>
        {beat.rows.length > 0 && (
          <div className="st-grow st-ruler" aria-hidden="true" data-testid="st-ruler">
            <span className="st-rlabel-gap">Count</span>
            <div className="st-cells">
              {cells.map(i => (
                <span key={i} className={`st-rtick${isBeat(i) ? ' beat' : ''}${grpOdd(i) ? ' beat-alt' : ''}${i === step ? ' now' : ''}`}>
                  {lab(i)}
                </span>
              ))}
            </div>
            {showTools && <span className="st-rtools" />}
          </div>
        )}
        {beat.rows.map(r => (
          <div key={r.voice} className={`st-grow${r.mute ? ' muted' : ''}`}>
            <button className="st-rlabel" onClick={() => t.hit(r.voice, 0.85)} title="Hear it">{voiceLabel(r.voice)}</button>
            <div className="st-cells">
              {cells.map(i => {
                const isOn = r.steps[i] > 0
                const beatAlt = grpOdd(i)
                const rat = r.rat?.[i] ?? 1
                return (
                  <button
                    key={i}
                    className={`st-cell${isOn ? ' on' : ''}${i === step ? ' now' : ''}${isBeat(i) ? ' beat' : ''}${beatAlt ? ' beat-alt' : ''}`}
                    style={isOn ? { opacity: 0.45 + r.steps[i] * 0.55 } : undefined}
                    onPointerDown={e => {
                      e.preventDefault()
                      haptic('light')
                      const nextVal = Math.abs(r.steps[i] - paint) < 0.01 ? 0 : paint
                      swipeRef.current = { voice: r.voice, val: nextVal }
                      setCell(r.voice, i, nextVal)
                      if (nextVal > 0) t.hit(r.voice, nextVal)
                      cancelHold()
                      const voice = r.voice
                      holdRef.current = window.setTimeout(() => {
                        holdRef.current = 0
                        swipeRef.current = null
                        // held: it stays on, and its repeats / chance open underneath
                        editRow(voice, x => { if (!(x.steps[i] > 0)) x.steps[i] = paint; return x })
                        setOpts({ voice, i })
                      }, 500)
                    }}
                    onPointerEnter={() => {
                      cancelHold()
                      const sw = swipeRef.current
                      if (!sw || sw.voice !== r.voice) return
                      if (Math.abs((r.steps[i] ?? 0) - sw.val) > 0.01) setCell(r.voice, i, sw.val)
                    }}
                    aria-label={`${voiceLabel(r.voice)} step ${i + 1} (${lab(i)})${isOn && rat > 1 ? `, ×${rat}` : ''}${isOn && (r.prob?.[i] ?? 1) < 1 ? `, ${Math.round((r.prob?.[i] ?? 1) * 100)}% chance` : ''}`}
                    aria-pressed={isOn}
                    data-maybe={isOn && (r.prob?.[i] ?? 1) < 1 ? '' : undefined}
                  >
                    {isOn && rat > 1 && <span className="st-cell-rat">×{rat}</span>}
                  </button>
                )
              })}
            </div>
            {showTools && (
              <span className="st-rtools">
                <button className="btn sm ghost" aria-pressed={!!r.mute} onClick={() => setBeat(b => ({ ...b, rows: b.rows.map(x => (x.voice === r.voice ? { ...x, mute: !x.mute } : x)) }))} title="Mute">M</button>
                <button className="btn sm ghost" onClick={() => fill(r.voice, 2, 0)} title="Fill every 2 steps (8th notes)">2s</button>
                <button className="btn sm ghost" onClick={() => fill(r.voice, 4, 0)} title="Fill every 4 steps (on each beat)">4s</button>
                <select className="select sm" value="" aria-label={`Fill ${voiceLabel(r.voice)}`} onChange={e => { const [ev, off] = e.target.value.split(':').map(Number); if (ev) fill(r.voice, ev, off) }}>
                  <option value="">Fill…</option><option value="16:0">Bar starts</option><option value="4:0">Every beat</option><option value="8:4">Beats 2 and 4</option>
                  <option value="2:0">Every 8th</option><option value="4:2">Off-beats</option><option value="1:0">Every 16th</option><option value="1:99">Clear</option>
                </select>
                <select className="select sm" value={r.len ?? ''} aria-label={`${voiceLabel(r.voice)} loop length`} title="Loop this row on its own (a polymeter: 3 against 4 …)" data-testid={`st-len-${r.voice}`}
                  onChange={e => { const v = Number(e.target.value); setBeat(b => ({ ...b, rows: b.rows.map(x => (x.voice === r.voice ? { ...x, len: v > 0 ? v : undefined } : x)) })) }}>
                  <option value="">Loop: all</option>
                  {[3, 4, 5, 6, 7, 9, 12].filter(k => k < n).map(k => <option key={k} value={k}>Loop: {k}</option>)}
                </select>
                <button className="btn sm ghost" onClick={() => setBeat(b => clearDrumRow(b, r.voice))} title={`Clear ${voiceLabel(r.voice)}`}>Clr</button>
                <button className="btn sm ghost" onClick={() => setBeat(b => ({ ...b, rows: b.rows.filter(x => x.voice !== r.voice) }))} aria-label={`Remove ${voiceLabel(r.voice)}`}>✕</button>
              </span>
            )}
          </div>
        ))}
      </div>
      {feel && (
        <div className="st-feel" data-testid="st-feel-panel">
          <p className="small muted" style={{ margin: 0 }}>Slide a drum left to play it a little <b>early</b> (pushes, urgent) or right for <b>late</b> (laid back, heavy). A late snare is the classic "pocket". 10–25 ms is plenty.</p>
          {beat.rows.map(r => {
            const v = beat.nudge?.[r.voice] ?? 0
            return (
              <label key={r.voice} className="st-feel-row">
                <span className="small">{voiceLabel(r.voice)}</span>
                <input type="range" min={-40} max={40} step={1} value={v} aria-label={`${voiceLabel(r.voice)} early or late`} data-testid={`st-nudge-${r.voice}`}
                  onChange={e => { const x = Number(e.target.value); setBeat(b => ({ ...b, nudge: { ...(b.nudge ?? {}), [r.voice]: Math.abs(x) < 2 ? 0 : x } }), false) }} />
                <span className="small tabular" style={{ minWidth: 70, textAlign: 'right' }}>{v === 0 ? 'on the grid' : v < 0 ? `${-v} ms early` : `${v} ms late`}</span>
              </label>
            )
          })}
          <button className="btn sm ghost" onClick={() => setBeat(b => ({ ...b, nudge: {} }))}>All back on the grid</button>
        </div>
      )}
      {opts && (() => {
        const r = beat.rows.find(x => x.voice === opts.voice)
        if (!r) return null
        const rat = r.rat?.[opts.i] ?? 1, prob = r.prob?.[opts.i] ?? 1
        return (
          <div className="st-hold-opts" data-testid="st-hold-opts">
            <b className="small">{voiceLabel(opts.voice)}, box {opts.i + 1} ({lab(opts.i)})</b>
            <span className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="small muted">Quick repeats</span>
              <span className="seg" role="group" aria-label="Quick repeats">
                {[1, 2, 3, 4].map(k => <button key={k} aria-pressed={rat === k} data-testid={`st-rat-${k}`}
                  onClick={() => editRow(opts.voice, x => { x.rat = x.rat ?? Array(n).fill(1); x.rat[opts.i] = k; return x })}>×{k}</button>)}
              </span>
            </span>
            <span className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="small muted">Chance it plays</span>
              <span className="seg" role="group" aria-label="Chance it plays">
                {[1, 0.75, 0.5, 0.25].map(k => <button key={k} aria-pressed={Math.abs(prob - k) < 0.01} data-testid={`st-prob-${k * 100}`}
                  onClick={() => editRow(opts.voice, x => { x.prob = x.prob ?? Array(n).fill(1); x.prob[opts.i] = k; return x })}>{k === 1 ? 'Always' : `${k * 100}%`}</button>)}
              </span>
            </span>
            <button className="btn sm" onClick={() => setOpts(null)} data-testid="st-hold-done">Done</button>
          </div>
        )
      })()}
      {!compact && (
        <label className="field st-field" style={{ maxWidth: 260 }}><span>Add a sound</span>
          <select className="select" value="" onChange={e => { const v = e.target.value as Voice; if (v) setBeat(b => ({ ...b, rows: [...b.rows, { voice: v, steps: Array(n).fill(0) }] })) }}>
            <option value="">Choose…</option>
            {addable.map(v => <option key={v} value={v}>{voiceLabel(v)}</option>)}
          </select>
        </label>
      )}
    </section>
  )
}

// ───────────────────────── keyboard with the chord helper
const isBlack = (m: number) => [1, 3, 6, 8, 10].includes(m % 12)
function trackFor(b: Beat, inst: string): { beat: Beat; track: Track } {
  const found = b.tracks.find(x => x.inst === inst)
  if (found) return { beat: b, track: found }
  const track: Track = { id: newId(), inst, notes: [], vol: 0.8, space: inst.startsWith('pad:') ? 0.15 : instr(inst).space }
  return { beat: { ...b, tracks: [...b.tracks, track] }, track }
}
/** Your recorded pads, playable up and down the keyboard (Keys mode). */
const keysPads = (b: Beat) => Object.entries(b.pads ?? {}).filter(([, d]) => d && (d.src === 'rec' || d.src === 'file')).map(([id]) => id)
/** A sound's name: an instrument, or "Pad: <name>" for one of your pads. */
const instLabel = (b: Beat, id: string) => (id.startsWith('pad:') ? `Pad: ${padLabel(b, id.slice(4))}` : instr(id).label)
function InstrumentSelect({ value, onChange, label = 'Sound', placeholder, beat }: { value: string; onChange: (id: string) => void; label?: string; placeholder?: string; beat?: Beat }) {
  const mine = beat ? keysPads(beat) : []
  const list = allInstrs()
  return (
    <label className="field st-field"><span>{label}</span>
      <select className="select" value={value} onChange={e => onChange(e.target.value)}>
        {placeholder && <option value="">{placeholder}</option>}
        {mine.length > 0 && <optgroup label="Your pads (played up and down)">{mine.map(p => <option key={p} value={`pad:${p}`}>{padLabel(beat!, p)}</option>)}</optgroup>}
        {value.startsWith('pad:') && !mine.includes(value.slice(4)) && <option value={value}>{instLabel(beat ?? { pads: {} } as unknown as Beat, value)}</option>}
        {INSTR_GROUPS.map(g => <optgroup key={g} label={g}>{list.filter(i => i.group === g).map(i => <option key={i.id} value={i.id}>{i.label}</option>)}</optgroup>)}
      </select>
    </label>
  )
}
const startOctave = (id: string) => { if (id.startsWith('pad:')) return 48; const d = instr(id); return Math.max(24, Math.min(72, d.lo + 12 - (d.lo % 12))) }
function Keys({ t, beat, setBeat, recStep, quant, bare }: { t: StudioTransport; beat: Beat; setBeat: SetBeat; recStep: () => number | null; quant: number; bare?: boolean }) {
  const [inst, setInst] = usePersist('studioKeysInst', 'grand')
  const [size, setSize] = usePersist<'s' | 'm' | 'l'>('studioKeySize', 'm')
  const [mode, setMode] = usePersist<'off' | 'type' | 'key'>('studioChordMode', 'off')
  const [type, setType] = usePersist('studioChordType', 'maj')
  const [voicing, setVoicing] = usePersist<Voicing>('studioVoicing', 'close')
  const [held, setHeld] = useState<string | null>(null)
  const [lo, setLo] = useState(() => startOctave(inst))
  const [width, setWidth] = useState(360)
  const [shown, setShown] = useState('')
  const [lit, setLit] = useState<Set<number>>(new Set())
  const [last, setLast] = useState<{ pcs: number[]; root: number; label: string; type: string } | null>(null)
  const [shapeAt, setShapeAt] = useState(0)
  const [neckAll, setNeckAll] = usePersist('studioNeckAll', false)
  const [neck, setNeck] = usePersist('studioKeysNeck', true)
  const [kv, setKv] = usePersist('studioKeysVol', 1.2)
  const guitar = useInstrument()
  const box = useRef<HTMLDivElement>(null)
  const notes = useRef(new Map<number, { stop: () => void; midis: number[]; start: number | null; at: number }>())
  useEffect(() => { if (!inst.startsWith('pad:')) void loadInstr(inst) }, [inst])
  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  const keyW = size === 's' ? 36 : size === 'm' ? 48 : 64
  const whites = Math.max(7, Math.floor(width / keyW))
  const midis: number[] = []
  for (let m = lo, w = 0; w < whites; m++) { midis.push(m); if (!isBlack(m)) w++ }
  const keyPc = pc(beat.key)
  const scale = beat.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
  const inKey = (m: number) => scale.includes(((m - keyPc) % 12 + 12) % 12)
  const flats = keyPrefersFlats(beat.key, beat.minor)
  const curType = held ?? type
  const chordFor = (m: number): { notes: number[]; label: string } => {
    const name = noteName(m, flats).replace(/-?\d+$/, '')
    if (mode === 'type') { const c = CHORD_TYPES.find(x => x.id === curType)!; return { notes: chordNotes(m, c.ivs, voicing), label: name + (c.id === 'maj' ? '' : c.id === 'min' ? 'm' : c.label) } }
    if (mode === 'key') { const c = keyChord(m, keyPc, beat.minor); if (c) return { notes: chordNotes(m, c.ivs, voicing), label: name + c.label } }
    return { notes: [m], label: noteName(m, flats) }
  }
  const down = (e: React.PointerEvent<HTMLButtonElement>, m: number) => {
    e.preventDefault()
    const { notes: ns, label } = chordFor(m)
    haptic('light')
    const track = trackFor(beat, inst).track
    const hs = ns.map(x => t.press(track.id, inst, x, 0.75 * kv))
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* noop */ }
    e.currentTarget.classList.add('down')
    notes.current.set(e.pointerId, { stop: () => hs.forEach(h => h.stop()), midis: ns, start: recStep(), at: audio().currentTime })
    setShown(label)
    setLit(new Set([...notes.current.values()].flatMap(x => x.midis)))
    setLast({ pcs: [...new Set(ns.map(x => x % 12))], root: m % 12, label, type: mode === 'type' ? curType : mode === 'key' ? keyChord(m, keyPc, beat.minor)?.label ?? '' : 'note' })
    setShapeAt(0)
    // Broadcast played note/chord live to the Floating 3D Ghost Hand Coach!
    if (mode !== 'off') {
      publishFloat('studio', {
        title: `Keyboard · ${label}`,
        keyName: `${beat.key} ${beat.minor ? 'minor' : 'major'}`,
        keyPcs: scaleInfo(beat.key, beat.minor ? 'minor' : 'major').pcs,
        chordNow: label,
        bpm: beat.bpm,
        tuning: guitar.midis,
        flats,
        liveHand: undefined,
      })
    } else {
      const mapped = midiToGuitarHand(m, guitar.midis, 5, flats)
      if (mapped) {
        publishFloat('studio', {
          title: `Keyboard · ${mapped.noteLabel}`,
          keyName: `${beat.key} ${beat.minor ? 'minor' : 'major'}`,
          keyPcs: scaleInfo(beat.key, beat.minor ? 'minor' : 'major').pcs,
          bpm: beat.bpm,
          tuning: guitar.midis,
          flats,
          liveHand: mapped.liveHand,
        })
      }
    }
  }
  const up = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.classList.remove('down')
    const n = notes.current.get(e.pointerId)
    if (!n) return
    n.stop()
    notes.current.delete(e.pointerId)
    setLit(new Set([...notes.current.values()].flatMap(x => x.midis)))
    if (n.start === null) return
    // recorded: as long as the key was held, snapped to the grid
    const heldSteps = (audio().currentTime - n.at) / t.stepDur
    const q = quant || 1
    const l = Math.max(q, Math.round(heldSteps / q) * q)
    setBeat(b => {
      const { beat: b2, track } = trackFor(b, inst)
      const add: PNote[] = n.midis.map(m => ({ s: n.start!, l, m, v: Math.min(1.5, 0.75 * kv) }))
      return { ...b2, tracks: b2.tracks.map(x => (x.id === track.id ? { ...x, notes: [...x.notes.filter(o => !(o.s === n.start && n.midis.includes(o.m))), ...add] } : x)) }
    })
  }
  const whiteKeys = midis.filter(m => !isBlack(m))
  const body = (
    <>
      <div className="st-row">
        <InstrumentSelect beat={beat} value={inst} onChange={id => { setInst(id); setLo(id.startsWith('pad:') ? 48 : startOctave(id)) }} />
        <div className="seg" role="group" aria-label="Octave">
          <button onClick={() => setLo(l => Math.max(21, l - 12))} aria-label="Octave down">◀ Oct</button>
          <button onClick={() => setLo(l => Math.min(96, l + 12))} aria-label="Octave up">Oct ▶</button>
        </div>
        <label className="field st-field st-inline"><span>Volume</span>
          <input type="range" min={0.3} max={2} step={0.05} value={kv} onChange={e => setKv(Number(e.target.value))} aria-label="Keyboard volume" style={{ width: 110 }} />
        </label>
        <div className="seg" role="group" aria-label="Key size">
          {(['s', 'm', 'l'] as const).map(s => <button key={s} aria-pressed={size === s} onClick={() => setSize(s)}>{s.toUpperCase()}</button>)}
        </div>
      </div>
      <div className="st-row">
        <div className="seg" role="group" aria-label="Chord helper">
          <button aria-pressed={mode === 'off'} onClick={() => setMode('off')}>Notes</button>
          <button aria-pressed={mode === 'type'} onClick={() => setMode('type')}>Chords</button>
          <button aria-pressed={mode === 'key'} onClick={() => setMode('key')}>Chords in {beat.key}{beat.minor ? 'm' : ''}</button>
        </div>
        {mode !== 'off' && (
          <div className="seg" role="group" aria-label="Voicing">
            {([['close', 'Close'], ['open', 'Open'], ['bass', '+ Bass']] as const).map(([id, l]) => <button key={id} aria-pressed={voicing === id} onClick={() => setVoicing(id)}>{l}</button>)}
          </div>
        )}
      </div>
      {mode === 'type' && (
        <div className="st-types" aria-label="Chord type: tap to choose, or hold one while you play">
          {CHORD_TYPES.map(c => (
            <button key={c.id} className={`chip${curType === c.id ? ' on' : ''}`} aria-pressed={curType === c.id}
              onPointerDown={e => { e.preventDefault(); setHeld(c.id); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* noop */ } }}
              onPointerUp={() => { setType(c.id); setHeld(null) }} onPointerCancel={() => setHeld(null)}>{c.label}</button>
          ))}
        </div>
      )}
      <div className="st-shown readout" aria-live="polite">{shown || ' '}</div>
      <div className="st-keys" ref={box} style={{ ['--kw' as string]: `${100 / whiteKeys.length}%`, height: size === 's' ? 150 : size === 'm' ? 200 : 260 }}>
        {whiteKeys.map(m => (
          <button key={m} className={`st-key white${inKey(m) ? ' inkey' : ''}${m % 12 === keyPc ? ' root' : ''}${lit.has(m) ? ' chord' : ''}`}
            onPointerDown={e => down(e, m)} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()} aria-label={noteName(m, flats)}>
            {lit.has(m) && <span className="st-kname">{noteName(m, flats).replace(/-?\d+$/, '')}</span>}
            <span>{m % 12 === 0 || m % 12 === keyPc ? noteName(m, flats) : ''}</span>
          </button>
        ))}
        {midis.filter(isBlack).map(m => {
          const wi = whiteKeys.filter(x => x < m).length
          return (
            <button key={m} className={`st-key black${inKey(m) ? ' inkey' : ''}${lit.has(m) ? ' chord' : ''}`} style={{ left: `calc(${wi} * var(--kw) - var(--kw) * 0.3)` }}
              onPointerDown={e => down(e, m)} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()} aria-label={noteName(m, flats)} />
          )
        })}
      </div>
      <div className="row" style={{ gap: 8, justifyContent: 'space-between' }}>
        <span className="small muted">{last ? `${last.label} on the guitar neck: gold notes, the root in red` : 'Play a chord to see it on the guitar neck'}</span>
        <button className="btn sm ghost" aria-pressed={neck} onClick={() => setNeck(!neck)}>{neck ? 'Hide neck' : 'Show on guitar neck'}</button>
      </div>
      {neck && last && (() => {
        // one playable chord shape lit up (‹ › for others up the neck); every other place those notes live shown faintly
        const t2 = last.type === 'maj' ? '' : last.type === 'min' ? 'm' : last.type
        const shapes = last.type === 'note' ? [] : shapesForChord({ root: (flats ? FLATS : SHARPS)[last.root], type: t2 }, guitar)
        const sh = shapes.length ? shapes[Math.min(shapeAt, shapes.length - 1)] : null
        const lo = sh ? Math.max(0, Math.min(...sh.frets.filter(f => f > 0)) - 1) : 0
        return (
          <>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {sh && !neckAll && <span className="small"><b>{last.label}</b>: shape {Math.min(shapeAt, shapes.length - 1) + 1} of {shapes.length}{sh.baseFret > 1 ? ` (from fret ${sh.baseFret})` : ''}</span>}
              {sh && !neckAll && shapes.length > 1 && <span className="seg"><button onClick={() => setShapeAt((shapeAt - 1 + shapes.length) % shapes.length)} aria-label="Previous shape">‹</button><button onClick={() => setShapeAt((shapeAt + 1) % shapes.length)} aria-label="Next shape">›</button></span>}
              {sh && !neckAll && <button className="btn sm" onClick={() => sh.midi.forEach((mm, i) => setTimeout(() => { const h = t.press('neck', 'acoustic', mm, 0.8); setTimeout(() => h.stop(), 1200) }, i * 40))}>▶ Strum it</button>}
              <div className="seg" role="group" aria-label="What the neck shows">
                <button aria-pressed={!neckAll} onClick={() => setNeckAll(false)}>One shape</button>
                <button aria-pressed={neckAll} onClick={() => setNeckAll(true)}>Every place</button>
              </div>
            </div>
            <Fretboard tuning={guitar.midis} zoomId="studioKeysNeck" compact
              {...(sh && !neckAll ? { fromFret: Math.max(0, lo - 1), toFret: Math.max(6, lo + 6) } : {})}
              markFor={(midi, str, fret) => {
                const q = midi % 12
                if (!last.pcs.includes(q)) return null
                const name = (flats ? FLATS : SHARPS)[q]
                const inShape = !!sh && !neckAll && sh.frets[str] === fret
                if (neckAll || !sh || inShape) return { label: inShape && sh!.fingers[str] > 0 ? `${name}` : name, role: q === last.root ? 'root' : 'chord' }
                return { label: '', role: 'ghost' }
              }}
              onTap={midi => { const h = t.press('neck', 'clean', midi, 0.8); setTimeout(() => h.stop(), 600) }} />
            <p className="small muted" style={{ margin: 0 }}>
              {neckAll || !sh
                ? `Every place on the neck the notes of ${last.label} live (${last.pcs.map(p => (flats ? FLATS : SHARPS)[p]).join(', ')}): red is the root. Any of these together make the chord.`
                : `Bright dots: one way to play ${last.label} (red = the root, the note the chord is named after). Faint dots are the same notes elsewhere: tap › for the next shape up the neck.`}
            </p>
          </>
        )
      })()}
      <p className="small muted" style={{ margin: 0 }}>
        {mode === 'type' ? 'Pick a chord type: each key plays that chord on it. Or hold a type with one hand and play keys with the other to switch on the fly.'
          : mode === 'key' ? `One finger plays the right chord of ${beat.key}${beat.minor ? ' minor' : ' major'} on each dotted key.`
            : 'Play several keys at once for chords. Dotted keys are in the key. With ● on, what you play goes into the piano roll.'}
      </p>
    </>
  )
  return bare ? <div className="stack ck-keybody" style={{ gap: 8 }}>{body}</div> : <Win id="keys" title="Keyboard" className="panel st-keypanel" bodyClass="stack" bodyStyle={{ gap: 8 }}>{body}</Win>
}

// ───────────────────────── piano roll
const LEN = [{ id: 1, label: '1/16' }, { id: 2, label: '1/8' }, { id: 4, label: '1/4' }, { id: 8, label: '1/2' }, { id: 16, label: '1 bar' }]
function Roll({ t, beat, setBeat }: { t: StudioTransport; beat: Beat; setBeat: SetBeat }) {
  const step = useStep(t)
  const [sel, setSel] = useState<string>(beat.tracks[0]?.id ?? '')
  const [len, setLen] = usePersist('studioNoteLen', 2)
  const [stamp, setStamp] = usePersist('studioStamp', '')
  const track = beat.tracks.find(x => x.id === sel) ?? beat.tracks[0]
  const rows = 25
  const [top, setTop] = useState(72)
  useEffect(() => {
    if (!track) return
    const d = instr(track.inst)
    const hi = track.notes.length ? Math.max(...track.notes.map(n => n.m)) + 2 : d.lo + 23
    setTop(Math.max(d.lo + rows - 1, Math.min(108, hi)))
  }, [track?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const n = totalSteps(beat)
  const cw = 20, rh = 16
  const flats = keyPrefersFlats(beat.key, beat.minor)
  const keyPc = pc(beat.key)
  const scale = beat.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
  const inKey = (m: number) => scale.includes(((m - keyPc) % 12 + 12) % 12)
  const add = (inst: string) => {
    const tk: Track = { id: newId(), inst, notes: [], vol: 0.8, space: inst.startsWith('pad:') ? 0.15 : instr(inst).space }
    setBeat(b => ({ ...b, tracks: [...b.tracks, tk] }))
    setSel(tk.id)
  }
  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!track) return
    const r = e.currentTarget.getBoundingClientRect()
    const s = Math.floor((e.clientX - r.left) / cw)
    const m = top - Math.floor((e.clientY - r.top) / rh)
    if (s < 0 || s >= n) return
    const hit = track.notes.find(x => x.m === m && s >= x.s && s < x.s + x.l)
    if (hit) { setBeat(b => ({ ...b, tracks: b.tracks.map(x => (x.id === track.id ? { ...x, notes: x.notes.filter(o => o !== hit) } : x)) })); return }
    const c = stamp ? CHORD_TYPES.find(x => x.id === stamp) : null
    const ms = c ? chordNotes(m, c.ivs) : [m]
    const h = ms.map(x => t.press(track.id, track.inst, x, 0.7))
    setTimeout(() => h.forEach(x => x.stop()), Math.min(800, len * t.stepDur * 1000))
    setBeat(b => ({ ...b, tracks: b.tracks.map(x => (x.id === track.id ? { ...x, notes: [...x.notes, ...ms.map(mm => ({ s, l: Math.min(len, n - s), m: mm, v: 0.75 }))] } : x)) }))
  }
  return (
    <Win id="roll" title="Piano roll" className="panel" bodyClass="stack" bodyStyle={{ gap: 8 }}>
      <div className="st-row">
        {beat.tracks.length > 0 && (
          <label className="field st-field"><span>Part</span>
            <select className="select" value={track?.id ?? ''} onChange={e => setSel(e.target.value)}>
              {beat.tracks.map((x, i) => <option key={x.id} value={x.id}>{i + 1}. {instLabel(beat, x.inst)} ({x.notes.length} notes)</option>)}
            </select>
          </label>
        )}
        <InstrumentSelect beat={beat} label="Add a part" value="" placeholder="Choose a sound…" onChange={id => id && add(id)} />
      </div>
      {track ? (
        <>
          <div className="st-row">
            <div className="seg" role="group" aria-label="Note length">{LEN.map(l => <button key={l.id} aria-pressed={len === l.id} onClick={() => setLen(l.id)}>{l.label}</button>)}</div>
            <label className="field st-field"><span>A tap adds</span>
              <select className="select" value={stamp} onChange={e => setStamp(e.target.value)}>
                <option value="">One note</option>
                {CHORD_TYPES.map(c => <option key={c.id} value={c.id}>A {c.label} chord</option>)}
              </select>
            </label>
            <InstrumentSelect label="Sound of this part" value={track.inst} onChange={id => setBeat(b => ({ ...b, tracks: b.tracks.map(x => (x.id === track.id ? { ...x, inst: id } : x)) }))} />
            <div className="seg" role="group" aria-label="Scroll pitch">
              <button onClick={() => setTop(x => Math.min(108, x + 6))} aria-label="Higher">▲</button>
              <button onClick={() => setTop(x => Math.max(20 + rows, x - 6))} aria-label="Lower">▼</button>
            </div>
            <button className="btn sm ghost" onClick={() => setBeat(b => ({ ...b, tracks: b.tracks.map(x => (x.id === track.id ? { ...x, notes: [] } : x)) }))}>Clear part</button>
          </div>
          <div className="st-roll">
            <div className="st-roll-names" style={{ height: rows * rh }}>
              {Array.from({ length: rows }, (_, i) => top - i).map(m => <div key={m} className={`${isBlack(m) ? 'b' : ''}${inKey(m) ? ' k' : ''}`} style={{ height: rh }}>{noteName(m, flats)}</div>)}
            </div>
            <div className="st-roll-scroll">
              <svg width={n * cw} height={rows * rh} onPointerDown={tap} className="st-roll-svg" role="img" aria-label="Piano roll: tap to add or remove notes">
                {Array.from({ length: rows }, (_, i) => top - i).map((m, i) => (
                  <rect key={m} x={0} y={i * rh} width={n * cw} height={rh} className={`rr${isBlack(m) ? ' b' : ''}${inKey(m) ? ' k' : ''}`} />
                ))}
                {Array.from({ length: n + 1 }, (_, s) => <line key={s} x1={s * cw} x2={s * cw} y1={0} y2={rows * rh} className={s % 16 === 0 ? 'bar' : s % 4 === 0 ? 'beat' : 'sub'} />)}
                {track.notes.filter(x => x.m <= top && x.m > top - rows).map((x, i) => (
                  <rect key={i} x={x.s * cw + 1} y={(top - x.m) * rh + 1} width={Math.max(4, x.l * cw - 2)} height={rh - 2} rx={3} className="note" />
                ))}
                {step >= 0 && <rect x={step * cw} y={0} width={cw} height={rows * rh} className="now" />}
              </svg>
            </div>
          </div>
          <p className="small muted" style={{ margin: 0 }}>Tap an empty square to add a note (or a whole chord), tap a note to remove it. Shaded rows are in the key.</p>
        </>
      ) : <p className="muted" style={{ margin: 0 }}>No parts yet. Add one above (piano, strings, a synth…), or play the keys with ● on.</p>}
    </Win>
  )
}

// ───────────────────────── loops that lock to the beat (the engine; the view is below)
/** The beat maker's window onto the 4-track looper: its strip (play, part, the four tracks) and the way in. */
function LoopWin({ pedalMode, setPedalMode }: { pedalMode: 'loop' | 'play'; setPedalMode: (m: 'loop' | 'play') => void }) {
  return (
    <Win id="loops" title="Looper" className="panel" bodyClass="stack" bodyStyle={{ gap: 8 }}>
      <LooperBar always />
      <p className="small muted" style={{ margin: 0 }}>Four looper tracks on this beat: tap a number to record on that track (it starts on the next bar). Lengths, overdubs, volumes, part A / B and the extras are on the looper page.</p>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn" onClick={() => openJam('loop')} data-testid="open-looper"><Ico n="loop" /> Open the 4-track looper</button>
      </div>
      <label className="field st-field" style={{ maxWidth: 420 }}><span>Foot pedal (Bluetooth page turner or MIDI)</span>
        <select className="select" value={pedalMode} onChange={e => setPedalMode(e.target.value as 'loop' | 'play')}>
          <option value="loop">Looping: right = record / overdub, left = undo, hold right = stop</option>
          <option value="play">Start and stop the beat</option>
        </select>
      </label>
    </Win>
  )
}

// ───────────────────────── practise guitar over the beat
function Practice({ t, beat, flats }: { t: StudioTransport; beat: Beat; flats: boolean }) {
  const inst = useInstrument()
  const step = useStep(t)
  const part = step >= 0 ? t.playPart : curPart(beat)
  const chords = useMemo(() => beatChords(beatInPart(beat, part)), [beat, part])
  const options = scalesFor(beat.minor)
  const [scalePick, setScaleId] = usePersist(beat.minor ? 'studioScaleMinor' : 'studioScaleMajor', options[0])
  const scaleId = options.includes(scalePick) ? scalePick : options[0]
  const info = scaleInfo(beat.key, scaleId)
  const bar = step >= 0 ? Math.floor(step / 16) : 0
  const now = chords[bar] ?? chords.find(Boolean) ?? null
  const chordSet = new Set(now?.pcs ?? [])
  const licks = useMemo(() => exerciseCatalog(inst).filter(e => e.lick && (e.minor === undefined || e.minor === beat.minor)).slice(0, 80), [inst, beat.minor])
  const [lickCode, setLickCode] = usePersist('studioLick', '')
  const lick = licks.find(e => e.code === lickCode) ?? null
  const song = useMemo(() => { try { return lick ? lick.make({ root: beat.key, inst, bpm: beat.bpm }) : null } catch { return null } }, [lick, beat.key, beat.bpm, inst])
  const track = song?.tracks[0]
  const states = useMemo(() => new Uint8Array(track ? track.bars.reduce((a, b) => a + b.steps.length, 0) : 0), [track])
  return (
    <Win id="practice" title="Practise over it" className="panel" bodyClass="stack" bodyStyle={{ gap: 10 }}>
      <p className="small muted" style={{ margin: 0 }}>Press ▶ and solo along. The neck shows {scaleById(scaleId).label.toLowerCase()} in {beat.key}{beat.minor ? ' minor' : ''}; the gold notes are the chord playing now, so land on them when it changes.</p>
      <div className="st-chords" aria-label="Chords in the beat">
        {chords.map((c, i) => <span key={i} className={`chip${i === bar && step >= 0 ? ' on' : ''}`} data-chord={c?.name || undefined}>{c?.name ?? '–'}</span>)}
      </div>
      <label className="field st-field" style={{ maxWidth: 300 }}><span>Scale</span>
        <select className="select" value={scaleId} onChange={e => setScaleId(e.target.value)}>
          {options.map(s => <option key={s} value={s}>{scaleById(s).label}</option>)}
        </select>
      </label>
      <Fretboard tuning={inst.midis} zoomId="studioNeck"
        markFor={midi => {
          const q = midi % 12
          const inScale = info.pcs.includes(q), inChord = chordSet.has(q)
          if (!inScale && !inChord) return null
          const label = info.labels.get(q) ?? ''
          if (inChord) return { label: label || '•', role: q === now?.root ? 'root' : 'chord' }
          return { label, role: 'scale' }
        }}
        onTap={midi => { const h = t.press('practice', 'clean', midi, 0.8); setTimeout(() => h.stop(), 600) }} />
      <label className="field st-field" style={{ maxWidth: 420 }}><span>A lick to try over it (in {beat.key}{beat.minor ? 'm' : ''})</span>
        <select className="select" value={lick?.code ?? ''} onChange={e => setLickCode(e.target.value)}>
          <option value="">None</option>
          {licks.map(e => <option key={e.code} value={e.code}>{e.name}</option>)}
        </select>
      </label>
      {track && <StudioLickTab track={track} flats={flats} states={states} meter={song?.meter ?? 4} onPluck={midi => { const h = t.press('practice', 'clean', midi, 0.8); setTimeout(() => h.stop(), 550) }} />}
      {!chords.some(Boolean) && <p className="small muted" style={{ margin: 0 }}>This beat has no chord parts yet, so the neck shows the whole key. Add chords with the keys (● on) or the piano roll.</p>}
    </Win>
  )
}

function StudioLickTab({
  track,
  flats,
  states,
  meter,
  onPluck,
}: {
  track: import('../tabs/model').SongTrack
  flats: boolean
  states: Uint8Array
  meter: number
  onPluck: (midi: number) => void
}) {
  const [at, setAt] = useState(-1)
  useEffect(() => { setAt(-1) }, [track])
  return (
    <>
      <TabView
        track={track}
        mode="fret"
        flats={flats}
        cursor={at}
        playing={false}
        states={states}
        version={0}
        spans={[]}
        counts
        meter={meter}
        onTap={(i, n) => {
          setAt(i)
          if (n && n.tech !== 'x') onPluck(n.midi)
        }}
      />
      <HandGuide track={track} cursor={at} onStep={setAt} />
    </>
  )
}

// ───────────────────────── mix
function Mix({ t, beat, setBeat }: { t: StudioTransport; beat: Beat; setBeat: SetBeat }) {
  const [loopVol, setLoopVol] = usePersist('studioLoopVol', 1)
  const [click, setClick] = usePersist('studioClick', false)
  useEffect(() => { t.loopBus.gain.value = loopVol }, [loopVol, t])
  useEffect(() => { t.click = click }, [click, t])
  const row = (key: string, label: ReactNode, vol: number, onVol: (v: number) => void, extra?: ReactNode) => (
    <li key={key}><span className="st-mlabel">{label}</span><input type="range" min={0} max={1.5} step={0.05} value={vol} onChange={e => onVol(Number(e.target.value))} aria-label="Volume" />{extra}</li>
  )
  return (
    <Win id="mix" title="Mix" className="panel" bodyClass="stack" bodyStyle={{ gap: 8 }}>
      <ul className="st-mix">
        {row('drums', <b>Drums</b>, beat.drumVol, v => setBeat(b => ({ ...b, drumVol: v }), false))}
        {[...new Set([...beat.rows.map(r => r.voice), ...(beat.layers ?? []).flatMap(l => l.rows.map(r => r.voice))])].map(v =>
          row('v-' + v, <span className="st-sub">{voiceLabel(v)}</span>, beat.voiceVol?.[v] ?? 1, x => setBeat(b => ({ ...b, voiceVol: { ...b.voiceVol, [v]: x } }), false)))}
        {beat.tracks.map((x, i) => row(x.id, <span>{i + 1}. {instLabel(beat, x.inst)}</span>, x.vol, v => setBeat(b => ({ ...b, tracks: b.tracks.map(y => (y.id === x.id ? { ...y, vol: v } : y)) }), false),
          <>
            <label className="small st-space">Space<input type="range" min={0} max={1} step={0.05} value={x.space} onChange={e => setBeat(b => ({ ...b, tracks: b.tracks.map(y => (y.id === x.id ? { ...y, space: Number(e.target.value) } : y)) }), false)} aria-label="Reverb" /></label>
            <button className="btn sm ghost" aria-pressed={!!x.mute} onClick={() => setBeat(b => ({ ...b, tracks: b.tracks.map(y => (y.id === x.id ? { ...y, mute: !y.mute } : y)) }))}>M</button>
            <button className="btn sm ghost" onClick={() => setBeat(b => ({ ...b, tracks: b.tracks.filter(y => y.id !== x.id) }))} aria-label="Remove part">✕</button>
          </>))}
        {row('loops', <b>Loops</b>, loopVol, setLoopVol)}
      </ul>
      <label className="ex-check"><input type="checkbox" checked={click} onChange={e => setClick(e.target.checked)} /> Click on every beat</label>
      <p className="small muted" style={{ margin: 0 }}>Drums sets all the drums; the indented ones set each drum sound (kick, snare, hi-hat…). Each part has its own volume, and Space is its reverb: more for strings and choir, little for bass and drums. Drum layers have their own sliders too.</p>
    </Win>
  )
}

// ───────────────────────── drum layers: one-tap patterns + each pass recorded on the pads
function Layers({ beat, setBeat }: { beat: Beat; setBeat: SetBeat }) {
  const layers = beat.layers ?? []
  const setLayer = (id: string, patch: Partial<DrumLayer>) => setBeat(b => ({ ...b, layers: (b.layers ?? []).map(l => (l.id === id ? { ...l, ...patch } : l)) }), false)
  const toggle = (p: Pattern) => setBeat(b => {
    const ls = b.layers ?? []
    const on = ls.find(l => l.label === p.label)
    return { ...b, layers: on ? ls.filter(l => l !== on) : [...ls, patternLayer(p, b.bars)] }
  })
  return (
    <>
      <p className="small muted" style={{ margin: 0 }}>Tap a pattern to add it as a layer (tap again to take it off). Or press ● and play the pads: each time round the loop becomes a new layer, snapped to the beat.</p>
      <div className="st-patterns">
        {PATTERNS.map(p => {
          const on = layers.some(l => l.label === p.label)
          return <button key={p.id} className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggle(p)}>{on ? '✓ ' : '+ '}{p.label}</button>
        })}
      </div>
      {layers.length > 0 && (
        <ul className="st-layers">
          {layers.map(l => (
            <li key={l.id} className={l.mute ? 'muted' : ''}>
              <b>{l.label}</b><span className="small muted">{[...new Set(l.rows.map(r => voiceLabel(r.voice)))].join(', ')}</span>
              <input type="range" min={0} max={1.5} step={0.05} value={l.vol ?? 1} onChange={e => setLayer(l.id, { vol: Number(e.target.value) })} aria-label={`${l.label} volume`} />
              <button className="btn sm ghost" aria-pressed={!!l.mute} onClick={() => setLayer(l.id, { mute: !l.mute })} title="Mute">M</button>
              <button className="btn sm ghost" onClick={() => setBeat(b => ({ ...b, layers: (b.layers ?? []).filter(x => x.id !== l.id) }))} aria-label={`Remove ${l.label}`}>✕</button>
            </li>
          ))}
        </ul>
      )}
      {layers.length > 0 && <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setBeat(b => ({ ...b, layers: (b.layers ?? []).slice(0, -1) }))}>↶ Remove the last layer</button>}
    </>
  )
}

function VolumesButton() {
  const show = useWinShow()
  return <button className="btn sm" onClick={() => show('mix')}><Ico n="sliders" /> Volumes</button>
}

// ───────────────────────── performance effects: pick one, drag a finger round the square
function Effects({ t, playing, play }: { t: StudioTransport; playing: boolean; play: (c?: number) => void }) {
  return (
    <Win id="fx" title="Effects" className="panel" bodyClass="stack" bodyStyle={{ gap: 8 }}>
      <FxPad t={t} playing={playing} play={play} />
    </Win>
  )
}

// ───────────────────────── patterns A–D and the song chain
function PartsBar({ t, beat, setBeat }: { t: StudioTransport; beat: Beat; setBeat: SetBeat }) {
  const step = useStep(t)
  const [song, setSong] = usePersist('studioSongOpen', false)
  const made = partsMade(beat)
  const cur = curPart(beat)
  const chain = beat.chain ?? []
  const playingPart = step >= 0 ? t.playPart : null
  return (
    <div className="st-parts-wrap">
      <div className="st-parts" role="group" aria-label="Parts">
        <span className="small st-parts-l">Part</span>
        {PART_IDS.map(p => {
          const has = made.includes(p)
          return (
            <button key={p} className={`st-part${p === cur ? ' cur' : ''}${has ? '' : ' new'}${playingPart === p ? ' playing' : ''}`} aria-pressed={p === cur}
              onClick={() => setBeat(b => switchPart(b, p, 'copy'))} title={has ? `Edit part ${p}` : `Make part ${p} (starts as a copy of ${cur})`} data-testid={`part-${p}`}>
              {has ? p : `+${p}`}
            </button>
          )
        })}
        <button className={`btn sm${beat.chainOn ? ' on' : ''}`} aria-expanded={song} onClick={() => setSong(!song)} data-testid="song-open">Song{beat.chainOn && chain.length ? ` (${chain.join(' ')})` : ''}</button>
      </div>
      {song && (
        <div className="st-song" data-testid="song">
          <p className="small muted" style={{ margin: 0 }}>Make a verse in A and a chorus in B (a new part starts as a copy, then change it), then line them up. Each part plays once round, in this order, then the song starts again.</p>
          <div className="st-chain" aria-label="Song order">
            {chain.length === 0 && <span className="small muted">Empty: tap a part below to add it.</span>}
            {chain.map((p, i) => (
              <span key={i} className={`chip st-chain-chip${playingPart === p && beat.chainOn ? ' on' : ''}`}>{p}
                <button onClick={() => setBeat(b => ({ ...b, chain: (b.chain ?? []).filter((_, k) => k !== i) }))} aria-label={`Remove ${p} from the song`}>✕</button>
              </span>
            ))}
          </div>
          <div className="row" style={{ gap: 6 }}>
            {made.map(p => <button key={p} className="btn sm" onClick={() => setBeat(b => ({ ...b, chain: [...(b.chain ?? []), p] }))} data-testid={`chain-add-${p}`}>+ {p}</button>)}
            {chain.length > 0 && <button className="btn sm ghost" onClick={() => setBeat(b => ({ ...b, chain: [] }))}>Clear</button>}
          </div>
          <label className="ex-check"><input type="checkbox" checked={!!beat.chainOn} onChange={e => setBeat(b => ({ ...b, chainOn: e.target.checked }))} data-testid="chain-on" /> Play the song (off: ▶ loops the part you're editing)</label>
          {made.length > 1 && cur !== 'A' && <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setBeat(b => switchPart(deletePart(switchPart(b, 'A'), cur), 'A'))}>Delete part {cur}</button>}
        </div>
      )}
    </div>
  )
}

// ───────────────────────── the cockpit: the beat maker full screen (owner 2026-11-21: "intuitive and simple yet pro")
// One selected sound runs the screen: tap a pad and the Steps show that sound big, the strip at the bottom shows its
// controls. Three areas: Pads (Drums / Percussion / Your pads / 16 Levels, or the Keys), Steps, the sound strip.
// One rule for every touch: tap = play / turn on, hold = its options, drag up and down on a step = how hard it hits.
const padHue = (v: string) => PAD_HUE[v as Voice] ?? (isUserPad(v) ? (Number(v.slice(1)) * 37) % 360 : 120)
const LENGTHS = [16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3]

interface CockpitProps {
  t: StudioTransport; beat: Beat; setBeat: SetBeat
  playing: boolean; recording: boolean; play: (c?: number) => void; stop: () => void; toggleRecord: () => void
  undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean
  pads: (o: CockpitPadOpts) => ReactNode; keys: ReactNode; more: ReactNode; msg: string
  helperTip: string; onHelperTip: (tip: string) => void; guideOpen: boolean; setGuideOpen: (v: boolean) => void
  onLeave: () => void; mixEl: ReactNode; saveEl: ReactNode
}
function Cockpit(p: CockpitProps) {
  const { t, beat, setBeat, playing, recording } = p
  const [sel, setSel] = usePersist<string>('studioSel', 'kick')
  const [left, setLeft] = usePersist<'pads' | 'keys'>('studioCkLeft', 'pads')
  const [area, setArea] = usePersist<'pads' | 'steps'>('studioCkArea', 'pads')
  const [all, setAll] = usePersist('studioCkAll', false)
  const [helperOpen, setHelperOpen] = usePersist('studioCkHelper', true)
  const [muteMode, setMuteMode] = useState(false)
  const [help, setHelp] = useState(false)
  const [sheet, setSheet] = useState<null | 'mix' | 'fx' | 'save' | 'more' | 'layers' | 'song' | 'vibe' | 'float'>(null)
  const [ckSplit, setCkSplit] = usePersist<number>('ckSplit', 46)
  const mainRef = useRef<HTMLElement>(null)
  const openFloaters = useShownInstances('studio').filter(x => x.kind !== 'hand')
  const [w, setW] = useState(typeof innerWidth === 'number' ? innerWidth : 800)
  useEffect(() => { const f = () => setW(innerWidth); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const narrow = w < 600
  const dragSplit = (e: React.PointerEvent) => {
    e.preventDefault()
    const el = mainRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const mv = (ev: PointerEvent) => {
      const pct = Math.round(((ev.clientX - rect.left) / Math.max(1, rect.width)) * 100)
      setCkSplit(Math.max(28, Math.min(72, pct)))
    }
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up)
  }
  const [leftHide, setLeftHide] = usePersist('studioCkLeftHide', false)
  const [rightHide, setRightHide] = usePersist('studioCkRightHide', false)
  const [leftOp, setLeftOp] = usePersist('studioCkLeftOp', 1)
  const [rightOp, setRightOp] = usePersist('studioCkRightOp', 1)
  const [leftOpOpen, setLeftOpOpen] = useState(false)
  const [rightOpOpen, setRightOpOpen] = useState(false)
  const cur = curPart(beat), made = partsMade(beat)
  // a part tapped while it plays starts at the next bar (not in the middle of one)
  const pickPart = (id: PartId) => {
    if (playing && !beat.chainOn) { const at = Math.ceil((t.stepAt(audio().currentTime) + 0.01) / STEPS) * STEPS; t.livePart = { part: id, from: at } }
    setBeat(b => switchPart(b, id, 'copy'))
  }
  const fill = (on: boolean) => { t.fillOn = on; if (on) haptic('light') }
  const padsEl = p.pads({ onPick: v => setSel(v), muteMode, levelsOf: sel as PadId })
  const leftArea = (
    <section
      className="ck-area ck-left"
      style={leftOp < 1 ? { opacity: clampChromeOpacity(leftOp) } : undefined}
      aria-label={left === 'pads' ? 'Pads' : 'Keys'}
    >
      <div className="ck-head">
        <div className="seg" role="group" aria-label="Pads or keys">
          <button aria-pressed={left === 'pads'} onClick={() => setLeft('pads')}>Pads</button>
          <button aria-pressed={left === 'keys'} onClick={() => setLeft('keys')}>Keys</button>
        </div>
        <span className="st-spacer" />
        {left === 'pads' && <button className={`btn sm${muteMode ? ' on' : ''}`} aria-pressed={muteMode} onClick={() => setMuteMode(!muteMode)} data-testid="ck-mute">Mute mode</button>}
        <button className={`btn sm${leftOpOpen || leftOp < 1 ? ' on' : ''}`} onClick={() => setLeftOpOpen(v => !v)} aria-pressed={leftOpOpen} title="Pads opacity" aria-label="Pads opacity" data-testid="ck-left-op">◐</button>
        {!narrow && <button className="btn sm ghost" onClick={() => setLeftHide(true)} title="Hide Pads panel (glowing pill brings it back)" aria-label="Hide Pads panel" data-testid="ck-left-hide">–</button>}
      </div>
      {leftOpOpen && (
        <div className="win-op-bar">
          <span className="small">◐ Pads</span>
          <input type="range" min={0.2} max={1} step={0.05} value={leftOp} onChange={e => setLeftOp(clampChromeOpacity(Number(e.target.value)))} aria-label="Pads opacity slider" />
          <span className="small tabular">{Math.round(leftOp * 100)}%</span>
          <button className="win-btn" onClick={() => setLeftOpOpen(false)} aria-label="Close">✕</button>
        </div>
      )}
      {help && <p className="ck-help small">{left === 'pads' ? (muteMode ? 'Mute mode: tap a pad to silence that sound in the beat, tap again to bring it back.' : 'Tap a pad to play it and select it: the steps and the strip show that sound. Press ● and play to record. 16 Levels plays the selected sound at 16 strengths.') : 'Play notes and chords; with ● on they go into the beat.'}</p>}
      <div className="ck-scroll">{left === 'pads' ? padsEl : p.keys}</div>
    </section>
  )
  const stepsArea = (
    <section
      className="ck-area ck-right"
      style={rightOp < 1 ? { opacity: clampChromeOpacity(rightOp) } : undefined}
      aria-label="Steps"
    >
      <div className="ck-head">
        <b className="ck-sel" style={{ ['--h' as string]: String(padHue(sel)) }}><i aria-hidden />{padLabel(beat, sel)}</b>
        <span className="st-spacer" />
        <div className="seg" role="group" aria-label="Steps view">
          <button aria-pressed={!all} onClick={() => setAll(false)} data-testid="ck-focus-view">Focus Sound</button>
          <button aria-pressed={all} onClick={() => setAll(true)} data-testid="ck-all">Full Grid</button>
        </div>
        <button className={`btn sm${rightOpOpen || rightOp < 1 ? ' on' : ''}`} onClick={() => setRightOpOpen(v => !v)} aria-pressed={rightOpOpen} title="Steps opacity" aria-label="Steps opacity" data-testid="ck-right-op">◐</button>
        {!narrow && <button className="btn sm ghost" onClick={() => setRightHide(true)} title="Hide Steps panel (glowing pill brings it back)" aria-label="Hide Steps panel" data-testid="ck-right-hide">–</button>}
      </div>
      {rightOpOpen && (
        <div className="win-op-bar">
          <span className="small">◐ Steps</span>
          <input type="range" min={0.2} max={1} step={0.05} value={rightOp} onChange={e => setRightOp(clampChromeOpacity(Number(e.target.value)))} aria-label="Steps opacity slider" />
          <span className="small tabular">{Math.round(rightOp * 100)}%</span>
          <button className="win-btn" onClick={() => setRightOpOpen(false)} aria-label="Close">✕</button>
        </div>
      )}
      {help && <p className="ck-help small">Tap a step to turn it on or off. Drag up or down on it to set how hard it hits. Hold it for quick repeats (×2 ×3 ×4) and a chance it plays.</p>}
      <div className="ck-scroll">{all ? <Steps beat={beat} setBeat={setBeat} t={t} onTip={p.onHelperTip} /> : <FocusSteps beat={beat} setBeat={setBeat} t={t} voice={sel} onTip={p.onHelperTip} />}</div>
    </section>
  )
  const ckFloatTools: { id: CardId; label: string; icon: IconName; hint: string }[] = [
    { id: 'neck', label: '5-Layer Fretboard', icon: 'layers', hint: `Shows ${beat.key}${beat.minor ? ' minor' : ' major'} shapes, triads & scales live` },
    { id: 'licks', label: 'Licks & Fills', icon: 'sparkles', hint: `Pro licks & fills transposed to ${beat.key}${beat.minor ? 'm' : ''}` },
    { id: 'circle', label: 'Circle & Key Sheet', icon: 'music', hint: 'Tap chords in key or explore the Circle of Fifths' },
    { id: 'band', label: 'Pocket Band & Drone', icon: 'disc', hint: 'Chord drone, studio bass & Sound Pack backing' },
    { id: 'tuner', label: 'Quick tuner', icon: 'guitar', hint: 'Check your tuning without leaving the Cockpit' },
    { id: 'note', label: 'Sticky Note', icon: 'file', hint: 'Jot down riff ideas or chord notes for this beat' },
    { id: 'book', label: 'Book & Tab Ref', icon: 'book', hint: 'Float a book page or tab picture over your beat' },
  ]
  const toggleCkFloat = (id: CardId) => {
    if (id === 'neck') try { localStorage.setItem('kg:floatNeck5Layer', '1') } catch { /* private */ }
    setFloatResting('studio', false)
    toggleCard('studio', id)
    setSheet(null)
  }
  const floatSheet = (
    <div className="stack" style={{ gap: 8 }} data-testid="ck-float-sheet">
      <p className="small muted" style={{ margin: 0 }}>
        Pop any guitar tool right on top of the Cockpit — locked to <b>{beat.key}{beat.minor ? ' minor' : ' major'}</b> at <b>{beat.bpm} BPM</b>.
      </p>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {ckFloatTools.map(tool => {
          const isOn = openFloaters.some(x => x.kind === tool.id)
          return (
            <button key={tool.id} className={`btn sm${isOn ? ' on' : ''}`} aria-pressed={isOn} onClick={() => toggleCkFloat(tool.id)} title={tool.hint} data-testid={`ck-float-${tool.id}`}>
              <Ico n={tool.icon} /> {tool.label}
            </button>
          )
        })}
      </div>
      {openFloaters.length > 0 && (
        <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => { setShownInstances('studio', []); setSheet(null) }} data-testid="ck-float-clear">
          Hide all floating cards ({openFloaters.length})
        </button>
      )}
    </div>
  )
  const sheetBody = sheet === 'mix' ? p.mixEl : sheet === 'fx' ? <FxPad t={t} playing={playing} play={p.play} /> : sheet === 'save' ? p.saveEl : sheet === 'layers' ? <Layers beat={beat} setBeat={setBeat} /> : sheet === 'song' ? <SongSheet beat={beat} setBeat={setBeat} /> : sheet === 'vibe' ? <MatchVibe beat={beat} setBeat={setBeat} playing={playing} play={() => p.play()} stop={p.stop} onDone={() => setSheet(null)} onLeave={p.onLeave} /> : sheet === 'float' ? floatSheet : sheet === 'more' ? p.more : null
  const sheetTitle = { mix: 'Mix', fx: 'Effects pad', save: 'Bounce and save', layers: 'Drum layers', song: 'Song', more: 'More settings', vibe: "Match a song's vibe", float: 'Floating guitar tools' }
  const sheetIcon: Record<NonNullable<typeof sheet>, IconName> = { mix: 'sliders', fx: 'sparkles', save: 'disc', layers: 'layers', song: 'music', more: 'sliders', vibe: 'film', float: 'layers' }
  const showBoth = !narrow && !leftHide && !rightHide
  return createPortal(
    <div className={`ck${narrow ? ' narrow' : ''}${help ? ' help' : ''}`} role="region" aria-label="Beat maker cockpit" data-testid="cockpit">
      <ChromeBar id="ck-top" label="Beat top" edge="top" pillAlign="center" minH={44} maxH={180}>
        <header className="ck-top">
          <button className={`btn primary st-play${playing ? ' on' : ''}`} onClick={() => (playing ? p.stop() : p.play())} aria-label={playing ? 'Stop' : 'Play'} data-testid="ck-play">{playing ? '■' : '▶'}</button>
          <button className={`btn st-rec${recording ? ' on' : ''}`} onClick={p.toggleRecord} aria-pressed={recording} aria-label="Record what you play (a one-bar count-in first)" data-testid="ck-rec">●</button>
          <BeatLight t={t} playing={playing} />
          <Tempo bpm={beat.bpm} onChange={bpm => setBeat(b => ({ ...b, bpm }))} />
          <div className="ck-parts" role="group" aria-label="Parts">
            {PART_IDS.map(id => <button key={id} className={`st-part${id === cur ? ' cur' : ''}${made.includes(id) ? '' : ' new'}${playing && t.playPart === id ? ' playing' : ''}`} aria-pressed={id === cur} onClick={() => pickPart(id)} data-testid={`ck-part-${id}`}>{made.includes(id) ? id : `+${id}`}</button>)}
            <button className={`btn sm${beat.chainOn ? ' on' : ''}`} onClick={() => setSheet(sheet === 'song' ? null : 'song')} data-testid="ck-song">Song</button>
          </div>
          <button className="btn sm ck-fill" onPointerDown={e => { e.preventDefault(); fill(true) }} onPointerUp={() => fill(false)} onPointerCancel={() => fill(false)} onPointerLeave={() => t.fillOn && fill(false)} data-testid="ck-fill">Fill</button>
          <span className="st-spacer" />
          <button className="btn sm" onClick={p.undo} disabled={!p.canUndo} aria-label="Undo" title="Undo">↶</button>
          <button className="btn sm" onClick={p.redo} disabled={!p.canRedo} aria-label="Redo" title="Redo">↷</button>
          <button className={`btn sm${helperOpen ? ' on' : ''}`} aria-pressed={helperOpen} onClick={() => { const next = !helperOpen; setHelperOpen(next); if (next && narrow && p.guideOpen) p.setGuideOpen(false) }} data-testid="ck-helper" title="Show or hide Smart Beat Helper & Style Starters">✨{!narrow && ' Helper'}</button>
          <button className={`btn sm${p.guideOpen ? ' on' : ''}`} aria-pressed={p.guideOpen} onClick={() => { const next = !p.guideOpen; p.setGuideOpen(next); if (next && narrow && helperOpen) setHelperOpen(false) }} data-testid="ck-guide" title="Step-by-step guided beat coach">🧭{!narrow && ' Guide'}</button>
          <button className={`btn sm${sheet === 'float' || openFloaters.length > 0 ? ' on' : ''}`} onClick={() => setSheet(sheet === 'float' ? null : 'float')} data-testid="ck-float" title="Open floating 5-Layer Fretboard, Licks, Circle or Tuner over the Cockpit" aria-label="Floating guitar tools"><Ico n="layers" />{!narrow && ' Float'}{openFloaters.length > 0 ? ` (${openFloaters.length})` : ''}</button>
          <button className={`btn sm${sheet === 'vibe' ? ' on' : ''}`} onClick={() => setSheet(sheet === 'vibe' ? null : 'vibe')} data-testid="ck-vibe" title="Make a beat with a song's feel" aria-label="Song vibe: make a beat with a song's feel"><Ico n="film" />{!narrow && ' Song vibe'}</button>
          <button className="btn sm" onClick={() => askAssistant(`Give me ideas for my beat "${beat.name}"`, 'beat')} aria-label="Ideas"><Ico n="sparkles" />{!narrow && ' Ideas'}</button>
          <button className={`btn sm${help ? ' on' : ''}`} aria-pressed={help} onClick={() => setHelp(!help)} aria-label="Show what everything does" title="Show what everything does">?</button>
          <button className="btn sm" onClick={() => setSheet('more')} aria-label="More settings: style, kit, key, bars, swing, save">⋯</button>
          <button className="btn sm" onClick={p.onLeave} data-testid="ck-leave" title="Back to the windows layout"><Ico n="expand" /> Leave</button>
        </header>
      </ChromeBar>
      {helperOpen && (
        <ChromeBar id="ck-helper-bar" label="Beat Helper" edge="top" pillAlign="right" minH={44} maxH={200}>
          <BeatHelperBar
            beat={beat}
            setBeat={setBeat}
            tip={p.helperTip}
            onTip={p.onHelperTip}
            onFocusVoice={v => setSel(v)}
            canUndo={p.canUndo}
            onUndo={p.undo}
            compact
          />
        </ChromeBar>
      )}
      {p.guideOpen && (
        <BeatGuideCoach
          beat={beat}
          setBeat={setBeat}
          onTip={p.onHelperTip}
          onFocusVoice={v => setSel(v)}
          onClose={() => p.setGuideOpen(false)}
        />
      )}
      {p.msg && <p className="small ck-msg" role="status">{p.msg}</p>}
      {narrow && (
        <div className="seg ck-switch" role="group" aria-label="Show">
          <button aria-pressed={area === 'pads'} onClick={() => setArea('pads')}>Pads</button>
          <button aria-pressed={area === 'steps'} onClick={() => setArea('steps')} data-testid="ck-steps-tab">Steps</button>
        </div>
      )}
      <main
        className="ck-main"
        ref={mainRef}
        style={showBoth ? { gridTemplateColumns: `minmax(0, ${ckSplit}fr) 10px minmax(0, ${100 - ckSplit}fr)` } : { gridTemplateColumns: 'minmax(0, 1fr)' }}
      >
        {narrow ? (
          area === 'pads' ? leftArea : stepsArea
        ) : (
          <>
            {!leftHide && leftArea}
            {showBoth && (
              <div
                className="ck-split"
                role="separator"
                aria-orientation="vertical"
                aria-label="Drag to resize Pads and Steps (double-tap to reset)"
                title="Drag to resize Pads & Steps (double-tap to reset)"
                onPointerDown={dragSplit}
                onDoubleClick={() => setCkSplit(46)}
                data-testid="ck-split"
              />
            )}
            {!rightHide && stepsArea}
          </>
        )}
      </main>
      {!narrow && leftHide && (
        <button type="button" className="chrome-glow-pill edge-bottom align-center" onClick={() => setLeftHide(false)} data-testid="ck-left-restore">
          <span className="chrome-glow-dot" aria-hidden /><span>▴ Show Pads</span>
        </button>
      )}
      {!narrow && rightHide && (
        <button type="button" className="chrome-glow-pill edge-bottom align-right" onClick={() => setRightHide(false)} data-testid="ck-right-restore">
          <span className="chrome-glow-dot" aria-hidden /><span>▴ Show Steps</span>
        </button>
      )}
      <ChromeBar id="ck-strip" label="Sound footer" edge="bottom" pillAlign="left" minH={40} maxH={160}>
        <SoundStrip beat={beat} setBeat={setBeat} t={t} voice={sel} onSheet={s => setSheet(sheet === s ? null : s)} sheet={sheet} help={help} />
      </ChromeBar>
      {sheet && (
        <FloatCard
          id={`ck-sheet-${sheet}`}
          where="studio-cockpit"
          title={sheetTitle[sheet]}
          bubble={sheetTitle[sheet]}
          icon={sheetIcon[sheet]}
          width={sheet === 'vibe' || sheet === 'mix' || sheet === 'more' ? 500 : 400}
          minW={260}
          openNarrow
          onHide={() => setSheet(null)}
          testId="ck-sheet"
          headerExtra={<button className="fc-btn fc-dock-btn" onClick={() => setSheet(null)}>Done</button>}
        >
          <div className="ck-sheet-body">
            {sheet === 'vibe' || sheet === 'float' ? sheetBody : <WinArea area={`studioCk-${sheet}`}>{sheetBody}</WinArea>}
          </div>
        </FloatCard>
      )}
    </div>,
    document.body,
  )
}
const STEPS = 16

/** The selected sound's steps, big: tap = on/off, drag up/down = how hard, hold = repeats and chance. */
function FocusSteps({ beat, setBeat, t, voice, onTip }: { beat: Beat; setBeat: SetBeat; t: StudioTransport; voice: string; onTip?: (tip: string) => void }) {
  const n = totalSteps(beat)
  const step = useStep(t)
  const row = beat.rows.find(r => r.voice === voice)
  const len = row?.len && row.len < n ? row.len : n
  const [page, setPage] = useState(0)
  const [follow, setFollow] = usePersist('studioCkFollow', true)
  const [opts, setOpts] = useState<number | null>(null)
  const pages = Math.ceil(len / 16)
  const playPage = step >= 0 ? Math.floor(((row?.len && row.len < n ? (t.stepAt(audio().currentTime)) % row.len : step) | 0) / 16) : -1
  const shown = follow && playPage >= 0 ? Math.min(playPage, pages - 1) : Math.min(page, pages - 1)
  const cells = Array.from({ length: Math.min(16, len - shown * 16) }, (_, i) => shown * 16 + i)
  const nowIdx = step >= 0 ? (row?.len && row.len < n ? Math.floor(t.stepAt(audio().currentTime)) % row.len : step) : -1
  /** change this sound's row (made if it isn't in the grid yet) */
  const edit = (f: (r: DrumRow) => DrumRow) => setBeat(b => {
    const has = b.rows.find(r => r.voice === voice)
    const base: DrumRow = has ?? { voice: voice as PadId, steps: Array(n).fill(0) }
    const next = f({ ...base, steps: [...base.steps], ...(base.rat ? { rat: [...base.rat] } : {}), ...(base.prob ? { prob: [...base.prob] } : {}) })
    return { ...b, rows: has ? b.rows.map(r => (r.voice === voice ? next : r)) : [...b.rows, next] }
  })
  const g = useRef<{ i: number; y: number; v0: number; moved: boolean; timer: number } | null>(null)
  const down = (e: React.PointerEvent<HTMLButtonElement>, i: number) => {
    e.preventDefault()
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* noop */ }
    const v0 = row?.steps[i] ?? 0
    const timer = window.setTimeout(() => { if (g.current && !g.current.moved) { g.current = null; setOpts(i); haptic('medium') } }, 450)
    g.current = { i, y: e.clientY, v0, moved: false, timer }
  }
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = g.current
    if (!s) return
    const dy = s.y - e.clientY
    if (!s.moved && Math.abs(dy) < 10) return
    s.moved = true
    clearTimeout(s.timer)
    const v = Math.max(0.1, Math.min(1, (s.v0 || 0.6) + dy / 120))
    edit(r => { r.steps[s.i] = Math.round(v * 100) / 100; return r })
  }
  const up = (i: number) => {
    const s = g.current
    g.current = null
    if (!s) return
    clearTimeout(s.timer)
    if (s.moved) { t.hit(voice, row?.steps[i] ?? 0.8); return }
    const on = (row?.steps[i] ?? 0) > 0
    edit(r => { r.steps[i] = on ? 0 : 0.8; return r })
    haptic('light')
    if (!on) t.hit(voice, 0.8)
  }
  const o = opts !== null ? { v: row?.steps[opts] ?? 0, rat: row?.rat?.[opts] ?? 1, prob: row?.prob?.[opts] ?? 1 } : null
  return (
    <div className="stack ck-focus" style={{ gap: 8 }} data-testid="ck-focus">
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {pages > 1 && (
          <>
            <div className="seg" role="group" aria-label="Which bar">
              {Array.from({ length: pages }, (_, k) => <button key={k} aria-pressed={shown === k} onClick={() => { setFollow(false); setPage(k) }}>Bar {k + 1}</button>)}
            </div>
            <label className="ex-check small"><input type="checkbox" checked={follow} onChange={e => setFollow(e.target.checked)} /> Follow</label>
          </>
        )}
        <span className="st-spacer" />
        <button className="btn sm ghost" onClick={() => setBeat(b => fillDrumRow(b, voice as PadId, 2, 0, 0.78))} title="Fill every 8th note (2s)">Fill 2s</button>
        <button className="btn sm ghost" onClick={() => setBeat(b => fillDrumRow(b, voice as PadId, 4, 0, 0.85))} title="Fill every beat (4s)">Fill 4s</button>
        <button className="btn sm ghost" onClick={() => { let tip = ''; setBeat(b => { const r = copyBar1ToRest(b); tip = r.tip; return r.beat }); if (tip && onTip) onTip(tip) }} title="Copy Bar 1 across all bars">Copy Bar 1</button>
        <button className="btn sm ghost" onClick={() => setBeat(b => clearDrumRow(b, voice as PadId))} disabled={!row} title="Clear this sound's steps">Clear</button>
      </div>
      {o && opts !== null && (
        <div className="ck-opts panel stack" style={{ gap: 6, padding: 8 }} data-testid="ck-step-opts">
          <div className="row" style={{ alignItems: 'center', gap: 8 }}><b>Step {(opts % 16) + 1} ({stepRulerLabel(opts)}){pages > 1 ? ` · Bar ${Math.floor(opts / 16) + 1}` : ''}</b><span className="st-spacer" /><button className="btn sm" onClick={() => setOpts(null)}>Done</button></div>
          <label className="field st-field"><span>How hard: {Math.round((o.v || 0) * 100)}%</span>
            <input type="range" min={0} max={1} step={0.05} value={o.v} onChange={e => edit(r => { r.steps[opts] = Number(e.target.value); return r })} />
          </label>
          <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><span className="small">Quick repeats</span>
            <div className="seg" role="group" aria-label="Quick repeats">
              {[1, 2, 3, 4].map(k => <button key={k} aria-pressed={o.rat === k} onClick={() => edit(r => { r.rat = r.rat ?? Array(n).fill(1); r.rat[opts] = k; if (!(r.steps[opts] > 0)) r.steps[opts] = 0.8; return r })} data-testid={`ck-rat-${k}`}>{k === 1 ? 'Off' : `×${k}`}</button>)}
            </div>
          </div>
          <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><span className="small">Chance it plays</span>
            <div className="seg" role="group" aria-label="Chance">
              {[1, 0.75, 0.5, 0.25].map(k => <button key={k} aria-pressed={o.prob === k} onClick={() => edit(r => { r.prob = r.prob ?? Array(n).fill(1); r.prob[opts] = k; if (!(r.steps[opts] > 0)) r.steps[opts] = 0.8; return r })} data-testid={`ck-prob-${k * 100}`}>{k === 1 ? 'Always' : `${k * 100}%`}</button>)}
            </div>
          </div>
        </div>
      )}
      <div className="ck-cells" style={{ ['--h' as string]: String(padHue(voice)) }}>
        {cells.map(i => {
          const v = row?.steps[i] ?? 0
          const rat = row?.rat?.[i] ?? 1, prob = row?.prob?.[i] ?? 1
          const beatAlt = Math.floor((i % 16) / 4) % 2 === 1
          return (
            <button key={i} className={`ck-cell${v > 0 ? ' on' : ''}${i === nowIdx ? ' now' : ''}${i % 4 === 0 ? ' beat' : ''}${beatAlt ? ' beat-alt' : ''}${prob < 1 ? ' maybe' : ''}`}
              onPointerDown={e => down(e, i)} onPointerMove={move} onPointerUp={() => up(i)} onPointerCancel={() => { if (g.current) clearTimeout(g.current.timer); g.current = null }} onContextMenu={e => e.preventDefault()}
              aria-pressed={v > 0} aria-label={`${padLabel(beat, voice)} step ${i + 1} (${stepRulerLabel(i)})${v > 0 ? `, ${Math.round(v * 100)}%` : ''}${rat > 1 ? `, ×${rat}` : ''}${prob < 1 ? `, ${Math.round(prob * 100)}% chance` : ''}`} data-step={i}>
              {v > 0 && <span className="ck-vel" style={{ height: `${Math.round(v * 100)}%` }} />}
              {v > 0 && rat > 1 && <span className="ck-rat">×{rat}</span>}
              {v > 0 && prob < 1 && <span className="ck-prob">{Math.round(prob * 100)}%</span>}
              <span className="ck-num">{stepRulerLabel(i)}</span>
            </button>
          )
        })}
      </div>
      {!row && <p className="small muted" style={{ margin: 0 }}>{padLabel(beat, voice)} isn't in the beat yet: tap a step or use Fill 2s / Fill 4s above.</p>}
    </div>
  )
}

/** The strip along the bottom: the selected sound's volume, its own length (polyrhythm), mute, and the sheets. */
function SoundStrip({ beat, setBeat, t, voice, onSheet, sheet, help }: { beat: Beat; setBeat: SetBeat; t: StudioTransport; voice: string; onSheet: (s: 'mix' | 'fx' | 'save' | 'layers') => void; sheet: string | null; help: boolean }) {
  const n = totalSteps(beat)
  const row = beat.rows.find(r => r.voice === voice)
  const vol = beat.voiceVol?.[voice] ?? 1
  const len = row?.len && row.len < n ? row.len : 16
  const lens = LENGTHS.filter(l => l <= n)
  return (
    <footer className="ck-strip" style={{ ['--h' as string]: String(padHue(voice)) }} data-testid="ck-strip">
      <button className="ck-sel" onClick={() => t.hit(voice, 0.85)} title="Hear it"><i aria-hidden />{padLabel(beat, voice)}</button>
      <label className="ck-knob"><span>Volume</span><input type="range" min={0} max={1.5} step={0.05} value={vol} onChange={e => setBeat(b => ({ ...b, voiceVol: { ...b.voiceVol, [voice]: Number(e.target.value) } }), false)} aria-label={`${padLabel(beat, voice)} volume`} /></label>
      <label className="ck-knob"><span>Length</span>
        <select className="select sm" value={len} onChange={e => { const L = Number(e.target.value); setBeat(b => ({ ...b, rows: b.rows.map(r => (r.voice === voice ? { ...r, len: L >= 16 ? undefined : L } : r)) })) }} disabled={!row} aria-label="How many steps this sound loops over (fewer = a polyrhythm)" data-testid="ck-len">
          {lens.map(l => <option key={l} value={l}>{l === 16 ? '16 (normal)' : `${l} steps`}</option>)}
        </select>
      </label>
      <button className={`btn sm${row?.mute ? ' on' : ''}`} aria-pressed={!!row?.mute} disabled={!row} onClick={() => setBeat(b => toggleMute(b, voice))}>Mute</button>
      <span className="st-spacer" />
      {(['layers', 'mix', 'fx', 'save'] as const).map(s => <button key={s} className={`btn sm${sheet === s ? ' on' : ''}`} onClick={() => onSheet(s)} data-testid={`ck-sheet-${s}`}>{s === 'layers' ? 'Layers' : s === 'mix' ? 'Mix' : s === 'fx' ? 'FX' : 'Save'}</button>)}
      {help && <span className="ck-help small" style={{ flexBasis: '100%' }}>Length: fewer steps make this sound loop on its own (12 against 16 = a polyrhythm). Layers: one-tap patterns and your recorded passes. Mix: every volume. FX: the effects pad. Save: bounce to audio and keep the beat.</span>}
    </footer>
  )
}

/** The song: parts in order, play it, or build one from part A. */
function SongSheet({ beat, setBeat }: { beat: Beat; setBeat: SetBeat }) {
  const made = partsMade(beat), chain = beat.chain ?? []
  return (
    <div className="stack" style={{ gap: 8 }} data-testid="ck-song-sheet">
      <button className="btn primary" style={{ alignSelf: 'flex-start' }} onClick={() => setBeat(b => buildSong(b))} data-testid="ck-build-song"><Ico n="sparkles" /> Build a song from part A</button>
      <p className="small muted" style={{ margin: 0 }}>Makes B a bigger chorus (crash, open hats), C a break (no kick or snare), D an ending, and lines them up A A B A B C B D. Change any part after.</p>
      <div className="st-chain" aria-label="Song order">
        {chain.length === 0 && <span className="small muted">Empty: tap a part below to add it.</span>}
        {chain.map((id, i) => (
          <span key={i} className="chip st-chain-chip">{id}<button onClick={() => setBeat(b => ({ ...b, chain: (b.chain ?? []).filter((_, k) => k !== i) }))} aria-label={`Remove ${id} from the song`}>✕</button></span>
        ))}
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {made.map(id => <button key={id} className="btn sm" onClick={() => setBeat(b => ({ ...b, chain: [...(b.chain ?? []), id] }))}>+ {id}</button>)}
        {chain.length > 0 && <button className="btn sm ghost" onClick={() => setBeat(b => ({ ...b, chain: [] }))}>Clear</button>}
      </div>
      <label className="ex-check"><input type="checkbox" checked={!!beat.chainOn} onChange={e => setBeat(b => ({ ...b, chainOn: e.target.checked }))} /> Play the song (off: ▶ loops the part you're editing)</label>
    </div>
  )
}

/** "Save with the song": a beat opened from Play (My beat for this song) goes back to that song */
function SongBeatSave({ beat }: { beat: Beat }) {
  const [song, setSong] = useState<{ id: string; title: string } | null>(null)
  const [done, setDone] = useState(false)
  useEffect(() => { void import('../link/beatLinks').then(m => { const id = m.beatSongNow(); setSong(id ? { id, title: m.beatSongTitle() } : null) }) }, [])
  if (!song) return null
  return (
    <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <button className="btn primary" data-testid="save-song-beat" onClick={() => void import('../link/beatLinks').then(m => { m.saveBeatForSong(song.id, beat, song.title); setDone(true) })}>
        <Ico n="file" /> Save with "{song.title}"
      </button>
      <span className="small muted">{done ? 'Saved: Play → Options → My beat for this song opens it.' : 'This beat belongs to that song in Play.'}</span>
    </div>
  )
}
