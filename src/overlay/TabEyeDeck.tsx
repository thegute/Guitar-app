// Self-Contained Floating Hand Pro "Tab Eye + Grab & Loop + Speed Ramp + Riff Pocket" Deck:
//   - Works 100% inside the floating overlay window (never kicks you out to full KGuitar!)
//   - Auto-Capo Detection banner (cross-checks on-screen tab vs live audio!)
//   - Live Chord-Shape & Sounding-Chord badge over the mini tab strip
//   - 1-tap "🔁 Grab & Loop" freezes the tab + captured YouTube audio, pauses YouTube,
//     and loops right here at 50%–100% with ⚡ Auto Speed-Ramp (+5% every 2 loops),
//     🔔 4-Beat Count-In click, A/B range, ◀/▶ scrub, optional 🎯 Wait-for-Me,
//     📤 Copy ASCII Tab Card, and ★ Save to the standalone Riff Pocket!
import { useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../audio/engine'
import { activeSound, playNote } from '../audio/pluck'
import {
  DEMO_CAPO_TAB,
  deleteOverlayRiff,
  formatStepsAsAsciiTab,
  inferChordForTabWindow,
  loadOverlayRiffs,
  saveOverlayRiff,
  type OverlayTabStep,
  type RollingPcmRing,
  type SavedOverlayRiff,
} from './tabVision'

export type LoopSoundMode = 'synth' | 'clip' | 'mute'

interface Props {
  isNative: boolean
  supportsTabVision: boolean
  tabVisionOn: boolean
  aimBoxLocked: boolean
  visionStatus: string
  /** Tab Eye readout: pictures a second, which reader */
  eyeStats?: string
  steps: OverlayTabStep[]
  stepIdx: number
  onStepIdx: (idx: number) => void
  onLoadSteps: (steps: OverlayTabStep[], opts?: { capo?: number; tuningId?: string; bpm?: number; frozen?: boolean }) => void
  frozen: boolean
  onSetFrozen: (f: boolean) => void
  capo: number
  detectedCapo: number | null
  onApplyDetectedCapo: (c: number) => void
  onDismissDetectedCapo: () => void
  tuningId: string
  tuningMidis: number[]
  bpm: number
  onToggleVision: () => void
  onOpenAimBox: () => void
  onClearAimBox: () => void
  onPauseVideo: () => void
  pcmRing: RollingPcmRing
  waitForMe: boolean
  onToggleWaitForMe: () => void
  /** Incremented by Bluetooth footswitch (M-Vave) to trigger grab/play/step hands-free */
  pedalAction?: { seq: number; kind: 'toggle' | 'prev' | 'next' | 'restart' } | null
}

const SPEEDS = [0.5, 0.65, 0.75, 0.85, 1] as const

/** Crisp woody metronome tick for 4-beat count-in before slowed loop starts. */
function playCountClick(accent: boolean) {
  try {
    const ctx = audio()
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(accent ? 1180 : 820, now)
    g.gain.setValueAtTime(0.001, now)
    g.gain.exponentialRampToValueAtTime(accent ? 0.28 : 0.18, now + 0.006)
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065)
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.07)
  } catch { /* ignore */ }
}

