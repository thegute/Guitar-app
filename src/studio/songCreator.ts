// 100% Free Offline "Guitarist's Suno" Song Creator Engine:
// 1. Riff-to-Song: analyze recorded/uploaded guitar audio -> detect Key, BPM, and Chord Progression ->
//    wrap a complete multi-section Band (Drums, Bass, Keys/Synth) right around YOUR guitar playing!
// 2. Prompt-to-Song: natural-language prompt -> full editable Beat + Groovebox Scenes + clean stems.
// 3. 1-Tap Style-Swap ("Cover My Song"): keep your chords/key intact and flip into any of 53 styles.
// 4. Imported MP3/WAV Song Analyzer + Demucs Stem Splitter (for free Gemini-app Lyria 3.5 or Suno MP3s!).
import { audio } from '../audio/engine'
import {
  AI_STYLES,
  buildBandFromChords,
  composeAIBeat,
  parsePromptToRequest,
  type JamEnergy,
  type JamRole,
  type SongShape,
} from '../jam/aiComposer'
import { isolate } from '../ml/voice'
import { detectSongKeyAndChords } from '../sing/vocalEngine'
import { SHARPS } from '../theory/notes'
import type { Beat } from './beat'
import { beatChords } from './practice'

export interface DetectedRiffInfo {
  key: string
  minor: boolean
  bpm: number
  chords: string[]
  durationSec: number
}

/** Lightweight energy-onset BPM estimator (60..180 BPM) for recorded guitar riffs & imported tracks. */
export function estimateBpmFromMono(mono: Float32Array, sr: number, fallbackBpm = 100): number {
  if (mono.length < sr * 1.5) return fallbackBpm
  const hop = Math.max(128, Math.round(sr * 0.01)) // 10ms frames -> 100 Hz onset envelope
  const nFrames = Math.floor(mono.length / hop)
  if (nFrames < 120) return fallbackBpm
  const env = new Float32Array(nFrames)
  let prev = 0
  for (let i = 0; i < nFrames; i++) {
    let sum = 0
    const off = i * hop
    for (let j = 0; j < hop; j++) {
      const s = mono[off + j]
      sum += s * s
    }
    const rms = Math.sqrt(sum / hop)
    env[i] = Math.max(0, rms - prev)
    prev = rms
  }
  const envRate = sr / hop
  const minLag = Math.floor((60 / 172) * envRate)
  const maxLag = Math.ceil((60 / 64) * envRate)
  let bestLag = Math.round((60 / fallbackBpm) * envRate)
  let bestScore = -1
  for (let lag = minLag; lag <= maxLag && lag < nFrames / 2; lag++) {
    let score = 0
    for (let i = 0; i < nFrames - lag; i++) {
      score += env[i] * env[i + lag]
    }
    if (score > bestScore) {
      bestScore = score
      bestLag = lag
    }
  }
  if (bestScore <= 1e-6) return fallbackBpm
  let bpm = Math.round((60 * envRate) / bestLag)
  while (bpm < 70) bpm *= 2
  while (bpm > 165) bpm = Math.round(bpm / 2)
  return Math.max(60, Math.min(180, bpm))
}

/** Extract mono Float32Array from an AudioBuffer cleanly. */
export function audioBufferToMono(buf: AudioBuffer): Float32Array {
  if (buf.numberOfChannels === 1) return new Float32Array(buf.getChannelData(0))
  const L = buf.getChannelData(0)
  const R = buf.getChannelData(1)
  const out = new Float32Array(L.length)
  for (let i = 0; i < L.length; i++) out[i] = 0.5 * (L[i] + R[i])
  return out
}

/** Analyze any AudioBuffer (recorded guitar riff or imported song) for Key, BPM, and Chord progression. */
export function analyzeAudioRiff(buf: AudioBuffer, fallbackBpm = 100): DetectedRiffInfo {
  const mono = audioBufferToMono(buf)
  const det = detectSongKeyAndChords(mono, buf.sampleRate)
  const bpm = estimateBpmFromMono(mono, buf.sampleRate, fallbackBpm)
  const key = SHARPS[det.keyRoot % 12] || 'C'
  // Collapse consecutive duplicate chords into a clean 4-bar / 8-bar progression
  const uniq: string[] = []
  for (const ch of det.chords) {
    const sym = ch.name?.trim()
    if (!sym) continue
    if (uniq[uniq.length - 1] !== sym) uniq.push(sym)
  }
  const fallback = det.keyMinor
    ? [`${key}m`, SHARPS[(det.keyRoot + 8) % 12], SHARPS[(det.keyRoot + 3) % 12], SHARPS[(det.keyRoot + 10) % 12]]
    : [key, SHARPS[(det.keyRoot + 7) % 12], `${SHARPS[(det.keyRoot + 9) % 12]}m`, SHARPS[(det.keyRoot + 5) % 12]]
  const chords = uniq.length >= 2 ? uniq.slice(0, 8) : fallback
  return {
    key,
    minor: det.keyMinor,
    bpm,
    chords,
    durationSec: buf.duration,
  }
}

/**
 * Riff-to-Song: wrap a full multi-instrument band (Drums, Bass, Keys/Synth) cleanly around
 * a detected guitar riff's Key, BPM, and Chord progression!
 */
