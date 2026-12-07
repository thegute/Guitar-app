// Bridge between KGuitar JS and the Android native floating overlay bubble (OverlayPlugin + OverlayService WebView).
// Also houses pure chord-trail & scale-suggestion helpers for the Songsterr / YouTube floating HUD.
import { Capacitor, registerPlugin } from '@capacitor/core'
import { SHARPS, FLATS, keyPrefersFlats, pc } from '../theory/notes'

export interface KGOverlayPlugin {
  canDrawOverlays(): Promise<{ granted: boolean; running: boolean }>
  requestOverlayPermission(): Promise<{ granted: boolean }>
  startOverlay(opts?: { expanded?: boolean; tab?: string }): Promise<{ ok: boolean; running?: boolean; needsPermission?: boolean }>
  addBubble(opts?: { tab?: string }): Promise<{ ok: boolean; count?: number; needsPermission?: boolean }>
  stopOverlay(): Promise<{ ok: boolean; running: boolean }>
  isRunning(): Promise<{ running: boolean; count?: number }>
  updateChord(opts: { text: string }): Promise<void>
  consumeRoute(): Promise<{ route: string }>
}

const KGOverlay = registerPlugin<KGOverlayPlugin>('KGOverlay')

export interface NativeOverlayJsBridge {
  /** the trained tab reader on the phone's own cores */
  hasTabCrnn?(): boolean
  runTabCrnn?(id: number, stripB64: string, width: number): void
  /** flow control: this snapshot is done, send the next */
  frameDone?(): void
  /** Google's reader on/off */
  setMlKit?(on: boolean): void
  collapse(): void
  expand(): void
  close(): void
  setGhost(on: boolean): void
  setOpacity(alpha: number): void
  setChord(text: string): void
  setTab?(tab: string): void
  setFocusable(focusable: boolean): void
  addBubble?(tab: string): void
  openMain(route: string): void
  startInternalAudio?(): void
  stopInternalAudio?(): void
  hasInternalAudio?(): boolean
  startTabVision?(): void
  stopTabVision?(): void
  hasTabVision?(): boolean
  openAimBox?(): void
  clearAimBox?(): void
  toggleMediaPlayPause?(): void
}

declare global {
  interface Window {
    KGOverlayBridge?: NativeOverlayJsBridge
    __kgInternalAudioPcm?: (b64: string, sampleRate: number) => void
    __kgInternalAudioState?: (active: boolean, msg: string) => void
    __kgInternalAudioSilent?: () => void
    __kgScreenTabFrame?: (
      b64Jpeg: string,
      w: number,
      h: number,
      hasAimBox: boolean,
      mlDigitsJson?: string,
      /** `[[x0,y0,x1,y1],…]`: KGuitar's own windows, painted out of this snapshot */
      masksJson?: string,
      /** when the snapshot was taken (ms, Date.now() clock) */
      captureMs?: number,
      /** snapshot number (Google's reader's digits for it come later with the same number) */
      seq?: number,
      /** Google's reader is working on this snapshot: its digits will follow via __kgScreenTabDigits */
      digitsPending?: boolean,
    ) => void
    __kgScreenTabDigits?: (seq: number, mlDigitsJson: string) => void
    /** the screen is exactly the same as the last snapshot (ms when checked) */
    __kgScreenTabSame?: (captureMs: number) => void
    /** a KGuitar window couldn't be moved off the locked Aim Box (no room) */
    __kgAimCovered?: (covered: boolean) => void
    /** the native trained reader's answer for request `id` */
    __kgCrnnResult?: (id: number, res: { ok: boolean; error?: string; ms?: number; T?: number } & Record<string, unknown>) => void
    __kgTabVisionState?: (active: boolean, msg: string) => void
    __kgAimBoxState?: (active: boolean, rectLabel: string) => void
  }
}

export function isOverlayMode(): boolean {
  if (typeof location === 'undefined') return false
  return new URLSearchParams(location.search).get('overlay') === '1'
}

export function overlayInitialTab(): string {
  if (typeof location === 'undefined') return 'neck'
  return new URLSearchParams(location.search).get('tab') || 'neck'
}

export function overlayWindowId(): string {
  if (typeof location === 'undefined') return 'w1'
  return new URLSearchParams(location.search).get('wid') || 'w1'
}

export function isNativeOverlayWebView(): boolean {
  return typeof window !== 'undefined' && !!window.KGOverlayBridge
}

