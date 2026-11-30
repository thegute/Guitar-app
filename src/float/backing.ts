// The Backing track window's state and sound (owner 2026-11-29: "a one stop shop backing track widget where I can
// change sounds and hide it while still playing"). It lives here, outside the window, so the music keeps going when
// the window is shrunk to its bubble or hidden. Two ways to make the band:
//   'app'    = the app's own drums, bass and chords on your song's chords (Gemini's Pocket Band engine, one clock)
//   'google' = Google's AI music (Lyria RealTime, your free Gemini key): sounds like a real band, follows key and tempo only
// One Volume for the whole backing (so your guitar can sit on top), and a Band box: drums / bass / chords levels and mutes.
import { audio } from '../audio/engine'
import { liveSound, quietSound } from '../audio/stopAll'
import type { BassKind } from '../audio/packSounds'
import type { KitId } from '../audio/drums'
import type { SoundId } from '../audio/pluck'
import { getGeminiApiKey, LyriaRealTimeSession, type WeightedPrompt } from '../studio/lyriaClient'
import { pocketEngine, type ChordFeel } from './PocketBandCard'

export type BackingMode = 'app' | 'google'
export interface BackingState {
  mode: BackingMode
  /** the whole backing, 0–1.5 */
  volume: number
  mix: { drums: number; bass: number; chords: number }
  mute: { drums: boolean; bass: boolean; chords: boolean }
  sounds: { kit: KitId | 'auto'; chord: SoundId; bass: BassKind; feel: ChordFeel }
  google: { prompt: string; density: number; brightness: number; onlyBassAndDrums: boolean }
  /** which little boxes are open in the window */
  boxes: { band: boolean; sounds: boolean }
  /** the app band's choices (kept here so the bubble can start it while the window is shrunk) */
  app: { groove: string; source: 'song' | 'jam' | 'suggest' | 'own'; own: string; sugId: string; root: string; minor: boolean; fill: boolean; bass: boolean; band: boolean; ownBpm: number; countIn: boolean; style?: string }
}
const KEY = 'kg:backing'
const DEFAULT: BackingState = {
  mode: 'app', volume: 0.9,
  mix: { drums: 0.85, bass: 0.8, chords: 0.7 },
  mute: { drums: false, bass: false, chords: false },
  sounds: { kit: 'auto', chord: 'acoustic', bass: 'session', feel: 'strum' },
  google: { prompt: '', density: 0.5, brightness: 0.5, onlyBassAndDrums: false },
  boxes: { band: false, sounds: false },
  app: { groove: 'pop', source: 'song', own: '', sugId: '', root: 'G', minor: false, fill: true, bass: true, band: true, ownBpm: 92, countIn: true },
}
function load(): BackingState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<BackingState> | null
    if (v) return { ...DEFAULT, ...v, mix: { ...DEFAULT.mix, ...v.mix }, mute: { ...DEFAULT.mute, ...v.mute }, sounds: { ...DEFAULT.sounds, ...v.sounds }, google: { ...DEFAULT.google, ...v.google }, boxes: { ...DEFAULT.boxes, ...v.boxes }, app: { ...DEFAULT.app, ...v.app } }
  } catch { /* default */ }
  return DEFAULT
}
let state: BackingState = load()
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
export const backingState = () => state
export function subscribeBacking(f: () => void) { subs.add(f); const off = pocketEngine.onChange(f); return () => { subs.delete(f); off() } }
export function setBacking(patch: Partial<BackingState> | ((s: BackingState) => Partial<BackingState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch
  state = { ...state, ...p }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* full */ }
  applyMix()
  emit()
}

/** the part levels the app band gets: each part's level × the Volume, 0 when muted */
export function appLevels(s: BackingState = state) {
  const lv = (k: keyof BackingState['mix']) => (s.mute[k] ? 0 : s.mix[k] * s.volume)
  return { drumVol: lv('drums'), bassVol: lv('bass'), chordsVol: lv('chords') }
}

export const setApp = (p: Partial<BackingState['app']>) => setBacking(s => ({ app: { ...s.app, ...p } }))

/** the song the window last saw (Play / Scales tell the floating cards), kept while the band plays or the window is shrunk */
export interface SongSeen { id?: string; title?: string; chords: string[]; key: { root: string; minor: boolean } | null; bpm?: number; followBpm?: number | null; style?: string }
let seen: SongSeen = { chords: [], key: null }
export const songSeen = () => seen
export function noteSong(next: Partial<SongSeen>) {
  const n = { ...seen, ...next }
  if (JSON.stringify(n) === JSON.stringify(seen)) return
  seen = n
  emit()
}

// ---- who's playing
let appOn = false
let google: LyriaRealTimeSession | null = null
let googleState: 'idle' | 'connecting' | 'playing' | 'paused' | 'error' = 'idle'
let googleMsg = ''
let googleCfg: { bpm: number; key: string; minor: boolean } | null = null
const stopper = { stop: () => stopBacking() }

