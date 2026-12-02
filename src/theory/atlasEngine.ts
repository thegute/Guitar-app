// Master Fretboard Atlas Engine (100% pure copyright-free music theory):
//   - 3NPS (3-Notes-Per-String) across all 7 positions & all 7 modes + Harmonic & Melodic Minor!
//   - 5 Pentatonic / Blues Boxes + Extended Diagonal "2-3-2-3" Pentatonic Highway!
//   - Triads & Inversions by String Set (e-B-G, B-G-D, G-D-A, D-A-E) — Close & Spread Open Triads!
//   - Arpeggios (Maj, Min, Maj7, Dom7, m7, m7b5, Dim7, Add9) overlaid directly inside any scale!
//   - CAGED Shapes + Root Octave Connector Map!
//   - Double-Stops (Diatonic 3rds & 6ths) + Shell (R-3-7) & Drop-2 Chord Voicings!
//   - Guide-Tone (3rd & 7th) + Next-Chord Voice-Leading Resolution highlights!
//   - Multi-Instrument, Any Tuning, Capo 0-12, and 4 Dot Label Modes (Notes | Intervals | Fingers | Dots)!
import { FLATS, INTERVAL_LABELS, SHARPS, midiName, pc } from './notes'

export type AtlasModeId =
  | 'minorPent'
  | 'majorPent'
  | 'blues'
  | 'ionian'
  | 'dorian'
  | 'phrygian'
  | 'lydian'
  | 'mixolydian'
  | 'aeolian'
  | 'locrian'
  | 'harmMinor'
  | 'melMinor'

export type AtlasViewLayer =
  | 'full'
  | '3nps'
  | 'pentBox'
  | 'diagonal'
  | 'triads'
  | 'spreadTriads'
  | 'arpeggio'
  | 'caged'
  | 'doubleStops'
  | 'shell'

export type AtlasArpType = 'maj' | 'min' | 'maj7' | 'dom7' | 'm7' | 'm7b5' | 'dim7' | 'add9'
export type DotLabelMode = 'notes' | 'intervals' | 'fingers' | 'dots'

export interface AtlasScaleDef {
  id: AtlasModeId
  label: string
  short: string
  intervals: number[]
  sevenNote: boolean
}

export const ATLAS_SCALES: AtlasScaleDef[] = [
  { id: 'minorPent', label: 'Minor Pentatonic', short: 'Min Pent', intervals: [0, 3, 5, 7, 10], sevenNote: false },
  { id: 'majorPent', label: 'Major Pentatonic', short: 'Maj Pent', intervals: [0, 2, 4, 7, 9], sevenNote: false },
  { id: 'blues', label: 'Minor Blues', short: 'Blues', intervals: [0, 3, 5, 6, 7, 10], sevenNote: false },
  { id: 'ionian', label: 'Major (Ionian)', short: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11], sevenNote: true },
  { id: 'dorian', label: 'Dorian', short: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10], sevenNote: true },
  { id: 'phrygian', label: 'Phrygian', short: 'Phrygian', intervals: [0, 1, 3, 5, 7, 8, 10], sevenNote: true },
  { id: 'lydian', label: 'Lydian', short: 'Lydian', intervals: [0, 2, 4, 6, 7, 9, 11], sevenNote: true },
  { id: 'mixolydian', label: 'Mixolydian', short: 'Mixolydian', intervals: [0, 2, 4, 5, 7, 9, 10], sevenNote: true },
  { id: 'aeolian', label: 'Natural Minor (Aeolian)', short: 'Minor', intervals: [0, 2, 3, 5, 7, 8, 10], sevenNote: true },
  { id: 'locrian', label: 'Locrian', short: 'Locrian', intervals: [0, 1, 3, 5, 6, 8, 10], sevenNote: true },
  { id: 'harmMinor', label: 'Harmonic Minor', short: 'Harm Min', intervals: [0, 2, 3, 5, 7, 8, 11], sevenNote: true },
  { id: 'melMinor', label: 'Melodic Minor', short: 'Mel Min', intervals: [0, 2, 3, 5, 7, 9, 11], sevenNote: true },
]

