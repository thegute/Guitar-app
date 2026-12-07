// Standalone Floating Hand Pro Engine:
//   1. Live On-Screen Tab Vision (reads 6-line YouTube / Songsterr / UG / PDF tabs directly,
//      including dark-mode tabs, tracks moving playheads, and matches live audio on static tabs)
//   2. Polyphonic Capo-Aware Guitar Note Detector (replaces fragile single-note PitchDetector
//      with multi-note harmonic extraction floored at tuning[0] + capo)
//   3. Step-by-Step Hand Planner with Next-Note Ghost Preview, Hold Anchors & p-i-m-a cues
//   4. Rolling 25-second PCM Ring Buffer for instant Grab & Loop over YouTube
//   5. Self-contained Saved Riff Pocket + Quick Tuning Presets
import {
  coloredNoteX,
  cropGrayBox,
  findStrips,
  inkDark,
  isUniformBrightnessFade,
  playheadX,
  profile,
  shadedBarRange,
  shiftBetween,
  stretchContrast,
  type Gray,
} from '../scan/image'
import { readTab, stemOnPage } from '../scan/tabRead'
import { singleStepToLiveHand, type LiveHandData } from '../hand/voicingHand'
import { recognizeChordSymbol } from '../hand/liveAudioHand'
import { planFingers, type HandPlan } from '../hand/engine'
import { scaleFor } from '../hand/neck'
import { midiName } from '../theory/notes'

export type OverlayHandSize = 'small' | 'med' | 'large'
export type OverlayThemeId = 'glass' | 'wood' | 'neon' | 'bright'

export interface OverlayInstrumentPreset {
  id: 'guitar6' | 'guitar7' | 'bass4' | 'uke4'
  label: string
  short: string
  strings: number
  midis: number[]
}

export const OVERLAY_INSTRUMENTS: OverlayInstrumentPreset[] = [
  { id: 'guitar6', label: '6-String Guitar', short: '6-Str', strings: 6, midis: [40, 45, 50, 55, 59, 64] },
  { id: 'guitar7', label: '7-String Guitar', short: '7-Str', strings: 7, midis: [35, 40, 45, 50, 55, 59, 64] },
  { id: 'bass4', label: '4-String Bass', short: 'Bass', strings: 4, midis: [28, 33, 38, 43] },
  { id: 'uke4', label: 'Ukulele (G C E A)', short: 'Uke', strings: 4, midis: [67, 60, 64, 69] },
]

export function getOverlayInstrument(id: string): OverlayInstrumentPreset {
  return OVERLAY_INSTRUMENTS.find(i => i.id === id) ?? OVERLAY_INSTRUMENTS[0]
}

export interface OverlayTabNote {
  /** 0 = lowest string (low E), nStr-1 = highest string (high e) */
  string: number
  /** Fret number RELATIVE to the capo (0 = open at capo) */
  fret: number
}

export interface OverlayTabStep {
  x: number
  notes: OverlayTabNote[]
  dur: number
  barIdx: number
}

export interface MlDigitBox {
  x: number
  y: number
  fret: number
}

export interface StaffBounds {
  top: number
  bottom: number
  left: number
  right: number
}

export interface TabVisionResult {
  found: boolean
  steps: OverlayTabStep[]
  playheadX: number | null
  /** Optional shaded bar highlight range (e.g. pale yellow measure wash on YouTube tabs) */
  shadedRange?: { x0: number; x1: number } | null
  trackKind: 'playhead' | 'shaded' | 'highlight' | 'scroll' | 'static'
  activeIdx: number
  staffBounds: StaffBounds | null
  /** Always sorted top-to-bottom (High e -> Low E) */
  staffLines: number[]
  noteCount: number
  usedMl?: boolean
  pausedFade?: boolean
}

export interface OverlayTuningPreset {
  id: string
  label: string
  short: string
  midis: number[]
}

export const OVERLAY_TUNINGS: OverlayTuningPreset[] = [
  { id: 'std', label: 'Standard (E A D G B e)', short: 'Std', midis: [40, 45, 50, 55, 59, 64] },
  { id: 'dropd', label: 'Drop D (D A D G B e)', short: 'Drop D', midis: [38, 45, 50, 55, 59, 64] },
  { id: 'eb', label: 'Eb Half-Step Down', short: 'Eb', midis: [39, 44, 49, 54, 58, 63] },
  { id: 'dstd', label: 'D Standard (Full Step Down)', short: 'D Std', midis: [38, 43, 48, 53, 57, 62] },
  { id: 'dadgad', label: 'DADGAD', short: 'DADGAD', midis: [38, 45, 50, 55, 57, 62] },
  { id: 'openg', label: 'Open G (D G D G B D)', short: 'Open G', midis: [38, 43, 50, 55, 59, 62] },
  { id: 'opend', label: 'Open D (D A D F# A D)', short: 'Open D', midis: [38, 45, 50, 54, 57, 62] },
]

export function getOverlayTuning(id: string): OverlayTuningPreset {
  return OVERLAY_TUNINGS.find(t => t.id === id) ?? OVERLAY_TUNINGS[0]
}

/** Right-hand classical/fingerstyle plucking finger cue for a 6-string guitar. */
export function pimaForString(stringIdx: number, nStr = 6): 'p' | 'i' | 'm' | 'a' {
  if (nStr <= 4) return stringIdx <= 1 ? 'p' : stringIdx === 2 ? 'i' : 'm'
  if (stringIdx <= 2) return 'p'
  if (stringIdx === 3) return 'i'
  if (stringIdx === 4) return 'm'
  return 'a'
}

