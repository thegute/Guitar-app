// Shared catalog of ALL playable versions of any chord up the neck (Open, E-shape & A-shape Barres,
// CAGED movable shapes, and every neck inversion of Top 3 / Mid 3 / Low 3 triads) with smart Neck Zone
// voice-leading for Chords Library, Floating Hand Coach, Flow Coach, Jam, and Strum Machine.
import { chordShapes, type Instrument } from '../instrument'
import type { Voicing } from './chords'
import { buildBarreByRoot, buildTriadVoicing, type FlowVoicingStyle } from './flowVoicings'
import { parseChordQual } from './harmonicFlow'
import { cagedShapes } from '../learn/caged'

export type ChordVersionCategory = 'open' | 'barre' | 'triad-top' | 'triad-mid' | 'triad-low'
export type ChordVersionFilter = 'all' | 'open' | 'barre' | 'triads' | 'triad-top' | 'triad-mid' | 'triad-low'
export type NeckZone = 'any' | 'low' | 'mid' | 'high'

export const NECK_ZONES: { id: NeckZone; label: string; short: string; targetFret: number }[] = [
  { id: 'any', label: 'All neck', short: 'Any', targetFret: 3 },
  { id: 'low', label: 'Low (Fr 1–4)', short: 'Low', targetFret: 2 },
  { id: 'mid', label: 'Mid (Fr 5–8)', short: 'Mid', targetFret: 6.5 },
  { id: 'high', label: 'High (Fr 9–12+)', short: 'High', targetFret: 10.5 },
]

export interface ChordVersion {
  id: string
  voicing: Voicing
  category: ChordVersionCategory
  baseFret: number
  avgFret: number
  /** Compact pill label, e.g. "Open", "Fr 3 · A", "Fr 8 · E", "Fr 12 · Top 3" */
  shortLabel: string
  /** Full guitarist label, e.g. "Fret 8 · E-shape Barre", "Fret 12 · Top 3 (2nd inv)" */
  label: string
  shapeTag?: 'C' | 'A' | 'G' | 'E' | 'D'
  inversion?: 'Root' | '1st' | '2nd'
}

const SUFFIX_FROM_SYM: Record<string, string> = {
  '': 'major',
  m: 'minor',
  min: 'minor',
}

