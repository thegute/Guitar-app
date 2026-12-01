// Guitar sounds: recorded and amp-rendered sample banks (public/samples/<id>/), with a Karplus–Strong synth as the
// instant fallback while a bank loads. The amp tones were rendered offline from the owner's own amp captures and cab /
// body impulse responses (tools/render_tones.py); only the finished notes ship. Live guitar input is never processed here.
import { audio, bus, out, route } from './engine'
import { monoOut } from './rig'
import { playPack, packLoaded, loadPrivatePack, playPackChord, privatePacks } from '../engine/packs'
import { packSounds, setPackSounds, FIRST_CHOICE, setBassPacks, bassPackFor, type BuiltInSound, type BassKind } from './packSounds'
import { strumNotes } from '../engine/strumLogic'
import { recordBackingNote } from '../engine/clock'
import { notifyLiveAudioNotes } from '../hand/liveAudioHand'
import {
  applySlideAndBend,
  ensureSamplerWorklet,
  FINGER_LIFT_TAU_SEC,
  isLegatoTech,
  playFingerThud,
  playWorkletVoice,
  prepareStringVoice,
  registerSampleInWorklet,
  registerStringVoice,
  scheduleVoiceGain,
  type StringVoicePlan,
} from '../engine/sampler'
import { sympatheticOpenStrings, triggerGuitarMicroRealism } from '../engine/bodyCabIr'
import { midiToFreq } from '../theory/notes'

/** Step 4 loudness calibration per built-in bank so every guitar tone lands near -16 LUFS (sound-lab measured). */
const BANK_TRIM: Record<BuiltInSound, number> = {
  acoustic: 1.06,
  j45: 0.96,
  nylon: 1.0,
  clean: 0.94,
  electric: 1.18,
  crunch: 0.82,
  metal: 0.74,
  synth: 1.0,
}

const cache = new Map<string, AudioBuffer>()

function render(ctx: BaseAudioContext, midi: number, bright: number): AudioBuffer {
  const sr = ctx.sampleRate
  const f = midiToFreq(midi)
  const dur = Math.max(1.4, 3.2 - (midi - 40) * 0.04)
  const n = Math.floor(sr * dur)
  const buf = ctx.createBuffer(1, n, sr)
  const y = buf.getChannelData(0)
  // loop delay = p (integer) + 0.5 (averaging filter) + allpass fraction
  const period = sr / f
  let p = Math.floor(period - 0.5)
  let frac = period - 0.5 - p
  if (frac < 0.1) {
    p -= 1
    frac += 1
  }
  const C = (1 - frac) / (1 + frac)
  // decay so every string rings for roughly the same musical time
  const t60 = Math.max(0.9, 3.5 - (midi - 40) * 0.07)
  const rho = Math.pow(10, (-3 * period) / (sr * t60))
  const line = new Float32Array(p)
  // excitation: filtered noise, brightness controls the pick
  let lp = 0
  for (let i = 0; i < p; i++) {
    const w = Math.random() * 2 - 1
    lp = lp + bright * (w - lp)
    line[i] = lp
  }
  // pluck position comb (about 1/5 along the string)
  const pick = Math.max(1, Math.floor(p / 5))
  const exc = Float32Array.from(line)
  for (let i = 0; i < p; i++) line[i] = exc[i] - 0.6 * exc[(i + pick) % p]
  let idx = 0
  let apX1 = 0
  let apY1 = 0
  for (let i = 0; i < n; i++) {
    const cur = line[idx]
    const nxt = line[(idx + 1) % p]
    const avg = 0.5 * (cur + nxt)
    const ap = C * avg + apX1 - C * apY1
    apX1 = avg
    apY1 = ap
    line[idx] = ap * rho
    y[i] = cur
    idx = (idx + 1) % p
  }
  // gentle attack and normalise
  let peak = 0
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(y[i]))
  const g = peak > 0 ? 0.6 / peak : 1
  for (let i = 0; i < n; i++) y[i] *= g * (i < 64 ? i / 64 : 1)
  return buf
}

function bufferFor(midi: number, bright = 0.55) {
  const ctx = audio()
  const key = `${midi}:${bright}`
  let b = cache.get(key)
  if (!b) {
    b = render(ctx, midi, bright)
    cache.set(key, b)
  }
  return b
}

