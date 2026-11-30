// The beats the "Making beats" course plays inside its lessons and opens in the beat maker (owner 2026-11-29: "real beat
// making theory … zero to hero"). Each recipe is written as 16-step grids, one character per 16th note
// (1 e & a 2 e & a …): '.' rest, 'x' normal hit, 'X' accent, 'o' soft, 'g' ghost (very soft), '2' / '3' / '4' = a quick roll
// of that many hits inside the step (trap hi-hat rolls). A 16-character row repeats in every bar; 32 characters = two bars.
// All patterns are KGuitar's own, written from the standard style descriptions, not copied from records.
import type { KitId, Voice } from '../audio/drums'
import { playDrum } from '../audio/drums'
import { audio } from '../audio/engine'
import { playInstr } from '../studio/sounds'
import { loadBeat, saveBeat, type Beat, type DrumRow } from '../studio/beat'
import { pc } from '../theory/notes'

export interface RecipeRow { v: Voice; g: string; /** the row's own length in steps (polyrhythm) */ len?: number }
export interface BeatRecipe {
  id: string
  name: string
  bpm: number
  /** 0–0.5: how late every second 16th lands (0.33 ≈ a triplet shuffle on the 16ths) */
  swing?: number
  kit: KitId
  bars: 1 | 2 | 4
  rows: RecipeRow[]
  /** a bass line: [step, length in steps, semitones above the key's root], played an octave above E1 range */
  bass?: [number, number, number][]
  key?: string
  minor?: boolean
}

const LEVEL: Record<string, number> = { x: 0.85, X: 1, o: 0.5, g: 0.28, '2': 0.75, '3': 0.72, '4': 0.7 }
const r = (v: Voice, g: string, len?: number): RecipeRow => ({ v, g: g.replace(/\s/g, ''), len })
const R = (id: string, name: string, bpm: number, kit: KitId, rows: RecipeRow[], o: Partial<BeatRecipe> = {}): BeatRecipe =>
  ({ id, name, bpm, kit, bars: 2, rows, ...o })

// ---- the recipes (more are added with each lesson)
export const RECIPES: BeatRecipe[] = [
  // Unit 1: pulse and grid
  R('pulse', 'Just the pulse: hi-hat on every beat', 90, 'studio', [r('hat', 'x...x...x...x...')]),
  R('eighths', 'Hi-hat in 8ths (1 & 2 & …)', 90, 'studio', [r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('sixteenths', 'Hi-hat in 16ths (1 e & a …)', 80, 'studio', [r('hat', 'xxxxxxxxxxxxxxxx')]),
  R('backbeat', 'The backbeat: kick on 1 and 3, snare on 2 and 4', 96, 'studio', [r('kick', 'x.......x.......'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
]

export const recipe = (id: string) => RECIPES.find(x => x.id === id)

/** a recipe's row as numbers (levels per step) for the whole beat */
export function rowSteps(row: RecipeRow, bars: number): { steps: number[]; rat?: number[] } {
  const n = bars * 16
  const g = row.len ? row.g.padEnd(row.len, '.').slice(0, row.len) : row.g.length >= n ? row.g.slice(0, n) : row.g.repeat(Math.ceil(n / row.g.length)).slice(0, n)
  const steps = [...g].map(c => LEVEL[c] ?? 0)
  const rat = [...g].map(c => (/[234]/.test(c) ? Number(c) : 1))
  return { steps, rat: rat.some(k => k > 1) ? rat : undefined }
}

/** the recipe as a beat-maker beat (key, tempo, swing, kit; bass on the Bass lane) */
export function recipeBeat(rc: BeatRecipe, base: Beat = loadBeat()): Beat {
  const rows: DrumRow[] = rc.rows.map(row => { const s = rowSteps(row, rc.bars); return { voice: row.v, steps: s.steps, ...(s.rat ? { rat: s.rat } : {}), ...(row.len ? { len: row.len } : {}) } })
  const root = 28 + ((pc(rc.key ?? 'A') - 4 + 12) % 12)
  const tracks = rc.bass ? [{ id: 'gb-bass', inst: 'bass', notes: rc.bass.map(([s, l, semi]) => ({ s, l, m: root + semi, v: 0.88 })), vol: 0.88, space: 0.05 }] : []
  return { ...base, name: rc.name, bpm: rc.bpm, swing: rc.swing ?? 0, bars: rc.bars, kit: rc.kit, key: rc.key ?? base.key, minor: rc.minor ?? base.minor,
    rows, layers: [], tracks, part: 'A', parts: undefined, chain: undefined, chainOn: false }
}

/** put a recipe in the beat maker and open it (your beat before it stays one Undo away) */
export async function openRecipe(id: string) {
  const rc = recipe(id)
  if (!rc) return
  saveBeat(recipeBeat(rc))
  try { localStorage.setItem('kg:studioStage', '"deck"') } catch { /* private */ }
  const { openJam } = await import('../nav')
  openJam('beats', { fullPage: true })
}

/** play a recipe here (in the lesson), `loops` times round (0 = until stopped), with parts muted; scheduled a little ahead
 *  so Stop is instant */
export function playRecipe(rc: BeatRecipe, o: { loops?: number; mute?: string[]; onStep?: (step: number) => void } = {}): { stop: () => void } {
  const ctx = audio()
  void ctx.resume()
  const stepDur = 60 / rc.bpm / 4
  const n = rc.bars * 16
  const total = (o.loops ?? 2) > 0 ? (o.loops ?? 2) * n : Infinity
  const t0 = ctx.currentTime + 0.12
  const rows = rc.rows.filter(x => !o.mute?.includes(x.v)).map(x => ({ v: x.v, ...rowSteps(x, rc.bars), len: x.len }))
  const bassRoot = 40 + ((pc(rc.key ?? 'A') - 4 + 12) % 12) - 12
  const bassAt = new Map<number, [number, number][]>()
  if (rc.bass && !o.mute?.includes('bass')) for (const [s, l, semi] of rc.bass) bassAt.set(s, [...(bassAt.get(s) ?? []), [l, semi]])
  const at = (i: number) => t0 + i * stepDur + (i % 2 === 1 ? (rc.swing ?? 0) * stepDur : 0)
  let next = 0
  const pump = () => {
    while (next < total && at(next) < ctx.currentTime + 0.15) {
      const k = next
      for (const row of rows) {
        const i = row.len ? k % row.len : k % n
        const lv = row.steps[i]
        if (!(lv > 0)) continue
        const rat = row.rat?.[i] ?? 1
        for (let q = 0; q < rat; q++) playDrum(row.v, at(k) + (q * stepDur) / rat, lv * (q ? 0.8 : 1), undefined, rc.kit)
      }
      for (const [l, semi] of bassAt.get(k % n) ?? []) playInstr('bass', bassRoot + semi, at(k), 0.85, { dur: l * stepDur * 0.95 })
      next++
    }
    if (next >= total && ctx.currentTime > at(total - 1) + stepDur) stop()
  }
  const iv = setInterval(pump, 25)
  pump()
  let raf = 0
  const tick = () => {
    const k = Math.floor((ctx.currentTime - t0) / stepDur)
    o.onStep?.(k >= 0 ? k % n : -1)
    raf = requestAnimationFrame(tick)
  }
  if (o.onStep) raf = requestAnimationFrame(tick)
  let stopped = false
  function stop() { if (stopped) return; stopped = true; clearInterval(iv); cancelAnimationFrame(raf); o.onStep?.(-1) }
  return { stop }
}

export const keyName = (rc: BeatRecipe) => (rc.key ? `${rc.key}${rc.minor ? ' minor' : ' major'}` : '')