export function buildSongAroundRiff(
  info: DetectedRiffInfo,
  opts: {
    styleId: string
    energy?: JamEnergy
    role?: JamRole
    seed?: number
  },
): { beat: Beat; summary: string } {
  const built = buildBandFromChords(info.chords, {
    styleId: opts.styleId,
    bpm: info.bpm,
    songShape: 'song',
    role: opts.role ?? 'lead',
  })
  const styleLabel = AI_STYLES.find(s => s.id === opts.styleId)?.label ?? opts.styleId
  return {
    beat: {
      ...built.beat,
      key: info.key,
      minor: info.minor,
      name: `${info.key}${info.minor ? 'm' : ''} ${styleLabel} (My Riff)`,
    },
    summary: `Built ${styleLabel} band in ${info.key}${info.minor ? 'm' : ''} at ${info.bpm} BPM (${info.chords.slice(0, 4).join(' → ')})`,
  }
}

/**
 * 100% Offline Prompt-to-Song: turn a plain-English song idea into a full multi-section Beat Maker song
 * with clean separate stems (Drums, Bass, Keys/Synth, Lead) ready to play & launch in Scenes!
 */
export function buildOfflinePromptSong(
  prompt: string,
  opts: {
    fallbackStyleId?: string
    key?: string
    minor?: boolean
    bpm?: number
    shape?: SongShape
    role?: JamRole
    energy?: JamEnergy
    seed?: number
  } = {},
): { beat: Beat; summary: string; chords: string[]; styleId: string } {
  const req = parsePromptToRequest(prompt, {
    styleId: opts.fallbackStyleId ?? 'neo-soul',
    key: opts.key,
    minor: opts.minor,
    bpm: opts.bpm,
    songShape: opts.shape ?? 'song',
    role: opts.role ?? 'lead',
    energy: opts.energy ?? 'groove',
    seed: opts.seed ?? Math.floor(Math.random() * 900) + 1,
  })
  const composed = composeAIBeat(req)
  const styleLabel = AI_STYLES.find(s => s.id === req.styleId)?.label ?? req.styleId
  const chords = beatChords(composed.beat).filter((c): c is NonNullable<typeof c> => !!c).map(c => c.name)
  return {
    beat: composed.beat,
    summary: `Created ${styleLabel} (${req.songShape === 'song' ? 'Full Song' : 'Loop'}) in ${composed.beat.key}${composed.beat.minor ? 'm' : ''} at ${composed.beat.bpm} BPM`,
    chords,
    styleId: req.styleId,
  }
}

/**
 * 1-Tap Style-Swap ("Cover My Song"): extract the current Beat's chords & key and re-arrange it
 * into ANY of our 53 styles (Reggae, Lo-Fi, Bluegrass, Funk, Neo-Soul, Hard Rock, Synthwave…)
 * while keeping your chord progression intact!
 */
export function styleSwapCurrentBeat(
  currentBeat: Beat,
  targetStyleId: string,
  opts: { role?: JamRole; energy?: JamEnergy; seed?: number } = {},
): { beat: Beat; summary: string; chords: string[] } {
  const detected = beatChords(currentBeat).filter((c): c is NonNullable<typeof c> => !!c).map(c => c.name)
  const chords = detected.length >= 2
    ? detected.slice(0, 8)
    : currentBeat.minor
      ? [`${currentBeat.key}m`, 'F', 'C', 'G']
      : [currentBeat.key, 'G', 'Am', 'F']
  const styleObj = AI_STYLES.find(s => s.id === targetStyleId)
  const styleBpm = styleObj ? Math.round((styleObj.bpmRange[0] + styleObj.bpmRange[1]) / 2) : currentBeat.bpm
  const built = buildBandFromChords(chords, {
    styleId: targetStyleId,
    bpm: styleBpm,
    songShape: 'song',
    role: opts.role ?? 'lead',
  })
  return {
    beat: {
      ...built.beat,
      key: currentBeat.key,
      minor: currentBeat.minor,
      name: `${styleObj?.label ?? targetStyleId} Cover (${currentBeat.key}${currentBeat.minor ? 'm' : ''})`,
    },
    summary: `Covered your chords (${chords.slice(0, 4).join(' → ')}) in ${styleObj?.label ?? targetStyleId} style!`,
    chords,
  }
}

/** Decode any uploaded MP3 / WAV / M4A file into a WebAudio AudioBuffer + detect Key, BPM & Chords. */
export async function decodeAndAnalyzeSongFile(
  file: Blob,
  fallbackBpm = 100,
): Promise<{ buf: AudioBuffer; info: DetectedRiffInfo }> {
  const arr = await file.arrayBuffer()
  const ctx = audio()
  const buf = await ctx.decodeAudioData(arr.slice(0))
  const info = analyzeAudioRiff(buf, fallbackBpm)
  return { buf, info }
}

/** Run built-in on-device Demucs stem separation on an AudioBuffer (Vocals, Drums, Bass, Other/Guitar). */
export async function splitSongStems(
  buf: AudioBuffer,
  onProgress?: (f: number, note: string) => void,
): Promise<{ stems: Awaited<ReturnType<typeof isolate>>['stems']; voice: Float32Array[]; rest: Float32Array[]; sr: number }> {
  const chans: Float32Array[] = []
  for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) {
    chans.push(new Float32Array(buf.getChannelData(c)))
  }
  const res = await isolate(chans, buf.sampleRate, { onProgress })
  return { stems: res.stems, voice: res.voice, rest: res.rest, sr: res.sr }
}
