// Song -> Chord-Melody analyzer, Chord-Sheet Lock, Quick Fix-Up helpers, and Auto-Harmonizer for Sketchpad.
import { aiSettings, listenAudio, watchVideo } from '../assistant/providers'
import type { LNote } from '../compose/line'
import { arrangeMelodyToSong, symbolToProgChord, type Composed, type Difficulty } from '../compose'
import type { StyleId } from '../compose/styles'
import type { ProgChord, ModeId } from '../theory/progressions'
import { noteToMidi, pc, pcName } from '../theory/notes'
import { detectKey } from '../tabs/keyDetect'
import { parseSymbol } from '../theory/chords'

export interface SongAnalysisDraft {
  title: string
  artist?: string
  youtubeUrl?: string
  tonic: string
  minor: boolean
  bpm: number
  meter: number
  /** one chord symbol per bar */
  chords: string[]
  /** vocal / main melody notes in beats from bar 1 beat 1 */
  melody: LNote[]
  sections?: { bar: number; name: string }[]
  sourceNote: string
}

const MELODY_PROMPT = (sectionHint: string) => `Analyze this song${sectionHint} to design a solo fingerstyle guitar chord-melody arrangement.
Return ONLY these lines (no markdown fences, no commentary):
SONG: <song title> | <artist>
KEY: <tonic and quality, e.g. G or Am>
TEMPO: <BPM whole number>
TIME: <4/4 or 3/4>
CHORDS: <bar-by-bar chord symbols separated by |, e.g. G | D | Em | C | G | D | C | G>
MELODY:
<beat_from_0> <duration_in_beats> <note_with_octave like B4 or G4>
...
Rules:
- Focus on the main vocal or lead melody line (usually 4 to 16 bars of the chosen section, mostly between G3 and E5).
- Quantize beats cleanly to quarter or eighth notes (0, 0.5, 1, 1.5, 2, ...).
- Keep durations positive (0.5, 1, 1.5, 2, etc.) and aligned with the CHORDS bar count.
- Give at least 8 melody notes.`

