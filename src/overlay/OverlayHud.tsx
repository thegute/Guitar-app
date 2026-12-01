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

type HudTab = 'neck' | 'hand' | 'circle' | 'licks' | 'tools'
const VALID_TABS: HudTab[] = ['neck', 'hand', 'circle', 'licks', 'tools']
const QUALS = ['', 'm', '7', 'm7', 'maj7'] as const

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
  const [trail, setTrail] = useState<TrailChord[]>(
    initialShared?.trail?.length ? initialShared.trail : [{ symbol: 'Em', root: 'E', minor: true, at: 1 }],
  )

  // Hand Fingers tab controls (Chords with All Versions + Neck Zone | Live Riff/Notes | 5 Solo Scale boxes)
  const [handMode, setHandMode] = useState<'chord' | 'riff' | 'scale'>('chord')
  const [neckZone, setNeckZone] = useState<NeckZone>('any')
  const [pickedVerId, setPickedVerId] = useState<string | null>(null)
  const [anchorFret, setAnchorFret] = useState<number | null>(null)
  const [camPreset, setCamPreset] = useState<CameraPreset>('default')
  const [boxIdx, setBoxIdx] = useState(0)
  const [liveNoteMidi, setLiveNoteMidi] = useState<number | null>(null)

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
  const keyRootRef = useRef(keyRoot)
  const keyMinorRef = useRef(keyMinor)
  keyRootRef.current = keyRoot
  keyMinorRef.current = keyMinor
  const supportsAppAudio = !!(isNative && bridge?.hasInternalAudio?.())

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
    pushOverlayChordLabel(`${activeSymbol} · Key ${keyRoot}${keyMinor ? 'm' : ''}`)
  }, [activeSymbol, keyRoot, keyMinor])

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

    // Single-note pitch readout (drives both Quick Tuner AND Live Riff/Notes 3D Hand!)
    if (rms > 0.008) {
      const [freq, clarity] = detector.findPitch(timeBuf, sampleRate)
      if (clarity > 0.85) {
        const rd = noteFromFreq(freq)
        if (rd) {
          setTunerRead(rd)
          setLiveNoteMidi(rd.midi)
        }
      }
    }

    // Chroma + bass chroma chord detection (drives Chords 3D Hand, Fretboard, Circle & Licks!)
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

  // Subscribe to Android 10+ AudioPlaybackCapture PCM chunks from OverlayService
  const appDetRef = useRef<ReturnType<typeof PitchDetector.forFloat32Array> | null>(null)
  useEffect(() => {
    window.__kgInternalAudioPcm = (b64: string, sr: number) => {
      try {
        const pcm = decodeInt16PcmBase64(b64)
        if (pcm.length < 512) return
        const fftSize = pcm.length >= 2048 ? 2048 : 1024
        const slice = pcm.length === fftSize ? pcm : pcm.subarray(0, fftSize)
        if (!appDetRef.current || appDetRef.current.inputLength !== fftSize) {
          appDetRef.current = PitchDetector.forFloat32Array(fftSize)
        }
        const dbSpec = computeDbSpectrum(slice, fftSize)
        processAudioFrame(slice, dbSpec, sr, sr / fftSize, appDetRef.current)
      } catch { /* ignore malformed chunk */ }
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
    return () => {
      delete window.__kgInternalAudioPcm
      delete window.__kgInternalAudioState
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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

  // All Chord Versions up the neck + Smart Neck Zone + Live Riff note mapping + 5 Solo Scale boxes
  const effectiveChordSym = `${effectiveRootName}${qual}`
  const allChordVers = useMemo(() => allChordVersions(effectiveChordSym, inst), [effectiveChordSym, inst])
  const activeVer = useMemo(() => {
    if (!allChordVers.length) return null
    const picked = pickedVerId ? allChordVers.find(v => v.id === pickedVerId) : null
    return picked ?? pickVersionForZone(allChordVers, neckZone, anchorFret) ?? allChordVers[0]
  }, [allChordVers, pickedVerId, neckZone, anchorFret])
  const curVoicing = activeVer?.voicing ?? null
  const chordLiveHand = useMemo(
    () => (activeVer ? voicingToLiveHand(activeSymbol, activeVer.voicing, { inversion: activeVer.inversion, nStr: inst.strings }) : null),
    [activeSymbol, activeVer, inst.strings],
  )
  const riffLiveHand = useMemo(() => {
    if (liveNoteMidi === null) return null
    const zoneCenter = neckZone === 'low' ? 2 : neckZone === 'mid' ? 7 : neckZone === 'high' ? 11 : (anchorFret ?? 5)
    return mapMidisToGuitarLiveHand([liveNoteMidi - capo], inst.midis, zoneCenter, keyPrefersFlats(keyRoot, keyMinor))
  }, [liveNoteMidi, capo, neckZone, anchorFret, inst.midis, keyRoot, keyMinor])
  const scaleBoxes = useMemo(
    () => scaleBoxesToHandGroups(effectiveKeyPc, keyMinor, inst.midis),
    [effectiveKeyPc, keyMinor, inst.midis],
  )
  const curScaleBox = scaleBoxes[boxIdx % Math.max(1, scaleBoxes.length)] ?? null
  const stringNames = useMemo(
    () => Array.from({ length: inst.midis.length }, (_, s) => stringName(inst.midis, s)),
    [inst.midis],
  )

  const floatCtx = useMemo(() => ({
    keyName: `${keyRoot}${keyMinor ? 'm' : ''}`,
    chordNow: activeSymbol,
    bpm,
    tuning: inst.midis,
  }), [keyRoot, keyMinor, activeSymbol, bpm, inst.midis])

  const changeOpacity = (v: number) => {
    const clamped = Math.max(0.3, Math.min(1, v))
    setHudOpacity(clamped)
    bridge?.setOpacity(clamped)
  }

  return (
    <div
      className={`ov-root${menuHidden ? ' ov-pure' : ''}`}
      style={{ opacity: isNative ? 1 : hudOpacity }}
      data-testid="overlay-hud"
    >
      {/* Pure Canvas Mode: tiny corner pill brings controls right back */}
      {menuHidden && (
        <button
          className={`ov-restore-pill${listening ? ' live' : ''}`}
          onClick={() => setMenuHidden(false)}
          data-testid="ov-show-menu"
          title="Show menu & controls"
          aria-label="Show menu"
        >
          ☰ {listening ? '● ' : ''}{handMode === 'riff' && riffLiveHand ? riffLiveHand.label : activeSymbol}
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
              title={`Chord ${activeSymbol} · Key ${keyRoot}${keyMinor ? 'm' : ''} (tap for audio source, chord trail, solo scale, manual chord, Capo & + Bubble)`}
              aria-expanded={chordDrawer}
            >
              <strong>{activeSymbol}</strong>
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

          {/* Opacity & Zoom Strip (collapsible) */}
          {showAppear && (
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
                <button className="ov-chip jam" onClick={sendTrailToJam} title="Send detected chords straight into KGuitar Jam">
                  → Jam
                </button>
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
                    {[0, 1, 2, 3, 4, 5, 6, 7].map(c => <option key={c} value={c}>{c === 0 ? 'Off' : `Fret ${c}`}</option>)}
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
          <div className="ov-neck-wrap">
            <LayerNeck
              rootPc={effectiveRootPc}
              minor={isChordMinor}
              inst={inst}
              where="overlayHud"
              compact
              floating
              noLinks={['caged', 'chord', 'scale', 'licks']}
            />
          </div>
        )}

        {tab === 'hand' && (
          <div className="ov-hand-wrap stack" style={{ gap: 4 }} data-testid="ov-hand-panel">
            {!menuHidden && (
              <div className="row" style={{ gap: 4, alignItems: 'center', flexWrap: 'nowrap', overflowX: 'auto' }}>
                <div className="seg" role="group" aria-label="Hand diagram mode" style={{ flexShrink: 0 }}>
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
                    style={{ minHeight: 22, padding: '1px 4px', fontSize: 10.5, width: 'auto', maxWidth: 112 }}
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

                <select
                  className="select sm"
                  value={camPreset}
                  onChange={e => setCamPreset(e.target.value as CameraPreset)}
                  aria-label="Camera angle"
                  style={{ minHeight: 22, padding: '1px 4px', fontSize: 10.5, width: 'auto', marginLeft: 'auto' }}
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
                      const midis = curVoicing.frets.map((f, i) => (f < 0 ? -1 : inst.midis[i] + f + capo)).filter(x => x >= 0)
                      if (midis.length) strum(midis, audio().currentTime, { spread: 0.03, gain: 0.75, sound: activeSound() })
                    }}
                    title="Strum this chord version"
                  >
                    ▶
                  </button>
                )}
              </div>
            )}

            {handMode === 'chord' ? (
              chordLiveHand && curVoicing ? (
                <div className="ov-hand-stage">
                  <FingerNeck
                    group={chordLiveHand.group}
                    next={null}
                    shiftSoon={false}
                    expected={[]}
                    nowNotes={chordLiveHand.activeNow}
                    nStr={inst.midis.length}
                    stringNames={stringNames}
                    label={`${activeSymbol} chord`}
                    chordLabel={activeSymbol}
                    mutedStrings={chordLiveHand.mutedStrings}
                    compact3d
                    height3d={menuHidden ? 260 : 230}
                    hideModeRow
                    minimalOverlay
                    presetOverride={camPreset}
                  />
                </div>
              ) : (
                <span className="small muted">No chord shape found for {activeSymbol}.</span>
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
                    cue={riffLiveHand.liveHand.cue}
                    nStr={inst.midis.length}
                    stringNames={stringNames}
                    label={`Live note ${riffLiveHand.label}`}
                    chordLabel={riffLiveHand.label}
                    compact3d
                    height3d={menuHidden ? 260 : 230}
                    hideModeRow
                    minimalOverlay
                    presetOverride={camPreset}
                  />
                </div>
              ) : (
                <div className="small muted" style={{ padding: '12px 6px' }}>
                  Tap <b>Ear</b> (or open the chord bar → <b>App Audio</b>) and play a clean guitar riff or YouTube/Songsterr demo — the 3D hand will track each note live.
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
                      nStr={inst.midis.length}
                      stringNames={stringNames}
                      label={curScaleBox.label}
                      chordLabel={curScaleBox.label}
                      compact3d
                      height3d={menuHidden ? 260 : 220}
                      hideModeRow
                      minimalOverlay
                      presetOverride={camPreset}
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
