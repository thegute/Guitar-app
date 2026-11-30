// Pocket Band as a backing-track widget (owner 2026-11-29, items 2–6 of the plan; Gemini's Pocket Band stays as it is,
// these are added around it):
//   2. follows your song: its chords and key on Play, Play's speed, a count-in; chord menu = this song / Jam's / presets
//   3. App or Google AI: the app's band (Pocket engine) or Google's AI music (Lyria RealTime, key + tempo only)
//   4. Make me a backing track (words → style, key, tempo, energy) + More energy / Calmer / Different style / Different beat
//   5. keeps playing when the window is shrunk or hidden; the bubble has Play/Stop and the App/AI switch
//   6. Open in beat maker, Save with the song
// State lives here (not in the window) so the bubble can start and stop it.
import { audio } from '../audio/engine'
import { loadKit } from '../audio/drums'
import { scheduleCountIn } from '../audio/metronome'
import { liveSound, quietSound } from '../audio/stopAll'
import { planCountIn } from '../engine/clock'
import { jamProgression } from '../tabs/fromProgression'
import { loadBeat, saveBeat } from '../studio/beat'
import { getGeminiApiKey, LyriaRealTimeSession, type WeightedPrompt } from '../studio/lyriaClient'
import { openJam } from '../nav'
import { pocketEngine } from './PocketBandCard'
import type { FloatCtx } from './bus'
import { busier, different, grooveById, groupFor, keyOf, ladder, simpler, STYLE_GROUPS, suggestions, toBeat } from './songBeat'

export type BandSource = 'app' | 'google'
export interface GoogleOpts { words: string; density: number; brightness: number; band: 'full' | 'lessDrums' | 'lessBass' | 'bassDrums' }
interface Extras { source: BandSource; follow: boolean; countIn: boolean; google: GoogleOpts }
const KEY = 'kg:bandExtras'
const DEF: Extras = { source: 'app', follow: true, countIn: true, google: { words: '', density: 0.5, brightness: 0.5, band: 'full' } }
let ex: Extras = (() => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Extras> | null; if (v) return { ...DEF, ...v, google: { ...DEF.google, ...v.google } } } catch { /* default */ }
  return DEF
})()
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
export const extras = () => ex
export function onExtras(f: () => void) { subs.add(f); return () => { subs.delete(f) } }
export function setExtras(p: Partial<Extras>) {
  ex = { ...ex, ...p }
  try { localStorage.setItem(KEY, JSON.stringify(ex)) } catch { /* full */ }
  if (google && (p.google)) updateGoogle()
  emit()
}