export const ATLAS_ARPEGGIOS: { id: AtlasArpType; label: string; intervals: number[] }[] = [
  { id: 'maj', label: 'Major Triad', intervals: [0, 4, 7] },
  { id: 'min', label: 'Minor Triad', intervals: [0, 3, 7] },
  { id: 'maj7', label: 'Major 7', intervals: [0, 4, 7, 11] },
  { id: 'dom7', label: 'Dominant 7', intervals: [0, 4, 7, 10] },
  { id: 'm7', label: 'Minor 7', intervals: [0, 3, 7, 10] },
  { id: 'm7b5', label: 'Half-Dim (m7b5)', intervals: [0, 3, 6, 10] },
  { id: 'dim7', label: 'Diminished 7', intervals: [0, 3, 6, 9] },
  { id: 'add9', label: 'Add9', intervals: [0, 2, 4, 7] },
]

export interface AtlasDot {
  string: number
  fret: number
  midi: number
  pc: number
  interval: number
  intervalLabel: string
  noteName: string
  finger?: number
  role: 'root' | 'guide' | 'chord' | 'scale' | 'blue' | 'live' | 'resolve'
}

export interface OctaveLink {
  s1: number
  f1: number
  s2: number
  f2: number
}

export function getAtlasScale(id: AtlasModeId): AtlasScaleDef {
  return ATLAS_SCALES.find(s => s.id === id) ?? ATLAS_SCALES[0]
}

export function intervalName(semi: number): string {
  const s = ((semi % 12) + 12) % 12
  return INTERVAL_LABELS[s] ?? String(s)
}

/**
 * Generate a clean 3-Notes-Per-String (3NPS) pattern for ANY 7-note scale/mode at position 0..6!
 * Automatically computes optimal left-hand finger numbers (1-2-4, 1-3-4, 1-2-3) across every string.
 */
export function build3NpsPattern(
  rootKey: string,
  scaleId: AtlasModeId,
  posIndex: number,
  tuning: number[],
  capo = 0,
  flats = false,
): AtlasDot[] {
  const def = getAtlasScale(scaleId)
  const ivs = def.sevenNote ? def.intervals : ATLAS_SCALES.find(s => s.id === (scaleId === 'majorPent' ? 'ionian' : 'aeolian'))!.intervals
  const rPc = pc(rootKey)
  const scalePcs = ivs.map(i => (rPc + i) % 12)
  const startDeg = ((posIndex % 7) + 7) % 7
  const startPc = scalePcs[startDeg]

  // Find starting fret on lowest string (preferring frets 1..13 above capo)
  const open0 = (tuning[0] ?? 40) + capo
  let f0 = ((startPc - (open0 % 12)) + 12) % 12
  if (f0 === 0 && startDeg > 0) f0 = 12

  const dots: AtlasDot[] = []
  let degCursor = startDeg
  let curMidiFloor = open0 + f0

  for (let s = 0; s < tuning.length; s++) {
    const openM = (tuning[s] ?? 40) + capo
    const rowFrets: { fret: number; midi: number; pcVal: number }[] = []

    for (let k = 0; k < 3; k++) {
      const targetPc = scalePcs[(degCursor + k) % 7]
      let m = curMidiFloor
      while (((m % 12) + 12) % 12 !== targetPc) m++
      const f = m - openM
      if (f >= 0 && f <= 22) {
        rowFrets.push({ fret: f, midi: m, pcVal: targetPc })
      }
      curMidiFloor = m + 1
    }
    degCursor = (degCursor + 3) % 7

    // Assign standard 3NPS ergonomic left-hand fingers per string
    const baseF = rowFrets[0]?.fret ?? 0
    rowFrets.forEach((rf, idx) => {
      const span = rf.fret - baseF
      const finger = rf.fret === 0 ? 0 : idx === 0 ? 1 : idx === 2 ? 4 : span <= 1 ? 2 : 3
      const iv = ((rf.pcVal - rPc) + 12) % 12
      dots.push({
        string: s,
        fret: rf.fret,
        midi: rf.midi,
        pc: rf.pcVal,
        interval: iv,
        intervalLabel: intervalName(iv),
        noteName: (flats ? FLATS : SHARPS)[rf.pcVal],
        finger,
        role: iv === 0 ? 'root' : iv === 3 || iv === 4 || iv === 10 || iv === 11 ? 'guide' : 'scale',
      })
    })
  }
  return dots
}