/** Parse compact `[[x,y,fret],...]` JSON emitted by offline Android ML Kit Text Recognition. */
export function parseMlDigitsJson(raw?: string): MlDigitBox[] {
  if (!raw || raw.length < 4) return []
  try {
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    const out: MlDigitBox[] = []
    for (const row of arr) {
      if (Array.isArray(row) && row.length >= 3) {
        const x = Number(row[0])
        const y = Number(row[1])
        const fret = Math.round(Number(row[2]))
        if (Number.isFinite(x) && Number.isFinite(y) && fret >= 0 && fret <= 24) {
          out.push({ x, y, fret })
        }
      }
    }
    return out
  } catch {
    return []
  }
}

/**
 * "Guitarist Brain" Sanity Filter:
 *   1. Within any single chord step, enforces physically playable fretted span (<= 6 frets) by keeping notes
 *      nearest the riff's median fret position.
 *   2. Rejects lone impossible OCR outlier jumps (e.g. a single stray fret 19 in an open 0..4 riff!).
 */
export function sanitizeTabSteps(steps: OverlayTabStep[]): OverlayTabStep[] {
  if (!steps.length) return []
  const allFretted: number[] = []
  for (const st of steps) for (const n of st.notes) if (n.fret > 0) allFretted.push(n.fret)
  allFretted.sort((a, b) => a - b)
  const medFret = allFretted.length ? allFretted[allFretted.length >> 1] : 2

  // Pass 1: clamp valid frets & prune physically impossible (>6-fret) single-chord spans
  const spanClean: OverlayTabStep[] = []
  for (const st of steps) {
    let notes = st.notes.filter(n => n.fret >= 0 && n.fret <= 24)
    if (!notes.length) continue
    const fretted = notes.filter(n => n.fret > 0)
    if (fretted.length >= 2) {
      const minF = Math.min(...fretted.map(n => n.fret))
      const maxF = Math.max(...fretted.map(n => n.fret))
      if (maxF - minF > 6) {
        notes = notes.filter(n => n.fret === 0 || Math.abs(n.fret - medFret) <= 5)
        if (!notes.length) notes = [st.notes[0]]
      }
    }
    spanClean.push({ ...st, notes })
  }

  // Pass 2: reject lone impossible jump outliers (>=9 frets away from BOTH median & cleaned neighbors)
  const cleaned: OverlayTabStep[] = []
  for (let i = 0; i < spanClean.length; i++) {
    const st = spanClean[i]
    if (spanClean.length >= 4 && st.notes.length === 1 && st.notes[0].fret >= 10) {
      const f = st.notes[0].fret
      const prevF = i > 0 ? Math.max(...spanClean[i - 1].notes.map(n => n.fret)) : medFret
      const nextF = i + 1 < spanClean.length ? Math.max(...spanClean[i + 1].notes.map(n => n.fret)) : medFret
      if (Math.abs(f - medFret) >= 9 && Math.abs(f - prevF) >= 9 && Math.abs(f - nextF) >= 9) {
        continue
      }
    }
    cleaned.push(st)
  }
  return cleaned
}

/**
 * Strictly fenced 4-style cursor tracker inside `[staffBounds.left..right, staffBounds.top..bottom]`:
 *   1. Pause-proof uniform fade rejection (YouTube pause overlay fading in/out -> freeze!).
 *   2. Soft pastel shaded active measure/beat (pale yellow / blue / green bar wash).
 *   3. Moving vertical playhead bar (dark/light/colored).
 *   4. Glowing/colored single active fret note.
 *   5. Horizontally scrolling tab (digits moving left past stationary playhead).
 */
export function trackStepsInLockedStaff(
  g: Gray,
  prev: Gray | undefined,
  steps: OverlayTabStep[],
  bounds: StaffBounds,
): {
  playheadX: number | null
  shadedRange: { x0: number; x1: number } | null
  trackKind: TabVisionResult['trackKind']
  activeIdx: number
  pausedFade: boolean
} {
  if (!steps.length) {
    return { playheadX: null, shadedRange: null, trackKind: 'static', activeIdx: 0, pausedFade: false }
  }
  const { crop: staffCrop, ox } = cropGrayBox(g, bounds.left, bounds.top, bounds.right, bounds.bottom)
  const prevCrop =
    prev && prev.w === g.w && prev.h === g.h
      ? cropGrayBox(prev, bounds.left, bounds.top, bounds.right, bounds.bottom).crop
      : undefined

  // Pause-Proof Guard: if the entire staff uniformly dimmed/brightened (YouTube pause overlay!), freeze!
  if (prevCrop && isUniformBrightnessFade(prevCrop, staffCrop)) {
    return { playheadX: null, shadedRange: null, trackKind: 'static', activeIdx: 0, pausedFade: true }
  }

  let ph: number | null = null
  let shadedRange: { x0: number; x1: number } | null = null
  let trackKind: TabVisionResult['trackKind'] = 'static'

  // Style 1: Narrow vertical moving / colored playhead bar strictly inside the 6 tab lines
  const rawPh = playheadX(staffCrop, prevCrop)
  if (rawPh !== null) {
    ph = ox + rawPh
    trackKind = 'playhead'
  }

  // Style 2: Soft pastel tinted active measure / beat wash (e.g. Easy Guitar Tabs yellow bar or Songsterr blue beat!)
  if (ph === null) {
    const shaded = shadedBarRange(staffCrop)
    if (shaded) {
      shadedRange = { x0: ox + shaded.x0, x1: ox + shaded.x1 }
      // Pick the first note inside the shaded bar (if multiple, Deck steps across them smoothly!)
      const inBar = steps.filter(st => st.x >= shadedRange!.x0 - 8 && st.x <= shadedRange!.x1 + 8)
      ph = inBar.length ? inBar[0].x : ox + shaded.cx
      trackKind = 'shaded'
    }
  }

  // Style 3: Glowing / colored single-note highlight on the staff
  if (ph === null) {
    const cNote = coloredNoteX(staffCrop, 0, staffCrop.w - 1)
    if (cNote !== null) {
      ph = ox + cNote
      trackKind = 'highlight'
    }
  }

  // Style 4: Scrolling YouTube/Songsterr tab (digits slide left past stationary playhead!)
  if (ph === null && prevCrop) {
    const sh = shiftBetween(profile(prevCrop), profile(staffCrop), Math.round(staffCrop.w * 0.35))
    if (sh && sh.dx >= 3 && sh.match >= 0.72) {
      ph = bounds.left + (bounds.right - bounds.left) * 0.18
      trackKind = 'scroll'
    }
  }

  let activeIdx = 0
  if (ph !== null) {
    let bestDist = Infinity
    for (let i = 0; i < steps.length; i++) {
      const dx = ph - steps[i].x
      const score = dx >= -10 ? Math.abs(dx) : Math.abs(dx) * 2.2
      if (score < bestDist) { bestDist = score; activeIdx = i }
    }
  }

  return { playheadX: ph, shadedRange, trackKind, activeIdx, pausedFade: false }
}

