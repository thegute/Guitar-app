// Clear, erase and tighten for the beat maker (owner 2026-11-29: "an easy way to clear pads", highlight one or more pads
// and clear them or clear it all, erase while it plays, tap it in and tighten it). Pure: each returns a new Beat, and the
// screen saves it as ONE undo step. "loop" = the part you're editing (rows + layers + tracks); "song" = every part A–D.
import type { Beat, DrumLayer, DrumRow, PartContent, Track } from './beat'

export type ClearScope = 'loop' | 'song'

const zeroRow = (r: DrumRow, voices: Set<string> | null): DrumRow =>
  !voices || voices.has(r.voice) ? { ...r, steps: r.steps.map(() => 0), rat: undefined, prob: undefined } : r

function clearContent(c: PartContent, voices: Set<string> | null, trackIds: Set<string> | null, drumsOnly: boolean): PartContent {
  const rows = c.rows.map(r => zeroRow(r, voices))
  const layers: DrumLayer[] | undefined = c.layers?.map(l => ({ ...l, rows: l.rows.map(r => zeroRow(r, voices)) }))
    .filter(l => l.rows.some(r => r.steps.some(v => v > 0)))
  const tracks: Track[] = drumsOnly ? c.tracks : c.tracks.map(t => (!trackIds || trackIds.has(t.id) ? { ...t, notes: [] } : t))
  return { rows, layers, tracks }
}

function apply(b: Beat, scope: ClearScope, f: (c: PartContent) => PartContent): Beat {
  const mine = f({ rows: b.rows, layers: b.layers, tracks: b.tracks })
  const out: Beat = { ...b, rows: mine.rows, layers: mine.layers ?? [], tracks: mine.tracks }
  if (scope === 'song' && b.parts) {
    out.parts = Object.fromEntries(Object.entries(b.parts).map(([k, c]) => [k, c ? f(c) : c])) as Beat['parts']
  }
  return out
}

/** Take every hit of these drum sounds out (the selected pads). */
export const clearVoices = (b: Beat, voices: string[], scope: ClearScope = 'loop'): Beat =>
  apply(b, scope, c => clearContent(c, new Set(voices), null, true))

/** Take the notes of these instrument tracks out (a bass / chords / lead lane). */
export const clearTracks = (b: Beat, trackIds: string[], scope: ClearScope = 'loop'): Beat =>
  apply(b, scope, c => clearContent(c, new Set(['\u0000']), new Set(trackIds), false))

/** Everything: drums and notes. Tempo, key, kit, sounds and the song order stay. */
export const clearEverything = (b: Beat, scope: ClearScope = 'loop'): Beat =>
  apply(b, scope, c => clearContent(c, null, null, false))

/** The drum sounds that have any hit in the loop you're editing (rows + layers). */
export function voicesWithHits(b: Beat): string[] {
  const s = new Set<string>()
  for (const r of [...b.rows, ...(b.layers ?? []).flatMap(l => l.rows)]) if (r.steps.some(v => v > 0)) s.add(r.voice)
  return [...s]
}

/** Erase while it plays: the hit of one drum sound on one step (rows and layers), for "hold Erase + hold the pad". */
export function eraseAt(b: Beat, voice: string, step: number): Beat {
  let changed = false
  const fix = (r: DrumRow): DrumRow => {
    if (r.voice !== voice) return r
    const i = r.len ? step % r.len : step
    if (!(r.steps[i] > 0)) return r
    changed = true
    return { ...r, steps: r.steps.map((v, k) => (k === i ? 0 : v)) }
  }
  const rows = b.rows.map(fix)
  const layers = b.layers?.map(l => ({ ...l, rows: l.rows.map(fix) }))
  return changed ? { ...b, rows, layers } : b
}

export type TightenMode = 'straight' | 'swing' | 'human'
export const TIGHTEN_LABEL: Record<TightenMode, string> = { straight: 'Straight', swing: 'Swing', human: 'Human' }

/** small steady pseudo-random so "Human" gives the same feel each time you press it */
const wobble = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** Tighten what you tapped in. Hits are already on the 16th grid; this sets the feel:
 *  Straight = no swing, every hit even; Swing = a shuffle on the 16ths; Human = a touch of swing and natural loudness
 *  (offbeats softer, small differences) so a tapped beat doesn't sound like a machine. */
export function tighten(b: Beat, mode: TightenMode): Beat {
  const fixRow = (r: DrumRow, salt: number): DrumRow => ({
    ...r,
    steps: r.steps.map((v, i) => {
      if (!(v > 0)) return v
      if (mode === 'straight') return 0.9
      if (mode === 'swing') return i % 4 === 0 ? 0.95 : i % 2 === 0 ? 0.85 : 0.72
      const base = i % 4 === 0 ? 0.95 : i % 2 === 0 ? 0.82 : 0.68
      return Math.round(Math.min(1.1, Math.max(0.4, base + (wobble(i, salt) - 0.5) * 0.16)) * 100) / 100
    }),
  })
  const salt = (s: string) => [...s].reduce((n, ch) => n + ch.charCodeAt(0), 0)
  return {
    ...b,
    swing: mode === 'straight' ? 0 : mode === 'swing' ? 0.2 : 0.06,
    rows: b.rows.map(r => fixRow(r, salt(r.voice))),
    layers: b.layers?.map(l => ({ ...l, rows: l.rows.map(r => fixRow(r, salt(l.id + r.voice))) })),
  }
}