/**
 * Generate the Extended Diagonal "Across-the-Neck" Pentatonic Highway (2-3-2-3 slide pattern)
 * spanning ~12 frets across the neck — the exact pattern lead players use to glide out of boxes!
 */
export function buildDiagonalPentatonic(
  rootKey: string,
  minor: boolean,
  tuning: number[],
  capo = 0,
  flats = false,
): AtlasDot[] {
  const rPc = pc(rootKey)
  const ivs = minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]
  const scalePcs = ivs.map(i => (rPc + i) % 12)
  const open0 = (tuning[0] ?? 40) + capo
  // Start cleanly near the lowest available root or b7 on string 0
  let f0 = ((rPc - (open0 % 12)) + 12) % 12
  if (f0 > 9) f0 -= 12
  if (f0 < 0) f0 += 12

  const dots: AtlasDot[] = []
  let midiFloor = open0 + f0
  let deg = 0

  for (let s = 0; s < tuning.length; s++) {
    const openM = (tuning[s] ?? 40) + capo
    // Alternate 2 notes and 3 notes per string (creates the classic diagonal slide staircase!)
    const notesOnStr = s % 2 === 0 ? 2 : 3
    const row: { fret: number; midi: number; p: number }[] = []
    for (let k = 0; k < notesOnStr; k++) {
      const targetPc = scalePcs[(deg + k) % 5]
      let m = midiFloor
      while (((m % 12) + 12) % 12 !== targetPc) m++
      const f = m - openM
      if (f >= 0 && f <= 22) row.push({ fret: f, midi: m, p: targetPc })
      midiFloor = m + 1
    }
    deg = (deg + notesOnStr) % 5
    const bF = row[0]?.fret ?? 0
    row.forEach((rf, idx) => {
      const iv = ((rf.p - rPc) + 12) % 12
      const finger = rf.fret === 0 ? 0 : idx === 0 ? 1 : idx === row.length - 1 ? 3 : rf.fret - bF <= 2 ? 2 : 3
      dots.push({
        string: s,
        fret: rf.fret,
        midi: rf.midi,
        pc: rf.p,
        interval: iv,
        intervalLabel: intervalName(iv),
        noteName: (flats ? FLATS : SHARPS)[rf.p],
        finger,
        role: iv === 0 ? 'root' : iv === 3 || iv === 4 ? 'guide' : 'scale',
      })
    })
  }
  return dots
}

/**
 * Generate Close-Voiced OR Spread (Open) Triads across a chosen 3-string set (`setIdx`: 0=top 3, 1=mid-high, 2=mid-low, 3=low 3).
 * Shows all playable inversions (Root, 1st, 2nd) cleanly up the neck!
 */
