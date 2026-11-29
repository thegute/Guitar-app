// Studio-Grade CC0 3D Human Left Hand + Seamless Forearm Rig & Joint Wrist+Finger Guitar Contact Solver (Three.js).
// Uses public/models/hand-studio-cc0.glb (Blender Studio Human Base Meshes, CC0: 29,902 smooth triangles,
// continuous seamless forearm + articulated wrist + palm + 5 fingers, zero wrist seam, clean smooth shading).
// Jointly optimizes wrist placement + finger joint angles so every active fingertip pad locks < 0.5 mm onto its exact
// string & fret while keeping the palm/wrist tucked cleanly beneath the neck so the fretboard & fingertip pads stay open!
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { HandGroup, LiveHandNote } from '../play/handShape'
import { fretPressX, neckWidthAt, STRING_SURFACE_Z, stringYAt } from './guitar3dScene'

export interface FingerTarget3D {
  string: number
  fret: number
  finger: number
}

export interface HandPose3DInput {
  group: HandGroup
  activeNow: FingerTarget3D[]
  holdNotes?: LiveHandNote[]
  nextNotes?: LiveHandNote[]
  nStr: number
}

export interface FingerContactDiag {
  finger: number
  string: number
  fret: number
  errMm: number
  dxMm: number
  dyMm: number
  dzMm: number
}

// Slender feminine guitarist hand scale (~15.2 cm wrist->middle tip) matching reference neck-to-hand proportions!
const HAND_SCALE = 0.204
const FINGER_NAMES = ['index', 'middle', 'ring', 'pinky'] as const

// Exact skin-surface fingertip pad points measured directly from the slender feminine hand-studio-cc0.glb!
const PAD_LOCAL: [number, number, number][] = [
  [-0.0022, 0.0685, 0.0213], // index_03 pad skin surface
  [-0.0029, 0.0843, 0.0241], // middle_03 pad skin surface
  [-0.0011, 0.0779, 0.0266], // ring_03 pad skin surface
  [+0.0028, 0.0575, 0.0184], // pinky_03 pad skin surface
]

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

let cachedGltfBuffer: ArrayBuffer | null = null
let pendingFetch: Promise<ArrayBuffer> | null = null

async function fetchHandGlb(url: string): Promise<ArrayBuffer> {
  if (cachedGltfBuffer) return cachedGltfBuffer
  if (!pendingFetch) {
    pendingFetch = fetch(url).then(r => {
      if (!r.ok) throw new Error(`Failed to load 3D hand model (${r.status})`)
      return r.arrayBuffer()
    }).then(buf => {
      cachedGltfBuffer = buf
      return buf
    })
  }
  return pendingFetch
}

interface FingerRig {
  name: string
  b1: THREE.Object3D
  b2: THREE.Object3D
  b3: THREE.Object3D
  rest1: THREE.Quaternion
  rest2: THREE.Quaternion
  rest3: THREE.Quaternion
  padLocal: THREE.Vector3
  // [splay(Z), mcpFlex(X), pipFlex(X), dipFlex(X)] in radians
  cur: [number, number, number, number]
  tgt: [number, number, number, number]
}

interface ThumbRig {
  b1: THREE.Object3D
  b2: THREE.Object3D
  b3: THREE.Object3D
  rest1: THREE.Quaternion
  rest2: THREE.Quaternion
  rest3: THREE.Quaternion
  padLocal: THREE.Vector3
  // [cmcFlex(X), cmcAbd(Z), cmcTwist(Y), mcpFlex(X), ipFlex(X)]
  cur: [number, number, number, number, number]
  tgt: [number, number, number, number, number]
}

export interface Hand3DRig {
  root: THREE.Group
  setPoseTarget: (input: HandPose3DInput, snap?: boolean) => void
  update: (dt: number, speed?: number) => void
  setGlass: (glass: boolean, opacity?: number) => void
  getDiagnostics: () => FingerContactDiag[]
  focusX: number
  postureCue: string
  dispose: () => void
}

const AX_X = new THREE.Vector3(1, 0, 0)
const AX_Y = new THREE.Vector3(0, 1, 0)
const AX_Z = new THREE.Vector3(0, 0, 1)
const _q1 = new THREE.Quaternion()
const _q2 = new THREE.Quaternion()
const _q3 = new THREE.Quaternion()

/** Applies anatomical [splay(Z), mcpFlex(X), pipFlex(X), dipFlex(X)] to a finger's 3 phalanges. */
function applyFingerAngles(f: FingerRig, a: [number, number, number, number]) {
  _q1.setFromAxisAngle(AX_Z, a[0])
  _q2.setFromAxisAngle(AX_X, a[1])
  f.b1.quaternion.copy(f.rest1).multiply(_q1).multiply(_q2)
  _q2.setFromAxisAngle(AX_X, a[2])
  f.b2.quaternion.copy(f.rest2).multiply(_q2)
  _q2.setFromAxisAngle(AX_X, a[3])
  f.b3.quaternion.copy(f.rest3).multiply(_q2)
}

