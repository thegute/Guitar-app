// "A beat for my song" (owner 2026-11-29): a floating card that plays drums (and bass / chords if you like) that follow
// your song's chords and key, so you can jam over a neck or a scale. Pure logic here; the card is SongBeatCard.tsx and
// it plays through Gemini's Pocket Band engine (PocketBandCard.tsx), so it never clashes with the Pocket cards.
import { GROOVES, GROOVE_GROUPS, type Groove, type Voice } from '../audio/drums'
import { chordInfo } from '../tabs/harmony'
import { keyPrefersFlats, pc, pcName } from '../theory/notes'
import { rowsFromGroove, type Beat } from '../studio/beat'

export interface Suggestion { id: string; label: string; chords: string[] }

const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10]
const MAJ_Q = ['', 'm', 'm', '', '', 'm', 'dim'], MIN_Q = ['m', 'dim', '', 'm', 'm', '', '']
const ROMAN_MAJ = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], ROMAN_MIN = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']
const MAJ_PROGS = [[0, 4, 5, 3], [0, 3, 4, 3], [5, 3, 0, 4], [0, 5, 3, 4], [1, 4, 0, 0], [0, 3, 0, 4]]
const MIN_PROGS = [[0, 6, 5, 6], [0, 3, 4, 0], [0, 5, 2, 6], [0, 3, 6, 2], [0, 5, 3, 4]]

/** a chord of the key by scale degree (0 = I), spelled the way the key spells */
export function degreeChord(root: string, minor: boolean, deg: number): string {
  const flats = keyPrefersFlats(root, minor)
  const r = pc(root)
  const iv = (minor ? MIN : MAJ)[deg % 7]
  let q = (minor ? MIN_Q : MAJ_Q)[deg % 7]
  if (minor && deg === 4) q = '' // the major V in a minor key (harmonic minor), the usual pull home
  return pcName((r + iv) % 12, flats) + q
}

/** common changes in a key, for the "Suggested changes" menu */
export function suggestions(root: string, minor: boolean): Suggestion[] {
  const rom = minor ? ROMAN_MIN : ROMAN_MAJ
  return (minor ? MIN_PROGS : MAJ_PROGS).map(p => ({
    id: p.join(''),
    label: p.map(d => (minor && d === 4 ? 'V' : rom[d])).join(' – '),
    chords: p.map(d => degreeChord(root, minor, d)),
  }))
}

/** your own changes typed in ("G D Em C", "Am | F | C | G"); unknown chord names are left out */
export function parseChords(text: string): string[] {
  return text.split(/[\s,|\-–]+/).map(s => s.trim()).filter(Boolean).filter(s => !!chordInfo(s)).slice(0, 32)
}

/** a song's chords in the order they come, a repeat of the same chord merged, at most 16 */
export function songOrder(names: (string | undefined)[]): string[] {
  const out: string[] = []
  for (const n of names) if (n && chordInfo(n) && out[out.length - 1] !== n) out.push(n)
  return out.slice(0, 16)
}

/** the key a chord list most likely sits in (the first chord's root, minor when it's a minor chord) */
export function keyOf(chords: string[]): { root: string; minor: boolean } | null {
  const c = chords[0] && chordInfo(chords[0])
  if (!c) return null
  const minor = c.pcs.includes((c.root + 3) % 12) && !c.pcs.includes((c.root + 4) % 12)
  return { root: pcName(c.root, keyPrefersFlats(pcName(c.root, false), minor)), minor }
}