// ---------- the sounds ----------
/** A built-in sound, or one of the owner's sound packs (`pack:<id>`, Settings → Sound → My sound packs) */
export type SoundId = BuiltInSound | `pack:${string}`
export interface SoundInfo {
  id: SoundId
  label: string
  hint: string
  /** an amp tone: chords are levelled like a real amp compresses them, power chords and palm mutes are recorded whole */
  amp?: boolean
  /** how far up a backing part sits in Jam's mix (a metal rhythm guitar is the loudest thing in the room) */
  band?: number
}
export const SOUNDS: SoundInfo[] = [
  { id: 'acoustic', label: 'Acoustic', hint: 'Recorded steel-string acoustic.' },
  { id: 'j45', label: 'Acoustic J-45', hint: 'A steel string through your Gibson J-45 impulse response: bright, woody, big body.' },
  { id: 'nylon', label: 'Nylon', hint: 'Recorded classical guitar. Also the ukulele default.' },
  { id: 'clean', label: 'Clean electric', hint: "Neck pickup, clean amp, your '66 Deluxe Reverb cab impulse response." },
  { id: 'electric', label: 'Jazz electric', hint: 'Recorded electric guitar, warm and round.' },
  { id: 'crunch', label: 'Crunch', hint: 'Your Peavey 5150 capture (Brit green channel) into the Celestion V30 cab: classic rock and blues.', amp: true, band: 1.45 },
  { id: 'metal', label: 'Distorted', hint: 'Your Peavey 5150 red-channel capture with a boost, into the Mesa 4x12: real palm mutes and power chords, double-tracked left and right.', amp: true, band: 2.0 },
  { id: 'synth', label: 'Simple synth', hint: 'A light plucked-string synth. Nothing to download.' },
]
/** Every sound to pick from: the built-in ones, then the owner's sound packs by name. */
export function allSounds(): SoundInfo[] {
  return [...SOUNDS, ...packSounds().map(p => ({ id: `pack:${p.id}` as SoundId, label: p.name, hint: `Your sound pack (recorded from your own plug-ins). Until it's loaded, ${SOUNDS.find(s => s.id === p.base)?.label ?? 'a built-in sound'} stands in.`, amp: p.amp, band: soundInfoBuiltIn(p.base).band }))]
}
const soundInfoBuiltIn = (id: BuiltInSound) => SOUNDS.find(s => s.id === id) ?? SOUNDS[0]
export const soundInfo = (id: SoundId) => allSounds().find(s => s.id === id) ?? SOUNDS[0]
/** The built-in bank a sound uses (a pack: its stand-in while its recordings load, and when a note isn't in it). */
export function baseOf(id: SoundId): BuiltInSound {
  if (!id.startsWith('pack:')) return id as BuiltInSound
  return packSounds().find(p => `pack:${p.id}` === id)?.base ?? 'acoustic'
}

/** The General MIDI guitar programs Guitar Pro files carry, mapped to the closest sound. */
export function soundForProgram(program: number | undefined): SoundId | null {
  if (program === undefined || program < 24 || program > 31) return null
  return (['nylon', 'acoustic', 'electric', 'clean', 'clean', 'crunch', 'metal', 'clean'] as SoundId[])[program - 24]
}

const SOUND_KEY = 'kg:sound'
type GroupId = 'notes' | 'pm' | 'power' | 'powerpm' | 'maj' | 'min'
interface Sample { key: string; buf: AudioBuffer; off: number }
/** samples by note; several takes of a note are played in turn (and left/right when double-tracked) */
interface Group { keys: number[]; map: Map<number, Sample[]>; last: Map<number, number> }
interface Bank { groups: Partial<Record<GroupId, Group>> }
const banks = new Map<string, Bank>()
const loading = new Map<string, Promise<void>>()
const soundListeners = new Set<() => void>()

export function soundChoice(): 'auto' | SoundId {
  try {
    const v = JSON.parse(localStorage.getItem(SOUND_KEY) ?? '"auto"') as string
    return v === 'auto' || allSounds().some(s => s.id === v) ? (v as 'auto' | SoundId) : 'auto'
  } catch { return 'auto' }
}
export function setSoundChoice(c: 'auto' | SoundId) {
  try { localStorage.setItem(SOUND_KEY, JSON.stringify(c)) } catch { /* storage unavailable */ }
  void loadSound(activeSound())
  soundListeners.forEach(f => f())
}
export function onSoundChange(f: () => void) { soundListeners.add(f); return () => { soundListeners.delete(f) } }
/** The instrument's own default: steel-string acoustic for guitar, nylon for ukulele. */
export function instrumentSound(): SoundId {
  try {
    const inst = (JSON.parse(localStorage.getItem('kg:instrument') ?? '{}') as { id?: string }).id
    return inst === 'tenor' || inst === 'baritone' ? 'nylon' : 'acoustic'
  } catch { return 'acoustic' }
}
/** The sound in use: your choice, or the instrument's default. `suggested` (a song's own guitar sound) wins over the default. */
export function activeSound(suggested?: SoundId | null): SoundId {
  const c = soundChoice()
  if (c !== 'auto') return c
  const inst = instrumentSound()
  // a ukulele keeps its nylon sound when a tab only asks for "an acoustic guitar"
  if (inst === 'nylon' && (suggested === 'acoustic' || suggested === 'j45')) return inst
  return suggested ?? inst
}
export function soundLoaded(id: SoundId) { const b = baseOf(id); return b === 'synth' || banks.has(b) }
export const bankLoaded = (id: string) => id === 'synth' || banks.has(id)

