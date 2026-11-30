// Beat ear training (owner 2026-11-29, gap 6): hear a groove and know what's in it, the skill behind copying a beat from
// a song. Five games, each a few rounds, from the course's own beats (beatRecipes.ts):
//   kick    where are the kicks? (tap the boxes)            swing   straight or swung?
//   style   which style is this?                            change  what changed? (one drum moved or added)
//   rebuild build the kick and snare you hear
// Pure logic: rounds, answers, scoring and the best scores (kg:beatEar).
import { RECIPES, rowSteps, type BeatRecipe } from '../course/beatRecipes'

export type BeatGame = 'kick' | 'swing' | 'style' | 'change' | 'rebuild'
export const BEAT_GAMES: { id: BeatGame; title: string; sub: string; level: 1 | 2 | 3 }[] = [
  { id: 'kick', title: 'Where\'s the kick?', sub: 'Hear a beat, tap the boxes where the kick plays.', level: 1 },
  { id: 'swing', title: 'Straight or swung?', sub: 'Do the in-between notes land even, or late and bouncy?', level: 1 },
  { id: 'style', title: 'Which style?', sub: 'Rock, house, trap, reggae, boom bap…: name it by ear.', level: 2 },
  { id: 'change', title: 'What changed?', sub: 'Two versions of a beat: which drum is different?', level: 2 },
  { id: 'rebuild', title: 'Rebuild it', sub: 'Hear it, then put the kick and snare on the grid yourself.', level: 3 },
]
export const ROUNDS = 6

// a small seeded random, so a round can be replayed and tests are steady
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }
const pick = <T>(r: () => number, a: T[]) => a[Math.floor(r() * a.length) % a.length]

/** one bar of a recipe's drum (steps 0–15 that play) */
export function hitsOf(rc: BeatRecipe, voice: string): number[] {
  const row = rc.rows.find(x => x.v === voice)
  if (!row) return []
  return rowSteps(row, 1).steps.map((v, i) => (v > 0 ? i : -1)).filter(i => i >= 0).slice(0, 16).filter(i => i < 16)
}
const hasKS = (rc: BeatRecipe) => hitsOf(rc, 'kick').length > 0 && (hitsOf(rc, 'snare').length > 0 || hitsOf(rc, 'clap').length > 0)

/** styles the Which style? game can ask, from recipe ids */
export const STYLES: { id: string; label: string; match: RegExp }[] = [
  { id: 'rock', label: 'Rock', match: /^(rock|backbeat)$/ },
  { id: 'house', label: 'House', match: /^(house|disco)/ },
  { id: 'trap', label: 'Trap', match: /trap/ },
  { id: 'boombap', label: 'Boom bap', match: /boom/ },
  { id: 'reggae', label: 'Reggae', match: /(onedrop|one-drop|steppers|rockers|reggae)/ },
  { id: 'funk', label: 'Funk', match: /funk/ },
  { id: 'shuffle', label: 'Blues shuffle', match: /shuffle/ },
  { id: 'dnb', label: 'Drum and bass', match: /(dnb|jungle)/ },
  { id: 'bossa', label: 'Bossa nova', match: /bossa/ },
  { id: 'halftime', label: 'Half-time', match: /half/ },
  { id: 'metal', label: 'Metal', match: /metal/ },
  { id: 'lofi', label: 'Lo-fi', match: /lofi/ },
  { id: 'afro', label: 'Afrobeats', match: /afro/ },
  { id: 'ska', label: 'Ska', match: /^ska$/ },
  { id: 'country', label: 'Country train beat', match: /train/ },
]
export const recipesOf = (styleId: string) => { const st = STYLES.find(s => s.id === styleId)!; return RECIPES.filter(r => st.match.test(r.id) && hasKS(r)) }
export const playableStyles = () => STYLES.filter(s => recipesOf(s.id).length > 0)

export interface Round {
  game: BeatGame
  /** the beat to play (and the second one for What changed?) */
  a: BeatRecipe
  b?: BeatRecipe
  /** choices to show (Which style? / What changed? / Straight or swung?) */
  choices?: string[]
  /** the right answer: a choice, or the steps (0–15) for Where's the kick? / Rebuild (kick + snare) */
  answer: string | number[] | { kick: number[]; snare: number[] }
}

const swingable = () => RECIPES.filter(r => r.bars <= 2 && hasKS(r) && (r.rows.find(x => x.v === 'hat')?.g ?? '').replace(/\./g, '').length >= 6)