/**
 * Read a single captured screen frame (YouTube / Songsterr / UG tab) into structured steps
 * and locate the active note strictly fenced inside the 6 detected horizontal tab lines.
 */
export function readOverlayTabFrame(g: Gray, prev?: Gray, nStr = 6): TabVisionResult {
  const darkG = inkDark(g)
  let reading = readTab(darkG, { strings: nStr })
  if (!reading.systems.length || reading.notes < 2) {
    const stretched = stretchContrast(darkG)
    const alt = readTab(stretched, { strings: nStr })
    if (alt.notes > reading.notes) reading = alt
  }
  // Explicitly try inverted grayscale too (handles white-on-black YouTube tabs framed inside a bright video!)
  if (!reading.systems.length || reading.notes < 2) {
    const inv: Gray = { w: g.w, h: g.h, px: g.px.map(v => 1 - v), chroma: g.chroma, sat: g.sat }
    const altInv = readTab(stretchContrast(inv), { strings: nStr })
    if (altInv.notes > reading.notes) reading = altInv
  }

  if (!reading.systems.length) {
    return { found: false, steps: [], playheadX: null, shadedRange: null, trackKind: 'static', activeIdx: 0, staffBounds: null, staffLines: [], noteCount: 0 }
  }

  // Pick the system with the most cleanly read notes
  let bestSys = reading.systems[0]
  let bestCount = 0
  for (const sys of reading.systems) {
    const count = sys.bars.reduce((a, b) => a + b.steps.reduce((s, st) => s + st.notes.length, 0), 0)
    if (count > bestCount) { bestCount = count; bestSys = sys }
  }

  // CRITICAL: readTab returns lines bottom-to-top (Low E -> High e), so ALWAYS sort ascending (top -> bottom)!
  const sortedLines = [...bestSys.lines].sort((a, b) => a - b)
  const minY = sortedLines[0] ?? 0
  const maxY = sortedLines[sortedLines.length - 1] ?? (g.h - 1)
  const gap = Math.max(4, bestSys.gap || (maxY - minY) / Math.max(1, sortedLines.length - 1))
  const staffBounds: StaffBounds = {
    top: Math.max(0, Math.round(minY - gap * 1.15)),
    bottom: Math.min(g.h - 1, Math.round(maxY + gap * 1.15)),
    left: Math.max(0, Math.round(bestSys.left)),
    right: Math.min(g.w - 1, Math.round(bestSys.right)),
  }

  const rawSteps: OverlayTabStep[] = []
  bestSys.bars.forEach((bar, barIdx) => {
    for (const st of bar.steps) {
      const clean = st.notes
        .filter(n => !n.dead && Number.isFinite(n.fret) && n.fret >= 0 && n.fret <= 24 && n.string >= 0 && n.string < nStr)
        .map(n => ({ string: n.string, fret: Math.round(n.fret) }))
      if (!clean.length) continue
      const byStr = new Map<number, OverlayTabNote>()
      for (const n of clean) byStr.set(n.string, n)
      rawSteps.push({
        x: st.x,
        notes: [...byStr.values()].sort((a, b) => a.string - b.string),
        dur: Math.max(0.25, Math.min(4, st.dur || 0.5)),
        barIdx,
      })
    }
  })

  const steps = sanitizeTabSteps(rawSteps.sort((a, b) => a.x - b.x))
  if (!steps.length) {
    return {
      found: false,
      steps: [],
      playheadX: null,
      shadedRange: null,
      trackKind: 'static',
      activeIdx: 0,
      staffBounds,
      staffLines: sortedLines,
      noteCount: 0,
    }
  }

  const tracked = trackStepsInLockedStaff(g, prev, steps, staffBounds)
  return {
    found: true,
    steps,
    playheadX: tracked.playheadX,
    shadedRange: tracked.shadedRange,
    trackKind: tracked.trackKind,
    activeIdx: tracked.activeIdx,
    staffBounds,
    staffLines: sortedLines,
    noteCount: steps.reduce((a, s) => a + s.notes.length, 0),
    pausedFade: tracked.pausedFade,
  }
}

/**
 * "Two Eyes Agree" Fusion Reader (Built-in readTab + Offline Android ML Kit Neural OCR):
 *   1. STRICT FENCE: Never accepts ML Kit digits outside `[staffBounds.left..right]` or off the real 6 lines!
 *   2. When built-in `readTab` already read >= 3 clean notes on a real 6-line staff, keeps `readTab` as truth
 *      and lets ML Kit ONLY fill in any missing edge notes that sit dead-on one of the 6 lines!
 *   3. When `readTab` struggled (< 3 notes, e.g. stylized/glowing YouTube fonts), uses ML Kit digits snapped
 *      strictly onto the 6 detected lines (or tightly framed Aim Box when H.264 blurred the grey lines).
 */
