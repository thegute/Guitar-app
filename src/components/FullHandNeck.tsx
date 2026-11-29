// Animated Full Hand + Wrist Fretboard Visualizer (Chordie-AI-style articulated wrist, palm, thumb & fingers).
// Smoothly interpolates at 60fps between chords, notes, and hand positions using computeHandPose / lerpHandPose.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { HandGroup, LiveHandNote } from '../play/handShape'
import { computeHandPose, lerpHandPose, type FingerPose, type HandPose } from '../hand/handPose'

const FINGER_COLORS = ['', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444']
const INLAY_FRETS = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21])

interface Props {
  group: HandGroup
  activeNow: { string: number; fret: number; finger: number }[]
  holdNotes?: LiveHandNote[]
  nextNotes?: LiveHandNote[]
  nStr: number
  stringNames: string[]
  label: string
  /** Semi-transparent glass hand so frets & strings remain crisp underneath */
  glass?: boolean
  /** Optional canvas width (defaults to 286 for floating cards, wider for Chords screen) */
  width?: number
  /** Show muted 'x' markers on unplayed strings when viewing a full chord voicing */
  showMutedStrings?: boolean
}

function fingerWidth(f: 1 | 2 | 3 | 4): [number, number] {
  // [proximal width, distal fingertip width]
  if (f === 1) return [12.8, 10.6]
  if (f === 2) return [13.2, 10.8]
  if (f === 3) return [12.2, 10.0]
  return [10.4, 8.6]
}

