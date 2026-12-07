// Sleek translucent floating HUD rendered inside Android's OverlayService WebView (?overlay=1)
// so KGuitar floats right on top of Songsterr, YouTube, Spotify, or any other app!
// Features:
// - Live Ear: listens to Songsterr/YouTube/Spotify audio → live Chord, Key, Best Solo Scale & Chord Trail
// - 5-Layer Fretboard (with Capo) locked to live chord/key
// - Mini Harmonic GPS Circle of Fifths lighting up the chord trail
// - Live Pro Licks transposed to the song's key/chord
// - Tools: Quick Tuner, Chord Lookup (+ Strum), Tap Tempo + Soft Drone, Sticky Note, Streak Logger,
//   and 1-tap Scan Riff / Match Song Vibe / Send to Jam launchers!
import { useEffect, useMemo, useRef, useState } from 'react'
import { PitchDetector } from 'pitchy'
import { LayerNeck } from '../components/LayerNeck'
import { MasterAtlasPanel } from '../atlas/MasterAtlasPanel'
import { CircleOfFifths } from '../components/CircleOfFifths'
import { ChordDiagram } from '../components/ChordDiagram'
import { FingerNeck } from '../components/FingerBox'
import type { CameraPreset } from '../components/Hand3DView'
import { allChordVersions, NECK_ZONES, pickVersionForZone, type NeckZone } from '../theory/chordVersions'
import { voicingToLiveHand } from '../hand/voicingHand'
import { mapMidisToGuitarLiveHand } from '../hand/liveAudioHand'
import { LicksCardBody } from '../float/CreativeCards'
import { Ico } from '../components/Icon'
import { stringName, useInstrument } from '../instrument'
import { usePracticeTimer } from '../learn/progress'
import { audio } from '../audio/engine'
import { openInput, type OpenedInput } from '../audio/input'
import { addGuitarChordChroma } from '../audio/chroma'
import { ChordSegmenter, chordName, matchChords } from '../audio/chordFinder'
import { Drone } from '../audio/drone'
import { activeSound, strum } from '../audio/pluck'
import { parseSymbol } from '../theory/chords'
import { shapesFor } from '../theory/shapes'
import { KEYS, SHARPS, FLATS, keyPrefersFlats, pc } from '../theory/notes'
import { detectKey } from '../tabs/keyDetect'
import {
  addSystemBubble,
  appendChordTrail,
  broadcastOverlayState,
  computeDbSpectrum,
  decodeInt16PcmBase64,
  formatTrailForJam,
  guessBestScale,
  isNativeOverlayWebView,
  loadSharedOverlayState,
  nativeBridge,
  overlayInitialTab,
  overlayWindowId,
  pushOverlayChordLabel,
  subscribeOverlayState,
  type TrailChord,
} from './bridge'
import { scaleBoxesToHandGroups } from './handGuideHelper'
import { toGray, type Gray } from '../scan/image'
import { usePedals } from '../controls/pedals'
import {
  DEMO_CAPO_TAB,
  OVERLAY_INSTRUMENTS,
  OVERLAY_TUNINGS,
  RollingPcmRing,
  detectCapoFromTabAndAudio,
  detectPolyphonicGuitarMidis,
  getOverlayInstrument,
  getOverlayTuning,
  guitarMatchesTabStep,
  matchAudioToTabStep,
  parseMlDigitsJson,
  stepsToOverlayLiveHand,
  type OverlayHandSize,
  type OverlayTabStep,
  type OverlayThemeId,
} from './tabVision'
import { TabEyeDeck } from './TabEyeDeck'
import { TabEyeTracker, type MaskRect, type TrackerStatus } from './tabTracker'
import { readWithTrained } from './trainedReader'
import { trainedRun } from './trainedModel'

/** `[[x0,y0,x1,y1],…]` from the native side: where KGuitar's own windows were painted out of the snapshot. */
function parseMasksJson(raw?: string): MaskRect[] {
  if (!raw || raw.length < 4) return []
  try {
    const arr = JSON.parse(raw) as unknown
    if (!Array.isArray(arr)) return []
    return arr
      .filter((r): r is number[] => Array.isArray(r) && r.length >= 4 && r.every(v => Number.isFinite(Number(v))))
      .map(r => ({ x0: Number(r[0]), y0: Number(r[1]), x1: Number(r[2]), y1: Number(r[3]) }))
  } catch {
    return []
  }
}

/** Tab Eye's status in plain words */
function describeEye(st: TrackerStatus, hasAim: boolean): string {
  const aim = hasAim ? 'Aim Box · ' : ''
  if (st.covered) return 'A KGuitar window is over the tab: drag it off the Aim Box'
  switch (st.mode) {
    case 'paused': return 'Video paused: the hand holds still'
    case 'line': return `${aim}Locked · ${st.notes} notes · moving line`
    case 'scroll-line': return `${aim}Locked · ${st.notes} notes · scrolling tab`
    case 'glow': return `${aim}Locked · ${st.notes} notes · glowing note`
    case 'bar': return `${aim}Locked · ${st.notes} notes · yellow bar`
    case 'still': return `${aim}Tab read (${st.notes} notes): waiting for it to move`
    default:
      if (st.lines.length >= 4) return `${aim}Found the tab lines, reading the numbers…`
      return hasAim ? 'Looking for the 6 tab lines in the Aim Box…' : 'Looking for 6-line tab on screen… (tip: try the Aim Box)'
  }
}

type HudTab = 'neck' | 'hand' | 'circle' | 'licks' | 'tools'
const VALID_TABS: HudTab[] = ['neck', 'hand', 'circle', 'licks', 'tools']
const QUALS = ['', 'm', '7', 'm7', 'maj7'] as const
const THEME_BG: Record<OverlayThemeId, { bg: string; fg?: string }> = {
  glass: { bg: '' },
  wood: { bg: 'linear-gradient(160deg, rgba(46,28,16,0.96), rgba(24,14,9,0.96))' },
  neon: { bg: 'linear-gradient(160deg, rgba(10,12,34,0.96), rgba(26,7,48,0.96))' },
  bright: { bg: 'linear-gradient(160deg, rgba(242,245,250,0.97), rgba(226,232,240,0.97))', fg: '#0f172a' },
}

const hudDrone = new Drone()

function noteFromFreq(freq: number): { name: string; midi: number; cents: number } | null {
  if (!freq || freq < 65 || freq > 1350) return null
  const midiFloat = 69 + 12 * Math.log2(freq / 440)
  const midi = Math.round(midiFloat)
  const cents = Math.round((midiFloat - midi) * 100)
  const name = SHARPS[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1)
  return { name, midi, cents }
}