export function isAndroidApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export function nativeBridge(): NativeOverlayJsBridge | null {
  return typeof window !== 'undefined' ? (window.KGOverlayBridge ?? null) : null
}

export async function overlayStatus(): Promise<{ supported: boolean; granted: boolean; running: boolean }> {
  if (!isAndroidApp()) return { supported: false, granted: false, running: false }
  try {
    const r = await KGOverlay.canDrawOverlays()
    return { supported: true, granted: !!r.granted, running: !!r.running }
  } catch {
    return { supported: false, granted: false, running: false }
  }
}

export async function toggleSystemOverlay(): Promise<{ ok: boolean; running: boolean; needsPermission?: boolean; message?: string }> {
  if (!isAndroidApp()) {
    return {
      ok: false,
      running: false,
      message: 'Floating over other apps (Songsterr, YouTube, Spotify) runs in the Android app. On web, open ?overlay=1 to preview the HUD.',
    }
  }
  try {
    const st = await KGOverlay.canDrawOverlays()
    if (st.running) {
      await KGOverlay.stopOverlay()
      return { ok: true, running: false, message: 'Floating bubbles turned off.' }
    }
    if (!st.granted) {
      await KGOverlay.requestOverlayPermission()
      return {
        ok: false,
        running: false,
        needsPermission: true,
        message: 'Allow "Appear on top" for KGuitar in the settings screen that just opened, then tap Float over apps again.',
      }
    }
    const r = await KGOverlay.startOverlay({ expanded: true, tab: 'neck' })
    return {
      ok: !!r.ok,
      running: !!r.running,
      needsPermission: r.needsPermission,
      message: r.ok ? 'KGuitar Bubble is live! Switch to Songsterr, YouTube or Spotify — tap + to open multiple bubbles.' : 'Could not start overlay.',
    }
  } catch {
    return { ok: false, running: false, message: 'Could not start the Android overlay.' }
  }
}

export async function addSystemBubble(tab = ''): Promise<boolean> {
  const b = nativeBridge()
  if (b?.addBubble) {
    try { b.addBubble(tab); return true } catch { return false }
  }
  if (isAndroidApp()) {
    try {
      const r = await KGOverlay.addBubble({ tab })
      return !!r.ok
    } catch { return false }
  }
  if (typeof window !== 'undefined') {
    window.open(`/?overlay=1&tab=${encodeURIComponent(tab || 'hand')}`, '_blank')
    return true
  }
  return false
}

export async function consumeOverlayRoute(): Promise<string> {
  if (!isAndroidApp()) return ''
  try {
    const r = await KGOverlay.consumeRoute()
    return r?.route || ''
  } catch {
    return ''
  }
}

export function pushOverlayChordLabel(text: string) {
  const b = nativeBridge()
  if (b) {
    try { b.setChord(text) } catch { /* noop */ }
    return
  }
  if (isAndroidApp()) {
    void KGOverlay.updateChord({ text }).catch(() => {})
  }
}

// ───────────── Live Multi-Bubble Sync (all open overlay bubbles share chord/key/trail/capo live!) ─────────────

export interface SharedOverlayState {
  root: string
  qual: string
  keyRoot: string
  keyMinor: boolean
  capo: number
  bpm: number
  trail: TrailChord[]
  fromWid: string
  at: number
}

const SYNC_STORAGE_KEY = 'kg:overlayLiveState'
const SYNC_CHANNEL = 'kg-overlay-sync'

export function loadSharedOverlayState(): SharedOverlayState | null {
  try {
    const raw = localStorage.getItem(SYNC_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as SharedOverlayState
    if (parsed && typeof parsed.root === 'string' && typeof parsed.keyRoot === 'string') return parsed
  } catch { /* ignore */ }
  return null
}

export function broadcastOverlayState(state: SharedOverlayState) {
  try { localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(state)) } catch { /* full */ }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL)
      ch.postMessage(state)
      ch.close()
    }
  } catch { /* unsupported */ }
}

export function subscribeOverlayState(myWid: string, onUpdate: (s: SharedOverlayState) => void): () => void {
  const handle = (s: SharedOverlayState | null) => {
    if (!s || s.fromWid === myWid) return
    onUpdate(s)
  }
  let ch: BroadcastChannel | null = null
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(SYNC_CHANNEL)
      ch.onmessage = e => handle(e.data as SharedOverlayState)
    }
  } catch { ch = null }
  const onStorage = (e: StorageEvent) => {
    if (e.key !== SYNC_STORAGE_KEY || !e.newValue) return
    try { handle(JSON.parse(e.newValue) as SharedOverlayState) } catch { /* ignore */ }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener('storage', onStorage)
    try { ch?.close() } catch { /* noop */ }
  }
}

