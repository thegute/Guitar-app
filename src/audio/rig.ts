// Audio setups: how KGuitar's sound gets to your ears, and whether it plays your guitar back.
//   pedal      the Pocket Master over USB with the Spark NEO wireless in its 1/4" output. That plug is mono (it only
//              takes the LEFT channel), so everything KGuitar plays is folded to mono (the same on both sides) and the
//              double-tracked amp guitars play one centred take. Your guitar is never played back: the pedal already
//              sends it to your ears with no delay. Switched on by itself when the pedal is plugged in.
//   stereo     everything else (phone speaker, headphones, the pedal with wired stereo headphones): stereo, no playback
//              of your guitar.
//   interface  a computer audio interface with no headphone mix of its own: stereo, and your guitar played back through
//              KGuitar ("software monitoring", a small delay) when you switch it on.
// Each setup keeps its own timing correction (gear.ts): the wireless adds a little delay to everything you hear.
// Mono (owner 2026-12-07: "a generic name, so others can use it too"): one switch, kept until you change it, for any plug
// that only hears one side (a wireless headset's transmitter like the Spark NEO in a headphone jack, a mono cable, one
// earbud). It works like the pedal setup: everything folded to mono, no playback of your guitar, its own timing.
// Amps with USB (Hotone Pulze Mini): stereo through their speaker or headphones, or the mono switch; the guitar is never
// played back (the amp already lets you hear it).
import { useSyncExternalStore } from 'react'

export type RigId = 'pedal' | 'stereo' | 'interface'
interface Saved {
  /** "Hear my guitar through KGuitar" with an interface (never with the phone mic or the pedal) */
  monitor: boolean
  monitorVol: number
  /** labels of inputs you told KGuitar are your pedal (when Android names it something generic like "USB audio") */
  pedals: string[]
  /** labels of inputs you told KGuitar are a USB amp (stereo; the Spark NEO choice applies) */
  amps: string[]
  /** mono: everything the same on both sides (a one-side plug such as a wireless headset's transmitter) */
  mono: boolean
}
const KEY = 'kg:rig'
const DEF: Saved = { monitor: false, monitorVol: 0.8, pedals: [], amps: [], mono: false }
const listeners = new Set<() => void>()
let version = 0
let saved: Saved | null = null
/** the pedal's input as the phone lists it, when it's plugged in (Android sends all sound out to it then too) */
let pedalDev: string | null = null
/** the input that's open now is a USB pedal / interface (not the mic) */
let inputExternal = false
/** "Using wired headphones? Switch to stereo": lasts until the pedal is unplugged or the app is closed */
let stereoWithPedal = false

function load(): Saved {
  if (saved) return saved
  try { saved = { ...DEF, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>) } } catch { saved = { ...DEF } }
  return saved
}
function changed() { version++; listeners.forEach(f => f()) }
function save(p: Partial<Saved>) {
  saved = { ...load(), ...p }
  try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { /* storage unavailable */ }
  changed()
}

const PEDAL = /pocket ?master|sonicake|\bqme\b/i
const AMP = /pulze|hotone/i
/** Is this input a USB amp (Pulze Mini) rather than the pedal + wireless? */
export function isAmp(label: string | undefined, external = true): boolean {
  if (!label || !external) return false
  return AMP.test(label) || load().amps.includes(label)
}
/** Is this input the pedal or a USB amp (by its name, or because you said so)? */
export function isPedal(label: string | undefined, external = true): boolean {
  if (!label || !external) return false
  return PEDAL.test(label) || load().pedals.includes(label) || isAmp(label, external)
}
/** Known by its name (not one you marked). */
export const knownByName = (label: string) => PEDAL.test(label) || AMP.test(label)
/** What to call the box that's plugged in. */
export function boxName(label: string | null = pedalDev): string {
  if (!label) return 'your pedal'
  if (/pulze/i.test(label)) return 'Pulze Mini'
  if (AMP.test(label)) return 'Hotone amp'
  if (PEDAL.test(label)) return 'Pocket Master'
  return isAmp(label) ? 'your amp' : 'your pedal'
}

/** Tell the setups what's plugged in: the phone's list of inputs (input.ts, when an input opens and when devices change). */
export function noteDevices(devs: { label: string; external: boolean }[]) {
  const p = devs.find(d => isPedal(d.label, d.external))?.label ?? null
  if (p === pedalDev) return
  if (!p) stereoWithPedal = false
  else if (!pedalDev) justSwitched = Date.now()
  pedalDev = p
  changed()
}
/** The input that's open now (or none). */
export function noteInput(inp: { external: boolean } | null) {
  const e = !!inp?.external
  if (e !== inputExternal) { inputExternal = e; changed() }
}
/** when the pedal setup last switched on by itself (for the "Pocket Master: mono" notice) */
let justSwitched = 0
export const switchedAt = () => justSwitched
/** the pedal's name, when it's plugged in */
export const pedalPlugged = () => pedalDev

/** The setup in use now. */
export function rig(): RigId {
  if (pedalDev && isAmp(pedalDev)) return load().mono ? 'pedal' : 'stereo'
  if (pedalDev && !stereoWithPedal) return 'pedal'
  if (!pedalDev && load().mono) return 'pedal'
  if (inputExternal && load().monitor) return 'interface'
  return 'stereo'
}
/** Everything KGuitar plays folded to mono? */
export const monoOut = () => rig() === 'pedal'
/** Play your guitar back through KGuitar? Only with an interface, never the mic (it would howl) or the pedal (an echo). */
export const monitoring = () => rig() === 'interface'
export const monitorVol = () => load().monitorVol

export function setStereoWithPedal(on: boolean) { stereoWithPedal = on; changed() }
export const stereoOverride = () => stereoWithPedal
export function setMonitor(on: boolean, vol?: number) { save({ monitor: on, ...(vol !== undefined ? { monitorVol: Math.max(0, Math.min(2.5, vol)) } : {}) }) }
export function setMonitorVol(vol: number) { save({ monitorVol: Math.max(0, Math.min(2.5, vol)) }) }
/** A USB amp is plugged in (the Spark NEO choice applies)? */
export const ampPlugged = () => !!pedalDev && isAmp(pedalDev)
/** Mono for a one-side plug (a wireless headset's transmitter, a mono cable), kept until you change it. */
export function setMono(on: boolean) { save({ mono: on }) }
export const monoChoice = () => load().mono
/** "This is my pedal + wireless" (or, with amp, "my USB amp") for an input with a generic name; false forgets it. */
export function markPedal(label: string, on: boolean, amp = false) {
  const p = load().pedals.filter(x => x !== label), a = load().amps.filter(x => x !== label)
  save({ pedals: on && !amp ? [...p, label] : p, amps: on && amp ? [...a, label] : a })
  if (on) { stereoWithPedal = false; pedalDev = label } else if (pedalDev === label) pedalDev = null
  changed()
}

export function onRig(f: () => void) { listeners.add(f); return () => { listeners.delete(f) } }
export function useRig(): RigId {
  useSyncExternalStore(onRig, () => version)
  return rig()
}

/** Short words for the chip: what the setup does. */
export function rigLabel(r: RigId = rig()): string {
  if (r === 'pedal') return ampPlugged() ? `${boxName()} · mono` : pedalDev ? 'Pedal + wireless · mono' : 'Mono'
  return r === 'interface' ? 'Interface · hearing your guitar' : ampPlugged() ? `${boxName()} · stereo` : 'Stereo'
}