export function OverlayHud() {
  const inst = useInstrument()
  const isNative = isNativeOverlayWebView()
  const bridge = nativeBridge()
  const wid = useMemo(() => overlayWindowId(), [])

  // Practicing over Songsterr / YouTube automatically counts toward KGuitar's daily streak!
  usePracticeTimer('jam', true, true)

  const initialShared = useMemo(() => loadSharedOverlayState(), [])
  const [tab, setTab] = useState<HudTab>(() => {
    const t = overlayInitialTab() as HudTab
    return VALID_TABS.includes(t) ? t : 'neck'
  })
  const [root, setRoot] = useState(initialShared?.root ?? 'E')
  const [qual, setQual] = useState<string>(initialShared?.qual ?? 'm')
  const [keyRoot, setKeyRoot] = useState(initialShared?.keyRoot ?? 'G')
  const [keyMinor, setKeyMinor] = useState(initialShared?.keyMinor ?? false)
  const [capo, setCapo] = useState(initialShared?.capo ?? 0)
  const [instPresetId, setInstPresetId] = useState<'guitar6' | 'guitar7' | 'bass4' | 'uke4'>('guitar6')
  const [tuningId, setTuningId] = useState<string>('std')
  const [leftHanded, setLeftHanded] = useState(false)
  const [handSize, setHandSize] = useState<OverlayHandSize>('med')
  const [altFingerIdx, setAltFingerIdx] = useState(0)
  const [theme, setTheme] = useState<OverlayThemeId>('glass')
  const [detectedCapo, setDetectedCapo] = useState<number | null>(null)
  const [pedalAction, setPedalAction] = useState<{ seq: number; kind: 'toggle' | 'prev' | 'next' | 'restart' } | null>(null)
  const [trail, setTrail] = useState<TrailChord[]>(
    initialShared?.trail?.length ? initialShared.trail : [{ symbol: 'Em', root: 'E', minor: true, at: 1 }],
  )

  // Standalone Floating Hand Pro controls (Live Tab Eye | Chords | Polyphonic Riff | 5 Solo Scale boxes)
  const [handMode, setHandMode] = useState<'tab' | 'chord' | 'riff' | 'scale'>('tab')
  const [neckMode, setNeckMode] = useState<'layers' | 'atlas'>('layers')
  const [neckZone, setNeckZone] = useState<NeckZone>('any')
  const [pickedVerId, setPickedVerId] = useState<string | null>(null)
  const [anchorFret, setAnchorFret] = useState<number | null>(null)
  const [camPreset, setCamPreset] = useState<CameraPreset>('default')
  const [boxIdx, setBoxIdx] = useState(0)
  const [liveMidis, setLiveMidis] = useState<number[]>([])

  // Live On-Screen Tab Vision + Grab & Loop state (100% self-contained!)
  const [tabVisionOn, setTabVisionOn] = useState(false)
  const [aimBoxLocked, setAimBoxLocked] = useState(false)
  const [visionStatus, setVisionStatus] = useState('')
  const [tabSteps, setTabSteps] = useState<OverlayTabStep[]>([])
  const [tabStepIdx, setTabStepIdx] = useState(0)
  const [tabFrozen, setTabFrozen] = useState(false)
  const [waitForMe, setWaitForMe] = useState(false)

  // HUD appearance & collapsible menu controls
  const [hudOpacity, setHudOpacity] = useState(0.95)
  const [hudZoom, setHudZoom] = useState(1)
  const [showAppear, setShowAppear] = useState(false)
  const [menuHidden, setMenuHidden] = useState(false)
  const [chordDrawer, setChordDrawer] = useState(false)

  // Live Ear state (App Audio internal capture OR Microphone for Songsterr / YouTube / Spotify)
  const [listening, setListening] = useState(false)
  const [audioSource, setAudioSource] = useState<'mic' | 'app'>('mic')
  const [earErr, setEarErr] = useState('')
  const [liveConfidence, setLiveConfidence] = useState(0)
  const [tunerRead, setTunerRead] = useState<{ name: string; midi: number; cents: number } | null>(null)
  const inputRef = useRef<OpenedInput | null>(null)
  const rafRef = useRef<number>(0)
  const segRef = useRef<ChordSegmenter | null>(null)
  const keyHistRef = useRef<number[]>(new Array<number>(12).fill(0))
  const keySamplesRef = useRef(0)
  const startTimeRef = useRef(0)
  const pcmRingRef = useRef<RollingPcmRing>(new RollingPcmRing(25, 16000))
  // Tab Eye (from Fretly): the tab memory + clock, the newest snapshot for the trained reader, and a readout
  const eyeRef = useRef<TabEyeTracker>(new TabEyeTracker({ strings: 6 }))
  const eyeFedRef = useRef(false)
  const latestFrameRef = useRef<{ gray: Gray; t: number; masks: MaskRect[]; used: boolean } | null>(null)
  const trainedOffRef = useRef(false)
  const eyeStatsRef = useRef({ frames: 0, reads: 0, readOk: 0, readEmpty: 0, readMs: 0, reader: '', lastOk: 0, lastFrameAt: 0 })
  const resetEyeRef = useRef<() => void>(() => {})
  const [eyeStats, setEyeStats] = useState('')
  const decodeCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const decodeBusyRef = useRef(false)
  const lastHadPlayheadRef = useRef(false)
  const waitCooldownRef = useRef(0)
  const capoVotesRef = useRef<{ val: number; count: number }>({ val: -1, count: 0 })
  const dismissedCapoRef = useRef<number>(-1)
  const pedalSeqRef = useRef(1)

  const activeTuningMidis = useMemo(
    () => (instPresetId === 'guitar6' ? getOverlayTuning(tuningId).midis : getOverlayInstrument(instPresetId).midis),
    [instPresetId, tuningId],
  )

  const keyRootRef = useRef(keyRoot)
  const keyMinorRef = useRef(keyMinor)
  const capoRef = useRef(capo)
  const tuningMidisRef = useRef(activeTuningMidis)
  const tabStepsRef = useRef(tabSteps)
  const tabStepIdxRef = useRef(tabStepIdx)
  const tabFrozenRef = useRef(tabFrozen)
  const tabVisionOnRef = useRef(tabVisionOn)
  const waitForMeRef = useRef(waitForMe)
  keyRootRef.current = keyRoot
  keyMinorRef.current = keyMinor
  capoRef.current = capo
  tuningMidisRef.current = activeTuningMidis
  tabStepsRef.current = tabSteps
  tabStepIdxRef.current = tabStepIdx
  tabFrozenRef.current = tabFrozen
  tabVisionOnRef.current = tabVisionOn
  waitForMeRef.current = waitForMe

  // Hands-free Bluetooth Footswitch (M-Vave Chocolate / Page-Turner) right inside the Floating Hand widget!
  usePedals({
    startStop: () => setPedalAction({ seq: pedalSeqRef.current++, kind: 'toggle' }),
    record: () => setPedalAction({ seq: pedalSeqRef.current++, kind: 'toggle' }),
    restart: () => {
      if (tabFrozenRef.current) setPedalAction({ seq: pedalSeqRef.current++, kind: 'restart' })
      else bridge?.toggleMediaPlayPause?.()
    },
    loopBar: () => setPedalAction({ seq: pedalSeqRef.current++, kind: 'prev' }),
    hearIt: () => setPedalAction({ seq: pedalSeqRef.current++, kind: 'next' }),
  })

  const supportsAppAudio = !!(isNative && bridge?.hasInternalAudio?.())
  const supportsTabVision = !!(isNative && bridge?.hasTabVision?.())

  // Tools: Chord Lookup, Tap Tempo, Drone, Sticky Note
  const [lookup, setLookup] = useState('Em7')
  const [droneOn, setDroneOn] = useState(false)
  const [bpm, setBpm] = useState(initialShared?.bpm ?? 100)
  const tapsRef = useRef<number[]>([])
  const [sticky, setSticky] = useState(() => {
    try { return localStorage.getItem('kg:sticky:overlay') ?? '' } catch { return '' }
  })

  // Prevent echo loops when applying state broadcast from another open bubble
  const applyingRemote = useRef(false)

  const activeSymbol = `${root}${qual}`
  const isChordMinor = qual === 'm' || qual === 'm7'
  const effectiveRootPc = (pc(root) - capo + 12) % 12
  const effectiveKeyPc = (pc(keyRoot) - capo + 12) % 12
  const effectiveRootName = (keyPrefersFlats(keyRoot, keyMinor) ? FLATS : SHARPS)[effectiveRootPc]
  const bestScale = useMemo(() => guessBestScale(keyRoot, keyMinor, activeSymbol), [keyRoot, keyMinor, activeSymbol])

  // Notify native drag bar & Edge Pill of current tab & chord
  useEffect(() => { bridge?.setTab?.(tab) }, [bridge, tab])
  useEffect(() => {
    pushOverlayChordLabel(`${activeSymbol} · Key ${keyRoot}${keyMinor ? 'm' : ''}${capo > 0 ? ` · C${capo}` : ''}`)
  }, [activeSymbol, keyRoot, keyMinor, capo])

  // Broadcast state changes to all other open overlay bubbles (so 1 Live Ear drives ALL open bubbles!)
  useEffect(() => {
    if (applyingRemote.current) { applyingRemote.current = false; return }
    broadcastOverlayState({ root, qual, keyRoot, keyMinor, capo, bpm, trail, fromWid: wid, at: Date.now() })
  }, [root, qual, keyRoot, keyMinor, capo, bpm, trail, wid])

  // Subscribe to updates from sibling overlay bubbles
  useEffect(() => subscribeOverlayState(wid, s => {
    applyingRemote.current = true
    setRoot(s.root)
    setQual(s.qual)
    setKeyRoot(s.keyRoot)
    setKeyMinor(s.keyMinor)
    setCapo(s.capo)
    setBpm(s.bpm)
    if (s.trail?.length) setTrail(s.trail)
  }), [wid])

  // Reset manual version pick when chord changes
  useEffect(() => { setPickedVerId(null) }, [effectiveRootName, qual])

  // Shared live-audio frame processor (works identically for Microphone AND Android AudioPlaybackCapture!)
  const processAudioFrame = (timeBuf: Float32Array, freqBuf: Float32Array, sampleRate: number, binHz: number, detector: ReturnType<typeof PitchDetector.forFloat32Array>) => {
    let sumSq = 0
    for (let i = 0; i < timeBuf.length; i++) sumSq += timeBuf[i] * timeBuf[i]
    const rms = Math.sqrt(sumSq / timeBuf.length)

    const curTuning = tuningMidisRef.current
    const curCapo = capoRef.current
    const minMidi = (curTuning[0] ?? 40) + curCapo
    const maxMidi = (curTuning[curTuning.length - 1] ?? 64) + curCapo + 20

    // 1. Polyphonic capo-aware guitar note detector (handles fingerstyle, arpeggios & double-stops!)
    let detectedMidis: number[] = []
    if (rms > 0.006) {
      const poly = detectPolyphonicGuitarMidis(freqBuf, binHz, minMidi, maxMidi, 4)
      if (poly.length) detectedMidis = poly.map(p => p.midi)
    }

    // 2. High-precision single-note readout (Quick Tuner + monophonic backup)
    if (rms > 0.008) {
      const [freq, clarity] = detector.findPitch(timeBuf, sampleRate)
      if (clarity > 0.82) {
        const rd = noteFromFreq(freq)
        if (rd) {
          setTunerRead(rd)
          if (!detectedMidis.length && rd.midi >= minMidi - 1) detectedMidis = [rd.midi]
        }
      }
    }

    if (detectedMidis.length) {
      setLiveMidis(detectedMidis)

      // 2a. Auto-Capo cross-check: when Tab Eye has a live step AND audio hears shifted notes, suggest Capo!
      if (tabVisionOnRef.current && !tabFrozenRef.current && tabStepsRef.current.length) {
        const guess = detectCapoFromTabAndAudio(tabStepsRef.current[tabStepIdxRef.current], detectedMidis, curTuning)
        if (guess && guess.capo !== curCapo && guess.capo !== dismissedCapoRef.current && guess.confidence >= 0.65) {
          if (capoVotesRef.current.val === guess.capo) capoVotesRef.current.count++
          else capoVotesRef.current = { val: guess.capo, count: 1 }
          if (capoVotesRef.current.count >= 3) setDetectedCapo(guess.capo)
        }
      }

      // 2b. Optional Wait-for-Me step advance when practicing a grabbed tab with your real guitar!
      if (waitForMeRef.current && tabFrozenRef.current && tabStepsRef.current.length) {
        const now = performance.now()
        if (now - waitCooldownRef.current > 320) {
          const curStep = tabStepsRef.current[tabStepIdxRef.current]
          if (guitarMatchesTabStep(curStep, detectedMidis, curTuning, curCapo)) {
            waitCooldownRef.current = now
            setTabStepIdx(i => (i + 1) % Math.max(1, tabStepsRef.current.length))
          }
        }
      }
      // 2c. Audio-assisted advance on static YouTube tabs (when Tab Eye sees a tab with NO moving playhead!)
      else if (tabVisionOnRef.current && !tabFrozenRef.current && !lastHadPlayheadRef.current && tabStepsRef.current.length > 1) {
        const matched = matchAudioToTabStep(tabStepsRef.current, tabStepIdxRef.current, detectedMidis, curTuning, curCapo)
        if (matched !== null && matched !== tabStepIdxRef.current) setTabStepIdx(matched)
      }
    }

    // 3. Chroma + bass chroma chord detection (drives Chords 3D Hand, Fretboard, Circle & Licks!)
    if (rms > 0.005) {
      const chroma = new Array<number>(12).fill(0)
      const bass = new Array<number>(12).fill(0)
      addGuitarChordChroma(freqBuf, binHz, chroma, bass)
      const seg = (segRef.current ??= new ChordSegmenter(0.45, 0.30))
      const tSec = (performance.now() - startTimeRef.current) / 1000
      seg.push(tSec, chroma, bass, rms, false)
      const top = matchChords(chroma, bass)[0]
      if (top) setLiveConfidence(Math.round(Math.min(1, top.score) * 100))

      const lastSeg = seg.segments[seg.segments.length - 1]
      if (lastSeg && lastSeg.score > 0.58) {
        const flats = keyPrefersFlats(keyRootRef.current, keyMinorRef.current)
        const rName = (flats ? FLATS : SHARPS)[lastSeg.root]
        const sym = chordName(lastSeg, flats)
        const min = lastSeg.q === 'm' || lastSeg.q === 'm7'
        setRoot(rName)
        setQual(lastSeg.q)
        setTrail(tr => appendChordTrail(tr, sym, rName, min, 8))
        const hist = keyHistRef.current
        hist[lastSeg.root] += 1.5
        hist[(lastSeg.root + (min ? 3 : 4)) % 12] += 1
        hist[(lastSeg.root + 7) % 12] += 1
        keySamplesRef.current++
        if (keySamplesRef.current >= 3) {
          const bestKey = detectKey(hist)[0]
          if (bestKey) {
            setKeyRoot(bestKey.root)
            setKeyMinor(bestKey.minor)
          }
        }
      }
    }
  }

  // Subscribe to Android 10+ AudioPlaybackCapture PCM chunks + Live Screen Tab Vision frames from OverlayService
  const appDetRef = useRef<ReturnType<typeof PitchDetector.forFloat32Array> | null>(null)
  useEffect(() => {
    window.__kgInternalAudioPcm = (b64: string, sr: number) => {
      try {
        const pcm = decodeInt16PcmBase64(b64)
        if (pcm.length < 512) return
        // Quietly keep the last 25 seconds of clean YouTube audio for instant Grab & Loop!
        pcmRingRef.current.push(pcm)
        const fftSize = pcm.length >= 2048 ? 2048 : 1024
        const slice = pcm.length === fftSize ? pcm : pcm.subarray(0, fftSize)
        if (!appDetRef.current || appDetRef.current.inputLength !== fftSize) {
          appDetRef.current = PitchDetector.forFloat32Array(fftSize)
        }
        const dbSpec = computeDbSpectrum(slice, fftSize)
        processAudioFrame(slice, dbSpec, sr, sr / fftSize, appDetRef.current)
      } catch { /* ignore malformed chunk */ }
    }
    // (from Fretly) YouTube sends silence to app-audio capture: switch to the mic so the chords keep coming
    window.__kgInternalAudioSilent = () => {
      void toggleListen('mic').then(() => setEarErr('This app blocks its sound from being heard, so the mic is listening instead.'))
    }
    window.__kgInternalAudioState = (active: boolean, msg: string) => {
      if (active) {
        setListening(true)
        setAudioSource('app')
        setEarErr('')
      } else {
        setListening(false)
        if (msg) setEarErr(msg)
      }
    }
    window.__kgTabVisionState = (active: boolean, msg: string) => {
      setTabVisionOn(active)
      if (!active) resetEyeRef.current()
      if (msg) setVisionStatus(msg)
      else if (active) setVisionStatus('Watching screen for 6-line guitar tab…')
    }
    window.__kgAimBoxState = (active: boolean, label: string) => {
      setAimBoxLocked(active)
      if (label) setVisionStatus(label)
      resetEyeRef.current()
    }
    // Fretly's Tab Eye (owner 2026-12-06 "the best of both apps"): every snapshot is used for MOTION at once (scroll,
    // where "now" is); Android's own text reader sends its digits a moment later (__kgScreenTabDigits) and those
    // snapshots are READ into the tab memory (src/overlay/tabTracker.ts). The trained reader and the "now" ticker
    // are the effects below.
    type Pending = { b64: string; w: number; h: number; hasAim: boolean; masksJson?: string; capMs?: number; seq?: number; digitsPending?: boolean; mlDigitsJson?: string }
    let pending: Pending | null = null
    const waitingRead = new Map<number, { gray: Gray; t: number; hasAim: boolean; masks: MaskRect[] }>()
    const earlyDigits = new Map<number, string>()
    const afterUpdate = (hasAim: boolean) => {
      const st = eyeRef.current.getStatus()
      setVisionStatus(describeEye(st, hasAim))
    }
    const doRead = (seq: number, digitsJson: string) => {
      const c = waitingRead.get(seq)
      if (!c) return
      waitingRead.delete(seq)
      // the trained reader decides the notes: a fast read is only needed to find the staff the first time
      if (eyeRef.current.trainedRules && eyeRef.current.locked) return
      try {
        eyeRef.current.read(c.gray, parseMlDigitsJson(digitsJson), c.t, c.hasAim, c.masks)
        eyeFedRef.current = true
        afterUpdate(c.hasAim)
      } catch { /* a bad read is just skipped */ }
    }
    const processFrame = (f: Pending) => {
      decodeBusyRef.current = true
      const finish = () => {
        decodeBusyRef.current = false
        eyeStatsRef.current.frames++
        // tell the phone this snapshot is done: it sends the next one only now (no pile-up)
        try { window.KGOverlayBridge?.frameDone?.() } catch { /* older native side */ }
        const next = pending
        if (next) { pending = null; processFrame(next) }
      }
      const img = new Image()
      img.onerror = finish
      img.onload = () => {
        try {
          let cv = decodeCanvasRef.current
          if (!cv) { cv = document.createElement('canvas'); decodeCanvasRef.current = cv }
          const cw = img.naturalWidth || f.w
          const ch = img.naturalHeight || f.h
          if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch }
          const c2d = cv.getContext('2d', { willReadFrequently: true })
          if (!c2d) return
          c2d.drawImage(img, 0, 0, cw, ch)
          const gray = toGray(c2d.getImageData(0, 0, cw, ch).data, cw, ch)
          const masks = parseMasksJson(f.masksJson)
          const t = f.capMs && f.capMs > 0 ? f.capMs : Date.now()
          const eye = eyeRef.current
          latestFrameRef.current = { gray, t, masks, used: false }
          eyeStatsRef.current.lastFrameAt = Date.now()
          if (f.seq === undefined) {
            // older native side: one snapshot with its digits, read and used for motion at once
            eye.frame(gray, parseMlDigitsJson(f.mlDigitsJson), t, f.hasAim, masks)
            eyeFedRef.current = true
          } else {
            eye.see(gray, t, masks)
            if (f.digitsPending) {
              waitingRead.set(f.seq, { gray, t, hasAim: f.hasAim, masks })
              while (waitingRead.size > 6) waitingRead.delete(waitingRead.keys().next().value as number)
              const early = earlyDigits.get(f.seq)
              if (early !== undefined) { earlyDigits.delete(f.seq); doRead(f.seq, early) }
            }
            if (eye.locked) eyeFedRef.current = true
          }
          afterUpdate(f.hasAim)
        } catch {
          // ignore a bad snapshot
        } finally {
          finish()
        }
      }
      img.src = `data:${f.b64.startsWith('iVBOR') ? 'image/png' : 'image/jpeg'};base64,${f.b64}`
    }
    window.__kgScreenTabFrame = (b64Img, w, h, hasAim, mlDigitsJson, masksJson, capMs, seq, digitsPending) => {
      if (tabFrozenRef.current) { try { window.KGOverlayBridge?.frameDone?.() } catch { /* older native side */ } return }
      const f: Pending = { b64: b64Img, w, h, hasAim, mlDigitsJson, masksJson, capMs, seq, digitsPending }
      if (decodeBusyRef.current) {
        // still busy with the last one: keep only the newest, but never drop one whose digits are on the way
        if (!pending || !pending.digitsPending || f.digitsPending) pending = f
        return
      }
      processFrame(f)
    }
    window.__kgScreenTabDigits = (seq, digitsJson) => {
      if (waitingRead.has(seq)) doRead(seq, digitsJson)
      else {
        earlyDigits.set(seq, digitsJson)
        while (earlyDigits.size > 6) earlyDigits.delete(earlyDigits.keys().next().value as number)
      }
    }
    window.__kgScreenTabSame = capMs => {
      eyeRef.current.unchanged(capMs)
      if (eyeRef.current.getStatus().mode === 'paused') setVisionStatus('Video paused: the hand holds still')
    }
    window.__kgAimCovered = covered => {
      if (covered) setVisionStatus('A KGuitar window is over the tab: drag it off the Aim Box')
    }
    resetEyeRef.current = () => {
      pending = null
      waitingRead.clear()
      earlyDigits.clear()
      eyeRef.current.reset()
      eyeFedRef.current = false
      latestFrameRef.current = null
    }
    return () => {
      delete window.__kgInternalAudioPcm
      delete window.__kgInternalAudioState
      delete window.__kgInternalAudioSilent
      delete window.__kgTabVisionState
      delete window.__kgAimBoxState
      delete window.__kgScreenTabFrame
      delete window.__kgScreenTabDigits
      delete window.__kgScreenTabSame
      delete window.__kgAimCovered
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // a new string count = a new tab memory
  const eyeStrings = activeTuningMidis.length || 6
  useEffect(() => {
    eyeRef.current = new TabEyeTracker({ strings: eyeStrings, trainedRules: eyeRef.current.trainedRules && !trainedOffRef.current })
    eyeFedRef.current = false
  }, [eyeStrings])

  // The trained reader (tab_crnn, on the phone's own cores when it can): slow but very sure. Whenever it's free it reads
  // the newest snapshot, and its votes count three times in the tab memory, so the odd misread by the fast readers is outvoted.
  useEffect(() => {
    if (!tabVisionOn || !supportsTabVision) return
    let alive = true
    let busy = false
    const timer = window.setInterval(() => {
      if (busy || !alive || trainedOffRef.current || tabFrozenRef.current) return
      const f = latestFrameRef.current
      if (!f || f.used || !eyeRef.current.locked) return
      f.used = true
      busy = true
      void (async () => {
        try {
          const run = await trainedRun()
          const band = eyeRef.current.getStatus().bounds
          const t0 = performance.now()
          const r = await Promise.race([
            readWithTrained(f.gray, run, eyeStrings, band, eyeRef.current.needsRead()),
            new Promise<null>((_, no) => window.setTimeout(() => no(new Error('trained reader too slow')), 8000)),
          ])
          const st = eyeStatsRef.current
          st.reads++
          st.readMs = st.readMs ? st.readMs * 0.7 + (performance.now() - t0) * 0.3 : performance.now() - t0
          st.reader = (run as { native?: boolean }).native ? 'phone' : 'web'
          if (alive && r) {
            st.readOk++
            st.lastOk = Date.now()
            eyeRef.current.readSteps(r.steps, r.bounds, r.lines, f.t, f.masks, 3)
            if (!eyeRef.current.trainedRules) {
              // the trained reader is delivering: only notes it has confirmed reach the hand, Google's reader can rest
              eyeRef.current.trainedRules = true
              try { window.KGOverlayBridge?.setMlKit?.(false) } catch { /* older native side */ }
            }
          } else st.readEmpty++
        } catch {
          // the model couldn't load or run on this phone: the fast readers carry on alone
          trainedOffRef.current = true
          eyeRef.current.trainedRules = false
          eyeStatsRef.current.reader = 'off'
          try { window.KGOverlayBridge?.setMlKit?.(true) } catch { /* older native side */ }
        } finally {
          busy = false
        }
      })()
    }, 200)
    return () => {
      alive = false
      clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabVisionOn, eyeStrings])

  // The readout: snapshots a second, which reader, how long a read takes (so a screenshot says what's wrong)
  useEffect(() => {
    if (!tabVisionOn || !supportsTabVision) { setEyeStats(''); return }
    let lastFrames = eyeStatsRef.current.frames, lastT = performance.now()
    const timer = window.setInterval(() => {
      const st = eyeStatsRef.current
      const now = performance.now()
      const fps = ((st.frames - lastFrames) * 1000) / Math.max(1, now - lastT)
      lastFrames = st.frames
      lastT = now
      const eye = eyeRef.current
      const who = eye.trainedRules ? 'trained reader' : trainedOffRef.current ? 'fast reader (trained off)' : st.reads ? 'fast reader (trained catching up)' : 'fast reader'
      const tr = st.reads ? ` · trained ${st.reader} ${Math.round(st.readMs)} ms (${st.readOk} ok, ${st.readEmpty} empty)` : ''
      setEyeStats(`${fps.toFixed(1)} pictures/s · notes ${eye.getStatus().notes} · ${who}${tr}`)
    }, 1000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabVisionOn])

  // The "now" ticker: which note is sounding right now (predicted between snapshots), 25 times a second
  useEffect(() => {
    if (!tabVisionOn || !supportsTabVision || tabFrozen || waitForMe) return
    let lastVer = -1
    const timer = window.setInterval(() => {
      if (!eyeFedRef.current) return
      const eye = eyeRef.current
      if (eye.version !== lastVer) {
        lastVer = eye.version
        const list = eye.steps()
        if (list.length) setTabSteps(list)
      }
      // never a frozen hand: if the trained reader hasn't delivered for 3.5 s of new snapshots, the fast readers take over
      const stt = eyeStatsRef.current
      if (eye.trainedRules && eye.locked && stt.lastOk > 0 && stt.lastFrameAt - stt.lastOk > 3500) {
        eye.trainedRules = false
        try { window.KGOverlayBridge?.setMlKit?.(true) } catch { /* older native side */ }
      }
      const now = eye.now(Date.now())
      // the picture is driving the hand: the older sound-matching mustn't pull it elsewhere
      lastHadPlayheadRef.current = eye.getStatus().sure > 0.3
      if (!now) return
      if (now.index !== tabStepIdxRef.current) setTabStepIdx(now.index)
    }, 40)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabVisionOn, tabFrozen, waitForMe])

  const stopAllListen = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
    inputRef.current?.stream.getTracks().forEach(t => t.stop())
    inputRef.current = null
    bridge?.stopInternalAudio?.()
    setListening(false)
    setTunerRead(null)
  }

  useEffect(() => () => {
    hudDrone.stop()
    stopAllListen()
    bridge?.stopTabVision?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function startInternalAppAudio() {
    stopAllListen()
    setEarErr('')
    segRef.current = new ChordSegmenter(0.45, 0.30)
    keyHistRef.current = new Array<number>(12).fill(0)
    keySamplesRef.current = 0
    startTimeRef.current = performance.now()
    setAudioSource('app')
    bridge?.startInternalAudio?.()
  }

  function toggleTabVision() {
    if (supportsTabVision) {
      if (tabVisionOn) {
        bridge?.stopTabVision?.()
        setTabVisionOn(false)
        setVisionStatus('')
      } else {
        setTabFrozen(false)
        resetEyeRef.current()
        bridge?.startTabVision?.()
      }
    } else {
      // Desktop / web preview: load realistic Capo-4 fingerstyle demo tab so user can test everything!
      if (tabVisionOn && tabSteps.length) {
        setTabVisionOn(false)
        setVisionStatus('')
      } else {
        setTabVisionOn(true)
        setTabFrozen(false)
        setCapo(c => (c === 0 ? 4 : c))
        setTabSteps(DEMO_CAPO_TAB)
        setTabStepIdx(0)
        setVisionStatus('Preview mode · Capo 4 Fingerstyle Tab loaded (16 steps)')
      }
    }
  }

  // Real-time Live Ear loop: runs Chroma chord detection + PitchDetector tuner/riff tracking simultaneously
  async function toggleListen(preferSource?: 'mic' | 'app') {
    const srcMode = preferSource ?? audioSource
    if (listening && !preferSource) {
      stopAllListen()
      return
    }
    if (srcMode === 'app' && supportsAppAudio) {
      startInternalAppAudio()
      return
    }
    stopAllListen()
    setAudioSource('mic')
    setEarErr('')
    try {
      const inp = await openInput()
      inputRef.current = inp
      const ctx = audio()
      if (ctx.state === 'suspended') void ctx.resume()
      const src = ctx.createMediaStreamSource(inp.stream)
      const an = ctx.createAnalyser()
      an.fftSize = 4096
      an.smoothingTimeConstant = 0.65
      src.connect(an)
      const binHz = ctx.sampleRate / an.fftSize
      const timeBuf = new Float32Array(an.fftSize)
      const freqBuf = new Float32Array(an.frequencyBinCount)
      const detector = PitchDetector.forFloat32Array(an.fftSize)
      segRef.current = new ChordSegmenter(0.45, 0.30)
      keyHistRef.current = new Array<number>(12).fill(0)
      keySamplesRef.current = 0
      startTimeRef.current = performance.now()
      let lastTick = 0
      setListening(true)

      const loop = () => {
        if (!inputRef.current) return
        rafRef.current = requestAnimationFrame(loop)
        const now = performance.now()
        if (now - lastTick < 90) return
        lastTick = now

        an.getFloatTimeDomainData(timeBuf)
        an.getFloatFrequencyData(freqBuf)
        processAudioFrame(timeBuf, freqBuf, ctx.sampleRate, binHz, detector)
      }
      rafRef.current = requestAnimationFrame(loop)
    } catch {
      setEarErr('Allow microphone permission so KGuitar can hear Songsterr / YouTube.')
      setListening(false)
    }
  }

  function pickManualChord(r: string, q: string) {
    setRoot(r)
    setQual(q)
    const min = q === 'm' || q === 'm7'
    setTrail(tr => appendChordTrail(tr, `${r}${q}`, r, min, 8))
  }

  function sendTrailToJam() {
    const chords = formatTrailForJam(trail)
    try {
      localStorage.setItem('kg:progKey', JSON.stringify(keyRoot))
      localStorage.setItem('kg:progMode', JSON.stringify(keyMinor ? 'minor' : 'major'))
      localStorage.setItem('kg:progBpm', JSON.stringify(bpm))
      if (chords.length) localStorage.setItem('kg:overlayJamChords', JSON.stringify(chords))
    } catch { /* storage full */ }
    if (bridge) bridge.openMain('jam')
    else location.href = '/'
  }

  function openRoute(route: string) {
    if (bridge) bridge.openMain(route)
    else location.href = '/'
  }

  function tapTempo() {
    const now = performance.now()
    const recent = tapsRef.current.filter(t => now - t < 2500)
    recent.push(now)
    tapsRef.current = recent.slice(-6)
    if (recent.length >= 2) {
      let sum = 0
      for (let i = 1; i < recent.length; i++) sum += recent[i] - recent[i - 1]
      const avg = sum / (recent.length - 1)
      setBpm(Math.max(40, Math.min(240, Math.round(60000 / avg))))
    }
  }

  function toggleDrone() {
    if (droneOn) {
      hudDrone.stop()
      setDroneOn(false)
    } else {
      hudDrone.start(pc(keyRoot), [0, 7])
      setDroneOn(true)
    }
  }

  const lookupShapes = useMemo(() => {
    try {
      const p = parseSymbol(lookup.trim() || activeSymbol)
      return shapesFor({ root: p.root, type: p.suffix }, inst).slice(0, 3)
    } catch { return [] }
  }, [lookup, activeSymbol, inst])

  // All Chord Versions up the neck + Smart Neck Zone + Polyphonic Riff + Live Tab Eye + 5 Solo Scale boxes
  const effectiveChordSym = `${effectiveRootName}${qual}`
  const chordCapoBadge = capo > 0 ? `Capo ${capo} · ${effectiveChordSym} (${activeSymbol})` : activeSymbol
  const allChordVers = useMemo(() => allChordVersions(effectiveChordSym, inst), [effectiveChordSym, inst])
  const activeVer = useMemo(() => {
    if (!allChordVers.length) return null
    const picked = pickedVerId ? allChordVers.find(v => v.id === pickedVerId) : null
    return picked ?? pickVersionForZone(allChordVers, neckZone, anchorFret) ?? allChordVers[0]
  }, [allChordVers, pickedVerId, neckZone, anchorFret])
  const curVoicing = activeVer?.voicing ?? null
  const chordLiveHand = useMemo(
    () => (activeVer ? voicingToLiveHand(chordCapoBadge, activeVer.voicing, { inversion: activeVer.inversion, nStr: activeTuningMidis.length }) : null),
    [chordCapoBadge, activeVer, activeTuningMidis.length],
  )
  const riffLiveHand = useMemo(() => {
    if (!liveMidis.length) return null
    const zoneCenter = neckZone === 'low' ? 2 : neckZone === 'mid' ? 7 : neckZone === 'high' ? 11 : (anchorFret ?? 4)
    // Shift sounding MIDI notes down by `capo` so frets shown on the 3D hand are RELATIVE to the capo!
    const relMidis = liveMidis.map(m => m - capo)
    return mapMidisToGuitarLiveHand(relMidis, activeTuningMidis, zoneCenter, keyPrefersFlats(keyRoot, keyMinor))
  }, [liveMidis, capo, neckZone, anchorFret, activeTuningMidis, keyRoot, keyMinor])
  const tabLiveHand = useMemo(() => {
    if (!tabSteps.length) return null
    return stepsToOverlayLiveHand(tabSteps, tabStepIdx, activeTuningMidis, capo, {
      flats: keyPrefersFlats(keyRoot, keyMinor),
      showPima: true,
      handSize,
      altIndex: altFingerIdx,
    })
  }, [tabSteps, tabStepIdx, activeTuningMidis, capo, keyRoot, keyMinor, handSize, altFingerIdx])
  const scaleBoxes = useMemo(
    () => scaleBoxesToHandGroups(effectiveKeyPc, keyMinor, activeTuningMidis),
    [effectiveKeyPc, keyMinor, activeTuningMidis],
  )
  const curScaleBox = scaleBoxes[boxIdx % Math.max(1, scaleBoxes.length)] ?? null
  const stringNames = useMemo(
    () => Array.from({ length: activeTuningMidis.length }, (_, s) => stringName(activeTuningMidis, s)),
    [activeTuningMidis],
  )

  const floatCtx = useMemo(() => ({
    keyName: `${keyRoot}${keyMinor ? 'm' : ''}`,
    chordNow: activeSymbol,
    bpm,
    tuning: activeTuningMidis,
  }), [keyRoot, keyMinor, activeSymbol, bpm, activeTuningMidis])

  const changeOpacity = (v: number) => {
    const clamped = Math.max(0.3, Math.min(1, v))
    setHudOpacity(clamped)
    bridge?.setOpacity(clamped)
  }

  const toggleWaitForMe = () => {
    setWaitForMe(w => {
      const next = !w
      // Wait-for-Me listens to your real guitar through the microphone!
      if (next && (!listening || audioSource !== 'mic')) void toggleListen('mic')
      return next
    })
  }

  const themeStyle = THEME_BG[theme]

  return (
    <div
      className={`ov-root${menuHidden ? ' ov-pure' : ''}`}
      style={{
        opacity: isNative ? 1 : hudOpacity,
        ...(themeStyle.bg ? { background: themeStyle.bg } : {}),
        ...(themeStyle.fg ? { color: themeStyle.fg } : {}),
      }}
      data-testid="overlay-hud"
    >
      {/* Pure Canvas Mode: tiny corner pill brings controls right back */}
      {menuHidden && (
        <button
          className={`ov-restore-pill${listening || tabVisionOn ? ' live' : ''}`}
          onClick={() => setMenuHidden(false)}
          data-testid="ov-show-menu"
          title="Show menu & controls"
          aria-label="Show menu"
        >
          ☰ {listening || tabVisionOn ? '● ' : ''}
          {handMode === 'tab' && tabLiveHand
            ? tabLiveHand.label
            : handMode === 'riff' && riffLiveHand
              ? riffLiveHand.label
              : chordCapoBadge}
        </button>
      )}

      {/* Single Ultra-Slim Top Micro-Bar (scrolls away cleanly when you swipe up!) */}
      {!menuHidden && (
        <div className="ov-chrome">
          <div className="ov-bar">
            <button
              className={`ov-icon-btn${listening ? ' live' : ''}`}
              onClick={() => void toggleListen()}
              data-testid="ov-listen"
              title="Listen to Songsterr, YouTube or your guitar to detect chords & notes live"
              aria-label={listening ? 'Stop Live Ear' : 'Start Live Ear'}
            >
              {listening ? '●' : 'Ear'}
            </button>

            <button
              className={`ov-chord-pill${chordDrawer ? ' on' : ''}`}
              onClick={() => setChordDrawer(v => !v)}
              data-testid="ov-chord-drawer-btn"
              title={`Chord ${chordCapoBadge} · Key ${keyRoot}${keyMinor ? 'm' : ''} (tap for audio source, chord trail, solo scale, manual chord, Capo & + Bubble)`}
              aria-expanded={chordDrawer}
            >
              <strong>{capo > 0 ? effectiveChordSym : activeSymbol}</strong>
              <span className="ov-pill-key">{keyRoot}{keyMinor ? 'm' : ''}{capo > 0 ? ` C${capo}` : ''}</span>
              <span className="ov-caret">{chordDrawer ? '▴' : '▾'}</span>
            </button>

            <div className="ov-tabs seg" role="tablist" aria-label="Overlay tools">
              {([
                ['neck', 'Neck'],
                ['hand', 'Hand'],
                ['circle', 'Circle'],
                ['licks', 'Licks'],
                ['tools', 'Tools'],
              ] as const).map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)} data-testid={`ov-tab-${id}`}>
                  {label}
                </button>
              ))}
            </div>

            <button
              className={`ov-icon-btn${showAppear ? ' on' : ''}`}
              onClick={() => setShowAppear(v => !v)}
              title="Opacity & Zoom"
              aria-label="Opacity and Zoom"
            >
              ◐
            </button>

            <button
              className="ov-icon-btn"
              onClick={() => { setMenuHidden(true); setChordDrawer(false); setShowAppear(false) }}
              data-testid="ov-hide-menu"
              title="Pure view: hide menu so almost the whole bubble is hand & neck"
              aria-label="Hide menu"
            >
              ▴
            </button>

            {!isNative && (
              <button className="ov-icon-btn" onClick={() => { location.href = '/' }} title="Back to full KGuitar">↗</button>
            )}
          </div>

          {/* Opacity, Zoom, Themes & Hand Size Strip (collapsible) */}
          {showAppear && (
            <div className="stack" style={{ gap: 4, padding: '4px 6px' }} data-testid="ov-appear-bar">
              <div className="ov-appear row small">
                <span className="muted">Opacity</span>
                <input
                  type="range"
                  min={30}
                  max={100}
                  step={5}
                  value={Math.round(hudOpacity * 100)}
                  onChange={e => changeOpacity(Number(e.target.value) / 100)}
                  style={{ flex: 1, minWidth: 60 }}
                />
                <span className="tabular">{Math.round(hudOpacity * 100)}%</span>
                <span className="muted" style={{ marginLeft: 4 }}>Zoom</span>
                <button className="fc-op-chip" onClick={() => setHudZoom(z => Math.max(0.75, Math.round((z - 0.1) * 100) / 100))}>−</button>
                <button className="fc-op-chip tabular" onClick={() => setHudZoom(1)}>{Math.round(hudZoom * 100)}%</button>
                <button className="fc-op-chip" onClick={() => setHudZoom(z => Math.min(1.4, Math.round((z + 0.1) * 100) / 100))}>+</button>
              </div>
              <div className="row small" style={{ gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="muted" style={{ fontSize: 10.5 }}>Theme:</span>
                {([['glass', 'Glass'], ['wood', 'Wood'], ['neon', 'Neon'], ['bright', 'Bright']] as const).map(([id, label]) => (
                  <button
                    key={id}
                    className={`ov-chip${theme === id ? ' now' : ''}`}
                    onClick={() => setTheme(id)}
                    data-testid={`ov-theme-${id}`}
                  >
                    {label}
                  </button>
                ))}
                <span className="muted" style={{ fontSize: 10.5, marginLeft: 4 }}>Hand:</span>
                {([['small', 'S'], ['med', 'M'], ['large', 'L']] as const).map(([sz, label]) => (
                  <button
                    key={sz}
                    className={`ov-chip${handSize === sz ? ' now' : ''}`}
                    onClick={() => setHandSize(sz)}
                    data-testid={`ov-handsize-${sz}`}
                    title={`Hand stretch comfort: ${sz}`}
                  >
                    {label}
                  </button>
                ))}
                <span className="muted" style={{ fontSize: 10, marginLeft: 'auto' }} title="M-Vave / Bluetooth pedal: A=Loop, B=Play/Pause, C=Prev, D=Next">🦶 Pedal Ready</span>
              </div>
            </div>
          )}

          {earErr && <div className="ov-err small">{earErr}</div>}

          {/* Collapsible Audio Source / Chord / Trail / Solo Scale / Capo / + Multi-Bubble Drawer */}
          {chordDrawer && (
            <div className="ov-drawer stack" data-testid="ov-chord-drawer">
              <div className="row small" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="muted">Listen via:</span>
                <button
                  className={`ov-chip${listening && audioSource === 'mic' ? ' now' : ''}`}
                  onClick={() => void toggleListen('mic')}
                  data-testid="ov-src-mic"
                >
                  Mic
                </button>
                {supportsAppAudio && (
                  <button
                    className={`ov-chip${listening && audioSource === 'app' ? ' now' : ''}`}
                    onClick={() => void toggleListen('app')}
                    data-testid="ov-src-app"
                    title="Capture internal Songsterr / YouTube audio cleanly even with headphones on"
                  >
                    App Audio (Headphones)
                  </button>
                )}
                {listening && (
                  <button className="ov-chip" onClick={stopAllListen}>Stop</button>
                )}
              </div>
              <div className="ov-scale small">
                <span className="muted">Solo:</span> <b>{bestScale}</b>
                {listening && liveConfidence > 0 && <span className="muted"> ({liveConfidence}%)</span>}
              </div>
              <div className="ov-trail">
                {trail.map((t, i) => (
                  <button
                    key={`${t.symbol}-${i}`}
                    className={`ov-chip${i === trail.length - 1 ? ' now' : ''}`}
                    onClick={() => { setRoot(t.root); setQual(t.minor ? 'm' : '') }}
                  >
                    {t.symbol}
                  </button>
                ))}
              </div>
              <div className="row" style={{ gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                <select
                  className="select sm"
                  value={root}
                  onChange={e => pickManualChord(e.target.value, qual)}
                  aria-label="Chord root"
                  style={{ minHeight: 26, padding: '1px 6px', fontSize: 12 }}
                >
                  {KEYS.map(k => <option key={k} value={k}>{k}</option>)}
                </select>
                {QUALS.map(q => (
                  <button
                    key={q || 'maj'}
                    className={`chip${qual === q ? ' on' : ''}`}
                    style={{ minHeight: 24, padding: '1px 7px', fontSize: 11 }}
                    onClick={() => pickManualChord(root, q)}
                  >
                    {q || 'Maj'}
                  </button>
                ))}
                <label className="small muted row" style={{ gap: 4, marginLeft: 'auto' }}>
                  Capo
                  <select
                    className="select sm"
                    value={capo}
                    onChange={e => setCapo(Number(e.target.value))}
                    style={{ minHeight: 24, padding: '1px 4px', fontSize: 11 }}
                  >
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(c => <option key={c} value={c}>{c === 0 ? 'Off' : `Fret ${c}`}</option>)}
                  </select>
                </label>
              </div>
              <div className="row small" style={{ gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="muted" style={{ fontSize: 11 }}>Open extra bubble:</span>
                {(['neck', 'hand', 'circle', 'licks'] as const).map(kind => (
                  <button
                    key={kind}
                    className="ov-chip"
                    onClick={() => { void addSystemBubble(kind); setChordDrawer(false) }}
                    data-testid={`ov-spawn-${kind}`}
                  >
                    + {kind === 'neck' ? 'Fretboard' : kind === 'hand' ? 'Hand Fingers' : kind === 'circle' ? 'Circle' : 'Licks'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Zoomable Content Body (scrolls together with the top bar!) */}
      <div className="ov-body" style={hudZoom !== 1 ? { zoom: hudZoom } : undefined}>
        {tab === 'neck' && (
          <div className="ov-neck-wrap stack" style={{ gap: 5 }}>
            <div className="row" style={{ gap: 4, alignItems: 'center' }}>
              <div className="seg" role="group" aria-label="Neck view mode">
                <button aria-pressed={neckMode === 'layers'} onClick={() => setNeckMode('layers')} style={{ minHeight: 22, fontSize: 10.5, padding: '1px 7px' }}>
                  5-Layer
                </button>
                <button aria-pressed={neckMode === 'atlas'} onClick={() => setNeckMode('atlas')} style={{ minHeight: 22, fontSize: 10.5, padding: '1px 7px' }} data-testid="ov-neck-atlas-btn">
                  Atlas 3NPS
                </button>
              </div>
            </div>
            {neckMode === 'atlas' ? (
              <MasterAtlasPanel
                compact
                externalRoot={keyRoot}
                externalMinor={keyMinor}
                externalCapo={capo}
                onRootChange={r => setKeyRoot(r)}
              />
            ) : (
              <LayerNeck
                rootPc={effectiveRootPc}
                minor={isChordMinor}
                inst={inst}
                where="overlayHud"
                compact
                floating
                noLinks={['caged', 'chord', 'scale', 'licks']}
              />
            )}
          </div>
        )}

        {tab === 'hand' && (
          <div className="ov-hand-wrap stack" style={{ gap: 5 }} data-testid="ov-hand-panel">
            {!menuHidden && (
              <div className="row" style={{ gap: 4, alignItems: 'center', flexWrap: 'nowrap', overflowX: 'auto' }}>
                <div className="seg" role="group" aria-label="Hand diagram mode" style={{ flexShrink: 0 }}>
                  <button aria-pressed={handMode === 'tab'} onClick={() => setHandMode('tab')} style={{ minHeight: 22, fontSize: 10.5, padding: '1px 6px' }} data-testid="ov-hand-mode-tab">
                    Tab
                  </button>
                  <button aria-pressed={handMode === 'chord'} onClick={() => setHandMode('chord')} style={{ minHeight: 22, fontSize: 10.5, padding: '1px 6px' }} data-testid="ov-hand-mode-chord">
                    Chord
                  </button>
                  <button aria-pressed={handMode === 'riff'} onClick={() => setHandMode('riff')} style={{ minHeight: 22, fontSize: 10.5, padding: '1px 6px' }} data-testid="ov-hand-mode-riff">
                    Riff
                  </button>
                  <button aria-pressed={handMode === 'scale'} onClick={() => setHandMode('scale')} style={{ minHeight: 22, fontSize: 10.5, padding: '1px 6px' }} data-testid="ov-hand-mode-scale">
                    Solo
                  </button>
                </div>

                {/* Front-and-center Capo (0–12) right on the Hand bar! */}
                <select
                  className="select sm"
                  value={capo}
                  onChange={e => { setCapo(Number(e.target.value)); setDetectedCapo(null) }}
                  aria-label="Capo fret"
                  data-testid="ov-hand-capo"
                  style={{ minHeight: 22, padding: '1px 4px', fontSize: 10.5, width: 'auto', flexShrink: 0 }}
                >
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(c => (
                    <option key={c} value={c}>{c === 0 ? 'Capo 0' : `Capo ${c}`}</option>
                  ))}
                </select>

                {/* Multi-Instrument Switcher (6-Str / 7-Str / Bass / Ukulele) */}
                <select
                  className="select sm"
                  value={instPresetId}
                  onChange={e => setInstPresetId(e.target.value as 'guitar6' | 'guitar7' | 'bass4' | 'uke4')}
                  aria-label="Instrument"
                  data-testid="ov-hand-inst"
                  style={{ minHeight: 22, padding: '1px 4px', fontSize: 10.5, width: 'auto', flexShrink: 0 }}
                >
                  {OVERLAY_INSTRUMENTS.map(p => <option key={p.id} value={p.id}>{p.short}</option>)}
                </select>

                {/* Quick Tuning selector (6-string guitar) */}
                {instPresetId === 'guitar6' && (
                  <select
                    className="select sm"
                    value={tuningId}
                    onChange={e => setTuningId(e.target.value)}
                    aria-label="Guitar tuning"
                    data-testid="ov-hand-tuning"
                    style={{ minHeight: 22, padding: '1px 4px', fontSize: 10.5, width: 'auto', flexShrink: 0 }}
                  >
                    {OVERLAY_TUNINGS.map(t => <option key={t.id} value={t.id}>{t.short}</option>)}
                  </select>
                )}

                {handMode === 'chord' && allChordVers.length > 0 && (
                  <select
                    className="select sm"
                    value={activeVer?.id ?? ''}
                    onChange={e => {
                      const v = allChordVers.find(x => x.id === e.target.value)
                      if (v) { setPickedVerId(v.id); setAnchorFret(v.avgFret) }
                    }}
                    aria-label="Chord version"
                    data-testid="ov-hand-version"
                    style={{ minHeight: 22, padding: '1px 4px', fontSize: 10.5, width: 'auto', maxWidth: 96 }}
                  >
                    {allChordVers.map(v => <option key={v.id} value={v.id}>{v.shortLabel}</option>)}
                  </select>
                )}

                {(handMode === 'chord' || handMode === 'riff') && (
                  <select
                    className="select sm"
                    value={neckZone}
                    onChange={e => { setNeckZone(e.target.value as NeckZone); setPickedVerId(null); setAnchorFret(null) }}
                    aria-label="Neck zone"
                    data-testid="ov-hand-zone"
                    style={{ minHeight: 22, padding: '1px 4px', fontSize: 10.5, width: 'auto' }}
                  >
                    {NECK_ZONES.map(z => <option key={z.id} value={z.id}>{z.short}</option>)}
                  </select>
                )}

                {/* Alternate Fingering cycle button */}
                {handMode === 'tab' && tabSteps.length > 0 && (
                  <button
                    className={`ov-chip${altFingerIdx % 3 !== 0 ? ' now' : ''}`}
                    onClick={() => setAltFingerIdx(i => (i + 1) % 3)}
                    data-testid="ov-alt-fingers"
                    title="Cycle alternate left-hand fingerings for this passage"
                    style={{ flexShrink: 0 }}
                  >
                    Alt{(altFingerIdx % 3) > 0 ? ` ${altFingerIdx % 3}` : ''}
                  </button>
                )}

                {/* Play/Pause YouTube media key right on the Hand bar */}
                {isNative && bridge?.toggleMediaPlayPause && (
                  <button
                    className="ov-chip"
                    onClick={() => bridge.toggleMediaPlayPause?.()}
                    data-testid="ov-media-playpause"
                    title="Play / Pause YouTube or Spotify behind this widget"
                    style={{ flexShrink: 0 }}
                  >
                    ⏯
                  </button>
                )}

                {/* Left-Handed flip toggle */}
                <button
                  className={`ov-chip${leftHanded ? ' now' : ''}`}
                  onClick={() => setLeftHanded(l => !l)}
                  data-testid="ov-lefty-toggle"
                  title={leftHanded ? 'Left-handed view ON' : 'Switch to left-handed view'}
                  style={{ flexShrink: 0 }}
                >
                  {leftHanded ? 'LH' : 'RH'}
                </button>

                <select
                  className="select sm"
                  value={camPreset}
                  onChange={e => setCamPreset(e.target.value as CameraPreset)}
                  aria-label="Camera angle"
                  style={{ minHeight: 22, padding: '1px 4px', fontSize: 10.5, width: 'auto', marginLeft: 'auto', flexShrink: 0 }}
                >
                  <option value="default">Front</option>
                  <option value="player">POV</option>
                  <option value="back">Back</option>
                </select>

                {handMode === 'chord' && curVoicing && (
                  <button
                    className="btn sm"
                    style={{ minHeight: 22, padding: '1px 6px', fontSize: 10.5, flexShrink: 0 }}
                    onClick={() => {
                      const midis = curVoicing.frets.map((f, i) => (f < 0 ? -1 : (activeTuningMidis[i] ?? 40) + f + capo)).filter(x => x >= 0)
                      if (midis.length) strum(midis, audio().currentTime, { spread: 0.03, gain: 0.75, sound: activeSound() })
                    }}
                    title="Strum this chord version"
                  >
                    ▶
                  </button>
                )}
              </div>
            )}

            {handMode === 'tab' ? (
              <>
                {tabLiveHand ? (
                  <div className="ov-hand-stage">
                    <FingerNeck
                      group={tabLiveHand.liveHand.group}
                      next={null}
                      shiftSoon={false}
                      expected={[]}
                      nowNotes={tabLiveHand.liveHand.activeNow}
                      nextNotes={tabLiveHand.liveHand.nextNotes}
                      holdNotes={tabLiveHand.liveHand.holdNotes}
                      tapNotes={tabLiveHand.liveHand.tapNotes}
                      cue={tabLiveHand.liveHand.cue}
                      nStr={activeTuningMidis.length}
                      stringNames={stringNames}
                      label={tabLiveHand.label}
                      chordLabel={tabLiveHand.label}
                      compact3d
                      height3d={menuHidden ? 255 : 210}
                      hideModeRow
                      minimalOverlay
                      presetOverride={camPreset}
                      leftHandedOverride={leftHanded}
                    />
                  </div>
                ) : null}

                {!menuHidden && (
                  <TabEyeDeck
                    isNative={isNative}
                    supportsTabVision={supportsTabVision}
                    tabVisionOn={tabVisionOn}
                    aimBoxLocked={aimBoxLocked}
                    visionStatus={visionStatus}
                    eyeStats={eyeStats}
                    steps={tabSteps}
                    stepIdx={tabStepIdx}
                    onStepIdx={setTabStepIdx}
                    onLoadSteps={(nextSteps, opts) => {
                      setTabSteps(nextSteps)
                      setTabStepIdx(0)
                      if (opts?.capo !== undefined) setCapo(opts.capo)
                      if (opts?.tuningId) setTuningId(opts.tuningId)
                      if (opts?.bpm) setBpm(opts.bpm)
                      if (opts?.frozen !== undefined) setTabFrozen(opts.frozen)
                    }}
                    frozen={tabFrozen}
                    onSetFrozen={setTabFrozen}
                    capo={capo}
                    detectedCapo={detectedCapo}
                    onApplyDetectedCapo={c => { setCapo(c); setDetectedCapo(null); capoVotesRef.current = { val: -1, count: 0 } }}
                    onDismissDetectedCapo={() => { dismissedCapoRef.current = detectedCapo ?? -1; setDetectedCapo(null) }}
                    tuningId={tuningId}
                    tuningMidis={activeTuningMidis}
                    bpm={bpm}
                    onToggleVision={toggleTabVision}
                    onOpenAimBox={() => bridge?.openAimBox?.()}
                    onClearAimBox={() => bridge?.clearAimBox?.()}
                    onPauseVideo={() => bridge?.toggleMediaPlayPause?.()}
                    pcmRing={pcmRingRef.current}
                    waitForMe={waitForMe}
                    onToggleWaitForMe={toggleWaitForMe}
                    pedalAction={pedalAction}
                  />
                )}
              </>
            ) : handMode === 'chord' ? (
              chordLiveHand && curVoicing ? (
                <div className="ov-hand-stage">
                  <FingerNeck
                    group={chordLiveHand.group}
                    next={null}
                    shiftSoon={false}
                    expected={[]}
                    nowNotes={chordLiveHand.activeNow}
                    nStr={activeTuningMidis.length}
                    stringNames={stringNames}
                    label={`${chordCapoBadge} chord`}
                    chordLabel={chordCapoBadge}
                    mutedStrings={chordLiveHand.mutedStrings}
                    compact3d
                    height3d={menuHidden ? 260 : 230}
                    hideModeRow
                    minimalOverlay
                    presetOverride={camPreset}
                    leftHandedOverride={leftHanded}
                  />
                </div>
              ) : (
                <span className="small muted">No chord shape found for {chordCapoBadge}.</span>
              )
            ) : handMode === 'riff' ? (
              riffLiveHand ? (
                <div className="ov-hand-stage">
                  <FingerNeck
                    group={riffLiveHand.liveHand.group}
                    next={null}
                    shiftSoon={false}
                    expected={[]}
                    nowNotes={riffLiveHand.liveHand.activeNow}
                    cue={capo > 0 ? `Capo ${capo} · ${riffLiveHand.liveHand.cue ?? ''}` : riffLiveHand.liveHand.cue}
                    nStr={activeTuningMidis.length}
                    stringNames={stringNames}
                    label={capo > 0 ? `Capo ${capo} · ${riffLiveHand.label}` : `Live ${riffLiveHand.label}`}
                    chordLabel={capo > 0 ? `C${capo} · ${riffLiveHand.label}` : riffLiveHand.label}
                    compact3d
                    height3d={menuHidden ? 260 : 230}
                    hideModeRow
                    minimalOverlay
                    presetOverride={camPreset}
                    leftHandedOverride={leftHanded}
                  />
                </div>
              ) : (
                <div className="small muted" style={{ padding: '12px 6px' }}>
                  Tap <b>Ear</b> (or open the chord bar → <b>App Audio</b>) — polyphonic capo-aware note tracking follows single notes, double-stops &amp; arpeggios live!
                </div>
              )
            ) : (
              curScaleBox ? (
                <>
                  <div className="ov-hand-stage">
                    <FingerNeck
                      group={curScaleBox.group}
                      next={null}
                      shiftSoon={false}
                      expected={[]}
                      nowNotes={curScaleBox.group.notes.slice(0, 1)}
                      nStr={activeTuningMidis.length}
                      stringNames={stringNames}
                      label={curScaleBox.label}
                      chordLabel={curScaleBox.label}
                      compact3d
                      height3d={menuHidden ? 260 : 220}
                      hideModeRow
                      minimalOverlay
                      presetOverride={camPreset}
                      leftHandedOverride={leftHanded}
                    />
                  </div>
                  {!menuHidden && (
                    <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                      {scaleBoxes.map((b, idx) => (
                        <button
                          key={b.label}
                          className={`ov-chip${boxIdx === idx ? ' now' : ''}`}
                          onClick={() => setBoxIdx(idx)}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : null
            )}
          </div>
        )}

        {tab === 'circle' && (
          <div className="ov-circle-wrap">
            <CircleOfFifths
              tonic={keyRoot}
              minor={keyMinor}
              active={{ root, minor: isChordMinor }}
              trail={trail.map(t => ({ root: t.root, minor: t.minor }))}
              size={260}
              onPick={(r, m) => {
                pickManualChord(r, m ? 'm' : '')
                const sh = shapesFor({ root: r, type: m ? 'minor' : 'major' }, inst)[0]
                if (sh) {
                  const midis = sh.frets.map((f, i) => (f < 0 ? -1 : inst.midis[i] + f)).filter(x => x >= 0)
                  if (midis.length) strum(midis, audio().currentTime, { spread: 0.03, gain: 0.7, sound: activeSound() })
                }
              }}
            />
            {!menuHidden && <span className="small muted" style={{ fontSize: 11 }}>Tap any wedge to hear it &amp; light up the fretboard.</span>}
          </div>
        )}

        {tab === 'licks' && (
          <LicksCardBody ctx={floatCtx} />
        )}

        {tab === 'tools' && (
          <div className="stack" style={{ gap: 8 }}>
            {/* Quick Tuner + Tap Tempo + Drone */}
            <div className="ov-card row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <div>
                <div className="small muted">Quick Tuner</div>
                <strong style={{ fontSize: 15 }}>
                  {tunerRead
                    ? `${tunerRead.name} (${tunerRead.cents > 0 ? `+${tunerRead.cents}` : tunerRead.cents}¢)`
                    : listening ? 'Pluck a string…' : 'Tap 🎤 Listen above'}
                </strong>
              </div>
              <div className="row" style={{ gap: 4 }}>
                <button className="btn sm" onClick={tapTempo}>Tap {bpm} BPM</button>
                <button className={`btn sm${droneOn ? ' primary' : ''}`} onClick={toggleDrone}>
                  {droneOn ? `■ ${keyRoot} Drone` : `♪ ${keyRoot} Drone`}
                </button>
              </div>
            </div>

            {/* Quick Chord Lookup */}
            <div className="ov-card stack" style={{ gap: 6 }}>
              <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                <span className="small muted">Chord Lookup</span>
                <input
                  className="input"
                  style={{ flex: 1, minHeight: 28, fontSize: 13 }}
                  value={lookup}
                  onFocus={() => bridge?.setFocusable(true)}
                  onBlur={() => bridge?.setFocusable(false)}
                  onChange={e => setLookup(e.target.value)}
                  placeholder="e.g. F#m7b5, Gadd9, Bm7"
                />
                <button
                  className="btn sm"
                  onClick={() => {
                    const sh = lookupShapes[0]
                    if (!sh) return
                    const midis = sh.frets.map((f, i) => (f < 0 ? -1 : inst.midis[i] + f)).filter(x => x >= 0)
                    if (midis.length) strum(midis, audio().currentTime, { spread: 0.03, gain: 0.75, sound: activeSound() })
                  }}
                >
                  ▶ Strum
                </button>
              </div>
              {lookupShapes.length > 0 ? (
                <div className="row" style={{ gap: 8, overflowX: 'auto' }}>
                  {lookupShapes.map((sh, i) => (
                    <ChordDiagram
                      key={i}
                      voicing={sh}
                      size={0.78}
                      onClick={() => {
                        const midis = sh.frets.map((f, idx) => (f < 0 ? -1 : inst.midis[idx] + f)).filter(x => x >= 0)
                        if (midis.length) strum(midis, audio().currentTime, { spread: 0.03, gain: 0.75, sound: activeSound() })
                      }}
                    />
                  ))}
                </div>
              ) : (
                <span className="small muted">Type any chord name (C, Am7, D9, F#m7b5…)</span>
              )}
            </div>

            {/* Quick Sticky Note (syncs via Phone <-> Tablet Sync!) */}
            <div className="ov-card stack" style={{ gap: 4 }}>
              <span className="small muted">Song / Songsterr Sticky Note (syncs across devices)</span>
              <textarea
                className="input"
                rows={2}
                style={{ fontSize: 12, resize: 'vertical' }}
                value={sticky}
                onFocus={() => bridge?.setFocusable(true)}
                onBlur={() => bridge?.setFocusable(false)}
                onChange={e => {
                  setSticky(e.target.value)
                  try { localStorage.setItem('kg:sticky:overlay', e.target.value) } catch { /* full */ }
                }}
                placeholder="Capo 2, tricky bridge at 1:42, solo in Em pentatonic…"
              />
            </div>

            {/* 1-Tap KGuitar Launchers */}
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button className="btn sm primary" onClick={() => openRoute('scan')}>
                <Ico n="scan" /> Scan Riff
              </button>
              <button className="btn sm" onClick={() => openRoute('vibe')}>
                <Ico n="film" /> Match Song Vibe
              </button>
              <button className="btn sm" onClick={sendTrailToJam}>
                <Ico n="guitar" /> Jam Chords
              </button>
              <button className="btn sm ghost" onClick={() => openRoute('home')}>
                Open KGuitar ↗
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
