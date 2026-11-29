// Pure biomechanical left-hand & wrist pose solver for the "Show full hand" Chordie-AI-style visualizer.
// Converts KGuitar's fingering engine output (HandGroup, active notes, hold anchors, next notes, barre)
// into anatomical screen coordinates for:
//   - Forearm + wrist angle & vertical drop (relaxed vs. barre drop vs. wide stretch)
//   - Thumb behind-neck placement (peeking at top low-E edge vs. centered behind neck for barres/stretches)
//   - Palm hull + 4 knuckles (MCP joints)
//   - 4 articulated fingers (Index 1, Middle 2, Ring 3, Pinky 4) with knuckle -> mid-joint -> fingertip
//     plus flat barre geometry when a finger lays across multiple strings.
//
// Orientation matches real guitar view ("facing the guitar" / Chordie AI):
//   - Headstock / nut on the LEFT, higher frets to the RIGHT
//   - Low E (string 0, thickest) at the TOP, high e (string nStr-1, thinnest) at the BOTTOM
//   - Forearm & wrist come up from the BOTTOM (high-e side), fingers arch over onto the strings,
//     thumb sits behind the neck near the top edge.
import type { HandGroup, LiveHandNote } from '../play/handShape'

export interface Vec2 { x: number; y: number }

export type WristPosture = 'relaxed' | 'barre' | 'stretch' | 'high'
export type FingerState = 'pressed' | 'barre' | 'hold' | 'hover' | 'rest'

export interface FingerPose {
  finger: 1 | 2 | 3 | 4
  state: FingerState
  knuckle: Vec2
  midJoint: Vec2
  tip: Vec2
  /** When state === 'barre', the finger lays flat from barreStart (lower string/higher y) to barreEnd (upper string/lower y) */
  barreStart?: Vec2
  barreEnd?: Vec2
  targetString: number | null
  targetFret: number | null
  /** 0 = fully resting/lifted, 1 = firmly pressing string */
  pressDepth: number
}

export interface ThumbPose {
  mode: 'top-peek' | 'behind-center' | 'behind-low'
  tip: Vec2
  base: Vec2
  visiblePeek: number // 0..1 how much peeks over top edge of neck
}

export interface HandPose {
  /** SVG canvas dimensions */
  width: number
  height: number
  /** Neck geometry so SVG renders strings/frets in exact sync with finger tips */
  neck: {
    left: number
    top: number
    width: number
    height: number
    fretWidth: number
    stringGap: number
    loFret: number
    hiFret: number
    nStr: number
  }
  wristPosture: WristPosture
  postureCue: string
  wristCenter: Vec2
  forearmBase: Vec2
  wristWidth: number
  palmCenter: Vec2
  palmRadiusX: number
  palmRadiusY: number
  thumb: ThumbPose
  fingers: [FingerPose, FingerPose, FingerPose, FingerPose]
}

