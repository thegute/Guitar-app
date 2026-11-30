// The beats the "Making beats" course plays inside its lessons and opens in the beat maker (owner 2026-11-29: "real beat
// making theory … zero to hero"). Each recipe is written as 16-step grids, one character per 16th note
// (1 e & a 2 e & a …): '.' rest, 'x' normal hit, 'X' accent, 'o' soft, 'g' ghost (very soft), '2' / '3' / '4' = a quick roll
// of that many hits inside the step (trap hi-hat rolls). A 16-character row repeats in every bar; 32 characters = two bars.
// All patterns are KGuitar's own, written from the standard style descriptions, not copied from records.
import type { KitId, Voice } from '../audio/drums'
import { playDrum } from '../audio/drums'
import { audio } from '../audio/engine'
import { playInstr } from '../studio/sounds'
import { loadBeat, pushBeat, type Beat, type DrumRow } from '../studio/beat'
import { pc } from '../theory/notes'
import { TEACHER_BEATS } from './teacherBeatsData'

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
  R('roles-kick', 'Kick alone (low: the feet)', 96, 'studio', [r('kick', 'x.......x.......')]),
  R('roles-snare', 'Snare alone (middle: the crack)', 96, 'studio', [r('snare', '....x.......x...')]),
  R('backbeat-push', 'Backbeat with a pushed kick (the & of 3)', 96, 'studio', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('backbeat-pickup', 'Backbeat with a pickup kick (the a of 4)', 96, 'studio', [r('kick', 'x.......x......x'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('backbeat-busy', 'Too many kicks: the backbeat gets lost', 96, 'studio', [r('kick', 'x.xx.xx.x.xx.xx.'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('rock', 'Rock: the most-used beat in the world', 112, 'rock', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.'), r('crash', 'x...............................')]),
  R('rock-slow', 'The rock beat at 70 BPM: a ballad', 70, 'rock', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('rock-fast', 'The same beat at 160 BPM: punk', 160, 'rock', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'x...x...x...x...')]),
  R('house', 'House: four on the floor', 124, '909', [r('kick', 'x...x...x...x...'), r('clap', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.'), r('open', '..o...o...o...o.')]),
  R('house-closed', 'Four on the floor, closed hats only', 124, '909', [r('kick', 'x...x...x...x...'), r('clap', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('disco', 'Disco: four on the floor with the open hat lift', 118, 'studio', [r('kick', 'x...x...x...x...'), r('snare', '....x.......x...'), r('hat', 'xx.xxx.xxx.xxx.x'), r('open', '..o...o...o...o.')]),
  // Unit 2: bars, hats, subtraction, by ear
  R('loop1', 'A one-bar loop: the same bar again and again', 96, 'studio', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('loop2', 'A two-bar loop: bar 2 answers bar 1', 96, 'studio', [r('kick', 'x.......x.x.....x.......x....x.x'), r('snare', '....x.......x.......x.......x..o'), r('hat', 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x...'), r('open', '..............................o.')]),
  R('hats-q', 'Quarter-note hats: open and calm', 96, 'studio', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'x...x...x...x...')]),
  R('hats-8', '8th-note hats: the standard drive', 96, 'studio', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('hats-16', '16th-note hats: busy and urgent', 96, 'studio', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'XxoxXxoxXxoxXxox')]),
  R('cluttered', 'Cluttered: everything going at once', 100, 'studio', [r('kick', 'x.xx.xx.x.xx.x.x'), r('snare', '..x.x.x...x.x.x.'), r('hat', 'xxxxxxxxxxxxxxxx'), r('tamb', 'x.x.x.x.x.x.x.x.'), r('clap', '....x..x....x..x'), r('cowbell', 'x..x..x..x..x...')]),
  R('subtracted', 'The same beat with hits taken away: it grooves', 100, 'studio', [r('kick', 'x.....x...x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.'), r('tamb', '....x.......x...')]),
  R('mystery1', 'Mystery beat 1', 100, 'studio', [r('kick', 'x.....x.x.......'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('mystery2', 'Mystery beat 2', 92, 'studio', [r('kick', 'x..x......x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('mystery3', 'Mystery beat 3', 120, '909', [r('kick', 'x...x...x...x...'), r('clap', '....x.......x...'), r('open', '..o...o...o...o.')]),
  // Unit 3: the five skeletons
  R('halftime', 'Half-time: the snare moves to beat 3', 120, 'rock', [r('kick', 'x.....x.......x.'), r('snare', '........x.......'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('twostep', 'Two-step: drum & bass at 174', 174, 'studio', [r('kick', 'x.........x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.xx.xx.x.x.')]),
  R('twostep-half', 'Same beat, snare on 3: now it’s half-time (dubstep feel)', 174, 'studio', [r('kick', 'x.........x.....'), r('snare', '........x.......'), r('hat', 'x.x.x.xx.xx.x.x.')]),
  R('tresillo', 'The tresillo: 3 + 3 + 2', 100, 'studio', [r('kick', 'x..x..x.x..x..x.'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('dembow', 'Tresillo with a snare: the reggaeton-style bounce', 95, 'studio', [r('kick', 'x...x...x...x...'), r('snare', '...x..x....x..x.'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('son32', 'Son clave 3-2 (with a soft pulse)', 100, 'studio', [r('clave', 'x..x..x...x.x...'), r('shaker', 'xoxoxoxoxoxoxoxo')]),
  R('son23', 'Son clave 2-3', 100, 'studio', [r('clave', '..x.x...x..x..x.'), r('shaker', 'xoxoxoxoxoxoxoxo')]),
  R('rumba32', 'Rumba clave 3-2: the third note one step later', 100, 'studio', [r('clave', 'x..x...x..x.x...'), r('shaker', 'xoxoxoxoxoxoxoxo')]),
  R('bossa', 'Bossa nova: rim clave over a gentle kick', 130, 'jazz', [r('rim', 'x..x..x...x..x..'), r('kick', 'x..xx..xx..xx..x'), r('hat', 'gogogogogogogogo')]),
  // Unit 4: dynamics
  R('flat', 'Flat: every hit the same loudness', 96, 'studio', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'xxxxxxxxxxxxxxxx')]),
  R('dynamic', 'Dynamic: accents on the beat, soft in between', 96, 'studio', [r('kick', 'X.......x.x.....'), r('snare', '....X.......X...'), r('hat', 'XgogxgogXgogxgog')]),
  R('hat-ladder', 'The hi-hat ladder: 1 loudest, then 3, then 2 and 4, off-beats soft', 90, 'studio', [r('hat', 'X.o.x.o.x.o.x.o.')]),
  R('funk-noghost', 'Funk without ghost notes', 100, 'studio', [r('kick', 'x.x.......x.....'), r('snare', '....X.......X...'), r('hat', 'x.x.x.x.x.x.x.o.')], { swing: 0.06 }),
  R('funk', 'Funk with ghost notes and the open hat lift', 100, 'studio', [r('kick', 'x.x.......x.....'), r('snare', '....X..g.g..X..g'), r('hat', 'x.x.x.x.x.x.x.o.')], { swing: 0.06 }),
  R('funk-loudghost', 'Ghosts as loud as the backbeat: mud', 100, 'studio', [r('kick', 'x.x.......x.....'), r('snare', '....x..x.x..x..x'), r('hat', 'x.x.x.x.x.x.x.x.')], { swing: 0.06 }),
  R('openclose', 'Open and closed hats talking (the open hat chokes on the next closed one)', 104, 'studio', [r('kick', 'x.....x...x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x...x.x.x...'), r('open', '......o.......o.')]),
  R('afrobeats', 'Afrobeats: bounce over impact', 106, 'studio', [r('kick', 'x.....x.o.....x.x.....x.o.......'), r('clap', '....x.......x.......x.......xg..'), r('shaker', 'xgxgxgxgxgxgxgxg'.replace(/g/g, 'o')), r('hat', 'x.x.x.x.x.x.x.x.'), r('open', '......o.........'), r('conga', '..x.x.....x.....')]),
  // Unit 5: feel and swing
  R('straight16', 'Straight 16ths (swing 50%)', 90, 'lofi', [r('kick', 'x..x......x.....'), r('snare', '....x.......x...'), r('hat', 'xoxoxoxoxoxoxoxo')]),
  R('swing54', 'A touch of swing (Linn 54%)', 90, 'lofi', [r('kick', 'x..x......x.....'), r('snare', '....x.......x...'), r('hat', 'xoxoxoxoxoxoxoxo')], { swing: 0.08 }),
  R('swing58', 'Medium swing (Linn 58%)', 90, 'lofi', [r('kick', 'x..x......x.....'), r('snare', '....x.......x...'), r('hat', 'xoxoxoxoxoxoxoxo')], { swing: 0.16 }),
  R('swing62', 'Loose swing (Linn 62%)', 90, 'lofi', [r('kick', 'x..x......x.....'), r('snare', '....x.......x...'), r('hat', 'xoxoxoxoxoxoxoxo')], { swing: 0.24 }),
  R('swing66', 'Full triplet swing (Linn 66%)', 90, 'lofi', [r('kick', 'x..x......x.....'), r('snare', '....x.......x...'), r('hat', 'xoxoxoxoxoxoxoxo')], { swing: 0.33 }),
  R('boombap', 'Boom bap: the head-nod (swing ~58%)', 90, 'lofi', [r('kick', 'x..x......x.....x..x......x..x..'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')], { swing: 0.16 }),
  R('boombap-straight', 'Boom bap with no swing: stiff', 90, 'lofi', [r('kick', 'x..x......x.....x..x......x..x..'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('lofi', 'Lo-fi: soft, swung, a few hats missing', 78, 'lofi', [r('kick', 'x.......xx..x...'), r('snare', '....x.......x...'), r('rim', '....o.......o...'), r('hat', 'x.o.xox.x.o.x.ox')], { swing: 0.26 }),
  R('shuffle', 'Blues shuffle (8th-note triplet feel)', 92, 'jazz', [r('kick', 'x.......x.......'), r('snare', '....x.......x...'), r('ride', 'X.x.X.x.X.x.X.x.')], { swing: 0.33 }),
  R('neosoul', 'Neo-soul: lazy and warm', 80, 'lofi', [r('kick', 'x.....x...x..x..'), r('snare', '....x.......x...'), r('rim', '......g.....g..g'), r('hat', 'x.ox.oxo.ox.xo.o')], { swing: 0.2 }),
  // Unit 6: syncopation and rolls
  R('sync-low', 'Low syncopation: everything on the beat', 100, 'studio', [r('kick', 'x...x...x...x...'), r('snare', '....x.......x...'), r('hat', 'x...x...x...x...')]),
  R('sync-mid', 'Medium syncopation: the sweet spot', 100, 'studio', [r('kick', 'x.....x...x.....'), r('snare', '....x.......x..o'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('sync-high', 'High syncopation: the pulse gets lost', 100, 'studio', [r('kick', '.x...x.x..x..x.x'), r('snare', '...x..x....x.x..'), r('hat', '.x.x.x.x.x.x.x.x')]),
  R('trap', 'Trap: half-time clap, hats with rolls', 140, '808', [r('kick', 'x......x..x.....x.........x..x..'), r('clap', '........x.......'), r('hat', 'x.x.x.x.x.x.2.x.x.x.x.x3x.x.4.x.'), r('open', '..............................o.')], { key: 'F', minor: true, bass: [[0, 6, 0], [7, 3, 0], [10, 6, 3], [16, 8, 0], [26, 3, 7], [29, 3, 5]] }),
  R('trap-norolls', 'Trap hats with no rolls', 140, '808', [r('kick', 'x......x..x.....x.........x..x..'), r('clap', '........x.......'), r('hat', 'x.x.x.x.x.x.x.x.')], { key: 'F', minor: true, bass: [[0, 6, 0], [7, 3, 0], [10, 6, 3], [16, 8, 0], [26, 3, 7], [29, 3, 5]] }),
  R('poly3', 'Groups of three over four: a cross-rhythm', 100, 'studio', [r('kick', 'x...............'), r('snare', '....x.......x...'), r('cowbell', 'x..x..x..x..x..x'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('polymeter', 'A 12-step hat pattern over a 16-step beat (lines up every 3 bars)', 100, 'studio', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'X.x.x.X.x.x.', 12)], { bars: 4 }),
  // Unit 7: fills and form
  R('fill-beat', 'A one-beat fill at the end of bar 4', 100, 'rock', [r('kick', 'x.......x.x.....x.......x.x.....x.......x.x.....x.......x.......'), r('snare', '....x.......x.......x.......x.......x.......x.......x.......xoxx'), r('hat', 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.......'), r('crash', 'x...............................................................')], { bars: 4 }),
  R('fill-bar', 'A one-bar tom fill into a crash', 100, 'rock', [r('kick', 'x.......x.x.....x.......x.x.....x.......x.x.....x.......x.......'), r('snare', '....x.......x.......x.......x.......x.......x.......xoxo........'), r('tom1', '............................................................xx..'), r('tom2', '................................................................'.slice(0, 62) + 'x.'), r('tom3', '..............................................................x.'.slice(0, 63) + 'x'), r('hat', 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.................'), r('crash', 'x...............................................................')], { bars: 4 }),
  R('roll-build', 'A snare roll build: quarters → 8ths → 16ths, then silence', 124, '909', [r('kick', 'x...x...x...x...x...x...x...x...x...x...x...x...x...x...........'), r('snare', 'x...x...x...x...x.x.x.x.x.x.x.x.xxxxxxxxxxxxxxxxXXXXXXXXXXXX....'), r('hat', 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.................................'), r('riser', '................................x...............................')], { bars: 4 }),
  R('drop', 'The drop: full beat with a crash on the 1', 124, '909', [r('kick', 'x...x...x...x...'), r('clap', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.'), r('open', '..o...o...o...o.'), r('crash', 'x...............................'), r('impact', 'x...............................')]),
  R('breakdown', 'Breakdown: strip to one or two parts', 124, '909', [r('kick', 'x...............'), r('open', '..o...o...o...o.')]),
  R('stop', 'The stop: two beats of silence before the 1', 100, 'rock', [r('kick', 'x.......x.x.....x.......x.x.....x.......x.x.....x...............'), r('snare', '....x.......x.......x.......x.......x.......x.......x...........'), r('hat', 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.........'), r('crash', 'x...............................................................')], { bars: 4 }),
  // Unit 8: sound and low end
  R('kickbass-lock', 'Bass lands with the kick', 96, 'studio', [r('kick', 'x.....x...x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')], { key: 'A', minor: true, bass: [[0, 4, 0], [6, 3, 0], [10, 4, 3], [16, 4, 5], [22, 3, 5], [26, 4, 7]] }),
  R('kickbass-clash', 'Bass ignoring the kick: a blur', 96, 'studio', [r('kick', 'x.....x...x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')], { key: 'A', minor: true, bass: [[2, 3, 0], [5, 2, 0], [9, 3, 3], [13, 2, 3], [18, 3, 5], [21, 2, 5], [25, 3, 7], [29, 2, 7]] }),
  R('layer-snare', 'Snare alone vs snare + clap layered', 96, 'studio', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('clap', '....o.......o...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('perc-layers', 'Percussion layers: shaker and tambourine add life', 100, 'studio', [r('kick', 'x.......x.x.....'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.'), r('shaker', 'xoxoxoxoxoxoxoxo'), r('tamb', '....x.......x...')]),
  // Unit 9: beats for your guitar
  R('onedrop', 'Reggae one drop: beat 1 empty, kick and rim on 3', 74, 'studio', [r('kick', '........x.......'), r('rim', '........x.......'), r('hat', 'x.x.x.x.x.x.x.o.')], { swing: 0.12 }),
  R('reggae-backbeat', 'Reggae with a 2-and-4 snare: it fights the skank', 74, 'studio', [r('kick', 'x.......x.......'), r('snare', '....x.......x...'), r('hat', 'x.x.x.x.x.x.x.x.')], { swing: 0.12 }),
  R('steppers', 'Steppers: four on the floor under the skank', 76, 'studio', [r('kick', 'x...x...x...x...'), r('rim', '........x.......'), r('hat', 'x.x.x.x.x.x.x.x.')], { swing: 0.12 }),
  R('metal-dbl', 'Metal: double kick 16ths', 150, 'metal', [r('kick', 'xxxxxxxxxxxxxxxx'), r('snare', '....X.......X...'), r('crash', 'x...x...x...x...')]),
  R('metal-gallop', 'Metal gallop', 160, 'metal', [r('kick', 'x.xxx.xxx.xxx.xx'), r('snare', '....X.......X...'), r('china', 'x...x...x...x...')]),
  R('metal-accents', 'Kicks on the riff\'s accents, plus one before the snare', 140, 'metal', [r('kick', 'x..x..x....x..x.x..x..x...x.x...'), r('snare', '....X.......X...'), r('hat', 'x.x.x.x.x.x.x.x.')]),
  R('train', 'Country train beat', 120, 'jazz', [r('kick', 'x.......x.......'), r('snare', 'gggXggggggggXggg'.replace(/g/g, 'o'))]),
  R('ska', 'Ska: the off-beat drive', 160, 'studio', [r('kick', 'x.......x.......'), r('snare', '....x.......x...'), r('hat', '..x...x...x...x.')]),
]

/** a course beat, or a teacher's beat from the videos (ids tb-…) */
export const recipe = (id: string): BeatRecipe | undefined => RECIPES.find(x => x.id === id) ?? TEACHER_BEATS.find(x => x.id === id)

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

/** put a recipe in the beat maker and open it (your beat before it stays one Undo away). From a lesson (owner 2026-11-29: "2")
 *  the beat maker opens as a floating window over the page, so the lesson stays right there; `page` opens the full beat maker. */
export async function openRecipe(id: string, o: { page?: boolean } = {}) {
  const rc = recipe(id)
  if (!rc) return
  pushBeat(recipeBeat(rc))
  try { localStorage.removeItem('kg:beatSong') } catch { /* private */ }
  if (o.page) {
    try { localStorage.setItem('kg:studioStage', '"deck"') } catch { /* private */ }
    const { openJam } = await import('../nav')
    openJam('beats', { fullPage: true })
    return
  }
  const { openFloatingCard } = await import('../float/bus')
  openFloatingCard('beats')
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
