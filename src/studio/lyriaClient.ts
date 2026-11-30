// Google Lyria client for KGuitar AI Song Creator:
// 1. Lyria RealTime (lyria-realtime-exp) via WebSocket — works on a FREE Google AI Studio (Gemini) API key!
//    Streams 48 kHz 16-bit stereo PCM instrumental music controlled live by weighted prompts, BPM, key, density & brightness.
// 2. Lyria 3.5 (lyria-3.5) via Gemini Interactions REST API — optional paid BYO Gemini API key (~$0.08/full vocal song).
// 3. Blueprint Prompt builder for 1-tap free Gemini App / Flow Music Lyria 3.5 workflow + MP3 import.
import { audio, masterInput } from '../audio/engine'
import { aiSettings, saveAiSettings } from '../assistant/providers'

export interface WeightedPrompt {
  text: string
  weight: number
}

export interface LyriaLiveConfig {
  bpm: number
  key: string
  minor: boolean
  density: number      // 0..1
  brightness: number   // 0..1
  guidance: number     // 0..6 (default 4.0)
  /** less bass / less drums / only bass and drums (Lyria RealTime config; added for the Backing track window) */
  muteBass?: boolean
  muteDrums?: boolean
  onlyBassAndDrums?: boolean
}

export function getGeminiApiKey(): string {
  return aiSettings().keys.gemini?.trim() ?? ''
}

export function saveGeminiApiKey(key: string) {
  const cur = aiSettings()
  const trimmed = key.trim()
  const nextKeys = { ...cur.keys }
  if (trimmed) nextKeys.gemini = trimmed
  else delete nextKeys.gemini
  saveAiSettings({
    ...cur,
    keys: nextKeys,
    provider: trimmed ? (cur.provider ?? 'gemini') : (cur.provider === 'gemini' ? null : cur.provider),
  })
}

const SCALE_ENUM_MAP: Record<string, string> = {
  'C:maj': 'C_MAJOR_A_MINOR', 'A:min': 'C_MAJOR_A_MINOR',
  'Db:maj': 'D_FLAT_MAJOR_B_FLAT_MINOR', 'C#:maj': 'D_FLAT_MAJOR_B_FLAT_MINOR', 'Bb:min': 'D_FLAT_MAJOR_B_FLAT_MINOR', 'A#:min': 'D_FLAT_MAJOR_B_FLAT_MINOR',
  'D:maj': 'D_MAJOR_B_MINOR', 'B:min': 'D_MAJOR_B_MINOR',
  'Eb:maj': 'E_FLAT_MAJOR_C_MINOR', 'D#:maj': 'E_FLAT_MAJOR_C_MINOR', 'C:min': 'E_FLAT_MAJOR_C_MINOR',
  'E:maj': 'E_MAJOR_D_FLAT_MINOR', 'C#:min': 'E_MAJOR_D_FLAT_MINOR', 'Db:min': 'E_MAJOR_D_FLAT_MINOR',
  'F:maj': 'F_MAJOR_D_MINOR', 'D:min': 'F_MAJOR_D_MINOR',
  'Gb:maj': 'G_FLAT_MAJOR_E_FLAT_MINOR', 'F#:maj': 'G_FLAT_MAJOR_E_FLAT_MINOR', 'Eb:min': 'G_FLAT_MAJOR_E_FLAT_MINOR', 'D#:min': 'G_FLAT_MAJOR_E_FLAT_MINOR',
  'G:maj': 'G_MAJOR_E_MINOR', 'E:min': 'G_MAJOR_E_MINOR',
  'Ab:maj': 'A_FLAT_MAJOR_F_MINOR', 'G#:maj': 'A_FLAT_MAJOR_F_MINOR', 'F:min': 'A_FLAT_MAJOR_F_MINOR',
  'A:maj': 'A_MAJOR_G_FLAT_MINOR', 'F#:min': 'A_MAJOR_G_FLAT_MINOR', 'Gb:min': 'A_MAJOR_G_FLAT_MINOR',
  'Bb:maj': 'B_FLAT_MAJOR_G_MINOR', 'A#:maj': 'B_FLAT_MAJOR_G_MINOR', 'G:min': 'B_FLAT_MAJOR_G_MINOR',
  'B:maj': 'B_MAJOR_A_FLAT_MINOR', 'G#:min': 'B_MAJOR_A_FLAT_MINOR', 'Ab:min': 'B_MAJOR_A_FLAT_MINOR',
}