export interface PoseInput {
  group: HandGroup
  activeNow: { string: number; fret: number; finger: number }[]
  holdNotes?: LiveHandNote[]
  nextNotes?: LiveHandNote[]
  nStr: number
  canvasWidth?: number
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Computes a complete anatomical left-hand + wrist pose for the given fretboard state. */
export function computeHandPose({
  group,
  activeNow,
  holdNotes = [],
  nextNotes = [],
  nStr,
  canvasWidth = 286,
}: PoseInput): HandPose {
  const safeStr = Math.max(4, Math.min(6, nStr))
  const loFret = Math.max(1, group.open ? 1 : group.base - 1)
  const hiFret = Math.max(loFret + 4, group.base + 3 + (group.open ? 1 : 0))
  const fretCount = hiFret - loFret + 1

  const left = 26
  const top = 34 // leaves clean room above neck for fret numbers + subtle thumb peek
  const rightPad = 12
  const fretWidth = Math.max(34, (canvasWidth - left - rightPad) / fretCount)
  const neckWidth = fretWidth * fretCount
  const stringGap = safeStr === 4 ? 17.5 : 14.5
  const neckHeight = stringGap * (safeStr - 1) + 14
  const width = Math.round(left + neckWidth + rightPad)

  // Real-guitar view: low E (string 0) at TOP, high e (string safeStr-1) at BOTTOM
  const strY = (s: number) => top + 7 + clamp(s, 0, safeStr - 1) * stringGap
  // Fingertip lands slightly right of fret center (right behind the fret wire, just like real guitar technique!)
  const fretX = (f: number) => {
    if (f <= 0) return left - 10
    return left + (f - loFret) * fretWidth + fretWidth * 0.62
  }

  // Collect per-finger assignments from activeNow -> holdNotes -> group.notes (fallback) -> nextNotes (hover)
  type Target = { string: number; fret: number; state: FingerState }
  const assigned = new Map<number, Target>()

  const hasBarre = !!group.barre && group.barre.strings.length >= 2 && group.barre.fret >= loFret && group.barre.fret <= hiFret
  const barreFinger = hasBarre ? clamp(group.barre!.finger, 1, 4) : 0

  for (const n of activeNow) {
    if (n.fret > 0 && n.finger >= 1 && n.finger <= 4) {
      // Keep highest-reaching string (lowest string index = closest to low E) for visual reach if finger hits >1 string
      const cur = assigned.get(n.finger)
      if (!cur || n.string < cur.string) {
        assigned.set(n.finger, { string: n.string, fret: n.fret, state: 'pressed' })
      }
    }
  }
  for (const n of holdNotes) {
    if (n.fret > 0 && n.finger >= 1 && n.finger <= 4 && !assigned.has(n.finger)) {
      assigned.set(n.finger, { string: n.string, fret: n.fret, state: 'hold' })
    }
  }
  // If nothing is actively pressed right now (e.g., idle / open-string chord / resting frame), preview the group chord shape softly
  if (assigned.size === 0 && !hasBarre) {
    for (const n of group.notes) {
      if (n.fret > 0 && n.finger >= 1 && n.finger <= 4 && !assigned.has(n.finger)) {
        assigned.set(n.finger, { string: n.string, fret: n.fret, state: 'hover' })
      }
    }
  }
  for (const n of nextNotes) {
    if (n.fret > 0 && n.finger >= 1 && n.finger <= 4 && !assigned.has(n.finger)) {
      assigned.set(n.finger, { string: n.string, fret: n.fret, state: 'hover' })
    }
  }

  // Determine biomechanical wrist posture
  const frettedList = [...assigned.values()].filter(t => t.state === 'pressed' || t.state === 'hold')
  const fretSpan = frettedList.length >= 2
    ? Math.max(...frettedList.map(t => t.fret)) - Math.min(...frettedList.map(t => t.fret))
    : 0
  const reachesBass = frettedList.some(t => t.string <= 1) || (hasBarre && Math.min(...group.barre!.strings) <= 1)
  const highNeck = group.base >= 7

  let wristPosture: WristPosture = 'relaxed'
  let postureCue = 'Relaxed wrist · arch fingertips just behind the fret wire'
  if (hasBarre) {
    wristPosture = 'barre'
    postureCue = `Barre fret ${group.barre!.fret} · drop wrist slightly, thumb centered behind neck`
  } else if (fretSpan >= 4 || (fretSpan >= 3 && reachesBass)) {
    wristPosture = 'stretch'
    postureCue = 'Wide reach · drop wrist & thumb lower behind neck so fingers fan out'
  } else if (highNeck) {
    wristPosture = 'high'
    postureCue = `Upper neck (fret ${group.base}) · keep wrist straight & elbow relaxed`
  } else if (reachesBass) {
    wristPosture = 'relaxed'
    postureCue = 'Reaching bass strings · keep palm clear of the high e string'
  }

  // Hand horizontal center follows the active finger centroid (or the 4-fret hand box center)
  const boxCenterX = left + (group.base - loFret + 1.55) * fretWidth
  const activeCentroidX = frettedList.length
    ? frettedList.reduce((acc, t) => acc + fretX(t.fret), 0) / frettedList.length
    : boxCenterX
  const palmCenterX = clamp(lerp(boxCenterX, activeCentroidX, 0.45), left + 36, left + neckWidth - 34)

  // Wrist drops lower below the neck for barres & wide stretches to give clearance over the high-e string!
  const neckBottom = top + neckHeight
  const wristDrop =
    wristPosture === 'barre' ? 24 :
    wristPosture === 'stretch' ? 22 :
    reachesBass ? 16 :
    10

  const palmCenterY = neckBottom + 24 + wristDrop * 0.45
  const palmRadiusX = Math.max(36, Math.min(54, fretWidth * 1.15))
  const palmRadiusY = 23

  // Wrist & forearm come cleanly from bottom-left (angled slightly from guitar player's left arm)
  const armSlantX = group.base <= 2 ? -18 : group.base >= 7 ? -6 : -12
  const wristCenter: Vec2 = { x: palmCenterX + armSlantX * 0.55, y: palmCenterY + 26 + wristDrop * 0.35 }
  const forearmBase: Vec2 = { x: wristCenter.x + armSlantX * 1.5, y: wristCenter.y + 44 }
  const wristWidth = 38
  const height = Math.round(forearmBase.y + 4)

  // Thumb behind neck: peeks subtly over top edge on relaxed open shapes, tucks centered behind neck on barre/stretch
  const thumbX = clamp(palmCenterX - fretWidth * 0.38, left + 16, left + neckWidth - 20)
  const thumbMode: ThumbPose['mode'] =
    wristPosture === 'barre' ? 'behind-center' :
    wristPosture === 'stretch' ? 'behind-low' :
    group.open && !reachesBass ? 'top-peek' : 'behind-center'
  const visiblePeek = thumbMode === 'top-peek' ? 1 : thumbMode === 'behind-center' ? 0.32 : 0.1
  const thumbTipY = thumbMode === 'top-peek' ? top - 11 : thumbMode === 'behind-center' ? top - 3 : top + 8
  const thumb: ThumbPose = {
    mode: thumbMode,
    tip: { x: thumbX, y: thumbTipY },
    base: { x: thumbX + 6, y: top + neckHeight * 0.42 },
    visiblePeek,
  }

  // Build all 4 fingers (1=Index, 2=Middle, 3=Ring, 4=Pinky) with natural knuckle fan & arched joints
  const knuckleOffsetsX = [-0.66, -0.22, 0.24, 0.64]
  const knuckleOffsetsY = [2, -3, -1, 5] // middle/ring knuckles sit slightly higher, pinky slightly lower (real anatomy!)
  const fingerOrder: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4]