/** Where the pluck starts in a decoded sample (MP3 decoders add a little silence in front, differently per browser). */
function onsetOf(buf: AudioBuffer) {
  const d = buf.getChannelData(0)
  const lim = Math.min(d.length, Math.floor(buf.sampleRate * 0.25))
  let pk = 0
  for (let i = 0; i < lim; i++) pk = Math.max(pk, Math.abs(d[i]))
  const thr = pk * 0.03
  let i = 0
  while (i < lim && Math.abs(d[i]) < thr) i++
  return Math.max(0, i - Math.floor(buf.sampleRate * 0.001)) / buf.sampleRate
}

/** Load a bank of samples (a few hundred KB, bundled with the app): a guitar sound, 'bass' or 'drums'. */
export function loadBank(id: string): Promise<void> {
  if (id === 'synth' || banks.has(id)) return Promise.resolve()
  let p = loading.get(id)
  if (!p) {
    p = (async () => {
      const ctx = audio()
      const index = (await (await fetch(`samples/${id}/index.json`)).json()) as Record<string, unknown>
      const first = Object.values(index)[0]
      // old banks: {midi: file}; amp banks: {notes: {...}, pm: {...}, power: {...}, powerpm: {...}}, a value being one
      // file or a list of takes
      const groupsIn = (typeof first === 'string' ? { notes: index } : index) as Record<string, Record<string, string | string[]>>
      const bank: Bank = { groups: {} }
      await Promise.all(Object.entries(groupsIn).map(async ([g, files]) => {
        const map = new Map<number, Sample[]>()
        await Promise.all(Object.entries(files).map(async ([m, file]) => {
          const takes = await Promise.all((Array.isArray(file) ? file : [file]).map(async f => {
            const buf = await ctx.decodeAudioData(await (await fetch(`samples/${id}/${f}`)).arrayBuffer())
            const key = `bank:${id}:${f}`
            registerSampleInWorklet(key, buf)
            return { key, buf, off: onsetOf(buf) }
          }))
          map.set(Number(m), takes)
        }))
        bank.groups[g as GroupId] = { keys: [...map.keys()].sort((a, b) => a - b), map, last: new Map() }
      }))
      banks.set(id, bank)
    })().catch(() => { loading.delete(id) })
    loading.set(id, p)
  }
  return p
}
export const loadSound = (id: SoundId) => {
  const pk = packFor(id)
  if (pk && !packLoaded(pk)) void loadPrivatePack(pk)
  return loadBank(baseOf(id))
}

export interface Handle { stop: (at?: number) => void }

function nearest(g: Group, midi: number) {
  let best = g.keys[0]
  for (const n of g.keys) if (Math.abs(n - midi) < Math.abs(best - midi)) best = n
  return best
}

/** The next take of a note: a different one each time, so repeats don't sound copied. */
function take(g: Group, k: number, avoid = -1): { s: Sample; i: number } {
  const list = g.map.get(k)!
  if (list.length === 1) return { s: list[0], i: 0 }
  const last = g.last.get(k) ?? -1
  let i = Math.floor(Math.random() * list.length)
  for (let tries = 0; tries < 4 && (i === last || i === avoid); tries++) i = (i + 1) % list.length
  g.last.set(k, i)
  return { s: list[i], i }
}