function parseRootAndSuffix(symbol: string): { root: string; suffix: string; qual: string; rootPc: number } | null {
  const m = symbol.trim().match(/^([A-G][#b]?)(.*)$/)
  if (!m) return null
  const root = m[1]
  const raw = m[2].trim()
  const suffix = SUFFIX_FROM_SYM[raw] ?? raw
  const parsed = parseChordQual(symbol)
  const rootPc = parsed?.rootPc ?? 0
  const qual = parsed?.qual ?? (suffix === 'minor' ? 'm' : suffix === 'major' ? '' : suffix)
  return { root, suffix, qual, rootPc }
}

function fretStats(frets: number[]): { baseFret: number; avgFret: number; hasOpen: boolean; frettedCount: number } {
  const pos = frets.filter(f => f > 0)
  const hasOpen = frets.some(f => f === 0)
  const minF = pos.length ? Math.min(...pos) : 0
  const maxF = pos.length ? Math.max(...pos) : 0
  const baseFret = pos.length && maxF > 4 ? minF : (hasOpen || minF <= 1 ? 1 : minF)
  const avgFret = pos.length ? pos.reduce((a, b) => a + b, 0) / pos.length : 0
  return { baseFret, avgFret, hasOpen, frettedCount: pos.length }
}

function classifyShapeTag(frets: number[], inst: Instrument, rootPc: number): 'C' | 'A' | 'G' | 'E' | 'D' | undefined {
  if (inst.strings < 6) return undefined
  const bassIdx = frets.findIndex(f => f >= 0)
  if (bassIdx < 0) return undefined
  const bassPc = (inst.midis[bassIdx] + frets[bassIdx]) % 12
  if (bassIdx === 0 && bassPc === rootPc) {
    // Low-E root: distinguish E-shape (barres or compact lower fret on bass) vs G-shape (bass fret > middle frets)
    const midFret = frets[2] >= 0 ? frets[2] : frets[3]
    if (midFret >= 0 && frets[0] >= midFret + 2) return 'G'
    return 'E'
  }
  if (bassIdx === 1 && bassPc === rootPc) {
    const dFret = frets[2]
    if (dFret >= 0 && frets[1] > dFret) return 'C'
    return 'A'
  }
  if (bassIdx === 2 && bassPc === rootPc) return 'D'
  return undefined
}

const cache = new Map<string, ChordVersion[]>()

/**
 * Returns every practical version of `symbol` up the guitar neck (Open, E-shape & A-shape Barres,
 * CAGED movable shapes, and all neck inversions of Top 3 / Mid 3 / Low 3 triads), deduplicated & sorted low→high.
 */
export function allChordVersions(symbol: string, inst: Instrument, explicitSuffix?: string): ChordVersion[] {
  const key = `${inst.id}|${inst.tuning.id}|${symbol}|${explicitSuffix ?? ''}`
  const hit = cache.get(key)
  if (hit) return hit

  const parsed = parseRootAndSuffix(symbol)
  if (!parsed) return []
  const { root, qual, rootPc } = parsed
  const suffix = explicitSuffix ?? parsed.suffix
  const nStr = inst.strings

  const seenFrets = new Set<string>()
  const out: ChordVersion[] = []

  const addVoicing = (
    voicing: Voicing,
    category: ChordVersionCategory,
    opts?: { shapeTag?: 'C' | 'A' | 'G' | 'E' | 'D'; inversion?: 'Root' | '1st' | '2nd' },
  ) => {
    const frets = voicing.frets.slice(0, nStr)
    if (frets.filter(f => f >= 0).length < 3) return
    // Guard against impossible open-string + high-fret mixtures
    if (frets.includes(0) && frets.some(f => f > 4)) return
    const sig = frets.join(',')
    if (seenFrets.has(sig)) return
    seenFrets.add(sig)

    const { baseFret, avgFret, hasOpen } = fretStats(frets)
    const midi = voicing.midi?.length
      ? voicing.midi
      : frets.map((f, s) => (f >= 0 ? inst.midis[s] + f : -1)).filter(m => m >= 0)
    const normalized: Voicing = {
      frets,
      fingers: voicing.fingers?.length ? voicing.fingers.slice(0, nStr) : frets.map(() => 0),
      barres: voicing.barres ?? [],
      baseFret,
      midi,
    }

    const shapeTag = opts?.shapeTag ?? (category === 'open' || category === 'barre' ? classifyShapeTag(frets, inst, rootPc) : undefined)
    let shortLabel: string
    let label: string
    if (category === 'triad-top' || category === 'triad-mid' || category === 'triad-low') {
      const setShort = category === 'triad-top' ? 'Top 3' : category === 'triad-mid' ? 'Mid 3' : 'Low 3'
      const posTxt = hasOpen && baseFret <= 1 ? 'Open' : `Fr ${baseFret}`
      shortLabel = `${posTxt} · ${setShort}`
      label = `${posTxt === 'Open' ? 'Open' : `Fret ${baseFret}`} · ${setShort}${opts?.inversion ? ` (${opts.inversion})` : ''}`
    } else if (category === 'open') {
      shortLabel = shapeTag ? `Open · ${shapeTag}` : 'Open'
      label = shapeTag ? `Open · ${shapeTag} shape` : 'Open position'
    } else {
      const isBarre = normalized.barres.length > 0
      const posTxt = baseFret <= 1 ? 'Fr 1' : `Fr ${baseFret}`
      shortLabel = shapeTag
        ? `${posTxt} · ${shapeTag}${isBarre ? '-Barre' : ''}`
        : `${posTxt}${isBarre ? ' · Barre' : ''}`
      label = shapeTag
        ? `Fret ${baseFret} · ${shapeTag}-shape${isBarre ? ' Barre' : ''}`
        : `Fret ${baseFret}${isBarre ? ' · Barre' : ' shape'}`
    }

    out.push({
      id: `${category}:${sig}`,
      voicing: normalized,
      category,
      baseFret,
      avgFret,
      shortLabel,
      label,
      shapeTag,
      inversion: opts?.inversion,
    })
  }

  // 1. Guarantee clean Open, A-shape Barre, and E-shape Barre first so near-duplicate doubled-bass barres dedup cleanly
  const standardBarreQuals = new Set(['', 'm', '7', 'm7', 'maj7', 'dim', 'sus4', 'sus2'])
  const bareQual = suffix === 'major' ? '' : suffix === 'minor' ? 'm' : suffix
  const seenUpperBarre = new Set<string>()
  const addWithBarreDedup = (
    voicing: Voicing,
    category: ChordVersionCategory,
    opts?: { shapeTag?: 'C' | 'A' | 'G' | 'E' | 'D'; inversion?: 'Root' | '1st' | '2nd' },
  ) => {
    if (category === 'barre' && nStr === 6) {
      const upperSig = voicing.frets.slice(1).join(',')
      if (seenUpperBarre.has(upperSig)) return
      seenUpperBarre.add(upperSig)
    }
    addVoicing(voicing, category, opts)
  }

  // Library shapes first for Open + special chords, then guaranteed E & A barres
  const libShapes = chordShapes(root, suffix, inst)
  for (const v of libShapes) {
    const { baseFret, hasOpen } = fretStats(v.frets)
    const isBarre = v.barres.length > 0 && (!hasOpen || baseFret > 1)
    const isOpen = hasOpen && baseFret <= 1 && !isBarre
    if (isOpen) addVoicing(v, 'open')
  }

  if (inst.strings === 6 && standardBarreQuals.has(bareQual)) {
    const aBarre = buildBarreByRoot(rootPc, bareQual, inst, false)
    if (aBarre) addWithBarreDedup(aBarre, 'barre', { shapeTag: 'A' })
    const eBarre = buildBarreByRoot(rootPc, bareQual, inst, true)
    if (eBarre) addWithBarreDedup(eBarre, 'barre', { shapeTag: 'E' })
  }

  for (const v of libShapes) {
    const { baseFret, hasOpen } = fretStats(v.frets)
    const isBarre = v.barres.length > 0 && (!hasOpen || baseFret > 1)
    const isOpen = hasOpen && baseFret <= 1 && !isBarre
    if (!isOpen) addWithBarreDedup(v, 'barre')
  }

  // 3. Add any missing CAGED full shapes (e.g. D-shape at Fret 10 for C major!) for major/minor
  if (inst.strings === 6 && (bareQual === '' || bareQual === 'm')) {
    const caged = cagedShapes(rootPc, bareQual === 'm', inst)
    for (const sh of caged) {
      const { baseFret, hasOpen } = fretStats(sh.frets)
      const isOpen = hasOpen && baseFret <= 1
      const pos = sh.frets.filter(f => f > 0)
      const minF = pos.length ? Math.min(...pos) : 1
      const atMin = sh.frets.filter(f => f === minF).length
      const barres = !isOpen && atMin >= 2 && pos.length >= 4 ? [minF] : []
      addWithBarreDedup(
        { frets: sh.frets, fingers: sh.frets.map(() => 0), barres, baseFret, midi: [] },
        isOpen ? 'open' : 'barre',
        { shapeTag: (sh.letter as 'C' | 'A' | 'G' | 'E' | 'D') },
      )
    }
  }

  // 4. Add ALL neck inversions for 3-string Triads (Top 3, Mid 3, Low 3): Open + movable frets 2, 5, 8, 12
  const triadStyles: ('triad-top' | 'triad-mid' | 'triad-low')[] = ['triad-top', 'triad-mid', 'triad-low']
  for (const style of triadStyles) {
    const openTri = buildTriadVoicing(rootPc, qual, inst, style, 1, true)
    if (openTri) addVoicing(openTri.voicing, style, { inversion: openTri.inversion })
    for (const anchor of [3, 5, 8, 12]) {
      const tri = buildTriadVoicing(rootPc, qual, inst, style, anchor, false)
      if (tri) addVoicing(tri.voicing, style, { inversion: tri.inversion })
    }
  }

  // Sort: full chords (open -> barres/movable low to high) first, then triads grouped by string set low to high
  const catOrder: Record<ChordVersionCategory, number> = {
    open: 0,
    barre: 1,
    'triad-top': 2,
    'triad-mid': 3,
    'triad-low': 4,
  }
  out.sort((a, b) => {
    const aFull = a.category === 'open' || a.category === 'barre' ? 0 : 1
    const bFull = b.category === 'open' || b.category === 'barre' ? 0 : 1
    if (aFull !== bFull) return aFull - bFull
    if (aFull === 0) {
      if (a.baseFret !== b.baseFret) return a.baseFret - b.baseFret
      return catOrder[a.category] - catOrder[b.category]
    }
    if (catOrder[a.category] !== catOrder[b.category]) return catOrder[a.category] - catOrder[b.category]
    return a.baseFret - b.baseFret || a.avgFret - b.avgFret
  })

  if (cache.size > 400) cache.clear()
  cache.set(key, out)
  return out
}

/** Filters `versions` by UI filter tab (`all`, `open`, `barre`, `triads`, or specific triad string set). */
export function filterChordVersions(versions: ChordVersion[], filter: ChordVersionFilter): ChordVersion[] {
  if (filter === 'all') return versions
  if (filter === 'open') {
    const opens = versions.filter(v => v.category === 'open')
    return opens.length ? opens : versions.filter(v => v.category === 'barre').slice(0, 2)
  }
  if (filter === 'barre') return versions.filter(v => v.category === 'barre')
  if (filter === 'triads') return versions.filter(v => v.category.startsWith('triad-'))
  return versions.filter(v => v.category === filter)
}

/** Maps a FlowVoicingStyle ('open'|'barre'|'triad-top'|'triad-mid'|'triad-low') to its matching ChordVersion list. */
export function versionsForFlowStyle(versions: ChordVersion[], style: FlowVoicingStyle): ChordVersion[] {
  if (style === 'open') {
    // In Open/All mode, include Open + all movable/barre shapes so the user can flip Open <-> Fr 3 <-> Fr 8 freely!
    const full = versions.filter(v => v.category === 'open' || v.category === 'barre')
    return full.length ? full : versions
  }
  if (style === 'barre') {
    const barres = versions.filter(v => v.category === 'barre')
    return barres.length ? barres : versions
  }
  const triads = versions.filter(v => v.category === style)
  return triads.length ? triads : versions
}

/**
 * Picks the most ergonomic version for the active Neck Zone (or voice-led `anchorFret` when the user
 * manually chose a fret area on the previous chord in a progression!).
 */
export function pickVersionForZone(
  versions: ChordVersion[],
  zone: NeckZone,
  anchorFret?: number | null,
): ChordVersion | null {
  if (!versions.length) return null
  if (zone === 'any' && (anchorFret === undefined || anchorFret === null)) {
    return versions[0]
  }
  const target = anchorFret !== undefined && anchorFret !== null
    ? anchorFret
    : (NECK_ZONES.find(z => z.id === zone)?.targetFret ?? 3)

  let best = versions[0]
  let bestDist = Infinity
  for (const v of versions) {
    // Softly prefer matching the zone's natural fret range
    let dist = Math.abs(v.avgFret - target)
    if (zone === 'low' && v.baseFret <= 4) dist -= 0.8
    if (zone === 'mid' && v.baseFret >= 4 && v.baseFret <= 8) dist -= 0.8
    if (zone === 'high' && v.baseFret >= 8) dist -= 0.8
    if (dist < bestDist) {
      bestDist = dist
      best = v
    }
  }
  return best
}
