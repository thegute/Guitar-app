// Master Fretboard Atlas Panel for KGuitar (Scales screen + Floating Overlay HUD):
//   - 3NPS (all 7 positions across 7 modes + Harmonic & Melodic Minor)
//   - 5 Pentatonic/Blues Boxes + Diagonal 2-3-2-3 Pentatonic Highway
//   - Close & Spread (Open) Triads by string set
//   - Arpeggios inside scale + CAGED with Root Octave Connector lines
//   - Diatonic Double-Stops (3rds & 6ths) + Shell Voicings (R-3-7)
//   - Guide-Tone & Next-Chord Voice-Leading Highlights + Live "You Are Here" Guitar Mic Pitch Dot
//   - 4 Dot Label Modes (Notes | Intervals | Fingers | Dots), Fret Focus, Capo 0-12, Lefty, Drone, tap-to-hear & 3D Hand Preview!
import { useEffect, useMemo, useRef, useState } from 'react'
import { PitchDetector } from 'pitchy'
import { FLATS, SHARPS, keyPrefersFlats, pc } from '../theory/notes'
import {
  ATLAS_ARPEGGIOS,
  ATLAS_SCALES,
  buildRootOctaveLinks,
  computeAtlasDots,
  type AtlasArpType,
  type AtlasDot,
  type AtlasModeId,
  type AtlasViewLayer,
  type DotLabelMode,
} from '../theory/atlasEngine'
import { useInstrument } from '../instrument'
import { playNote } from '../audio/pluck'
import { modalDrone } from '../audio/modalDrone'
import { Hand3DView } from '../components/Hand3DView'
import type { HandGroup, HandNote } from '../play/handShape'

const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

const LAYER_CHIPS: { id: AtlasViewLayer; label: string; short: string }[] = [
  { id: 'full', label: 'Full Neck', short: 'Full' },
  { id: '3nps', label: '3NPS (7 Pos)', short: '3NPS' },
  { id: 'pentBox', label: 'Pent Boxes', short: 'Boxes' },
  { id: 'diagonal', label: 'Diagonal 2-3', short: 'Diag' },
  { id: 'triads', label: 'Close Triads', short: 'Triads' },
  { id: 'spreadTriads', label: 'Spread Triads', short: 'Spread' },
  { id: 'arpeggio', label: 'Arpeggios', short: 'Arp' },
  { id: 'caged', label: 'CAGED', short: 'CAGED' },
  { id: 'doubleStops', label: 'Double-Stops', short: '3rds/6ths' },
  { id: 'shell', label: 'Shell R-3-7', short: 'Shell' },
]

const STRING_SET_LABELS = ['D-A-E', 'G-D-A', 'B-G-D', 'e-B-G']
const CAGED_NAMES = ['C', 'A', 'G', 'E', 'D']
const FRET_RANGES = [
  { id: 'full', label: '0–17', lo: 0, hi: 17 },
  { id: 'open', label: '0–5', lo: 0, hi: 5 },
  { id: 'mid', label: '5–12', lo: 5, hi: 12 },
  { id: 'high', label: '12–22', lo: 12, hi: 22 },
] as const

export interface MasterAtlasPanelProps {
  compact?: boolean
  externalRoot?: string
  externalMinor?: boolean
  externalCapo?: number
  onRootChange?: (root: string) => void
}

function dotColors(role: AtlasDot['role']): { fill: string; stroke: string; text: string } {
  switch (role) {
    case 'live': return { fill: '#22c55e', stroke: '#dcfce7', text: '#052e16' }
    case 'root': return { fill: '#ef4444', stroke: '#fee2e2', text: '#ffffff' }
    case 'resolve': return { fill: '#ec4899', stroke: '#fce7f3', text: '#ffffff' }
    case 'guide': return { fill: '#f59e0b', stroke: '#fef3c7', text: '#111827' }
    case 'chord': return { fill: '#38bdf8', stroke: '#e0f2fe', text: '#082f49' }
    case 'blue': return { fill: '#a855f7', stroke: '#f3e8ff', text: '#ffffff' }
    default: return { fill: '#1e293b', stroke: '#64748b', text: '#e2e8f0' }
  }
}