// ---- grooves: the style menu, Simpler / Busier, Different beat
export const STYLE_GROUPS = GROOVE_GROUPS
export const grooveById = (id: string): Groove => GROOVES.find(g => g.id === id) ?? GROOVES[0]
const busyness = (g: Groove) => g.hits.length + g.hits.filter(h => h[0] % 0.5 !== 0).length * 0.5
/** the grooves of a style from simplest to busiest */
export const ladder = (group: string): Groove[] => GROOVES.filter(g => g.group === group).sort((a, b) => busyness(a) - busyness(b))
export function simpler(id: string): string {
  const l = ladder(grooveById(id).group ?? GROOVE_GROUPS[0]); const i = l.findIndex(g => g.id === id)
  return l[Math.max(0, i - 1)]?.id ?? id
}
export function busier(id: string): string {
  const l = ladder(grooveById(id).group ?? GROOVE_GROUPS[0]); const i = l.findIndex(g => g.id === id)
  return l[Math.min(l.length - 1, i + 1)]?.id ?? id
}
/** another beat in the same style (round and round) */
export function different(id: string): string {
  const g = grooveById(id)
  const l = GROOVES.filter(x => x.group === g.group)
  const i = l.findIndex(x => x.id === id)
  return l[(i + 1) % l.length]?.id ?? id
}
/** a sensible style for a song style word (from Jam / the song), else rock and pop */
export function groupFor(style?: string): string {
  const s = (style ?? '').toLowerCase()
  if (/metal|djent|heavy/.test(s)) return 'Heavy'
  if (/blues|jazz|soul|funk/.test(s)) return 'Blues, jazz and soul'
  if (/hip|trap|lofi|house|edm|electro/.test(s)) return 'Hip-hop and electronic'
  if (/reggae|ska|dub|island|hawai/.test(s)) return 'Reggae and island'
  if (/latin|bossa|samba|world|afro/.test(s)) return 'Latin and world'
  if (/acoustic|folk|country|bluegrass|fingerstyle|ballad/.test(s)) return 'Acoustic'
  return 'Rock and pop'
}

// ---- saved with the song
export interface SongBeat { groove: string; chords: string[]; source: ChordSource; fill: boolean; bass: boolean; band: boolean; own?: string; root?: string; minor?: boolean }
export type ChordSource = 'song' | 'jam' | 'suggest' | 'own'
const SAVE_KEY = 'kg:songBeats'
export function loadSongBeat(songId: string): SongBeat | null {
  try { return (JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') as Record<string, SongBeat>)[songId] ?? null } catch { return null }
}
export function saveSongBeat(songId: string, sb: SongBeat) {
  try {
    const all = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') as Record<string, SongBeat>
    all[songId] = sb
    localStorage.setItem(SAVE_KEY, JSON.stringify(all))
  } catch { /* storage full */ }
}

/** the card's beat as a beat-maker beat: the groove's drums, a root-note bass per bar on the chords, key and tempo */
export function toBeat(o: { groove: string; chords: string[]; bpm: number; root: string; minor: boolean; bass: boolean; name: string }, base: Beat): Beat {
  const bars = (o.chords.length >= 8 ? 8 : o.chords.length >= 4 ? 4 : o.chords.length >= 2 ? 2 : 1) as Beat['bars']
  const g = grooveById(o.groove)
  const rows = rowsFromGroove(g.id, bars)
  const notes = o.bass ? o.chords.slice(0, bars).flatMap((c, bar) => {
    const info = chordInfo(c)
    if (!info) return []
    const m = 28 + ((info.root - 4 + 12) % 12)
    return [{ s: bar * 16, l: 6, m, v: 0.9 }, { s: bar * 16 + 8, l: 4, m: m + 7, v: 0.75 }, { s: bar * 16 + 12, l: 4, m, v: 0.7 }]
  }) : []
  const tracks = notes.length ? [{ id: 'gb-bass', inst: 'bass', notes, vol: 0.88, space: 0.05 }] : []
  return { ...base, name: o.name, bpm: Math.round(o.bpm), bars, key: o.root, minor: o.minor, kit: g.kit ?? base.kit, rows, layers: [], tracks, part: 'A', parts: undefined, chain: undefined, chainOn: false }
}

export const voicesOf = (id: string): Voice[] => [...new Set(grooveById(id).hits.map(h => h[1]))]