export function FullHandNeck({
  group,
  activeNow,
  holdNotes = [],
  nextNotes = [],
  nStr,
  stringNames,
  label,
  glass = false,
  width = 286,
  showMutedStrings = false,
}: Props) {
  const uid = useId().replace(/:/g, '')
  const targetPose = useMemo(
    () => computeHandPose({ group, activeNow, holdNotes, nextNotes, nStr, canvasWidth: width }),
    [group, activeNow, holdNotes, nextNotes, nStr, width],
  )

  // Smooth 60fps pose interpolation whenever notes/chords/positions change
  const [pose, setPose] = useState<HandPose>(targetPose)
  const poseRef = useRef<HandPose>(targetPose)
  poseRef.current = pose

  useEffect(() => {
    const startPose = poseRef.current
    // If neck fret window jumped or canvas resized, snap cleanly to avoid flying off-screen
    if (
      startPose.neck.loFret !== targetPose.neck.loFret ||
      startPose.neck.nStr !== targetPose.neck.nStr ||
      Math.abs(startPose.width - targetPose.width) > 4
    ) {
      setPose(targetPose)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const DUR = 175
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / DUR)
      setPose(lerpHandPose(startPose, targetPose, p))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [targetPose])

  const { neck } = pose
  const frets = neck.hiFret - neck.loFret + 1
  const strY = (s: number) => neck.top + 7 + s * neck.stringGap
  const fretCenterX = (f: number) => neck.left + (f - neck.loFret) * neck.fretWidth + neck.fretWidth * 0.5
  const tipX = (f: number) => neck.left + (f - neck.loFret) * neck.fretWidth + neck.fretWidth * 0.62

  // Open / muted string state
  const activeByString = new Map<number, number>()
  for (const n of activeNow) activeByString.set(n.string, n.fret)
  const handOpacity = glass ? 0.56 : 0.92

  // Sculpted forearm + wrist path connecting bottom edge -> wrist -> palm
  const { wristCenter: wc, forearmBase: fb, palmCenter: pc, palmRadiusX: prx, palmRadiusY: pry, wristWidth: ww } = pose
  const wristPath = [
    `M ${fb.x - ww * 0.64} ${fb.y}`,
    `Q ${wc.x - ww * 0.54} ${wc.y + 8}, ${pc.x - prx * 0.88} ${pc.y + pry * 0.35}`,
    `Q ${pc.x - prx * 1.02} ${pc.y - pry * 0.4}, ${pose.fingers[0].knuckle.x - 7} ${pose.fingers[0].knuckle.y}`,
    `L ${pose.fingers[3].knuckle.x + 7} ${pose.fingers[3].knuckle.y}`,
    `Q ${pc.x + prx * 1.04} ${pc.y - pry * 0.2}, ${pc.x + prx * 0.86} ${pc.y + pry * 0.45}`,
    `Q ${wc.x + ww * 0.56} ${wc.y + 8}, ${fb.x + ww * 0.68} ${fb.y}`,
    'Z',
  ].join(' ')

  // Render resting fingers first, then hovering, then pressed/barre fingers on top
  const sortedFingers = [...pose.fingers].sort((a, b) => a.pressDepth - b.pressDepth)

  return (
    <div className="full-hand-wrap stack" style={{ gap: 4 }} data-testid="full-hand-neck">
      <svg
        width={pose.width}
        height={pose.height}
        viewBox={`0 0 ${pose.width} ${pose.height}`}
        className="full-hand-svg"
        role="img"
        aria-label={`Full hand and wrist view: ${label}. ${pose.postureCue}`}
      >
        <defs>
          <linearGradient id={`wood-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#43291f" />
            <stop offset="45%" stopColor="#2e1b14" />
            <stop offset="100%" stopColor="#1e110c" />
          </linearGradient>
          <linearGradient id={`skin-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f0c3a0" />
            <stop offset="55%" stopColor="#d9a17a" />
            <stop offset="100%" stopColor="#b57c57" />
          </linearGradient>
          <linearGradient id={`skin-dark-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cf9670" />
            <stop offset="100%" stopColor="#9d6644" />
          </linearGradient>
          <linearGradient id={`wrist-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e5b18c" />
            <stop offset="58%" stopColor="#ca906a" />
            <stop offset="86%" stopColor="#a66f4c" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#8d5b3e" stopOpacity="0" />
          </linearGradient>
          <filter id={`hshadow-${uid}`} x="-15%" y="-15%" width="130%" height="135%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.6" floodColor="#000000" floodOpacity="0.48" />
          </filter>
        </defs>

        {/* 1. Thumb peeking behind TOP edge of the guitar neck (Low-E side) */}
        {pose.thumb.visiblePeek > 0.15 && (
          <g opacity={Math.min(1, pose.thumb.visiblePeek) * handOpacity}>
            <path
              d={`M ${pose.thumb.tip.x - 10} ${neck.top + 4}
                  Q ${pose.thumb.tip.x - 11} ${pose.thumb.tip.y - 3}, ${pose.thumb.tip.x} ${pose.thumb.tip.y - 3}
                  Q ${pose.thumb.tip.x + 11} ${pose.thumb.tip.y - 3}, ${pose.thumb.tip.x + 10} ${neck.top + 4} Z`}
              fill={`url(#skin-dark-${uid})`}
              stroke="rgba(68,36,20,0.45)"
              strokeWidth={0.9}
            />
            <ellipse
              cx={pose.thumb.tip.x}
              cy={pose.thumb.tip.y + 2}
              rx={5.5}
              ry={3.2}
              fill="rgba(255,235,220,0.22)"
            />
          </g>
        )}

        {/* 2. Fret numbers above neck */}
        {Array.from({ length: frets }, (_, i) => {
          const f = neck.loFret + i
          return (
            <text
              key={`fn-${f}`}
              x={fretCenterX(f)}
              y={neck.top - 10}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={700}
              fill="var(--muted, #a1a1aa)"
            >
              {f}
            </text>
          )
        })}

        {/* 3. Realistic Rosewood Fretboard */}
        <rect
          x={neck.left}
          y={neck.top}
          width={neck.width}
          height={neck.height}
          rx={3}
          fill={`url(#wood-${uid})`}
          stroke="rgba(255,255,255,0.14)"
          strokeWidth={1}
        />
        {/* Subtle wood grain lines */}
        {[0.22, 0.52, 0.78].map(g => (
          <line
            key={g}
            x1={neck.left + 2}
            x2={neck.left + neck.width - 2}
            y1={neck.top + g * neck.height}
            y2={neck.top + g * neck.height + 1.5}
            stroke="#000"
            strokeOpacity={0.18}
            strokeWidth={4}
          />
        ))}

        {/* Position inlays */}
        {Array.from({ length: frets }, (_, i) => {
          const f = neck.loFret + i
          if (!INLAY_FRETS.has(f)) return null
          const cx = fretCenterX(f)
          if (f % 12 === 0) {
            return (
              <g key={`in-${f}`} opacity={0.42}>
                <circle cx={cx} cy={neck.top + neck.height * 0.3} r={3.6} fill="#efe7d6" />
                <circle cx={cx} cy={neck.top + neck.height * 0.7} r={3.6} fill="#efe7d6" />
              </g>
            )
          }
          return <circle key={`in-${f}`} cx={cx} cy={neck.top + neck.height * 0.5} r={4} fill="#efe7d6" opacity={0.4} />
        })}

        {/* Fret wires & bone nut */}
        {Array.from({ length: frets + 1 }, (_, i) => {
          const fx = neck.left + i * neck.fretWidth
          const isNut = i === 0 && neck.loFret === 1
          return (
            <line
              key={`fw-${i}`}
              x1={fx}
              x2={fx}
              y1={neck.top}
              y2={neck.top + neck.height}
              stroke={isNut ? '#f3ead8' : '#b8b2a6'}
              strokeWidth={isNut ? 4 : 1.5}
              strokeOpacity={isNut ? 0.95 : 0.7}
            />
          )
        })}

        {/* Behind-neck X-Ray Thumb Pad indicator (shows exact thumb pressure point behind the neck!) */}
        <g opacity={glass ? 0.45 : 0.22}>
          <ellipse
            cx={pose.thumb.base.x}
            cy={pose.thumb.base.y}
            rx={9}
            ry={14}
            fill="none"
            stroke="#fbbf24"
            strokeWidth={1.3}
            strokeDasharray="3 2.5"
          />
          <text
            x={pose.thumb.base.x}
            y={pose.thumb.base.y + 3}
            textAnchor="middle"
            fontSize={7.5}
            fontWeight={800}
            fill="#fbbf24"
          >
            T
          </text>
        </g>

        {/* Strings (graduated thickness: Low E thick wound on TOP -> High e thin plain on BOTTOM) */}
        {Array.from({ length: neck.nStr }, (_, s) => {
          const y = strY(s)
          const gauge = 2.4 - (s / Math.max(1, neck.nStr - 1)) * 1.45
          const isWound = s < Math.ceil(neck.nStr / 2)
          const activeFret = activeByString.get(s)
          const isOpen = activeFret === 0
          const isMuted = showMutedStrings && activeFret === undefined
          return (
            <g key={`str-${s}`}>
              <text
                x={6}
                y={y + 3.2}
                fontSize={9.5}
                fontWeight={700}
                fill={isOpen ? '#4ade80' : 'var(--muted, #a1a1aa)'}
              >
                {stringNames[s] ?? s + 1}
              </text>
              <line
                x1={neck.left}
                x2={neck.left + neck.width}
                y1={y}
                y2={y}
                stroke={isOpen ? '#86efac' : isWound ? '#d4b483' : '#d4d4d8'}
                strokeWidth={gauge}
                strokeOpacity={isMuted ? 0.35 : 0.88}
              />
              {isOpen && (
                <circle cx={neck.left - 8} cy={y} r={3.6} fill="none" stroke="#4ade80" strokeWidth={1.6} />
              )}
              {isMuted && (
                <text x={neck.left - 8} y={y + 3.2} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#f87171">
                  ×
                </text>
              )}
            </g>
          )
        })}

        {/* Target contact glows directly on fretboard under pressed / hold / next notes */}
        {nextNotes.map(n => {
          if (n.fret < neck.loFret || n.fret > neck.hiFret) return null
          return (
            <circle
              key={`nxt-${n.string}-${n.fret}`}
              cx={tipX(n.fret)}
              cy={strY(n.string)}
              r={7.5}
              fill="none"
              stroke="#fbbf24"
              strokeWidth={1.6}
              strokeDasharray="2.5 2"
              opacity={0.85}
            />
          )
        })}
        {holdNotes.map(n => {
          if (n.fret < neck.loFret || n.fret > neck.hiFret) return null
          return (
            <circle
              key={`hld-${n.string}-${n.fret}`}
              cx={tipX(n.fret)}
              cy={strY(n.string)}
              r={8.5}
              fill="rgba(56,189,248,0.18)"
              stroke="#38bdf8"
              strokeWidth={1.8}
            />
          )
        })}
        {activeNow.map(n => {
          if (n.fret < neck.loFret || n.fret > neck.hiFret) return null
          const col = FINGER_COLORS[n.finger] || '#38bdf8'
          return (
            <circle
              key={`act-${n.string}-${n.fret}`}
              cx={tipX(n.fret)}
              cy={strY(n.string)}
              r={7.2}
              fill={col}
              fillOpacity={0.34}
              stroke={col}
              strokeWidth={1.6}
            />
          )
        })}

        {/* 4. Articulated Left Hand: Seamless Forearm + Wrist + Palm + 4 Sculpted Fingers */}
        <g opacity={handOpacity} filter={`url(#hshadow-${uid})`}>
          {/* Forearm + Wrist + Palm base */}
          <path
            d={wristPath}
            fill={`url(#wrist-${uid})`}
          />
          {/* Subtle wrist crease & palm highlight */}
          <path
            d={`M ${wc.x - ww * 0.36} ${wc.y} Q ${wc.x} ${wc.y + 4}, ${wc.x + ww * 0.38} ${wc.y - 1}`}
            fill="none"
            stroke="rgba(90,48,26,0.28)"
            strokeWidth={1.3}
            strokeLinecap="round"
          />
          <ellipse
            cx={pc.x}
            cy={pc.y - 4}
            rx={prx * 0.68}
            ry={pry * 0.48}
            fill="rgba(255,234,216,0.16)"
          />

          {/* 4 Continuous Sculpted Fingers (single curved Bezier path per finger — zero harsh seam circles) */}
          {sortedFingers.map((fp: FingerPose) => {
            const [pw, dw] = fingerWidth(fp.finger)
            const col = FINGER_COLORS[fp.finger]
            const isBarre = fp.state === 'barre' && fp.barreStart && fp.barreEnd
            const isActive = fp.state === 'pressed' || fp.state === 'barre' || fp.state === 'hold'
            const pathD = isBarre
              ? `M ${fp.knuckle.x} ${fp.knuckle.y + 4} Q ${fp.barreStart!.x} ${fp.barreStart!.y + 2}, ${fp.barreStart!.x} ${fp.barreStart!.y} L ${fp.barreEnd!.x} ${fp.barreEnd!.y}`
              : `M ${fp.knuckle.x} ${fp.knuckle.y + 4} Q ${fp.midJoint.x} ${fp.midJoint.y}, ${fp.tip.x} ${fp.tip.y}`

            return (
              <g key={`f-${fp.finger}`}>
                {/* Soft dark edge outline behind the continuous finger */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="rgba(72,38,20,0.42)"
                  strokeWidth={(isBarre ? dw + 2.8 : (pw + dw) * 0.5 + 1.8)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Main warm skin-tone sculpted finger */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={`url(#skin-${uid})`}
                  strokeWidth={isBarre ? dw + 1.2 : (pw + dw) * 0.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Soft specular highlight running down the top ridge of the finger */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="rgba(255,238,224,0.22)"
                  strokeWidth={Math.max(2.2, dw * 0.3)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Subtle colour aura along barre finger */}
                {isBarre && (
                  <line
                    x1={fp.barreStart!.x}
                    y1={fp.barreStart!.y}
                    x2={fp.barreEnd!.x}
                    y2={fp.barreEnd!.y}
                    stroke={col}
                    strokeWidth={dw + 2}
                    strokeLinecap="round"
                    strokeOpacity={0.22}
                  />
                )}
                {/* Subtle organic knuckle-crease tick (tiny, soft) */}
                {!isBarre && (
                  <line
                    x1={fp.midJoint.x - 3.2}
                    y1={fp.midJoint.y + 0.5}
                    x2={fp.midJoint.x + 3.2}
                    y2={fp.midJoint.y - 0.5}
                    stroke="rgba(105,56,30,0.26)"
                    strokeWidth={1}
                    strokeLinecap="round"
                  />
                )}

                {/* Fingertip badge (vivid color-coded ring when pressing, subtle muted dot when resting) */}
                <circle
                  cx={fp.tip.x}
                  cy={fp.tip.y}
                  r={isActive ? 6.2 : 4.6}
                  fill={isActive ? col : 'rgba(20,20,28,0.5)'}
                  stroke={fp.state === 'hold' ? '#38bdf8' : isActive ? '#ffffff' : 'rgba(255,255,255,0.38)'}
                  strokeWidth={fp.state === 'hold' ? 2 : 1.2}
                />
                <text
                  x={fp.tip.x}
                  y={fp.tip.y + 3.1}
                  textAnchor="middle"
                  fontSize={isActive ? 8.8 : 7.4}
                  fontWeight={800}
                  fill="#ffffff"
                >
                  {fp.finger}
                </text>
              </g>
            )
          })}
        </g>
      </svg>

      {/* Compact posture readout (wrist + thumb hint) */}
      <div className="full-hand-cue small muted" data-testid="full-hand-posture">
        <b>{pose.wristPosture === 'barre' ? 'Barre wrist' : pose.wristPosture === 'stretch' ? 'Stretch wrist' : 'Wrist'}:</b> {pose.postureCue}
      </div>
    </div>
  )
}