// ---- the song the floating cards last told us about (kept while the band plays or the window is shrunk)
export interface SongSeen { id?: string; title?: string; chords: string[]; key: { root: string; minor: boolean } | null; followBpm: number | null; style?: string }
let seen: SongSeen = { chords: [], key: null, followBpm: null }
export const songSeen = () => seen
function keyFromCtx(c: FloatCtx): { root: string; minor: boolean } | null {
  if (c.songKey) return c.songKey
  const m = c.keyName && /^([A-G][#b]?)\s*(m(?!aj)|min)?/i.exec(c.keyName)
  return m ? { root: m[1], minor: !!m[2] } : null
}
/** called with each new floating-card context (Play, Scales …) */
export function noteCtx(c: FloatCtx) {
  let n = seen
  if (c.songChords?.length) n = { ...n, id: c.songId, title: c.title, chords: c.songChords, key: keyFromCtx(c) ?? keyOf(c.songChords), style: c.band?.style }
  else if (c.songKey) n = { ...n, key: c.songKey }
  if (c.speed !== undefined && c.bpm) n = { ...n, followBpm: Math.round(c.bpm * c.speed) }
  if (n === seen || JSON.stringify(n) === JSON.stringify(seen)) return
  const songChanged = n.id !== seen.id
  seen = n
  if (songChanged && n.id) loadSaved(n.id)
  if (ex.follow) applyFollow()
  emit()
}

/** the song's chords, key and speed into the band (when "Follow my song" is on) */
export function applyFollow() {
  const p: Parameters<typeof pocketEngine.set>[0] = {}
  if (seen.chords.length) Object.assign(p, { mode: 'prog', chords: seen.chords })
  if (seen.key) Object.assign(p, { root: seen.key.root, quality: seen.key.minor ? 'min' : 'maj' })
  if (seen.followBpm) p.bpm = seen.followBpm
  if (Object.keys(p).length) pocketEngine.set(p)
  if (google) updateGoogle()
}
export const jamChords = () => jamProgression()?.chords.map(c => c.symbol) ?? []

// ---- playing
export const appPlaying = () => pocketEngine.playing && pocketEngine.owner === 'band'
let google: LyriaRealTimeSession | null = null
let gState: 'idle' | 'connecting' | 'playing' | 'paused' | 'error' = 'idle'
let gMsg = ''
let gSent: { bpm: number; key: string; minor: boolean } | null = null
let counting = 0
export const googleState = () => ({ state: gState, msg: gMsg, hasKey: !!getGeminiApiKey() })
export const countingIn = () => counting
export const bandPlaying = () => appPlaying() || gState === 'playing' || gState === 'connecting' || counting > 0
const gStopper = { stop: () => stopGoogle() }

export function playBand() {
  if (ex.source === 'google') { startGoogle(); return }
  if (ex.follow) applyFollow()
  void loadKit(pocketEngine.cfg.kitId)
  if (!ex.countIn) { pocketEngine.start('band'); return }
  const ctx = audio()
  void ctx.resume()
  const bpm = pocketEngine.cfg.bpm
  const plan = planCountIn({ beats: 4, bpm, meter: 4 })
  const t = ctx.currentTime + 0.08
  scheduleCountIn(t, plan, 'wood', 1)
  counting = 4; emit()
  for (let k = 1; k < 4; k++) setTimeout(() => { if (counting) { counting = 4 - k; emit() } }, k * (60 / bpm) * 1000)
  setTimeout(() => {
    if (!counting) return // stopped during the count-in
    counting = 0
    pocketEngine.start('band')
    // the band's first beat lands right after the 4th click, on the audio clock
    ;(pocketEngine as unknown as { nextStepTime: number }).nextStepTime = Math.max(audio().currentTime + 0.01, t + plan.durationSec)
    emit()
  }, Math.max(0, (plan.durationSec - 0.15) * 1000))
}
export function stopBand() {
  counting = 0
  if (appPlaying()) pocketEngine.stop()
  stopGoogle()
  emit()
}
export const toggleBand = () => (bandPlaying() ? stopBand() : playBand())
/** switch App ↔ Google AI; if it was playing, the other one carries on */
export function setSource(s: BandSource) {
  if (s === ex.source) return
  const was = bandPlaying()
  if (was) stopBand()
  setExtras({ source: s })
  if (was) playBand()
}

// ---- Google AI
function bandKey() {
  const c = pocketEngine.cfg
  return { root: c.root, minor: ['min', 'm7', 'dorian'].includes(c.quality) }
}
function prompts(): WeightedPrompt[] {
  const style = grooveById(pocketEngine.cfg.grooveId).group ?? 'rock and pop'
  const out: WeightedPrompt[] = [{ text: `${style} backing track for a guitarist to play over, no lead guitar, no vocals`, weight: 1 }]
  if (ex.google.words.trim()) out.unshift({ text: ex.google.words.trim(), weight: 1.4 })
  return out
}
function lyriaCfg() {
  const k = bandKey()
  const g = ex.google
  return { bpm: pocketEngine.cfg.bpm, key: k.root, minor: k.minor, density: g.density, brightness: g.brightness, guidance: 4,
    muteDrums: g.band === 'lessDrums', muteBass: g.band === 'lessBass', onlyBassAndDrums: g.band === 'bassDrums' }
}
function startGoogle() {
  stopBand()
  watchBand()
  const s = new LyriaRealTimeSession()
  google = s
  gMsg = ''
  s.onState = st => { gState = st; emit() }
  s.onStatus = m => { gMsg = m.replace(/^[^\w]+/, ''); emit() }
  s.onError = m => { gMsg = m; emit() }
  const c = lyriaCfg()
  gSent = { bpm: c.bpm, key: c.key, minor: c.minor }
  s.connect(getGeminiApiKey(), prompts(), c)
  liveSound(gStopper, 'Pocket Band (Google AI)')
  emit()
}
function stopGoogle() {
  if (!google) return
  google.stop()
  google = null
  gState = 'idle'
  quietSound(gStopper)
}
function updateGoogle() {
  if (!google) return
  const c = lyriaCfg()
  google.sendPrompts(prompts())
  google.sendConfig(c)
  // a new tempo or key needs Google's reset (a quick hard change)
  if (!gSent || gSent.bpm !== c.bpm || gSent.key !== c.key || gSent.minor !== c.minor) { gSent = { bpm: c.bpm, key: c.key, minor: c.minor }; google.resetContext() }
}
// the band's tempo, key or style changed while Google plays (from Pocket Band's own controls): tell Google
// (subscribed on first use: this file and PocketBandCard import each other)
let lastSig = ''
let watching = false
function watchBand() {
  if (watching) return
  watching = true
  pocketEngine.onChange(() => {
    if (!google) return
    const c = pocketEngine.cfg
    const sig = `${c.bpm}|${c.root}|${c.quality}|${c.grooveId}`
    if (sig !== lastSig) { lastSig = sig; updateGoogle() }
  })
}

// ---- Make me a backing track
export interface Wish { group?: string; root?: string; minor?: boolean; bpm?: number; energy: 'calm' | 'mid' | 'busy' }
export function readWish(text: string): Wish {
  const t = text.toLowerCase()
  const w: Wish = { energy: /chill|calm|soft|gentle|slow|sparse|quiet|ballad/.test(t) ? 'calm' : /energ|driving|busy|heavy|hard|big|fast|punk/.test(t) ? 'busy' : 'mid' }
  if (t.trim()) w.group = groupFor(t)
  const k = /\b(?:in|key of)\s+([a-g])([#b]?)\s*(minor|min|m\b|major|maj)?/i.exec(text)
  if (k) { w.root = k[1].toUpperCase() + k[2]; w.minor = !!k[3] && /^m(in)?/i.test(k[3]) && !/maj/i.test(k[3]) }
  else if (/\bminor\b|\bsad\b|\bdark\b/.test(t)) w.minor = true
  const n = /\b(\d{2,3})\s*(?:bpm)?\b/.exec(t)
  if (n && +n[1] >= 40 && +n[1] <= 220) w.bpm = +n[1]
  else if (/\bslow|ballad|chill|lazy/.test(t)) w.bpm = 72
  else if (/\bfast|driving|punk|uptempo/.test(t)) w.bpm = 140
  return w
}
const pick = (group: string, energy: Wish['energy']) => {
  const l = ladder(group)
  return (energy === 'calm' ? l[0] : energy === 'busy' ? l[Math.max(0, l.length - 2)] : l[Math.floor((l.length - 1) / 2)])?.id
}
/** words (or nothing: the song's own style) → a full band ready to play */
export function makeBacking(text: string) {
  if (ex.source === 'google') { setExtras({ google: { ...ex.google, words: text } }); playBand(); return }
  const w = readWish(text)
  const group = w.group ?? groupFor(seen.style)
  const p: Parameters<typeof pocketEngine.set>[0] = {
    drumSource: 'groove', grooveId: pick(group, w.energy) ?? pocketEngine.cfg.grooveId, drumsOn: true, bassOn: true, chordsOn: true, droneOn: false,
    autoFill: w.energy === 'calm' ? 8 : 4, chordFeel: w.energy === 'calm' ? 'hold' : 'strum', mode: 'prog',
  }
  const g = grooveById(p.grooveId!)
  if (g.kit) p.kitId = g.kit
  if (w.root || !seen.chords.length || !ex.follow) {
    const root = w.root ?? seen.key?.root ?? pocketEngine.cfg.root
    const minor = w.minor ?? seen.key?.minor ?? false
    Object.assign(p, { root, quality: minor ? 'min' : 'maj', chords: suggestions(root, minor)[0].chords })
    if (w.root) setExtras({ follow: false })
  }
  if (w.bpm && !(ex.follow && seen.followBpm)) p.bpm = w.bpm
  pocketEngine.set(p)
  if (!bandPlaying()) playBand()
}
export type Tweak = 'energy' | 'calm' | 'style' | 'beat'
export function tweak(k: Tweak) {
  if (ex.source === 'google') {
    const g = ex.google
    if (k === 'energy') setExtras({ google: { ...g, density: Math.min(1, g.density + 0.2) } })
    else if (k === 'calm') setExtras({ google: { ...g, density: Math.max(0, g.density - 0.2) } })
    else if (k === 'style') { const gr = grooveById(pocketEngine.cfg.grooveId); const i = STYLE_GROUPS.indexOf(gr.group ?? ''); pocketEngine.set({ grooveId: pick(STYLE_GROUPS[(i + 1) % STYLE_GROUPS.length], 'mid') }); updateGoogle() }
    else setExtras({ google: { ...g, brightness: g.brightness > 0.6 ? 0.3 : g.brightness + 0.3 } })
    return
  }
  const c = pocketEngine.cfg
  if (k === 'energy') pocketEngine.set({ grooveId: busier(c.grooveId), chordFeel: 'strum', chordsOn: true, autoFill: 4 })
  else if (k === 'calm') pocketEngine.set({ grooveId: simpler(c.grooveId), chordFeel: 'hold', autoFill: 8 })
  else if (k === 'beat') pocketEngine.set({ grooveId: different(c.grooveId) })
  else {
    const i = STYLE_GROUPS.indexOf(grooveById(c.grooveId).group ?? '')
    const id = pick(STYLE_GROUPS[(i + 1) % STYLE_GROUPS.length], 'mid')
    if (id) pocketEngine.set({ grooveId: id, kitId: grooveById(id).kit ?? c.kitId })
  }
}

// ---- Open in beat maker / Save with the song
export function openInBeatMaker() {
  const c = pocketEngine.cfg
  stopBand()
  const k = bandKey()
  const chords = c.mode === 'prog' ? c.chords : [`${c.root}${k.minor ? 'm' : ''}`]
  saveBeat(toBeat({ groove: c.grooveId, chords, bpm: c.bpm, root: k.root, minor: k.minor, bass: c.bassOn, name: seen.title ? `Band for ${seen.title}` : 'Pocket Band beat' }, loadBeat()))
  try { localStorage.setItem('kg:studioStage', '"deck"') } catch { /* private */ }
  openJam('beats', { fullPage: true })
}
const SAVED = 'kg:bandBySong'
const KEEP = ['grooveId', 'kitId', 'chordSound', 'chordFeel', 'bassKind', 'autoFill', 'fillStyle', 'drumsOn', 'bassOn', 'chordsOn', 'droneOn', 'drumVol', 'bassVol', 'chordsVol', 'droneVol', 'mode', 'chords', 'root', 'quality', 'bpm'] as const
export function saveWithSong(): boolean {
  if (!seen.id) return false
  try {
    const all = JSON.parse(localStorage.getItem(SAVED) ?? '{}') as Record<string, unknown>
    const c = pocketEngine.cfg as unknown as Record<string, unknown>
    all[seen.id] = { cfg: Object.fromEntries(KEEP.map(k => [k, c[k]])), source: ex.source, follow: ex.follow, google: ex.google }
    localStorage.setItem(SAVED, JSON.stringify(all))
    return true
  } catch { return false }
}
function loadSaved(id: string) {
  try {
    const v = (JSON.parse(localStorage.getItem(SAVED) ?? '{}') as Record<string, { cfg: Record<string, unknown>; source: BandSource; follow: boolean; google: GoogleOpts }>)[id]
    if (!v) return
    const cfg = { ...v.cfg }
    // a song saved while following its own chords keeps following them (the song's chords may have been edited since)
    if (v.follow) { delete cfg.chords; delete cfg.root; delete cfg.quality; delete cfg.bpm }
    pocketEngine.set(cfg as Parameters<typeof pocketEngine.set>[0])
    ex = { ...ex, source: v.source, follow: v.follow, google: { ...ex.google, ...v.google } }
  } catch { /* none */ }
}
export const hasSaved = (id?: string) => { try { return !!id && !!(JSON.parse(localStorage.getItem(SAVED) ?? '{}') as Record<string, unknown>)[id] } catch { return false } }