export const backingPlaying = () => (appOn && pocketEngine.playing && pocketEngine.owner === 'band') || googleState === 'playing' || googleState === 'connecting'
export const googleStatus = () => ({ state: googleState, msg: googleMsg, hasKey: !!getGeminiApiKey() })

/** the count-in number while the app band counts in (0 = not counting) */
let counting = 0
export const countingIn = () => counting
export function setCounting(n: number) { counting = n; emit() }

export function markAppStarted() { appOn = true; liveSound(stopper, 'Backing track') }
export function stopBacking() {
  if (appOn && pocketEngine.owner === 'band') pocketEngine.stop()
  appOn = false
  if (google) { google.stop(); google = null }
  googleState = 'idle'
  quietSound(stopper)
  emit()
}

function applyMix() {
  if (appOn && pocketEngine.playing) pocketEngine.set({ ...appLevels(), drumsOn: !state.mute.drums, bassOn: state.app.bass && !state.mute.bass, chordsOn: state.app.band && !state.mute.chords })
  if (google) {
    google.setVolume(state.volume)
    if (googleCfg) google.sendConfig(lyriaConfig(googleCfg))
  }
}

// ---- Google AI
const lyriaConfig = (c: { bpm: number; key: string; minor: boolean }) => ({
  bpm: c.bpm, key: c.key, minor: c.minor, density: state.google.density, brightness: state.google.brightness, guidance: 4,
  muteDrums: state.mute.drums, muteBass: state.mute.bass, onlyBassAndDrums: state.google.onlyBassAndDrums,
})
/** what Google hears: your words, the song's style, and "a backing track for guitar" so it leaves room for you */
export function googlePrompts(words: string, style: string): WeightedPrompt[] {
  const out: WeightedPrompt[] = [{ text: `${style} backing track for a guitarist to play over, no lead guitar, no vocals`, weight: 1 }]
  if (words.trim()) out.unshift({ text: words.trim(), weight: 1.4 })
  return out
}
export function startGoogle(c: { bpm: number; key: string; minor: boolean; style: string }) {
  stopBacking()
  const s = new LyriaRealTimeSession()
  google = s
  googleCfg = c
  googleMsg = ''
  s.onState = st => { googleState = st; emit() }
  s.onStatus = m => { googleMsg = m.replace(/^[^\w]+/, ''); emit() }
  s.onError = m => { googleMsg = m; emit() }
  void audio().resume()
  s.connect(getGeminiApiKey(), googlePrompts(state.google.prompt, c.style), lyriaConfig(c))
  s.setVolume(state.volume)
  liveSound(stopper, 'Backing track (Google AI)')
  emit()
}
/** new words, tempo or key while Google plays (tempo and key need Google's "reset", a quick hard change) */
export function updateGoogle(c: { bpm: number; key: string; minor: boolean; style: string }) {
  if (!google) return
  const reset = !googleCfg || googleCfg.bpm !== c.bpm || googleCfg.key !== c.key || googleCfg.minor !== c.minor
  googleCfg = c
  google.sendPrompts(googlePrompts(state.google.prompt, c.style))
  google.sendConfig(lyriaConfig(c))
  if (reset) google.resetContext()
}

// ---- "Make me a backing track": words → a style, a key, a tempo and an energy
export interface Wish { group?: string; root?: string; minor?: boolean; bpm?: number; energy?: 'calm' | 'mid' | 'busy' }
export function readWish(text: string, groupFor: (s: string) => string): Wish {
  const t = text.toLowerCase()
  const w: Wish = {}
  if (t.trim()) w.group = groupFor(t)
  const k = /\b(?:in|key of)\s+([a-g])([#b♯♭]?)\s*(minor|min|m\b|major|maj)?/i.exec(text)
  if (k) { w.root = k[1].toUpperCase() + k[2].replace('♯', '#').replace('♭', 'b'); w.minor = !!k[3] && /^m(in)?/i.test(k[3]) && !/maj/i.test(k[3]) }
  else if (/\bminor\b|sad|dark/.test(t)) w.minor = true
  const n = /\b(\d{2,3})\s*(?:bpm)?\b/.exec(t)
  if (n && +n[1] >= 40 && +n[1] <= 220) w.bpm = +n[1]
  else if (/\bslow|ballad|chill|lazy/.test(t)) w.bpm = 72
  else if (/\bfast|driving|punk|uptempo/.test(t)) w.bpm = 140
  w.energy = /chill|calm|soft|gentle|slow|sparse|quiet/.test(t) ? 'calm' : /energ|driving|busy|heavy|hard|big|fast/.test(t) ? 'busy' : 'mid'
  return w
}