  const fingers = fingerOrder.map((f, idx): FingerPose => {
    const knuckle: Vec2 = {
      x: palmCenterX + knuckleOffsetsX[idx] * palmRadiusX,
      y: palmCenterY - palmRadiusY * 0.62 + knuckleOffsetsY[idx],
    }

    // Barre finger (usually Index 1) lays straight across the fret from lowest to highest barred string!
    if (hasBarre && f === barreFinger) {
      const bf = group.barre!.fret
      const minS = Math.min(...group.barre!.strings) // closer to top (low E)
      const maxS = Math.max(...group.barre!.strings) // closer to bottom (high e)
      const bx = fretX(bf) - 1
      const tip: Vec2 = { x: bx, y: strY(minS) - 2 }
      const barreStart: Vec2 = { x: bx + 1.5, y: strY(maxS) + 5 }
      const barreEnd: Vec2 = tip
      const midJoint: Vec2 = {
        x: lerp(knuckle.x, bx, 0.65),
        y: lerp(knuckle.y, strY(maxS) + 4, 0.58),
      }
      return {
        finger: f,
        state: 'barre',
        knuckle,
        midJoint,
        tip,
        barreStart,
        barreEnd,
        targetString: minS,
        targetFret: bf,
        pressDepth: 1,
      }
    }

    const hit = assigned.get(f)
    if (hit && hit.fret >= loFret && hit.fret <= hiFret) {
      const tx = fretX(hit.fret)
      const ty = strY(hit.string)
      const isPressed = hit.state === 'pressed' || hit.state === 'hold'
      // Hovering next finger lifts slightly down/outward toward palm
      const liftY = isPressed ? 0 : 7
      const tip: Vec2 = { x: tx, y: ty + liftY }
      // Realistic arched PIP mid-joint curves gently along the natural finger path
      const lateralCurve = (idx - 1.5) * 2.6
      const midJoint: Vec2 = {
        x: lerp(knuckle.x, tip.x, 0.52) + lateralCurve,
        y: lerp(knuckle.y, tip.y, 0.55) + (isPressed ? 3 : 6),
      }
      return {
        finger: f,
        state: hit.state,
        knuckle,
        midJoint,
        tip,
        targetString: hit.string,
        targetFret: hit.fret,
        pressDepth: isPressed ? 1 : 0.45,
      }
    }

    // Resting finger curls naturally upward near the bottom edge of the neck (never splaying sideways)
    const homeFret = clamp(group.base + f - 1, loFret, hiFret)
    const restTip: Vec2 = {
      x: lerp(knuckle.x, fretX(homeFret), 0.35),
      y: neckBottom - 1 + (f === 4 ? 5 : f === 1 ? 2 : 0),
    }
    const midJoint: Vec2 = {
      x: lerp(knuckle.x, restTip.x, 0.52) + (idx - 1.5) * 1.8,
      y: lerp(knuckle.y, restTip.y, 0.5) + 3,
    }
    return {
      finger: f,
      state: 'rest',
      knuckle,
      midJoint,
      tip: restTip,
      targetString: null,
      targetFret: null,
      pressDepth: 0,
    }
  }) as [FingerPose, FingerPose, FingerPose, FingerPose]

