// Interactive 3D Left-Hand & Roasted Flame Maple Stratocaster Neck (Three.js).
// Features a real 25-bone sculpted human hand, 6-in-line Stratocaster headstock with the owner's
// mirror-chrome Brandy medallion, 360° drag-to-rotate + pinch/scroll zoom, Reset + camera presets
// (Default, Player POV, Back of Neck), LEFT/RIGHT mirror toggle, Glass X-ray toggle, Slow-Mo,
// glowing KGuitar finger-coded strings (with unused/muted strings grayed out) & 3D finger rings,
// and a crisp mini vertical chord diagram tucked in the top-left corner.
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { HandGroup, LiveHandNote } from '../play/handShape'
import { buildStratGuitar3D, FINGER_HEX, parseHeadstockDisplay, type BuiltGuitar3D } from '../hand/guitar3dScene'
import { createHand3DRig, type Hand3DRig } from '../hand/hand3dRig'

export type CameraPreset = 'default' | 'player' | 'back' | 'top'

export interface Hand3DViewProps {
  group: HandGroup
  activeNow: { string: number; fret: number; finger: number }[]
  holdNotes?: LiveHandNote[]
  nextNotes?: LiveHandNote[]
  nStr?: number
  chordLabel?: string
  /** Optional muted strings list (e.g. [0] for Open C, [0, 1] for Open D) */
  mutedStrings?: number[]
  /** notes tapped with the picking hand: lit in their own colour, the fretting hand doesn't reach for them */
  tapNotes?: LiveHandNote[]
  glass?: boolean
  /** Optional ghost/glass opacity (0.25..0.95, default 0.74) */
  glassOpacity?: number
  onToggleGlass?: (glass: boolean) => void
  /** Height in pixels (default 300) */
  height?: number
  /** Compact mode hides extra preset chips when inside a small floating card */
  compact?: boolean
  /** Initial camera preset (defaults to 'default') */
  initialPreset?: CameraPreset
  /** Optional coaching cue override (e.g. from Play tab, Flow Coach, Triads, or Arpeggios) */
  cue?: string
  /** Optional hide controls for clean static mockups */
  hideControls?: boolean
  /** Hide floating camera & left/right overlay buttons on the 3D canvas (when controlled by a slim dropdown bar) */
  minimalOverlay?: boolean
  /** Controlled camera preset from an external slim dropdown */
  presetOverride?: CameraPreset
  /** Controlled left-handed mirror state from an external slim dropdown */
  leftHandedOverride?: boolean
  /** Incrementing nonce triggers a camera reset from an external slim dropdown */
  resetNonce?: number
  /** Optional callback fired once the 3D hand GLB & Brandy texture finish rendering */
  onReady?: () => void
}

const GUITAR_TILT_Z = (36 * Math.PI) / 180 // Exact reference diagonal neck angle
const PLAYER_TILT_Z = (128 * Math.PI) / 180 // True guitarist Player POV: headstock top-left, body bottom-right!

function stageTiltForPreset(preset: CameraPreset, mirrorX: number): number {
  return (preset === 'player' ? PLAYER_TILT_Z : GUITAR_TILT_Z) * mirrorX
}