function playSample(
  s: Sample,
  rate: number,
  when: number,
  gain: number,
  dest?: AudioNode,
  pan?: number,
  opts?: NoteOpts,
  plan?: StringVoicePlan,
  midi = 60,
): Handle {
  const ctx = audio()
  void ensureSamplerWorklet(ctx)
  const t = Math.max(when || ctx.currentTime, ctx.currentTime)
  const target = dest ?? out()
  const finalGain = plan ? plan.effectiveGain : gain
  const startOff = plan ? plan.sampleOffsetSec : s.off

  const wh = playWorkletVoice({
    ctx,
    key: s.key,
    buf: s.buf,
    dest: target,
    when: t,
    offsetSec: startOff,
    rate,
    gain: finalGain,
    pan,
    pm: opts?.pm,
    plan,
    bend: opts?.bend,
    bendTime: opts?.bendTime,
    prebent: opts?.prebent,
    bendRelease: opts?.release,
  })
  if (wh) {
    const stopWorklet = (at?: number, fast = false, tauSec?: number) => wh.stop(at, fast, tauSec)
    if (plan) {
      const v = registerStringVoice(plan, { midi, when: t, gain, pm: opts?.pm, stop: stopWorklet })
      return { stop: (at?: number) => v.stop(Math.max(at ?? ctx.currentTime, t), false) }
    }
    return { stop: (at?: number) => stopWorklet(at, false) }
  }

  const src = ctx.createBufferSource()
  src.buffer = s.buf
  if (plan) {
    applySlideAndBend(src, rate, t, plan, opts)
  } else {
    src.playbackRate.value = rate
    applyBend(src, t, opts)
  }
  const g = ctx.createGain()
  if (plan) scheduleVoiceGain(g, finalGain, t, plan)
  else g.gain.value = finalGain
  if (pan !== undefined && typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner()
    p.pan.value = pan
    src.connect(g).connect(p).connect(target)
  } else src.connect(g).connect(target)
  src.start(t, startOff)
  if (plan && plan.thudGain > 0) playFingerThud(ctx, t, plan.thudGain, target, pan)
  const stopFn = (at?: number, fast = false, tauSec?: number) => {
    const e = Math.max(at ?? ctx.currentTime, t)
    const tc = tauSec ?? (fast ? FINGER_LIFT_TAU_SEC : 0.035)
    try {
      if (typeof g.gain.cancelScheduledValues === 'function') g.gain.cancelScheduledValues(e)
      g.gain.setTargetAtTime(0, e, tc)
      if (fast && typeof src.stop === 'function') src.stop(e + tc * 8)
    } catch {
      /* noop */
    }
  }
  if (plan) {
    const v = registerStringVoice(plan, { midi, when: t, gain, pm: opts?.pm, stop: stopFn })
    return { stop: (at?: number) => v.stop(Math.max(at ?? ctx.currentTime, t), false) }
  }
  return { stop: (at?: number) => stopFn(at, false) }
}

/** Bends: the sample's pitch moves (detune, in cents). */
function applyBend(src: AudioBufferSourceNode, t: number, o?: NoteOpts) {
  if (!o?.bend || !src.detune) return
  const c = o.bend * 100, dt = o.bendTime ?? 0.14
  if (o.release) { src.detune.setValueAtTime(c, t); src.detune.linearRampToValueAtTime(0, t + dt) }
  else if (o.prebent) src.detune.setValueAtTime(c, t)
  else { src.detune.setValueAtTime(0, t + 0.03); src.detune.linearRampToValueAtTime(c, t + 0.03 + dt) }
}