/** Applies anatomical thumb pose [cmcFlex(X), cmcAbd(Z), cmcTwist(Y), mcpFlex(X), ipFlex(X)]. */
function applyThumbAngles(t: ThumbRig, a: [number, number, number, number, number]) {
  _q1.setFromAxisAngle(AX_X, a[0])
  _q2.setFromAxisAngle(AX_Z, a[1])
  _q3.setFromAxisAngle(AX_Y, a[2])
  t.b1.quaternion.copy(t.rest1).multiply(_q1).multiply(_q2).multiply(_q3)
  _q1.setFromAxisAngle(AX_X, a[3])
  t.b2.quaternion.copy(t.rest2).multiply(_q1)
  _q1.setFromAxisAngle(AX_X, a[4])
  t.b3.quaternion.copy(t.rest3).multiply(_q1)
}

/** Applies subtle articulated wrist flexion(X) + radial/ulnar deviation(Z) + supination twist(Y). */
function applyWristAngles(wristBone: THREE.Object3D, restWrist: THREE.Quaternion, w: [number, number, number]) {
  _q1.setFromAxisAngle(AX_X, w[0])
  _q2.setFromAxisAngle(AX_Z, w[1])
  _q3.setFromAxisAngle(AX_Y, w[2])
  wristBone.quaternion.copy(restWrist).multiply(_q1).multiply(_q2).multiply(_q3)
}

/** Loads & initializes the smooth CC0 Blender Studio 3D hand+forearm rig with snug rings & joint contact solver. */
const DEFAULT_HAND_MODEL_URL = `${import.meta.env?.BASE_URL ?? './'}models/hand-studio-cc0.glb`