/** Computes camera position & lookAt target in stage space for each preset, centered on `focusX`. */
function cameraForPreset(preset: CameraPreset, focusX: number, mirrorX: number): { pos: THREE.Vector3; target: THREE.Vector3; stageTiltZ: number } {
  // Near open position, bias gently toward the Strat headstock + Brandy badge; up the neck (frets 5-17), stay dead-centered!
  const openBlend = Math.max(0, Math.min(1, (focusX + 0.16) / 0.11))
  const headBias = 0.006 + openBlend * 0.050
  const txLocal = Math.min(0.022, focusX + headBias)
  const localTarget = new THREE.Vector3(txLocal, -0.012, 0.002)
  let localOffset: THREE.Vector3

  if (preset === 'player') {
    // True guitarist Player POV (tilted open like looking down at your own guitar on your lap):
    // Headstock up-left, body down-right, Low-E & side dots on the left/near side, thumb & forearm behind neck,
    // fingers wrapping over from the right — angled open ~45° so ALL 6 strings, frets & glowing LEDs are crystal clear!
    localTarget.set(focusX - 0.006, -0.004, 0.002)
    localOffset = new THREE.Vector3(-0.17, +0.245, +0.235)
  } else if (preset === 'back') {
    // Back of Neck view showing thumb anchor & wrist posture cleanly
    localTarget.set(focusX + openBlend * 0.025, -0.010, 0.002)
    localOffset = new THREE.Vector3(-0.015, -0.012, -0.37)
  } else if (preset === 'top') {
    // Straight-on fretboard verification view (checks exact fingertip-to-string & fret contact!)
    localTarget.set(focusX + 0.01, 0, 0.003)
    localOffset = new THREE.Vector3(0.0, 0.0, 0.28)
  } else {
    // Exact reference studio angle: body-side (-X) & slightly elevated (+Y) so the palm sits
    // cleanly below the High-e edge and the fingertip pads + glowing fret LEDs are 100% unobstructed!
    localOffset = new THREE.Vector3(-0.225, +0.035, 0.295)
  }

  const stageTiltZ = stageTiltForPreset(preset, mirrorX)
  const rot = new THREE.Euler(0, 0, stageTiltZ)
  const target = localTarget.clone().multiply(new THREE.Vector3(mirrorX, 1, 1)).applyEuler(rot)
  const pos = localTarget.clone().add(localOffset).multiply(new THREE.Vector3(mirrorX, 1, 1)).applyEuler(rot)
  return { pos, target, stageTiltZ }
}

