// AI Song Creator Floating Studio Window (accessible from Beat Maker -> AI & Band -> AI Song Creator):
// Tab 1: Riff -> Song (100% Free Offline): record guitar or upload riff -> detect Key/BPM/Chords -> wrap full band around YOUR take
// Tab 2: Prompt & Cover (100% Free Offline): natural-language Prompt -> multi-section Beat Maker song + 1-Tap Style-Swap Covers
// Tab 3: Lyria Live Jam (Works on FREE Gemini API Key!): live-streaming infinite AI backing track with weighted vibe sliders
// Tab 4: Full Vocal Song (Free Gemini App Blueprint + MP3 Import w/ Auto-Chords & Demucs Stems + Ready Paid Lyria 3.5 API Slot)
import { useEffect, useMemo, useRef, useState } from 'react'
import { audio, masterInput } from '../audio/engine'
import { publishFloat } from '../float/bus'
import { useInstrument } from '../instrument'
import { AI_STYLES, type JamEnergy, type JamRole, type SongShape } from '../jam/aiComposer'
import { useStation } from '../looper/LooperPanel'
import { KEYS, keyPrefersFlats } from '../theory/notes'
import type { Beat } from './beat'
import {
  LyriaRealTimeSession,
  buildSongBlueprintPrompt,
  generateLyria35Song,
  getGeminiApiKey,
  saveGeminiApiKey,
  type WeightedPrompt,
} from './lyriaClient'
import { beatChords } from './practice'
import {
  analyzeAudioRiff,
  audioBufferToMono,
  buildOfflinePromptSong,
  buildSongAroundRiff,
  decodeAndAnalyzeSongFile,
  splitSongStems,
  styleSwapCurrentBeat,
  type DetectedRiffInfo,
} from './songCreator'

type CreatorTab = 'riff' | 'prompt' | 'lyria-live' | 'vocal-song'

const QUICK_COVER_STYLES = [
  { id: 'neo-soul', label: 'Neo-Soul' },
  { id: 'lofi-chill', label: 'Lo-Fi' },
  { id: 'reggae-roots', label: 'Reggae' },
  { id: 'funk-pocket', label: 'Funk' },
  { id: 'bluegrass-drive', label: 'Bluegrass' },
  { id: 'chicago-blues', label: 'Blues' },
  { id: 'classic-rock', label: 'Rock' },
  { id: 'folk-acoustic', label: 'Acoustic' },
]

const LIVE_VIBE_PRESETS: { label: string; prompt: string; weight: number }[] = [
  { label: 'Warm Blues Groove', prompt: 'warm electric blues rhythm section, tight shuffle drums, walking bass', weight: 1.0 },
  { label: 'Hammond Organ', prompt: 'soulful warm Hammond B3 organ chords', weight: 0.5 },
  { label: 'Funk Pocket', prompt: 'crisp 1970s funk pocket drums and slapped electric bass', weight: 0 },
  { label: 'Lo-Fi Tape Rhodes', prompt: 'dusty lo-fi Rhodes electric piano with vinyl warmth', weight: 0 },
  { label: 'Acoustic Folk', prompt: 'organic acoustic folk percussion, upright bass, warm room tone', weight: 0 },
  { label: 'Ambient Pad', prompt: 'dreamy atmospheric synth pad swells with subtle space', weight: 0 },
]

export interface AiSongCreatorModalProps {
  beat: Beat
  onApplyBeat: (next: Beat, autoPlay?: boolean) => void
  onClose: () => void
}

