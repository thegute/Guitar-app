// Fast pads (from Liquid Looper, 2026-12-07; owner chose "the middle way"): on the phone, a pad you tap can play straight
// through Android (FastPadsPlugin.java), skipping the web view's sound buffer, which can make finger drumming feel late.
// That path is outside KGuitar's mixer, so it's used only when nothing needs the pad inside the mix: no effect on the
// effects pad, no recording of KGuitar's own sound (bounce, resample, save), and only for one-shot pads without their
// own mix strip. Off until you switch it on (Settings → Sound, after the speed test shows it's quicker on your phone).
import { Capacitor, registerPlugin } from '@capacitor/core'
import { encodeWav, tapsRunning } from '../audio/tap'
import { monoOut } from '../audio/rig'

interface FastPadsPlugin {
  available(): Promise<{ ok: boolean }>
  load(o: { key: string; wav: string }): Promise<{ ok: boolean }>
  ready(o: { key: string }): Promise<{ ok: boolean }>
  play(o: { key: string; vol: number; rate: number; pan: number }): Promise<{ stream: number }>
  stop(o: { stream: number }): Promise<void>
  unloadAll(): Promise<void>
}
const Native = registerPlugin<FastPadsPlugin>('FastPads')

const KEY = 'kg:fastPads'
export const fastPadsPossible = () => Capacitor.isNativePlatform()
export function fastPadsOn(): boolean { try { return localStorage.getItem(KEY) === 'true' } catch { return false } }
export function setFastPads(on: boolean) { try { localStorage.setItem(KEY, on ? 'true' : 'false') } catch { /* private */ } }

/** Something in the app needs the pad inside KGuitar's mix right now (effects, recording KGuitar's own sound). */
let busyCheck: () => boolean = () => false
export function setFastPadsBusy(f: () => boolean) { busyCheck = f }

/** Pure: may this tap go the fast way? */
export function fastAllowed(o: { on: boolean; native: boolean; effectOn: boolean; recordingMix: boolean; oneshot: boolean; ownStrip: boolean }): boolean {
  return o.on && o.native && !o.effectOn && !o.recordingMix && o.oneshot && !o.ownStrip
}

const keys = new WeakMap<AudioBuffer, Map<string, string>>()
const state = new Map<string, 'loading' | 'ready' | 'failed'>()
let n = 0

function b64(blob: Blob): Promise<string> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] ?? ''); r.onerror = rej; r.readAsDataURL(blob) })
}

/** The sound's key on the native side, loading it the first time (returns null until Android has it ready). */
function keyFor(buf: AudioBuffer, start: number, end: number, reverse: boolean): string | null {
  // mono setup (a one-side plug): the sound is folded to one channel, like everything else KGuitar plays
  const mono = monoOut()
  const span = `${start.toFixed(4)}:${end.toFixed(4)}:${reverse ? 1 : 0}:${mono ? 1 : 0}`
  let m = keys.get(buf)
  if (!m) { m = new Map(); keys.set(buf, m) }
  let key = m.get(span)
  if (!key) {
    key = `p${++n}`
    m.set(span, key)
    const k = key
    state.set(k, 'loading')
    const a = Math.max(0, Math.floor(start * buf.sampleRate)), e = Math.min(buf.length, Math.ceil(end * buf.sampleRate))
    let chs = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, c) => { const x = buf.getChannelData(c).slice(a, e); if (reverse) x.reverse(); return x })
    if (mono && chs.length > 1) chs = [chs[0].map((v, i) => (v + chs[1][i]) * 0.5)]
    void b64(encodeWav(chs, buf.sampleRate)).then(wav => Native.load({ key: k, wav })).then(async r => {
      if (!r.ok) { state.set(k, 'failed'); return }
      for (let i = 0; i < 40; i++) { if ((await Native.ready({ key: k })).ok) { state.set(k, 'ready'); return } await new Promise(res => setTimeout(res, 50)) }
      state.set(k, 'failed')
    }).catch(() => state.set(k, 'failed'))
    return null
  }
  return state.get(key) === 'ready' ? key : null
}

/** Try to play a pad the fast way. True = it's playing (don't play it again the normal way). */
export function fastHit(o: { buf: AudioBuffer; start: number; end: number; reverse?: boolean; vol: number; rate: number; pan?: number; oneshot: boolean; ownStrip: boolean; effectOn: boolean }): { stop: () => void } | null {
  if (!fastAllowed({ on: fastPadsOn(), native: fastPadsPossible(), effectOn: o.effectOn || busyCheck(), recordingMix: tapsRunning(), oneshot: o.oneshot, ownStrip: o.ownStrip })) return null
  const key = keyFor(o.buf, o.start, o.end, !!o.reverse)
  if (!key) return null
  let stream = 0, stopped = false
  void Native.play({ key, vol: Math.max(0, Math.min(1, o.vol)), rate: o.rate, pan: o.pan ?? 0 }).then(r => { stream = r.stream; if (stopped && stream) void Native.stop({ stream }) })
  return { stop: () => { stopped = true; if (stream) void Native.stop({ stream }) } }
}

/** For the speed test: get a buffer ready on the Android side. */
export async function fastPrepare(buf: AudioBuffer): Promise<boolean> {
  let key = keyFor(buf, 0, buf.duration, false)
  for (let i = 0; !key && i < 60; i++) { await new Promise(r => setTimeout(r, 50)); key = keyFor(buf, 0, buf.duration, false) }
  return !!key
}
/** For the speed test: play a prepared buffer the fast way, now. */
export function fastPlayNow(buf: AudioBuffer) {
  const key = keyFor(buf, 0, buf.duration, false)
  if (key) void Native.play({ key, vol: 1, rate: 1, pan: 0 })
}
export async function fastPadsAvailable(): Promise<boolean> {
  if (!fastPadsPossible()) return false
  try { return (await Native.available()).ok } catch { return false }
}

/** Pure (speed test): seconds from `from` to the first click heard in x (x starts at time 0), or null. */
export function heardAfter(x: Float32Array, sr: number, from: number, to: number): number | null {
  const a = Math.max(0, Math.floor(from * sr)), b = Math.min(x.length, Math.floor(to * sr))
  // the room's noise just before: the click must stand well above it
  let noise = 0
  for (let i = Math.max(0, a - Math.round(sr * 0.05)); i < a; i++) noise = Math.max(noise, Math.abs(x[i]))
  const th = Math.max(0.02, noise * 4)
  for (let i = a; i < b; i++) if (Math.abs(x[i]) > th) return i / sr - from
  return null
}

/** Pure: the middle of a list (the speed test's answer, so one odd click doesn't count). */
export function median(v: number[]): number | null {
  if (!v.length) return null
  const s = [...v].sort((p, q) => p - q)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}