/** Crisp vertical mini chord/fret diagram + clear Fret Position badge tucked in the top-left corner. */
function MiniChordCorner({
  chordLabel,
  group,
  activeNow,
  holdNotes = [],
  nStr,
  mutedStrings,
  compact = false,
}: {
  chordLabel?: string
  group: HandGroup
  activeNow: { string: number; fret: number; finger: number }[]
  holdNotes?: LiveHandNote[]
  nStr: number
  mutedStrings?: number[]
  compact?: boolean
}) {
  const combined = [...holdNotes, ...activeNow]
  const allNotes = combined.length ? combined : group.notes
  const fretted = allNotes.filter(n => n.fret > 0)
  const minFret = fretted.length ? Math.min(...fretted.map(n => n.fret)) : Math.max(1, group.base || 1)
  const maxFret = fretted.length ? Math.max(...fretted.map(n => n.fret)) : minFret + 2
  const baseFret = Math.max(1, group.base || minFret)
  const startFret = group.open && maxFret <= 4 ? 1 : (maxFret <= 4 && baseFret <= 1 ? 1 : Math.max(1, Math.min(minFret, baseFret)))
  const fretsShown = Math.max(4, maxFret - startFret + 1)
  const fretPill = startFret === 1 ? 'Open · Fr 1–4' : `Fret ${startFret}`

  const noteByStr = new Map<number, { fret: number; finger: number }>()
  for (const n of allNotes) {
    const prev = noteByStr.get(n.string)
    if (!prev || n.fret > prev.fret) noteByStr.set(n.string, { fret: n.fret, finger: n.finger })
  }
  const mutedSet = new Set(mutedStrings ?? [])
  if (!mutedStrings && allNotes.length > 0) {
    for (let s = 0; s < nStr; s++) {
      if (!noteByStr.has(s)) mutedSet.add(s)
    }
  }

  const W = compact ? 72 : 88
  const H = compact ? 86 : 104
  const padL = startFret > 1 ? (compact ? 18 : 22) : (compact ? 11 : 13)
  const padR = compact ? 9 : 11
  const padT = compact ? 20 : 24
  const padB = compact ? 8 : 10
  const gridW = W - padL - padR
  const gridH = H - padT - padB
  const strX = (s: number) => padL + (nStr > 1 ? (s / (nStr - 1)) * gridW : gridW / 2)
  const fretY = (idx: number) => padT + (idx / fretsShown) * gridH
  const barre = group.barre && group.barre.strings.length >= 2 ? group.barre : null

  return (
    <div
      style={{
        position: 'absolute',
        top: compact ? 7 : 10,
        left: compact ? 7 : 10,
        zIndex: 4,
        background: 'rgba(15, 18, 24, 0.88)',
        border: '1px solid rgba(255,255,255,0.14)',
        borderRadius: 10,
        padding: compact ? '4px 5px 3px' : '5px 7px 4px',
        backdropFilter: 'blur(6px)',
        pointerEvents: 'none',
        boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
      }}
    >
      {chordLabel && (
        <div
          style={{
            textAlign: 'center',
            fontSize: compact ? 11.5 : 13,
            fontWeight: 800,
            color: '#f8fafc',
            letterSpacing: '0.02em',
            lineHeight: 1.1,
            marginBottom: 2,
            maxWidth: W + 8,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {chordLabel}
        </div>
      )}
      <div
        data-testid="hand3d-fret-badge"
        style={{
          textAlign: 'center',
          fontSize: compact ? 8.5 : 9.5,
          fontWeight: 800,
          letterSpacing: '0.03em',
          color: startFret > 1 ? '#7dd3fc' : '#94a3b8',
          background: startFret > 1 ? 'rgba(56,189,248,0.16)' : 'rgba(148,163,184,0.12)',
          border: `1px solid ${startFret > 1 ? 'rgba(56,189,248,0.38)' : 'rgba(148,163,184,0.22)'}`,
          borderRadius: 999,
          padding: '1px 5px',
          marginBottom: 2,
          lineHeight: 1.2,
        }}
      >
        {fretPill}
      </div>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }}>
        {startFret === 1 ? (
          <rect x={padL - 1} y={padT - 3} width={gridW + 2} height={4} rx={1.5} fill="#d1d5db" />
        ) : (
          <text x={1} y={padT + 11} fontSize={compact ? 7.5 : 8.5} fontWeight={800} fill="#7dd3fc">{startFret}fr</text>
        )}

        {Array.from({ length: fretsShown + 1 }, (_, i) => (
          <line
            key={`f${i}`}
            x1={padL}
            y1={fretY(i)}
            x2={padL + gridW}
            y2={fretY(i)}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth={1}
          />
        ))}

        {/* Vertical strings: glowing in KGuitar finger color when used, warm silver when open, grayed out when muted */}
        {Array.from({ length: nStr }, (_, s) => {
          const n = noteByStr.get(s)
          const isMuted = mutedSet.has(s) && !n
          const col = n && n.fret > 0
            ? FINGER_HEX[Math.max(1, Math.min(4, n.finger))]
            : n && n.fret === 0
              ? '#e2e8f0'
              : '#475569'
          const sx = strX(s)
          return (
            <g key={`s${s}`}>
              <line
                x1={sx}
                y1={padT}
                x2={sx}
                y2={padT + gridH}
                stroke={col}
                strokeWidth={n && n.fret > 0 ? 1.9 : n && n.fret === 0 ? 1.3 : 1.0}
                opacity={isMuted ? 0.32 : 0.94}
              />
              {/* Open O or Muted X above nut */}
              {isMuted ? (
                <text x={sx} y={padT - 8} textAnchor="middle" fontSize={9} fontWeight={700} fill="#94a3b8">×</text>
              ) : n && n.fret === 0 ? (
                <circle cx={sx} cy={padT - 11} r={3.2} fill="none" stroke="#cbd5e1" strokeWidth={1.3} />
              ) : null}
            </g>
          )
        })}

        {/* Barre bar */}
        {barre && barre.fret >= startFret && barre.fret < startFret + fretsShown && (() => {
          const sMin = Math.min(...barre.strings)
          const sMax = Math.max(...barre.strings)
          const y = fretY(barre.fret - startFret + 0.5)
          const col = FINGER_HEX[Math.max(1, Math.min(4, barre.finger))]
          return (
            <rect
              x={strX(sMin) - 5.5}
              y={y - 5.5}
              width={strX(sMax) - strX(sMin) + 11}
              height={11}
              rx={5.5}
              fill={col}
              opacity={0.94}
            />
          )
        })()}

        {/* Numbered finger dots */}
        {Array.from(noteByStr.entries()).map(([s, n]) => {
          if (n.fret <= 0) return null
          const row = n.fret - startFret
          if (row < 0 || row >= fretsShown) return null
          const sx = strX(s)
          const sy = fretY(row + 0.5)
          const col = FINGER_HEX[Math.max(1, Math.min(4, n.finger))]
          return (
            <g key={`dot${s}`}>
              <circle cx={sx} cy={sy} r={6.1} fill={col} stroke="#0f172a" strokeWidth={1} />
              {n.finger >= 1 && n.finger <= 4 && (
                <text x={sx} y={sy + 3} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#fff">
                  {n.finger}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function Hand3DView({
  group,
  activeNow,
  holdNotes = [],
  nextNotes = [],
  nStr = 6,
  chordLabel,
  mutedStrings,
  tapNotes = [],
  glass = true,
  glassOpacity = 0.74,
  onToggleGlass,
  height = 300,
  compact = false,
  initialPreset = 'default',
  cue,
  hideControls = false,
  minimalOverlay = false,
  presetOverride,
  leftHandedOverride,
  resetNonce = 0,
  onReady,
}: Hand3DViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const [preset, setPreset] = useState<CameraPreset>(presetOverride ?? initialPreset)
  const [leftHanded, setLeftHanded] = useState(!!leftHandedOverride)
  const [slowMo, setSlowMo] = useState(false)
  const [localGlass, setLocalGlass] = useState(glass)
  const [postureCue, setPostureCue] = useState('Relaxed wrist · fingers arched onto tips')
  const [webglError, setWebglError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [narrowWidth, setNarrowWidth] = useState(false)
  const uiCompact = compact || narrowWidth

  useEffect(() => { setLocalGlass(glass) }, [glass])

  const rigRef = useRef<Hand3DRig | null>(null)
  const guitarRef = useRef<BuiltGuitar3D | null>(null)
  const stageRef = useRef<THREE.Group | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const desiredCamPos = useRef<THREE.Vector3 | null>(null)
  const desiredCamTarget = useRef<THREE.Vector3 | null>(null)
  const desiredStageTiltZ = useRef<number | null>(null)
  const userOrbitedRef = useRef(false)
  const lastCamFocusXRef = useRef<number | null>(null)
  const slowRef = useRef(slowMo)
  slowRef.current = slowMo
  const leftRef = useRef(leftHanded)
  leftRef.current = leftHanded
  const presetRef = useRef(preset)
  presetRef.current = preset
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady

  const latestPoseRef = useRef({ group, activeNow, holdNotes, nextNotes, nStr, mutedStrings, tapNotes })
  latestPoseRef.current = { group, activeNow, holdNotes, nextNotes, nStr, mutedStrings, tapNotes }

  const poseKey = useMemo(
    () => `${nStr}|${group.base}|${group.barre ? `${group.barre.fret}:${group.barre.finger}:${group.barre.strings.join(',')}` : ''}|${activeNow.map(n => `${n.string}:${n.fret}:${n.finger}`).join(',')}|${holdNotes.map(n => `${n.string}:${n.fret}`).join(',')}|${(mutedStrings ?? []).join(',')}|${tapNotes.map(n => `${n.string}:${n.fret}`).join(',')}`,
    [nStr, group, activeNow, holdNotes, mutedStrings, tapNotes],
  )

  const snapCameraToPreset = (p: CameraPreset, mirror: boolean, immediate = false) => {
    const focusX = rigRef.current?.focusX ?? -0.075
    lastCamFocusXRef.current = focusX
    const mx = mirror ? -1 : 1
    const { pos, target, stageTiltZ } = cameraForPreset(p, focusX, mx)
    if (immediate && cameraRef.current && controlsRef.current) {
      if (stageRef.current) stageRef.current.rotation.z = stageTiltZ
      guitarRef.current?.setLabelOrientation(stageTiltZ, mx)
      cameraRef.current.position.copy(pos)
      controlsRef.current.target.copy(target)
      controlsRef.current.update()
      desiredCamPos.current = null
      desiredCamTarget.current = null
      desiredStageTiltZ.current = null
    } else {
      desiredCamPos.current = pos
      desiredCamTarget.current = target
      desiredStageTiltZ.current = stageTiltZ
    }
  }

  /** Smoothly pans along the neck only when hand position shifts zones, preserving custom user rotation/zoom. */
  const followFocusShift = () => {
    const focusX = rigRef.current?.focusX ?? -0.075
    const prevX = lastCamFocusXRef.current
    if (prevX !== null && Math.abs(focusX - prevX) < 0.024) return
    lastCamFocusXRef.current = focusX
    if (!userOrbitedRef.current) {
      snapCameraToPreset(presetRef.current, leftRef.current, false)
      return
    }
    if (prevX !== null && cameraRef.current && controlsRef.current && stageRef.current) {
      const mx = leftRef.current ? -1 : 1
      const dx = (focusX - prevX) * mx
      const shift = new THREE.Vector3(dx, 0, 0).applyEuler(new THREE.Euler(0, 0, stageRef.current.rotation.z))
      desiredCamPos.current = cameraRef.current.position.clone().add(shift)
      desiredCamTarget.current = controlsRef.current.target.clone().add(shift)
      desiredStageTiltZ.current = null
    }
  }

  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    let cancelled = false
    let rafId = 0

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true })
    } catch {
      setWebglError('3D view is unavailable on this browser.')
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(el.clientWidth || 360, el.clientHeight || height)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.98
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    el.innerHTML = ''
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#121316')

    const pmrem = new THREE.PMREMGenerator(renderer)
    const roomEnv = new RoomEnvironment()
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture
    roomEnv.dispose()
    scene.environment = envTex

    // Sculptural studio 3-point lighting: clear finger separation & soft fretboard shadows
    const hemi = new THREE.HemisphereLight(0xd8e0ec, 0x100d0c, 0.28)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfff4ea, 1.52)
    keyLight.position.set(0.18, 0.56, 0.38)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.camera.near = 0.1
    keyLight.shadow.camera.far = 1.6
    keyLight.shadow.camera.left = -0.32
    keyLight.shadow.camera.right = 0.32
    keyLight.shadow.camera.top = 0.32
    keyLight.shadow.camera.bottom = -0.32
    keyLight.shadow.bias = -0.0004
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xbccae0, 0.24)
    fillLight.position.set(-0.48, -0.22, 0.36)
    scene.add(fillLight)

    const rimLight = new THREE.DirectionalLight(0xfff1e2, 0.44)
    rimLight.position.set(0.26, 0.38, -0.44)
    scene.add(rimLight)

    const camera = new THREE.PerspectiveCamera(32, (el.clientWidth || 360) / (el.clientHeight || height), 0.02, 4)
    cameraRef.current = camera

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minDistance = 0.14
    controls.maxDistance = 0.78
    controls.enablePan = true
    controls.addEventListener('start', () => {
      userOrbitedRef.current = true
      desiredCamPos.current = null
      desiredCamTarget.current = null
      desiredStageTiltZ.current = null
    })
    controlsRef.current = controls

    const stage = new THREE.Group()
    const initMx = leftRef.current ? -1 : 1
    stage.scale.set(initMx, 1, 1)
    stage.rotation.z = stageTiltForPreset(presetRef.current, initMx)
    scene.add(stage)
    stageRef.current = stage

    const guitar = buildStratGuitar3D(nStr)
    guitar.setLabelOrientation(stage.rotation.z, initMx)
    stage.add(guitar.root)
    guitarRef.current = guitar

    snapCameraToPreset(presetRef.current, leftRef.current, true)

    createHand3DRig().then(rig => {
      if (cancelled) {
        rig.dispose()
        return
      }
      stage.add(rig.root)
      rigRef.current = rig
      rig.setGlass(localGlass, glassOpacity)
      const p = latestPoseRef.current
      rig.setPoseTarget(p, true)
      ;(window as unknown as { __hand3dDiagnostics?: unknown }).__hand3dDiagnostics = rig.getDiagnostics()
      const lit = [...p.holdNotes, ...p.activeNow]
      guitar.highlightNotes([...(lit.length ? lit : p.group.notes), ...p.tapNotes], p.mutedStrings)
      setPostureCue(rig.postureCue)
      snapCameraToPreset(presetRef.current, leftRef.current, true)
      setReady(true)
      requestAnimationFrame(() => {
        if (!cancelled) onReadyRef.current?.()
      })
    }).catch(err => {
      if (!cancelled) setWebglError(err instanceof Error ? err.message : 'Could not load 3D hand model.')
    })

    setNarrowWidth((el.clientWidth || 360) < 440)
    const ro = new ResizeObserver(() => {
      if (!el) return
      const w = Math.max(120, el.clientWidth)
      const h = Math.max(120, el.clientHeight)
      setNarrowWidth(w < 440)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    ro.observe(el)

    let lastT = performance.now()
    const tick = (now: number) => {
      if (cancelled) return
      rafId = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - lastT) / 1000)
      lastT = now

      if (rigRef.current) {
        rigRef.current.update(dt, slowRef.current ? 0.35 : 1)
      }
      const k = 1 - Math.exp(-dt * 9)
      if (desiredStageTiltZ.current !== null && stageRef.current) {
        const diff = desiredStageTiltZ.current - stageRef.current.rotation.z
        stageRef.current.rotation.z += diff * k
        if (Math.abs(diff) < 0.002) {
          stageRef.current.rotation.z = desiredStageTiltZ.current
          desiredStageTiltZ.current = null
        }
        guitarRef.current?.setLabelOrientation(stageRef.current.rotation.z, leftRef.current ? -1 : 1)
      }
      if (desiredCamPos.current && desiredCamTarget.current) {
        camera.position.lerp(desiredCamPos.current, k)
        controls.target.lerp(desiredCamTarget.current, k)
        if (camera.position.distanceTo(desiredCamPos.current) < 0.001) {
          desiredCamPos.current = null
          desiredCamTarget.current = null
        }
      }
      controls.update()
      guitarRef.current?.setLabelOrientation(stage.rotation.z, leftRef.current ? -1 : 1, camera.position.z > -0.02)
      renderer.render(scene, camera)
    }
    rafId = requestAnimationFrame(tick)

    return () => {
      cancelled = true
      cancelAnimationFrame(rafId)
      ro.disconnect()
      controls.dispose()
      rigRef.current?.dispose()
      rigRef.current = null
      guitar.dispose()
      guitarRef.current = null
      envTex.dispose()
      pmrem.dispose()
      renderer.forceContextLoss()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [nStr])

  useEffect(() => {
    const rig = rigRef.current
    const guitar = guitarRef.current
    if (!rig || !guitar) return
    rig.setPoseTarget({ group, activeNow, holdNotes, nextNotes, nStr }, false)
    const lit = [...holdNotes, ...activeNow]
    const shown = lit.length ? lit : group.notes
    guitar.highlightNotes([...shown, ...tapNotes], mutedStrings)
    // (from Fretly) the headstock badge shows the chord / key while you play, Brandy's medallion when idle
    const hs = parseHeadstockDisplay(chordLabel, shown.length > 0)
    guitar.setHeadstockDisplay(hs.text, hs.isKey)
    setPostureCue(rig.postureCue)
    followFocusShift()
  }, [poseKey, chordLabel])

  useEffect(() => {
    const guitar = guitarRef.current
    if (!guitar) return
    const shown = holdNotes.length || activeNow.length || group.notes.length
    const hs = parseHeadstockDisplay(chordLabel, shown > 0)
    guitar.setHeadstockDisplay(hs.text, hs.isKey)
  }, [ready, chordLabel, activeNow.length, holdNotes.length, group.notes.length])

  useEffect(() => {
    rigRef.current?.setGlass(localGlass, glassOpacity)
  }, [localGlass, glassOpacity])

  useEffect(() => {
    if (!stageRef.current) return
    userOrbitedRef.current = false
    const mx = leftHanded ? -1 : 1
    stageRef.current.scale.set(mx, 1, 1)
    const tilt = stageTiltForPreset(presetRef.current, mx)
    stageRef.current.rotation.z = tilt
    guitarRef.current?.setLabelOrientation(tilt, mx)
    snapCameraToPreset(presetRef.current, leftHanded, false)
  }, [leftHanded])

  const handlePreset = (p: CameraPreset) => {
    userOrbitedRef.current = false
    setPreset(p)
    snapCameraToPreset(p, leftHanded, false)
  }

  const handleReset = () => {
    userOrbitedRef.current = false
    setPreset('default')
    snapCameraToPreset('default', leftHanded, false)
  }

  useEffect(() => {
    if (presetOverride !== undefined && presetOverride !== presetRef.current) {
      userOrbitedRef.current = false
      setPreset(presetOverride)
      snapCameraToPreset(presetOverride, leftRef.current, false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetOverride])

  useEffect(() => {
    if (leftHandedOverride !== undefined) setLeftHanded(leftHandedOverride)
  }, [leftHandedOverride])

  useEffect(() => {
    if (resetNonce > 0) {
      userOrbitedRef.current = false
      setPreset('default')
      snapCameraToPreset('default', leftRef.current, false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetNonce])

  void onToggleGlass
  const showCanvasControls = !hideControls && !minimalOverlay

  const chipStyle = (active: boolean): React.CSSProperties => ({
    padding: uiCompact ? '2.5px 6px' : '4px 9px',
    borderRadius: 999,
    border: `1px solid ${active ? '#60a5fa' : 'rgba(255,255,255,0.16)'}`,
    background: active ? 'rgba(59,130,246,0.28)' : 'rgba(15,18,24,0.78)',
    color: active ? '#e0f2fe' : '#cbd5e1',
    fontSize: uiCompact ? 9.5 : 11.5,
    fontWeight: 700,
    cursor: 'pointer',
    backdropFilter: 'blur(4px)',
    lineHeight: 1.2,
  })

  return (
    <div
      data-testid="hand-3d-view"
      data-no-drag
      style={{
        position: 'relative',
        width: '100%',
        height,
        borderRadius: 12,
        overflow: 'hidden',
        background: '#13161b',
        border: '1px solid rgba(255,255,255,0.1)',
        userSelect: 'none',
        touchAction: 'none',
      }}
    >
      {/* 3D WebGL Canvas Host */}
      <div ref={hostRef} style={{ width: '100%', height: '100%' }} />

      {/* Mini vertical chord/fret box + Fret Position pill tucked in top-left corner */}
      <MiniChordCorner
        chordLabel={chordLabel}
        group={group}
        activeNow={activeNow}
        holdNotes={holdNotes}
        nStr={nStr}
        mutedStrings={mutedStrings}
        compact={uiCompact}
      />

      {/* Top-right camera & mode buttons */}
      {showCanvasControls && (
        <div
          style={{
            position: 'absolute',
            top: uiCompact ? 7 : 10,
            right: uiCompact ? 7 : 10,
            zIndex: 4,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
            gap: uiCompact ? 3.5 : 5,
            maxWidth: uiCompact ? '64%' : '72%',
          }}
        >
          <button type="button" style={chipStyle(preset === 'default')} onClick={() => handlePreset('default')}>Default</button>
          <button type="button" style={chipStyle(preset === 'player')} onClick={() => handlePreset('player')}>{uiCompact ? 'POV' : 'Player POV'}</button>
          <button type="button" style={chipStyle(preset === 'back')} onClick={() => handlePreset('back')}>{uiCompact ? 'Back' : 'Back of Neck'}</button>
          <button type="button" style={chipStyle(false)} onClick={handleReset} title="Reset back to default angle & zoom">Reset</button>
          {!compact && (
            <button type="button" style={chipStyle(slowMo)} onClick={() => setSlowMo(s => !s)}>Slow</button>
          )}
        </div>
      )}

      {/* Bottom-right LEFT / RIGHT hand mirror toggle */}
      {showCanvasControls && (
        <div
          style={{
            position: 'absolute',
            bottom: uiCompact ? 26 : 30,
            right: uiCompact ? 7 : 10,
            zIndex: 4,
            display: 'flex',
            gap: uiCompact ? 4 : 6,
          }}
        >
          <button
            type="button"
            onClick={() => setLeftHanded(false)}
            style={{
              width: uiCompact ? 34 : 44,
              height: uiCompact ? 34 : 44,
              borderRadius: '50%',
              border: `2px solid ${!leftHanded ? '#cbd5e1' : 'rgba(255,255,255,0.16)'}`,
              background: !leftHanded ? 'rgba(51,65,85,0.9)' : 'rgba(15,18,24,0.75)',
              color: !leftHanded ? '#fff' : '#94a3b8',
              fontSize: uiCompact ? 9 : 10.5,
              fontWeight: 800,
              cursor: 'pointer',
            }}
            title="Standard right-handed guitar (left fretting hand)"
          >
            LEFT
          </button>
          <button
            type="button"
            onClick={() => setLeftHanded(true)}
            style={{
              width: uiCompact ? 34 : 44,
              height: uiCompact ? 34 : 44,
              borderRadius: '50%',
              border: `2px solid ${leftHanded ? '#cbd5e1' : 'rgba(255,255,255,0.16)'}`,
              background: leftHanded ? 'rgba(51,65,85,0.9)' : 'rgba(15,18,24,0.75)',
              color: leftHanded ? '#fff' : '#94a3b8',
              fontSize: uiCompact ? 9 : 10.5,
              fontWeight: 800,
              cursor: 'pointer',
            }}
            title="Left-handed guitar (right fretting hand)"
          >
            RIGHT
          </button>
        </div>
      )}

      {/* Bottom finger-color legend + posture cue strip */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 4,
          padding: uiCompact ? '4px 8px' : '5px 10px',
          background: 'linear-gradient(to top, rgba(11,13,18,0.92), rgba(11,13,18,0.55) 75%, transparent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: uiCompact ? 9.5 : 10.5,
          color: '#cbd5e1',
          pointerEvents: 'none',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cue || postureCue}</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, fontWeight: 700 }}>
          {[1, 2, 3, 4].map(f => (
            <span key={f} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: FINGER_HEX[f], display: 'inline-block' }} />
              <span style={{ color: '#e2e8f0' }}>{f}</span>
            </span>
          ))}
        </span>
      </div>

      {/* Loading / Error overlay */}
      {!ready && !webglError && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(19,22,27,0.72)',
            color: '#cbd5e1',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          Loading 3D hand...
        </div>
      )}
      {webglError && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            textAlign: 'center',
            background: '#13161b',
            color: '#fca5a5',
            fontSize: 12.5,
          }}
        >
          {webglError}
        </div>
      )}
    </div>
  )
}
