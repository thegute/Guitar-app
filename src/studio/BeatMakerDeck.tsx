// Tactile matte-charcoal Beat Maker (Pollex-inspired two-thumb groovebox UI):
// Clean top hardware bar with 4 tidy dropdown menus that pop up floating windows for every power tool
// (zero clutter, zero lost features), color-coded 4-lane x 8-scene Clip Matrix + Guitar Looper strip,
// scale-locked thumb pads (11 scales), live Arpeggiator, real-time Synth Tweak knobs, Tilt Motion FX,
// Live Song Recorder, and real-time Floating 3D Ghost Hand sync for every pad, chord, key & arpeggio.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { KITS, type KitId } from '../audio/drums'
import { audio } from '../audio/engine'
import { publishFloat } from '../float/bus'
import { useInstrument } from '../instrument'
import { useStation } from '../looper/LooperPanel'
import { haptic } from '../audio/tapFeel'
import type { PadId } from './pads'
import { KEYS, keyPrefersFlats, pc } from '../theory/notes'
import { FX, type FxKind } from './fx'
import {
  STEPS_PER_BAR,
  padsFor,
  totalSteps,
  voiceLabel,
  type Beat,
  type PNote,
} from './beat'
import {
  ARP_MODES,
  ARP_RATES,
  GROOVE_LANES,
  GROOVE_SCALES,
  NUM_SCENES,
  SCENE_LABELS,
  applyLaneClipToBeat,
  arpIntervalMs,
  diatonicChordPads,
  findLaneTrack,
  generateLaneClip,
  laneTrackId,
  loadGrooveDeck,
  midiToGuitarHand,
  nextArpNote,
  saveGrooveDeck,
  scaleById,
  scalePadNotes,
  scalePcs,
  type ArpMode,
  type ArpRate,
  type ChordPad,
  type GrooveDeckState,
  type GrooveLaneId,
  type GrooveScaleId,
  type TrackTone,
} from './groovebox'
import { INSTR_GROUPS, allInstrs, loadInstr } from './sounds'
import type { StudioTransport } from './transport'
import { useMotionFx } from './useMotionFx'
import { FloatCard } from '../components/FloatCard'
import { SongTimeline } from './SongTimelineWin'
import { DeckEditBar, useDeckEdit, useHoldTips } from './DeckEditBar'
import './groovebox.css'

export type BeatToolPopupId =
  | null
  | 'pads16'
  | 'keys'
  | 'steps'
  | 'reference'
  | 'song'
  | 'roll'
  | 'layers'
  | 'voice'
  | 'looper'
  | 'helper'
  | 'aisong'
  | 'stage'
  | 'vibe'
  | 'practice'
  | 'fxpad'
  | 'mix'
  | 'export'
  | 'settings'

type MenuId = null | 'sounds' | 'studio' | 'ai' | 'fx'
type SurfaceTab = 'pads' | 'grid' | 'tweak' | 'tilt'

export interface BeatMakerDeckProps {
  t: StudioTransport
  beat: Beat
  setBeat: (next: Beat | ((b: Beat) => Beat), remember?: boolean) => void
  playing: boolean
  recording: boolean
  play: (countIn?: number) => void
  stop: () => void
  toggleRecord: () => void
  recStep: () => number | null
  recordHit: (voice: PadId, vel: number) => void
  undo: () => void
  canUndo: boolean
  /** take back an undo (owner 2026-11-29: Undo keeps undoing, Redo brings it back) */
  redo?: () => void
  canRedo?: boolean
  makeBlankBeat: () => void
  importFromStrum: () => void
  compact?: boolean
  statusMsg?: string
  /** Open a floating tool window with any existing full Beat Maker module */
  renderToolPopup: (id: Exclude<BeatToolPopupId, null>, onClose: () => void) => ReactNode
  onOpenClassicStudio: () => void
}

const TOOL_TITLES: Record<Exclude<BeatToolPopupId, null>, string> = {
  pads16: '16-Pad Sampler & Mic Record',
  keys: 'Full Piano Keyboard',
  steps: 'Step Sequencer Grid',
  reference: 'Reference track (compare with a song)',
  song: 'Song timeline',
  roll: 'Full Piano Roll',
  layers: 'Drum Layers',
  voice: 'Voice Synth Studio (Hum-to-Synth)',
  looper: '4-Track Guitar Looper',
  helper: 'Beat Helper & Coach',
  aisong: '✨ AI Song Creator (Riff-to-Song · Covers · Lyria)',
  stage: 'AI Jam Stage (53 Styles)',
  vibe: "Match a Song's Vibe",
  practice: 'Practice Chords & Scales',
  fxpad: 'XY Performance FX Pad',
  mix: 'Track Mixer & Backing Vol',
  export: 'Export WAV, Bounce & Saved Beats',
  settings: 'Beat Settings (Bars, Swing, Quantize, Pedal)',
}

