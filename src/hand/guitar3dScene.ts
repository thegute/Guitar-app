// Real-world-scale 3D Jet-Black & Silver Fender Stratocaster Neck & Headstock (Three.js).
// 1 world unit = 1 meter (true Fender 25.5" = 0.6477 m scale length for 1:1 anatomical hand fit).
//
// Headstock silhouette & 6-in-line tuner post coordinates are extracted directly from a 1:1 millimeter
// Fender Stratocaster luthier CAD blueprint (180 mm headstock, 42.8 mm nut, straight nut-to-post string pull,
// authentic stepped Fender face, recessed truss rod plug, chrome butterfly string tree, 6-in-line Fender keys).
// Finished in clean matte black / dark gray / silver with the owner's mirror-chrome circular Brandy medallion (live chord / key badge while playing).
import * as THREE from 'three'

export const SCALE_LENGTH = 0.6477 // 25.5 inches in meters
export const NUM_FRETS = 19
export const FINGER_HEX = ['#e5e7eb', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444']
/** a note tapped with the picking hand (finger 5 in the hand data, a "T" in the tab) */
export const TAP_HEX = '#e879f9'

/** Exact X coordinate of fret wire `f` (nut = 0, higher frets go left along -X). */
export function fretWireX(f: number): number {
  if (f <= 0) return 0
  return -(SCALE_LENGTH * (1 - Math.pow(2, -f / 12)))
}

/** Ideal fingertip X coordinate for fret `f` (just behind the metal fret wire for clean tone). */
export function fretPressX(f: number): number {
  if (f <= 0) return 0.006
  const xPrev = fretWireX(f - 1)
  const xCurr = fretWireX(f)
  return xPrev + (xCurr - xPrev) * 0.64
}

/** Neck width at position x (meters), exact modern Fender Stratocaster taper (42.8 mm nut -> 52.5 mm 12th). */
export function neckWidthAt(x: number, nStr = 6): number {
  const nutW = nStr === 4 ? 0.036 : 0.0428
  const twelfthW = nStr === 4 ? 0.044 : 0.0525
  const t = Math.max(0, Math.min(1, -x / (SCALE_LENGTH * 0.5)))
  return nutW + (twelfthW - nutW) * t
}

/** Exact Y coordinate of string `s` (0 = Low E at top/+Y, nStr-1 = High e at bottom/-Y). */
export function stringYAt(s: number, x: number, nStr = 6): number {
  const edgePad = 0.0038
  const halfSpan = Math.max(0.01, neckWidthAt(x, nStr) * 0.5 - edgePad)
  const frac = nStr > 1 ? s / (nStr - 1) : 0.5
  return halfSpan * (1 - 2 * frac)
}

/** Exact Z height of the string centerline above the fretboard plane (meters). */
export const STRING_SURFACE_Z = 0.0032

export interface BuiltGuitar3D {
  root: THREE.Group
  stringMeshes: THREE.Mesh[]
  stringBaseColors: THREE.Color[]
  dotMeshes: Map<string, THREE.Mesh>
  highlightNotes: (notes: { string: number; fret: number; finger: number }[], mutedStrings?: number[]) => void
  setLabelOrientation: (stageTiltZ: number, mirrorX: number, visible?: boolean) => void
  setHeadstockDisplay: (label?: string | null, isKey?: boolean) => void
  dispose: () => void
}

// 6 exact 1:1 CAD Fender Stratocaster 6-in-line tuner post centers (meters from nut center)
const STRAT_TUNERS: [number, number][] = [
  [0.02720, +0.02112], // Low E
  [0.05134, +0.01450], // A
  [0.07549, +0.00787], // D
  [0.09965, +0.00124], // G
  [0.12378, -0.00537], // B
  [0.14794, -0.01200], // High e
]

const DEFAULT_BADGE_URL = `${import.meta.env?.BASE_URL ?? './'}models/brandy-headstock-badge.png`

/** Builds a matte obsidian & silver electric guitar neck + Strat headstock with dynamic Chord/Key display & chrome Brandy medallion when idle. */
export function buildStratGuitar3D(nStr = 6, badgeUrl = DEFAULT_BADGE_URL): BuiltGuitar3D {
  const root = new THREE.Group()
  const disposables: { dispose: () => void }[] = []

  // Clean matte black / dark gray / silver palette (high contrast, zero distracting wood grain!)
  const boardMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0c0e12'),
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.08,
  })
  const neckMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#14171d'),
    roughness: 0.58,
    metalness: 0.04,
    envMapIntensity: 0.14,
  })
  const headstockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#161920'),
    roughness: 0.46,
    metalness: 0.08,
    envMapIntensity: 0.22,
  })
  const edgeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2c313b'),
    roughness: 0.45,
    metalness: 0.22,
    envMapIntensity: 0.3,
  })
  const chromeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eef2f6'),
    metalness: 0.92,
    roughness: 0.16,
    envMapIntensity: 1.25,
  })
  const fretMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e8edf3'),
    emissive: new THREE.Color('#475569'),
    emissiveIntensity: 0.22,
    metalness: 0.78,
    roughness: 0.22,
    envMapIntensity: 0.9,
  })
  const nutMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#20242c'),
    roughness: 0.42,
    metalness: 0.12,
    envMapIntensity: 0.22,
  })
  const trussMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#08090c'),
    roughness: 0.8,
    envMapIntensity: 0.08,
  })
  disposables.push(boardMat, neckMat, headstockMat, edgeMat, chromeMat, fretMat, nutMat, trussMat)

  // 1. Tapered Jet-Black Fretboard (from nut x=0 to fret 17)
  const endX = fretWireX(NUM_FRETS) - 0.015
  const neckLen = -endX
  const segX = 24
  const boardGeo = new THREE.BoxGeometry(neckLen, 1, 0.0056, segX, 1, 1)
  const pos = boardGeo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i)
    const wx = lx - neckLen * 0.5
    const w = neckWidthAt(wx, nStr)
    const ly = pos.getY(i)
    const lz = pos.getZ(i)
    const camber = lz > 0 ? (1 - Math.pow(ly * 2, 2)) * 0.0008 : 0
    pos.setXYZ(i, wx, ly * w, lz - 0.0028 + camber)
  }
  boardGeo.computeVertexNormals()
  const boardMesh = new THREE.Mesh(boardGeo, boardMat)
  boardMesh.receiveShadow = true
  root.add(boardMesh)
  disposables.push(boardGeo)

  // Subtle dark graphite side binding rails
  for (const side of [-1, 1]) {
    const p0 = new THREE.Vector3(0, side * (neckWidthAt(0, nStr) * 0.5 + 0.0003), -0.0005)
    const p1 = new THREE.Vector3(endX, side * (neckWidthAt(endX, nStr) * 0.5 + 0.0003), -0.0005)
    const bGeo = new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 8, 0.00065, 6, false)
    root.add(new THREE.Mesh(bGeo, edgeMat))
    disposables.push(bGeo)
  }

  // Rounded Modern-C Satin Black Neck Back (20.5 mm depth at 1st fret -> 22.5 mm at 12th)
  const backGeo = new THREE.CylinderGeometry(0.5, 0.5, neckLen, 24, segX, false, Math.PI * 0.5, Math.PI)
  backGeo.rotateZ(Math.PI / 2)
  const bpos = backGeo.attributes.position
  for (let i = 0; i < bpos.count; i++) {
    const lx = bpos.getX(i)
    const wx = lx - neckLen * 0.5
    const w = neckWidthAt(wx, nStr)
    const ly = bpos.getY(i)
    const lz = bpos.getZ(i)
    const depth = 0.0156 + (-wx / neckLen) * 0.0024
    bpos.setXYZ(i, wx, ly * w, -0.0052 + lz * 2 * depth)
  }
  backGeo.computeVertexNormals()
  const backMesh = new THREE.Mesh(backGeo, neckMat)
  backMesh.receiveShadow = true
  root.add(backMesh)
  disposables.push(backGeo)

  // 2. Dark Nut at x = 0
  const nutGeo = new THREE.BoxGeometry(0.0034, neckWidthAt(0, nStr) + 0.0006, 0.0044)
  const nutMesh = new THREE.Mesh(nutGeo, nutMat)
  nutMesh.position.set(0.0017, 0, 0.0014)
  root.add(nutMesh)
  disposables.push(nutGeo)

  // 3. Crisp Bright Silver Fret Wires (clean black fretboard with subtle silver fret markers)
  for (let f = 1; f <= NUM_FRETS; f++) {
    const fx = fretWireX(f)
    const fw = neckWidthAt(fx, nStr)
    const wireGeo = new THREE.CylinderGeometry(0.00105, 0.00105, fw + 0.0008, 10)
    const wire = new THREE.Mesh(wireGeo, fretMat)
    wire.position.set(fx, 0, 0.0010)
    wire.receiveShadow = true
    root.add(wire)
    disposables.push(wireGeo)
  }

  // Authentic fretboard pearl inlay dots + white side dots + crisp upright fret numbers (3, 5, 7, 9, 12, 15, 17)
  const inlayMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9aa6b8'),
    roughness: 0.34,
    metalness: 0.22,
    envMapIntensity: 0.35,
  })
  const inlayGeo = new THREE.CircleGeometry(0.0028, 22)
  const sideDotMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
  const sideDotGeo = new THREE.CircleGeometry(0.00125, 14)
  sideDotGeo.rotateX(-Math.PI * 0.5)
  disposables.push(inlayMat, inlayGeo, sideDotMat, sideDotGeo)

  const makeFretLabelTex = (num: number) => {
    const c = document.createElement('canvas')
    c.width = 96
    c.height = 64
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, 96, 64)
    ctx.fillStyle = 'rgba(15, 18, 26, 0.78)'
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'
    ctx.lineWidth = 3
    const rx = 14, ry = 8, rw = 68, rh = 48, rr = 14
    ctx.beginPath()
    ctx.moveTo(rx + rr, ry)
    ctx.lineTo(rx + rw - rr, ry)
    ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr)
    ctx.lineTo(rx + rw, ry + rh - rr)
    ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh)
    ctx.lineTo(rx + rr, ry + rh)
    ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr)
    ctx.lineTo(rx, ry + rr)
    ctx.quadraticCurveTo(rx, ry, rx + rr, ry)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#e2e8f0'
    ctx.font = '800 32px system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(num), 48, 33)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }

  const fretLabelGroup = new THREE.Group()
  root.add(fretLabelGroup)

  const markerFrets = [3, 5, 7, 9, 12, 15, 17]
  for (const f of markerFrets) {
    if (f > NUM_FRETS) continue
    const midX = (fretWireX(f - 1) + fretWireX(f)) * 0.5
    // Face inlay dot(s) on fretboard
    const ys = f === 12 ? [-0.0095, +0.0095] : [0]
    for (const iy of ys) {
      const inlay = new THREE.Mesh(inlayGeo, inlayMat)
      inlay.position.set(midX, iy, 0.00058)
      inlay.receiveShadow = true
      root.add(inlay)
    }
    // White side dot(s) on top (+Y, Low-E) edge
    const xs = f === 12 ? [midX - 0.0038, midX + 0.0038] : [midX]
    for (const sx of xs) {
      const dot = new THREE.Mesh(sideDotGeo, sideDotMat)
      dot.position.set(sx, neckWidthAt(sx, nStr) * 0.5 + 0.00045, -0.0026)
      root.add(dot)
    }
    // Always-upright crisp fret number sprite flanking the top (Low-E) edge of the neck
    const tex = makeFretLabelTex(f)
    const sMat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
    const sprite = new THREE.Sprite(sMat)
    sprite.position.set(midX, neckWidthAt(midX, nStr) * 0.5 + 0.0105, 0.0012)
    sprite.scale.set(0.0155, 0.0105, 1)
    sprite.renderOrder = 3
    fretLabelGroup.add(sprite)
    disposables.push(tex, sMat)
  }

  // 4. EXACT 1:1 MILLIMETER CAD FENDER STRATOCASTER HEADSTOCK (extracted directly from luthier blueprint!)
  const hsShape = new THREE.Shape()
  const halfNut = neckWidthAt(0, nStr) * 0.5 // +0.02140 m
  const yScale = nStr === 4 ? 0.85 : 1.0

  hsShape.moveTo(0.00000, -halfNut)
  hsShape.lineTo(0.00000, +halfNut)
  // Upper Fender shoulder bump right past the nut (Low-E side)
  hsShape.bezierCurveTo(0.00329, +0.02141 * yScale, 0.00687, +0.02457 * yScale, 0.01057, +0.02776 * yScale)
  hsShape.bezierCurveTo(0.01177, +0.02879 * yScale, 0.01304, +0.02975 * yScale, 0.01417, +0.03086 * yScale)
  hsShape.bezierCurveTo(0.01863, +0.03522 * yScale, 0.02348, +0.03615 * yScale, 0.02817, +0.03486 * yScale)
  // Exact straight 6-in-line Fender top tuner edge (sloping cleanly so all 6 strings pull dead-straight!)
  hsShape.lineTo(0.16349, -0.00253 * yScale)
  // Classic rounded Fender Stratocaster scroll nose tip (180 mm)
  hsShape.bezierCurveTo(0.17325, -0.00523 * yScale, 0.17997, -0.01516 * yScale, 0.17997, -0.02606 * yScale)
  hsShape.bezierCurveTo(0.17997, -0.03974 * yScale, 0.16908, -0.05090 * yScale, 0.15573, -0.05090 * yScale)
  hsShape.bezierCurveTo(0.15031, -0.05090 * yScale, 0.14529, -0.04906 * yScale, 0.14125, -0.04596 * yScale)
  // Iconic tight Stratocaster under-scroll inward notch right below the 6th tuner
  hsShape.bezierCurveTo(0.13655, -0.04184 * yScale, 0.13216, -0.03732 * yScale, 0.12716, -0.03360 * yScale)
  hsShape.bezierCurveTo(0.12294, -0.03047 * yScale, 0.11790, -0.03089 * yScale, 0.11302, -0.03213 * yScale)
  // Long sleek lower waist line down to the Stratocaster lower chin
  hsShape.lineTo(0.05891, -0.04588 * yScale)
  // Rounded lower Stratocaster chin sweeping smoothly back to the High-e edge of the nut
  hsShape.bezierCurveTo(0.05140, -0.04779 * yScale, 0.04313, -0.04582 * yScale, 0.03943, -0.03848 * yScale)
  hsShape.bezierCurveTo(0.03177, -0.02332 * yScale, 0.01800, -0.02114 * yScale, 0.00241, -halfNut)
  hsShape.closePath()

  // Authentic Fender 13 mm headstock thickness stepped ~6 mm below the fretboard plane
  const hsGeo = new THREE.ExtrudeGeometry(hsShape, {
    depth: 0.013,
    bevelEnabled: true,
    bevelThickness: 0.0012,
    bevelSize: 0.0010,
    bevelSegments: 3,
    curveSegments: 32,
  })
  const hsMesh = new THREE.Mesh(hsGeo, headstockMat)
  hsMesh.position.set(0.0015, 0, -0.0196)
  hsMesh.receiveShadow = true
  hsMesh.castShadow = true
  root.add(hsMesh)
  disposables.push(hsGeo)

  // Authentic Fender smooth R30 concave transition scoop right past the nut
  const scoopGeo = new THREE.CylinderGeometry(0.0072, 0.0072, neckWidthAt(0, nStr) * 0.98, 16, 1, false, 0, Math.PI * 0.5)
  scoopGeo.rotateY(Math.PI * 0.5)
  const scoopMesh = new THREE.Mesh(scoopGeo, headstockMat)
  scoopMesh.position.set(0.0085, 0, -0.0068)
  root.add(scoopMesh)
  disposables.push(scoopGeo)

  // Authentic Fender oval truss-rod access plug right past the nut
  const plugGeo = new THREE.CapsuleGeometry(0.0032, 0.0065, 6, 12)
  plugGeo.rotateZ(Math.PI / 2)
  const plugMesh = new THREE.Mesh(plugGeo, trussMat)
  plugMesh.scale.set(1, 0.78, 0.2)
  plugMesh.position.set(0.0145, 0.0005, -0.0052)
  root.add(plugMesh)
  disposables.push(plugGeo)

  // 5. Dynamic Headstock Medallion: Mirror-Chrome Brandy Face when idle, Live Chord / Key badge when playing!
  const brandyBadgeTex = new THREE.TextureLoader().load(badgeUrl)
  brandyBadgeTex.colorSpace = THREE.SRGBColorSpace

  const chordCanvas = document.createElement('canvas')
  chordCanvas.width = 160
  chordCanvas.height = 160
  const chordCtx = chordCanvas.getContext('2d')!
  const chordBadgeTex = new THREE.CanvasTexture(chordCanvas)
  chordBadgeTex.colorSpace = THREE.SRGBColorSpace

  const drawHeadstockBadge = (text: string, isKey: boolean) => {
    const ctx = chordCtx
    ctx.clearRect(0, 0, 160, 160)
    // Glossy obsidian disc
    ctx.beginPath()
    ctx.arc(80, 80, 74, 0, Math.PI * 2)
    ctx.fillStyle = '#0a0f1d'
    ctx.fill()
    // Glowing outer ring: cyan for active chord, amber for song key
    ctx.lineWidth = 6
    ctx.strokeStyle = isKey ? '#f59e0b' : '#38bdf8'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(80, 80, 62, 0, Math.PI * 2)
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(226,232,240,0.36)'
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (isKey) {
      ctx.fillStyle = '#fcd34d'
      ctx.font = '800 22px system-ui, -apple-system, sans-serif'
      ctx.fillText('KEY', 80, 50)
      ctx.fillStyle = '#ffffff'
      const sz = text.length >= 4 ? 42 : 54
      ctx.font = `900 ${sz}px system-ui, -apple-system, sans-serif`
      ctx.fillText(text, 80, 96)
    } else {
      ctx.fillStyle = '#f8fafc'
      const sz = text.length >= 5 ? 36 : text.length === 4 ? 44 : text.length === 3 ? 52 : text.length === 2 ? 62 : 74
      ctx.font = `900 ${sz}px system-ui, -apple-system, sans-serif`
      ctx.fillText(text, 80, 84)
    }
    chordBadgeTex.needsUpdate = true
  }

  const badgeMat = new THREE.MeshStandardMaterial({
    map: brandyBadgeTex,
    transparent: true,
    alphaTest: 0.12,
    metalness: 0.94,
    roughness: 0.14,
    color: 0xeef3f8,
    envMapIntensity: 1.45,
  })
  const badgeGeo = new THREE.CircleGeometry(0.0138, 48)
  const badgeMesh = new THREE.Mesh(badgeGeo, badgeMat)
  badgeMesh.position.set(0.060, -0.0326 * yScale, -0.0050)
  badgeMesh.rotation.z = -Math.PI * 0.5
  root.add(badgeMesh)
  disposables.push(brandyBadgeTex, chordBadgeTex, badgeMat, badgeGeo)

  let lastHeadstockKey = '__brandy__'
  let currentStageTiltZ = (36 * Math.PI) / 180
  let isTextBadge = false
  const applyBadgeRotation = () => {
    // Keep Brandy's portrait oriented along the Strat headstock (-90 deg),
    // and keep live Chord/Key text 100% upright & horizontal to the viewer (-stageTiltZ)!
    badgeMesh.rotation.z = isTextBadge ? -currentStageTiltZ : -Math.PI * 0.5
  }

  const setHeadstockDisplay = (label?: string | null, isKey = false) => {
    const clean = (label || '').trim()
    const key = clean ? `${isKey ? 'K:' : 'C:'}${clean}` : '__brandy__'
    if (key === lastHeadstockKey) return
    lastHeadstockKey = key
    if (!clean) {
      isTextBadge = false
      badgeMat.map = brandyBadgeTex
      badgeMat.metalness = 0.94
      badgeMat.roughness = 0.14
      badgeMat.emissive.setHex(0x000000)
      badgeMat.emissiveIntensity = 0
      badgeMat.toneMapped = true
      badgeMat.needsUpdate = true
      applyBadgeRotation()
    } else {
      isTextBadge = true
      drawHeadstockBadge(clean, isKey)
      badgeMat.map = chordBadgeTex
      badgeMat.metalness = 0.18
      badgeMat.roughness = 0.32
      badgeMat.emissive.setHex(0x0f172a)
      badgeMat.emissiveIntensity = 0.45
      badgeMat.toneMapped = false
      badgeMat.needsUpdate = true
      applyBadgeRotation()
    }
  }

  // 6. 6 Authentic Fender Chrome 6-in-Line Tuners (at exact CAD hole centers, keys perpendicular to top edge!)
  const pegPosts: THREE.Vector3[] = []
  const postGeo = new THREE.CylinderGeometry(0.0030, 0.0030, 0.0128, 16)
  postGeo.rotateX(Math.PI / 2)
  const collarGeo = new THREE.CylinderGeometry(0.0056, 0.0060, 0.0022, 6)
  collarGeo.rotateX(Math.PI / 2)
  const washerGeo = new THREE.CylinderGeometry(0.0070, 0.0070, 0.0009, 18)
  washerGeo.rotateX(Math.PI / 2)
  const shaftGeo = new THREE.CylinderGeometry(0.0018, 0.0018, 0.011, 10)

  // Classic Fender/Schaller chrome kidney/chamfered tuning key button
  const btnShape = new THREE.Shape()
  btnShape.moveTo(-0.0055, -0.0062)
  btnShape.lineTo(0.0055, -0.0062)
  btnShape.lineTo(0.0074, 0.0)
  btnShape.lineTo(0.0055, 0.0062)
  btnShape.lineTo(-0.0055, 0.0062)
  btnShape.lineTo(-0.0074, 0.0)
  btnShape.closePath()
  const btnGeo = new THREE.ExtrudeGeometry(btnShape, {
    depth: 0.0032,
    bevelEnabled: true,
    bevelThickness: 0.0009,
    bevelSize: 0.0008,
    bevelSegments: 2,
  })
  btnGeo.center()
  disposables.push(postGeo, collarGeo, washerGeo, shaftGeo, btnGeo)

  // Top edge slope angle of the real Fender Stratocaster headstock (~ -15.4 deg relative to neck centerline)
  const tunerEdgeAngle = Math.atan2(-0.00253 - 0.03486, 0.16349 - 0.02817) // ~ -0.269 rad
  const outNormalX = -Math.sin(tunerEdgeAngle) // +0.266
  const outNormalY = Math.cos(tunerEdgeAngle)  // +0.964

  for (let i = 0; i < nStr; i++) {
    const idx = nStr === 6 ? i : Math.round((i / Math.max(1, nStr - 1)) * 5)
    const [tx, tyBase] = STRAT_TUNERS[idx]
    const px = tx + 0.0015
    const py = tyBase * yScale

    // Vertical string post + hex nut + chrome washer sitting flush on the headstock face (z = -0.0054)
    const post = new THREE.Mesh(postGeo, chromeMat)
    post.position.set(px, py, -0.0005)
    root.add(post)

    const collar = new THREE.Mesh(collarGeo, chromeMat)
    collar.position.set(px, py, -0.0044)
    root.add(collar)

    const washer = new THREE.Mesh(washerGeo, chromeMat)
    washer.position.set(px, py, -0.0052)
    root.add(washer)

    // Tuning shaft & chrome key projecting cleanly perpendicular out the straight Strat top edge!
    const keyGroup = new THREE.Group()
    keyGroup.position.set(px + outNormalX * 0.0115, py + outNormalY * 0.0115, -0.0132)
    keyGroup.rotation.z = tunerEdgeAngle
    const shaft = new THREE.Mesh(shaftGeo, chromeMat)
    shaft.position.set(0, 0.002, 0)
    keyGroup.add(shaft)
    const btn = new THREE.Mesh(btnGeo, chromeMat)
    btn.position.set(0, 0.0095, 0)
    btn.rotation.y = [0.22, -0.24, 0.34, -0.14, 0.72, 0.18][i % 6]
    keyGroup.add(btn)
    root.add(keyGroup)

    // String winds cleanly onto the underside of the post so every string stays dead-straight from nut to post!
    const syNut = stringYAt(i, 0, nStr)
    const windY = Math.abs(py - syNut) < 0.006 ? syNut : py - 0.0028
    pegPosts.push(new THREE.Vector3(px, windY, 0.0012))
  }

  // Authentic Fender chrome butterfly string tree on the B & High-e strings (between Tuner 2 & Tuner 3)
  if (nStr === 6) {
    const treeGroup = new THREE.Group()
    const treeX = 0.056
    const treeY = (stringYAt(4, 0, 6) + stringYAt(5, 0, 6)) * 0.5
    const treePost = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.0042, 10).rotateX(Math.PI / 2), chromeMat)
    treePost.position.set(0, 0, -0.0032)
    const treeWing = new THREE.Mesh(new THREE.BoxGeometry(0.0042, 0.0085, 0.0012), chromeMat)
    treeWing.position.set(0, 0, -0.0009)
    treeGroup.add(treePost, treeWing)
    treeGroup.position.set(treeX, treeY, 0)
    root.add(treeGroup)
    disposables.push(treePost.geometry, treeWing.geometry)
  }

  // 7. 6 Crisp Realistic Strings (glowing in KGuitar finger colors when used, silver when open, dark gray when muted!)
  const stringMeshes: THREE.Mesh[] = []
  const stringBaseColors: THREE.Color[] = []
  for (let s = 0; s < nStr; s++) {
    const gauge = 0.00084 - (s / Math.max(1, nStr - 1)) * 0.00034
    const pHeel = new THREE.Vector3(endX, stringYAt(s, endX, nStr), STRING_SURFACE_Z - 0.0002)
    const pNut = new THREE.Vector3(0.0017, stringYAt(s, 0, nStr), STRING_SURFACE_Z)
    const pPeg = pegPosts[s]

    const curve = new THREE.CurvePath<THREE.Vector3>()
    curve.add(new THREE.LineCurve3(pHeel, pNut))
    curve.add(new THREE.LineCurve3(pNut, pPeg))
    const tubeGeo = new THREE.TubeGeometry(curve, 18, gauge, 6, false)
    const baseColor = new THREE.Color(0xcbd5e1)
    const strMat = new THREE.MeshStandardMaterial({
      color: baseColor.clone(),
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
      metalness: 0.72,
      roughness: 0.24,
    })
    const mesh = new THREE.Mesh(tubeGeo, strMat)
    root.add(mesh)
    stringMeshes.push(mesh)
    stringBaseColors.push(baseColor)
    disposables.push(tubeGeo, strMat)
  }

  // Build a smooth radial neon-bloom glow texture in memory (zero extra network requests, 60fps mobile WebGL!)
  const makeGlowTexture = () => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)')
    g.addColorStop(0.24, 'rgba(255,255,255,0.88)')
    g.addColorStop(0.52, 'rgba(255,255,255,0.36)')
    g.addColorStop(0.80, 'rgba(255,255,255,0.10)')
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }
  const glowTex = makeGlowTexture()
  disposables.push(glowTex)

  // True multi-layer glowing fret-contact LEDs (FrontSide automatically hides cleanly in Back of Neck view!)
  const dotMeshes = new Map<string, THREE.Mesh>()
  const contactCoreGeo = new THREE.CircleGeometry(0.0033, 24)
  const contactRingGeo = new THREE.RingGeometry(0.0035, 0.0052, 28)
  const contactBloomGeo = new THREE.PlaneGeometry(0.024, 0.024)
  disposables.push(contactCoreGeo, contactRingGeo, contactBloomGeo)

  const contactPool: { dot: THREE.Mesh; ring: THREE.Mesh; bloom: THREE.Mesh }[] = []
  for (let i = 0; i < 8; i++) {
    const dMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      depthTest: false,
      transparent: true,
      opacity: 0.94,
      side: THREE.FrontSide,
    })
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
      depthWrite: false,
      depthTest: false,
      side: THREE.FrontSide,
    })
    const bMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      side: THREE.FrontSide,
    })
    const dot = new THREE.Mesh(contactCoreGeo, dMat)
    const ring = new THREE.Mesh(contactRingGeo, rMat)
    const bloom = new THREE.Mesh(contactBloomGeo, bMat)
    // Draw glowing LED core & soft neon bloom cleanly through the translucent fingertips!
    dot.renderOrder = 4
    ring.renderOrder = 4
    bloom.renderOrder = 5
    dot.visible = false
    ring.visible = false
    bloom.visible = false
    root.add(dot, ring, bloom)
    contactPool.push({ dot, ring, bloom })
    disposables.push(dMat, rMat, bMat)
  }

  const highlightNotes = (notes: { string: number; fret: number; finger: number }[], mutedStrings?: number[]) => {
    const activeStr = new Set(notes.map(n => n.string))
    const mutedSet = new Set(mutedStrings ?? [])
    if (!mutedStrings && notes.length > 0) {
      for (let s = 0; s < nStr; s++) {
        if (!activeStr.has(s)) mutedSet.add(s)
      }
    }

    for (const p of contactPool) {
      p.dot.visible = false
      p.ring.visible = false
      p.bloom.visible = false
    }
    let dotIdx = 0

    for (let s = 0; s < nStr; s++) {
      const m = stringMeshes[s]
      const mat = m.material as THREE.MeshStandardMaterial
      const isMuted = mutedSet.has(s) && !activeStr.has(s)
      if (isMuted) {
        mat.color.setHex(0x3a404a)
        mat.emissive.setHex(0x000000)
        mat.emissiveIntensity = 0
        mat.metalness = 0.12
        mat.roughness = 0.85
        mat.toneMapped = true
      } else {
        mat.color.copy(stringBaseColors[s])
        mat.emissive.setHex(0x000000)
        mat.emissiveIntensity = 0
        mat.metalness = 0.72
        mat.roughness = 0.24
        mat.toneMapped = true
      }
      mat.needsUpdate = true
    }

    for (const n of notes) {
      if (n.string < 0 || n.string >= nStr) continue
      const m = stringMeshes[n.string]
      const mat = m.material as THREE.MeshStandardMaterial
      if (n.fret === 0) {
        mat.color.setHex(0xf1f5f9)
        mat.emissive.setHex(0x94a3b8)
        mat.emissiveIntensity = 0.50
        mat.metalness = 0.55
        mat.roughness = 0.2
        mat.toneMapped = true
        mat.needsUpdate = true
      } else if (n.fret > 0) {
        // Exact vivid saturated KGuitar chord-diagram color (toneMapped: false prevents ACES Filmic pastel washout!)
        const hex = n.finger === 5 ? TAP_HEX : FINGER_HEX[Math.max(1, Math.min(4, n.finger))]
        const col = new THREE.Color(hex)
        mat.color.copy(col)
        mat.emissive.copy(col)
        mat.emissiveIntensity = 0.96
        mat.metalness = 0.05
        mat.roughness = 0.22
        mat.toneMapped = false
        mat.needsUpdate = true
        if (dotIdx < contactPool.length) {
          const p = contactPool[dotIdx++]
          // Saturated glowing core matching the chord diagram color with subtle bright highlight center!
          const hotCore = col.clone().lerp(new THREE.Color(0xffffff), 0.20)
          ;(p.dot.material as THREE.MeshBasicMaterial).color.copy(hotCore)
          ;(p.ring.material as THREE.MeshBasicMaterial).color.copy(col)
          ;(p.bloom.material as THREE.MeshBasicMaterial).color.copy(col)
          const fx = fretPressX(n.fret)
          const fy = stringYAt(n.string, fx, nStr)
          p.dot.position.set(fx, fy, STRING_SURFACE_Z - 0.0005)
          p.ring.position.set(fx, fy, STRING_SURFACE_Z - 0.0003)
          p.bloom.position.set(fx, fy, STRING_SURFACE_Z - 0.0001)
          p.dot.visible = true
          p.ring.visible = true
          p.bloom.visible = true
        }
      }
    }
  }

  const setLabelOrientation = (stageTiltZ: number, mirrorX: number, visible = true) => {
    fretLabelGroup.visible = visible
    currentStageTiltZ = stageTiltZ
    // Keep headstock medallion text upright when flipped left-handed or switching camera presets!
    badgeMesh.scale.x = mirrorX < 0 ? -1 : 1
    applyBadgeRotation()
  }

  return {
    root,
    stringMeshes,
    stringBaseColors,
    dotMeshes,
    highlightNotes,
    setLabelOrientation,
    setHeadstockDisplay,
    dispose: () => {
      disposables.forEach(d => d.dispose())
    },
  }
}