function synthNote(midi: number, when: number, gain: number, dest?: AudioNode, opts?: NoteOpts, trackString = true): Handle {
  const ctx = audio()
  void ensureSamplerWorklet(ctx)
  const t = when || ctx.currentTime
  const buf = bufferFor(midi)
  const plan = trackString
    ? prepareStringVoice({
        namespace: opts?.sound ?? 'synth',
        string: opts?.string,
        midi,
        when: t,
        gain,
        pm: opts?.pm,
        tech: opts?.tech,
        slideFrom: opts?.slideFrom,
        slideTime: opts?.slideTime,
        buf,
        baseOffSec: 0,
        sampleRate: buf.sampleRate,
      })
    : undefined
  const finalGain = plan ? plan.effectiveGain : gain
  const target = dest ?? out()
  const startOff = plan ? plan.sampleOffsetSec : 0
  const wh = playWorkletVoice({
    ctx,
    key: `synth:${midi}:0.55`,
    buf,
    dest: target,
    when: t,
    offsetSec: startOff,
    rate: 1,
    gain: finalGain,
    pm: opts?.pm,
    plan,
    bend: opts?.bend,
    bendTime: opts?.bendTime,
    prebent: opts?.prebent,
    bendRelease: opts?.release,
  })
  if (wh) {
    const stopWorklet = (at?: number, fast = false, tauSec?: number) => wh.stop(at, fast, tauSec)
    if (plan) {
      const v = registerStringVoice(plan, { midi, when: t, gain, pm: opts?.pm, stop: stopWorklet })
      return { stop: (at?: number) => v.stop(Math.max(at ?? ctx.currentTime, t), false) }
    }
    return { stop: (at?: number) => stopWorklet(at, false) }
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  if (plan) applySlideAndBend(src, 1, t, plan, opts)
  else applyBend(src, t, opts)
  const g = ctx.createGain()
  if (plan) scheduleVoiceGain(g, finalGain, t, plan)
  else g.gain.value = finalGain
  src.connect(g).connect(target)
  src.start(t, startOff)
  if (plan && plan.thudGain > 0) playFingerThud(ctx, t, plan.thudGain, target)
  const stopFn = (at?: number, fast = false, tauSec?: number) => {
    const e = Math.max(at ?? ctx.currentTime, t)
    const tc = tauSec ?? (fast ? FINGER_LIFT_TAU_SEC : 0.03)
    try {
      if (typeof g.gain.cancelScheduledValues === 'function') g.gain.cancelScheduledValues(e)
      g.gain.setTargetAtTime(0, e, tc)
    } catch {
      /* noop */
    }
  }
  if (plan) {
    const v = registerStringVoice(plan, { midi, when: t, gain, pm: opts?.pm, stop: stopFn })
    return { stop: (at?: number) => v.stop(Math.max(at ?? ctx.currentTime, t), false) }
  }
  return { stop: (at?: number) => stopFn(at, false) }
}

export interface NoteOpts {
  /** which sound (default: the active sound) */
  sound?: SoundId
  /** palm muted */
  pm?: boolean
  /** double-tracked: two takes panned left and right (rhythm parts on the amp sounds) */
  double?: boolean
  /** a bend in semitones: up to it over `bendTime` seconds; `prebent` starts there; `release` starts there and comes down */
  bend?: number
  bendTime?: number
  prebent?: boolean
  release?: boolean
  /** which string (0 = lowest), when known: a sound pack or bank plays one monophonic voice per string */
  string?: number
  /** legato technique: 'h' (hammer-on), 'p' (pull-off), '/' (slide up), '\\' (slide down) */
  tech?: string
  /** starting MIDI pitch when sliding ('/' or '\\') into this note */
  slideFrom?: number
  /** duration (seconds) of a slide pitch glide */
  slideTime?: number
  /** internal: skip firing single-note live-hand event when strum() already emitted the full chord */
  skipLiveHand?: boolean
}

// ---- sound packs (Stage 3): a pack the owner chose for a sound plays instead of its built-in bank ----
/** the pack chosen for a sound (Settings → Sound → My sound packs), remembered as kg:pack:<sound> */
export function packFor(id: SoundId): string | null {
  if (id.startsWith('pack:')) return id.slice(5)
  try { const v = localStorage.getItem(`kg:pack:${id}`); return v ? JSON.parse(v) : null } catch { return null }
}
export function setPackFor(id: SoundId, packId: string | null) {
  try { if (packId) localStorage.setItem(`kg:pack:${id}`, JSON.stringify(packId)); else localStorage.removeItem(`kg:pack:${id}`) } catch { /* private */ }
  soundListeners.forEach(f => f())
}
/** Bring the list of pack sounds up to date with the packs on this phone (start-up, after an import or a delete). A pack
 *  with a first choice (the Ample → the acoustic, owner 2026-11-12) takes that sound over the first time it arrives. */
export async function refreshPackSounds(justImported?: string) {
  const all = await privatePacks()
  const list = setPackSounds(all)
  setBassPacks(all.filter(p => p.kind === 'bass').map(p => p.id))
  if (justImported && FIRST_CHOICE[justImported] && !packFor(FIRST_CHOICE[justImported])) setPackFor(FIRST_CHOICE[justImported], justImported)
  const c = soundChoice()
  if (c !== 'auto' && c.startsWith('pack:') && !list.some(p => `pack:${p.id}` === c)) setSoundChoice('auto')
  soundListeners.forEach(f => f())
  return list
}
/** gain (0–1+) → MIDI velocity: how hard a note is picked */
const velOf = (gain: number) => Math.max(20, Math.min(127, Math.round(30 + 90 * Math.min(1.1, gain))))
function packNote(id: SoundId, midi: number, t: number, gain: number, dest: AudioNode | undefined, opts: NoteOpts): Handle | null {
  const pk = packFor(id)
  if (!pk) return null
  if (!packLoaded(pk)) { void loadPrivatePack(pk); return null }
  const art = opts.pm ? 'pm' : 'sustain'
  const legato = isLegatoTech(opts.tech) ? opts.tech : undefined
  if (opts.double) {
    const a = playPack(pk, { art, midi, string: opts.string, vel: velOf(gain), when: t, dest, pan: -0.8, group: 'L', legato, slideFrom: opts.slideFrom, slideTime: opts.slideTime })
    const b = playPack(pk, { art, midi, string: opts.string, vel: velOf(gain), when: t + 0.009 + Math.random() * 0.008, dest, pan: 0.8, group: 'R', legato, slideFrom: opts.slideFrom, slideTime: opts.slideTime })
    if (!a && !b) return null
    return { stop: (at?: number) => { a?.stop(at); b?.stop(at) } }
  }
  return playPack(pk, { art, midi, string: opts.string, vel: velOf(gain), when: t, dest, legato, slideFrom: opts.slideFrom, slideTime: opts.slideTime })
}

export function playNote(midi: number, when = 0, gain = 0.8, dest?: AudioNode, opts: NoteOpts = {}): Handle {
  // mono (the pedal + wireless setup): two takes added together sound hollow, so one centred take
  if (opts.double && monoOut()) opts = { ...opts, double: false }
  const id = opts.sound ?? activeSound()
  const base = baseOf(id)
  const trim = id.startsWith('pack:') ? 1 : (BANK_TRIM[base] ?? 1)
  gain = gain * trim
  const bank = banks.get(base)
  const ctx = audio()
  const t = when || ctx.currentTime
  const isAcoustic = base === 'acoustic' || base === 'j45' || base === 'nylon'
  recordBackingNote(t, [midi], gain, opts.pm ? 0.16 : 0.65, dest === bus('me') ? 'guide' : 'backing')
  if (!opts.skipLiveHand) notifyLiveAudioNotes(t, [midi], { string: opts.string, source: 'guitar' })
  if (!opts.pm) {
    triggerGuitarMicroRealism(ctx, t, {
      midi,
      string: opts.string,
      gain,
      acoustic: isAcoustic,
      dest: dest ?? out(),
    })
  }
  const fromPack = packNote(id, midi, t, gain, dest, opts)
  if (fromPack) return fromPack
  if (bank) {
    const pmGroup = opts.pm ? bank.groups.pm : undefined
    const g = pmGroup ?? bank.groups.notes!
    const k = nearest(g, midi)
    const rate = Math.pow(2, (midi - k) / 12)
    if (opts.double) {
      // a double-tracked rhythm part: two takes, hard left and right, a few ms apart (one take: a tiny detune)
      const a = take(g, k)
      const b = take(g, k, a.i)
      const same = b.i === a.i
      const planL = prepareStringVoice({
        namespace: baseOf(id),
        group: 'L',
        string: opts.string,
        midi,
        when: t,
        gain: gain * 1.05,
        pm: opts.pm,
        tech: opts.tech,
        slideFrom: opts.slideFrom,
        slideTime: opts.slideTime,
        buf: a.s.buf,
        baseOffSec: a.s.off,
      })
      const tR = t + 0.009 + Math.random() * 0.008
      const planR = prepareStringVoice({
        namespace: baseOf(id),
        group: 'R',
        string: opts.string,
        midi,
        when: tR,
        gain: gain * 1.05,
        pm: opts.pm,
        tech: opts.tech,
        slideFrom: opts.slideFrom,
        slideTime: opts.slideTime,
        buf: b.s.buf,
        baseOffSec: b.s.off,
      })
      const hs = [
        playSample(a.s, rate, t, gain * 1.05, dest, -0.8, opts, planL, midi),
        playSample(b.s, rate * (same ? Math.pow(2, 7 / 1200) : 1), tR, gain * 1.05, dest, 0.8, opts, planR, midi),
      ]
      const h = { stop: (at?: number) => hs.forEach(x => x.stop(at)) }
      if (opts.pm && !pmGroup) h.stop(t + 0.13)
      return h
    }
    const chosen = take(g, k).s
    const plan = prepareStringVoice({
      namespace: baseOf(id),
      string: opts.string,
      midi,
      when: t,
      gain: gain * 1.3,
      pm: opts.pm,
      tech: opts.tech,
      slideFrom: opts.slideFrom,
      slideTime: opts.slideTime,
      buf: chosen.buf,
      baseOffSec: chosen.off,
    })
    const h = playSample(chosen, rate, t, gain * 1.3, dest, undefined, opts, plan, midi)
    if (opts.pm && !pmGroup) h.stop(t + 0.13)
    return h
  }
  if (baseOf(id) !== 'synth') void loadSound(id)
  const h = synthNote(midi, t, gain, dest, opts, true)
  if (opts.pm) h.stop(t + 0.12)
  return h
}

/** Root, fifth (and octave): the shape every rock and metal player calls a power chord. */
export function isPowerChord(midis: number[]) {
  const m = [...midis].sort((a, b) => a - b)
  return (m.length === 2 || m.length === 3) && m[1] - m[0] === 7 && (m.length === 2 || m[2] - m[0] === 12)
}

/** A major or minor chord (7ths count as their triad), and the bass note to play it from: for amp tones, which
 *  have whole chords recorded through the amp. Null for anything else (sus, dim, two notes …). */
export function chordKind(midis: number[]): { minor: boolean; bass: number } | null {
  const pcs = new Set(midis.map(m => ((m % 12) + 12) % 12))
  if (pcs.size < 3) return null
  const low = Math.min(...midis)
  // the root: the lowest note if it works, otherwise any note with a third and a fifth above it
  const cands = [low % 12, ...[...pcs].filter(p => p !== low % 12)]
  for (const r of cands) {
    const has = (i: number) => pcs.has((r + i) % 12)
    if (!has(7) || has(6) || has(8)) continue
    const maj = has(4), min = has(3)
    if (maj === min) continue
    // the root's bass note nearest the chord's lowest note, not above it
    let bass = low - (((low - r) % 12) + 12) % 12
    if (low - bass > 7) bass += 12
    return { minor: min, bass }
  }
  return null
}

/** Strum notes (low to high for a downstroke). Amp tones play power chords and major / minor chords as recorded chords. */
export function strum(midis: number[], when = 0, opts: { up?: boolean; spread?: number; gain?: number; dest?: AudioNode; sound?: SoundId; pm?: boolean; double?: boolean } = {}): Handle {
  if (opts.double && monoOut()) opts = { ...opts, double: false }
  const ctx = audio()
  const t0 = when || ctx.currentTime + 0.01
  const id = opts.sound ?? activeSound()
  const base = baseOf(id)
  const trim = id.startsWith('pack:') ? 1 : (BANK_TRIM[base] ?? 1)
  const bank = banks.get(base)
  const gain = (opts.gain ?? 0.7) * (opts.up ? 0.75 : 1) * trim
  const isAcoustic = base === 'acoustic' || base === 'j45' || base === 'nylon'
  const role = opts.dest === bus('me') ? 'guide' : 'backing'
  recordBackingNote(t0, midis, gain, opts.pm ? 0.16 : 0.65, role)
  notifyLiveAudioNotes(t0, midis, { source: 'chord' })
  if (isAcoustic && !opts.pm && !opts.up && midis.length >= 3) {
    triggerGuitarMicroRealism(ctx, t0, {
      midi: midis[0],
      gain,
      acoustic: true,
      isDownStrum: true,
      dest: opts.dest ?? out(),
    })
  }
  // a pack with whole recorded chords (an amp tone re-amped from DI chords): play the real chord when it has this one
  const pk = packFor(id)
  if (pk && packLoaded(pk) && !opts.pm) {
    const vel = velOf(gain)
    if (opts.double) {
      const a = playPackChord(pk, midis, { up: opts.up, vel, when: t0, dest: opts.dest, pan: -0.85 })
      const b = a && playPackChord(pk, midis, { up: opts.up, vel: Math.max(1, vel - 6), when: t0 + 0.009 + Math.random() * 0.008, dest: opts.dest, pan: 0.85 })
      if (a) return { stop: (at?: number) => { a.stop(at); b?.stop(at) } }
    } else {
      const a = playPackChord(pk, midis, { up: opts.up, vel, when: t0, dest: opts.dest })
      if (a) return a
    }
  }
  if (bank && isPowerChord(midis)) {
    const g = opts.pm ? bank.groups.powerpm : bank.groups.power
    if (g) {
      const root = Math.min(...midis)
      const k = nearest(g, root)
      const rate = Math.pow(2, (root - k) / 12)
      if (opts.double) {
        const a = take(g, k)
        const b = take(g, k, a.i)
        const same = b.i === a.i
        const hs = [playSample(a.s, rate, t0, gain * 1.15, opts.dest, -0.85),
          playSample(b.s, rate * (same ? Math.pow(2, 7 / 1200) : 1), t0 + 0.008 + Math.random() * 0.01, gain * 1.15, opts.dest, 0.85)]
        return { stop: (at?: number) => hs.forEach(x => x.stop(at)) }
      }
      return playSample(take(g, k).s, rate, t0, gain * 1.45, opts.dest)
    }
  }
  // full chords through an amp: a recorded chord (the amp distorts the strings together, like a real one)
  const ck = bank && !opts.pm ? chordKind(midis) : null
  const cg = ck ? bank!.groups[ck.minor ? 'min' : 'maj'] : undefined
  if (ck && cg) {
    const k = nearest(cg, ck.bass)
    if (Math.abs(k - ck.bass) <= 3) {
      const rate = Math.pow(2, (ck.bass - k) / 12)
      if (opts.double) {
        const a = take(cg, k)
        const hs = [playSample(a.s, rate, t0, gain * 1.1, opts.dest, -0.85),
          playSample(a.s, rate * Math.pow(2, 7 / 1200), t0 + 0.009 + Math.random() * 0.008, gain * 1.1, opts.dest, 0.85)]
        return { stop: (at?: number) => hs.forEach(x => x.stop(at)) }
      }
      return playSample(take(cg, k).s, rate, t0, gain * 1.4, opts.dest)
    }
  }
  // an amp squashes six strings into roughly the level of one, so big chords don't blast
  const amp = soundInfo(id).amp ? Math.min(1, 1.7 / Math.sqrt(Math.max(1, midis.length))) : 1
  // a real hand (engine/strumLogic.ts): the pick's speed from how hard, accelerating across the strings, the first strings
  // loudest, and every strum a little different; an explicit spread sets the speed (fast chucks, slow rakes)
  const vel = velOf(gain * amp)
  const notes = strumNotes(midis, { up: opts.up, vel, speed: opts.spread !== undefined ? opts.spread * Math.max(1, midis.length - 1) : undefined })
    .map(x => playNote(x.midi, t0 + x.offset, (opts.gain ?? 0.7) * (opts.up ? 0.75 : 1) * amp * (x.vel / vel), opts.dest, { sound: id, pm: opts.pm, double: opts.double, string: x.string, skipLiveHand: true }))
  // Step 5: Subtle sympathetic open-string resonance on acoustic/nylon chords
  if (isAcoustic && !opts.pm && midis.length >= 3) {
    const symp = sympatheticOpenStrings(midis).slice(0, 2)
    for (const s of symp) {
      notes.push(playNote(s.midi, t0 + 0.028, s.gain, opts.dest, { sound: id, string: s.string, skipLiveHand: true }))
    }
  }
  return { stop: (at?: number) => notes.forEach(n => n.stop(at)) }
}

/** Electric bass (recorded), for Jam's bass lines: one of the owner's Studio Bass packs when it's on the phone (the bass
 *  line's style picks which: reggae the Sixties, bluegrass the upright …), else the built-in bass bank. */
export function playBass(midi: number, when: number, gain: number, dest?: AudioNode, kind?: BassKind): Handle {
  const t = when || audio().currentTime
  recordBackingNote(t, [midi], gain, 0.55, 'backing')
  notifyLiveAudioNotes(t, [midi], { source: 'bass' })
  const pk = bassPackFor(kind)
  if (pk) {
    if (packLoaded(pk)) {
      const h = playPack(pk, { art: 'sustain', midi, vel: velOf(gain * 0.95), when: t, dest: dest ?? route('any', 'bass') })
      if (h) return h
    } else void loadPrivatePack(pk)
  }
  const bank = banks.get('bass')
  if (bank) {
    const g = bank.groups.notes!
    const k = nearest(g, midi)
    return playSample(take(g, k).s, Math.pow(2, (midi - k) / 12), t, gain * 1.3, dest ?? route('any', 'bass'))
  }
  void loadBank('bass')
  return synthNote(midi, t, gain * 0.9, dest ?? route('any', 'bass'))
}

/** A note from any bank (the beat maker's instruments: 'gm/piano', 'gm/strings' …). `release` is how long it takes
 *  to fade when stopped (pads and strings fade slowly). Until the bank loads, the plucked synth stands in. */
export function playFromBank(id: string, midi: number, when: number, gain: number, dest?: AudioNode, release = 0.08): Handle {
  const bank = banks.get(id)
  const ctx = audio()
  const t = Math.max(when || ctx.currentTime, ctx.currentTime)
  recordBackingNote(t, [midi], gain, 0.55, 'backing')
  notifyLiveAudioNotes(t, [midi], { source: 'keys' })
  const to = dest ?? route('any', 'keys')
  if (!bank?.groups.notes) { void loadBank(id); return synthNote(midi, t, gain * 0.7, to) }
  const g = bank.groups.notes
  const k = nearest(g, midi)
  const s = take(g, k).s
  const rate = Math.pow(2, (midi - k) / 12)
  const wh = playWorkletVoice({
    ctx,
    key: s.key,
    buf: s.buf,
    dest: to,
    when: t,
    offsetSec: s.off,
    rate,
    gain,
    releaseSec: release,
  })
  if (wh) return { stop: (at?: number) => wh.stop(at, false, release / 3) }
  const src = ctx.createBufferSource()
  src.buffer = s.buf
  src.playbackRate.value = rate
  const v = ctx.createGain()
  v.gain.value = gain
  src.connect(v).connect(to)
  src.start(t, s.off)
  return { stop: (at?: number) => { const e = Math.max(at ?? ctx.currentTime, t); try { v.gain.setTargetAtTime(0, e, release / 3); src.stop(e + release * 2 + 0.05) } catch { /* noop */ } } }
}

/** Warm up for a set of notes so the first strum doesn't stutter (and start loading the sound). */
export function preload(midis: number[], sound?: SoundId) {
  const id = sound ?? activeSound()
  if (baseOf(id) !== 'synth') void loadSound(id)
  if (!banks.has(baseOf(id))) for (const m of midis) bufferFor(m)
}

let deadNoise: AudioBuffer | null = null
/** Short percussive muted-string "chuck" (dead note x in tabs). */
export function playDeadNote(when = 0, gain = 0.55, dest?: AudioNode, strings = 1) {
  try {
    const ctx = audio()
    const t = Math.max(when || ctx.currentTime, ctx.currentTime)
    if (!deadNoise || deadNoise.sampleRate !== ctx.sampleRate) {
      const len = Math.floor(ctx.sampleRate * 0.09)
      deadNoise = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = deadNoise.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.018))
    }
    const to = dest ?? out()
    const src = ctx.createBufferSource()
    src.buffer = deadNoise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = strings >= 3 ? 1150 : 1650
    bp.Q.value = strings >= 3 ? 1.1 : 1.8
    const g = ctx.createGain()
    const peak = Math.min(1, gain * (strings >= 3 ? 0.55 : 0.38))
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, t + (strings >= 3 ? 0.055 : 0.036))
    src.connect(bp).connect(g).connect(to)
    src.start(t)
    src.stop(t + 0.085)
  } catch { /* headless */ }
}