export function BeatMakerDeck({
  t,
  beat,
  setBeat,
  playing,
  recording,
  play,
  stop,
  toggleRecord,
  recStep,
  recordHit,
  undo,
  canUndo,
  redo,
  canRedo = false,
  makeBlankBeat,
  importFromStrum,
  compact = false,
  statusMsg = '',
  renderToolPopup,
  onOpenClassicStudio,
}: BeatMakerDeckProps) {
  const guitar = useInstrument()
  const st = useStation()
  const curStep = useSyncExternalStore(f => t.onStep(f), () => t.step)
  const motion = useMotionFx(t.fx)

  const [deck, setDeck] = useState<GrooveDeckState>(() => loadGrooveDeck(beat))
  const [surface, setSurface] = useState<SurfaceTab>('pads')
  const [openMenu, setOpenMenu] = useState<MenuId>(null)
  const [toolPopup, setToolPopup] = useState<BeatToolPopupId>(null)
  const [emptyTapMode, setEmptyTapMode] = useState<'fill' | 'arm'>('fill')
  const [arpMode, setArpMode] = useState<ArpMode>('off')
  const [arpRate, setArpRate] = useState<ArpRate>('1/8')
  const [chordSevenths, setChordSevenths] = useState(false)
  const [octaveShift, setOctaveShift] = useState(0)
  const [litPads, setLitPads] = useState<Set<string>>(() => new Set())
  const [liveSongRec, setLiveSongRec] = useState(false)
  const [liveNoteHint, setLiveNoteHint] = useState('')
  const [localMsg, setLocalMsg] = useState('')
  const [recordedSongUrl, setRecordedSongUrl] = useState<string | null>(null)

  const menuBarRef = useRef<HTMLDivElement>(null)
  // Clear / Select / Erase / Undo-Redo / Count-in / Click row + hold-for-help (owner 2026-11-29, DeckEditBar.tsx)
  const shellRef = useRef<HTMLDivElement>(null)
  const edit = useDeckEdit({ beat, setBeat, deck, setDeck, t, playing, recording, undo, redo, canUndo, canRedo, play, stop })
  const holdTip = useHoldTips(shellRef)
  const anchorFretRef = useRef<number>(5)
  const activeVoicesRef = useRef<Map<string, { stop: () => void; midis: number[]; chordSym?: string }>>(new Map())
  const arpStepRef = useRef(0)

  // Persist deck changes cleanly
  useEffect(() => {
    const id = setTimeout(() => saveGrooveDeck(deck), 250)
    return () => clearTimeout(id)
  }, [deck])

  // Close open dropdown menu when tapping outside or pressing Escape
  useEffect(() => {
    if (!openMenu) return
    const onDown = (e: PointerEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) setOpenMenu(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [openMenu])

  // Sync tone filters to StudioTransport whenever deck tones or beat tracks change
  useEffect(() => {
    t.setDrumTone(deck.tones.drums)
    for (const lane of ['bass', 'chords', 'lead'] as const) {
      const tr = findLaneTrack(beat, lane)
      const id = tr?.id ?? laneTrackId(lane)
      t.setTrackTone(id, deck.tones[lane])
    }
  }, [t, deck.tones, beat])

  // Preload active lane instruments
  useEffect(() => {
    for (const lane of ['bass', 'chords', 'lead'] as const) {
      const id = deck.laneInst[lane]
      if (id && !id.startsWith('pad:')) void loadInstr(id)
    }
  }, [deck.laneInst])

  const flats = keyPrefersFlats(beat.key, scaleById(deck.scale).minorFeel)
  const activeLaneDef = GROOVE_LANES.find(l => l.id === deck.activeLane) ?? GROOVE_LANES[0]
  const activeTone = deck.tones[deck.activeLane]
  const activeLaneInst = deck.activeLane === 'drums' ? beat.kit : deck.laneInst[deck.activeLane]

  // Broadcast live single note OR chord to the Floating 3D Ghost Hand Coach!
  const broadcastNoteToHand = useCallback((midi: number, titlePrefix?: string) => {
    const mapped = midiToGuitarHand(midi, guitar.midis, anchorFretRef.current, flats)
    if (!mapped) return
    anchorFretRef.current = mapped.fret > 0 ? mapped.fret : 3
    setLiveNoteHint(`${mapped.noteLabel} · Fr ${mapped.fret}`)
    publishFloat('studio', {
      title: titlePrefix ? `${titlePrefix} · ${mapped.noteLabel}` : `Beat Maker · ${mapped.noteLabel}`,
      keyName: `${beat.key} ${scaleById(deck.scale).label}`,
      keyPcs: scalePcs(pc(beat.key), deck.scale),
      bpm: beat.bpm,
      tuning: guitar.midis,
      flats,
      liveHand: mapped.liveHand,
    })
  }, [beat.bpm, beat.key, deck.scale, flats, guitar.midis])

  const broadcastChordToHand = useCallback((symbol: string) => {
    setLiveNoteHint(symbol)
    publishFloat('studio', {
      title: `Beat Maker · ${symbol}`,
      keyName: `${beat.key} ${scaleById(deck.scale).label}`,
      keyPcs: scalePcs(pc(beat.key), deck.scale),
      chordNow: symbol,
      bpm: beat.bpm,
      tuning: guitar.midis,
      flats,
      liveHand: undefined,
    })
  }, [beat.bpm, beat.key, deck.scale, flats, guitar.midis])

  // Record a played note/chord into the active lane's track + active clip slot when ● Rec is armed
  const recordLaneMidis = useCallback((lane: Exclude<GrooveLaneId, 'drums'>, midis: number[], durSteps = 2) => {
    const s = recStep()
    if (s === null) return
    const instId = deck.laneInst[lane]
    const punch = deck.tones[lane].punch
    const add: PNote[] = midis.map(m => ({ s, l: durSteps, m, v: Math.min(1.3, 0.8 * punch) }))
    setBeat(b => {
      const existing = findLaneTrack(b, lane)
      const id = existing?.id ?? laneTrackId(lane)
      if (!existing) {
        return {
          ...b,
          tracks: [...b.tracks, { id, inst: instId, notes: add, vol: lane === 'bass' ? 0.88 : 0.78, space: deck.tones[lane].space }],
        }
      }
      const kept = existing.notes.filter(o => !(o.s === s && midis.includes(o.m)))
      return {
        ...b,
        tracks: b.tracks.map(tr => (tr.id === id ? { ...tr, notes: [...kept, ...add] } : tr)),
      }
    })
    // Also mirror into the active clip slot so scene switching preserves your recorded notes!
    setDeck(d => {
      const slot = Math.max(0, d.playingClip[lane] >= 0 ? d.playingClip[lane] : d.activeScene)
      const prevClip = d.clips[lane][slot]
      const prevNotes = prevClip?.notes ?? []
      const kept = prevNotes.filter(o => !(o.s === s && midis.includes(o.m)))
      const nextClips = [...d.clips[lane]]
      nextClips[slot] = {
        id: prevClip?.id ?? `${lane}-${slot}`,
        name: prevClip?.name ?? `${SCENE_LABELS[slot]} Rec`,
        notes: [...kept, ...add],
        inst: instId,
      }
      return {
        ...d,
        playingClip: { ...d.playingClip, [lane]: slot },
        clips: { ...d.clips, [lane]: nextClips },
      }
    })
  }, [deck.laneInst, deck.tones, recStep, setBeat])

  // Live Arpeggiator clock — whenever Arp is ON and one or more pads/chords are held!
  useEffect(() => {
    if (arpMode === 'off') return
    if (deck.activeLane === 'drums') return
    const lane = deck.activeLane
    const ms = arpIntervalMs(beat.bpm, arpRate)
    const id = window.setInterval(() => {
      const heldMidis: number[] = []
      for (const v of activeVoicesRef.current.values()) heldMidis.push(...v.midis)
      if (!heldMidis.length) return
      const note = nextArpNote(heldMidis, arpMode, arpStepRef.current++)
      if (note == null) return
      const trId = findLaneTrack(beat, lane)?.id ?? laneTrackId(lane)
      const instId = deck.laneInst[lane]
      const h = t.press(trId, instId, note, 0.78 * deck.tones[lane].punch)
      window.setTimeout(() => h.stop(), Math.max(60, ms * 0.88))
      broadcastNoteToHand(note, `Arp (${arpMode})`)
      recordLaneMidis(lane, [note], Math.max(1, Math.round(ms / (t.stepDur * 1000))))
    }, ms)
    return () => window.clearInterval(id)
  }, [arpMode, arpRate, beat, beat.bpm, broadcastNoteToHand, deck.activeLane, deck.laneInst, deck.tones, recordLaneMidis, t])

  // Release any held notes when switching lane or unmounting
  useEffect(() => {
    return () => {
      for (const v of activeVoicesRef.current.values()) v.stop()
      activeVoicesRef.current.clear()
    }
  }, [deck.activeLane])

  // Drum pads (12 primary pads in 4x3 for clean two-thumb reach)
  const drumVoices = useMemo(() => padsFor(beat.kit).slice(0, 12), [beat.kit])
  const scalePads = useMemo(() => {
    const baseOct = (deck.activeLane === 'bass' ? 2 : 4) + octaveShift
    return scalePadNotes(beat.key, deck.scale, Math.max(1, Math.min(6, baseOct)), 16, flats)
  }, [beat.key, deck.activeLane, deck.scale, flats, octaveShift])
  const chordPads = useMemo(
    () => diatonicChordPads(beat.key, deck.scale, Math.max(3, Math.min(5, 4 + octaveShift)), chordSevenths, flats),
    [beat.key, chordSevenths, deck.scale, flats, octaveShift],
  )

  const markPadLit = (key: string, down: boolean) => {
    setLitPads(prev => {
      const next = new Set(prev)
      if (down) next.add(key)
      else next.delete(key)
      return next
    })
  }

  const handleDrumDown = (voice: PadId, e: React.PointerEvent) => {
    if (edit.drumDown(voice, e)) return
    e.preventDefault()
    haptic('light')
    t.hit(voice, 0.92 * deck.tones.drums.punch)
    recordHit(voice, 0.92 * deck.tones.drums.punch)
    markPadLit(`d:${voice}`, true)
    window.setTimeout(() => markPadLit(`d:${voice}`, false), 110)
  }

  const handleScalePadDown = (padIdx: number, midi: number, noteLabel: string, e: React.PointerEvent) => {
    e.preventDefault()
    if (deck.activeLane === 'drums') return
    const lane = deck.activeLane
    if (edit.notesDown(lane, [midi])) return
    const key = `s:${padIdx}`
    haptic('light')
    markPadLit(key, true)
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* noop */ }

    if (arpMode !== 'off') {
      // Hold note into arpeggiator pool; play first hit immediately for zero-latency feel!
      arpStepRef.current = 0
      const trId = findLaneTrack(beat, lane)?.id ?? laneTrackId(lane)
      const h = t.press(trId, deck.laneInst[lane], midi, 0.8 * deck.tones[lane].punch)
      window.setTimeout(() => h.stop(), Math.max(70, arpIntervalMs(beat.bpm, arpRate) * 0.85))
      activeVoicesRef.current.set(key, { stop: () => {}, midis: [midi] })
      broadcastNoteToHand(midi, `Arp · ${lane}`)
      return
    }

    const trId = findLaneTrack(beat, lane)?.id ?? laneTrackId(lane)
    const h = t.press(trId, deck.laneInst[lane], midi, 0.82 * deck.tones[lane].punch)
    activeVoicesRef.current.set(key, { stop: () => h.stop(), midis: [midi] })
    broadcastNoteToHand(midi, noteLabel)
    recordLaneMidis(lane, [midi], 2)
  }

  const handleChordPadDown = (pad: ChordPad, e: React.PointerEvent) => {
    e.preventDefault()
    if (edit.notesDown('chords', pad.midis)) return
    const key = `c:${pad.index}`
    haptic('light')
    markPadLit(key, true)
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* noop */ }

    const trId = findLaneTrack(beat, 'chords')?.id ?? laneTrackId('chords')
    if (arpMode !== 'off') {
      arpStepRef.current = 0
      activeVoicesRef.current.set(key, { stop: () => {}, midis: pad.midis, chordSym: pad.symbol })
      const first = nextArpNote(pad.midis, arpMode, 0)
      if (first != null) {
        const h = t.press(trId, deck.laneInst.chords, first, 0.78 * deck.tones.chords.punch)
        window.setTimeout(() => h.stop(), Math.max(70, arpIntervalMs(beat.bpm, arpRate) * 0.85))
        broadcastNoteToHand(first, `${pad.symbol} Arp`)
      }
      return
    }

    const hs = pad.midis.map(m => t.press(trId, deck.laneInst.chords, m, 0.72 * deck.tones.chords.punch))
    activeVoicesRef.current.set(key, { stop: () => hs.forEach(h => h.stop()), midis: pad.midis, chordSym: pad.symbol })
    broadcastChordToHand(pad.symbol)
    recordLaneMidis('chords', pad.midis, 4)
  }

  const handlePadUp = (key: string) => {
    markPadLit(key, false)
    const v = activeVoicesRef.current.get(key)
    if (v) {
      v.stop()
      activeVoicesRef.current.delete(key)
    }
  }

  // Launch or AI-fill a single clip slot
  const handleClipClick = (lane: GrooveLaneId, sceneIdx: number) => {
    haptic('light')
    const existing = deck.clips[lane][sceneIdx]
    const instId = lane === 'drums' ? beat.kit : deck.laneInst[lane]

    if (!existing) {
      if (emptyTapMode === 'fill') {
        const clip = generateLaneClip(lane, beat, deck.scale, sceneIdx, instId)
        setDeck(d => {
          const nextRow = [...d.clips[lane]]
          nextRow[sceneIdx] = clip
          return {
            ...d,
            activeLane: lane,
            activeScene: sceneIdx,
            playingClip: { ...d.playingClip, [lane]: sceneIdx },
            clips: { ...d.clips, [lane]: nextRow },
          }
        })
        setBeat(b => applyLaneClipToBeat(b, lane, clip, instId, deck.tones[lane]))
        setLocalMsg(`✨ Filled ${SCENE_LABELS[sceneIdx]} ${lane} in ${beat.key} ${scaleById(deck.scale).label}`)
        return
      }
      // Arm empty slot for recording
      setDeck(d => ({
        ...d,
        activeLane: lane,
        activeScene: sceneIdx,
        playingClip: { ...d.playingClip, [lane]: sceneIdx },
      }))
      setBeat(b => applyLaneClipToBeat(b, lane, null, instId, deck.tones[lane]))
      setLocalMsg(`Armed empty ${SCENE_LABELS[sceneIdx]} ${lane} slot — tap ● Rec to record!`)
      return
    }

    // Toggle off if already playing, otherwise launch!
    const isPlayingSlot = deck.playingClip[lane] === sceneIdx
    if (isPlayingSlot) {
      setDeck(d => ({ ...d, activeLane: lane, playingClip: { ...d.playingClip, [lane]: -1 } }))
      setBeat(b => applyLaneClipToBeat(b, lane, null, instId, deck.tones[lane]))
    } else {
      setDeck(d => ({ ...d, activeLane: lane, activeScene: sceneIdx, playingClip: { ...d.playingClip, [lane]: sceneIdx } }))
      setBeat(b => applyLaneClipToBeat(b, lane, existing, instId, deck.tones[lane]))
    }
  }

  // Launch an entire Scene row across all 4 lanes in sync!
  const handleLaunchScene = (sceneIdx: number) => {
    haptic('medium')
    setDeck(d => {
      const nextPlaying = { ...d.playingClip }
      const nextClips = { ...d.clips }
      let nextBeat = beat
      for (const lane of ['drums', 'bass', 'chords', 'lead'] as GrooveLaneId[]) {
        let clip = d.clips[lane][sceneIdx]
        const instId = lane === 'drums' ? beat.kit : d.laneInst[lane]
        // If the entire row is empty, auto-generate Drums + Bass + Chords so launching a scene ALWAYS plays music!
        const rowAllEmpty = (['drums', 'bass', 'chords', 'lead'] as GrooveLaneId[]).every(l => !d.clips[l][sceneIdx])
        if (rowAllEmpty && lane !== 'lead') {
          clip = generateLaneClip(lane, beat, d.scale, sceneIdx, instId)
          const arr = [...nextClips[lane]]
          arr[sceneIdx] = clip
          nextClips[lane] = arr
        }
        nextPlaying[lane] = clip ? sceneIdx : -1
        nextBeat = applyLaneClipToBeat(nextBeat, lane, clip, instId, d.tones[lane])
      }
      setBeat(nextBeat)
      return { ...d, activeScene: sceneIdx, playingClip: nextPlaying, clips: nextClips }
    })
    if (!playing) play(0)
    setLocalMsg(`Scene: ${SCENE_LABELS[sceneIdx]}`)
  }

  // Lane mute toggle
  const isLaneMuted = (lane: GrooveLaneId): boolean => {
    if (lane === 'drums') return beat.drumVol <= 0.01
    const tr = findLaneTrack(beat, lane)
    return !!tr?.mute
  }

  const toggleLaneMute = (lane: GrooveLaneId, e: React.MouseEvent) => {
    e.stopPropagation()
    haptic('light')
    if (lane === 'drums') {
      setBeat(b => ({ ...b, drumVol: b.drumVol <= 0.01 ? 0.9 : 0 }))
      return
    }
    setBeat(b => {
      const tr = findLaneTrack(b, lane)
      if (!tr) return b
      return { ...b, tracks: b.tracks.map(x => (x.id === tr.id ? { ...x, mute: !x.mute } : x)) }
    })
  }

  const updateTone = (patch: Partial<TrackTone>) => {
    setDeck(d => ({
      ...d,
      tones: { ...d.tones, [d.activeLane]: { ...d.tones[d.activeLane], ...patch } },
    }))
    if (patch.space !== undefined && deck.activeLane !== 'drums') {
      const lane = deck.activeLane
      setBeat(b => {
        const tr = findLaneTrack(b, lane)
        if (!tr) return b
        return { ...b, tracks: b.tracks.map(x => (x.id === tr.id ? { ...x, space: patch.space! } : x)) }
      })
    }
  }

  const changeLaneInstrument = (newInst: string) => {
    if (deck.activeLane === 'drums') {
      setBeat(b => ({ ...b, kit: newInst as KitId }))
      return
    }
    const lane = deck.activeLane
    setDeck(d => ({ ...d, laneInst: { ...d.laneInst, [lane]: newInst } }))
    setBeat(b => {
      const tr = findLaneTrack(b, lane)
      if (!tr) return b
      return { ...b, tracks: b.tracks.map(x => (x.id === tr.id ? { ...x, inst: newInst } : x)) }
    })
  }

  // Toggle Live Song Performance Recorder
  const toggleLiveSongRecord = async () => {
    if (liveSongRec) {
      setLiveSongRec(false)
      const blob = await t.stopLivePerfRecord()
      if (blob) {
        if (recordedSongUrl) URL.revokeObjectURL(recordedSongUrl)
        const url = URL.createObjectURL(blob)
        setRecordedSongUrl(url)
        setLocalMsg('✓ Live song recorded! Tap Download Song below to save it.')
      } else {
        setLocalMsg('Song recording stopped.')
      }
      return
    }
    const ok = t.startLivePerfRecord()
    if (!ok) {
      setLocalMsg('Live audio capture unavailable here — use FX & Export → Export WAV instead.')
      return
    }
    setLiveSongRec(true)
    if (!playing) play(0)
    setLocalMsg('● Recording live performance — launch scenes, mute tracks & tilt FX!')
  }

  // Quick 16-step grid toggle for the active lane (bar 1, steps 0..15)
  const toggleQuickStep = (stepIdx: number) => {
    haptic('light')
    if (deck.activeLane === 'drums') {
      // Toggle primary Kick/Snare/Hat on quick row selector or kick if empty
      const voice = beat.rows[0]?.voice ?? 'kick'
      setBeat(b => {
        const n = totalSteps(b)
        const has = b.rows.some(r => r.voice === voice)
        const rows = has ? b.rows : [...b.rows, { voice, steps: Array(n).fill(0) }]
        return {
          ...b,
          rows: rows.map(r => (r.voice === voice
            ? { ...r, steps: r.steps.map((v, i) => (i % 16 === stepIdx ? (v > 0 ? 0 : 0.9) : v)) }
            : r)),
        }
      })
      return
    }
    const lane = deck.activeLane
    const instId = deck.laneInst[lane]
    const rootMidi = lane === 'bass' ? 36 + pc(beat.key) : 60 + pc(beat.key)
    setBeat(b => {
      const tr = findLaneTrack(b, lane)
      const id = tr?.id ?? laneTrackId(lane)
      if (!tr) {
        return { ...b, tracks: [...b.tracks, { id, inst: instId, notes: [{ s: stepIdx, l: 2, m: rootMidi, v: 0.8 }], vol: 0.82, space: activeTone.space }] }
      }
      const hasAt = tr.notes.some(n => n.s % 16 === stepIdx)
      const notes = hasAt
        ? tr.notes.filter(n => n.s % 16 !== stepIdx)
        : [...tr.notes, { s: stepIdx, l: 2, m: rootMidi, v: 0.82 }]
      return { ...b, tracks: b.tracks.map(x => (x.id === id ? { ...x, notes } : x)) }
    })
  }

  const quickStepActive = (stepIdx: number): boolean => {
    if (deck.activeLane === 'drums') {
      return beat.rows.some(r => (r.steps[stepIdx] ?? 0) > 0)
    }
    const tr = findLaneTrack(beat, deck.activeLane)
    return !!tr?.notes.some(n => n.s % 16 === stepIdx)
  }

  const openPopup = (id: Exclude<BeatToolPopupId, null>) => {
    setOpenMenu(null)
    setToolPopup(id)
  }

  const groupedInstrs = useMemo(() => {
    const all = allInstrs()
    return INSTR_GROUPS.map(g => ({ group: g, items: all.filter(i => i.group === g) })).filter(g => g.items.length > 0)
  }, [])

  const guitarLoopCount = [0, 1, 2, 3].filter(i => st.loopOf(i)).length

  return (
    <div className={`gb-shell${compact ? ' compact' : ''}${edit.tool ? ` tool-${edit.tool}` : ''}`} data-testid="beat-maker-deck" ref={shellRef}>
      {/* ── Top Matte-Charcoal Hardware Bar ── */}
      <div className="gb-topbar" ref={menuBarRef}>
        <div className="gb-transport">
          <button
            type="button"
            className={`gb-hw-btn${playing ? ' play-on' : ''}`}
            onClick={() => (playing ? stop() : play(edit.countIn))}
            aria-label={playing ? 'Stop beat' : 'Play beat'}
            data-testid="gb-play-btn"
          >
            {playing ? '■ Stop' : '▶ Play'}
          </button>
          <button
            type="button"
            className={`gb-hw-btn${recording ? ' rec-on' : ''}`}
            onClick={toggleRecord}
            aria-pressed={recording}
            title="Record thumb pads & chords into the active clip"
            data-testid="gb-rec-btn"
          >
            ● Rec
          </button>
          <button
            type="button"
            className={`gb-hw-btn${liveSongRec ? ' rec-on' : ''}`}
            onClick={() => void toggleLiveSongRecord()}
            aria-pressed={liveSongRec}
            title="Record your entire live Scene performance into an audio file"
            data-testid="gb-song-rec-btn"
          >
            {liveSongRec ? '■ Save Song' : '🎙 Live Song'}
          </button>

          {/* Recessed LED Readout: BPM + Key + 11 Scales */}
          <div className="gb-led-readout" data-testid="gb-led-bar">
            <button
              type="button"
              className="gb-bpm-step"
              onClick={() => setBeat(b => ({ ...b, bpm: Math.max(40, b.bpm - 2) }))}
              aria-label="Slower BPM"
            >−</button>
            <span>{beat.bpm}</span>
            <button
              type="button"
              className="gb-bpm-step"
              onClick={() => setBeat(b => ({ ...b, bpm: Math.min(220, b.bpm + 2) }))}
              aria-label="Faster BPM"
            >+</button>
            <span style={{ opacity: 0.35 }}>|</span>
            <select
              className="gb-led-select"
              value={beat.key}
              aria-label="Key"
              data-testid="gb-key-select"
              onChange={e => setBeat(b => ({ ...b, key: e.target.value }))}
            >
              {KEYS.map(k => <option key={k} value={k}>{k}</option>)}
            </select>
            <select
              className="gb-led-select"
              value={deck.scale}
              aria-label="Scale"
              data-testid="gb-scale-select"
              onChange={e => {
                const sc = e.target.value as GrooveScaleId
                setDeck(d => ({ ...d, scale: sc }))
                setBeat(b => ({ ...b, minor: scaleById(sc).minorFeel }))
              }}
            >
              {GROOVE_SCALES.map(s => <option key={s.id} value={s.id}>{s.short}</option>)}
            </select>
          </div>
        </div>

        {/* 4 Clean Dropdown Menus → Floating Tool Windows */}
        <div className="gb-menus">
          <div className="gb-menu-wrap">
            <button
              type="button"
              className={`gb-hw-btn${openMenu === 'sounds' ? ' accent-on' : ''}`}
              onClick={() => setOpenMenu(m => (m === 'sounds' ? null : 'sounds'))}
              data-testid="gb-menu-sounds"
            >
              Sounds ▾
            </button>
            {openMenu === 'sounds' && (
              <div className="gb-menu-pop" role="menu">
                <button type="button" className="gb-menu-item" onClick={() => openPopup('pads16')}>
                  <span>16-Pad Sampler & Mic</span><span className="gb-menu-sub">Chop · 16 Lvl</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('keys')}>
                  <span>Full Piano Keyboard</span><span className="gb-menu-sub">3D Hand Sync</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => { setOpenMenu(null); setSurface('tweak') }}>
                  <span>Synth & Filter Tweak</span><span className="gb-menu-sub">Cutoff · Arp</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('layers')}>
                  <span>Drum Layers</span><span className="gb-menu-sub">Stack kits</span>
                </button>
              </div>
            )}
          </div>

          <div className="gb-menu-wrap">
            <button
              type="button"
              className={`gb-hw-btn${openMenu === 'studio' ? ' accent-on' : ''}`}
              onClick={() => setOpenMenu(m => (m === 'studio' ? null : 'studio'))}
              data-testid="gb-menu-studio"
            >
              Studio ▾
            </button>
            {openMenu === 'studio' && (
              <div className="gb-menu-pop" role="menu">
                <button type="button" className="gb-menu-item" onClick={() => openPopup('steps')}>
                  <span>Step Sequencer Grid</span><span className="gb-menu-sub">Ratchet · Prob</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('song')} data-testid="gb-open-song">
                  <span>Song timeline</span><span className="gb-menu-sub">Parts in order · moves</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('roll')}>
                  <span>Full Piano Roll</span><span className="gb-menu-sub">Draw notes</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('voice')}>
                  <span>Voice Synth Studio</span><span className="gb-menu-sub">Hum → Synth</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('looper')}>
                  <span>Guitar Looper (4-Track)</span><span className="gb-menu-sub">Pedal sync</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('helper')}>
                  <span>Beat Helper & Coach</span><span className="gb-menu-sub">1-tap polish</span>
                </button>
                <div className="gb-menu-div" />
                <button type="button" className="gb-menu-item" onClick={() => { setOpenMenu(null); makeBlankBeat(); setDeck(d => ({ ...d, clips: { drums: Array(NUM_SCENES).fill(null), bass: Array(NUM_SCENES).fill(null), chords: Array(NUM_SCENES).fill(null), lead: Array(NUM_SCENES).fill(null) }, playingClip: { drums: -1, bass: -1, chords: -1, lead: -1 } })) }}>
                  <span>Blank Beat (Clear All)</span><span className="gb-menu-sub">Fresh start</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => { setOpenMenu(null); onOpenClassicStudio() }}>
                  <span>Classic Studio View</span><span className="gb-menu-sub">Full panels</span>
                </button>
              </div>
            )}
          </div>

          <div className="gb-menu-wrap">
            <button
              type="button"
              className={`gb-hw-btn${openMenu === 'ai' ? ' accent-on' : ''}`}
              onClick={() => setOpenMenu(m => (m === 'ai' ? null : 'ai'))}
              data-testid="gb-menu-ai"
            >
              AI & Band ▾
            </button>
            {openMenu === 'ai' && (
              <div className="gb-menu-pop" role="menu">
                <button type="button" className="gb-menu-item" onClick={() => openPopup('aisong')} data-testid="gb-open-aisong">
                  <span>✨ AI Song Creator</span><span className="gb-menu-sub">Riff · Cover · Lyria</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('stage')}>
                  <span>AI Jam Stage (53 Styles)</span><span className="gb-menu-sub">Prompt · Roles</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('reference')} data-testid="gb-open-reference">
                  <span>Reference track</span><span className="gb-menu-sub">Compare · YouTube</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('vibe')}>
                  <span>Match a Song's Vibe</span><span className="gb-menu-sub">Auto-groove</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('practice')}>
                  <span>Chords & Scales Guide</span><span className="gb-menu-sub">Neck overlay</span>
                </button>
                <div className="gb-menu-div" />
                <button type="button" className="gb-menu-item" data-testid="gb-from-jam" onClick={() => { setOpenMenu(null); void import('../link/beatLinks').then(async m => { const r = await m.jamOntoBeat(beat); if (r) { setBeat(r.beat); setLocalMsg(`Jam's chords on the bass and chords lanes: ${r.label}. Undo takes it back.`) } else setLocalMsg('Make a progression in Jam → Play with a band first.') }) }}>
                  <span>← From Jam</span><span className="gb-menu-sub">Chords · key · tempo</span>
                </button>
                <button type="button" className="gb-menu-item" data-testid="gb-to-jam" onClick={() => { setOpenMenu(null); void import('../link/beatLinks').then(m => { m.beatToJam(beat); setLocalMsg(`Jam and Scales are now in ${beat.key} ${beat.minor ? 'minor' : 'major'} at ${beat.bpm} BPM.`) }) }}>
                  <span>→ Key & tempo to Jam, Scales</span><span className="gb-menu-sub">{beat.key} · {beat.bpm}</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => { setOpenMenu(null); importFromStrum() }}>
                  <span>← From Strum Machine</span><span className="gb-menu-sub">Import chart</span>
                </button>
              </div>
            )}
          </div>

          <div className="gb-menu-wrap">
            <button
              type="button"
              className={`gb-hw-btn${openMenu === 'fx' ? ' accent-on' : ''}`}
              onClick={() => setOpenMenu(m => (m === 'fx' ? null : 'fx'))}
              data-testid="gb-menu-fx"
            >
              FX & Export ▾
            </button>
            {openMenu === 'fx' && (
              <div className="gb-menu-pop" role="menu">
                <button type="button" className="gb-menu-item" onClick={() => openPopup('fxpad')}>
                  <span>XY Performance FX Pad</span><span className="gb-menu-sub">Stutter · Crush</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => { setOpenMenu(null); setSurface('tilt') }}>
                  <span>📱 Tilt Motion Control</span><span className="gb-menu-sub">{motion.active ? 'ON' : 'Gyro FX'}</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('mix')}>
                  <span>Track Mixer & Volumes</span><span className="gb-menu-sub">Backing Vol</span>
                </button>
                <div className="gb-menu-div" />
                <button type="button" className="gb-menu-item" onClick={() => openPopup('export')}>
                  <span>Export WAV & Saved Beats</span><span className="gb-menu-sub">Bounce · Save</span>
                </button>
                <button type="button" className="gb-menu-item" onClick={() => openPopup('settings')}>
                  <span>Settings & Quantize</span><span className="gb-menu-sub">{beat.bars} bars · Swing</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <DeckEditBar edit={edit} />
      {holdTip}

      {/* Status / Live Song Download Ribbon */}
      {(localMsg || statusMsg || recordedSongUrl || liveNoteHint) && (
        <div className="row" style={{ gap: 8, alignItems: 'center', justifyContent: 'space-between', padding: '0 4px', flexWrap: 'wrap' }}>
          <span className="small" style={{ color: '#94a3b8', fontSize: 11.5 }}>
            {localMsg || statusMsg || `Key: ${beat.key} ${scaleById(deck.scale).label}`}
          </span>
          <div className="row" style={{ gap: 6, alignItems: 'center' }}>
            {liveNoteHint && (
              <span className="small" style={{ color: '#7dd3fc', fontWeight: 700, fontSize: 11 }} data-testid="gb-live-hand-badge">
                🎸 {liveNoteHint}
              </span>
            )}
            {recordedSongUrl && (
              <a
                href={recordedSongUrl}
                download={`${(beat.name || 'kguitar-song').replace(/\s+/g, '-')}.webm`}
                className="gb-hw-btn accent-on"
                style={{ minHeight: 26, fontSize: 11, textDecoration: 'none' }}
              >
                ⬇ Download Song
              </a>
            )}
          </div>
        </div>
      )}

      {/* ── Main Tactile Body: Clip/Scene Matrix + Two-Thumb Play Surface ── */}
      <div className="gb-main">
        {/* Left / Top: 4-Lane x 8-Scene Clip Launcher Matrix */}
        <div className="gb-matrix-panel" data-testid="gb-clip-matrix">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.06em', color: '#94a3b8', textTransform: 'uppercase' }}>
              Clips & Scenes ({beat.bars} Bar{beat.bars > 1 ? 's' : ''})
            </span>
            <div className="gb-tabs" role="group" aria-label="Empty slot action">
              <button
                type="button"
                className={`gb-tab${emptyTapMode === 'fill' ? ' active' : ''}`}
                style={{ padding: '3px 7px', fontSize: 10.5 }}
                onClick={() => setEmptyTapMode('fill')}
              >
                ✨ Tap Empty = AI Fill
              </button>
              <button
                type="button"
                className={`gb-tab${emptyTapMode === 'arm' ? ' active' : ''}`}
                style={{ padding: '3px 7px', fontSize: 10.5 }}
                onClick={() => setEmptyTapMode('arm')}
              >
                ● Arm Blank
              </button>
            </div>
          </div>

          {/* 4 Lane Headers */}
          <div className="gb-lane-headers">
            {GROOVE_LANES.map(lane => {
              const muted = isLaneMuted(lane.id)
              return (
                <div
                  key={lane.id}
                  role="button"
                  tabIndex={0}
                  className={`gb-lane-hdr${deck.activeLane === lane.id ? ' active' : ''}`}
                  style={{ '--lane-color': lane.color } as React.CSSProperties}
                  onClick={() => setDeck(d => ({ ...d, activeLane: lane.id }))}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setDeck(d => ({ ...d, activeLane: lane.id })) }}
                  data-testid={`gb-lane-${lane.id}`}
                >
                  <span>{lane.label}</span>
                  <button
                    type="button"
                    className={`gb-lane-mute${muted ? ' muted' : ''}`}
                    onClick={e => toggleLaneMute(lane.id, e)}
                    aria-label={`Mute ${lane.label}`}
                  >
                    {muted ? 'MUTED' : 'M'}
                  </button>
                </div>
              )
            })}
            <div className="gb-lane-hdr" style={{ cursor: 'default', opacity: 0.75 }}>
              <span>SCENE</span>
            </div>
          </div>

          {/* 8 Scene Rows */}
          <div className="gb-scenes-scroll">
            {SCENE_LABELS.map((sceneName, sIdx) => (
              <div key={sceneName} className="gb-scene-row">
                {GROOVE_LANES.map(lane => {
                  const clip = deck.clips[lane.id][sIdx]
                  const isPlayingClip = deck.playingClip[lane.id] === sIdx
                  return (
                    <button
                      key={`${lane.id}-${sIdx}`}
                      type="button"
                      className={`gb-clip-slot${clip ? ' filled' : ''}${isPlayingClip ? ' playing' : ''}`}
                      style={{ '--lane-color': lane.color } as React.CSSProperties}
                      onClick={() => handleClipClick(lane.id, sIdx)}
                      data-testid={`gb-clip-${lane.id}-${sIdx}`}
                      title={clip ? `${clip.name} — tap to ${isPlayingClip ? 'stop' : 'launch'}` : `Empty ${lane.label} slot — tap to ${emptyTapMode === 'fill' ? 'AI Fill' : 'arm'}`}
                    >
                      {clip ? (
                        <>
                          <span className="gb-clip-dot" />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{clip.name}</span>
                        </>
                      ) : (
                        <span style={{ opacity: 0.45 }}>{emptyTapMode === 'fill' ? '+ ✨' : '+'}</span>
                      )}
                    </button>
                  )
                })}
                <button
                  type="button"
                  className={`gb-scene-launch${deck.activeScene === sIdx ? ' active' : ''}`}
                  onClick={() => handleLaunchScene(sIdx)}
                  data-testid={`gb-scene-${sIdx}`}
                  title={`Launch full ${sceneName} scene`}
                >
                  ▶ {sceneName}
                </button>
              </div>
            ))}
          </div>

          {/* 5th Lane Strip: Beat-Locked Guitar Looper */}
          <div className="gb-guitar-strip" data-testid="gb-guitar-strip">
            <div className="row" style={{ gap: 6, alignItems: 'center' }}>
              <span style={{ color: '#fb7185', fontWeight: 800 }}>🎸 Guitar Loop</span>
              <span style={{ color: '#cbd5e1', fontSize: 11 }}>
                {guitarLoopCount ? `${guitarLoopCount} loop${guitarLoopCount > 1 ? 's' : ''} locked` : 'Tap to overdub live guitar'}
              </span>
            </div>
            <div className="row" style={{ gap: 5 }}>
              <button
                type="button"
                className={`gb-hw-btn${st.rec ? ' rec-on' : ''}`}
                style={{ minHeight: 26, fontSize: 11, padding: '0 8px' }}
                data-testid="gb-guitar-loop"
                onClick={() => void st.press()}
              >
                {st.rec ? '■ Loop' : '● Loop'}
              </button>
              <button
                type="button"
                className="gb-hw-btn"
                style={{ minHeight: 26, fontSize: 11, padding: '0 8px' }}
                data-testid="gb-guitar-4track"
                onClick={() => openPopup('looper')}
              >
                4-Track
              </button>
            </div>
          </div>
        </div>

        {/* Right / Bottom: Two-Thumb Play Surface */}
        <div className="gb-play-panel" style={{ '--lane-color': activeLaneDef.color } as React.CSSProperties}>
          <div className="gb-surface-bar">
            <div className="gb-tabs" role="tablist" aria-label="Play surface mode">
              {([
                ['pads', 'Pads'],
                ['grid', 'Grid'],
                ['tweak', 'Tweak'],
                ['tilt', motion.active ? '📱 Tilt ON' : 'Tilt FX'],
              ] as [SurfaceTab, string][]).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={surface === id}
                  className={`gb-tab${surface === id ? ' active' : ''}`}
                  onClick={() => setSurface(id)}
                  data-testid={`gb-tab-${id}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Active Lane Kit / Instrument Picker */}
            <div className="row" style={{ gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                className="gb-hw-btn"
                style={{ minHeight: 30, fontSize: 11.5, padding: '0 8px', maxWidth: 165 }}
                value={activeLaneInst}
                aria-label="Lane sound"
                data-testid="gb-sound-select"
                onChange={e => changeLaneInstrument(e.target.value)}
              >
                {deck.activeLane === 'drums'
                  ? KITS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)
                  : groupedInstrs.map(g => (
                    <optgroup key={g.group} label={g.group}>
                      {g.items.map(it => <option key={it.id} value={it.id}>{it.label}</option>)}
                    </optgroup>
                  ))}
              </select>

              {deck.activeLane !== 'drums' && surface === 'pads' && (
                <>
                  <select
                    className="gb-hw-btn"
                    style={{ minHeight: 30, fontSize: 11, padding: '0 6px' }}
                    value={arpMode}
                    aria-label="Arpeggiator mode"
                    data-testid="gb-arp-select"
                    onChange={e => setArpMode(e.target.value as ArpMode)}
                  >
                    {ARP_MODES.map(a => <option key={a.id} value={a.id}>Arp: {a.label}</option>)}
                  </select>
                  {arpMode !== 'off' && (
                    <select
                      className="gb-hw-btn"
                      style={{ minHeight: 30, fontSize: 11, padding: '0 6px' }}
                      value={arpRate}
                      aria-label="Arpeggiator rate"
                      onChange={e => setArpRate(e.target.value as ArpRate)}
                    >
                      {ARP_RATES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
                    </select>
                  )}
                </>
              )}
            </div>
          </div>

          {/* ── TAB 1: TWO-THUMB GLOWING PADS ── */}
          {surface === 'pads' && (
            <>
              {deck.activeLane === 'drums' && (
                <div className="gb-pad-grid" data-testid="gb-drum-pads">
                  {drumVoices.map(v => (
                    <button
                      key={v}
                      type="button"
                      className={`gb-pad${litPads.has(`d:${v}`) ? ' lit' : ''}${edit.selected.has(v) ? ' sel' : ''}`}
                      aria-pressed={edit.tool === 'select' ? edit.selected.has(v) : undefined}
                      data-voice={v}
                      style={{ '--pad-color': '#22d3ee' } as React.CSSProperties}
                      onPointerDown={e => handleDrumDown(v, e)}
                    >
                      <span>{voiceLabel(v)}</span>
                    </button>
                  ))}
                </div>
              )}

              {deck.activeLane === 'chords' && (
                <>
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="small" style={{ color: '#94a3b8', fontSize: 11 }}>
                      Chords in <b>{beat.key} {scaleById(deck.scale).label}</b> · syncs 3D Hand live
                    </span>
                    <div className="row" style={{ gap: 4 }}>
                      <button
                        type="button"
                        className={`gb-hw-btn${chordSevenths ? ' accent-on' : ''}`}
                        style={{ minHeight: 26, fontSize: 11, padding: '0 8px' }}
                        onClick={() => setChordSevenths(s => !s)}
                      >
                        7ths {chordSevenths ? 'ON' : 'OFF'}
                      </button>
                      <button type="button" className="gb-hw-btn" style={{ minHeight: 26, fontSize: 11, padding: '0 7px' }} onClick={() => setOctaveShift(o => Math.max(-1, o - 1))}>Oct −</button>
                      <button type="button" className="gb-hw-btn" style={{ minHeight: 26, fontSize: 11, padding: '0 7px' }} onClick={() => setOctaveShift(o => Math.min(1, o + 1))}>Oct +</button>
                    </div>
                  </div>
                  <div className="gb-pad-grid" data-testid="gb-chord-pads">
                    {chordPads.map(pad => (
                      <button
                        key={pad.index}
                        type="button"
                        className={`gb-pad${pad.isTonic ? ' root' : ''}${litPads.has(`c:${pad.index}`) ? ' lit' : ''}`}
                        style={{ '--pad-color': '#a78bfa', minHeight: 68 } as React.CSSProperties}
                        onPointerDown={e => handleChordPadDown(pad, e)}
                        onPointerUp={() => handlePadUp(`c:${pad.index}`)}
                        onPointerCancel={() => handlePadUp(`c:${pad.index}`)}
                        onPointerLeave={() => handlePadUp(`c:${pad.index}`)}
                        data-testid={`gb-chord-pad-${pad.index}`}
                      >
                        <span style={{ fontSize: 15 }}>{pad.symbol}</span>
                        <span className="gb-pad-sub">{pad.roman}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {(deck.activeLane === 'bass' || deck.activeLane === 'lead') && (
                <>
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="small" style={{ color: '#94a3b8', fontSize: 11 }}>
                      Scale-locked: <b>{beat.key} {scaleById(deck.scale).label}</b> · zero wrong notes
                    </span>
                    <div className="row" style={{ gap: 4 }}>
                      <button type="button" className="gb-hw-btn" style={{ minHeight: 26, fontSize: 11, padding: '0 7px' }} onClick={() => setOctaveShift(o => Math.max(-2, o - 1))}>Oct −</button>
                      <button type="button" className="gb-hw-btn" style={{ minHeight: 26, fontSize: 11, padding: '0 7px' }} onClick={() => setOctaveShift(o => Math.min(2, o + 1))}>Oct +</button>
                    </div>
                  </div>
                  <div className="gb-pad-grid" data-testid="gb-scale-pads">
                    {scalePads.map(pad => (
                      <button
                        key={pad.index}
                        type="button"
                        className={`gb-pad${pad.isRoot ? ' root' : pad.isFifth ? ' fifth' : ''}${litPads.has(`s:${pad.index}`) ? ' lit' : ''}`}
                        style={{ '--pad-color': activeLaneDef.color, minHeight: 50 } as React.CSSProperties}
                        onPointerDown={e => handleScalePadDown(pad.index, pad.midi, pad.note, e)}
                        onPointerUp={() => handlePadUp(`s:${pad.index}`)}
                        onPointerCancel={() => handlePadUp(`s:${pad.index}`)}
                        onPointerLeave={() => handlePadUp(`s:${pad.index}`)}
                        data-testid={`gb-scale-pad-${pad.index}`}
                      >
                        <span>{pad.note}</span>
                        <span className="gb-pad-sub">{pad.isRoot ? 'ROOT' : `deg ${pad.degree}`}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {/* ── TAB 2: QUICK 16-STEP CLIP GRID ── */}
          {surface === 'grid' && (
            <div className="stack" style={{ gap: 8 }} data-testid="gb-quick-grid">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="small" style={{ color: '#cbd5e1', fontWeight: 700 }}>
                  {activeLaneDef.label} · 16-Step Quick Grid
                </span>
                <div className="row" style={{ gap: 5 }}>
                  <button
                    type="button"
                    className="gb-hw-btn"
                    style={{ minHeight: 26, fontSize: 11 }}
                    onClick={() => handleClipClick(deck.activeLane, deck.activeScene)}
                  >
                    ✨ Auto-Fill
                  </button>
                  <button
                    type="button"
                    className="gb-hw-btn"
                    style={{ minHeight: 26, fontSize: 11 }}
                    onClick={() => openPopup(deck.activeLane === 'drums' ? 'steps' : 'roll')}
                  >
                    Open Full Editor ↗
                  </button>
                </div>
              </div>
              {(beat.time && beat.time !== '4/4') && <p className="small" style={{ margin: 0, color: '#fbbf24' }}>This beat is in {beat.time}: use Studio ▾ → Step Sequencer Grid to edit it.</p>}
              {!(beat.time && beat.time !== '4/4') && [0, 8].map(offset => (
                <div key={offset} className="gb-step-row">
                  {Array.from({ length: 8 }, (_, i) => {
                    const idx = offset + i
                    const on = quickStepActive(idx)
                    const now = curStep >= 0 && curStep % STEPS_PER_BAR === idx
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={`gb-step-cell${idx % 4 === 0 ? ' beat-start' : ''}${on ? ' on' : ''}${now ? ' now' : ''}`}
                        onClick={() => toggleQuickStep(idx)}
                        aria-label={`Step ${idx + 1}`}
                      />
                    )
                  })}
                </div>
              ))}
              <p className="small" style={{ margin: 0, color: '#94a3b8', fontSize: 11 }}>
                Tap squares to add/remove steps on bar 1, or open the floating Step Grid (hold a box there for quick repeats and the chance it plays) / Piano Roll for multi-bar notes.
              </p>
            </div>
          )}

          {/* ── TAB 3: TACTILE SYNTH & FILTER TWEAK ── */}
          {surface === 'tweak' && (
            <div className="gb-tweak-grid" data-testid="gb-tweak-panel">
              <label className="gb-knob-card">
                <div className="gb-knob-top">
                  <span>Filter Cutoff</span>
                  <span className="gb-knob-val">{activeTone.cutoff >= 1000 ? `${(activeTone.cutoff / 1000).toFixed(1)}k` : `${Math.round(activeTone.cutoff)}Hz`}</span>
                </div>
                <input
                  type="range" min={180} max={18000} step={60}
                  value={activeTone.cutoff}
                  onChange={e => updateTone({ cutoff: Number(e.target.value) })}
                />
              </label>

              <label className="gb-knob-card">
                <div className="gb-knob-top">
                  <span>Resonance (Q)</span>
                  <span className="gb-knob-val">{activeTone.res.toFixed(1)}</span>
                </div>
                <input
                  type="range" min={0.5} max={14} step={0.2}
                  value={activeTone.res}
                  onChange={e => updateTone({ res: Number(e.target.value) })}
                />
              </label>

              <label className="gb-knob-card">
                <div className="gb-knob-top">
                  <span>Tempo Delay</span>
                  <span className="gb-knob-val">{Math.round(activeTone.delay * 100)}%</span>
                </div>
                <input
                  type="range" min={0} max={0.85} step={0.02}
                  value={activeTone.delay}
                  onChange={e => updateTone({ delay: Number(e.target.value) })}
                />
              </label>

              <label className="gb-knob-card">
                <div className="gb-knob-top">
                  <span>Reverb Space</span>
                  <span className="gb-knob-val">{Math.round(activeTone.space * 100)}%</span>
                </div>
                <input
                  type="range" min={0} max={0.9} step={0.02}
                  value={activeTone.space}
                  onChange={e => updateTone({ space: Number(e.target.value) })}
                />
              </label>

              <label className="gb-knob-card">
                <div className="gb-knob-top">
                  <span>Punch / Vel</span>
                  <span className="gb-knob-val">{Math.round(activeTone.punch * 100)}%</span>
                </div>
                <input
                  type="range" min={0.4} max={1.35} step={0.05}
                  value={activeTone.punch}
                  onChange={e => updateTone({ punch: Number(e.target.value) })}
                />
              </label>

              <label className="gb-knob-card">
                <div className="gb-knob-top">
                  <span>Swing Feel</span>
                  <span className="gb-knob-val">{Math.round((beat.swing / 0.33) * 100)}%</span>
                </div>
                <input
                  type="range" min={0} max={0.33} step={0.01}
                  value={beat.swing}
                  onChange={e => setBeat(b => ({ ...b, swing: Number(e.target.value) }))}
                />
              </label>
            </div>
          )}

          {/* ── TAB 4: PHONE TILT MOTION CONTROL + XY FX PAD ── */}
          {surface === 'tilt' && (
            <div className="stack" style={{ gap: 8 }} data-testid="gb-tilt-panel">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <div className="row" style={{ gap: 5 }}>
                  <button
                    type="button"
                    className={`gb-hw-btn${motion.active ? ' accent-on' : ''}`}
                    onClick={() => void motion.toggle()}
                    data-testid="gb-tilt-toggle"
                  >
                    📱 {motion.active ? 'Tilt FX: ON' : 'Enable Tilt FX'}
                  </button>
                  {motion.active && (
                    <button type="button" className="gb-hw-btn" onClick={motion.recenter}>
                      ◎ Recenter
                    </button>
                  )}
                </div>
                <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                  {FX.filter(f => f.id !== 'stutter' && f.id !== 'tapestop').map(f => (
                    <button
                      key={f.id}
                      type="button"
                      className={`gb-hw-btn${motion.target === f.id ? ' accent-on' : ''}`}
                      style={{ minHeight: 26, fontSize: 11, padding: '0 8px' }}
                      onClick={() => motion.setTarget(f.id as FxKind)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="gb-tilt-pad"
                onPointerDown={e => {
                  e.preventDefault()
                  try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* noop */ }
                  const r = e.currentTarget.getBoundingClientRect()
                  motion.setManual((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, true)
                }}
                onPointerMove={e => {
                  if (e.buttons === 0) return
                  const r = e.currentTarget.getBoundingClientRect()
                  motion.setManual((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, true)
                }}
                onPointerUp={() => motion.setManual(0.5, 0.5, false)}
                onPointerCancel={() => motion.setManual(0.5, 0.5, false)}
              >
                <div
                  className="gb-tilt-ball"
                  style={{ left: `${motion.pos.x * 100}%`, top: `${(1 - motion.pos.y) * 100}%` }}
                />
                <span style={{ position: 'absolute', left: 10, bottom: 8, fontSize: 10.5, color: '#94a3b8' }}>
                  {motion.status || 'Drag thumb here OR enable 📱 Tilt FX to sculpt sound by moving your phone'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Floating Tool Window (opened cleanly from top dropdown menus) ── */}
      {toolPopup && (
        // a floating window like every other one in the app (owner 2026-11-29): drag to move, corner to resize,
        // opacity and size on its bar, – to shrink; Done / × closes it
        <FloatCard
          key={toolPopup}
          id={`gbtool-${toolPopup}`}
          where="studio"
          title={TOOL_TITLES[toolPopup]}
          bubble={TOOL_TITLES[toolPopup]}
          icon="drum"
          width={560}
          minW={280}
          openNarrow
          wide
          testId="gb-tool-modal"
          onHide={() => setToolPopup(null)}
          headerExtra={
            <button type="button" className="fc-btn" onClick={() => setToolPopup(null)} data-testid="gb-tool-close" aria-label="Done">Done</button>
          }
        >
          <div className="gb-tool-body gb-tool-dark" role="dialog" aria-label={TOOL_TITLES[toolPopup]}>
            {toolPopup === 'song'
              ? <SongTimeline t={t} beat={beat} setBeat={setBeat} deck={deck} setDeck={setDeck} play={play} stop={stop} />
              : renderToolPopup(toolPopup, () => setToolPopup(null))}
          </div>
        </FloatCard>
      )}
    </div>
  )
}