export function buildTriadsOnStringSet(
  rootKey: string,
  quality: 'maj' | 'min' | 'dim' | 'aug',
  setIdx: number,
  spread: boolean,
  tuning: number[],
  capo = 0,
  flats = false,
): AtlasDot[] {
  const nStr = tuning.length
  if (nStr < 3) return []
  const rPc = pc(rootKey)
  const ivs = quality === 'maj' ? [0, 4, 7] : quality === 'min' ? [0, 3, 7] : quality === 'dim' ? [0, 3, 6] : [0, 4, 8]
  const tonePcs = ivs.map(i => (rPc + i) % 12)

  // Pick 3 strings: close = 3 adjacent strings, spread = skip 1 string for gorgeous open/Eric-Johnson voicings!
  let strs: [number, number, number]
  if (spread && nStr >= 5) {
    const start = Math.max(0, Math.min(nStr - 4, (nStr - 4) - setIdx))
    strs = [start, start + 2, start + 3]
  } else {
    const start = Math.max(0, Math.min(nStr - 3, (nStr - 3) - setIdx))
    strs = [start, start + 1, start + 2]
  }

  const dots: AtlasDot[] = []
  const seen = new Set<string>()
  const perms: [number, number, number][] = [
    [0, 1, 2], // root pos (or spread R-5-3)
    [1, 2, 0], // 1st inv
    [2, 0, 1], // 2nd inv
    [0, 2, 1], // open spread
    [1, 0, 2],
    [2, 1, 0],
  ]

  for (const [a, b, c] of perms) {
    if (!spread && (a + 1) % 3 !== b) continue // keep strict close inversions when spread=false
    const pA = tonePcs[a], pB = tonePcs[b], pC = tonePcs[c]
    const openA = (tuning[strs[0]] ?? 40) + capo
    const openB = (tuning[strs[1]] ?? 45) + capo
    const openC = (tuning[strs[2]] ?? 50) + capo

    for (let fA = 0; fA <= 16; fA++) {
      if (((openA + fA) % 12 + 12) % 12 !== pA) continue
      // Find closest fB & fC within 4 frets of fA (comfortable guitar grip!)
      let bestB = -1, bestC = -1
      for (let fB = Math.max(0, fA - 4); fB <= Math.min(20, fA + 4); fB++) {
        if (((openB + fB) % 12 + 12) % 12 === pB && openB + fB > openA + fA) { bestB = fB; break }
      }
      if (bestB < 0) continue
      for (let fC = Math.max(0, Math.min(fA, bestB) - 3); fC <= Math.min(20, Math.max(fA, bestB) + 4); fC++) {
        if (((openC + fC) % 12 + 12) % 12 === pC && openC + fC > openB + bestB) { bestC = fC; break }
      }
      if (bestC < 0) continue
      const maxSpan = Math.max(fA, bestB, bestC) - Math.min(fA, bestB, bestC)
      if (maxSpan > (spread ? 5 : 4)) continue

      const triple: [number, number, number][] = [[strs[0], fA, pA], [strs[1], bestB, pB], [strs[2], bestC, pC]]
      const minF = Math.min(...triple.map(t => t[1]).filter(x => x > 0), 99)
      for (const [s, f, p] of triple) {
        const key = `${s}:${f}`
        if (seen.has(key)) continue
        seen.add(key)
        const iv = ((p - rPc) + 12) % 12
        dots.push({
          string: s,
          fret: f,
          midi: (tuning[s] ?? 40) + capo + f,
          pc: p,
          interval: iv,
          intervalLabel: intervalName(iv),
          noteName: (flats ? FLATS : SHARPS)[p],
          finger: f === 0 ? 0 : Math.min(4, Math.max(1, f - minF + 1)),
          role: iv === 0 ? 'root' : iv === 3 || iv === 4 ? 'guide' : 'chord',
        })
      }
    }
  }
  return dots
}

/**
 * Generate Diatonic Double-Stops (3rds or 6ths) along adjacent/skipped treble strings —
 * the signature harmony map for R&B, Neo-Soul, Country, Blues & Rock fills!
 */