// ───────────── Pure Chord-Trail & Best-Scale Helpers (unit-tested) ─────────────

export interface TrailChord {
  symbol: string
  root: string
  minor: boolean
  at: number
}

/** Append a newly detected chord to the live trail, avoiding back-to-back duplicates and capping at maxLen. */
export function appendChordTrail(trail: TrailChord[], symbol: string, root: string, minor: boolean, maxLen = 8, now = Date.now()): TrailChord[] {
  const clean = symbol.trim()
  if (!clean) return trail
  const last = trail[trail.length - 1]
  if (last && last.symbol === clean) return trail
  return [...trail, { symbol: clean, root, minor, at: now }].slice(-maxLen)
}

/** Suggest the most musical soloing scale label for a detected key & chord. */
export function guessBestScale(keyRoot: string, keyMinor: boolean, activeChord?: string): string {
  const flats = keyPrefersFlats(keyRoot, keyMinor)
  const names = flats ? FLATS : SHARPS
  const kPc = pc(keyRoot)
  if (keyMinor) {
    const relMaj = names[(kPc + 3) % 12]
    return `${keyRoot} minor pentatonic / ${keyRoot} natural minor (${relMaj} maj)`
  }
  const relMin = names[(kPc + 9) % 12]
  if (activeChord && /7$/.test(activeChord) && !/maj7|m7/i.test(activeChord)) {
    return `${keyRoot} Mixolydian / ${keyRoot} major & minor blues`
  }
  return `${keyRoot} major pentatonic / ${relMin} minor pentatonic`
}

/** Format a live chord trail into a clean progression string for KGuitar Jam. */
export function formatTrailForJam(trail: TrailChord[]): string[] {
  if (!trail.length) return []
  return trail.slice(-8).map(t => t.symbol)
}

/** Decode Base64 little-endian Int16 PCM chunk from Android AudioPlaybackCapture into normalized Float32 samples. */
export function decodeInt16PcmBase64(b64: string): Float32Array {
  const bin = atob(b64)
  const samples = Math.floor(bin.length / 2)
  const out = new Float32Array(samples)
  for (let i = 0; i < samples; i++) {
    const lo = bin.charCodeAt(i * 2)
    const hi = bin.charCodeAt(i * 2 + 1)
    let v = (hi << 8) | lo
    if (v >= 0x8000) v -= 0x10000
    out[i] = v / 32768
  }
  return out
}

/** Fast in-place radix-2 Cooley-Tukey FFT returning dB magnitude bins (matching WebAudio AnalyserNode scale). */
export function computeDbSpectrum(timeSamples: Float32Array, fftSize = 2048): Float32Array {
  const n = fftSize
  const re = new Float32Array(n)
  const im = new Float32Array(n)
  const copyLen = Math.min(n, timeSamples.length)
  for (let i = 0; i < copyLen; i++) {
    const win = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (copyLen - 1)))
    re[i] = timeSamples[i] * win
  }
  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr
    }
  }
  // Butterfly stages
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    const wRe = Math.cos(ang)
    const wIm = Math.sin(ang)
    const half = len >> 1
    for (let i = 0; i < n; i += len) {
      let curRe = 1
      let curIm = 0
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j]
        const uIm = im[i + j]
        const vRe = re[i + j + half] * curRe - im[i + j + half] * curIm
        const vIm = re[i + j + half] * curIm + im[i + j + half] * curRe
        re[i + j] = uRe + vRe
        im[i + j] = uIm + vIm
        re[i + j + half] = uRe - vRe
        im[i + j + half] = uIm - vIm
        const nextRe = curRe * wRe - curIm * wIm
        curIm = curRe * wIm + curIm * wRe
        curRe = nextRe
      }
    }
  }
  const bins = n >> 1
  const out = new Float32Array(bins)
  const scale = 2 / n
  for (let i = 0; i < bins; i++) {
    const mag = Math.hypot(re[i], im[i]) * scale
    out[i] = mag > 1e-7 ? 20 * Math.log10(mag) : -140
  }
  return out
}