export function makeRound(game: BeatGame, seed: number): Round {
  const r = rng(seed)
  if (game === 'kick') {
    const pool = RECIPES.filter(x => hasKS(x) && hitsOf(x, 'kick').length >= 2 && hitsOf(x, 'kick').length <= 6)
    const a = pick(r, pool)
    return { game, a: { ...a, bars: 1 }, answer: hitsOf(a, 'kick') }
  }
  if (game === 'swing') {
    const a = pick(r, swingable())
    const swung = r() < 0.5
    return { game, a: { ...a, bars: 1, swing: swung ? 0.28 : 0 }, choices: ['Straight', 'Swung'], answer: swung ? 'Swung' : 'Straight' }
  }
  if (game === 'style') {
    const styles = playableStyles()
    const right = pick(r, styles)
    const a = pick(r, recipesOf(right.id))
    const others = styles.filter(s => s.id !== right.id)
    const wrong: string[] = []
    while (wrong.length < Math.min(3, others.length)) { const w = pick(r, others).label; if (!wrong.includes(w)) wrong.push(w) }
    const choices = [right.label, ...wrong].sort(() => r() - 0.5)
    return { game, a, choices, answer: right.label }
  }
  if (game === 'change') {
    const pool = RECIPES.filter(x => hasKS(x) && x.rows.some(w => w.v === 'hat'))
    const a0 = pick(r, pool)
    const a = { ...a0, bars: 1 as const, rows: a0.rows.filter(w => ['kick', 'snare', 'hat', 'clap', 'open'].includes(w.v)).map(w => ({ ...w, g: (w.g + '.'.repeat(16)).slice(0, 16) })) }
    const voice = pick(r, ['kick', 'snare', 'hat'].filter(v => a.rows.some(w => w.v === v)))
    const row = a.rows.find(w => w.v === voice)!
    const g = [...row.g]
    // move one hit (or add one) on a box that's empty
    const emptyAll = g.map((c, i) => (c === '.' ? i : -1)).filter(i => i >= 0)
    const empty = emptyAll.filter(i => i % 2 === (voice === 'hat' ? 1 : 0))
    const full = g.map((c, i) => (c !== '.' ? i : -1)).filter(i => i > 0)
    if (!emptyAll.length) g[pick(r, full)] = '.'
    else {
      if (full.length > 1 && r() < 0.5) g[pick(r, full)] = '.'
      g[pick(r, empty.length ? empty : emptyAll)] = 'x'
    }
    const b = { ...a, id: a.id + '-changed', rows: a.rows.map(w => (w.v === voice ? { ...w, g: g.join('') } : w)) }
    const name = (v: string) => (v === 'hat' ? 'Hi-hat' : v[0].toUpperCase() + v.slice(1))
    return { game, a, b, choices: ['Kick', 'Snare', 'Hi-hat'], answer: name(voice) }
  }
  const pool = RECIPES.filter(x => hasKS(x) && hitsOf(x, 'kick').length <= 5 && hitsOf(x, 'snare').length >= 1 && hitsOf(x, 'snare').length <= 4)
  const a = pick(r, pool)
  return { game, a: { ...a, bars: 1 }, answer: { kick: hitsOf(a, 'kick'), snare: hitsOf(a, 'snare') } }
}

/** how right a set of boxes is: hits found minus extra boxes, 0..1 */
export function gridScore(want: number[], got: number[]): number {
  if (!want.length) return got.length ? 0 : 1
  const hit = got.filter(s => want.includes(s)).length
  const extra = got.length - hit
  return Math.max(0, (hit - extra * 0.5) / want.length)
}
export function scoreRound(rd: Round, given: string | number[] | { kick: number[]; snare: number[] }): number {
  if (typeof rd.answer === 'string') return given === rd.answer ? 1 : 0
  if (Array.isArray(rd.answer)) return gridScore(rd.answer, given as number[])
  const g = given as { kick: number[]; snare: number[] }
  return (gridScore(rd.answer.kick, g.kick) + gridScore(rd.answer.snare, g.snare)) / 2
}

const KEY = 'kg:beatEar'
export function beatEarBest(): Record<string, number> { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} } }
export function saveBeatEar(game: BeatGame, pct: number) {
  const all = beatEarBest()
  if (pct > (all[game] ?? -1)) all[game] = pct
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* private */ }
}