export function AiSongCreatorModal({ beat, onApplyBeat, onClose }: AiSongCreatorModalProps) {
  const guitar = useInstrument()
  const st = useStation()
  const [tab, setTab] = useState<CreatorTab>('riff')
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')

  // ── Shared Gemini API key state (reuses Settings -> AI helper key!)
  const [apiKeyDraft, setApiKeyDraft] = useState(() => getGeminiApiKey())
  const [hasKey, setHasKey] = useState(() => !!getGeminiApiKey())

  const handleSaveKey = () => {
    saveGeminiApiKey(apiKeyDraft)
    const ok = !!apiKeyDraft.trim()
    setHasKey(ok)
    setStatus(ok ? '✓ Saved Gemini API key on this device only.' : 'Gemini API key cleared.')
    setErr('')
  }

  // ── Tab 1: Riff -> Song (100% Free Offline)
  const [riffRec, setRiffRec] = useState(false)
  const [riffBuf, setRiffBuf] = useState<AudioBuffer | null>(null)
  const [riffInfo, setRiffInfo] = useState<DetectedRiffInfo | null>(null)
  const [riffStyle, setRiffStyle] = useState('neo-soul')
  const [riffEnergy, setRiffEnergy] = useState<JamEnergy>('groove')
  const [riffRole, setRiffRole] = useState<JamRole>('lead')
  const [keepMyGuitar, setKeepMyGuitar] = useState(true)
  const recRef = useRef<{ mr: MediaRecorder; stream: MediaStream; chunks: Blob[] } | null>(null)

  const toggleRiffRecord = async () => {
    setErr('')
    if (riffRec && recRef.current) {
      setRiffRec(false)
      const { mr, stream, chunks } = recRef.current
      recRef.current = null
      mr.onstop = async () => {
        stream.getTracks().forEach(t => t.stop())
        try {
          const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' })
          setStatus('Analyzing your guitar riff (Key, BPM & Chords)…')
          const { buf, info } = await decodeAndAnalyzeSongFile(blob, beat.bpm)
          setRiffBuf(buf)
          setRiffInfo(info)
          setStatus(`✓ Detected ${info.key}${info.minor ? 'm' : ''} · ${info.bpm} BPM · ${info.chords.slice(0, 4).join(' → ')}`)
        } catch (e) {
          setErr(e instanceof Error ? e.message : 'Could not decode recorded audio')
        }
      }
      mr.stop()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
      const mr = new MediaRecorder(stream)
      const chunks: Blob[] = []
      mr.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data) }
      mr.start(200)
      recRef.current = { mr, stream, chunks }
      setRiffRec(true)
      setStatus('● Listening… play 4–8 bars of chords or a riff, then tap ■ Stop!')
    } catch {
      setErr('Microphone unavailable — you can also upload a WAV/MP3 riff right below!')
    }
  }

  const handleRiffFileUpload = async (file: File) => {
    setErr('')
    setStatus('Analyzing uploaded guitar riff…')
    try {
      const { buf, info } = await decodeAndAnalyzeSongFile(file, beat.bpm)
      setRiffBuf(buf)
      setRiffInfo(info)
      setStatus(`✓ Detected ${info.key}${info.minor ? 'm' : ''} · ${info.bpm} BPM · ${info.chords.slice(0, 4).join(' → ')}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not analyze audio file')
    }
  }

  const handleBuildAroundRiff = async () => {
    if (!riffInfo) return
    setErr('')
    const built = buildSongAroundRiff(riffInfo, {
      styleId: riffStyle,
      energy: riffEnergy,
      role: riffRole,
      seed: Math.floor(Math.random() * 500) + 1,
    })
    onApplyBeat(built.beat, true)
    // Also place user's actual recorded guitar take onto Looper Track 0!
    if (keepMyGuitar && riffBuf) {
      try {
        const mono = audioBufferToMono(riffBuf)
        const bars = Math.max(1, Math.min(8, Math.round(riffBuf.duration / ((60 / riffInfo.bpm) * 4))))
        await st.putOn(0, mono, bars, 0)
      } catch { /* looper optional */ }
    }
    publishFloat('studio', {
      title: built.beat.name,
      keyName: `${riffInfo.key} ${riffInfo.minor ? 'minor' : 'major'}`,
      chordNow: riffInfo.chords[0],
      chordNext: riffInfo.chords[1],
      bpm: riffInfo.bpm,
      tuning: guitar.midis,
      flats: keyPrefersFlats(riffInfo.key, riffInfo.minor),
    })
    setStatus(`✓ ${built.summary}${keepMyGuitar && riffBuf ? ' + Your guitar on Looper Track 1!' : ''}`)
  }

  // ── Tab 2: Prompt-to-Song & 1-Tap Style-Swap Covers (100% Free Offline)
  const [promptText, setPromptText] = useState('Warm late-night neo-soul groove with dusty Rhodes, tight rimshot drums, and deep pocket bass')
  const [promptShape, setPromptShape] = useState<SongShape>('song')
  const [promptKey, setPromptKey] = useState(beat.key)
  const [promptMinor, setPromptMinor] = useState(beat.minor)
  const [promptBpm, setPromptBpm] = useState(beat.bpm)
  const [promptRole, setPromptRole] = useState<JamRole>('lead')

  const handleGenerateOfflinePrompt = () => {
    setErr('')
    const res = buildOfflinePromptSong(promptText, {
      key: promptKey,
      minor: promptMinor,
      bpm: promptBpm,
      shape: promptShape,
      role: promptRole,
    })
    onApplyBeat(res.beat, true)
    if (res.chords.length) {
      publishFloat('studio', {
        title: res.beat.name,
        keyName: `${res.beat.key} ${res.beat.minor ? 'minor' : 'major'}`,
        chordNow: res.chords[0],
        chordNext: res.chords[1],
        bpm: res.beat.bpm,
        tuning: guitar.midis,
        flats: keyPrefersFlats(res.beat.key, res.beat.minor),
      })
    }
    setStatus(`✓ ${res.summary}`)
  }

  const handleStyleSwap = (targetStyleId: string) => {
    setErr('')
    const swapped = styleSwapCurrentBeat(beat, targetStyleId, { role: promptRole })
    onApplyBeat(swapped.beat, true)
    setStatus(`✓ ${swapped.summary}`)
  }

  // ── Tab 3: Google Lyria RealTime (FREE Gemini API Key Live Streaming Jam!)
  const lyriaRef = useRef<LyriaRealTimeSession | null>(null)
  const [liveState, setLiveState] = useState<'idle' | 'connecting' | 'playing' | 'paused' | 'error'>('idle')
  const [liveVibes, setLiveVibes] = useState(() => LIVE_VIBE_PRESETS.map(v => ({ ...v })))
  const [customLivePrompt, setCustomLivePrompt] = useState('')
  const [liveDensity, setLiveDensity] = useState(0.55)
  const [liveBrightness, setLiveBrightness] = useState(0.55)
  const [liveVol, setLiveVol] = useState(0.85)

  useEffect(() => () => { lyriaRef.current?.stop() }, [])

  const currentLivePrompts = (): WeightedPrompt[] => {
    const list: WeightedPrompt[] = liveVibes.filter(v => v.weight > 0.02).map(v => ({ text: v.prompt, weight: v.weight }))
    if (customLivePrompt.trim()) list.push({ text: customLivePrompt.trim(), weight: 1.0 })
    if (!list.length) list.push({ text: 'warm live band backing groove for guitar soloing', weight: 1.0 })
    return list
  }

  const startLyriaLive = () => {
    setErr('')
    const key = getGeminiApiKey()
    if (!key) {
      setErr('Paste your FREE Google AI Studio (Gemini) API key above first!')
      return
    }
    const sess = lyriaRef.current ?? (lyriaRef.current = new LyriaRealTimeSession())
    sess.onStatus = m => setStatus(m)
    sess.onError = e => setErr(e)
    sess.onState = s => setLiveState(s)
    sess.connect(key, currentLivePrompts(), {
      bpm: beat.bpm,
      key: beat.key,
      minor: beat.minor,
      density: liveDensity,
      brightness: liveBrightness,
      guidance: 4.0,
    })
    sess.setVolume(liveVol)
  }

  const updateLiveVibe = (idx: number, w: number) => {
    setLiveVibes(prev => {
      const next = prev.map((v, i) => (i === idx ? { ...v, weight: w } : v))
      if (lyriaRef.current && liveState === 'playing') {
        const active: WeightedPrompt[] = next.filter(v => v.weight > 0.02).map(v => ({ text: v.prompt, weight: v.weight }))
        if (customLivePrompt.trim()) active.push({ text: customLivePrompt.trim(), weight: 1.0 })
        lyriaRef.current.sendPrompts(active)
      }
      return next
    })
  }

  // ── Tab 4: Full Vocal Song (Free Gemini App Bridge + MP3 Import + Stems + Paid Lyria 3.5 Slot)
  const [vocalGenre, setVocalGenre] = useState('Indie Soul Rock')
  const [vocalIdea, setVocalIdea] = useState('Warm guitars, deep groove, anthemic sing-along chorus')
  const [vocalInstrumental, setVocalInstrumental] = useState(false)
  const [customLyrics, setCustomLyrics] = useState('')
  const [usePaidLyria35, setUsePaidLyria35] = useState(false)
  const [lyriaBusy, setLyriaBusy] = useState(false)
  const [importedSongBuf, setImportedSongBuf] = useState<AudioBuffer | null>(null)
  const [importedInfo, setImportedInfo] = useState<DetectedRiffInfo | null>(null)
  const [importedLyrics, setImportedLyrics] = useState('')
  const [stems, setStems] = useState<{ voice: Float32Array[]; rest: Float32Array[]; sr: number } | null>(null)
  const [stemProgress, setStemProgress] = useState('')
  const [stemPlayMode, setStemPlayMode] = useState<'full' | 'backing' | 'vocals'>('full')
  const stemPlayerRef = useRef<AudioBufferSourceNode | null>(null)
  const [stemPlaying, setStemPlaying] = useState(false)

  useEffect(() => () => {
    try { stemPlayerRef.current?.stop() } catch { /* noop */ }
  }, [])

  const currentChords = useMemo(
    () => beatChords(beat).filter((c): c is NonNullable<typeof c> => !!c).map(c => c.name),
    [beat],
  )

  const blueprintPrompt = useMemo(
    () => buildSongBlueprintPrompt({
      idea: vocalIdea,
      genre: vocalGenre,
      key: beat.key,
      minor: beat.minor,
      bpm: beat.bpm,
      chords: currentChords,
      instrumental: vocalInstrumental,
      customLyrics,
    }),
    [beat.bpm, beat.key, beat.minor, currentChords, customLyrics, vocalGenre, vocalIdea, vocalInstrumental],
  )

  const handleCopyBlueprint = async () => {
    try {
      await navigator.clipboard.writeText(blueprintPrompt)
      setStatus('✓ Copied Song Blueprint! Paste it into the free Gemini App (Create Music) or Flow Music, download the MP3, and import it right below!')
    } catch {
      setStatus('Select & copy the blueprint prompt below to paste into Gemini App / Flow Music!')
    }
  }

  const handlePaidLyriaGenerate = async () => {
    setErr('')
    setLyriaBusy(true)
    setStatus('Generating studio song with Google Lyria 3.5 (~25–40s)…')
    try {
      const res = await generateLyria35Song(blueprintPrompt, getGeminiApiKey())
      setImportedLyrics(res.lyrics)
      const { buf, info } = await decodeAndAnalyzeSongFile(res.audioBlob, beat.bpm)
      setImportedSongBuf(buf)
      setImportedInfo(info)
      setStems(null)
      setStatus(`✓ Lyria 3.5 song ready! Detected ${info.key}${info.minor ? 'm' : ''} · ${info.bpm} BPM · ${info.chords.slice(0, 4).join(' → ')}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Lyria 3.5 request failed')
    } finally {
      setLyriaBusy(false)
    }
  }

  const handleImportSongMp3 = async (file: File) => {
    setErr('')
    setStatus(`Analyzing "${file.name}" for Key, BPM & Chords…`)
    try {
      const { buf, info } = await decodeAndAnalyzeSongFile(file, beat.bpm)
      setImportedSongBuf(buf)
      setImportedInfo(info)
      setStems(null)
      publishFloat('studio', {
        title: file.name.replace(/\.[^.]+$/, ''),
        keyName: `${info.key} ${info.minor ? 'minor' : 'major'}`,
        chordNow: info.chords[0],
        chordNext: info.chords[1],
        bpm: info.bpm,
        tuning: guitar.midis,
        flats: keyPrefersFlats(info.key, info.minor),
      })
      setStatus(`✓ Imported "${file.name}" · ${info.key}${info.minor ? 'm' : ''} · ${info.bpm} BPM · ${info.chords.slice(0, 4).join(' → ')}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not decode MP3/WAV file')
    }
  }

  const handleSplitStems = async () => {
    if (!importedSongBuf) return
    setErr('')
    setStemProgress('Loading on-device Demucs stem splitter…')
    try {
      const res = await splitSongStems(importedSongBuf, (f, note) => {
        setStemProgress(`${Math.round(f * 100)}% · ${note}`)
      })
      setStems({ voice: res.voice, rest: res.rest, sr: res.sr })
      setStemProgress('')
      setStatus('✓ Stems ready! Switch between Full Mix, Backing Only (mute vocals), or Vocals Only!')
    } catch (e) {
      setStemProgress('')
      setErr(e instanceof Error ? e.message : 'Stem separation failed')
    }
  }

  const togglePlayImported = (mode: 'full' | 'backing' | 'vocals' = stemPlayMode) => {
    if (stemPlaying) {
      try { stemPlayerRef.current?.stop() } catch { /* noop */ }
      stemPlayerRef.current = null
      setStemPlaying(false)
      return
    }
    if (!importedSongBuf) return
    const ctx = audio()
    void ctx.resume()
    let playBuf = importedSongBuf
    if (stems && mode !== 'full') {
      const chans = mode === 'vocals' ? stems.voice : stems.rest
      playBuf = ctx.createBuffer(chans.length, chans[0].length, stems.sr)
      chans.forEach((ch, idx) => playBuf.getChannelData(idx).set(ch))
    }
    const src = ctx.createBufferSource()
    src.buffer = playBuf
    src.connect(masterInput())
    src.onended = () => setStemPlaying(false)
    src.start()
    stemPlayerRef.current = src
    setStemPlayMode(mode)
    setStemPlaying(true)
  }

  return (
    <div className="stack" style={{ gap: 10 }} data-testid="ai-song-creator">
      {/* Sub-tabs */}
      <div className="gb-tabs" role="tablist" style={{ flexWrap: 'wrap', width: '100%' }}>
        {([
          ['riff', '🎸 Riff → Song'],
          ['prompt', '✨ Prompt & Cover'],
          ['lyria-live', '🌊 Lyria Live (Free Key)'],
          ['vocal-song', '🎤 Vocal Song & Stems'],
        ] as [CreatorTab, string][]).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`gb-tab${tab === id ? ' active' : ''}`}
            onClick={() => { setTab(id); setErr('') }}
            data-testid={`aisc-tab-${id}`}
          >
            {label}
          </button>
        ))}
      </div>

      {err && (
        <div style={{ padding: '7px 10px', borderRadius: 8, background: 'rgba(244,63,94,0.16)', border: '1px solid rgba(251,113,133,0.45)', color: '#fecdd3', fontSize: 12 }}>
          {err}
        </div>
      )}
      {status && (
        <div style={{ padding: '7px 10px', borderRadius: 8, background: 'rgba(34,211,238,0.12)', border: '1px solid rgba(34,211,238,0.32)', color: '#a5f3fc', fontSize: 12 }} role="status">
          {status}
        </div>
      )}

      {/* ── TAB 1: RIFF -> SONG (100% FREE OFFLINE) ── */}
      {tab === 'riff' && (
        <div className="stack" style={{ gap: 10 }} data-testid="aisc-panel-riff">
          <p className="small" style={{ margin: 0, color: '#cbd5e1' }}>
            <b>100% Free & Offline:</b> Record 4–8 bars of your guitar (or upload a riff). KGuitar detects your <b>Key, BPM & Chords</b> and builds a full Drums + Bass + Keys band wrapped right around your playing!
          </p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className={`gb-hw-btn${riffRec ? ' rec-on' : ' play-on'}`}
              onClick={() => void toggleRiffRecord()}
              data-testid="aisc-riff-rec-btn"
            >
              {riffRec ? '■ Stop & Analyze Riff' : '● Record Guitar Riff'}
            </button>
            <label className="gb-hw-btn" style={{ cursor: 'pointer' }}>
              📂 Upload Riff (WAV/MP3)
              <input
                type="file"
                accept="audio/*"
                style={{ display: 'none' }}
                onChange={e => { const f = e.target.files?.[0]; if (f) void handleRiffFileUpload(f) }}
              />
            </label>
          </div>

          {riffInfo && (
            <div style={{ padding: 10, borderRadius: 10, background: '#1c202a', border: '1px solid rgba(56,189,248,0.35)' }}>
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                <strong style={{ color: '#7dd3fc' }}>
                  Detected: {riffInfo.key}{riffInfo.minor ? 'm' : ''} · {riffInfo.bpm} BPM
                </strong>
                <span className="small" style={{ color: '#e2e8f0' }}>
                  Chords: <b>{riffInfo.chords.slice(0, 6).join(' → ')}</b>
                </span>
              </div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <select className="gb-hw-btn" value={riffStyle} onChange={e => setRiffStyle(e.target.value)}>
                  {AI_STYLES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
                <select className="gb-hw-btn" value={riffEnergy} onChange={e => setRiffEnergy(e.target.value as JamEnergy)}>
                  <option value="chill">Chill</option>
                  <option value="groove">Groove</option>
                  <option value="drive">Drive</option>
                </select>
                <select className="gb-hw-btn" value={riffRole} onChange={e => setRiffRole(e.target.value as JamRole)}>
                  <option value="lead">I play Lead</option>
                  <option value="rhythm">I play Rhythm</option>
                  <option value="drums">Drums Focus</option>
                </select>
                <label className="row small" style={{ gap: 5, color: '#cbd5e1' }}>
                  <input type="checkbox" checked={keepMyGuitar} onChange={e => setKeepMyGuitar(e.target.checked)} />
                  Keep my guitar on Looper Track 1
                </label>
              </div>
              <div className="row" style={{ marginTop: 10, gap: 8 }}>
                <button type="button" className="gb-hw-btn accent-on" onClick={() => void handleBuildAroundRiff()}>
                  ✨ Build Full Band Around My Riff
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: PROMPT-TO-SONG & 1-TAP STYLE-SWAP COVERS (100% FREE OFFLINE) ── */}
      {tab === 'prompt' && (
        <div className="stack" style={{ gap: 10 }} data-testid="aisc-panel-prompt">
          <label className="stack" style={{ gap: 4 }}>
            <span className="small" style={{ color: '#cbd5e1', fontWeight: 700 }}>Describe the song you want (100% Free & Offline · Editable Stems):</span>
            <textarea
              className="input"
              rows={2}
              value={promptText}
              onChange={e => setPromptText(e.target.value)}
              placeholder="e.g. gritty Delta blues in E minor at 84 BPM, slow build into a big chorus"
              data-testid="aisc-prompt-input"
            />
          </label>

          <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <select className="gb-hw-btn" value={promptKey} onChange={e => setPromptKey(e.target.value)} aria-label="Prompt key">
              {KEYS.map(k => <option key={k} value={k}>Key: {k}</option>)}
            </select>
            <button type="button" className={`gb-hw-btn${promptMinor ? ' accent-on' : ''}`} onClick={() => setPromptMinor(m => !m)}>
              {promptMinor ? 'Minor' : 'Major'}
            </button>
            <label className="gb-led-readout" style={{ gap: 4 }}>
              <span>BPM</span>
              <input
                type="number" min={50} max={200} value={promptBpm}
                onChange={e => setPromptBpm(Math.max(50, Math.min(200, Number(e.target.value) || 100)))}
                style={{ width: 46, background: 'transparent', border: 'none', color: '#7dd3fc', font: 'inherit' }}
              />
            </label>
            <select className="gb-hw-btn" value={promptShape} onChange={e => setPromptShape(e.target.value as SongShape)}>
              <option value="song">Full Song (Intro/Verse/Chorus/Solo)</option>
              <option value="loop">Simple 4-Bar Loop</option>
            </select>
            <select className="gb-hw-btn" value={promptRole} onChange={e => setPromptRole(e.target.value as JamRole)}>
              <option value="lead">I play Lead</option>
              <option value="rhythm">I play Rhythm</option>
            </select>
          </div>

          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="gb-hw-btn play-on"
              onClick={handleGenerateOfflinePrompt}
              data-testid="aisc-prompt-generate-btn"
            >
              ✨ Generate Song Into Beat Maker
            </button>
            <button type="button" className="gb-hw-btn" onClick={onClose}>Back to Pads</button>
          </div>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10 }}>
            <div className="small" style={{ color: '#cbd5e1', fontWeight: 700, marginBottom: 6 }}>
              🔄 1-Tap Style-Swap ("Cover" Your Current Chords in a New Genre):
            </div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {QUICK_COVER_STYLES.map(cs => (
                <button
                  key={cs.id}
                  type="button"
                  className="gb-hw-btn"
                  style={{ minHeight: 30, fontSize: 11.5 }}
                  onClick={() => handleStyleSwap(cs.id)}
                  data-testid={`aisc-cover-${cs.id}`}
                >
                  {cs.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: GOOGLE LYRIA REALTIME (WORKS ON FREE GEMINI API KEY!) ── */}
      {tab === 'lyria-live' && (
        <div className="stack" style={{ gap: 10 }} data-testid="aisc-panel-lyria-live">
          <p className="small" style={{ margin: 0, color: '#cbd5e1' }}>
            <b>Google Lyria RealTime:</b> Infinite live-streaming AI instrumental backing band locked to <b>{beat.key}{beat.minor ? 'm' : ''} · {beat.bpm} BPM</b>. Works with your <b>FREE Google AI Studio (Gemini) API key</b>!
          </p>

          {/* Compact Gemini API key box (shared with Settings -> AI helper) */}
          <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap', padding: '6px 8px', borderRadius: 10, background: '#1c202a', border: '1px solid rgba(255,255,255,0.08)' }}>
            <span className="small" style={{ color: hasKey ? '#34d399' : '#fbbf24', fontWeight: 700 }}>
              {hasKey ? '✓ Gemini Key Saved' : '🔑 Gemini API Key (Free at aistudio.google.com):'}
            </span>
            <input
              type="password"
              className="input"
              placeholder="Paste free Gemini API key…"
              value={apiKeyDraft}
              onChange={e => setApiKeyDraft(e.target.value)}
              style={{ flex: 1, minWidth: 160 }}
              data-testid="aisc-gemini-key-input"
            />
            <button type="button" className="gb-hw-btn" onClick={handleSaveKey}>Save Key</button>
          </div>

          <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {liveState !== 'playing' ? (
              <button type="button" className="gb-hw-btn play-on" onClick={startLyriaLive} data-testid="aisc-lyria-start">
                {liveState === 'connecting' ? 'Connecting…' : '🌊 Start Live AI Jam Stream'}
              </button>
            ) : (
              <>
                <button type="button" className="gb-hw-btn rec-on" onClick={() => lyriaRef.current?.stop()}>
                  ■ Stop Stream
                </button>
                <button type="button" className="gb-hw-btn" onClick={() => lyriaRef.current?.pause()}>
                  ⏸ Pause
                </button>
              </>
            )}
            <label className="small row" style={{ gap: 6, color: '#cbd5e1' }}>
              Vol
              <input
                type="range" min={0} max={1.2} step={0.05} value={liveVol}
                onChange={e => { const v = Number(e.target.value); setLiveVol(v); lyriaRef.current?.setVolume(v) }}
                style={{ width: 80 }}
              />
            </label>
          </div>

          {/* Live Weighted Vibe Mixers */}
          <div className="gb-tweak-grid">
            {liveVibes.map((v, idx) => (
              <label key={v.label} className="gb-knob-card">
                <div className="gb-knob-top">
                  <span>{v.label}</span>
                  <span className="gb-knob-val">{Math.round(v.weight * 100)}%</span>
                </div>
                <input
                  type="range" min={0} max={1.5} step={0.05} value={v.weight}
                  onChange={e => updateLiveVibe(idx, Number(e.target.value))}
                />
              </label>
            ))}
          </div>

          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <label className="gb-knob-card" style={{ flex: 1, minWidth: 140 }}>
              <div className="gb-knob-top"><span>Density</span><span className="gb-knob-val">{Math.round(liveDensity * 100)}%</span></div>
              <input type="range" min={0.1} max={1} step={0.05} value={liveDensity} onChange={e => {
                const d = Number(e.target.value); setLiveDensity(d)
                lyriaRef.current?.sendConfig({ bpm: beat.bpm, key: beat.key, minor: beat.minor, density: d, brightness: liveBrightness, guidance: 4 })
              }} />
            </label>
            <label className="gb-knob-card" style={{ flex: 1, minWidth: 140 }}>
              <div className="gb-knob-top"><span>Brightness</span><span className="gb-knob-val">{Math.round(liveBrightness * 100)}%</span></div>
              <input type="range" min={0.1} max={1} step={0.05} value={liveBrightness} onChange={e => {
                const br = Number(e.target.value); setLiveBrightness(br)
                lyriaRef.current?.sendConfig({ bpm: beat.bpm, key: beat.key, minor: beat.minor, density: liveDensity, brightness: br, guidance: 4 })
              }} />
            </label>
          </div>

          <input
            className="input"
            placeholder="Optional live vibe blend (e.g. 'slide resonator guitar + brushed snare')…"
            value={customLivePrompt}
            onChange={e => setCustomLivePrompt(e.target.value)}
            onBlur={() => { if (liveState === 'playing') lyriaRef.current?.sendPrompts(currentLivePrompts()) }}
          />
        </div>
      )}

      {/* ── TAB 4: FULL VOCAL SONG (FREE GEMINI APP BRIDGE + PAID LYRIA 3.5 SLOT + STEMS) ── */}
      {tab === 'vocal-song' && (
        <div className="stack" style={{ gap: 10 }} data-testid="aisc-panel-vocal">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 140 }}
              value={vocalGenre}
              onChange={e => setVocalGenre(e.target.value)}
              placeholder="Genre (e.g. Indie Folk Rock, Soul Blues)"
            />
            <button
              type="button"
              className={`gb-hw-btn${vocalInstrumental ? ' accent-on' : ''}`}
              onClick={() => setVocalInstrumental(v => !v)}
            >
              {vocalInstrumental ? 'Instrumental Only' : '🎤 With Vocals'}
            </button>
          </div>

          <input
            className="input"
            value={vocalIdea}
            onChange={e => setVocalIdea(e.target.value)}
            placeholder="Song vibe, mood, instruments…"
          />

          {!vocalInstrumental && (
            <textarea
              className="input"
              rows={2}
              value={customLyrics}
              onChange={e => setCustomLyrics(e.target.value)}
              placeholder="Optional custom lyrics (leave blank to auto-write Verse / Chorus / Bridge)…"
            />
          )}

          {/* Free Gemini App / Flow Music Blueprint + Direct Paid Lyria 3.5 API Toggle */}
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="gb-hw-btn accent-on" onClick={() => void handleCopyBlueprint()} data-testid="aisc-copy-blueprint">
              📋 Copy Prompt for Free Gemini App / Flow Music
            </button>
            <label className="gb-hw-btn" style={{ cursor: 'pointer' }}>
              📂 Import Song MP3/WAV
              <input
                type="file"
                accept="audio/*"
                style={{ display: 'none' }}
                onChange={e => { const f = e.target.files?.[0]; if (f) void handleImportSongMp3(f) }}
              />
            </label>
          </div>

          {/* Ready-to-flip Paid Lyria 3.5 Direct API Slot */}
          <div style={{ padding: '8px 10px', borderRadius: 10, background: '#1b1f29', border: '1px solid rgba(255,255,255,0.09)' }}>
            <label className="row small" style={{ gap: 6, color: '#e2e8f0', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={usePaidLyria35}
                onChange={e => setUsePaidLyria35(e.target.checked)}
                data-testid="aisc-paid-lyria-toggle"
              />
              <b>Direct Lyria 3.5 API Slot</b>
              <span style={{ color: '#94a3b8' }}>(Optional paid Gemini API key · ~$0.08/full vocal song)</span>
            </label>
            {usePaidLyria35 && (
              <div className="row" style={{ marginTop: 8, gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="gb-hw-btn play-on"
                  disabled={lyriaBusy}
                  onClick={() => void handlePaidLyriaGenerate()}
                  data-testid="aisc-lyria35-generate"
                >
                  {lyriaBusy ? '⏳ Generating Full Song…' : '✨ Generate Direct via Lyria 3.5 API'}
                </button>
              </div>
            )}
          </div>

          {/* Imported / Generated Song Player + Auto-Chords + Demucs Stem Splitter */}
          {importedSongBuf && importedInfo && (
            <div style={{ padding: 10, borderRadius: 10, background: '#1c202a', border: '1px solid rgba(52,211,153,0.35)' }}>
              <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                <strong style={{ color: '#34d399' }}>
                  Song Ready · {importedInfo.key}{importedInfo.minor ? 'm' : ''} · {importedInfo.bpm} BPM
                </strong>
                <span className="small" style={{ color: '#cbd5e1' }}>
                  Chords: <b>{importedInfo.chords.slice(0, 6).join(' → ')}</b>
                </span>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className={`gb-hw-btn${stemPlaying && stemPlayMode === 'full' ? ' rec-on' : ' play-on'}`} onClick={() => togglePlayImported('full')}>
                  {stemPlaying ? '■ Stop' : '▶ Play Full Mix'}
                </button>
                {!stems ? (
                  <button type="button" className="gb-hw-btn accent-on" onClick={() => void handleSplitStems()} disabled={!!stemProgress}>
                    {stemProgress || '✂️ Split Stems (Remove Vocals / Isolate Backing)'}
                  </button>
                ) : (
                  <>
                    <button type="button" className={`gb-hw-btn${stemPlayMode === 'backing' ? ' accent-on' : ''}`} onClick={() => togglePlayImported('backing')}>
                      🎸 Backing Only
                    </button>
                    <button type="button" className={`gb-hw-btn${stemPlayMode === 'vocals' ? ' accent-on' : ''}`} onClick={() => togglePlayImported('vocals')}>
                      🎤 Vocals Only
                    </button>
                  </>
                )}
              </div>
              {importedLyrics && (
                <pre style={{ marginTop: 8, padding: 8, borderRadius: 8, background: '#11141b', color: '#cbd5e1', fontSize: 11, maxHeight: 110, overflowY: 'auto', whiteSpace: 'pre-wrap' }}>
                  {importedLyrics}
                </pre>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