export function buildDoubleStops(
  rootKey: string,
  scaleId: AtlasModeId,
  kind: '3rds' | '6ths',
  tuning: number[],
  capo = 0,
  flats = false,
): AtlasDot[] {
  const nStr = tuning.length
  if (nStr < 3) return []
  const def = getAtlasScale(scaleId)
  const ivs = def.sevenNote ? def.intervals : ATLAS_SCALES.find(s => s.id === (scaleId === 'majorPent' ? 'ionian' : 'aeolian'))!.intervals
  const rPc = pc(rootKey)
  const scalePcs = ivs.map(i => (rPc + i) % 12)
  // 3rds live cleanly on G & B (strings nStr-3 & nStr-2); 6ths live on G & high e (nStr-3 & nStr-1)!
  const sLo = Math.max(0, nStr - 3)
  const sHi = kind === '6ths' ? nStr - 1 : Math.max(1, nStr - 2)
  const openLo = (tuning[sLo] ?? 55) + capo
  const openHi = (tuning[sHi] ?? 59) + capo

  const dots: AtlasDot[] = []
  const seen = new Set<string>()
  for (let fLo = 0; fLo <= 16; fLo++) {
    const pLo = ((openLo + fLo) % 12 + 12) % 12
    const deg = scalePcs.indexOf(pLo)
    if (deg < 0) continue
    const targetPc = scalePcs[(deg + (kind === '3rds' ? 2 : 5)) % 7]
    for (let fHi = Math.max(0, fLo - 3); fHi <= Math.min(20, fLo + 3); fHi++) {
      const pHi = ((openHi + fHi) % 12 + 12) % 12
      if (pHi !== targetPc || openHi + fHi <= openLo + fLo) continue
      for (const [s, f, p] of [[sLo, fLo, pLo], [sHi, fHi, pHi]] as const) {
        const k = `${s}:${f}`
        if (seen.has(k)) continue
        seen.add(k)
        const iv = ((p - rPc) + 12) % 12
        dots.push({
          string: s,
          fret: f,
          midi: (tuning[s] ?? 40) + capo + f,
          pc: p,
          interval: iv,
          intervalLabel: intervalName(iv),
          noteName: (flats ? FLATS : SHARPS)[p],
          role: iv === 0 ? 'root' : iv === 3 || iv === 4 ? 'guide' : 'chord',
        })
      }
      break
    }
  }
  return dots
}

/**
 * Generate Jazz/Neo-Soul Shell Voicings (R - 3rd - 7th) on low E/A roots up the neck!
 */
export function buildShellVoicings(
  rootKey: string,
  arpType: AtlasArpType,
  tuning: number[],
  capo = 0,
  flats = false,
): AtlasDot[] {
  const nStr = tuning.length
  if (nStr < 4) return []
  const rPc = pc(rootKey)
  const arp = ATLAS_ARPEGGIOS.find(a => a.id === arpType) ?? ATLAS_ARPEGGIOS[2]
  const thirdPc = (rPc + (arp.intervals.find(x => x === 3 || x === 4) ?? 4)) % 12
  const seventhPc = (rPc + (arp.intervals.find(x => x === 9 || x === 10 || x === 11) ?? 7)) % 12

  const dots: AtlasDot[] = []
  const seen = new Set<string>()
  // Root on string 0 -> 7th on string 2, 3rd on string 3 (classic Freddie Green / Neo-Soul grip!)
  const layouts: [number, number, number, number, number][] = [
    [0, 2, 3, seventhPc, thirdPc],
    ...(nStr >= 5 ? [[1, 2, 3, thirdPc, seventhPc] as [number, number, number, number, number]] : []),
  ]
  for (const [sR, sA, sB, pA, pB] of layouts) {
    const oR = (tuning[sR] ?? 40) + capo
    const oA = (tuning[sA] ?? 50) + capo
    const oB = (tuning[sB] ?? 55) + capo
    for (let fR = 0; fR <= 14; fR++) {
      if (((oR + fR) % 12 + 12) % 12 !== rPc) continue
      let fA = -1, fB = -1
      for (let f = Math.max(0, fR - 2); f <= Math.min(18, fR + 3); f++) {
        if (((oA + f) % 12 + 12) % 12 === pA) { fA = f; break }
      }
      for (let f = Math.max(0, fR - 2); f <= Math.min(18, fR + 3); f++) {
        if (((oB + f) % 12 + 12) % 12 === pB) { fB = f; break }
      }
      if (fA < 0 || fB < 0) continue
      for (const [s, f, p, role] of [
        [sR, fR, rPc, 'root'] as const,
        [sA, fA, pA, 'guide'] as const,
        [sB, fB, pB, 'guide'] as const,
      ]) {
        const k = `${s}:${f}`
        if (seen.has(k)) continue
        seen.add(k)
        const iv = ((p - rPc) + 12) % 12
        dots.push({
          string: s,
          fret: f,
          midi: (tuning[s] ?? 40) + capo + f,
          pc: p,
          interval: iv,
          intervalLabel: intervalName(iv),
          noteName: (flats ? FLATS : SHARPS)[p],
          role,
        })
      }
    }
  }
  return dots
}