export function MasterAtlasPanel({
  compact = false,
  externalRoot,
  externalMinor,
  externalCapo,
  onRootChange,
}: MasterAtlasPanelProps) {
  const inst = useInstrument()
  const [rootKey, setRootKey] = useState(externalRoot || 'A')
  const [scaleId, setScaleId] = useState<AtlasModeId>(externalMinor === false ? 'ionian' : 'minorPent')
  const [layer, setLayer] = useState<AtlasViewLayer>(compact ? '3nps' : '3nps')
  const [posIndex, setPosIndex] = useState(0)
  const [arpType, setArpType] = useState<AtlasArpType>(externalMinor === false ? 'maj7' : 'm7')
  const [triadQuality, setTriadQuality] = useState<'maj' | 'min' | 'dim' | 'aug'>(externalMinor === false ? 'maj' : 'min')
  const [doubleStopKind, setDoubleStopKind] = useState<'3rds' | '6ths'>('3rds')
  const [labelMode, setLabelMode] = useState<DotLabelMode>('intervals')
  const [fretFocus, setFretFocus] = useState<'full' | 'open' | 'mid' | 'high'>(compact ? 'mid' : 'full')
  const [showArpOverlay, setShowArpOverlay] = useState(true)
  const [showOctaveLines, setShowOctaveLines] = useState(true)
  const [nextChord, setNextChord] = useState('')
  const [capo, setCapo] = useState(externalCapo ?? 0)
  const [lefty, setLefty] = useState(false)
  const [micOn, setMicOn] = useState(false)
  const [liveMidi, setLiveMidi] = useState<number | null>(null)
  const [liveLabel, setLiveLabel] = useState('')
  const [show3D, setShow3D] = useState(false)

  const micCleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (externalRoot) setRootKey(externalRoot)
  }, [externalRoot])

  useEffect(() => {
    if (typeof externalCapo === 'number') setCapo(externalCapo)
  }, [externalCapo])

  useEffect(() => {
    if (externalMinor === undefined) return
    setTriadQuality(externalMinor ? 'min' : 'maj')
    setArpType(externalMinor ? 'm7' : 'maj7')
  }, [externalMinor])

  useEffect(() => () => { micCleanupRef.current?.() }, [])

  const toggleLiveMic = async () => {
    if (micOn) {
      micCleanupRef.current?.()
      micCleanupRef.current = null
      setMicOn(false)
      setLiveMidi(null)
      setLiveLabel('')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctor()
      if (ctx.state === 'suspended') await ctx.resume()
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 2048
      src.connect(analyser)
      const detector = PitchDetector.forFloat32Array(2048)
      const buf = new Float32Array(2048)
      let raf = 0
      let running = true
      let lastHit = 0

      const loop = () => {
        if (!running) return
        analyser.getFloatTimeDomainData(buf)
        let rms = 0
        for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i]
        rms = Math.sqrt(rms / buf.length)
        const [hz, clarity] = detector.findPitch(buf, ctx.sampleRate)
        if (rms > 0.012 && clarity > 0.84 && hz >= 65 && hz <= 1350) {
          const m = Math.round(69 + 12 * Math.log2(hz / 440))
          lastHit = performance.now()
          setLiveMidi(m)
          setLiveLabel(`${SHARPS[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`)
        } else if (performance.now() - lastHit > 380) {
          setLiveMidi(null)
          setLiveLabel('')
        }
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
      micCleanupRef.current = () => {
        running = false
        cancelAnimationFrame(raf)
        stream.getTracks().forEach(t => t.stop())
        void ctx.close()
      }
      setMicOn(true)
    } catch {
      setMicOn(false)
    }
  }

  const tuning = inst.midis
  const nStr = tuning.length
  const flats = keyPrefersFlats(rootKey, scaleId.includes('min') || scaleId === 'aeolian' || scaleId === 'dorian' || scaleId === 'phrygian' || scaleId === 'blues')
  const rangeDef = FRET_RANGES.find(r => r.id === fretFocus) ?? FRET_RANGES[0]
  const loFret = rangeDef.lo
  const hiFret = rangeDef.hi
  const nextRoot = nextChord ? nextChord.replace(/m$/, '') : null
  const nextMinor = nextChord.endsWith('m')

  const allDots = useMemo(
    () =>
      computeAtlasDots({
        rootKey,
        scaleId,
        layer,
        posIndex,
        arpType,
        triadQuality,
        doubleStopKind,
        tuning,
        capo,
        flats,
        maxFret: Math.max(17, hiFret),
        showArpOverlay,
        nextChordRoot: nextRoot,
        nextChordMinor: nextMinor,
        liveMidi,
      }),
    [rootKey, scaleId, layer, posIndex, arpType, triadQuality, doubleStopKind, tuning, capo, flats, hiFret, showArpOverlay, nextRoot, nextMinor, liveMidi],
  )

  const visibleDots = useMemo(
    () => allDots.filter(d => d.fret >= loFret && d.fret <= hiFret),
    [allDots, loFret, hiFret],
  )

  const octaveLinks = useMemo(() => {
    if (!showOctaveLines && layer !== 'caged') return []
    return buildRootOctaveLinks(rootKey, tuning, capo, hiFret).filter(
      l => l.f1 >= loFret && l.f1 <= hiFret && l.f2 >= loFret && l.f2 <= hiFret,
    )
  }, [showOctaveLines, layer, rootKey, tuning, capo, loFret, hiFret])

  const nextChordChoices = useMemo(() => {
    const names = flats ? FLATS : SHARPS
    const r = pc(rootKey)
    const isMin = scaleId === 'minorPent' || scaleId === 'blues' || scaleId === 'aeolian' || scaleId === 'dorian' || scaleId === 'harmMinor'
    if (isMin) {
      return [
        { label: `${names[(r + 5) % 12]}m (iv)`, val: `${names[(r + 5) % 12]}m` },
        { label: `${names[(r + 7) % 12]}m (v)`, val: `${names[(r + 7) % 12]}m` },
        { label: `${names[(r + 7) % 12]} (V)`, val: `${names[(r + 7) % 12]}` },
        { label: `${names[(r + 3) % 12]} (bIII)`, val: `${names[(r + 3) % 12]}` },
      ]
    }
    return [
      { label: `${names[(r + 5) % 12]} (IV)`, val: `${names[(r + 5) % 12]}` },
      { label: `${names[(r + 7) % 12]} (V)`, val: `${names[(r + 7) % 12]}` },
      { label: `${names[(r + 9) % 12]}m (vi)`, val: `${names[(r + 9) % 12]}m` },
      { label: `${names[(r + 2) % 12]}m (ii)`, val: `${names[(r + 2) % 12]}m` },
    ]
  }, [rootKey, scaleId, flats])

  const preview3D = useMemo(() => {
    const fretted = visibleDots.filter(d => d.fret > 0).sort((a, b) => a.fret - b.fret || a.string - b.string)
    const anchor = fretted[0]?.fret ?? 1
    const winNotes = visibleDots.filter(d => d.fret === 0 || (d.fret >= anchor && d.fret <= anchor + 4))
    const byStr = new Map<number, AtlasDot>()
    for (const d of winNotes) {
      if (!byStr.has(d.string) || d.role === 'root') byStr.set(d.string, d)
    }
    const chosen = Array.from(byStr.values()).sort((a, b) => a.string - b.string)
    const notes: HandNote[] = chosen.map(d => ({
      string: d.string,
      fret: d.fret,
      finger: d.fret === 0 ? 0 : d.finger ?? Math.min(4, Math.max(1, d.fret - anchor + 1)),
    }))
    const group: HandGroup = { from: 0, to: 1, base: anchor, open: anchor <= 1 && chosen.every(d => d.fret <= 4), notes }
    return { group, activeNow: notes }
  }, [visibleDots])

  const fretCount = Math.max(1, hiFret - loFret + 1)
  const svgW = Math.max(compact ? 350 : 620, fretCount * (compact ? 34 : 44) + 52)
  const svgH = Math.max(compact ? 142 : 184, nStr * (compact ? 21 : 28) + 36)
  const padL = 32
  const padR = 14
  const padT = 18
  const padB = 22
  const boardW = svgW - padL - padR
  const boardH = svgH - padT - padB
  const fretW = boardW / fretCount
  const strGap = boardH / Math.max(1, nStr - 1)
  const fx = (f: number) => {
    const raw = padL + (f - loFret + 0.5) * fretW
    return lefty ? svgW - raw : raw
  }
  const sy = (s: number) => padT + (nStr - 1 - s) * strGap
  const inlays = [3, 5, 7, 9, 12, 15, 17, 19, 21]
  const dotText = (d: AtlasDot) =>
    labelMode === 'dots' ? '' : labelMode === 'notes' ? d.noteName : labelMode === 'fingers' ? (d.fret === 0 ? 'O' : String(d.finger ?? '')) : d.intervalLabel

  return (
    <div className="stack" style={{ gap: compact ? 6 : 9 }} data-testid="master-atlas-panel">
      {/* Row 1: Key + Scale + Live Dot + Drone + 3D Hand */}
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          className="select sm"
          style={{ width: 'auto', minWidth: 66 }}
          aria-label="Atlas Key"
          value={rootKey}
          onChange={e => { setRootKey(e.target.value); onRootChange?.(e.target.value) }}
        >
          {ROOTS.map(r => <option key={r} value={r}>Key {r}</option>)}
        </select>

        <select
          className="select sm"
          style={{ width: 'auto', minWidth: 122 }}
          aria-label="Atlas Scale"
          value={scaleId}
          onChange={e => setScaleId(e.target.value as AtlasModeId)}
        >
          {ATLAS_SCALES.map(s => <option key={s.id} value={s.id}>{compact ? s.short : s.label}</option>)}
        </select>

        <button
          type="button"
          className={`btn sm${micOn ? ' primary' : ''}`}
          onClick={() => void toggleLiveMic()}
          title="Live 'You Are Here' guitar pitch dot on the neck"
        >
          {micOn ? `🎙 ${liveLabel || 'Live'}` : '🎙 Live Dot'}
        </button>

        {!compact && (
          <>
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                if (modalDrone.isPlaying()) modalDrone.stop()
                else modalDrone.start(pc(rootKey))
              }}
            >
              🎵 Drone
            </button>
            <button
              type="button"
              className={`btn sm${show3D ? ' primary' : ''}`}
              onClick={() => setShow3D(v => !v)}
            >
              ✋ {show3D ? 'Hide 3D' : '3D Hand'}
            </button>
          </>
        )}
      </div>

      {/* Row 2: All 10 Atlas Layer Chips */}
      <div className="row" style={{ gap: 4, overflowX: 'auto', flexWrap: compact ? 'nowrap' : 'wrap', paddingBottom: 2 }}>
        {LAYER_CHIPS.map(c => (
          <button
            key={c.id}
            type="button"
            className={`btn sm${layer === c.id ? ' primary' : ''}`}
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            onClick={() => {
              setLayer(c.id)
              if (c.id === '3nps' && !ATLAS_SCALES.find(s => s.id === scaleId)?.sevenNote) {
                setScaleId(scaleId === 'majorPent' ? 'ionian' : 'aeolian')
              }
            }}
          >
            {compact ? c.short : c.label}
          </button>
        ))}
      </div>

      {/* Row 3: Position / String Set / Quality / Labels */}
      <div className="row" style={{ gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
        {layer === '3nps' && [0, 1, 2, 3, 4, 5, 6].map(i => (
          <button key={i} type="button" className={`btn sm${posIndex === i ? ' primary' : ''}`} onClick={() => setPosIndex(i)}>
            P{i + 1}
          </button>
        ))}

        {(layer === 'pentBox' || layer === 'caged') && [0, 1, 2, 3, 4].map(i => (
          <button key={i} type="button" className={`btn sm${posIndex % 5 === i ? ' primary' : ''}`} onClick={() => setPosIndex(i)}>
            {layer === 'caged' ? CAGED_NAMES[i] : `Box ${i + 1}`}
          </button>
        ))}

        {(layer === 'triads' || layer === 'spreadTriads') && (
          <>
            {(['maj', 'min', 'dim', 'aug'] as const).map(q => (
              <button key={q} type="button" className={`btn sm${triadQuality === q ? ' primary' : ''}`} onClick={() => setTriadQuality(q)}>
                {q.toUpperCase()}
              </button>
            ))}
            {STRING_SET_LABELS.map((lbl, idx) => (
              <button key={lbl} type="button" className={`btn sm${posIndex % 4 === idx ? ' primary' : ''}`} onClick={() => setPosIndex(idx)}>
                {lbl}
              </button>
            ))}
          </>
        )}

        {layer === 'doubleStops' && (
          <>
            <button type="button" className={`btn sm${doubleStopKind === '3rds' ? ' primary' : ''}`} onClick={() => setDoubleStopKind('3rds')}>3rds</button>
            <button type="button" className={`btn sm${doubleStopKind === '6ths' ? ' primary' : ''}`} onClick={() => setDoubleStopKind('6ths')}>6ths</button>
          </>
        )}

        {(layer === 'arpeggio' || layer === 'shell' || showArpOverlay) && (
          <select className="select sm" style={{ width: 'auto' }} aria-label="Atlas Arpeggio" value={arpType} onChange={e => setArpType(e.target.value as AtlasArpType)}>
            {ATLAS_ARPEGGIOS.map(a => <option key={a.id} value={a.id}>Arp: {a.label}</option>)}
          </select>
        )}

        <div className="row" style={{ gap: 3, marginLeft: 'auto' }}>
          {(['notes', 'intervals', 'fingers', 'dots'] as DotLabelMode[]).map(m => (
            <button key={m} type="button" className={`btn sm${labelMode === m ? ' primary' : ''}`} onClick={() => setLabelMode(m)}>
              {m === 'notes' ? 'Notes' : m === 'intervals' ? '1-3-5' : m === 'fingers' ? '1-2-3-4' : '●'}
            </button>
          ))}
        </div>
      </div>

      {/* Row 4 (Full mode): Frets, Arp Overlay, Octave Lines, Next-Chord Target, Capo, Lefty */}
      {!compact && (
        <div className="row" style={{ gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
          {FRET_RANGES.map(r => (
            <button key={r.id} type="button" className={`btn sm${fretFocus === r.id ? ' primary' : ''}`} onClick={() => setFretFocus(r.id)}>
              Fr {r.label}
            </button>
          ))}
          <button type="button" className={`btn sm${showArpOverlay ? ' primary' : ''}`} onClick={() => setShowArpOverlay(v => !v)}>
            Arp Overlay
          </button>
          <button type="button" className={`btn sm${showOctaveLines ? ' primary' : ''}`} onClick={() => setShowOctaveLines(v => !v)}>
            Octaves
          </button>
          <select className="select sm" style={{ width: 'auto' }} aria-label="Resolve To Next Chord" value={nextChord} onChange={e => setNextChord(e.target.value)}>
            <option value="">Resolve → Off</option>
            {nextChordChoices.map(c => <option key={c.val} value={c.val}>Resolve → {c.label}</option>)}
          </select>
          <select className="select sm" style={{ width: 'auto' }} aria-label="Atlas Capo" value={capo} onChange={e => setCapo(Number(e.target.value))}>
            {Array.from({ length: 13 }, (_, i) => <option key={i} value={i}>{i === 0 ? 'Capo 0' : `Capo ${i}`}</option>)}
          </select>
          <button type="button" className={`btn sm${lefty ? ' primary' : ''}`} onClick={() => setLefty(v => !v)}>
            Lefty
          </button>
        </div>
      )}

      {/* Interactive SVG Fretboard */}
      <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', borderRadius: 10, border: '1px solid var(--hairline)', background: '#0b1019', padding: '4px 2px' }}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', minWidth: compact ? 320 : 540, height: 'auto', display: 'block' }}>
          <rect x={padL} y={padT - 5} width={boardW} height={boardH + 10} rx={5} fill="#0a0e17" />
          {inlays.filter(f => f >= loFret && f <= hiFret).map(f => (
            f === 12 ? (
              <g key={`in-${f}`}>
                <circle cx={fx(f)} cy={padT + boardH * 0.28} r={3.5} fill="rgba(148,163,184,0.22)" />
                <circle cx={fx(f)} cy={padT + boardH * 0.72} r={3.5} fill="rgba(148,163,184,0.22)" />
              </g>
            ) : <circle key={`in-${f}`} cx={fx(f)} cy={padT + boardH * 0.5} r={3.5} fill="rgba(148,163,184,0.22)" />
          ))}

          {Array.from({ length: fretCount + 1 }, (_, i) => {
            const fNum = loFret + i
            const x = lefty ? svgW - (padL + i * fretW) : padL + i * fretW
            const isNut = loFret === 0 && i === 0
            return (
              <g key={`fw-${i}`}>
                <line x1={x} y1={padT - 5} x2={x} y2={padT + boardH + 5} stroke={isNut ? '#f8fafc' : '#334155'} strokeWidth={isNut ? 4 : 1.4} />
                {i < fretCount && (
                  <text x={fx(fNum)} y={svgH - 5} textAnchor="middle" fill="#64748b" fontSize={10} fontWeight={700}>
                    {fNum === 0 ? 'O' : fNum}
                  </text>
                )}
              </g>
            )
          })}

          {Array.from({ length: nStr }, (_, s) => {
            const y = sy(s)
            const openLbl = SHARPS[(((tuning[s] ?? 40) + capo) % 12 + 12) % 12]
            return (
              <g key={`str-${s}`}>
                <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#64748b" strokeOpacity={0.7} strokeWidth={1 + ((nStr - 1 - s) * 0.24)} />
                <text x={lefty ? svgW - 14 : 15} y={y + 3.5} textAnchor="middle" fill="#94a3b8" fontSize={10} fontWeight={800}>
                  {openLbl}
                </text>
              </g>
            )
          })}

          {octaveLinks.map((lnk, idx) => (
            <line key={`oct-${idx}`} x1={fx(lnk.f1)} y1={sy(lnk.s1)} x2={fx(lnk.f2)} y2={sy(lnk.s2)} stroke="#ef4444" strokeOpacity={0.34} strokeWidth={1.6} strokeDasharray="4 3" />
          ))}

          {visibleDots.map((d, idx) => {
            const cx = fx(d.fret)
            const cy = sy(d.string)
            const col = dotColors(d.role)
            const r = d.role === 'live' ? 11.2 : d.role === 'root' || d.role === 'resolve' ? 10 : d.role === 'guide' || d.role === 'chord' ? 9 : 8
            return (
              <g key={`dot-${d.string}-${d.fret}-${idx}`} onClick={() => playNote(d.midi)} style={{ cursor: 'pointer' }}>
                {d.role === 'live' && <circle cx={cx} cy={cy} r={14.5} fill="none" stroke="#22c55e" strokeWidth={2} strokeOpacity={0.8} />}
                {d.role === 'resolve' && <circle cx={cx} cy={cy} r={13} fill="none" stroke="#ec4899" strokeWidth={1.6} strokeDasharray="3 2" />}
                <circle cx={cx} cy={cy} r={r} fill={col.fill} stroke={col.stroke} strokeWidth={d.role === 'root' || d.role === 'live' ? 2 : 1.3} />
                {labelMode !== 'dots' && (
                  <text x={cx} y={cy + 3.3} textAnchor="middle" fill={col.text} fontSize={dotText(d).length > 2 ? 7.6 : 9} fontWeight={900}>
                    {dotText(d)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>

      <p className="small muted" style={{ margin: 0 }}>
        <b style={{ color: '#ef4444' }}>●</b> Root · <b style={{ color: '#f59e0b' }}>●</b> Guide (3/7) · <b style={{ color: '#38bdf8' }}>●</b> Chord/Arp
        {nextChord ? <> · <b style={{ color: '#ec4899' }}>●</b> Resolve → {nextChord}</> : null}
        {micOn ? <> · <b style={{ color: '#22c55e' }}>●</b> Your Guitar</> : null} · Tap any dot to hear it.
      </p>

      {show3D && !compact && (
        <div style={{ borderRadius: 10, border: '1px solid var(--hairline)', padding: 8 }}>
          <Hand3DView
            group={preview3D.group}
            activeNow={preview3D.activeNow}
            nStr={nStr}
            chordLabel={`${rootKey} ${LAYER_CHIPS.find(l => l.id === layer)?.short ?? ''}`}
            height={220}
            leftHandedOverride={lefty}
          />
        </div>
      )}
    </div>
  )
}