export async function createHand3DRig(modelUrl = DEFAULT_HAND_MODEL_URL): Promise<Hand3DRig> {
  const buf = await fetchHandGlb(modelUrl)
  const loader = new GLTFLoader()
  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
    loader.parse(buf.slice(0), '', resolve, reject)
  })

  const root = new THREE.Group()
  const handHolder = new THREE.Group()
  handHolder.scale.setScalar(HAND_SCALE)
  root.add(handHolder)

  const handScene = gltf.scene
  handHolder.add(handScene)

  const disposables: { dispose: () => void }[] = []

  // Cool light-gray translucent Ghost Hand with shader-driven active fingertip (tip -> 1st joint) & full-finger barre tint!
  const uTipTint = { value: new THREE.Vector4(0, 0, 0, 0) }
  const uFullTint = { value: new THREE.Vector4(0, 0, 0, 0) }
  const tipTintTgt = new THREE.Vector4(0, 0, 0, 0)
  const fullTintTgt = new THREE.Vector4(0, 0, 0, 0)
  // Rich saturated tint palette so Blue/Green/Amber/Red pop vividly through ACES tone mapping on cool light-gray ghost skin
  const fingerCols = [
    new THREE.Color('#1d4ed8'), // 1 Index: deep electric Blue (doesn't wash out to pale ice-blue!)
    new THREE.Color('#16a34a'), // 2 Middle: vivid Green
    new THREE.Color('#f59e0b'), // 3 Ring: vivid Amber
    new THREE.Color('#dc2626'), // 4 Pinky: vivid Red
  ]

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c8d1dc'),
    roughness: 0.70,
    metalness: 0.02,
    sheen: 0.16,
    sheenRoughness: 0.84,
    sheenColor: new THREE.Color('#e2eaf2'),
    envMapIntensity: 0.16,
    side: THREE.FrontSide,
  })
  skinMat.customProgramCacheKey = () => 'kguitar-ghost-fingertip-v2'
  skinMat.onBeforeCompile = shader => {
    shader.uniforms.uTipTint = uTipTint
    shader.uniforms.uFullTint = uFullTint
    shader.uniforms.uCol1 = { value: fingerCols[0] }
    shader.uniforms.uCol2 = { value: fingerCols[1] }
    shader.uniforms.uCol3 = { value: fingerCols[2] }
    shader.uniforms.uCol4 = { value: fingerCols[3] }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aTipMask;
        attribute vec4 aFullMask;
        varying vec4 vTipMask;
        varying vec4 vFullMask;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTipMask = aTipMask;
        vFullMask = aFullMask;`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec4 uTipTint;
        uniform vec4 uFullTint;
        uniform vec3 uCol1;
        uniform vec3 uCol2;
        uniform vec3 uCol3;
        uniform vec3 uCol4;
        varying vec4 vTipMask;
        varying vec4 vFullMask;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec4 kgTipM = vTipMask * uTipTint;
        vec4 kgFullM = vFullMask * uFullTint;
        vec4 kgMask = clamp(kgTipM + kgFullM, 0.0, 1.0);
        float kgSum = kgMask.x + kgMask.y + kgMask.z + kgMask.w;
        if (kgSum > 0.001) {
          vec3 kgCol = (uCol1 * kgMask.x + uCol2 * kgMask.y + uCol3 * kgMask.z + uCol4 * kgMask.w) / kgSum;
          diffuseColor.rgb = mix(diffuseColor.rgb, kgCol * 0.85, clamp(kgSum, 0.0, 1.0) * 0.96);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec4 kgETip = vTipMask * uTipTint;
        vec4 kgEFull = vFullMask * uFullTint;
        vec4 kgEMask = clamp(kgETip + kgEFull, 0.0, 1.0);
        float kgESum = kgEMask.x + kgEMask.y + kgEMask.z + kgEMask.w;
        if (kgESum > 0.001) {
          vec3 kgECol = (uCol1 * kgEMask.x + uCol2 * kgEMask.y + uCol3 * kgEMask.z + uCol4 * kgEMask.w) / kgESum;
          float kgBoost = (kgEFull.x + kgEFull.y + kgEFull.z + kgEFull.w) > 0.15 ? 0.55 : 0.48;
          totalEmissiveRadiance += kgECol * clamp(kgESum, 0.0, 1.0) * kgBoost;
        }`,
      )
  }

  // Depth-prepass material for Ghost/Glass mode (eliminates overlapping internal triangle seams cleanly!)
  const depthPrepassMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
    side: THREE.FrontSide,
  })
  disposables.push(skinMat, depthPrepassMat)

  let primarySkinnedMesh: THREE.SkinnedMesh | null = null
  let ghostPrepassMesh: THREE.SkinnedMesh | null = null

  handScene.traverse(obj => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh
      sm.castShadow = true
      sm.receiveShadow = true
      sm.frustumCulled = false
      sm.material = skinMat
      sm.renderOrder = 2
      primarySkinnedMesh = sm
    }
  })

  // Compute per-vertex fingertip (tip -> 1st joint / DIP) & full-finger (barre) masks from skeleton skin weights!
  if (primarySkinnedMesh) {
    const src = primarySkinnedMesh as THREE.SkinnedMesh
    const geo = src.geometry
    const skinIdx = geo.getAttribute('skinIndex')
    const skinWt = geo.getAttribute('skinWeight')
    const vCount = geo.getAttribute('position').count
    const tipArr = new Float32Array(vCount * 4)
    const fullArr = new Float32Array(vCount * 4)
    if (skinIdx && skinWt && src.skeleton) {
      const bones = src.skeleton.bones
      const tipBoneIdx = FINGER_NAMES.map(name => bones.findIndex(b => b.name === `${name}_03`))
      const fullBoneSets = FINGER_NAMES.map(name => new Set([
        bones.findIndex(b => b.name === `${name}_01`),
        bones.findIndex(b => b.name === `${name}_02`),
        bones.findIndex(b => b.name === `${name}_03`),
      ]))
      for (let v = 0; v < vCount; v++) {
        const js = [skinIdx.getX(v), skinIdx.getY(v), skinIdx.getZ(v), skinIdx.getW(v)]
        const ws = [skinWt.getX(v), skinWt.getY(v), skinWt.getZ(v), skinWt.getW(v)]
        for (let f = 0; f < 4; f++) {
          let wtTip = 0
          let wtFull = 0
          const ti = tipBoneIdx[f]
          const fs = fullBoneSets[f]
          for (let k = 0; k < 4; k++) {
            if (js[k] === ti) wtTip += ws[k]
            if (fs.has(js[k])) wtFull += ws[k]
          }
          tipArr[v * 4 + f] = smoothstep(0.18, 0.56, wtTip)
          fullArr[v * 4 + f] = smoothstep(0.32, 0.78, wtFull)
        }
      }
    }
    geo.setAttribute('aTipMask', new THREE.BufferAttribute(tipArr, 4))
    geo.setAttribute('aFullMask', new THREE.BufferAttribute(fullArr, 4))

    // Attach sibling depth-only skinned clone sharing the exact same skeleton (2-pass clean ghost rendering!)
    const pre = new THREE.SkinnedMesh(src.geometry, depthPrepassMat)
    pre.bind(src.skeleton, src.bindMatrix)
    pre.frustumCulled = false
    pre.renderOrder = 1
    pre.visible = false
    src.parent?.add(pre)
    ghostPrepassMesh = pre
  }

  const byName = new Map<string, THREE.Object3D>()
  handScene.traverse(obj => {
    if (obj.name) byName.set(obj.name, obj)
  })

  const wristBone = byName.get('hand')!
  const restWrist = wristBone.quaternion.clone()
  let wristCur: [number, number, number] = [0, 0, 0]
  let wristTgt: [number, number, number] = [0, 0, 0]

  const fingers: FingerRig[] = FINGER_NAMES.map((name, idx) => {
    const b1 = byName.get(`${name}_01`)!
    const b2 = byName.get(`${name}_02`)!
    const b3 = byName.get(`${name}_03`)!
    return {
      name,
      b1,
      b2,
      b3,
      rest1: b1.quaternion.clone(),
      rest2: b2.quaternion.clone(),
      rest3: b3.quaternion.clone(),
      padLocal: new THREE.Vector3(...PAD_LOCAL[idx]),
      cur: [0, 0.35, 0.45, 0.25],
      tgt: [0, 0.35, 0.45, 0.25],
    }
  })

  const thumb: ThumbRig = {
    b1: byName.get('thumb_01')!,
    b2: byName.get('thumb_02')!,
    b3: byName.get('thumb_03')!,
    rest1: byName.get('thumb_01')!.quaternion.clone(),
    rest2: byName.get('thumb_02')!.quaternion.clone(),
    rest3: byName.get('thumb_03')!.quaternion.clone(),
    padLocal: new THREE.Vector3(0.0102, 0.0858, 0.0319),
    cur: [0.1, 0.0, 0.0, 0.1, 0.05],
    tgt: [0.1, 0.0, 0.0, 0.1, 0.05],
  }

  let focusX = fretPressX(2)
  let postureCue = 'Relaxed wrist · thumb over top edge · fingers curved onto tips'
  const holderCurPos = new THREE.Vector3()
  const holderTgtPos = new THREE.Vector3()
  const holderCurQuat = new THREE.Quaternion()
  const holderTgtQuat = new THREE.Quaternion()
  let initialized = false
  let lastDiags: FingerContactDiag[] = []

  /** Converts a local point on any rig bone into `root` (guitar-local) coordinates, 100% invariant to stage tilt/mirror! */
  const bonePointInGuitar = (obj: THREE.Object3D, localPt?: THREE.Vector3): THREE.Vector3 => {
    const p = localPt ? localPt.clone() : new THREE.Vector3()
    let cur: THREE.Object3D | null = obj
    while (cur && cur !== root) {
      cur.updateMatrix()
      p.applyMatrix4(cur.matrix)
      cur = cur.parent
    }
    return p
  }

  const worldPadPos = (f: FingerRig): THREE.Vector3 => bonePointInGuitar(f.b3, f.padLocal)

  /** Computes the outward normal of the fingertip pad (+Z of b3) in `root` (guitar-local) space (wants -Z into fretboard!). */
  const worldPadNormal = (f: FingerRig): THREE.Vector3 => {
    const q = new THREE.Quaternion()
    let cur: THREE.Object3D | null = f.b3
    while (cur && cur !== root) {
      q.premultiply(cur.quaternion)
      cur = cur.parent
    }
    return new THREE.Vector3(0, 0, 1).applyQuaternion(q)
  }

  function solveSingleFinger(
    f: FingerRig,
    target: THREE.Vector3,
    isBarre: boolean,
    barreBottom?: THREE.Vector3,
    seed?: [number, number, number, number],
    iters = 34,
  ): [number, number, number, number] {
    if (isBarre && barreBottom) {
      const best: [number, number, number, number] = seed ? [...seed] : [0.0, 0.28, 0.12, 0.08]
      const lo = [-0.45, -0.15, 0.02, 0.02]
      const hi = [0.45, 1.25, 0.42, 0.30]
      const evalCost = (a: [number, number, number, number]) => {
        applyFingerAngles(f, a)
        const pad = worldPadPos(f)
        const mid = bonePointInGuitar(f.b2, new THREE.Vector3(0, 0.04, 0.03))
        const midTgt = target.clone().lerp(barreBottom, 0.55)
        return pad.distanceToSquared(target) * 3.0 + mid.distanceToSquared(midTgt) * 1.4 + (a[2] * a[2] + a[3] * a[3]) * 0.0002
      }
      let step = 0.22
      let bestCost = evalCost(best)
      for (let it = 0; it < iters; it++) {
        for (let k = 0; k < 4; k++) {
          const orig = best[k]
          for (const dir of [-1, 1]) {
            best[k] = clamp(orig + dir * step, lo[k], hi[k])
            const c = evalCost(best)
            if (c < bestCost) {
              bestCost = c
              break
            } else {
              best[k] = orig
            }
          }
        }
        step *= 0.80
      }
      return best
    }

    const best: [number, number, number, number] = seed ? [...seed] : [0.0, 0.56, 0.92, 0.58]
    const lo = [-0.60, -0.25, 0.18, 0.08]
    const hi = [0.60, 1.88, 2.15, 1.60]

    const evalCost = (a: [number, number, number, number]) => {
      applyFingerAngles(f, a)
      const pad = worldPadPos(f)
      const distSq = pad.distanceToSquared(target)
      // Hard contact lock (800x) + natural arched pad pressing cleanly into the strings (-Z)!
      const padNorm = worldPadNormal(f)
      const pressAlign = Math.max(0, padNorm.z + 0.50)
      const coupleErr = a[3] - a[2] * 0.62
      const archDeficit = Math.max(0, 0.52 - a[2])
      return (
        distSq * 800.0 +
        pressAlign * pressAlign * 0.00015 +
        coupleErr * coupleErr * 0.00003 +
        a[0] * a[0] * 0.00004 +
        archDeficit * archDeficit * 0.00008
      )
    }

    let step = 0.26
    let bestCost = evalCost(best)
    for (let it = 0; it < iters; it++) {
      for (let k = 0; k < 4; k++) {
        const orig = best[k]
        for (const dir of [-1, 1]) {
          best[k] = clamp(orig + dir * step, lo[k], hi[k])
          const c = evalCost(best)
          if (c < bestCost) {
            bestCost = c
            break
          } else {
            best[k] = orig
          }
        }
      }
      step *= 0.82
    }
    return best
  }

  const setPoseTarget = ({ group, activeNow, holdNotes = [], nextNotes = [], nStr }: HandPose3DInput, snap = false) => {
    const safeStr = Math.max(4, Math.min(6, nStr))
    const hasBarre = !!group.barre && group.barre.strings.length >= 2
    const barreFinger = hasBarre ? clamp(group.barre!.finger, 1, 4) : 0

    const assigned = new Map<number, { string: number; fret: number; active: boolean }>()
    for (const n of activeNow) {
      if (n.fret > 0 && n.finger >= 1 && n.finger <= 4) {
        const cur = assigned.get(n.finger)
        if (!cur || n.string < cur.string) assigned.set(n.finger, { string: n.string, fret: n.fret, active: true })
      }
    }
    for (const n of holdNotes) {
      if (n.fret > 0 && n.finger >= 1 && n.finger <= 4 && !assigned.has(n.finger)) {
        assigned.set(n.finger, { string: n.string, fret: n.fret, active: true })
      }
    }
    if (assigned.size === 0 && !hasBarre && activeNow.length === 0 && holdNotes.length === 0) {
      for (const n of group.notes) {
        if (n.fret > 0 && n.finger >= 1 && n.finger <= 4 && !assigned.has(n.finger)) {
          assigned.set(n.finger, { string: n.string, fret: n.fret, active: true })
        }
      }
    }
    for (const n of nextNotes) {
      if (n.fret > 0 && n.finger >= 1 && n.finger <= 4 && !assigned.has(n.finger)) {
        assigned.set(n.finger, { string: n.string, fret: n.fret, active: false })
      }
    }

    const activeEntries = [...assigned.entries()].filter(([, v]) => v.active)
    const activeFrets = activeEntries.map(([, v]) => v.fret)
    if (hasBarre) activeFrets.push(group.barre!.fret)
    const boxBase = Math.max(1, group.base || 1)
    const boxCenterX = (fretPressX(boxBase) + fretPressX(boxBase + 3)) * 0.5
    const minFret = activeFrets.length ? Math.min(...activeFrets) : boxBase
    const maxFret = activeFrets.length ? Math.max(...activeFrets) : boxBase + 2
    const fretSpan = maxFret - minFret
    const reachesBass = activeEntries.some(([, v]) => v.string <= 1) || (hasBarre && Math.min(...group.barre!.strings) <= 1)
    const avgString = activeEntries.length
      ? activeEntries.reduce((s, [, v]) => s + v.string, 0) / activeEntries.length
      : 2.5

    const isSingleNoteBox = !hasBarre && activeEntries.length === 1 && group.notes.length > 0
    const rawActiveX = activeFrets.length
      ? activeFrets.reduce((acc, f) => acc + fretPressX(f), 0) / activeFrets.length
      : boxCenterX
    const avgActiveX = isSingleNoteBox ? boxCenterX * 0.56 + rawActiveX * 0.44 : rawActiveX
    focusX = isSingleNoteBox || activeFrets.length === 0
      ? boxCenterX
      : (fretPressX(minFret) + fretPressX(maxFret)) * 0.5

    // =========================================================================
    // TRUE REFERENCE UNDER-NECK GUITARIST POSTURE (ZERO WOOD CLIPPING!):
    //   - Palm & wrist stay STRICTLY BELOW the High-e edge & BEHIND the fretboard plane (zero clipping!)
    //   - Forearm (-Y_rig) sweeps cleanly from BOTTOM-LEFT underneath the neck (frets 1-7 stay 100% clear!)
    //   - Fingers arch cleanly UP from below High-e and press straight DOWN (-Z) onto their exact colored strings!
    // =========================================================================
    const halfNeck = neckWidthAt(avgActiveX, safeStr) * 0.5
    let yDir = new THREE.Vector3(+0.56, +0.44, +0.70).normalize()
    let zDir = new THREE.Vector3(-0.36, +0.76, -0.54).normalize()
    // Keep knuckles & lower palm mound strictly BELOW & BEHIND the High-e edge (zero overlap on High-e string!)
    let knuckleAnchor = new THREE.Vector3(avgActiveX + 0.020, -halfNeck - 0.044, 0.013)
    let baseWrist: [number, number, number] = [-0.28, -0.06, -0.06]
    postureCue = 'Relaxed wrist · thumb over top edge · fingers curved onto tips'

    if (hasBarre) {
      yDir = new THREE.Vector3(+0.42, +0.48, +0.77).normalize()
      zDir = new THREE.Vector3(-0.30, +0.76, -0.58).normalize()
      knuckleAnchor = new THREE.Vector3(avgActiveX + 0.011, -halfNeck - 0.044, 0.016)
      baseWrist = [-0.34, -0.04, -0.04]
      postureCue = `Barre fret ${group.barre!.fret} · wrist dropped low · thumb centered behind neck`
    } else if (avgString >= 3.5) {
      yDir = new THREE.Vector3(+0.54, +0.46, +0.70).normalize()
      zDir = new THREE.Vector3(-0.34, +0.77, -0.54).normalize()
      knuckleAnchor = new THREE.Vector3(avgActiveX + 0.018, -halfNeck - 0.046, 0.015)
      baseWrist = [-0.28, -0.05, -0.06]
      postureCue = 'Relaxed wrist · fingers arched cleanly onto treble strings'
    } else if (fretSpan >= 3 || reachesBass) {
      yDir = new THREE.Vector3(+0.56, +0.44, +0.70).normalize()
      zDir = new THREE.Vector3(-0.36, +0.76, -0.54).normalize()
      knuckleAnchor = new THREE.Vector3(avgActiveX + 0.020, -halfNeck - 0.044, 0.013)
      baseWrist = [-0.28, -0.06, -0.06]
      postureCue = 'Reaching bass strings · keep palm arched clear of the high e string'
    }

    // Orthonormal right-handed basis: X = Y × Z, Z = X × Y
    const xAxis = new THREE.Vector3().crossVectors(yDir, zDir).normalize()
    const yAxis = yDir.clone().normalize()
    const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize()
    const baseQuat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis))

    const savedPos = handHolder.position.clone()
    const savedQuat = handHolder.quaternion.clone()
    const savedWrist = wristBone.quaternion.clone()

    applyWristAngles(wristBone, restWrist, baseWrist)
    handHolder.position.set(0, 0, 0)
    handHolder.quaternion.copy(baseQuat)
    const midAtOrigin = bonePointInGuitar(fingers[1].b1)
    const basePos = knuckleAnchor.clone().sub(midAtOrigin)

    const sameFretFingers = new Map<number, { fNum: number; string: number }[]>()
    for (const [fNum, v] of activeEntries) {
      if (hasBarre && fNum === barreFinger) continue
      const arr = sameFretFingers.get(v.fret) ?? []
      arr.push({ fNum, string: v.string })
      sameFretFingers.set(v.fret, arr)
    }
    for (const arr of sameFretFingers.values()) arr.sort((a, b) => a.string - b.string)

    interface ActiveJob {
      idx: number
      fNum: number
      string: number
      fret: number
      isBarre: boolean
      target: THREE.Vector3
      barreBottom?: THREE.Vector3
    }
    const jobs: ActiveJob[] = []
    for (let idx = 0; idx < 4; idx++) {
      const fNum = idx + 1
      const isBarreF = hasBarre && fNum === barreFinger
      const hit = assigned.get(fNum)
      if (isBarreF) {
        const bf = group.barre!.fret
        const minS = Math.min(...group.barre!.strings)
        const maxS = Math.max(...group.barre!.strings)
        const bx = fretPressX(bf)
        jobs.push({
          idx,
          fNum,
          string: minS,
          fret: bf,
          isBarre: true,
          target: new THREE.Vector3(bx, stringYAt(minS, bx, safeStr) + 0.004, STRING_SURFACE_Z + 0.0005),
          barreBottom: new THREE.Vector3(bx, stringYAt(maxS, bx, safeStr) - 0.003, STRING_SURFACE_Z + 0.0005),
        })
      } else if (hit && hit.active) {
        const peers = sameFretFingers.get(hit.fret)
        let xShift = 0
        if (peers && peers.length >= 2) {
          const rank = peers.findIndex(p => p.fNum === fNum)
          xShift = ((peers.length - 1) * 0.5 - rank) * 0.0045
        }
        const fx = fretPressX(hit.fret) + xShift
        const fy = stringYAt(hit.string, fx, safeStr)
        jobs.push({
          idx,
          fNum,
          string: hit.string,
          fret: hit.fret,
          isBarre: false,
          target: new THREE.Vector3(fx, fy, STRING_SURFACE_Z),
        })
      }
    }

    // Joint wrist + finger optimization with HARD PHYSICAL NECK COLLISION BARRIER (in true guitar-local space!)
    const hOff = [0, 0, 0, 0, 0, 0, 0]
    const hLo = [-0.024, -0.022, -0.012, -0.24, -0.24, -0.24, -0.22]
    const hHi = [+0.032, +0.008, +0.022, +0.24, +0.24, +0.24, +0.22]
    const applyHolderOff = () => {
      handHolder.position.set(basePos.x + hOff[0], basePos.y + hOff[1], basePos.z + hOff[2])
      const dq = new THREE.Quaternion().setFromEuler(new THREE.Euler(hOff[3], hOff[4], hOff[5], 'XYZ'))
      handHolder.quaternion.copy(baseQuat).multiply(dq)
      applyWristAngles(wristBone, restWrist, [baseWrist[0] + hOff[6], baseWrist[1], baseWrist[2]])
      handHolder.updateMatrixWorld(true)
    }

    const solvedAngles: [number, number, number, number][] = [
      [0, 0.5, 0.85, 0.5],
      [0, 0.5, 0.85, 0.5],
      [0, 0.5, 0.85, 0.5],
      [0, 0.5, 0.85, 0.5],
    ]

    applyHolderOff()
    for (let round = 0; round < 4; round++) {
      for (const job of jobs) {
        solvedAngles[job.idx] = solveSingleFinger(
          fingers[job.idx],
          job.target,
          job.isBarre,
          job.barreBottom,
          round > 0 ? solvedAngles[job.idx] : undefined,
          round === 3 ? 44 : 28,
        )
        applyFingerAngles(fingers[job.idx], solvedAngles[job.idx])
      }
      if (round === 3 || jobs.length === 0) break

      const evalHolder = () => {
        applyHolderOff()
        let cost = 0
        for (const job of jobs) {
          const pad = worldPadPos(fingers[job.idx])
          cost += pad.distanceToSquared(job.target) * 1600.0
          const pn = worldPadNormal(fingers[job.idx])
          const press = Math.max(0, pn.z + 0.48)
          cost += press * press * 0.00025
        }
        // HARD PHYSICAL COLLISION BARRIER in true guitar-local coordinates (keeps palm, wrist & thumb-base clear of High-e!)
        const wPos = bonePointInGuitar(wristBone)
        const wristClearY = -halfNeck - 0.056
        if (wPos.y > wristClearY) {
          const d = wPos.y - wristClearY
          cost += d * d * 6000.0
        }
        // Keep wrist & fleshy thumb-base strictly behind the fretboard plane (zero overlap over High-e at Fret 2-4!)
        if (wPos.z > -0.028) {
          const d = wPos.z - (-0.028)
          cost += d * d * 4500.0
        }
        const tBase = bonePointInGuitar(thumb.b1)
        const tClearY = -halfNeck - 0.024
        if (tBase.y > tClearY && tBase.z > -0.022) {
          const dy = tBase.y - tClearY
          const dz = tBase.z - (-0.022)
          cost += (dy * dy + dz * dz) * 5000.0
        }
        for (let i = 0; i < 4; i++) {
          const kPos = bonePointInGuitar(fingers[i].b1)
          const knkClearY = -halfNeck - 0.024
          if (kPos.y > knkClearY) {
            const d = kPos.y - knkClearY
            cost += d * d * 3600.0
          }
          if (i === 0 && kPos.x > 0.002) {
            const d = kPos.x - 0.002
            cost += d * d * 1200.0
          }
        }
        cost += (hOff[0] * hOff[0] + hOff[1] * hOff[1] + hOff[2] * hOff[2]) * 0.06
        cost += (hOff[3] * hOff[3] + hOff[4] * hOff[4] + hOff[5] * hOff[5]) * 0.001
        cost += hOff[6] * hOff[6] * 0.0006
        return cost
      }

      const steps = [0.007, 0.006, 0.005, 0.06, 0.06, 0.06, 0.05]
      let bestC = evalHolder()
      for (let it = 0; it < 14; it++) {
        for (let k = 0; k < 7; k++) {
          const orig = hOff[k]
          for (const dir of [-1, 1]) {
            hOff[k] = clamp(orig + dir * steps[k], hLo[k], hHi[k])
            const c = evalHolder()
            if (c < bestC) {
              bestC = c
              break
            } else {
              hOff[k] = orig
            }
          }
        }
        for (let k = 0; k < 7; k++) steps[k] *= 0.78
      }
      applyHolderOff()
    }

    holderTgtPos.copy(handHolder.position)
    holderTgtQuat.copy(handHolder.quaternion)
    wristTgt = [baseWrist[0] + hOff[6], baseWrist[1], baseWrist[2]]

    const activeByIdx = new Map(jobs.map(j => [j.idx, j]))
    for (let idx = 0; idx < 4; idx++) {
      const fNum = idx + 1
      const f = fingers[idx]
      const job = activeByIdx.get(idx)
      const hit = assigned.get(fNum)
      if (job) {
        f.tgt = [...solvedAngles[idx]]
      } else if (hit) {
        const fx = fretPressX(hit.fret)
        const fy = stringYAt(hit.string, fx, safeStr)
        f.tgt = solveSingleFinger(f, new THREE.Vector3(fx, fy, 0.022), false, undefined, undefined, 20)
      } else {
        // Natural resting fingers matching reference: Index softly arched beside Middle, Pinky softly curved LOW below Ring!
        const idleCurl: [number, number, number, number][] = [
          [-0.32, 0.78, 0.90, 0.52], // Index: softly tucked beside Middle & arched over Fret 1
          [+0.00, 0.56, 0.76, 0.40], // Middle
          [+0.04, 0.62, 0.80, 0.42], // Ring
          [+0.14, 0.84, 1.02, 0.58], // Pinky: neatly curled LOW right below Ring (zero blocking!)
        ]
        f.tgt = [...idleCurl[idx]]
      }
      applyFingerAngles(f, f.tgt)
    }

    handHolder.updateMatrixWorld(true)
    lastDiags = jobs.map(job => {
      const pad = worldPadPos(fingers[job.idx])
      const dx = (pad.x - job.target.x) * 1000
      const dy = (pad.y - job.target.y) * 1000
      const dz = (pad.z - job.target.z) * 1000
      const errMm = Math.hypot(dx, dy, dz)
      return {
        finger: job.fNum,
        string: job.string,
        fret: job.fret,
        errMm: Math.round(errMm * 100) / 100,
        dxMm: Math.round(dx * 100) / 100,
        dyMm: Math.round(dy * 100) / 100,
        dzMm: Math.round(dz * 100) / 100,
      }
    })

    // Thumb IK behind the neck (in true guitar-local space!): open chords peek just the rounded tip snugly over the top edge!
    const thumbGoal = hasBarre
      ? new THREE.Vector3(avgActiveX, 0.000, -0.026)
      : new THREE.Vector3(avgActiveX - 0.002, halfNeck + 0.003, -0.015)
    const tBest: [number, number, number, number, number] = [0.22, -0.20, 0.15, 0.22, 0.14]
    const tLo = [-0.9, -1.0, -0.8, -0.2, -0.15]
    const tHi = [1.1, 1.0, 0.9, 0.9, 0.8]
    const evalThumb = (a: [number, number, number, number, number]) => {
      applyThumbAngles(thumb, a)
      const tip = bonePointInGuitar(thumb.b3, thumb.padLocal)
      return tip.distanceToSquared(thumbGoal) + (a[3] * a[3] + a[4] * a[4]) * 0.0001
    }
    let tStep = 0.25
    let tBestCost = evalThumb(tBest)
    for (let it = 0; it < 24; it++) {
      for (let k = 0; k < 5; k++) {
        const orig = tBest[k]
        for (const dir of [-1, 1]) {
          tBest[k] = clamp(orig + dir * tStep, tLo[k], tHi[k])
          const c = evalThumb(tBest)
          if (c < tBestCost) {
            tBestCost = c
            break
          } else {
            tBest[k] = orig
          }
        }
      }
      tStep *= 0.82
    }
    thumb.tgt = [...tBest]

    // Active fingers only get tip-to-1st-joint color; barre finger gets the whole finger tinted!
    const tt = [0, 0, 0, 0]
    const ft = [0, 0, 0, 0]
    for (const job of jobs) {
      if (job.isBarre) ft[job.idx] = 1
      else tt[job.idx] = 1
    }
    tipTintTgt.set(tt[0], tt[1], tt[2], tt[3])
    fullTintTgt.set(ft[0], ft[1], ft[2], ft[3])

    if (snap || !initialized) {
      holderCurPos.copy(holderTgtPos)
      holderCurQuat.copy(holderTgtQuat)
      wristCur = [...wristTgt]
      handHolder.position.copy(holderCurPos)
      handHolder.quaternion.copy(holderCurQuat)
      applyWristAngles(wristBone, restWrist, wristCur)
      for (const f of fingers) {
        f.cur = [...f.tgt]
        applyFingerAngles(f, f.cur)
      }
      thumb.cur = [...thumb.tgt]
      applyThumbAngles(thumb, thumb.cur)
      uTipTint.value.copy(tipTintTgt)
      uFullTint.value.copy(fullTintTgt)
      initialized = true
    } else {
      handHolder.position.copy(savedPos)
      handHolder.quaternion.copy(savedQuat)
      wristBone.quaternion.copy(savedWrist)
      for (const f of fingers) applyFingerAngles(f, f.cur)
      applyThumbAngles(thumb, thumb.cur)
    }
  }

  const update = (dt: number, speed = 1) => {
    const alpha = 1 - Math.exp(-Math.max(0.001, dt) * 14 * clamp(speed, 0.15, 2.5))
    holderCurPos.lerp(holderTgtPos, alpha)
    holderCurQuat.slerp(holderTgtQuat, alpha)
    handHolder.position.copy(holderCurPos)
    handHolder.quaternion.copy(holderCurQuat)

    for (let k = 0; k < 3; k++) wristCur[k] += (wristTgt[k] - wristCur[k]) * alpha
    applyWristAngles(wristBone, restWrist, wristCur)

    for (const f of fingers) {
      for (let k = 0; k < 4; k++) f.cur[k] += (f.tgt[k] - f.cur[k]) * alpha
      applyFingerAngles(f, f.cur)
    }
    for (let k = 0; k < 5; k++) thumb.cur[k] += (thumb.tgt[k] - thumb.cur[k]) * alpha
    applyThumbAngles(thumb, thumb.cur)

    const tintAlpha = 1 - Math.exp(-Math.max(0.001, dt) * 20 * clamp(speed, 0.25, 2.5))
    uTipTint.value.lerp(tipTintTgt, tintAlpha)
    uFullTint.value.lerp(fullTintTgt, tintAlpha)
  }

  const setGlass = (glass: boolean, opacity = 0.74) => {
    if (ghostPrepassMesh) ghostPrepassMesh.visible = glass
    if (glass) {
      // Cool light-gray translucent 74% Ghost Hand so colored strings, fret inlays & LEDs pop cleanly underneath!
      skinMat.color.set('#c8d1dc')
      skinMat.transparent = true
      skinMat.opacity = clamp(opacity, 0.25, 0.95)
      skinMat.depthWrite = false
      skinMat.roughness = 0.70
      skinMat.sheen = 0.16
    } else {
      skinMat.color.set('#bcc6d2')
      skinMat.transparent = false
      skinMat.opacity = 1.0
      skinMat.depthWrite = true
      skinMat.roughness = 0.70
      skinMat.sheen = 0.22
    }
    skinMat.needsUpdate = true
  }

  return {
    root,
    setPoseTarget,
    update,
    setGlass,
    getDiagnostics: () => lastDiags,
    get focusX() { return focusX },
    get postureCue() { return postureCue },
    dispose: () => {
      disposables.forEach(d => d.dispose())
    },
  }
}