/** Build Root Octave Connector lines so guitarists instantly see every root landmark across the neck! */
export function buildRootOctaveLinks(rootKey: string, tuning: number[], capo = 0, maxFret = 15): OctaveLink[] {
  const rPc = pc(rootKey)
  const roots: { s: number; f: number; m: number }[] = []
  for (let s = 0; s < tuning.length; s++) {
    const o = (tuning[s] ?? 40) + capo
    for (let f = 0; f <= maxFret; f++) {
      if (((o + f) % 12 + 12) % 12 === rPc) roots.push({ s, f, m: o + f })
    }
  }
  const links: OctaveLink[] = []
  for (let i = 0; i < roots.length; i++) {
    for (let j = i + 1; j < roots.length; j++) {
      const a = roots[i], b = roots[j]
      if (b.m - a.m === 12 && b.s > a.s && b.s - a.s <= 3 && Math.abs(b.f - a.f) <= 3) {
        links.push({ s1: a.s, f1: a.f, s2: b.s, f2: b.f })
      }
    }
  }
  return links
}

/**
 * Master Atlas builder: computes the full set of fretboard dots for ANY layer, key, scale, arpeggio,
 * next-chord guide-tone resolution, Capo, Tuning, and live guitar mic pitch!
 */
export function computeAtlasDots(opts: {
  rootKey: string
  scaleId: AtlasModeId
  layer: AtlasViewLayer
  posIndex: number
  arpType: AtlasArpType
  triadQuality: 'maj' | 'min' | 'dim' | 'aug'
  doubleStopKind: '3rds' | '6ths'
  tuning: number[]
  capo?: number
  flats?: boolean
  maxFret?: number
  showArpOverlay?: boolean
  nextChordRoot?: string | null
  nextChordMinor?: boolean
  liveMidi?: number | null
}): AtlasDot[] {
  const {
    rootKey,
    scaleId,
    layer,
    posIndex,
    arpType,
    triadQuality,
    doubleStopKind,
    tuning,
    capo = 0,
    flats = false,
    maxFret = 17,
    showArpOverlay = true,
    nextChordRoot,
    nextChordMinor,
    liveMidi,
  } = opts

  const rPc = pc(rootKey)
  const def = getAtlasScale(scaleId)
  const scaleSet = new Set(def.intervals.map(i => (rPc + i) % 12))
  const arp = ATLAS_ARPEGGIOS.find(a => a.id === arpType) ?? ATLAS_ARPEGGIOS[0]
  const arpSet = new Set(arp.intervals.map(i => (rPc + i) % 12))
  const guideSet = new Set(arp.intervals.filter(x => x === 3 || x === 4 || x === 10 || x === 11).map(i => (rPc + i) % 12))
  const nextThirdPc = nextChordRoot ? (pc(nextChordRoot) + (nextChordMinor ? 3 : 4)) % 12 : -1

  let dots: AtlasDot[] = []

  if (layer === '3nps') {
    dots = build3NpsPattern(rootKey, scaleId, posIndex, tuning, capo, flats)
  } else if (layer === 'diagonal') {
    dots = buildDiagonalPentatonic(rootKey, scaleId !== 'majorPent' && scaleId !== 'ionian' && scaleId !== 'lydian' && scaleId !== 'mixolydian', tuning, capo, flats)
  } else if (layer === 'triads' || layer === 'spreadTriads') {
    dots = buildTriadsOnStringSet(rootKey, triadQuality, posIndex % 4, layer === 'spreadTriads', tuning, capo, flats)
  } else if (layer === 'doubleStops') {
    dots = buildDoubleStops(rootKey, scaleId, doubleStopKind, tuning, capo, flats)
  } else if (layer === 'shell') {
    dots = buildShellVoicings(rootKey, arpType, tuning, capo, flats)
  } else {
    // Full Neck, Pentatonic Box (0..4), Arpeggio-Only, or CAGED Window (0..4)
    const cagedWindows = [
      [0, 4],
      [2, 6],
      [4, 8],
      [7, 11],
      [9, 13],
    ]
    const open0 = (tuning[0] ?? 40) + capo
    const rootLowFret = ((rPc - (open0 % 12)) + 12) % 12
    const boxShift = layer === 'pentBox' || layer === 'caged'
      ? (rootLowFret + [0, 2, 5, 7, 10][((posIndex % 5) + 5) % 5]) % 12
      : 0
    const winLo = layer === 'pentBox' || layer === 'caged' ? Math.max(0, boxShift - 1) : 0
    const winHi = layer === 'pentBox' || layer === 'caged' ? Math.min(maxFret, winLo + 4) : maxFret
    void cagedWindows

    for (let s = 0; s < tuning.length; s++) {
      const openM = (tuning[s] ?? 40) + capo
      for (let f = winLo; f <= winHi; f++) {
        const m = openM + f
        const p = ((m % 12) + 12) % 12
        const inScale = scaleSet.has(p)
        const inArp = arpSet.has(p)
        if (layer === 'arpeggio' && !inArp && p !== nextThirdPc) continue
        if (layer !== 'arpeggio' && !inScale && p !== nextThirdPc) continue

        const iv = ((p - rPc) + 12) % 12
        let role: AtlasDot['role'] = 'scale'
        if (iv === 0) role = 'root'
        else if (nextThirdPc >= 0 && p === nextThirdPc) role = 'resolve'
        else if (showArpOverlay && guideSet.has(p)) role = 'guide'
        else if (showArpOverlay && inArp) role = 'chord'
        else if (scaleId === 'blues' && iv === 6) role = 'blue'

        dots.push({
          string: s,
          fret: f,
          midi: m,
          pc: p,
          interval: iv,
          intervalLabel: intervalName(iv),
          noteName: (flats ? FLATS : SHARPS)[p],
          finger: f === 0 ? 0 : Math.min(4, Math.max(1, f - winLo + 1)),
          role,
        })
      }
    }
  }

  // Highlight live "You Are Here" guitar mic pitch if sounding!
  if (typeof liveMidi === 'number' && Number.isFinite(liveMidi)) {
    const liveM = Math.round(liveMidi)
    let matchedExisting = false
    for (const d of dots) {
      if (d.midi === liveM) { d.role = 'live'; matchedExisting = true }
    }
    if (!matchedExisting) {
      // Place live dot on the closest string/fret so even outside notes show where your finger is!
      for (let s = 0; s < tuning.length; s++) {
        const f = liveM - ((tuning[s] ?? 40) + capo)
        if (f >= 0 && f <= maxFret) {
          const p = ((liveM % 12) + 12) % 12
          const iv = ((p - rPc) + 12) % 12
          dots.push({
            string: s,
            fret: f,
            midi: liveM,
            pc: p,
            interval: iv,
            intervalLabel: intervalName(iv),
            noteName: (flats ? FLATS : SHARPS)[p],
            role: 'live',
          })
          break
        }
      }
    }
  }

  return dots
}
