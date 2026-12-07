// Shared helpers to convert any KGuitar chord voicing, CAGED shape, triad, arpeggio, scale box,
// or tab step into exact 1–4 finger HandGroup + LiveHandNote data for both 3D Ghost Hand & Original Hand Coach.
import type { HandGroup, LiveHandNote } from '../play/handShape'

export interface VoicingLike {
  frets: number[]
  fingers?: number[]
  barres?: number[]
  baseFret?: number
}

export interface HandStepControls {
  onPrev: () => void
  onNext: () => void
  onTogglePlay?: () => void
  playing?: boolean
  label?: string
  canPrev?: boolean
  canNext?: boolean
}

export interface LiveHandData {
  label: string
  group: HandGroup
  activeNow: LiveHandNote[]
  holdNotes?: LiveHandNote[]
  nextNotes?: LiveHandNote[]
  mutedStrings?: number[]
  /** notes TAPPED with the picking hand (a "T" in the tab): shown as their own dot, the fretting hand ignores them */
  tapNotes?: LiveHandNote[]
  cue?: string
  nStr?: number
  stepControls?: HandStepControls
}

/**
 * Assigns ergonomic 1 (Index) – 4 (Pinky) fingers to a chord/triad/CAGED fret array when explicit
 * finger numbers are missing or partial (0). Respects barres and stacks lower-string fingers cleanly.
 */
function inferChordFingers(frets: number[], explicit: number[] | undefined, base: number, barreFret: number | undefined): number[] {
  const out: number[] = frets.map((f, s) => (f <= 0 ? 0 : (explicit?.[s] ?? 0)))
  const posFrets = frets.filter(f => f > 0)
  if (!posFrets.length) return out

  const minPos = Math.min(...posFrets)
  // Deduplicate any accidental duplicate non-barre fingers supplied by callers so 3D hand never drops a string
  if (out.some(x => x > 0)) {
    const seen = new Set<number>()
    for (let s = 0; s < frets.length; s++) {
      const fing = out[s]
      if (fing <= 0) continue
      if (barreFret && frets[s] === barreFret && fing === 1) continue
      if (seen.has(fing)) out[s] = 0
      else seen.add(fing)
    }
  }

  const needsInfer = frets.some((f, s) => f > 0 && out[s] === 0)
  if (!needsInfer) return out

  // Classic D-shape triad (e.g. G-12, B-13, e-12 or G-2, B-3, e-2): 1 on lower minPos, 2 on upper minPos, 3 on middle minPos+1
  const frettedIdx = frets.map((f, s) => ({ s, f })).filter(x => x.f > 0)
  if (!barreFret && frettedIdx.length === 3 && !out.some(x => x > 0)) {
    const atMin = frettedIdx.filter(x => x.f === minPos)
    const above = frettedIdx.filter(x => x.f > minPos)
    if (atMin.length === 2 && above.length === 1 && above[0].s > atMin[0].s && above[0].s < atMin[1].s) {
      out[atMin[0].s] = 1
      out[atMin[1].s] = 2
      out[above[0].s] = above[0].f - minPos >= 2 ? 4 : 3
      return out
    }
  }

  // If there is a barre at `barreFret`, assign Finger 1 to every string at `barreFret`.
  if (barreFret && barreFret > 0) {
    for (let s = 0; s < frets.length; s++) {
      if (frets[s] === barreFret && out[s] === 0) out[s] = 1
    }
  }

  // Group remaining un-fingered fretted notes by fret (lowest fret first, then lowest string first).
  const remaining: { s: number; f: number }[] = []
  for (let s = 0; s < frets.length; s++) {
    if (frets[s] > 0 && out[s] === 0) remaining.push({ s, f: frets[s] })
  }
  remaining.sort((a, b) => a.f - b.f || a.s - b.s)

  // Anchor at minPos for movable grips (prevents backwards finger numbers when base < minPos on high-fret triads)
  const usedFingers = new Set<number>(out.filter(x => x >= 1 && x <= 4))
  const anchor = barreFret && barreFret > 0 ? barreFret : (base === 1 && Math.max(...posFrets) <= 4 ? 1 : minPos)

  for (const item of remaining) {
    let want = Math.max(1, Math.min(4, item.f - anchor + 1))
    if (barreFret && item.f > barreFret && want === 1) want = 2
    if (!usedFingers.has(want)) {
      out[item.s] = want
      usedFingers.add(want)
    } else {
      // Pick the nearest unused finger >= want (falling back to any unused finger, or clamped offset).
      let picked = 0
      for (let cand = want + 1; cand <= 4; cand++) {
        if (!usedFingers.has(cand)) { picked = cand; break }
      }
      if (!picked) {
        for (let cand = want - 1; cand >= 1; cand--) {
          if (!usedFingers.has(cand)) { picked = cand; break }
        }
      }
      out[item.s] = picked || want
      if (picked) usedFingers.add(picked)
    }
  }

  return out
}