export function readOverlayTabFrameWithMl(
  g: Gray,
  mlDigits: MlDigitBox[],
  prev?: Gray,
  nStr = 6,
  hasAim = false,
): TabVisionResult {
  const classic = readOverlayTabFrame(g, prev, nStr)
  if (!mlDigits.length) return classic

  // 1. Resolve exact 6 string Y-coordinates (top -> bottom)
  let lines: number[] = []
  let left = 0
  let right = g.w - 1

  if (classic.staffLines.length === nStr && classic.staffBounds) {
    lines = classic.staffLines
    left = classic.staffBounds.left
    right = classic.staffBounds.right
  } else {
    const darkG = inkDark(g)
    const strips = findStrips(darkG, [nStr])
    const invStrips = strips.length ? strips : findStrips({ w: g.w, h: g.h, px: g.px.map(v => 1 - v), chroma: g.chroma, sat: g.sat }, [nStr])
    if (invStrips.length) {
      let bestS = invStrips[0]
      let bestHits = -1
      for (const s of invStrips) {
        const sorted = [...s.lines].sort((a, b) => a - b)
        const yMin = sorted[0] - 10
        const yMax = sorted[sorted.length - 1] + 10
        const hits = mlDigits.filter(d => d.x >= s.left && d.x <= s.right && d.y >= yMin && d.y <= yMax).length
        if (hits > bestHits) { bestHits = hits; bestS = s }
      }
      lines = [...bestS.lines].sort((a, b) => a - b)
      left = Math.max(0, Math.round(bestS.left))
      right = Math.min(g.w - 1, Math.round(bestS.right))
    } else if (hasAim && mlDigits.length >= 2) {
      // Only use Aim-Box 6-string grid when user explicitly locked an Aim Box AND H.264 hid the thin grey lines
      const yTop = g.h * 0.14
      const yBot = g.h * 0.86
      const step = (yBot - yTop) / Math.max(1, nStr - 1)
      lines = Array.from({ length: nStr }, (_, i) => Math.round(yTop + i * step))
    }
  }

  if (lines.length !== nStr) return classic

  const gap = Math.max(4, (lines[nStr - 1] - lines[0]) / Math.max(1, nStr - 1))
  // Strict vertical tolerance so digits sitting ABOVE/BELOW the staff (chord diagrams, bar numbers, timestamps) are REJECTED!
  const maxYErr = Math.max(5, gap * 0.46)

  const snapped: { x: number; string: number; fret: number }[] = []
  // ML Kit reads a rhythm stem crossing an empty string as "1" too: the same stem test as the built-in reader
  const inked = inkDark(g)
  for (const d of mlDigits) {
    if (d.x < left || d.x > right) continue
    let bestIdx = -1
    let bestDist = Infinity
    for (let li = 0; li < nStr; li++) {
      const dist = Math.abs(d.y - lines[li])
      if (dist < bestDist) { bestDist = dist; bestIdx = li }
    }
    if (bestIdx >= 0 && bestDist <= maxYErr) {
      if ((d.fret === 1 || d.fret === 7 || d.fret === 11 || d.fret === 17) && stemOnPage(inked, Math.round(d.x), lines[bestIdx], gap, 0.5)) continue
      snapped.push({ x: d.x, string: nStr - 1 - bestIdx, fret: d.fret })
    }
  }

  // Case A: Classic readTab already locked onto >= 3 clean notes! Keep classic as primary and let ML fill edge gaps only.
  if (classic.found && classic.noteCount >= 3 && classic.staffBounds) {
    const merged = classic.steps.map(st => ({ ...st, notes: [...st.notes] }))
    let added = 0
    for (const item of snapped) {
      const near = merged.some(st => Math.abs(st.x - item.x) <= Math.max(10, gap * 0.75))
      if (!near) {
        merged.push({ x: item.x, notes: [{ string: item.string, fret: item.fret }], dur: 0.5, barIdx: 0 })
        added++
      }
    }
    if (!added) return classic
    const finalSteps = sanitizeTabSteps(merged.sort((a, b) => a.x - b.x))
    const tracked = trackStepsInLockedStaff(g, prev, finalSteps, classic.staffBounds)
    return {
      found: true,
      steps: finalSteps,
      playheadX: tracked.playheadX,
      shadedRange: tracked.shadedRange,
      trackKind: tracked.trackKind,
      activeIdx: tracked.activeIdx,
      staffBounds: classic.staffBounds,
      staffLines: lines,
      noteCount: finalSteps.reduce((a, s) => a + s.notes.length, 0),
      usedMl: true,
      pausedFade: tracked.pausedFade,
    }
  }

  // Case B: Classic readTab struggled (< 3 notes) -> use strictly fenced ML Kit digits!
  if (snapped.length < 2) return classic

  snapped.sort((a, b) => a.x - b.x)
  const colTol = Math.max(12, gap * 0.9)
  const rawSteps: OverlayTabStep[] = []
  for (const item of snapped) {
    const prevStep = rawSteps[rawSteps.length - 1]
    if (prevStep && Math.abs(item.x - prevStep.x) <= colTol && !prevStep.notes.some(n => n.string === item.string)) {
      prevStep.notes.push({ string: item.string, fret: item.fret })
      prevStep.notes.sort((a, b) => a.string - b.string)
      prevStep.x = Math.round((prevStep.x + item.x) / 2)
    } else {
      rawSteps.push({ x: item.x, notes: [{ string: item.string, fret: item.fret }], dur: 0.5, barIdx: 0 })
    }
  }

  const steps = sanitizeTabSteps(rawSteps)
  if (!steps.length) return classic

  const staffBounds: StaffBounds = {
    top: Math.max(0, Math.round(lines[0] - gap * 1.15)),
    bottom: Math.min(g.h - 1, Math.round(lines[nStr - 1] + gap * 1.15)),
    left,
    right,
  }
  const tracked = trackStepsInLockedStaff(g, prev, steps, staffBounds)

  return {
    found: true,
    steps,
    playheadX: tracked.playheadX,
    shadedRange: tracked.shadedRange,
    trackKind: tracked.trackKind,
    activeIdx: tracked.activeIdx,
    staffBounds,
    staffLines: lines,
    noteCount: steps.reduce((a, s) => a + s.notes.length, 0),
    usedMl: true,
    pausedFade: tracked.pausedFade,
  }
}