/**
 * Pure parser for the 3D headstock medallion display:
 *   - Idle (no active notes or no label) -> { text: null } -> shows the Mirror-Chrome Brandy medallion!
 *   - Scale / Solo Box / Key label -> { text: 'Am', isKey: true } -> amber KEY badge
 *   - Active chord / fret label -> { text: 'G', isKey: false } -> glowing cyan Chord badge
 */
export function parseHeadstockDisplay(
  chordLabel?: string | null,
  hasActiveNotes = true,
): { text: string | null; isKey: boolean } {
  if (!hasActiveNotes || !chordLabel) return { text: null, isKey: false }
  const trimmed = chordLabel.trim()
  if (!trimmed) return { text: null, isKey: false }

  const keyMatch = trimmed.match(/^(?:key\s+)?([A-G][#b♭♯]?m?)\s+(?:box|3nps|pent|diag|triad|caged|scale|mode|shell)/i)
  if (keyMatch) return { text: keyMatch[1], isKey: true }

  const explicitKey = trimmed.match(/^key\s+([A-G][#b♭♯]?m?)/i)
  if (explicitKey) return { text: explicitKey[1], isKey: true }

  // Strip trailing "(Capo 2)", "(Barre)", "· Fr 5", etc. to keep the circular badge crisp & readable
  const head = trimmed
    .replace(/\s*\([^)]*\)/g, '')
    .split(/\s*[·•—–]\s*/)[0]
    .trim()
  if (!head || head.length > 7) return { text: null, isKey: false }
  return { text: head, isKey: false }
}