/** Converts any chord voicing, triad, or CAGED grip into complete HandGroup + activeNow + mutedStrings. */
export function voicingToLiveHand(
  label: string,
  v: VoicingLike,
  opts?: { inversion?: string; cue?: string; nStr?: number },
): LiveHandData {
  const nStr = opts?.nStr ?? v.frets.length
  const posFrets = v.frets.filter(f => f > 0)
  const minPos = posFrets.length ? Math.min(...posFrets) : 1
  const maxPos = posFrets.length ? Math.max(...posFrets) : 1
  const open = minPos <= 4 && maxPos <= 4 && (!v.baseFret || v.baseFret <= 1) && !(v.barres && v.barres.length > 0 && v.barres[0] > 1)
  // Always ground movable shapes at minPos if baseFret is smaller than minPos and shape fits in 4 frets
  const rawBase = v.baseFret && v.baseFret > 1 ? v.baseFret : minPos
  const base = open ? 1 : (rawBase < minPos && maxPos - minPos <= 3 ? minPos : rawBase)

  // Detect explicit barre OR implicit barre (when >= 2 non-adjacent or >= 3 strings share the lowest fret & > 4 total notes)
  let barreFret = v.barres && v.barres.length > 0 && v.barres[0] > 0 ? v.barres[0] : undefined
  if (!barreFret && posFrets.length >= 4) {
    const atMin = v.frets.map((f, s) => (f === minPos ? s : -1)).filter(s => s >= 0)
    const distinctHigher = posFrets.filter(f => f > minPos).length
    if (atMin.length >= 2 && atMin.length + distinctHigher > 4) {
      barreFret = minPos
    }
  }

  const fingers = inferChordFingers(v.frets, v.fingers, base, barreFret)
  const barreStrings = barreFret
    ? v.frets.map((f, s) => (f === barreFret ? s : -1)).filter(s => s >= 0)
    : []

  const notes: LiveHandNote[] = []
  const mutedStrings: number[] = []
  for (let s = 0; s < nStr; s++) {
    const f = v.frets[s] ?? -1
    if (f < 0) {
      mutedStrings.push(s)
    } else {
      notes.push({ string: s, fret: f, finger: f === 0 ? 0 : Math.max(1, Math.min(4, fingers[s] || 1)) })
    }
  }

  const hasBarre = !!barreFret && barreStrings.length >= 2
  const barreFinger = hasBarre ? Math.max(1, Math.min(4, fingers[barreStrings[0]] || 1)) : 1
  const group: HandGroup = {
    from: 0,
    to: 1,
    base,
    open,
    notes,
    ...(hasBarre ? { barre: { finger: barreFinger, fret: barreFret!, strings: barreStrings } } : {}),
  }

  const frameText = open ? 'Frets 1–4' : `Frets ${base}–${base + 3}`
  const defaultCue = hasBarre
    ? `${label}: barre fret ${barreFret} with ${barreFinger} (Index) · ${frameText}`
    : `${label}${opts?.inversion ? ` (${opts.inversion} inv)` : ''} · ${open ? 'Open position' : `Fret ${base}`} (${frameText})`

  return {
    label,
    group,
    activeNow: notes,
    mutedStrings,
    cue: opts?.cue ?? defaultCue,
    nStr,
  }
}

/** Converts a single-note / arpeggio / scale / lick step inside a 4-fret box into LiveHandData. */
export function singleStepToLiveHand(opts: {
  label: string
  boxNotes: { string: number; fret: number; finger?: number }[]
  active: { string: number; fret: number; finger?: number }[]
  next?: { string: number; fret: number; finger?: number }[]
  hold?: { string: number; fret: number; finger?: number }[]
  base?: number
  nStr?: number
  cue?: string
}): LiveHandData {
  const nStr = opts.nStr ?? 6
  const allPos = [...opts.boxNotes, ...opts.active].map(n => n.fret).filter(f => f > 0)
  const minF = allPos.length ? Math.min(...allPos) : 1
  const maxF = allPos.length ? Math.max(...allPos) : 1
  const base = opts.base ?? (maxF <= 4 ? 1 : Math.max(1, minF))
  const open = base === 1 && maxF <= 4

  const mapFinger = (n: { string: number; fret: number; finger?: number }): LiveHandNote => ({
    string: n.string,
    fret: n.fret,
    finger: n.fret <= 0 ? 0 : Math.max(1, Math.min(4, n.finger ?? (n.fret - base + 1))),
  })

  const groupNotes = opts.boxNotes.map(mapFinger)
  const activeNow = opts.active.map(mapFinger)
  const nextNotes = (opts.next ?? []).map(mapFinger)
  const holdNotes = (opts.hold ?? []).map(mapFinger)
  const activeStrs = new Set([...activeNow, ...holdNotes].map(n => n.string))
  const mutedStrings = activeNow.length > 0
    ? Array.from({ length: nStr }, (_, s) => s).filter(s => !activeStrs.has(s))
    : undefined

  const group: HandGroup = {
    from: 0,
    to: Math.max(1, groupNotes.length),
    base,
    open,
    notes: groupNotes.length ? groupNotes : activeNow,
  }

  return {
    label: opts.label,
    group,
    activeNow,
    holdNotes,
    nextNotes,
    mutedStrings,
    cue: opts.cue ?? (open ? `${opts.label} · Open position (Frets 1–4)` : `${opts.label} · Hand at Fret ${base} (Frets ${base}–${base + 3})`),
    nStr,
  }
}