/**
 * Polyphonic guitar note extractor from an FFT dB spectrum (AudioPlaybackCapture or Mic).
 * Floors detection strictly at `minMidi` (= tuning[0] + capo) so capo'd acoustic/electric
 * guitars never trigger impossible low ghost notes, and returns up to `maxNotes` simultaneous notes.
 */
export function detectPolyphonicGuitarMidis(
  freqDb: Float32Array,
  binHz: number,
  minMidi = 40,
  maxMidi = 84,
  maxNotes = 4,
): { midi: number; score: number }[] {
  if (!freqDb.length || binHz <= 0) return []

  // Estimate median noise floor across guitar band (70 Hz .. 3500 Hz)
  const bLo = Math.max(1, Math.floor(70 / binHz))
  const bHi = Math.min(freqDb.length - 1, Math.ceil(3500 / binHz))
  if (bHi <= bLo) return []

  let sum = 0
  let cnt = 0
  for (let b = bLo; b <= bHi; b++) {
    const v = freqDb[b]
    if (Number.isFinite(v) && v > -135) { sum += v; cnt++ }
  }
  const floorDb = cnt > 0 ? sum / cnt : -95

  // Peak dB near a target frequency (±35 cents window)
  const peakNear = (hz: number): number => {
    const lo = Math.max(1, Math.floor((hz * 0.98) / binHz))
    const hi = Math.min(freqDb.length - 1, Math.ceil((hz * 1.02) / binHz))
    let best = -140
    for (let b = lo; b <= hi; b++) if (freqDb[b] > best) best = freqDb[b]
    return best
  }

  const raw: { midi: number; score: number; fundDb: number }[] = []
  const loM = Math.max(36, Math.round(minMidi))
  const hiM = Math.min(92, Math.round(maxMidi))

  for (let m = loM; m <= hiM; m++) {
    const f0 = 440 * Math.pow(2, (m - 69) / 12)
    if (f0 < 65 || f0 * 2 >= freqDb.length * binHz) continue
    const h1 = peakNear(f0)
    const h2 = peakNear(f0 * 2)
    const h3 = peakNear(f0 * 3)
    const h4 = peakNear(f0 * 4)

    const e1 = Math.max(0, h1 - (floorDb + 10))
    const e2 = Math.max(0, h2 - (floorDb + 9))
    const e3 = Math.max(0, h3 - (floorDb + 8))
    const e4 = Math.max(0, h4 - (floorDb + 8))

    // Guitar notes have strong fundamental + 2nd harmonic (reject pure high-harmonic ghosts with missing f0)
    if (e1 < 4 && e2 < 10) continue
    const score = e1 * 1.15 + e2 * 0.85 + e3 * 0.45 + e4 * 0.2
    if (score > 14) raw.push({ midi: m, score, fundDb: h1 })
  }

  if (!raw.length) return []

  // Keep local pitch peaks (don't pick adjacent semitones from spectral leakage)
  const peaks = raw.filter(c => {
    const prev = raw.find(x => x.midi === c.midi - 1)
    const next = raw.find(x => x.midi === c.midi + 1)
    return (!prev || c.score >= prev.score) && (!next || c.score >= next.score)
  })

  peaks.sort((a, b) => b.score - a.score)
  const chosen: { midi: number; score: number; fundDb: number }[] = []
  const topScore = peaks[0]?.score ?? 0

  for (const p of peaks) {
    if (chosen.length >= maxNotes) break
    if (p.score < topScore * 0.42) break
    // Suppress 2nd/3rd harmonic (+12, +19, +24) of an already-picked stronger note unless very loud
    const isHarmonicGhost = chosen.some(
      base => (p.midi - base.midi === 12 || p.midi - base.midi === 19 || p.midi - base.midi === 24) && p.fundDb < base.fundDb + 4,
    )
    if (isHarmonicGhost) continue
    chosen.push(p)
  }

  return chosen.map(({ midi, score }) => ({ midi, score }))
}

/**
 * Audio-assisted step matcher for static YouTube tabs (when there is no moving playhead).
 * Compares live detected MIDI notes against the current & next 3 tab columns, respecting capo & tuning.
 */
export function matchAudioToTabStep(
  steps: OverlayTabStep[],
  curIdx: number,
  heardMidis: number[],
  tuning: number[],
  capo = 0,
): number | null {
  if (!steps.length || !heardMidis.length) return null
  const heardPcs = new Set(heardMidis.map(m => ((Math.round(m) % 12) + 12) % 12))

  let bestIdx: number | null = null
  let bestScore = 0

  // Search current step and lookahead 1..4 steps (and wrap to 0 at end of strip)
  const candidates: number[] = []
  for (let d = 0; d <= 4; d++) candidates.push((curIdx + d) % steps.length)

  for (let order = 0; order < candidates.length; order++) {
    const idx = candidates[order]
    const st = steps[idx]
    if (!st.notes.length) continue
    let hits = 0
    for (const n of st.notes) {
      const expectedMidi = (tuning[n.string] ?? 40) + n.fret + capo
      if (heardPcs.has(((expectedMidi % 12) + 12) % 12)) hits++
    }
    const ratio = hits / st.notes.length
    if (ratio < 0.5) continue
    // Strongly favor the immediate next step (order 1) over jumping far ahead
    const stepBias = order === 1 ? 0.25 : order === 0 ? 0.15 : -order * 0.06
    const score = ratio + stepBias
    if (score > bestScore) { bestScore = score; bestIdx = idx }
  }
  return bestIdx
}