export function TabEyeDeck({
  isNative,
  supportsTabVision,
  tabVisionOn,
  aimBoxLocked,
  visionStatus,
  eyeStats,
  steps,
  stepIdx,
  onStepIdx,
  onLoadSteps,
  frozen,
  onSetFrozen,
  capo,
  detectedCapo,
  onApplyDetectedCapo,
  onDismissDetectedCapo,
  tuningId,
  tuningMidis,
  bpm,
  onToggleVision,
  onOpenAimBox,
  onClearAimBox,
  onPauseVideo,
  pcmRing,
  waitForMe,
  onToggleWaitForMe,
  pedalAction,
}: Props) {
  const [looping, setLooping] = useState(false)
  const [speed, setSpeed] = useState<number>(0.75)
  const [rampOn, setRampOn] = useState(false)
  const [rampPass, setRampPass] = useState(0)
  const [countInOn, setCountInOn] = useState(false)
  const [countBeat, setCountBeat] = useState<number | null>(null)
  const [soundMode, setSoundMode] = useState<LoopSoundMode>('synth')
  const [loopA, setLoopA] = useState<number>(0)
  const [loopB, setLoopB] = useState<number | null>(null)
  const [clipPcm, setClipPcm] = useState<Float32Array | null>(null)
  const [showPocket, setShowPocket] = useState(false)
  const [riffs, setRiffs] = useState<SavedOverlayRiff[]>(() => loadOverlayRiffs())
  const [toast, setToast] = useState('')

  const clipNodeRef = useRef<AudioBufferSourceNode | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stepIdxRef = useRef(stepIdx)
  const speedRef = useRef(speed)
  const rampOnRef = useRef(rampOn)
  const rampPassRef = useRef(0)
  stepIdxRef.current = stepIdx
  speedRef.current = speed
  rampOnRef.current = rampOn

  const maxIdx = Math.max(0, steps.length - 1)
  const effA = Math.max(0, Math.min(maxIdx, loopA))
  const effB = loopB === null ? maxIdx : Math.max(effA, Math.min(maxIdx, loopB))

  const flashToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(t => (t === msg ? '' : t)), 2200)
  }

  // Infer the underlying chord shape + concert chord of the current tab bar!
  const tabChordTag = useMemo(
    () => inferChordForTabWindow(steps, stepIdx, tuningMidis, capo, false),
    [steps, stepIdx, tuningMidis, capo],
  )

  // Reset A/B bounds cleanly when a brand-new tab strip arrives
  useEffect(() => {
    setLoopA(0)
    setLoopB(null)
  }, [steps.length])

  const stopClipAudio = () => {
    if (clipNodeRef.current) {
      try { clipNodeRef.current.stop() } catch { /* done */ }
      try { clipNodeRef.current.disconnect() } catch { /* done */ }
      clipNodeRef.current = null
    }
  }

  // Play a single tab step through KGuitar's clean guitar engine (respecting tuning + capo!)
  const soundStep = (idx: number) => {
    const st = steps[idx]
    if (!st || !st.notes.length) return
    const ctx = audio()
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime
    const snd = activeSound()
    st.notes.forEach((n, k) => {
      const midi = (tuningMidis[n.string] ?? 40) + n.fret + capo
      playNote(midi, now + k * 0.012, 0.72, undefined, { sound: snd, skipLiveHand: true })
    })
  }

  // Loop playback engine (with optional 4-Beat Count-In + Auto Speed-Ramp +5% every 2 passes!)
  useEffect(() => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
    stopClipAudio()
    setCountBeat(null)
    if (!looping || !steps.length || waitForMe) return

    let alive = true

    const startClipIfNeeded = (spd: number) => {
      stopClipAudio()
      if (soundMode === 'clip' && clipPcm && clipPcm.length > 1600) {
        try {
          const ctx = audio()
          if (ctx.state === 'suspended') void ctx.resume()
          const ab = ctx.createBuffer(1, clipPcm.length, pcmRing.sampleRate)
          ab.copyToChannel(clipPcm as Float32Array<ArrayBuffer>, 0)
          const src = ctx.createBufferSource()
          src.buffer = ab
          src.loop = true
          src.playbackRate.value = spd
          src.connect(ctx.destination)
          src.start()
          clipNodeRef.current = src
        } catch { /* fallback silently */ }
      }
    }

    const runStep = (idx: number) => {
      if (!alive) return
      const cur = idx < effA || idx > effB ? effA : idx
      onStepIdx(cur)
      if (soundMode === 'synth') soundStep(cur)
      const durBeats = steps[cur]?.dur ?? 0.5
      const curSpd = speedRef.current
      const ms = Math.max(120, Math.round((durBeats * (60 / Math.max(40, bpm)) * 1000) / Math.max(0.25, curSpd)))
      const wrapped = cur >= effB
      const next = wrapped ? effA : cur + 1

      if (wrapped && rampOnRef.current && curSpd < 1) {
        rampPassRef.current += 1
        setRampPass(rampPassRef.current)
        if (rampPassRef.current >= 2) {
          rampPassRef.current = 0
          setRampPass(0)
          const bumped = Math.min(1, Math.round((curSpd + 0.05) * 100) / 100)
          speedRef.current = bumped
          setSpeed(bumped)
          if (clipNodeRef.current) clipNodeRef.current.playbackRate.value = bumped
        }
      }
      timerRef.current = setTimeout(() => runStep(next), ms)
    }

    const beginMain = () => {
      if (!alive) return
      setCountBeat(null)
      startClipIfNeeded(speedRef.current)
      runStep(stepIdxRef.current < effA || stepIdxRef.current > effB ? effA : stepIdxRef.current)
    }

    if (countInOn) {
      const beatMs = Math.max(250, Math.round(((60 / Math.max(40, bpm)) * 1000) / Math.max(0.4, speedRef.current)))
      let b = 1
      const tickCount = () => {
        if (!alive) return
        if (b <= 4) {
          setCountBeat(b)
          playCountClick(b === 1)
          b++
          timerRef.current = setTimeout(tickCount, beatMs)
        } else {
          beginMain()
        }
      }
      tickCount()
    } else {
      beginMain()
    }

    return () => {
      alive = false
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
      stopClipAudio()
      setCountBeat(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looping, speed, soundMode, effA, effB, bpm, capo, waitForMe, countInOn, steps])

  const handleGrabAndLoop = () => {
    if (frozen && looping) {
      setLooping(false)
      return
    }
    const targetSteps = steps.length ? steps : DEMO_CAPO_TAB
    if (!steps.length) {
      onLoadSteps(DEMO_CAPO_TAB, { capo: capo || 4, frozen: true })
    } else {
      onSetFrozen(true)
    }
    if (pcmRing.secondsAvailable() >= 1.5) {
      setClipPcm(pcmRing.snapshot(10))
    }
    if (isNative) onPauseVideo()
    setLoopA(0)
    setLoopB(targetSteps.length - 1)
    onStepIdx(0)
    rampPassRef.current = 0
    setRampPass(0)
    setLooping(true)
  }

  const handleUnfreeze = () => {
    setLooping(false)
    onSetFrozen(false)
  }

  const handleSaveToPocket = () => {
    if (!steps.length) return
    const slice = steps.slice(effA, effB + 1)
    const chordNote = tabChordTag ? ` ${tabChordTag.shapeChord}` : ''
    const label = `${capo > 0 ? `Capo ${capo}` : 'Tab'}${chordNote} (${slice.length} steps)`
    setRiffs(saveOverlayRiff({
      name: label,
      capo,
      tuningId,
      bpm,
      steps: slice,
    }))
    flashToast('Saved to Riff Pocket!')
  }

  const copyAsciiCard = (targetSteps: OverlayTabStep[], targetCapo: number, title: string) => {
    const ascii = formatStepsAsAsciiTab(targetSteps, tuningMidis, targetCapo, title)
    const fallbackCopy = () => {
      try {
        const ta = document.createElement('textarea')
        ta.value = ascii
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      } catch { /* ignore */ }
      flashToast('Copied ASCII Tab Card!')
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(ascii).then(() => flashToast('Copied ASCII Tab Card!')).catch(fallbackCopy)
    } else {
      fallbackCopy()
    }
  }

  const stepBy = (delta: number) => {
    if (!steps.length) return
    const next = ((stepIdx + delta) % steps.length + steps.length) % steps.length
    onStepIdx(next)
    if (soundMode !== 'mute') soundStep(next)
  }

  // Handle hands-free Bluetooth footswitch commands (M-Vave Chocolate / Page-Turner)
  const lastPedalSeq = useRef(0)
  useEffect(() => {
    if (!pedalAction || pedalAction.seq === lastPedalSeq.current) return
    lastPedalSeq.current = pedalAction.seq
    if (pedalAction.kind === 'toggle') handleGrabAndLoop()
    else if (pedalAction.kind === 'prev') stepBy(-1)
    else if (pedalAction.kind === 'next') stepBy(1)
    else if (pedalAction.kind === 'restart') onStepIdx(effA)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedalAction])

  const nStr = tuningMidis.length || 6
  const visibleStart = Math.max(0, Math.min(Math.max(0, steps.length - 10), stepIdx - 4))
  const visibleSteps = steps.slice(visibleStart, visibleStart + 10)

  return (
    <div className="stack" style={{ gap: 5 }} data-testid="ov-tab-eye-deck">
      {/* 🎯 Auto-Capo Detection Banner (cross-checking on-screen tab vs live audio!) */}
      {detectedCapo !== null && detectedCapo !== capo && (
        <div
          className="row"
          style={{
            gap: 6,
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '4px 7px',
            borderRadius: 7,
            background: 'rgba(245,158,11,0.18)',
            border: '1px solid #f59e0b',
            fontSize: 11,
          }}
          data-testid="ov-auto-capo-banner"
        >
          <span>🎯 <b>Capo {detectedCapo}</b> detected from audio!</span>
          <div className="row" style={{ gap: 4 }}>
            <button className="ov-chip now" onClick={() => onApplyDetectedCapo(detectedCapo)} data-testid="ov-apply-capo">
              Apply
            </button>
            <button className="ov-chip" onClick={onDismissDetectedCapo} aria-label="Dismiss capo suggestion">×</button>
          </div>
        </div>
      )}

      {/* Row 1: Watch Tab + Aim Box + Grab & Loop + Saved Pocket */}
      <div className="row" style={{ gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          className={`ov-chip${tabVisionOn && !frozen ? ' now' : ''}`}
          onClick={onToggleVision}
          data-testid="ov-watch-tab"
          title={supportsTabVision ? 'Read the 6-line guitar tab directly off YouTube / Songsterr' : 'Load a Capo-4 fingerstyle demo tab to preview Tab Eye'}
        >
          {tabVisionOn ? '● Watching Tab' : '👁 Watch Tab'}
        </button>

        {supportsTabVision && (
          <button
            className={`ov-chip${aimBoxLocked ? ' now' : ''}`}
            onClick={aimBoxLocked ? onClearAimBox : onOpenAimBox}
            data-testid="ov-aim-box"
            title={aimBoxLocked ? 'Aim Box locked on tab — tap to reset to Auto' : 'Drag a frame over the YouTube tab strip for laser-accurate reading'}
          >
            {aimBoxLocked ? '🎯 Aim Locked ×' : '🎯 Aim Box'}
          </button>
        )}

        <button
          className={`ov-chip${frozen ? ' now' : ''}`}
          onClick={handleGrabAndLoop}
          data-testid="ov-grab-loop"
          title="Freeze this tab section, pause YouTube, and loop it right here at 50%–100% speed"
        >
          {frozen && looping ? '■ Pause Loop' : '🔁 Grab & Loop'}
        </button>

        {frozen && (
          <button className="ov-chip" onClick={handleUnfreeze} data-testid="ov-live-resume" title="Return to live YouTube tracking">
            Live
          </button>
        )}

        <button
          className={`ov-chip${showPocket ? ' now' : ''}`}
          onClick={() => setShowPocket(v => !v)}
          data-testid="ov-pocket-btn"
          style={{ marginLeft: 'auto' }}
          title="Saved Riff Pocket (self-contained inside this widget)"
        >
          📂 {riffs.length}
        </button>
      </div>

      {/* Live Chord-Shape & Count-In Status Strip above Mini Tab */}
      {steps.length > 0 && (tabChordTag || countBeat !== null || rampOn) && (
        <div className="row small" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 10.5, padding: '0 2px' }}>
          {tabChordTag && (
            <span data-testid="ov-tab-chord-tag" style={{ color: '#ffd35c', fontWeight: 600 }}>
              🎼 {capo > 0 ? `Shape: ${tabChordTag.shapeChord} · Sounds: ${tabChordTag.soundingChord}` : `Chord: ${tabChordTag.shapeChord}`}
            </span>
          )}
          {countBeat !== null && (
            <span style={{ color: '#4ade80', fontWeight: 700 }}>🔔 Count-in: {countBeat}…</span>
          )}
          {rampOn && looping && (
            <span className="muted" style={{ marginLeft: 'auto' }}>⚡ Ramp {Math.round(speed * 100)}% ({rampPass + 1}/2)</span>
          )}
        </div>
      )}

      {/* Live Mini Tab Strip (tap any beat column to jump the 3D Hand right there!) */}
      {steps.length > 0 ? (
        <div
          className="row"
          style={{
            gap: 2,
            overflowX: 'auto',
            padding: '4px 5px',
            borderRadius: 7,
            background: 'rgba(10, 14, 28, 0.72)',
            border: '1px solid rgba(155, 92, 255, 0.35)',
          }}
          data-testid="ov-mini-tab"
        >
          {visibleSteps.map((st, offset) => {
            const absIdx = visibleStart + offset
            const isNow = absIdx === stepIdx
            const inRange = absIdx >= effA && absIdx <= effB
            return (
              <button
                key={absIdx}
                onClick={() => {
                  onStepIdx(absIdx)
                  if (soundMode !== 'mute') soundStep(absIdx)
                }}
                data-testid={`ov-tab-col-${absIdx}`}
                style={{
                  minWidth: 26,
                  padding: '2px 3px',
                  borderRadius: 5,
                  border: isNow ? '1.5px solid #ffd35c' : '1px solid rgba(255,255,255,0.1)',
                  background: isNow ? 'rgba(255,211,92,0.22)' : inRange ? 'rgba(124,238,255,0.08)' : 'transparent',
                  color: '#fff',
                  fontFamily: 'monospace',
                  fontSize: 10,
                  lineHeight: 1.15,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  cursor: 'pointer',
                }}
              >
                {Array.from({ length: nStr }, (_, row) => {
                  const sIdx = nStr - 1 - row // top row = high e
                  const hit = st.notes.find(n => n.string === sIdx)
                  return (
                    <span
                      key={row}
                      style={{
                        color: hit ? (isNow ? '#ffd35c' : '#7ceeff') : 'rgba(255,255,255,0.22)',
                        fontWeight: hit ? 700 : 400,
                      }}
                    >
                      {hit ? hit.fret : '·'}
                    </span>
                  )
                })}
              </button>
            )
          })}
        </div>
      ) : (
        /* ✨ 2-Step First-Run Quick-Start Setup Card + Instant Demo Button */
        <div
          className="stack"
          style={{
            gap: 5,
            padding: '7px 8px',
            borderRadius: 8,
            background: 'rgba(14, 18, 36, 0.72)',
            border: '1px solid rgba(124, 238, 255, 0.25)',
            fontSize: 11,
          }}
          data-testid="ov-quickstart"
        >
          <div><b>Quick Start (2 taps):</b></div>
          <div className="muted" style={{ lineHeight: 1.35 }}>
            1. Open any YouTube / Songsterr tab &amp; tap <b>👁 Watch Tab</b>.<br />
            2. Use <b>🎯 Aim Box</b> to frame the tab strip, or tap <b>🔁 Grab &amp; Loop</b> to drill it slowly!
          </div>
          {visionStatus && <div style={{ color: '#7ceeff', fontSize: 10.5 }}>{visionStatus}</div>}
          {eyeStats && <div style={{ color: '#9aa7b8', fontSize: 9.5 }}>{eyeStats}</div>}
          <div className="row" style={{ gap: 5 }}>
            <button
              className="ov-chip now"
              onClick={() => onLoadSteps(DEMO_CAPO_TAB, { capo: 4, frozen: true })}
              data-testid="ov-try-demo"
            >
              ✨ Try Demo Capo-4 Tab
            </button>
          </div>
        </div>
      )}

      {/* Self-Contained Slow-Down, Auto Speed-Ramp, Count-In & A-B Loop Controls */}
      {steps.length > 0 && (
        <div
          className="stack"
          style={{
            gap: 4,
            padding: '5px 6px',
            borderRadius: 8,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
          data-testid="ov-loop-controls"
        >
          {/* Play / Step Scrub / Speed Pills */}
          <div className="row" style={{ gap: 3, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              className={`ov-chip${looping ? ' now' : ''}`}
              onClick={() => { onSetFrozen(true); setLooping(l => !l) }}
              data-testid="ov-loop-play"
            >
              {looping ? '■' : '▶'}
            </button>
            <button className="ov-chip" onClick={() => stepBy(-1)} data-testid="ov-step-prev" aria-label="Previous tab step">◀</button>
            <button className="ov-chip" onClick={() => stepBy(1)} data-testid="ov-step-next" aria-label="Next tab step">▶</button>

            <div className="seg" role="group" aria-label="Loop speed" style={{ marginLeft: 2 }}>
              {SPEEDS.map(sp => (
                <button
                  key={sp}
                  aria-pressed={Math.abs(speed - sp) < 0.02}
                  onClick={() => setSpeed(sp)}
                  data-testid={`ov-speed-${Math.round(sp * 100)}`}
                  style={{ minHeight: 20, fontSize: 10, padding: '1px 5px' }}
                >
                  {Math.round(sp * 100)}%
                </button>
              ))}
            </div>
          </div>

          {/* A-B Range + Ramp + Count-In + Audio Mode + Wait-For-Me + Copy + Save */}
          <div className="row" style={{ gap: 3, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              className={`ov-chip${effA > 0 ? ' now' : ''}`}
              onClick={() => setLoopA(stepIdx)}
              data-testid="ov-set-a"
              title="Set loop start A to current step"
            >
              A:{effA + 1}
            </button>
            <button
              className={`ov-chip${loopB !== null && effB < maxIdx ? ' now' : ''}`}
              onClick={() => setLoopB(Math.max(effA, stepIdx))}
              data-testid="ov-set-b"
              title="Set loop end B to current step"
            >
              B:{effB + 1}
            </button>
            {(effA > 0 || (loopB !== null && effB < maxIdx)) && (
              <button className="ov-chip" onClick={() => { setLoopA(0); setLoopB(null) }}>Full</button>
            )}

            <button
              className={`ov-chip${rampOn ? ' now' : ''}`}
              onClick={() => { setRampOn(r => !r); rampPassRef.current = 0; setRampPass(0) }}
              data-testid="ov-ramp-btn"
              title="Auto Speed-Ramp: increases speed +5% every 2 clean loops up to 100%"
            >
              ⚡ Ramp
            </button>

            <button
              className={`ov-chip${countInOn ? ' now' : ''}`}
              onClick={() => setCountInOn(c => !c)}
              data-testid="ov-countin-btn"
              title="4-beat count-in click before loop starts"
            >
              🔔 4-Ct
            </button>

            <button
              className="ov-chip"
              onClick={() => setSoundMode(m => (m === 'synth' ? (clipPcm ? 'clip' : 'mute') : m === 'clip' ? 'mute' : 'synth'))}
              data-testid="ov-sound-mode"
              title="Switch loop audio between Clean Guitar Tab Synth, Captured YouTube Audio, or Visual Hand Only"
            >
              {soundMode === 'synth' ? '🎸 Tab' : soundMode === 'clip' ? '🎵 YT' : '🔇 Visual'}
            </button>

            <button
              className={`ov-chip${waitForMe ? ' now' : ''}`}
              onClick={onToggleWaitForMe}
              data-testid="ov-wait-me"
              title="Wait on each step until your real guitar hits the note"
            >
              🎯 Wait
            </button>

            <button
              className="ov-chip"
              onClick={() => copyAsciiCard(steps.slice(effA, effB + 1), capo, tabChordTag ? `${tabChordTag.shapeChord} Riff` : 'YouTube Riff')}
              data-testid="ov-copy-tab"
              title="Copy clean ASCII tab card (with Capo & Tuning) to clipboard"
            >
              📤
            </button>

            <button
              className="ov-chip"
              onClick={handleSaveToPocket}
              data-testid="ov-save-riff"
              style={{ marginLeft: 'auto' }}
              title="Save this loop into your floating Riff Pocket"
            >
              ★ Save
            </button>
          </div>
          {toast && <span className="small" style={{ color: '#4ade80', fontSize: 10.5 }} data-testid="ov-toast">{toast}</span>}
        </div>
      )}

      {/* Standalone Saved Riff Pocket Drawer */}
      {showPocket && (
        <div
          className="stack"
          style={{
            gap: 4,
            padding: 6,
            borderRadius: 8,
            background: 'rgba(14, 18, 36, 0.92)',
            border: '1px solid rgba(155, 92, 255, 0.45)',
          }}
          data-testid="ov-riff-pocket"
        >
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <b className="small" style={{ fontSize: 11 }}>📂 Saved Riff Pocket (standalone)</b>
            <button className="ov-chip" onClick={() => setShowPocket(false)}>✕</button>
          </div>
          {riffs.length === 0 ? (
            <span className="small muted" style={{ fontSize: 10.5 }}>No saved riffs yet — tap ★ Save after grabbing any tab section.</span>
          ) : (
            riffs.map(r => (
              <div key={r.id} className="row" style={{ gap: 4, alignItems: 'center', justifyContent: 'space-between' }}>
                <button
                  className="ov-chip"
                  style={{ flex: 1, textAlign: 'left' }}
                  onClick={() => {
                    onLoadSteps(r.steps, { capo: r.capo, tuningId: r.tuningId, bpm: r.bpm, frozen: true })
                    setShowPocket(false)
                  }}
                >
                  {r.name} · {r.bpm} BPM
                </button>
                <button
                  className="ov-chip"
                  onClick={() => copyAsciiCard(r.steps, r.capo, r.name)}
                  aria-label="Copy ASCII tab card"
                  title="Copy ASCII tab"
                >
                  📤
                </button>
                <button
                  className="ov-chip"
                  onClick={() => setRiffs(deleteOverlayRiff(r.id))}
                  aria-label="Delete saved riff"
                >
                  🗑
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