  return {
    width,
    height,
    neck: {
      left,
      top,
      width: neckWidth,
      height: neckHeight,
      fretWidth,
      stringGap,
      loFret,
      hiFret,
      nStr: safeStr,
    },
    wristPosture,
    postureCue,
    wristCenter,
    forearmBase,
    wristWidth,
    palmCenter: { x: palmCenterX, y: palmCenterY },
    palmRadiusX,
    palmRadiusY,
    thumb,
    fingers,
  }
}

/** Smoothly interpolates two HandPoses for 60fps Chordie-AI-style finger & wrist transitions. */
export function lerpHandPose(from: HandPose, to: HandPose, rawT: number): HandPose {
  const t = clamp(rawT, 0, 1)
  // Smooth ease-out cubic
  const e = 1 - Math.pow(1 - t, 3)
  const lv = (a: Vec2, b: Vec2): Vec2 => ({ x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) })
  // Subtle natural finger lift arc mid-transition when a finger moves to a new fret or string
  const arcLift = Math.sin(e * Math.PI)

  const fingers = to.fingers.map((tf, i): FingerPose => {
    const ff = from.fingers[i]
    const moved = ff.targetString !== tf.targetString || ff.targetFret !== tf.targetFret
    const lift = moved ? arcLift * 7 : 0
    const tip = lv(ff.tip, tf.tip)
    const midJoint = lv(ff.midJoint, tf.midJoint)
    return {
      ...tf,
      knuckle: lv(ff.knuckle, tf.knuckle),
      midJoint: { x: midJoint.x, y: midJoint.y + lift * 0.6 },
      tip: { x: tip.x, y: tip.y + lift },
      barreStart: tf.barreStart && ff.barreStart ? lv(ff.barreStart, tf.barreStart) : tf.barreStart,
      barreEnd: tf.barreEnd && ff.barreEnd ? lv(ff.barreEnd, tf.barreEnd) : tf.barreEnd,
      pressDepth: lerp(ff.pressDepth, tf.pressDepth, e),
    }
  }) as [FingerPose, FingerPose, FingerPose, FingerPose]

  return {
    ...to,
    wristCenter: lv(from.wristCenter, to.wristCenter),
    forearmBase: lv(from.forearmBase, to.forearmBase),
    palmCenter: lv(from.palmCenter, to.palmCenter),
    thumb: {
      ...to.thumb,
      tip: lv(from.thumb.tip, to.thumb.tip),
      base: lv(from.thumb.base, to.thumb.base),
      visiblePeek: lerp(from.thumb.visiblePeek, to.thumb.visiblePeek, e),
    },
    fingers,
  }
}