/**
 * Detect when a YouTube/tab video flips to a brand-new tab page or measure:
 * compares string:fret signatures across steps; returns true when >50% of frets changed.
 */
export function didTabPageFlip(prevSteps: OverlayTabStep[], nextSteps: OverlayTabStep[]): boolean {
  if (!prevSteps.length || !nextSteps.length) return false
  const sig = (st: OverlayTabStep) =>
    st.notes
      .map(n => `${n.string}:${n.fret}`)
      .sort()
      .join(',')
  const prevSet = new Set(prevSteps.map(sig))
  let unchanged = 0
  for (const st of nextSteps) {
    if (prevSet.has(sig(st))) unchanged++
  }
  const overlap = unchanged / Math.max(prevSteps.length, nextSteps.length)
  return overlap < 0.5
}

/** Check if the player's guitar hit the target tab step (for optional Wait-for-Me mode). */
export function guitarMatchesTabStep(
  step: OverlayTabStep | undefined,
  heardMidis: number[],
  tuning: number[],
  capo = 0,
): boolean {
  if (!step || !step.notes.length || !heardMidis.length) return false
  const heardPcs = new Set(heardMidis.map(m => ((Math.round(m) % 12) + 12) % 12))
  let hits = 0
  for (const n of step.notes) {
    const midi = (tuning[n.string] ?? 40) + n.fret + capo
    if (heardPcs.has(((midi % 12) + 12) % 12)) hits++
  }
  // Single note requires exact match; chord/double-stop accepts >= 60% of notes heard simultaneously
  return step.notes.length === 1 ? hits === 1 : hits / step.notes.length >= 0.6
}

/**
 * Auto-Capo Detector: cross-checks the on-screen tab step (relative frets) against live heard
 * audio MIDI pitches. Returns the best capo fret (0..12) if every/most tab notes match a
 * uniform upward pitch shift `k`, or null if ambiguous.
 */
export function detectCapoFromTabAndAudio(
  step: OverlayTabStep | undefined,
  heardMidis: number[],
  tuning: number[],
): { capo: number; confidence: number } | null {
  if (!step || !step.notes.length || !heardMidis.length) return null
  const heardPcs = new Set(heardMidis.map(m => ((Math.round(m) % 12) + 12) % 12))
  let bestCapo = -1
  let bestScore = 0
  let secondScore = 0

  for (let c = 0; c <= 12; c++) {
    let exactHits = 0
    let pcHits = 0
    for (const n of step.notes) {
      const targetMidi = (tuning[n.string] ?? 40) + n.fret + c
      if (heardMidis.some(m => Math.abs(m - targetMidi) <= 0.5)) exactHits++
      if (heardPcs.has(((targetMidi % 12) + 12) % 12)) pcHits++
    }
    const score = (exactHits * 1.4 + pcHits * 0.6) / step.notes.length
    if (score > bestScore) {
      secondScore = bestScore
      bestScore = score
      bestCapo = c
    } else if (score > secondScore) {
      secondScore = score
    }
  }

  if (bestCapo < 0 || bestScore < 1.15) return null
  const margin = bestScore - secondScore
  return { capo: bestCapo, confidence: Math.min(1, 0.55 + margin * 0.45) }
}

/**
 * Infer the underlying chord outlined by the current bar/window of read tab steps!
 * Returns BOTH the Capo-relative shape chord (e.g. "G") and the actual concert sounding chord (e.g. "B").
 */
export function inferChordForTabWindow(
  steps: OverlayTabStep[],
  stepIdx: number,
  tuning: number[],
  capo = 0,
  flats = false,
): { shapeChord: string; soundingChord: string } | null {
  if (!steps.length) return null
  const idx = ((stepIdx % steps.length) + steps.length) % steps.length
  const bar = steps[idx].barIdx
  const barSteps = steps.filter(s => s.barIdx === bar)
  const pool = barSteps.length >= 2 ? barSteps : steps.slice(Math.max(0, idx - 2), Math.min(steps.length, idx + 3))

  const shapeMidis: number[] = []
  const soundMidis: number[] = []
  for (const st of pool) {
    for (const n of st.notes) {
      const base = (tuning[n.string] ?? 40) + n.fret
      shapeMidis.push(base)
      soundMidis.push(base + capo)
    }
  }
  if (shapeMidis.length < 2) return null
  const shapeChord = recognizeChordSymbol(shapeMidis, flats)
  const soundingChord = recognizeChordSymbol(soundMidis, flats)
  if (!shapeChord && !soundingChord) return null
  return {
    shapeChord: shapeChord ?? soundingChord!,
    soundingChord: soundingChord ?? shapeChord!,
  }
}