export function lyriaScaleEnum(key: string, minor: boolean): string {
  return SCALE_ENUM_MAP[`${key}:${minor ? 'min' : 'maj'}`] ?? 'SCALE_UNSPECIFIED'
}

/** Pure decoder: convert interleaved 16-bit little-endian stereo PCM bytes into Float32 left/right arrays. */
export function pcm16ToStereoFloats(bytes: Uint8Array): { left: Float32Array; right: Float32Array } {
  const frames = Math.floor(bytes.byteLength / 4)
  const left = new Float32Array(frames)
  const right = new Float32Array(frames)
  const view = new DataView(bytes.buffer, bytes.byteOffset, frames * 4)
  for (let i = 0; i < frames; i++) {
    left[i] = view.getInt16(i * 4, true) / 32768
    right[i] = view.getInt16(i * 4 + 2, true) / 32768
  }
  return { left, right }
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/**
 * Live WebSocket client for Google Lyria RealTime (`lyria-realtime-exp`).
 * Works with a free Google AI Studio Gemini API key and streams gapless 48 kHz stereo audio.
 */
export class LyriaRealTimeSession {
  private ws: WebSocket | null = null
  private gain: GainNode | null = null
  private nextStart = 0
  private ready = false
  private stopped = false
  private pendingPrompts: WeightedPrompt[] = []
  private pendingConfig: LyriaLiveConfig | null = null
  onStatus: (msg: string) => void = () => {}
  onError: (err: string) => void = () => {}
  onState: (state: 'idle' | 'connecting' | 'playing' | 'paused' | 'error') => void = () => {}

  connect(apiKey: string, prompts: WeightedPrompt[], config: LyriaLiveConfig) {
    this.stop()
    this.stopped = false
    this.pendingPrompts = prompts
    this.pendingConfig = config
    if (!apiKey.trim()) {
      this.onError('Add your free Google AI Studio (Gemini) API key first.')
      this.onState('error')
      return
    }
    this.onState('connecting')
    this.onStatus('Connecting to Google Lyria RealTime…')

    const ctx = audio()
    void ctx.resume()
    this.gain = ctx.createGain()
    this.gain.gain.value = 0.85
    this.gain.connect(masterInput())
    this.nextStart = ctx.currentTime + 0.15

    const url = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateMusic?key=${encodeURIComponent(apiKey.trim())}`
    try {
      const ws = new WebSocket(url)
      this.ws = ws

      ws.onopen = () => {
        if (this.stopped) { ws.close(); return }
        ws.send(JSON.stringify({ setup: { model: 'models/lyria-realtime-exp' } }))
      }

      ws.onmessage = ev => {
        if (this.stopped) return
        const handleText = (txt: string) => {
          try {
            const msg = JSON.parse(txt)
            if (msg.setupComplete) {
              this.ready = true
              this.sendConfig(this.pendingConfig!)
              this.sendPrompts(this.pendingPrompts)
              ws.send(JSON.stringify({ playbackControl: 'PLAY' }))
              this.onState('playing')
              this.onStatus('🌊 Streaming live from Google Lyria RealTime — jam away!')
              return
            }
            if (msg.warningMessage) {
              this.onStatus(String(msg.warningMessage))
            }
            const chunks = msg.serverContent?.audioChunks
            if (Array.isArray(chunks)) {
              for (const ch of chunks) {
                if (typeof ch.data === 'string' && ch.data.length > 0) {
                  this.schedulePcm(ch.data)
                }
              }
            }
          } catch { /* ignore non-JSON frames */ }
        }
        if (typeof ev.data === 'string') {
          handleText(ev.data)
        } else if (ev.data instanceof Blob) {
          void ev.data.text().then(handleText)
        }
      }

      ws.onerror = () => {
        if (this.stopped) return
        this.onError('Could not connect to Lyria RealTime. Check your Gemini API key or internet connection.')
        this.onState('error')
      }

      ws.onclose = e => {
        if (this.stopped) return
        if (!this.ready) {
          this.onError(e.reason || `Lyria connection closed (code ${e.code}). Check your Gemini API key.`)
          this.onState('error')
        } else {
          this.onState('idle')
          this.onStatus('Lyria RealTime stream ended.')
        }
      }
    } catch (err) {
      this.onError(err instanceof Error ? err.message : 'WebSocket failed to start')
      this.onState('error')
    }
  }

  private schedulePcm(b64: string) {
    if (!this.gain || this.stopped) return
    const ctx = audio()
    const bytes = base64ToBytes(b64)
    const { left, right } = pcm16ToStereoFloats(bytes)
    if (!left.length) return
    const sr = 48000
    const buf = ctx.createBuffer(2, left.length, sr)
    buf.getChannelData(0).set(left)
    buf.getChannelData(1).set(right)
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(this.gain)
    const now = ctx.currentTime
    if (this.nextStart < now + 0.04) this.nextStart = now + 0.08
    src.start(this.nextStart)
    this.nextStart += buf.duration
  }

  sendPrompts(prompts: WeightedPrompt[]) {
    this.pendingPrompts = prompts
    const active = prompts.filter(p => p.text.trim() && p.weight > 0.02)
    if (!this.ws || !this.ready || this.ws.readyState !== WebSocket.OPEN || !active.length) return
    this.ws.send(JSON.stringify({
      clientContent: {
        weightedPrompts: active.map(p => ({ text: p.text.trim(), weight: Number(p.weight.toFixed(2)) })),
      },
    }))
  }

  sendConfig(cfg: LyriaLiveConfig) {
    this.pendingConfig = cfg
    if (!this.ws || !this.ready || this.ws.readyState !== WebSocket.OPEN) return
    this.ws.send(JSON.stringify({
      musicGenerationConfig: {
        bpm: Math.max(60, Math.min(200, Math.round(cfg.bpm))),
        scale: lyriaScaleEnum(cfg.key, cfg.minor),
        density: Number(Math.max(0, Math.min(1, cfg.density)).toFixed(2)),
        brightness: Number(Math.max(0, Math.min(1, cfg.brightness)).toFixed(2)),
        guidance: Number(Math.max(0.5, Math.min(6, cfg.guidance)).toFixed(2)),
        ...(cfg.muteBass ? { muteBass: true } : {}),
        ...(cfg.muteDrums ? { muteDrums: true } : {}),
        ...(cfg.onlyBassAndDrums ? { onlyBassAndDrums: true } : {}),
      },
    }))
  }

  /** a new tempo or key only takes effect after the model's context is reset (Google's docs): a hard change, no stop */
  resetContext() {
    if (this.ws && this.ready && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ playbackControl: 'RESET_CONTEXT' }))
  }

  setVolume(v: number) {
    if (this.gain) {
      this.gain.gain.setTargetAtTime(Math.max(0, Math.min(1.5, v)), audio().currentTime, 0.03)
    }
  }

  pause() {
    if (this.ws && this.ready && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ playbackControl: 'PAUSE' }))
      this.onState('paused')
    }
  }

  resume() {
    if (this.ws && this.ready && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ playbackControl: 'PLAY' }))
      this.onState('playing')
    }
  }

  stop() {
    this.stopped = true
    this.ready = false
    if (this.ws) {
      try { this.ws.close() } catch { /* noop */ }
      this.ws = null
    }
    if (this.gain) {
      try { this.gain.disconnect() } catch { /* noop */ }
      this.gain = null
    }
    this.onState('idle')
  }
}

export interface LyriaSongResult {
  audioBlob: Blob
  mimeType: string
  lyrics: string
}

/**
 * Call Google's Lyria 3.5 Interactions API (`lyria-3.5` — paid Gemini API key, ~$0.08/song)
 * to generate a full studio song (with vocals & lyrics or instrumental) right inside KGuitar.
 */
export async function generateLyria35Song(
  prompt: string,
  apiKey: string,
  model: 'lyria-3.5' | 'lyria-3-clip-preview' = 'lyria-3.5',
): Promise<LyriaSongResult> {
  if (!apiKey.trim()) {
    throw new Error('Add a Gemini API key first (or use the Free Gemini App Blueprint button below).')
  }
  const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Api-Revision': '2026-05-20',
      'x-goog-api-key': apiKey.trim(),
    },
    body: JSON.stringify({
      model,
      input: prompt.trim(),
    }),
  })
  const raw = await resp.json().catch(() => ({}))
  if (!resp.ok) {
    const errMsg = raw?.error?.message || `Lyria API error (${resp.status})`
    if (resp.status === 403 || resp.status === 429 || /billing|quota|free tier/i.test(errMsg)) {
      throw new Error(`Lyria 3.5 API requires a paid Gemini API key (~$0.08/song). Use the free Gemini App Blueprint button instead, or enable billing in Google AI Studio. (${errMsg})`)
    }
    throw new Error(errMsg)
  }

  // Extract audio + lyrics blocks from Interactions response (supports outputs/steps schemas)
  let audioB64 = ''
  let mimeType = 'audio/mpeg'
  const lyricParts: string[] = []

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) { node.forEach(walk); return }
    const obj = node as Record<string, unknown>
    if ((obj.type === 'audio' || (typeof obj.mime_type === 'string' && obj.mime_type.startsWith('audio/'))) && typeof obj.data === 'string') {
      audioB64 = obj.data
      if (typeof obj.mime_type === 'string') mimeType = obj.mime_type
      if (typeof obj.mimeType === 'string') mimeType = obj.mimeType
    } else if (obj.type === 'text' && typeof obj.text === 'string') {
      lyricParts.push(obj.text)
    }
    for (const v of Object.values(obj)) {
      if (v && typeof v === 'object') walk(v)
    }
  }
  walk(raw)

  if (!audioB64) {
    throw new Error('Lyria responded without audio data — try simplifying the prompt (avoid artist names or copyrighted lyrics).')
  }
  const bytes = base64ToBytes(audioB64)
  const copy = new Uint8Array(bytes.length)
  copy.set(bytes)
  return {
    audioBlob: new Blob([copy], { type: mimeType }),
    mimeType,
    lyrics: lyricParts.join('\n\n').trim(),
  }
}

/** Build a crisp, ready-to-paste song blueprint prompt for Lyria 3.5 / Gemini App / Flow Music / Suno. */
export function buildSongBlueprintPrompt(opts: {
  idea: string
  genre: string
  key: string
  minor: boolean
  bpm: number
  chords?: string[]
  instrumental?: boolean
  customLyrics?: string
}): string {
  const keyStr = `${opts.key} ${opts.minor ? 'minor' : 'major'}`
  const chordLine = opts.chords?.length ? `Chord progression: ${opts.chords.slice(0, 8).join(' - ')}.` : ''
  const vocalLine = opts.instrumental
    ? 'Pure instrumental track, NO vocals. Leave musical space for live lead guitar.'
    : 'Expressive studio vocals with clear Verse, Chorus, and Bridge dynamics.'
  const lyricBlock = !opts.instrumental && opts.customLyrics?.trim()
    ? `\n\nLyrics:\n${opts.customLyrics.trim()}`
    : '\n\nStructure: [Intro] [Verse 1] [Chorus] [Verse 2] [Guitar Solo] [Chorus] [Outro]'
  return [
    `${opts.genre} track in ${keyStr} at ${Math.round(opts.bpm)} BPM.`,
    opts.idea.trim() || 'Warm organic band mix with tight drums, deep bass, and tasteful guitar accompaniment.',
    chordLine,
    vocalLine,
  ].filter(Boolean).join(' ') + lyricBlock
}