/** Parse Gemini's structured analysis into an editable SongAnalysisDraft. */
export function parseAnalysisReply(text: string, fallbackTitle = 'Song arrangement', youtubeUrl?: string): SongAnalysisDraft | null {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  let title = fallbackTitle
  let artist: string | undefined
  let tonic = 'G'
  let minor = false
  let bpm = 92
  let meter = 4
  let chords: string[] = []
  const melody: LNote[] = []
  let inMelody = false

  for (const line of lines) {
    if (/^MELODY\s*:/i.test(line)) { inMelody = true; continue }
    if (!inMelody) {
      const mSong = /^SONG\s*:\s*(.+)$/i.exec(line)
      if (mSong) {
        const [t, a] = mSong[1].split('|').map(x => x.trim())
        if (t) title = t
        if (a) artist = a
        continue
      }
      const mKey = /^KEY\s*:\s*([A-G][#b]?)\s*(m|min|minor)?/i.exec(line)
      if (mKey) {
        tonic = mKey[1][0].toUpperCase() + (mKey[1][1] ?? '')
        minor = !!mKey[2]
        continue
      }
      const mTempo = /^TEMPO\s*:\s*(\d+)/i.exec(line)
      if (mTempo) { bpm = Math.max(48, Math.min(200, Number(mTempo[1]))); continue }
      const mTime = /^TIME\s*:\s*(\d+)\s*\/\s*(\d+)/i.exec(line)
      if (mTime) { meter = Number(mTime[1]) === 3 ? 3 : 4; continue }
      const mCh = /^CHORDS\s*:\s*(.+)$/i.exec(line)
      if (mCh) {
        chords = mCh[1]
          .split(/[|,;]+/)
          .map(s => s.trim())
          .filter(s => /^[A-G][#b]?/.test(s))
        continue
      }
    } else {
      const m = /^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+([A-Ga-g][#b]?\d)/.exec(line)
      if (!m) continue
      const at = Math.round(Number(m[1]) * 4) / 4
      const dur = Math.max(0.25, Math.min(4, Math.round(Number(m[2]) * 4) / 4))
      const rawNote = m[3][0].toUpperCase() + m[3].slice(1)
      let midi = noteToMidi(rawNote)
      if (!Number.isFinite(midi)) continue
      // Keep melody inside comfortable solo-guitar melody register (E3..E5)
      while (midi < 52) midi += 12
      while (midi > 79) midi -= 12
      melody.push({
        at,
        dur,
        midi,
        strong: Math.abs(at - Math.round(at)) < 1e-6 && Math.round(at) % 2 === 0,
        role: 'chord',
      })
    }
  }

  melody.sort((a, b) => a.at - b.at)
  // Clip overlaps so the arranger gets clean sequential melody notes
  for (let i = 0; i < melody.length - 1; i++) {
    const gap = melody[i + 1].at - melody[i].at
    if (gap <= 1e-4) { melody.splice(i + 1, 1); i--; continue }
    if (melody[i].dur > gap) melody[i].dur = Math.round(gap * 4) / 4
  }

  if (!melody.length && !chords.length) return null

  const maxBeat = melody.length ? Math.max(...melody.map(n => n.at + n.dur)) : chords.length * meter
  const bars = Math.max(4, Math.min(24, Math.max(chords.length, Math.ceil(maxBeat / meter))))
  if (!chords.length) {
    const auto = autoHarmonizeMelody(melody, bars, meter, tonic, minor)
    chords = auto.chords
    tonic = auto.tonic
    minor = auto.minor
  } else {
    while (chords.length < bars) chords.push(chords[chords.length % Math.max(1, chords.length)])
    chords = chords.slice(0, bars)
  }

  return {
    title,
    artist,
    youtubeUrl,
    tonic,
    minor,
    bpm,
    meter,
    chords,
    melody,
    sourceNote: 'Analyzed by Gemini from video/audio',
  }
}

/** Extract bare chord symbols from a pasted chord sheet (either "G | D | Em | C" or chords over lyrics). */
export function extractChordsFromSheet(text: string): string[] {
  const out: string[] = []
  const chordTok = /^[A-G][#b]?(?:maj|min|m|dim|aug|sus|add)?\d*(?:\/[A-G][#b]?)?$/
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || /^\[.*\]$/.test(line)) continue
    const tokens = line.replace(/[|,;()]+/g, ' ').split(/\s+/).filter(Boolean)
    if (!tokens.length) continue
    const matched = tokens.filter(t => chordTok.test(t) && parseSymbol(t))
    // Accept chord lines where at least half of tokens are valid chords
    if (matched.length && matched.length >= tokens.length * 0.5) {
      out.push(...matched)
    }
  }
  return out
}

/** Lock a draft's chords to a user-provided chord sheet (keeps exact melody, updates chords & key). */
export function applyChordSheetLock(draft: SongAnalysisDraft, sheetText: string): SongAnalysisDraft | null {
  const parsed = extractChordsFromSheet(sheetText)
  if (!parsed.length) return null
  const bars = Math.max(draft.chords.length, Math.min(24, parsed.length))
  const chords: string[] = []
  for (let i = 0; i < bars; i++) chords.push(parsed[i % parsed.length])
  const first = parseSymbol(chords[0])
  return {
    ...draft,
    chords,
    tonic: first ? first.root : draft.tonic,
    minor: first ? /^m(?!aj)/i.test(first.suffix) : draft.minor,
    sourceNote: `${draft.sourceNote} · Chords locked from chord sheet`,
  }
}

/** Auto-harmonize a bare melody (from Sketchpad or vocal recording) using Krumhansl-Kessler key detection + strong-beat chord matching. */
export function autoHarmonizeMelody(
  melody: LNote[],
  bars = 4,
  meter = 4,
  hintTonic?: string,
  hintMinor?: boolean,
): { tonic: string; minor: boolean; chords: string[] } {
  const weights = Array(12).fill(0)
  for (const n of melody) weights[((n.midi % 12) + 12) % 12] += Math.max(0.25, n.dur) * (n.strong ? 1.5 : 1)
  const guesses = detectKey(weights)
  const top = guesses[0]
  const tonic = hintTonic ?? (top ? top.root : 'G')
  const minor = hintMinor ?? (top ? top.minor : false)
  const rootPc = pc(tonic)

  // Diatonic triad candidates for major or natural minor
  const palette: { semi: number; q: string; pcs: number[] }[] = minor
    ? [
        { semi: 0, q: 'm', pcs: [0, 3, 7] },
        { semi: 3, q: '', pcs: [3, 7, 10] },
        { semi: 5, q: 'm', pcs: [5, 8, 0] },
        { semi: 7, q: 'm', pcs: [7, 10, 2] },
        { semi: 8, q: '', pcs: [8, 0, 3] },
        { semi: 10, q: '', pcs: [10, 2, 5] },
      ]
    : [
        { semi: 0, q: '', pcs: [0, 4, 7] },
        { semi: 2, q: 'm', pcs: [2, 5, 9] },
        { semi: 4, q: 'm', pcs: [4, 7, 11] },
        { semi: 5, q: '', pcs: [5, 9, 0] },
        { semi: 7, q: '', pcs: [7, 11, 2] },
        { semi: 9, q: 'm', pcs: [9, 0, 4] },
      ]

  const chords: string[] = []
  let prevSemi = -1
  for (let b = 0; b < bars; b++) {
    const bNotes = melody.filter(n => n.at >= b * meter - 1e-6 && n.at < (b + 1) * meter - 1e-6)
    let best = palette[0]
    let bestScore = -Infinity
    for (const cand of palette) {
      let sc = 0
      for (const n of bNotes) {
        const rel = (((n.midi % 12) - rootPc) + 12) % 12
        if (cand.pcs.includes(rel)) sc += (n.strong ? 2.2 : 1) * n.dur
      }
      // Musical bias: start/end toward tonic, avoid repeating same chord twice unless strongly demanded
      if ((b === 0 || b === bars - 1) && cand.semi === 0) sc += 1.2
      if (b === bars - 2 && cand.semi === 7) sc += 0.6
      if (cand.semi === prevSemi) sc -= 0.7
      if (sc > bestScore) { bestScore = sc; best = cand }
    }
    prevSemi = best.semi
    chords.push(pcName((rootPc + best.semi) % 12, false) + best.q)
  }
  return { tonic, minor, chords }
}

/** Direct YouTube video -> melody + chords via Gemini watchVideo (respecting From / To section seconds). */
export async function analyzeYouTubeForChordMelody(o: {
  url: string
  title?: string
  fromSec?: number
  toSec?: number
  signal?: AbortSignal
}): Promise<{ draft?: SongAnalysisDraft; error?: string; needGemini?: boolean }> {
  if (!aiSettings().keys.gemini) {
    return {
      needGemini: true,
      error: 'Add your free Google Gemini API key in Settings → You → AI helper to analyze YouTube videos directly (or use Audio Capture / Chord Sheet below).',
    }
  }
  const hint = o.fromSec !== undefined || o.toSec !== undefined
    ? ` (focus only on ${o.fromSec ?? 0}s to ${o.toSec ?? (o.fromSec ?? 0) + 40}s)`
    : ' (focus on the main 8-bar verse or chorus hook)'
  try {
    const reply = await watchVideo(o.url, MELODY_PROMPT(hint), {
      from: o.fromSec,
      to: o.toSec,
      detail: true,
      maxTokens: 2048,
      timeoutMs: 75000,
      signal: o.signal,
    })
    const draft = parseAnalysisReply(reply, o.title ?? 'YouTube arrangement', o.url)
    if (!draft) return { error: 'Could not extract a clear melody from that clip. Try a shorter Chorus section or paste a chord sheet to guide it.' }
    return { draft }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { error: `Video analysis hit a snag (${msg}). You can try a shorter section, upload/capture audio, or paste chords below.` }
  }
}

/** Captured/uploaded audio (base64) -> melody + chords via Gemini listenAudio. */
export async function analyzeAudioForChordMelody(o: {
  b64: string
  mime: string
  title?: string
  youtubeUrl?: string
  signal?: AbortSignal
}): Promise<{ draft?: SongAnalysisDraft; error?: string; needGemini?: boolean }> {
  if (!aiSettings().keys.gemini) {
    return { needGemini: true, error: 'Add your free Google Gemini key in Settings → You → AI helper to transcribe audio into chords + melody.' }
  }
  try {
    const reply = await listenAudio(o.b64, o.mime, MELODY_PROMPT(' clip'), { maxTokens: 2048, timeoutMs: 75000, signal: o.signal })
    const draft = parseAnalysisReply(reply, o.title ?? 'Audio arrangement', o.youtubeUrl)
    if (!draft) return { error: 'Could not hear a clear melody in that clip. Try a cleaner vocal/lead section.' }
    return { draft }
  } catch (e) {
    return { error: `Audio analysis failed (${e instanceof Error ? e.message : String(e)}).` }
  }
}

/** Turn an edited SongAnalysisDraft into a playable Beginner or Regular fingerstyle chord-melody Song. */
export function arrangeDraftToTab(
  draft: SongAnalysisDraft,
  o: { styleId: StyleId; difficulty: Difficulty; chordLayer: boolean; tuning: number[]; instId?: string; seed?: number },
): Composed {
  const chords: ProgChord[] = draft.chords.map(sym => symbolToProgChord(sym, draft.tonic, draft.meter))
  const mode: ModeId = draft.minor ? 'minor' : 'major'
  const diffLabel = o.difficulty === 'beginner' ? 'Beginner' : 'Regular'
  return arrangeMelodyToSong({
    title: `${draft.title} (${diffLabel})`,
    melody: draft.melody,
    chords,
    tonic: draft.tonic,
    mode,
    styleId: o.styleId,
    difficulty: o.difficulty,
    chordLayer: o.chordLayer,
    tuning: o.tuning,
    bpm: draft.bpm,
    meter: draft.meter,
    seed: o.seed ?? 23,
    instId: o.instId,
  })
}