/** Format a sequence of tab steps into clean shareable ASCII guitar tab (with Capo & Tuning header). */
export function formatStepsAsAsciiTab(
  steps: OverlayTabStep[],
  tuning: number[],
  capo = 0,
  title = 'Grabbed Riff',
): string {
  const nStr = tuning.length || 6
  const names = Array.from({ length: nStr }, (_, s) => midiName(tuning[s] ?? 40).replace(/\d+$/, '').padEnd(2, ' '))
  const rows: string[] = Array.from({ length: nStr }, (_, r) => `${names[nStr - 1 - r]}|`)
  let prevBar = steps[0]?.barIdx ?? 0

  for (const st of steps) {
    if (st.barIdx !== prevBar) {
      for (let r = 0; r < nStr; r++) rows[r] += '|-'
      prevBar = st.barIdx
    }
    let colW = 2
    for (const n of st.notes) colW = Math.max(colW, String(n.fret).length + 1)
    for (let r = 0; r < nStr; r++) {
      const sIdx = nStr - 1 - r
      const hit = st.notes.find(n => n.string === sIdx)
      const cell = hit ? String(hit.fret).padEnd(colW, '-') : '-'.repeat(colW)
      rows[r] += cell
    }
  }
  for (let r = 0; r < nStr; r++) rows[r] += '|'
  const hdr = `${title}${capo > 0 ? ` · Capo ${capo}` : ''} · Tuning: ${names.map(x => x.trim()).join(' ')}`
  return `${hdr}\n${rows.join('\n')}`
}

/** Build a complete 3D Floating Hand pose from a sequence of read tab steps, with Hold Anchors, Next-Note preview, Hand Size, Alt Fingering & p-i-m-a. */
const planCache = new WeakMap<OverlayTabStep[], { key: string; plan: HandPlan }>()
/** the hand brain's plan for these steps (kept while the same staff is on screen) */
function planFor(steps: OverlayTabStep[], nStr: number, size?: OverlayHandSize): HandPlan {
  const key = `${nStr}|${size ?? 'med'}`
  const hit = planCache.get(steps)
  if (hit && hit.key === key) return hit.plan
  let plan: HandPlan
  try {
    plan = planFingers(steps.map(st => ({ notes: st.notes.map(n => ({ string: n.string, fret: n.fret })), dur: 0.5 })), { scale: scaleFor(nStr), size: size === 'small' ? 'small' : size === 'large' ? 'large' : 'medium' })
  } catch { plan = { steps: [], cost: 0 } }
  planCache.set(steps, { key, plan })
  return plan
}

export function stepsToOverlayLiveHand(
  steps: OverlayTabStep[],
  stepIdx: number,
  tuning: number[],
  capo = 0,
  opts: { flats?: boolean; showPima?: boolean; handSize?: OverlayHandSize; altIndex?: number } = {},
): { liveHand: LiveHandData; label: string; pimaCue: string; soundingNotes: number[] } | null {
  if (!steps.length) return null
  const idx = ((stepIdx % steps.length) + steps.length) % steps.length
  const cur = steps[idx]
  const nextStep = steps.length > 1 ? steps[(idx + 1) % steps.length] : null

  // Gather a local window so the hand box stays steady instead of jittering every note!
  const winStart = Math.max(0, idx - 2)
  const winEnd = Math.min(steps.length, idx + 4)
  const boxNotes: { string: number; fret: number; finger?: number }[] = []
  for (let i = winStart; i < winEnd; i++) {
    for (const n of steps[i].notes) boxNotes.push({ string: n.string, fret: n.fret })
  }

  // KGuitar's hand brain plans the whole visible staff at once (positions, real stretches for your hand size, barres,
  // fewer jumps), so each finger is the one a guitarist would use, not just "fret minus the lowest fret"
  const plan = planFor(steps, tuning.length, opts.handSize)
  const fingerOf = (si: number, ni: number): number | undefined => { const f = plan.steps[si]?.fingers[ni]; return f !== undefined && f > 0 ? f : undefined }
  const withFinger = (si: number) => (n: OverlayTabNote, ni: number) => ({ string: n.string, fret: n.fret, finger: fingerOf(si, ni) })
  for (let k = 0, i = winStart; i < winEnd; i++) steps[i].notes.forEach((n, ni) => { boxNotes[k++].finger = fingerOf(i, ni) })
  const active = cur.notes.map(withFinger(idx))
  const nextIdx = (idx + 1) % steps.length
  const next = (nextStep?.notes ?? []).map(withFinger(nextIdx))

  // Anchor notes: fretted notes that stay on the exact same string & fret in the next step!
  const hold = active.filter(a => a.fret > 0 && next.some(nx => nx.string === a.string && nx.fret === a.fret))

  const soundingNotes = cur.notes.map(n => (tuning[n.string] ?? 40) + n.fret + capo)
  const noteNames = soundingNotes.map(m => midiName(m, !!opts.flats).replace(/\d+$/, ''))
  const pimaList = cur.notes.map(n => pimaForString(n.string, tuning.length))
  const pimaCue = pimaList.join('+')

  const fretDesc = cur.notes.map(n => `S${tuning.length - n.string}:${n.fret}`).join(' ')
  const capoTag = capo > 0 ? `Capo ${capo} · ` : ''
  const label = `${capoTag}${noteNames.join('+')} (${fretDesc})`
  const sizeHint = opts.handSize === 'small' ? 'Compact hand span' : opts.handSize === 'large' ? 'Wide hand span' : null
  const cue = [
    hold.length ? `Keep fret ${hold[0].fret} anchored` : null,
    opts.showPima !== false ? `Right hand: ${pimaCue}` : null,
    sizeHint,
    capo > 0 ? `Frets relative to Capo ${capo}` : null,
  ].filter(Boolean).join(' · ')

  const liveHand = singleStepToLiveHand({
    label,
    ...(plan.steps[idx]?.anchor ? { base: plan.steps[idx]!.anchor } : {}),
    boxNotes: boxNotes.length ? boxNotes : active,
    active,
    next,
    hold,
    nStr: tuning.length,
    cue,
  })

  // Apply Hand Size comfort clamping & optional Alt-Fingering cycle cleanly on fretted notes
  const altShift = (opts.altIndex ?? 0) % 3
  if (opts.handSize === 'small' || altShift > 0) {
    const remapFinger = (f: number, fret: number): number => {
      if (fret === 0 || f === 0) return 0
      let out = f
      if (opts.handSize === 'small' && out === 3 && fret >= (liveHand.group.base + 2)) out = 4
      if (altShift === 1) out = Math.min(4, out + 1)
      else if (altShift === 2) out = Math.max(1, out - 1)
      return out
    }
    liveHand.activeNow = liveHand.activeNow.map(n => ({ ...n, finger: remapFinger(n.finger, n.fret) }))
    liveHand.group = {
      ...liveHand.group,
      notes: liveHand.group.notes.map(n => ({ ...n, finger: remapFinger(n.finger, n.fret) })),
    }
  }

  return { liveHand, label, pimaCue, soundingNotes }
}

