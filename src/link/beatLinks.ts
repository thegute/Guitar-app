// The beat maker joined to the rest of the app (owner 2026-11-29: "everything interconnected"):
//   Jam → beat     the Jam progression's chords, key and tempo onto the beat maker's bass and chord lanes (drums stay yours)
//   beat → Jam     the beat's key and tempo become Jam's (and Scales' key, so you solo in the right scale)
//   song ↔ beat    a beat saved with a song in Play (kg:beatBySong), made from the song's tempo, time and key
// Small and import-light: the screens call these from buttons.
import { pc } from '../theory/notes'
import { chordInfo } from '../tabs/harmony'
import { jamProgression } from '../tabs/fromProgression'
import { loadBeat, pushBeat, setTime, STARTERS, type Beat } from '../studio/beat'

const set = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private */ } }
const get = <T>(k: string, d: T): T => { try { const r = localStorage.getItem(k); return r ? (JSON.parse(r) as T) : d } catch { return d } }

/** chords (symbols) onto this beat's bass and chord lanes, with that key and tempo; your drums stay */
export async function chordsOntoBeat(o: { chords: { symbol: string; root: string; beats?: number }[]; key: string; minor: boolean; bpm: number; groove?: string }, base: Beat = loadBeat()): Promise<Beat> {
  const { beatFromJam } = await import('../studio/practice')
  const chords = o.chords.map(c => { const ci = chordInfo(c.symbol); const root = ci ? ci.root : pc(c.root); return { root: c.root, ivs: ci ? [...new Set(ci.pcs.map(p => (p - root + 12) % 12))].sort((a, b) => a - b) : [0, 4, 7], beats: c.beats ?? 4 } })
  const made = beatFromJam({ chords, bpm: o.bpm, key: o.key, minor: o.minor, groove: o.groove ?? 'rock', kit: base.kit })
  // keep your drums; the lanes get the chords (ids the beat maker's lanes know)
  const tracks = made.tracks.map((t, i) => ({ ...t, id: /bass/i.test(t.inst) ? 'gb-bass' : i === 0 ? 'gb-chords' : t.id }))
  return { ...base, bpm: o.bpm, key: o.key, minor: o.minor, bars: made.bars, tracks: [...base.tracks.filter(t => t.id !== 'gb-bass' && t.id !== 'gb-chords'), ...tracks],
    rows: base.rows.map(r => ({ ...r, steps: Array.from({ length: made.bars * 16 }, (_, i) => r.steps[i % r.steps.length] ?? 0) })) }
}

/** the Jam progression on this beat's bass and chord lanes, with Jam's key and tempo; null when Jam has no progression */
export async function jamOntoBeat(base: Beat = loadBeat()): Promise<{ beat: Beat; label: string } | null> {
  const jp = jamProgression()
  if (!jp) return null
  const minor = /minor|aeolian|dorian|phrygian|harmonic/i.test(jp.mode)
  const beat = await chordsOntoBeat({ chords: jp.chords, key: jp.tonic, minor, bpm: jp.bpm }, base)
  return { beat, label: jp.chords.map(c => c.symbol).join(' ') }
}

/** a beat for a chord progression from anywhere (fills workshop, Tempo …): a style's starter drums + the chords on the lanes, opened floating */
export async function beatForChords(o: { chords: string[]; key: string; minor: boolean; bpm: number; style?: string; title?: string }) {
  const start = beatForNewSong({ title: o.title ?? o.chords.join(' '), bpm: o.bpm, key: { root: o.key, minor: o.minor }, style: o.style })
  const rootOf = (sym: string) => /^[A-G][#b]?/.exec(sym)?.[0] ?? o.key
  const b = await chordsOntoBeat({ chords: o.chords.map(s => ({ symbol: s, root: rootOf(s) })), key: o.key, minor: o.minor, bpm: o.bpm }, start)
  clearBeatSong()
  await openBeat(b)
  return b
}

/** the beat's key and tempo for Jam (next time it opens) and the Scales page */
export function beatToJam(b: Pick<Beat, 'key' | 'minor' | 'bpm'>) {
  set('kg:progKey', b.key)
  set('kg:progMode', b.minor ? 'minor' : 'major')
  set('kg:progBpm', Math.round(b.bpm))
  set('kg:scaleRoot', b.key)
  set('kg:scaleId', b.minor ? 'minor pentatonic' : 'major pentatonic')
  try { dispatchEvent(new CustomEvent('kg-shared-key', { detail: { key: b.key, minor: b.minor, bpm: b.bpm } })) } catch { /* tests */ }
}

// ---- a beat saved with a song (Play)
const SONG_KEY = 'kg:beatBySong'
export const beatForSong = (songId: string): Beat | null => get<Record<string, Beat>>(SONG_KEY, {})[songId] ?? null
export function saveBeatForSong(songId: string, b: Beat, title?: string) { const all = get<Record<string, Beat>>(SONG_KEY, {}); all[songId] = b; set(SONG_KEY, all); set('kg:beatSong', songId); if (title) set('kg:beatSongTitle', title) }
export const beatSongTitle = (): string => get<string>('kg:beatSongTitle', 'this song')
/** the song the beat maker is working for (set when opened from Play), so Save with the song knows which */
export const beatSongNow = (): string | null => get<string | null>('kg:beatSong', null)
export function clearBeatSong() { try { localStorage.removeItem('kg:beatSong'); localStorage.removeItem('kg:beatSongTitle') } catch { /* private */ } }

/** a starting beat for a song: its tempo, time (3/4 or 6/8 songs get that grid) and key, and a style from its title / tuning */
export function beatForNewSong(o: { title: string; bpm?: number; meter?: number; key?: { root: string; minor: boolean } | null; style?: string }): Beat {
  const base = loadBeat()
  const t = o.style ?? o.title
  const id = /metal|djent|drop/i.test(t) ? 'progmetal' : /reggae|ska|dub/i.test(t) ? 'reggaerock' : /funk/i.test(t) ? 'funkpop' : /country|bluegrass|folk/i.test(t) ? 'country' : /ballad/i.test(t) ? 'popballad' : /hawai|slack/i.test(t) ? 'hawaiian' : /acoustic/i.test(t) ? 'acoustic' : /lo-?fi|chill/i.test(t) ? 'lofi' : 'rock'
  const st = STARTERS.find(s => s.id === id) ?? STARTERS.find(s => s.id === 'rock') ?? STARTERS[0]
  const made = st.make()
  const b0: Beat = { ...made, name: `Beat for ${o.title}`.slice(0, 40), bpm: Math.round(o.bpm ?? made.bpm), key: o.key?.root ?? made.key ?? base.key, minor: o.key?.minor ?? made.minor }
  // 3/4 and 6/8 songs get that grid
  return o.meter === 3 ? setTime(b0, '3/4') : o.meter === 6 ? setTime(b0, '6/8') : b0
}

/** open the beat maker (floating) with this beat */
export async function openBeat(b: Beat) {
  pushBeat(b)
  const { openBeatMaker } = await import('../tour/beatKit')
  openBeatMaker()
}