/** Rolling PCM Ring Buffer (stores last N seconds of 16 kHz YouTube internal audio for Grab & Loop!). */
export class RollingPcmRing {
  readonly sampleRate: number
  private buf: Float32Array
  private writePos = 0
  private filled = 0

  constructor(seconds = 25, sampleRate = 16000) {
    this.sampleRate = sampleRate
    this.buf = new Float32Array(Math.max(sampleRate, Math.round(seconds * sampleRate)))
  }

  push(samples: Float32Array) {
    const cap = this.buf.length
    for (let i = 0; i < samples.length; i++) {
      this.buf[this.writePos] = samples[i]
      this.writePos = (this.writePos + 1) % cap
    }
    this.filled = Math.min(cap, this.filled + samples.length)
  }

  secondsAvailable(): number {
    return this.filled / this.sampleRate
  }

  /** Extract the most recent `wantSeconds` in chronological order (trims leading silence). */
  snapshot(wantSeconds = 12): Float32Array {
    const want = Math.min(this.filled, Math.round(wantSeconds * this.sampleRate))
    if (want <= 0) return new Float32Array(0)
    const out = new Float32Array(want)
    const cap = this.buf.length
    const start = (this.writePos - want + cap) % cap
    for (let i = 0; i < want; i++) out[i] = this.buf[(start + i) % cap]
    return out
  }

  clear() {
    this.writePos = 0
    this.filled = 0
  }
}

// ───────────── Standalone Saved Riff Pocket (100% self-contained in overlay) ─────────────

export interface SavedOverlayRiff {
  id: string
  name: string
  capo: number
  tuningId: string
  bpm: number
  steps: OverlayTabStep[]
  savedAt: number
}

const POCKET_KEY = 'kg:overlayRiffPocket'

export function loadOverlayRiffs(): SavedOverlayRiff[] {
  try {
    const raw = JSON.parse(localStorage.getItem(POCKET_KEY) ?? '[]') as unknown
    if (!Array.isArray(raw)) return []
    return raw.filter((x): x is SavedOverlayRiff => !!x && typeof x === 'object' && typeof (x as SavedOverlayRiff).id === 'string' && Array.isArray((x as SavedOverlayRiff).steps))
  } catch {
    return []
  }
}

export function saveOverlayRiff(riff: Omit<SavedOverlayRiff, 'id' | 'savedAt'>): SavedOverlayRiff[] {
  const item: SavedOverlayRiff = {
    ...riff,
    id: `ov-riff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: Date.now(),
  }
  const next = [item, ...loadOverlayRiffs()].slice(0, 30)
  try { localStorage.setItem(POCKET_KEY, JSON.stringify(next)) } catch { /* full */ }
  return next
}

export function deleteOverlayRiff(id: string): SavedOverlayRiff[] {
  const next = loadOverlayRiffs().filter(r => r.id !== id)
  try { localStorage.setItem(POCKET_KEY, JSON.stringify(next)) } catch { /* full */ }
  return next
}

/** Realistic Capo-4 Travis/Fingerstyle demo tab for testing Tab Eye + Grab & Loop without a live screen capture. */
export const DEMO_CAPO_TAB: OverlayTabStep[] = [
  { x: 40, barIdx: 0, dur: 0.5, notes: [{ string: 0, fret: 3 }, { string: 4, fret: 0 }] },
  { x: 90, barIdx: 0, dur: 0.5, notes: [{ string: 3, fret: 0 }] },
  { x: 140, barIdx: 0, dur: 0.5, notes: [{ string: 2, fret: 0 }, { string: 5, fret: 3 }] },
  { x: 190, barIdx: 0, dur: 0.5, notes: [{ string: 4, fret: 0 }] },
  { x: 240, barIdx: 0, dur: 0.5, notes: [{ string: 0, fret: 3 }, { string: 3, fret: 0 }] },
  { x: 290, barIdx: 0, dur: 0.5, notes: [{ string: 4, fret: 0 }] },
  { x: 340, barIdx: 0, dur: 0.5, notes: [{ string: 2, fret: 0 }, { string: 5, fret: 2 }] },
  { x: 390, barIdx: 0, dur: 0.5, notes: [{ string: 3, fret: 0 }] },
  { x: 450, barIdx: 1, dur: 0.5, notes: [{ string: 1, fret: 3 }, { string: 4, fret: 1 }] },
  { x: 500, barIdx: 1, dur: 0.5, notes: [{ string: 3, fret: 0 }] },
  { x: 550, barIdx: 1, dur: 0.5, notes: [{ string: 2, fret: 2 }, { string: 5, fret: 0 }] },
  { x: 600, barIdx: 1, dur: 0.5, notes: [{ string: 4, fret: 1 }] },
  { x: 650, barIdx: 1, dur: 0.5, notes: [{ string: 1, fret: 3 }, { string: 3, fret: 0 }] },
  { x: 700, barIdx: 1, dur: 0.5, notes: [{ string: 4, fret: 3 }] },
  { x: 750, barIdx: 1, dur: 0.5, notes: [{ string: 2, fret: 2 }, { string: 5, fret: 0 }] },
  { x: 800, barIdx: 1, dur: 0.5, notes: [{ string: 3, fret: 0 }] },
]
