// Voice Studio: Speaker-first Vochlea-inspired Voice → Beats, Sounds & Synths studio for KGuitar.
// Designed to work great on phone/tablet speakers with NO headphones (silent visual+haptic capture or
// Soft Guide + hardware echo cancellation -> instant quantized playback on speakers), plus an optional
// Headphones Live Monitor toggle when you want real-time synth/drum audio as you perform!
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio, backingMaster, keepAwake, masterInput, setBackingMaster } from '../audio/engine'
import { KITS, playDrum, prepareKit, type KitId, type Voice } from '../audio/drums'
import { openInput, type OpenedInput } from '../audio/input'
import type { Handle } from '../audio/pluck'
import { haptic } from '../audio/tapFeel'
import { strumMachine } from '../audio/strumMachine'
import { BackingVolumeBar } from '../jam/BackingVolumeBar'
import { useInstrument } from '../instrument'
import { usePersist } from '../components/Controls'
import { openFloatingCard } from '../float/bus'
import { openInPlay } from '../nav'
import { saveSong } from '../tabs/library'
import { VocalTracker } from '../sing/vocalEngine'
import { SHARPS, midiName, noteToMidi, pc } from '../theory/notes'
import { SyncPromptChip } from '../link/CourseReturnBar'
import { UseThisInMenu } from '../link/UseThisInMenu'
import { loadBeat, onBeatChange, pushBeat, setBars, type Beat } from './beat'
import { allInstrs, loadInstr, playInstr, type Voicing } from './sounds'
import { StudioTransport } from './transport'
import {
  BEATBOX_SLOTS,
  VOICE_SCALES,
  VOICE_SYNTH_PRESETS,
  VoiceNoteStabilizer,
  allowedPcsForScale,
  analyzeVowelFromBins,
  buildTrainedTrigger,
  buildVoiceChord,
  classifyBeatboxHit,
  commitBeatboxHitsToBeat,
  detectSungKey,
  estimateBeatboxBpm,
  extractBeatboxFeature,
  loadVoiceProfile,
  rmsToVelocity,
  saveVoiceProfile,
  voiceChordsToStrumChart,
  voiceMelodyToGuitarSongDoc,
  type BeatboxFeature,
  type RecordedBeatboxHit,
  type RecordedVoiceNote,
  type VoiceBendMode,
  type VoiceChordMode,
  type VoiceStudioMode,
  type VoiceStudioProfile,
  type VowelShape,
} from './voiceSynthEngine'
import {
  applyGrooveTightness,
  buildAdvancedVoiceTrack,
  buildVocalChopPads,
  buildVoiceSynthPad,
  cleanBeatboxHits,
  cleanVoiceNotes,
  drumifyOnsetsToBeat,
  fitMidiToRegister,
  loadNamedProfiles,
  playFloatSample,
  renderVocalEffect,
  saveNamedProfiles,
  saveVocalSamplesToBeatPads,
  type ArpMode,
  type ArpRate,
  type ChordRhythm,
  type DrumifyStyle,
  type InputSource,
  type NamedVoiceProfile,
  type VocalChopSlice,
  type VocoderPreset,
  type VoicePadSample,
  type VoiceRegister,
  type VowelFxTarget,
} from './voiceProFx'

type MonitorMode = 'speaker' | 'headphones'
type SpeakerGuide = 'visual' | 'soft'

export interface VoiceSynthStudioProps {
  /** Compact layout when opened inside a floating popup card over another screen. */
  compact?: boolean
  /** Optional external Beat Maker beat & callbacks when embedded inside StudioScreen. */
  beat?: Beat
  playing?: boolean
  onTogglePlay?: () => void
  onUpdateBeat?: (next: Beat, autoPlay?: boolean) => void
  onOpenStage?: () => void
  onOpenBeatStudio?: () => void
}

const WHEEL_NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const FIX_DRUM_CYCLE: Voice[] = ['kick', 'snare', 'hat', 'open', 'clap', 'rim']

export function VoiceSynthStudio({
  compact = false,
  beat: extBeat,
  playing: extPlaying,
  onTogglePlay: extTogglePlay,
  onUpdateBeat: extUpdateBeat,
  onOpenStage,
  onOpenBeatStudio,
}: VoiceSynthStudioProps) {
  const inst = useInstrument()
  const [localBeat, setLocalBeat] = useState<Beat>(() => extBeat ?? loadBeat())
  const beat = extBeat ?? localBeat
  const [localPlaying, setLocalPlaying] = useState(false)
  const playing = extPlaying ?? localPlaying

  // Keep localBeat synced if Beat Maker updates elsewhere (floating popup mode)
  useEffect(() => {
    if (extBeat) return
    return onBeatChange(b => setLocalBeat(b))
  }, [extBeat])

  // Own lightweight StudioTransport only when floating/standalone (outside StudioScreen)
  const ownTransportRef = useRef<StudioTransport | null>(null)
  useEffect(() => {
    if (extTogglePlay) return
    const tr = new StudioTransport(loadBeat())
    tr.setBeat(loadBeat())
    ownTransportRef.current = tr
    return () => {
      tr.stop()
      ownTransportRef.current = null
    }
  }, [extTogglePlay])

  useEffect(() => {
    if (ownTransportRef.current) ownTransportRef.current.setBeat(beat)
  }, [beat])

  const startPlayback = useCallback((b?: Beat) => {
    const target = b ?? beat
    if (extUpdateBeat && b) {
      extUpdateBeat(target, true)
      return
    }
    if (extTogglePlay) {
      if (!playing) extTogglePlay()
      return
    }
    const tr = ownTransportRef.current
    if (!tr) return
    tr.setBeat(target)
    void prepareKit(target.kit).then(() => {
      tr.start(0)
      setLocalPlaying(true)
    })
  }, [beat, extTogglePlay, extUpdateBeat, playing])

  const stopPlayback = useCallback(() => {
    if (extTogglePlay) {
      if (playing) extTogglePlay()
      return
    }
    ownTransportRef.current?.stop()
    setLocalPlaying(false)
  }, [extTogglePlay, playing])

  const commitBeat = useCallback((next: Beat, autoPlay = false) => {
    if (extUpdateBeat) {
      extUpdateBeat(next, autoPlay)
    } else {
      pushBeat(next)
      setLocalBeat(next)
      if (autoPlay) startPlayback(next)
    }
  }, [extUpdateBeat, startPlayback])

  // ---- Voice Studio persisted settings ----
  const [mode, setMode] = usePersist<VoiceStudioMode>('voiceStudioMode', 'beatbox')
  const [inputSource, setInputSource] = usePersist<InputSource>('voiceInputSource', 'voice')
  const [monitorMode, setMonitorMode] = usePersist<MonitorMode>('voiceMonitorMode', 'speaker')
  const [speakerGuide, setSpeakerGuide] = usePersist<SpeakerGuide>('voiceSpeakerGuide', 'visual')
  const [quantSteps, setQuantSteps] = usePersist<1 | 2 | 4>('voiceQuant', 1)
  const [replaceDrums, setReplaceDrums] = usePersist<boolean>('voiceReplaceDrums', false)
  const [freeTime, setFreeTime] = usePersist<boolean>('voiceFreeTime', false)

  // Pack 1 & Pack 5: Anti-glitch, Register, Groove Tightness, Drumify, Named Profiles
  const [voiceRegister, setVoiceRegister] = usePersist<VoiceRegister>('voiceRegister', 'mid')
  const [grooveTightness, setGrooveTightness] = usePersist<number>('voiceTightness', 0.85)
  const [drumifyMode, setDrumifyMode] = usePersist<boolean>('voiceDrumifyOn', false)
  const [drumifyStyle, setDrumifyStyle] = usePersist<DrumifyStyle>('voiceDrumifyStyle', 'rock')
  const [profiles, setProfiles] = useState<NamedVoiceProfile[]>(() => loadNamedProfiles())
  const [activeProfileId, setActiveProfileId] = usePersist<string>('voiceActiveProfileId', 'default')
  const [roomFloor, setRoomFloor] = useState<number>(() => {
    const p = loadNamedProfiles().find(x => x.id === 'default')
    return p?.roomFloor ?? 0.012
  })
  const [calibratingRoom, setCalibratingRoom] = useState(false)

  // Synth / Melodic settings + Pack 2 (Arp, Chord Rhythms, Breath ENV, Vowel FX Target)
  const [instrId, setInstrId] = usePersist<string>('voiceInstrId', 'moogbass')
  const [octaveShift, setOctaveShift] = usePersist<number>('voiceOctave', -1)
  const [rootPc, setRootPc] = usePersist<number>('voiceKeyPc', 9) // A
  const [scaleId, setScaleId] = usePersist<string>('voiceScaleId', 'minor pentatonic')
  const [customPcs, setCustomPcs] = useState<number[] | null>(null)
  const [chordMode, setChordMode] = usePersist<VoiceChordMode>('voiceChordMode', 'single')
  const [voicing, setVoicing] = usePersist<Voicing>('voiceVoicing', 'close')
  const [bendMode, setBendMode] = usePersist<VoiceBendMode>('voiceBendMode', 'anchor')
  const [vowelWah, setVowelWah] = usePersist<boolean>('voiceVowelWah', true)
  const [vowelTarget, setVowelTarget] = usePersist<VowelFxTarget>('voiceVowelTarget', 'wah')
  const [arpMode, setArpMode] = usePersist<ArpMode>('voiceArpMode', 'off')
  const [arpRate, setArpRate] = usePersist<ArpRate>('voiceArpRate', '8th')
  const [chordRhythm, setChordRhythm] = usePersist<ChordRhythm>('voiceChordRhythm', 'pad')
  const [breathEnv, setBreathEnv] = usePersist<boolean>('voiceBreathEnv', true)

  // Pack 3 & Pack 4: Vocoder / Talkbox / Choir / Robot + Voice Pad & Vocal Chops
  const [vocoderPreset, setVocoderPreset] = usePersist<VocoderPreset>('voiceVocoderPreset', 'vocoder')
  const [vocoderWet, setVocoderWet] = usePersist<number>('voiceVocoderWet', 0.88)
  const [recordingClip, setRecordingClip] = useState(false)
  const [rawClip, setRawClip] = useState<{ data: Float32Array; sr: number } | null>(null)
  const [processedClip, setProcessedClip] = useState<{ data: Float32Array; sr: number; preset: VocoderPreset } | null>(null)
  const [voicePad, setVoicePad] = useState<VoicePadSample | null>(null)
  const [vocalChops, setVocalChops] = useState<VocalChopSlice[]>([])

  // Beatbox profile & enabled slots
  const [profile, setProfile] = useState<VoiceStudioProfile>(() => loadVoiceProfile())
  const [enabledVoices, setEnabledVoices] = useState<Voice[]>(() =>
    BEATBOX_SLOTS.filter(s => s.defaultEnabled).map(s => s.voice),
  )

  // Live session & UI state
  const [micOn, setMicOn] = useState(false)
  const [recording, setRecording] = useState(false)
  const [countInNum, setCountInNum] = useState(0)
  const [recBeatIdx, setRecBeatIdx] = useState(0)
  const [trainingVoice, setTrainingVoice] = useState<Voice | null>(null)
  const [trainCount, setTrainCount] = useState(0)
  const [detectingKey, setDetectingKey] = useState(false)
  const [flashVoice, setFlashVoice] = useState<Voice | null>(null)
  const [liveMidi, setLiveMidi] = useState<number | null>(null)
  const [liveSymbol, setLiveSymbol] = useState('—')
  const [liveVowel, setLiveVowel] = useState<VowelShape>('aaa')
  const [liveCutoff, setLiveCutoff] = useState(1800)
  const [liveRms, setLiveRms] = useState(0)
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')

  // Last recorded takes (for Tap-to-Fix editors + 1-tap bridges to Guitar Tab / Strum Machine!)
  const [lastHits, setLastHits] = useState<RecordedBeatboxHit[]>([])
  const [lastNotes, setLastNotes] = useState<RecordedVoiceNote[]>([])
  const [lastChords, setLastChords] = useState<string[]>([])

  const scaleObj = useMemo(() => VOICE_SCALES.find(s => s.id === scaleId) ?? VOICE_SCALES[2], [scaleId])
  const allowedPcs = useMemo(() => allowedPcsForScale(rootPc, scaleId, customPcs), [rootPc, scaleId, customPcs])
  const allowedSet = useMemo(() => new Set(allowedPcs), [allowedPcs])
  const allInstruments = useMemo(() => allInstrs(), [])
  const effectiveRegister: VoiceRegister = inputSource === 'guitar' ? 'guitar' : voiceRegister

  // Preload active drum kit & synth instrument
  useEffect(() => { void prepareKit(beat.kit) }, [beat.kit])
  useEffect(() => { void loadInstr(instrId) }, [instrId])

  // Sync active named profile updates cleanly
  const syncActiveNamedProfile = useCallback((nextProf: VoiceStudioProfile, nextFloor = roomFloor) => {
    setProfiles(prev => {
      const updated = prev.map(p =>
        p.id === activeProfileId
          ? { ...p, triggers: nextProf.triggers, sensitivity: nextProf.sensitivity, roomFloor: nextFloor, updatedAt: Date.now() }
          : p,
      )
      saveNamedProfiles(updated)
      return updated
    })
  }, [activeProfileId, roomFloor])

  const switchNamedProfile = (id: string) => {
    setActiveProfileId(id)
    const found = profiles.find(p => p.id === id)
    if (!found) return
    const nextProf: VoiceStudioProfile = {
      version: 1,
      triggers: found.triggers ?? {},
      sensitivity: found.sensitivity ?? 0.6,
      updatedAt: found.updatedAt || Date.now(),
    }
    saveVoiceProfile(nextProf)
    setProfile(nextProf)
    setRoomFloor(found.roomFloor ?? 0.012)
    setStatus(`Switched profile → "${found.name}"`)
  }

  const saveNewNamedProfile = () => {
    const label = window.prompt('Name for this Voice Studio profile (e.g. "Quiet Room" or "Hip-Hop Kit"):')?.trim()
    if (!label) return
    const id = `vp-${Date.now().toString(36)}`
    const item: NamedVoiceProfile = {
      id,
      name: label.slice(0, 28),
      triggers: { ...profile.triggers },
      sensitivity: profile.sensitivity,
      roomFloor,
      updatedAt: Date.now(),
    }
    const nextList = [...profiles, item].slice(-12)
    saveNamedProfiles(nextList)
    setProfiles(nextList)
    setActiveProfileId(id)
    setStatus(`✓ Saved profile "${item.name}" (syncs across Phone & Tablet!)`)
  }

  // ---- Mutable refs for the 60fps audio analysis loop ----
  const cfgRef = useRef({
    mode, inputSource, monitorMode, speakerGuide, quantSteps, replaceDrums, freeTime,
    instrId, octaveShift, rootPc, scaleId, customPcs, chordMode, voicing,
    bendMode, vowelWah, vowelTarget, arpMode, arpRate, chordRhythm, breathEnv,
    effectiveRegister, grooveTightness, drumifyMode, drumifyStyle, roomFloor,
    enabledVoices, profile, kit: beat.kit, bpm: beat.bpm,
    bars: beat.bars, minor: scaleObj.minor,
  })
  cfgRef.current = {
    mode, inputSource, monitorMode, speakerGuide, quantSteps, replaceDrums, freeTime,
    instrId, octaveShift, rootPc, scaleId, customPcs, chordMode, voicing,
    bendMode, vowelWah, vowelTarget, arpMode, arpRate, chordRhythm, breathEnv,
    effectiveRegister, grooveTightness, drumifyMode, drumifyStyle, roomFloor,
    enabledVoices, profile, kit: beat.kit, bpm: beat.bpm,
    bars: beat.bars, minor: scaleObj.minor,
  }

  const inputRef = useRef<OpenedInput | null>(null)
  const srcNodeRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const vowelFilterRef = useRef<BiquadFilterNode | null>(null)
  const vowelGainRef = useRef<GainNode | null>(null)
  const pcmNodeRef = useRef<ScriptProcessorNode | null>(null)
  const pcmChunksRef = useRef<Float32Array[]>([])
  const pcmCapturingRef = useRef(false)
  const pcmSrRef = useRef(48000)
  const clipTimerRef = useRef<number | null>(null)

  const trackerRef = useRef<VocalTracker | null>(null)
  const stabilizerRef = useRef(new VoiceNoteStabilizer())
  const heldHandlesRef = useRef<Handle[]>([])
  const rafRef = useRef(0)
  const recTimerRef = useRef<number | null>(null)
  const countTimerRef = useRef<number | null>(null)
  const duckRestoreVolRef = useRef<number | null>(null)

  // Live recording buffers
  const recActiveRef = useRef(false)
  const recStartMsRef = useRef(0)
  const recHitsRef = useRef<RecordedBeatboxHit[]>([])
  const recNotesRef = useRef<RecordedVoiceNote[]>([])
  const recChordsRef = useRef<string[]>([])
  const activeNoteRef = useRef<{ midi: number; startMs: number; vel: number; chordMidis: number[]; symbol: string; cutoffHz: number } | null>(null)
  const trainVoiceRef = useRef<Voice | null>(null)
  const trainSamplesRef = useRef<BeatboxFeature[]>([])
  const detectKeyRef = useRef(false)
  const detectKeyMidisRef = useRef<number[]>([])
  const calRoomRef = useRef(false)
  const calRoomSamplesRef = useRef<number[]>([])

  // Beatbox onset state
  const prevRmsRef = useRef(0)
  const lastHitAtRef = useRef(0)
  const pendingOnsetRef = useRef<{ peakRms: number; timeBuf: Float32Array; magBins: Float32Array; atMs: number } | null>(null)

  const stopHeldSynth = useCallback(() => {
    for (const h of heldHandlesRef.current) {
      try { h.stop() } catch { /* already ended */ }
    }
    heldHandlesRef.current = []
  }, [])

  const closeActiveNote = useCallback((nowMs: number) => {
    const cur = activeNoteRef.current
    if (!cur) return
    const durMs = Math.max(70, nowMs - cur.startMs)
    if (recActiveRef.current) {
      recNotesRef.current.push({
        midi: cur.midi,
        startMs: Math.max(0, cur.startMs - recStartMsRef.current),
        durMs,
        vel: cur.vel,
        chordMidis: cur.chordMidis,
        symbol: cur.symbol,
        ...(cfgRef.current.vowelWah ? { cutoffHz: cur.cutoffHz } : {}),
      })
      if (cur.symbol && cur.chordMidis.length > 1) {
        const last = recChordsRef.current[recChordsRef.current.length - 1]
        if (last !== cur.symbol) recChordsRef.current.push(cur.symbol)
      }
    }
    activeNoteRef.current = null
  }, [])

  const flushPcmCapture = useCallback((): { data: Float32Array; sr: number } | null => {
    pcmCapturingRef.current = false
    const chunks = pcmChunksRef.current
    pcmChunksRef.current = []
    if (!chunks.length) return null
    let total = 0
    for (const ch of chunks) total += ch.length
    const out = new Float32Array(total)
    let off = 0
    for (const ch of chunks) {
      out.set(ch, off)
      off += ch.length
    }
    return { data: out, sr: pcmSrRef.current }
  }, [])

  const stopMic = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = 0 }
    if (recTimerRef.current !== null) { clearInterval(recTimerRef.current); recTimerRef.current = null }
    if (countTimerRef.current !== null) { clearInterval(countTimerRef.current); countTimerRef.current = null }
    if (clipTimerRef.current !== null) { clearTimeout(clipTimerRef.current); clipTimerRef.current = null }
    stopHeldSynth()
    closeActiveNote(performance.now())
    recActiveRef.current = false
    pcmCapturingRef.current = false
    trainVoiceRef.current = null
    detectKeyRef.current = false
    calRoomRef.current = false
    try { pcmNodeRef.current?.disconnect() } catch { /* noop */ }
    try { srcNodeRef.current?.disconnect() } catch { /* noop */ }
    try { vowelFilterRef.current?.disconnect() } catch { /* noop */ }
    try { vowelGainRef.current?.disconnect() } catch { /* noop */ }
    try { inputRef.current?.stream.getTracks().forEach(t => t.stop()) } catch { /* noop */ }
    pcmNodeRef.current = null
    srcNodeRef.current = null
    analyserRef.current = null
    vowelFilterRef.current = null
    vowelGainRef.current = null
    inputRef.current = null
    if (duckRestoreVolRef.current !== null) {
      setBackingMaster(duckRestoreVolRef.current)
      duckRestoreVolRef.current = null
    }
    setMicOn(false)
    setRecording(false)
    setRecordingClip(false)
    setCountInNum(0)
    setTrainingVoice(null)
    setDetectingKey(false)
    setCalibratingRoom(false)
    setLiveMidi(null)
    setLiveRms(0)
    keepAwake(false)
  }, [closeActiveNote, stopHeldSynth])

  useEffect(() => () => stopMic(), [stopMic])

  const triggerLiveSynth = useCallback((midi: number, vel: number, cutoffHz: number) => {
    const c = cfgRef.current
    const shifted = midi + c.octaveShift * 12
    const expanded = buildVoiceChord(shifted, c.rootPc, c.minor, c.chordMode, c.voicing)
    setLiveMidi(midi)
    setLiveSymbol(expanded.symbol)

    const nowMs = performance.now()
    closeActiveNote(nowMs)
    activeNoteRef.current = {
      midi,
      startMs: nowMs,
      vel,
      chordMidis: expanded.midis,
      symbol: expanded.symbol,
      cutoffHz,
    }

    // Only emit live synth audio when in Headphones Live mode (zero speaker feedback in Speaker Mode!)
    if (c.monitorMode === 'headphones') {
      stopHeldSynth()
      const ctx = audio()
      const dest = (c.vowelWah && vowelFilterRef.current) ? vowelFilterRef.current : (vowelGainRef.current ?? masterInput())
      if (vowelFilterRef.current && c.vowelWah) {
        vowelFilterRef.current.frequency.setTargetAtTime(cutoffHz, ctx.currentTime, 0.025)
      }
      const handles: Handle[] = []
      for (const m of expanded.midis) {
        handles.push(playInstr(c.instrId, Math.max(28, Math.min(96, m)), ctx.currentTime, vel, { dest }))
      }
      heldHandlesRef.current = handles
    }
  }, [closeActiveNote, stopHeldSynth])

  const startMic = useCallback(async (forceEchoCancel?: boolean): Promise<boolean> => {
    if (inputRef.current) return true
    setErr('')
    try {
      const ctx = audio()
      if (ctx.state === 'suspended') await ctx.resume()
      // Guitar input always uses raw signal (no echo cancellation!) so tone/sustain stay crisp
      const useEcho = cfgRef.current.inputSource === 'guitar'
        ? false
        : (forceEchoCancel ?? (cfgRef.current.monitorMode === 'speaker'))
      const opened = await openInput({ echoCancel: useEcho })
      inputRef.current = opened
      const src = ctx.createMediaStreamSource(opened.stream)
      const an = ctx.createAnalyser()
      an.fftSize = 2048
      an.smoothingTimeConstant = 0.25
      src.connect(an)
      srcNodeRef.current = src
      analyserRef.current = an
      pcmSrRef.current = ctx.sampleRate

      // Silent PCM tap for Pack 3 (Vocoder/Choir) & Pack 4 (Voice Pad / Vocal Chops)
      const sp = ctx.createScriptProcessor(4096, 1, 1)
      const muteSink = ctx.createGain()
      muteSink.gain.value = 0
      sp.onaudioprocess = ev => {
        if (!pcmCapturingRef.current) return
        const ch = ev.inputBuffer.getChannelData(0)
        // Cap raw capture at ~7 seconds so phone RAM stays feather-light
        const maxChunks = Math.ceil((ctx.sampleRate * 7) / 4096)
        if (pcmChunksRef.current.length < maxChunks) {
          pcmChunksRef.current.push(new Float32Array(ch))
        }
      }
      src.connect(sp)
      sp.connect(muteSink)
      muteSink.connect(ctx.destination)
      pcmNodeRef.current = sp

      const vg = ctx.createGain()
      vg.gain.value = 1
      vg.connect(masterInput())
      vowelGainRef.current = vg

      const flt = ctx.createBiquadFilter()
      flt.type = 'lowpass'
      flt.frequency.value = 2200
      flt.Q.value = 2.4
      flt.connect(vg)
      vowelFilterRef.current = flt

      trackerRef.current = new VocalTracker(ctx.sampleRate, 2048)
      stabilizerRef.current.reset()
      prevRmsRef.current = 0
      lastHitAtRef.current = 0
      pendingOnsetRef.current = null

      const timeBuf = new Float32Array(2048)
      const dbBins = new Float32Array(an.frequencyBinCount)
      const magBins = new Float32Array(an.frequencyBinCount)
      const sr = ctx.sampleRate

      setMicOn(true)
      keepAwake(true)

      const loop = () => {
        if (!analyserRef.current) return
        analyserRef.current.getFloatTimeDomainData(timeBuf)
        analyserRef.current.getFloatFrequencyData(dbBins)

        let sumSq = 0
        for (let i = 0; i < timeBuf.length; i++) sumSq += timeBuf[i] * timeBuf[i]
        const rms = Math.sqrt(sumSq / timeBuf.length)
        setLiveRms(Math.min(1, rms * 4.5))

        if (calRoomRef.current) {
          calRoomSamplesRef.current.push(rms)
        }

        for (let i = 0; i < dbBins.length; i++) {
          const db = dbBins[i]
          magBins[i] = Number.isFinite(db) && db > -110 ? Math.pow(10, db / 20) : 0
        }

        const c = cfgRef.current
        const nowMs = performance.now()
        const roomGate = Math.max(0.012, c.roomFloor * 1.95)
        const onsetThresh = Math.max(roomGate * 1.35, 0.024 * (1.45 - c.profile.sensitivity * 0.75))

        // Live Breath Volume Swell (Pack 2 ENV) in Headphones Live mode
        if (vowelGainRef.current && c.monitorMode === 'headphones') {
          const targetGain = c.breathEnv ? Math.max(0.28, Math.min(1.15, rms * 6.2)) : 1
          vowelGainRef.current.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.04)
        }

        // 1. Resolve pending beatbox onset from previous frame (measures tailRatio for closed vs open hat!)
        if (pendingOnsetRef.current && nowMs - pendingOnsetRef.current.atMs >= 16) {
          const pend = pendingOnsetRef.current
          pendingOnsetRef.current = null
          const tailRatio = Math.min(1, rms / Math.max(0.008, pend.peakRms))
          const feat = extractBeatboxFeature(pend.timeBuf, pend.magBins, sr, tailRatio)

          if (trainVoiceRef.current) {
            const tv = trainVoiceRef.current
            trainSamplesRef.current.push(feat)
            const count = trainSamplesRef.current.length
            setTrainCount(count)
            setFlashVoice(tv)
            setTimeout(() => setFlashVoice(cur => (cur === tv ? null : cur)), 160)
            if (count >= 4) {
              const trig = buildTrainedTrigger(tv, trainSamplesRef.current)
              const nextProf: VoiceStudioProfile = {
                ...c.profile,
                triggers: { ...c.profile.triggers, [tv]: trig },
                updatedAt: Date.now(),
              }
              saveVoiceProfile(nextProf)
              setProfile(nextProf)
              syncActiveNamedProfile(nextProf)
              trainVoiceRef.current = null
              trainSamplesRef.current = []
              setTrainingVoice(null)
              setTrainCount(0)
              setStatus(`✓ Trained your personal "${BEATBOX_SLOTS.find(s => s.voice === tv)?.label ?? tv}" sound!`)
            }
          } else {
            const cls = classifyBeatboxHit(feat, c.enabledVoices, c.profile.triggers)
            const vel = rmsToVelocity(pend.peakRms, c.profile.sensitivity)
            setFlashVoice(cls.voice)
            setTimeout(() => setFlashVoice(cur => (cur === cls.voice ? null : cur)), 150)

            if (recActiveRef.current) {
              recHitsRef.current.push({
                voice: cls.voice,
                timeMs: Math.max(0, pend.atMs - recStartMsRef.current),
                vel,
              })
            }
            if (c.monitorMode === 'headphones') {
              playDrum(cls.voice, ctx.currentTime, vel, masterInput(), c.kit)
            }
          }
        }

        // 2. Check Beatbox / Drumify onset
        const wantsBeatbox = !!trainVoiceRef.current || c.mode === 'beatbox' || c.mode === 'dual'
        let consumedByBeatbox = false
        if (wantsBeatbox && rms > onsetThresh && rms > prevRmsRef.current * 1.38 && nowMs - lastHitAtRef.current > 75) {
          let allow = true
          if (c.mode === 'dual' && !trainVoiceRef.current && trackerRef.current) {
            const vf = trackerRef.current.process(timeBuf, nowMs / 1000)
            if (vf.midi !== null && vf.pitchClarity > 0.72) allow = false
          }
          if (allow) {
            lastHitAtRef.current = nowMs
            pendingOnsetRef.current = {
              peakRms: rms,
              timeBuf: timeBuf.slice(),
              magBins: magBins.slice(),
              atMs: nowMs,
            }
            consumedByBeatbox = true
          }
        }
        prevRmsRef.current = rms

        // 3. Melodic Pitch + Vowel Wah tracking (in Synth mode, Dual mode, or Auto-Key Detect)
        const wantsSynth = detectKeyRef.current || (!trainVoiceRef.current && !consumedByBeatbox && (c.mode === 'synth' || c.mode === 'dual'))
        if (wantsSynth && trackerRef.current) {
          const vf = trackerRef.current.process(timeBuf, nowMs / 1000)
          const vw = analyzeVowelFromBins(magBins, sr)
          if (rms > roomGate) {
            setLiveVowel(vw.vowel)
            setLiveCutoff(vw.cutoffHz)
            if (vowelFilterRef.current && c.vowelWah) {
              vowelFilterRef.current.frequency.setTargetAtTime(vw.cutoffHz, ctx.currentTime, 0.03)
            }
            if (activeNoteRef.current && c.vowelWah) {
              activeNoteRef.current.cutoffHz = vw.cutoffHz
            }
          }

          const hasPitch = vf.midi !== null && vf.pitchClarity >= (c.inputSource === 'guitar' ? 0.5 : 0.56) && rms > roomGate
          const regMidi = hasPitch && vf.midi !== null ? fitMidiToRegister(vf.midi, c.effectiveRegister) : null
          if (detectKeyRef.current && regMidi !== null) {
            detectKeyMidisRef.current.push(regMidi)
          }

          const stab = stabilizerRef.current.step(
            regMidi,
            c.rootPc,
            c.scaleId,
            c.bendMode,
            c.customPcs,
          )
          if (stab.changed) {
            if (stab.midi === null) {
              stopHeldSynth()
              closeActiveNote(nowMs)
              setLiveMidi(null)
              setLiveSymbol('—')
            } else {
              const vel = c.breathEnv ? rmsToVelocity(rms, c.profile.sensitivity) : 0.85
              triggerLiveSynth(stab.midi, vel, vw.cutoffHz)
            }
          }
        }

        rafRef.current = requestAnimationFrame(loop)
      }
      rafRef.current = requestAnimationFrame(loop)
      return true
    } catch (e) {
      setErr((e as Error).message || 'Could not open microphone.')
      return false
    }
  }, [closeActiveNote, stopHeldSynth, syncActiveNamedProfile, triggerLiveSynth])

  // Apply edited or freshly recorded drum hits into Beat Maker (with Auto Ghost-Cleanup + Tightness + Drumify!)
  const applyDrumsToBeat = useCallback((rawHits: RecordedBeatboxHit[], autoPlay = true) => {
    const c = cfgRef.current
    const cleaned = cleanBeatboxHits(rawHits)
    if (!cleaned.length) return null
    let usedBpm = c.bpm
    if (c.freeTime && cleaned.length >= 3) {
      usedBpm = estimateBeatboxBpm(cleaned.map(h => h.timeMs))
    }
    const base = loadBeat()
    const nextBeat = c.drumifyMode
      ? drumifyOnsetsToBeat(base, cleaned.map(h => ({ timeMs: h.timeMs, vel: h.vel })), usedBpm, c.drumifyStyle, c.replaceDrums)
      : commitBeatboxHitsToBeat(
          base,
          applyGrooveTightness(cleaned, usedBpm, c.grooveTightness, c.quantSteps),
          usedBpm,
          c.quantSteps,
          c.replaceDrums,
        )
    commitBeat(nextBeat, autoPlay)
    return { nextBeat, usedBpm, count: cleaned.length }
  }, [commitBeat])

  // Apply edited or freshly recorded synth/guitar notes into Beat Maker (with Arp + Chord Rhythms + Vowel FX Target!)
  const applyNotesToBeat = useCallback((rawNotes: RecordedVoiceNote[], usedBpm?: number, autoPlay = true) => {
    const c = cfgRef.current
    const cleaned = cleanVoiceNotes(rawNotes)
    if (!cleaned.length) return null
    const base = loadBeat()
    const nextBeat = buildAdvancedVoiceTrack(base, cleaned, {
      instrId: c.instrId,
      bpm: usedBpm ?? c.bpm,
      octaveShift: c.octaveShift,
      chordMode: c.chordMode,
      voicing: c.voicing,
      chordRhythm: c.chordRhythm,
      arpMode: c.arpMode,
      arpRate: c.arpRate,
      vowelTarget: c.vowelTarget,
      vowelOn: c.vowelWah,
      keyPc: c.rootPc,
      minor: c.minor,
    })
    commitBeat(nextBeat, autoPlay)
    return { nextBeat, count: cleaned.length }
  }, [commitBeat])

  const finishRecording = useCallback(() => {
    if (recTimerRef.current !== null) { clearInterval(recTimerRef.current); recTimerRef.current = null }
    recActiveRef.current = false
    closeActiveNote(performance.now())
    setRecording(false)

    // Save raw PCM clip too so the user can jump straight to Vocoder / Voice Pad / Vocal Chops!
    const capturedClip = flushPcmCapture()
    if (capturedClip && capturedClip.data.length > capturedClip.sr * 0.25) {
      setRawClip(capturedClip)
    }

    // Restore backing volume if Soft Guide ducked it
    if (duckRestoreVolRef.current !== null) {
      setBackingMaster(duckRestoreVolRef.current)
      duckRestoreVolRef.current = null
    }

    const c = cfgRef.current
    const hits = cleanBeatboxHits([...recHitsRef.current])
    const notes = cleanVoiceNotes([...recNotesRef.current])
    const chords = [...recChordsRef.current]
    setLastHits(hits)
    setLastNotes(notes)
    setLastChords(chords)

    let nextBeat = loadBeat()
    let usedBpm = c.bpm
    const msgs: string[] = []

    if ((c.mode === 'beatbox' || c.mode === 'dual') && hits.length > 0) {
      if (c.freeTime && hits.length >= 3) {
        usedBpm = estimateBeatboxBpm(hits.map(h => h.timeMs))
      }
      nextBeat = c.drumifyMode
        ? drumifyOnsetsToBeat(nextBeat, hits.map(h => ({ timeMs: h.timeMs, vel: h.vel })), usedBpm, c.drumifyStyle, c.replaceDrums)
        : commitBeatboxHitsToBeat(
            nextBeat,
            applyGrooveTightness(hits, usedBpm, c.grooveTightness, c.quantSteps),
            usedBpm,
            c.quantSteps,
            c.replaceDrums,
          )
      msgs.push(c.drumifyMode
        ? `Drumify (${c.drumifyStyle}) from ${hits.length} taps at ${usedBpm} BPM`
        : `${hits.length} drum hit${hits.length === 1 ? '' : 's'} at ${usedBpm} BPM`)
    }
    if ((c.mode === 'synth' || c.mode === 'dual') && notes.length > 0) {
      nextBeat = buildAdvancedVoiceTrack(nextBeat, notes, {
        instrId: c.instrId,
        bpm: usedBpm,
        octaveShift: c.octaveShift,
        chordMode: c.chordMode,
        voicing: c.voicing,
        chordRhythm: c.chordRhythm,
        arpMode: c.arpMode,
        arpRate: c.arpRate,
        vowelTarget: c.vowelTarget,
        vowelOn: c.vowelWah,
        keyPc: c.rootPc,
        minor: c.minor,
      })
      const instLabel = VOICE_SYNTH_PRESETS.find(p => p.id === c.instrId)?.label ?? c.instrId
      const fxTag = c.arpMode !== 'off' ? ` + Arp (${c.arpMode})` : (c.vowelWah ? ` + Vowel ${c.vowelTarget}` : '')
      msgs.push(`${notes.length} ${instLabel} note${notes.length === 1 ? '' : 's'}${fxTag}`)
    }

    if (msgs.length) {
      commitBeat(nextBeat, true)
      setStatus(`✓ Locked into Beat Maker: ${msgs.join(' + ')} — playing now!`)
      haptic('medium')
    } else {
      setStatus('No sound detected in that take — try singing, playing, or tapping a bit closer to the mic!')
    }
  }, [closeActiveNote, commitBeat, flushPcmCapture])

  const startRecording = useCallback(async () => {
    setErr(''); setStatus('')
    const c = cfgRef.current
    const wantEcho = c.inputSource === 'voice' && c.monitorMode === 'speaker' && c.speakerGuide === 'soft'
    if (inputRef.current) stopMic()
    const ok = await startMic(wantEcho)
    if (!ok) return

    if (c.monitorMode === 'speaker') {
      if (c.speakerGuide === 'visual') {
        stopPlayback()
      } else {
        duckRestoreVolRef.current = backingMaster()
        setBackingMaster(Math.min(0.22, duckRestoreVolRef.current))
        if (!playing) startPlayback()
      }
    }

    recHitsRef.current = []
    recNotesRef.current = []
    recChordsRef.current = []
    activeNoteRef.current = null
    pcmChunksRef.current = []

    const beatMs = 60000 / Math.max(40, c.bpm)

    const beginCapture = () => {
      setCountInNum(0)
      recStartMsRef.current = performance.now()
      recActiveRef.current = true
      pcmCapturingRef.current = true
      setRecording(true)
      setRecBeatIdx(0)
      const totalBeats = c.bars * 4
      const loopMs = totalBeats * beatMs

      recTimerRef.current = window.setInterval(() => {
        const elapsed = performance.now() - recStartMsRef.current
        const curBeat = Math.floor(elapsed / beatMs)
        setRecBeatIdx(curBeat)
        if (c.monitorMode === 'speaker' && c.speakerGuide === 'visual') {
          const beatFrac = (elapsed % beatMs) / beatMs
          if (beatFrac < 0.14) haptic(curBeat % 4 === 0 ? 'medium' : 'light')
        }
        if (!c.freeTime && elapsed >= loopMs) {
          finishRecording()
        }
      }, 60)
    }

    if (c.freeTime) {
      beginCapture()
      return
    }

    let left = 4
    setCountInNum(left)
    haptic('medium')
    countTimerRef.current = window.setInterval(() => {
      left--
      if (left <= 0) {
        if (countTimerRef.current !== null) { clearInterval(countTimerRef.current); countTimerRef.current = null }
        beginCapture()
      } else {
        setCountInNum(left)
        haptic('light')
      }
    }, beatMs)
  }, [finishRecording, playing, startMic, startPlayback, stopMic, stopPlayback])

  // Pack 1: 2-second Room Noise Gate Calibration
  const startRoomCalibration = useCallback(async () => {
    setErr(''); setStatus('Stay quiet for 2 seconds while KGuitar measures your room noise…')
    stopPlayback()
    const ok = await startMic(false)
    if (!ok) return
    calRoomSamplesRef.current = []
    calRoomRef.current = true
    setCalibratingRoom(true)
    window.setTimeout(() => {
      calRoomRef.current = false
      setCalibratingRoom(false)
      const arr = calRoomSamplesRef.current
      if (!arr.length) return
      const avg = arr.reduce((a, b) => a + b, 0) / arr.length
      const nextFloor = Math.max(0.008, Math.min(0.08, avg * 1.85))
      setRoomFloor(nextFloor)
      syncActiveNamedProfile(cfgRef.current.profile, nextFloor)
      setStatus(`✓ Room noise gate calibrated (${Math.round(nextFloor * 1000)} mV floor) — fan/AC hum won’t misfire!`)
    }, 2000)
  }, [startMic, stopPlayback, syncActiveNamedProfile])

  // Pack 2: Hear Scale Preview
  const previewActiveScale = useCallback(() => {
    const ctx = audio()
    if (ctx.state === 'suspended') void ctx.resume()
    const baseOct = Math.max(3, Math.min(5, 4 + octaveShift))
    const notes = allowedPcs.map(pc => baseOct * 12 + pc).sort((a, b) => a - b)
    if (!notes.length) return
    const seq = [...notes, notes[0] + 12]
    seq.forEach((m, i) => {
      const h = playInstr(instrId, Math.max(28, Math.min(96, m)), ctx.currentTime + i * 0.16, 0.78, { dest: masterInput() })
      window.setTimeout(() => { try { h.stop() } catch { /* noop */ } }, i * 160 + 240)
    })
    setStatus(`🔊 Previewing ${SHARPS[rootPc]} ${customPcs ? 'Custom' : scaleObj.label}`)
  }, [allowedPcs, customPcs, instrId, octaveShift, rootPc, scaleObj.label])

  // Pack 3 & Pack 4: Standalone Speaker-Safe Vocal Clip Recorder (4s silent capture -> instant FX / Voice Pad / Chops!)
  const stopVocalClipRecording = useCallback(() => {
    if (clipTimerRef.current !== null) { clearTimeout(clipTimerRef.current); clipTimerRef.current = null }
    setRecordingClip(false)
    const clip = flushPcmCapture()
    if (clip && clip.data.length > clip.sr * 0.15) {
      setRawClip(clip)
      setProcessedClip(null)
      const secs = (clip.data.length / clip.sr).toFixed(1)
      setStatus(`✓ Captured ${secs}s vocal clip — tap ▶ Hear Processed, 🎤 Voice Pad, or ✂️ Auto Chops!`)
      haptic('medium')
    } else {
      setStatus('Vocal clip was too short — tap Record Vocal Clip and sing a phrase or held note!')
    }
  }, [flushPcmCapture])

  const startVocalClipRecording = useCallback(async () => {
    if (recordingClip) {
      stopVocalClipRecording()
      return
    }
    setErr(''); setStatus('🎤 Recording vocal clip (up to 4s, silent on speakers)…')
    stopPlayback()
    const ok = await startMic(false)
    if (!ok) return
    pcmChunksRef.current = []
    pcmCapturingRef.current = true
    setRecordingClip(true)
    clipTimerRef.current = window.setTimeout(() => stopVocalClipRecording(), 4000)
  }, [recordingClip, startMic, stopPlayback, stopVocalClipRecording])

  const runAndPlayVocoder = useCallback((preset = vocoderPreset, wet = vocoderWet) => {
    if (!rawClip) {
      setStatus('Record a vocal clip first (tap ● Record Vocal Clip)!')
      return
    }
    const rendered = renderVocalEffect(rawClip.data, rawClip.sr, preset, { rootPc, minor: scaleObj.minor, wet })
    setProcessedClip({ data: rendered, sr: rawClip.sr, preset })
    playFloatSample(rendered, rawClip.sr, 0, 0.92)
    const names: Record<VocoderPreset, string> = {
      vocoder: 'Daft Vocoder',
      talkbox: 'Talkbox',
      choir: '4-Part Choir',
      robot: 'Lo-Fi Robot',
    }
    setStatus(`▶ Playing ${names[preset]} in ${SHARPS[rootPc]}${scaleObj.minor ? 'm' : ''}!`)
  }, [rawClip, rootPc, scaleObj.minor, vocoderPreset, vocoderWet])

  const dropProcessedToBeatPad = useCallback(async () => {
    const clip = processedClip ?? (rawClip ? {
      data: renderVocalEffect(rawClip.data, rawClip.sr, vocoderPreset, { rootPc, minor: scaleObj.minor, wet: vocoderWet }),
      sr: rawClip.sr,
      preset: vocoderPreset,
    } : null)
    if (!clip) return
    const { beat: nextBeat, padIds } = await saveVocalSamplesToBeatPads(loadBeat(), [
      { data: clip.data, sr: clip.sr, label: `Vocal ${clip.preset}` },
    ])
    commitBeat(nextBeat, false)
    setStatus(`✓ Saved ${clip.preset} onto Beat Maker pad ${padIds[0]} — open Beat Studio to trigger or sequence it!`)
  }, [commitBeat, processedClip, rawClip, rootPc, scaleObj.minor, vocoderPreset, vocoderWet])

  const makeVoiceSynthPadNow = useCallback(() => {
    if (!rawClip) {
      setStatus('Record a held vocal note ("Ahhh" or "Oooo") first!')
      return
    }
    const pad = buildVoiceSynthPad(rawClip.data, rawClip.sr, 48 + rootPc)
    setVoicePad(pad)
    playFloatSample(pad.data, pad.sr, 0, 0.9)
    setStatus(`✓ Built ${pad.label} — tap the keyboard keys below to play your own voice as a synth!`)
  }, [rawClip, rootPc])

  const makeVocalChopsNow = useCallback(() => {
    if (!rawClip) {
      setStatus('Record a short sung phrase first to auto-slice into vocal chops!')
      return
    }
    const chops = buildVocalChopPads(rawClip.data, rawClip.sr, 6)
    setVocalChops(chops)
    if (chops[0]) playFloatSample(chops[0].data, chops[0].sr, 0, 0.9)
    setStatus(`✂️ Sliced into ${chops.length} Koala-style Vocal Chop pads — tap any pad to play!`)
  }, [rawClip])

  const saveVoicePadToBeatMaker = useCallback(async () => {
    if (!voicePad) return
    const { beat: nextBeat, padIds } = await saveVocalSamplesToBeatPads(loadBeat(), [
      { data: voicePad.data, sr: voicePad.sr, label: voicePad.label, rootMidi: voicePad.rootMidi, mode: 'hold' },
    ])
    commitBeat(nextBeat, false)
    setStatus(`✓ Saved "${voicePad.label}" onto Beat Maker pad ${padIds[0]}!`)
  }, [commitBeat, voicePad])

  const saveVocalChopsToBeatMaker = useCallback(async () => {
    if (!vocalChops.length) return
    const { beat: nextBeat, padIds } = await saveVocalSamplesToBeatPads(
      loadBeat(),
      vocalChops.map(ch => ({ data: ch.data, sr: ch.sr, label: ch.label, mode: 'oneshot' as const })),
    )
    commitBeat(nextBeat, false)
    setStatus(`✓ Loaded ${padIds.length} Vocal Chops onto Beat Maker pads (${padIds.join(', ')})!`)
  }, [commitBeat, vocalChops])

  // Tap-to-Fix take helpers (Pack 1)
  const cycleHitVoice = (idx: number) => {
    setLastHits(prev => prev.map((h, i) => {
      if (i !== idx) return h
      const curIdx = FIX_DRUM_CYCLE.indexOf(h.voice)
      const nextVoice = FIX_DRUM_CYCLE[(curIdx + 1) % FIX_DRUM_CYCLE.length]
      return { ...h, voice: nextVoice }
    }))
  }

  const nudgeNotePitch = (idx: number, dir: 1 | -1) => {
    setLastNotes(prev => prev.map((n, i) => {
      if (i !== idx) return n
      let m = n.midi + dir
      for (let step = 0; step < 12; step++) {
        if (allowedSet.has(((m % 12) + 12) % 12)) break
        m += dir
      }
      return { ...n, midi: Math.max(36, Math.min(88, m)) }
    }))
  }

  const startTrainVoice = useCallback(async (v: Voice) => {
    setErr(''); setStatus('')
    stopPlayback()
    const ok = await startMic(false)
    if (!ok) return
    trainSamplesRef.current = []
    trainVoiceRef.current = v
    setTrainingVoice(v)
    setTrainCount(0)
    if (!enabledVoices.includes(v)) setEnabledVoices(prev => [...prev, v])
  }, [enabledVoices, startMic, stopPlayback])

  const startAutoKeyDetect = useCallback(async () => {
    setErr(''); setStatus('Hum or play a 3-second melody to auto-lock your key…')
    stopPlayback()
    const ok = await startMic(false)
    if (!ok) return
    detectKeyMidisRef.current = []
    detectKeyRef.current = true
    setDetectingKey(true)
    window.setTimeout(() => {
      detectKeyRef.current = false
      setDetectingKey(false)
      const ms = detectKeyMidisRef.current
      if (ms.length < 4) {
        setStatus('Didn’t hear enough steady notes — try humming a bit louder for 3 seconds!')
        return
      }
      const det = detectSungKey(ms)
      setRootPc(det.rootPc)
      setScaleId(det.scaleId)
      setCustomPcs(null)
      setStatus(`✨ Locked to ${SHARPS[det.rootPc]} ${det.scaleId === 'minor' ? 'Natural Minor' : 'Major'}!`)
    }, 3200)
  }, [setRootPc, setScaleId, startMic, stopPlayback])

  const previewDrumPad = (v: Voice) => {
    const ctx = audio()
    if (ctx.state === 'suspended') void ctx.resume()
    playDrum(v, ctx.currentTime, 0.9, masterInput(), beat.kit)
    setFlashVoice(v)
    setTimeout(() => setFlashVoice(cur => (cur === v ? null : cur)), 150)
  }

  const toggleWheelNote = (pcNum: number) => {
    const base = new Set(allowedPcs)
    if (base.has(pcNum) && base.size > 1) base.delete(pcNum)
    else base.add(pcNum)
    setCustomPcs([...base].sort((a, b) => a - b))
  }

  const sendHumToGuitarTab = async () => {
    if (!lastNotes.length) return
    const doc = voiceMelodyToGuitarSongDoc(lastNotes, {
      key: SHARPS[rootPc],
      scaleLabel: scaleObj.label,
      bpm: beat.bpm,
      tuning: inst.tuning.notes.map(noteToMidi),
    })
    await saveSong(doc)
    openInPlay(doc)
  }

  const sendChordsToStrum = () => {
    const list = lastChords.length
      ? lastChords
      : lastNotes.map(n => buildVoiceChord(n.midi, rootPc, scaleObj.minor, chordMode === 'single' ? 'triad' : chordMode, voicing).symbol)
    if (!list.length) return
    const chart = voiceChordsToStrumChart(list, SHARPS[rootPc], scaleObj.minor, beat.bpm)
    strumMachine.setChart(chart, { autoPlay: false })
    openFloatingCard('strum')
    setStatus(`✓ Sent ${chart.bars.length}-bar chord progression to Strum Machine!`)
  }

  const resetTrainedVoice = (v: Voice) => {
    const nextTriggers = { ...profile.triggers }
    delete nextTriggers[v]
    const nextProf: VoiceStudioProfile = { ...profile, triggers: nextTriggers, updatedAt: Date.now() }
    saveVoiceProfile(nextProf)
    setProfile(nextProf)
    syncActiveNamedProfile(nextProf)
  }

  const totalBeats = beat.bars * 4

  // 1-octave scale keyboard notes for Pack 4 Voice Synth Pad
  const voicePadKeys = useMemo(() => {
    const baseOct = voicePad ? Math.floor(voicePad.rootMidi / 12) : 4
    const rootMidi = baseOct * 12 + rootPc
    const pcs = allowedPcs.length >= 2 ? allowedPcs : [0, 2, 4, 5, 7, 9, 11]
    const notes: number[] = []
    for (let m = rootMidi; m <= rootMidi + 12; m++) {
      if (pcs.includes(((m % 12) + 12) % 12)) notes.push(m)
    }
    if (!notes.includes(rootMidi + 12)) notes.push(rootMidi + 12)
    return notes
  }, [allowedPcs, rootPc, voicePad])

  return (
    <div className={`voice-studio stack${compact ? ' compact' : ''}`} style={{ gap: compact ? 8 : 12 }} data-testid="voice-studio">
      {/* Top Header */}
      <div className="panel stack" style={{ gap: 8 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: compact ? 16 : 19 }}>
              {inputSource === 'guitar' ? '🎸 Guitar → Synth Studio' : '🎤 Voice Studio'}
            </h2>
            <div className="small muted">
              {inputSource === 'guitar'
                ? 'Play your guitar to trigger synths, basslines, chords, arpeggios & Drumify!'
                : 'Turn your voice into beats, basslines, synths, vocoder FX & vocal chops — works on phone speakers'}
            </div>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {onOpenStage && (
              <button className="btn sm" onClick={onOpenStage} data-testid="vs-to-stage">🎸 Jam Stage</button>
            )}
            {onOpenBeatStudio && (
              <button className="btn sm" onClick={onOpenBeatStudio} data-testid="vs-to-beatstudio">🎛 Beat Studio</button>
            )}
            {!compact && (
              <button className="btn sm" onClick={() => openFloatingCard('voice-studio')} title="Pop out Voice Studio as a floating window over any screen" data-testid="vs-popout-btn">
                ⧉ Pop Out
              </button>
            )}
            <UseThisInMenu
              source="Voice Studio"
              keyRoot={SHARPS[rootPc]}
              minor={scaleObj.minor}
              scale={scaleId}
              chords={lastChords}
              bpm={beat.bpm}
            />
          </div>
        </div>

        <SyncPromptChip
          screenSource="Voice Studio"
          currentKey={SHARPS[rootPc]}
          currentBpm={beat.bpm}
          onApply={ctx => {
            setRootPc(pc(ctx.key))
            if (VOICE_SCALES.some(s => s.id === ctx.scale)) setScaleId(ctx.scale)
            commitBeat({ ...beat, bpm: ctx.bpm }, false)
          }}
        />

        {/* Input Source (Voice <-> Guitar) + Speaker-First Monitor + Room Noise Gate + Register */}
        <div className="row vs-speaker-bar" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Pack 6: Voice <-> Guitar Input Toggle */}
          <div className="row" style={{ gap: 4 }}>
            <button
              className={`btn sm${inputSource === 'voice' ? ' primary' : ' ghost'}`}
              onClick={() => { setInputSource('voice'); if (micOn) stopMic() }}
              data-testid="vs-input-voice"
              title="Use your voice, humming, beatboxing, or tapping"
            >
              🎤 Voice
            </button>
            <button
              className={`btn sm${inputSource === 'guitar' ? ' primary' : ' ghost'}`}
              onClick={() => { setInputSource('guitar'); if (micOn) stopMic() }}
              data-testid="vs-input-guitar"
              title="Play electric or acoustic guitar to drive synths, chords, arpeggios & Drumify (raw audio, no echo cancel)"
            >
              🎸 Guitar
            </button>
          </div>

          <div className="row" style={{ gap: 4 }}>
            <button
              className={`btn sm${monitorMode === 'speaker' ? ' primary' : ''}`}
              onClick={() => { setMonitorMode('speaker'); if (micOn) stopMic() }}
              data-testid="vs-mode-speaker"
            >
              🔊 Speaker Mode
            </button>
            <button
              className={`btn sm${monitorMode === 'headphones' ? ' primary' : ''}`}
              onClick={() => { setMonitorMode('headphones'); if (micOn) stopMic() }}
              data-testid="vs-mode-headphones"
            >
              🎧 Headphones Live
            </button>
          </div>

          {monitorMode === 'speaker' && inputSource === 'voice' && (
            <div className="row" style={{ gap: 4, alignItems: 'center' }}>
              <button
                className={`btn sm${speakerGuide === 'visual' ? ' primary' : ' ghost'}`}
                onClick={() => setSpeakerGuide('visual')}
                title="Silent visual beat bar + phone vibration while recording (zero speaker bleed), then instant playback"
                data-testid="vs-guide-visual"
              >
                🔇 Visual + Buzz
              </button>
              <button
                className={`btn sm${speakerGuide === 'soft' ? ' primary' : ' ghost'}`}
                onClick={() => setSpeakerGuide('soft')}
                title="Play beat softly at 20% with Android hardware echo cancellation so you can hum over drums on speakers"
                data-testid="vs-guide-soft"
              >
                🔉 Soft Guide
              </button>
            </div>
          )}

          {/* Pack 1: 2s Room Noise Gate Calibration + Voice Register */}
          <button
            className={`btn sm${calibratingRoom ? ' primary' : ' ghost'}`}
            onClick={() => void startRoomCalibration()}
            data-testid="vs-calibrate-room"
            title="Measure your room's background noise for 2 seconds so fans/AC never trigger false hits"
          >
            {calibratingRoom ? '🎛 Measuring (2s)…' : '🎛 Room Gate'}
          </button>

          {inputSource === 'voice' && (
            <select
              className="select"
              value={voiceRegister}
              onChange={e => setVoiceRegister(e.target.value as VoiceRegister)}
              aria-label="Voice register"
              data-testid="vs-register-select"
              title="Match your singing range to prevent octave jumps"
            >
              <option value="low">Range: Low (Baritone)</option>
              <option value="mid">Range: Mid (Standard)</option>
              <option value="high">Range: High (Tenor/Soprano)</option>
            </select>
          )}
        </div>

        {/* 4 Studio Tabs: Beatbox/Drumify, Synths & Bass, Dual, Vocoder & Vocal Chops */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }} role="tablist" aria-label="Voice Studio modes">
          {([
            ['beatbox', drumifyMode ? '👏 Drumify → Drums' : '🥁 Beatbox → Drums'],
            ['synth', inputSource === 'guitar' ? '🎹 Guitar → Synths' : '🎹 Voice → Synths'],
            ['dual', '⚡ Dual (Drums + Synth)'],
            ['vocoder', '🤖 Vocoder & Chops'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={mode === id}
              className={`btn sm${mode === id ? ' primary' : ''}`}
              onClick={() => setMode(id)}
              data-testid={`vs-tab-${id}`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Main Transport + Record Bar */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {mode !== 'vocoder' ? (
            <button
              className={`btn${recording || countInNum > 0 ? ' danger' : ' primary'}`}
              onClick={() => {
                if (recording || countInNum > 0) finishRecording()
                else void startRecording()
              }}
              data-testid="vs-rec-btn"
            >
              {countInNum > 0
                ? `Count-in: ${countInNum}…`
                : recording
                  ? (freeTime ? '■ Stop & Auto-Snap BPM' : `■ Stop (${Math.min(totalBeats, recBeatIdx + 1)}/${totalBeats})`)
                  : (freeTime && mode === 'beatbox' ? '● Free Beatbox (Auto BPM)' : `● Record ${beat.bars} Bar${beat.bars > 1 ? 's' : ''}`)}
            </button>
          ) : (
            <button
              className={`btn${recordingClip ? ' danger' : ' primary'}`}
              onClick={() => void startVocalClipRecording()}
              data-testid="vs-rec-vocal-clip"
            >
              {recordingClip ? '■ Stop Vocal Clip' : '● Record Vocal Clip (4s)'}
            </button>
          )}

          <button
            className={`btn sm${playing ? ' primary' : ''}`}
            onClick={() => (playing ? stopPlayback() : startPlayback())}
            data-testid="vs-play-btn"
          >
            {playing ? '■ Stop Beat' : '▶ Play Beat'}
          </button>

          <button
            className={`btn sm${micOn && !recording && !recordingClip ? ' primary' : ''}`}
            onClick={() => (micOn ? stopMic() : void startMic())}
            data-testid="vs-mic-btn"
            title={monitorMode === 'headphones' ? 'Play live through headphones' : 'Test mic visually (see pads & pitch wheel react without feedback)'}
          >
            {micOn ? '🎤 Mic Live (Stop)' : (monitorMode === 'headphones' ? '🎤 Play Live' : '🎤 Test Mic')}
          </button>

          <label className="small row" style={{ gap: 4, alignItems: 'center' }}>
            BPM
            <input
              type="number"
              min={55}
              max={180}
              value={beat.bpm}
              onChange={e => {
                const v = Math.max(55, Math.min(180, Number(e.target.value) || 100))
                commitBeat({ ...beat, bpm: v }, false)
              }}
              className="input"
              style={{ width: 64 }}
              data-testid="vs-bpm-input"
            />
          </label>

          <label className="small row" style={{ gap: 4, alignItems: 'center' }}>
            Bars
            <select
              className="select"
              value={beat.bars}
              onChange={e => commitBeat(setBars(beat, Number(e.target.value) as Beat['bars']), false)}
              data-testid="vs-bars-select"
            >
              <option value={1}>1 bar</option>
              <option value={2}>2 bars</option>
              <option value={4}>4 bars</option>
            </select>
          </label>

          {/* Live Mic Meter */}
          <div className="vs-meter" title="Input level" aria-label="Input level">
            <div className="vs-meter-fill" style={{ width: `${Math.round(liveRms * 100)}%` }} />
          </div>
        </div>

        {/* Visual Beat Pulse Strip (flashes silently during Speaker Mode recording!) */}
        {(recording || countInNum > 0) && (
          <div className="vs-beat-pulse" data-testid="vs-beat-pulse">
            {countInNum > 0 ? (
              <div className="vs-countin">Get ready… {countInNum}</div>
            ) : (
              <div className="row" style={{ gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="badge" style={{ background: '#ef4444', color: '#fff' }}>● REC</span>
                {Array.from({ length: Math.min(16, totalBeats) }, (_, i) => (
                  <span
                    key={i}
                    className={`vs-dot${i === recBeatIdx % totalBeats ? ' now' : i < recBeatIdx ? ' past' : ''}${i % 4 === 0 ? ' bar' : ''}`}
                  >
                    {(i % 4) + 1}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <BackingVolumeBar compact />

        {status && <p className="notice small" style={{ margin: 0, borderLeft: '3px solid var(--good, #34d399)' }} data-testid="vs-status">{status}</p>}
        {err && <p className="notice small" role="alert" style={{ margin: 0 }}>{err}</p>}
      </div>

      {/* ============ BEATBOX & DRUMIFY → DRUMS SECTION ============ */}
      {(mode === 'beatbox' || mode === 'dual') && (
        <div className="panel stack" style={{ gap: 8 }} data-testid="vs-beatbox-panel">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <b>{drumifyMode ? '👏 Drumify → Full Groove' : '🥁 Beatbox → Drums'}</b>
              {/* Pack 5: Drumify Toggle */}
              <button
                className={`btn sm${drumifyMode ? ' primary' : ' ghost'}`}
                onClick={() => setDrumifyMode(v => !v)}
                data-testid="vs-drumify-toggle"
                title="Turn ANY tapped, clapped, or hummed rhythm into a full Kick + Snare + Hat + Ghost groove!"
              >
                {drumifyMode ? '👏 Drumify: ON' : '👏 Switch to Drumify'}
              </button>
              {drumifyMode && (
                <select
                  className="select"
                  value={drumifyStyle}
                  onChange={e => setDrumifyStyle(e.target.value as DrumifyStyle)}
                  aria-label="Drumify groove style"
                  data-testid="vs-drumify-style"
                >
                  <option value="rock">Style: Rock</option>
                  <option value="hiphop">Style: Hip-Hop</option>
                  <option value="funk">Style: Funk</option>
                  <option value="lofi">Style: Lo-Fi</option>
                  <option value="house">Style: House</option>
                </select>
              )}
            </div>

            <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="select"
                value={beat.kit}
                onChange={e => commitBeat({ ...beat, kit: e.target.value as KitId }, false)}
                data-testid="vs-kit-select"
                aria-label="Drum kit"
              >
                {KITS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
              </select>
              <select
                className="select"
                value={quantSteps}
                onChange={e => setQuantSteps(Number(e.target.value) as 1 | 2 | 4)}
                aria-label="Quantize grid"
              >
                <option value={1}>Snap 1/16</option>
                <option value={2}>Snap 1/8</option>
                <option value={4}>Snap 1/4</option>
              </select>
              <label className="small row" style={{ gap: 4, alignItems: 'center' }}>
                <input type="checkbox" checked={freeTime} onChange={e => setFreeTime(e.target.checked)} />
                Auto-BPM
              </label>
              <label className="small row" style={{ gap: 4, alignItems: 'center' }}>
                <input type="checkbox" checked={replaceDrums} onChange={e => setReplaceDrums(e.target.checked)} />
                Replace
              </label>
            </div>
          </div>

          {drumifyMode && (
            <div className="notice small" style={{ margin: 0, borderLeft: '3px solid var(--accent)' }}>
              👏 <b>Drumify Mode:</b> Tap your desk, clap, slap guitar strings, or say “da-da-ba-da” in any rhythm — KGuitar turns your accents into a full <b>{drumifyStyle}</b> drum beat!
            </div>
          )}

          {trainingVoice && (
            <div className="notice small" style={{ borderLeft: '3px solid var(--accent)' }} data-testid="vs-train-banner">
              <b>🎓 Training {BEATBOX_SLOTS.find(s => s.voice === trainingVoice)?.label}:</b>{' '}
              Make your mouth sound <b>4 times</b> ({trainCount}/4)…{' '}
              <button className="btn sm ghost" onClick={() => { trainVoiceRef.current = null; setTrainingVoice(null) }}>Cancel</button>
            </div>
          )}

          <div className="vs-pad-grid">
            {BEATBOX_SLOTS.map(slot => {
              const active = enabledVoices.includes(slot.voice)
              const trained = !!profile.triggers[slot.voice]
              const flashing = flashVoice === slot.voice
              return (
                <div
                  key={slot.voice}
                  className={`vs-pad${active ? ' on' : ''}${flashing ? ' hit' : ''}`}
                  style={{ '--pad-col': slot.color } as React.CSSProperties}
                  data-testid={`vs-pad-${slot.voice}`}
                >
                  <button
                    className="vs-pad-main"
                    onClick={() => previewDrumPad(slot.voice)}
                    title={`Tap to hear ${slot.label}`}
                  >
                    <div className="row" style={{ justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                      <b>{slot.label}</b>
                      {trained && <span className="badge sm">✓</span>}
                    </div>
                    <span className="small muted">{slot.cue}</span>
                  </button>
                  <div className="row vs-pad-foot" style={{ justifyContent: 'space-between', gap: 4 }}>
                    <button
                      className={`btn sm${active ? ' primary' : ' ghost'}`}
                      onClick={() => setEnabledVoices(prev =>
                        prev.includes(slot.voice)
                          ? (prev.length > 1 ? prev.filter(v => v !== slot.voice) : prev)
                          : [...prev, slot.voice],
                      )}
                    >
                      {active ? 'ON' : 'OFF'}
                    </button>
                    <button
                      className="btn sm ghost"
                      onClick={() => void startTrainVoice(slot.voice)}
                      data-testid={`vs-train-${slot.voice}`}
                      title="Teach KGuitar your personal mouth sound for this drum (4 hits)"
                    >
                      🎓 Train
                    </button>
                    {trained && (
                      <button
                        className="btn sm ghost"
                        onClick={() => resetTrainedVoice(slot.voice)}
                        title="Reset to default mouth sound"
                      >
                        ↺
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Pack 1: Sensitivity + Groove Tightness + Named Profiles */}
          <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="small row" style={{ gap: 5, alignItems: 'center' }}>
              Sensitivity
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={profile.sensitivity}
                onChange={e => {
                  const next = { ...profile, sensitivity: Number(e.target.value), updatedAt: Date.now() }
                  saveVoiceProfile(next)
                  setProfile(next)
                  syncActiveNamedProfile(next)
                }}
              />
            </label>
            <label className="small row" style={{ gap: 5, alignItems: 'center' }} title="0% = raw human feel, 60% = natural pocket, 100% = locked tight to grid">
              Tightness ({Math.round(grooveTightness * 100)}%)
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={grooveTightness}
                onChange={e => setGrooveTightness(Number(e.target.value))}
                data-testid="vs-tightness-slider"
              />
            </label>
            <div className="row" style={{ gap: 4, alignItems: 'center' }}>
              <select
                className="select"
                value={activeProfileId}
                onChange={e => switchNamedProfile(e.target.value)}
                aria-label="Saved beatbox profile"
                data-testid="vs-profile-select"
              >
                {profiles.map(p => <option key={p.id} value={p.id}>Profile: {p.name}</option>)}
              </select>
              <button className="btn sm ghost" onClick={saveNewNamedProfile} data-testid="vs-save-profile">
                + Save
              </button>
            </div>
          </div>

          {/* Pack 1: Tap-to-Fix Drum Take Editor */}
          {lastHits.length > 0 && (
            <div className="vs-fix-box stack" style={{ gap: 6 }} data-testid="vs-fix-drums">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <span className="small"><b>🛠 Tap-to-Fix Take ({lastHits.length} hits):</b> tap a hit to swap drum, × to delete ghost</span>
                <button
                  className="btn sm primary"
                  onClick={() => {
                    const res = applyDrumsToBeat(lastHits, true)
                    if (res) setStatus(`✓ Re-applied ${res.count} fixed drum hits at ${res.usedBpm} BPM!`)
                  }}
                  data-testid="vs-reapply-drums"
                >
                  ✓ Re-Apply Drums
                </button>
              </div>
              <div className="vs-fix-chips">
                {lastHits.slice(0, 32).map((h, i) => (
                  <span key={`${h.timeMs}-${i}`} className="vs-fix-chip">
                    <button type="button" className="vs-fix-main" onClick={() => cycleHitVoice(i)} title="Tap to switch drum piece">
                      {h.voice}
                    </button>
                    <button
                      type="button"
                      className="vs-fix-del"
                      onClick={() => setLastHits(prev => prev.filter((_, idx) => idx !== i))}
                      aria-label="Delete hit"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============ VOICE / GUITAR → SYNTHS, BASS & CHORDS SECTION ============ */}
      {(mode === 'synth' || mode === 'dual') && (
        <div className="panel stack" style={{ gap: 10 }} data-testid="vs-synth-panel">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <b>{inputSource === 'guitar' ? '🎸 Guitar → Synths, Bass & Chords' : '🎹 Voice → Synths, Bass & Chords'}</b>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button
                className="btn sm ghost"
                onClick={previewActiveScale}
                data-testid="vs-hear-scale"
                title="Hear the active key & scale played on your chosen synth"
              >
                🔊 Hear Scale
              </button>
              <button
                className={`btn sm${detectingKey ? ' primary' : ''}`}
                onClick={() => void startAutoKeyDetect()}
                data-testid="vs-autokey-btn"
              >
                {detectingKey ? '🎤 Listening (3s)…' : '✨ Auto-Detect Key'}
              </button>
              <button
                className={`btn sm${breathEnv ? ' primary' : ' ghost'}`}
                onClick={() => setBreathEnv(v => !v)}
                data-testid="vs-breath-env-btn"
                title="Follow your breath or picking loudness for expressive volume swells"
              >
                💨 Breath ENV: {breathEnv ? 'ON' : 'OFF'}
              </button>
              <button
                className={`btn sm${vowelWah ? ' primary' : ''}`}
                onClick={() => setVowelWah(v => !v)}
                data-testid="vs-vowel-btn"
                title="Sing OOO → AAA → EEE to modulate filter, stutter gate, drive, or octave shimmer!"
              >
                👄 Vowel FX: {vowelWah ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Quick Synth & Bass Presets */}
          <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
            {VOICE_SYNTH_PRESETS.map(p => (
              <button
                key={p.id}
                className={`btn sm${instrId === p.id ? ' primary' : ''}`}
                onClick={() => {
                  setInstrId(p.id)
                  setOctaveShift(p.octaveShift)
                }}
                data-testid={`vs-preset-${p.id}`}
              >
                {p.label}
              </button>
            ))}
            <select
              className="select"
              value={instrId}
              onChange={e => setInstrId(e.target.value)}
              aria-label="All KGuitar sounds"
              data-testid="vs-instr-select"
            >
              {allInstruments.map(i => (
                <option key={i.id} value={i.id}>{i.group}: {i.label}</option>
              ))}
            </select>
          </div>

          {/* Key / Scale / Chords / Arp / Chord Rhythm / Vowel FX Target / Octave / Pitch Bend */}
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className="select"
              value={rootPc}
              onChange={e => { setRootPc(Number(e.target.value)); setCustomPcs(null) }}
              aria-label="Key root"
              data-testid="vs-key-select"
            >
              {SHARPS.map((n, idx) => <option key={n} value={idx}>Key: {n}</option>)}
            </select>
            <select
              className="select"
              value={scaleId}
              onChange={e => { setScaleId(e.target.value); setCustomPcs(null) }}
              aria-label="Scale lock"
              data-testid="vs-scale-select"
            >
              {VOICE_SCALES.map(sc => <option key={sc.id} value={sc.id}>{sc.label}</option>)}
            </select>
            <select
              className="select"
              value={chordMode}
              onChange={e => setChordMode(e.target.value as VoiceChordMode)}
              aria-label="Chord generator mode"
              data-testid="vs-chord-select"
            >
              <option value="single">Single Note</option>
              <option value="power">Power Chords (1+5)</option>
              <option value="triad">1-Note → Triads</option>
              <option value="seventh">1-Note → 7th Chords</option>
              <option value="ninth">1-Note → Lush 9ths</option>
            </select>
            {chordMode !== 'single' && chordMode !== 'power' && (
              <select
                className="select"
                value={voicing}
                onChange={e => setVoicing(e.target.value as Voicing)}
                aria-label="Chord voicing"
              >
                <option value="close">Close voicing</option>
                <option value="open">Open voicing</option>
                <option value="bass">Bass + Chord</option>
              </select>
            )}
            {/* Pack 2: Chord Rhythm Patterns */}
            <select
              className="select"
              value={chordRhythm}
              onChange={e => setChordRhythm(e.target.value as ChordRhythm)}
              aria-label="Chord rhythm pattern"
              data-testid="vs-chord-rhythm-select"
            >
              <option value="pad">Rhythm: Hold Pad</option>
              <option value="stabs">Rhythm: Funk Stabs</option>
              <option value="offbeat">Rhythm: Reggae/Ska Offbeat</option>
              <option value="pulse">Rhythm: 8th Pulse</option>
              <option value="arp">Rhythm: Chord Arp</option>
            </select>
            {/* Pack 2: Voice Arpeggiator */}
            <select
              className="select"
              value={arpMode}
              onChange={e => setArpMode(e.target.value as ArpMode)}
              aria-label="Voice arpeggiator"
              data-testid="vs-arp-select"
            >
              <option value="off">Arp: Off</option>
              <option value="up">Arp: Up</option>
              <option value="down">Arp: Down</option>
              <option value="bounce">Arp: Bounce</option>
              <option value="random">Arp: Random</option>
            </select>
            {(arpMode !== 'off' || chordRhythm === 'arp') && (
              <select
                className="select"
                value={arpRate}
                onChange={e => setArpRate(e.target.value as ArpRate)}
                aria-label="Arpeggiator rate"
                data-testid="vs-arp-rate"
              >
                <option value="8th">1/8th Arp</option>
                <option value="16th">1/16th Arp</option>
              </select>
            )}
            {/* Pack 2: Vowel FX Target */}
            {vowelWah && (
              <select
                className="select"
                value={vowelTarget}
                onChange={e => setVowelTarget(e.target.value as VowelFxTarget)}
                aria-label="Vowel FX target"
                data-testid="vs-vowel-target-select"
              >
                <option value="wah">Vowel → Wah Filter</option>
                <option value="stutter">Vowel → Stutter Gate</option>
                <option value="drive">Vowel → Analog Drive</option>
                <option value="shimmer">Vowel → Octave Shimmer</option>
              </select>
            )}
            <select
              className="select"
              value={octaveShift}
              onChange={e => setOctaveShift(Number(e.target.value))}
              aria-label="Octave shift"
            >
              <option value={-2}>Octave −2 (Deep Sub)</option>
              <option value={-1}>Octave −1 (Bass)</option>
              <option value={0}>Octave 0 (Voice)</option>
              <option value={1}>Octave +1 (High Lead)</option>
            </select>
            <select
              className="select"
              value={bendMode}
              onChange={e => setBendMode(e.target.value as VoiceBendMode)}
              aria-label="Pitch bend style"
            >
              <option value="anchor">Bend: Anchor (Smart)</option>
              <option value="smooth">Bend: Smooth (Slide)</option>
              <option value="off">Bend: Off (Snap)</option>
            </select>
          </div>

          {/* Vochlea-style Interactive 12-Note Pitch Wheel + Live Vowel Wah Orb */}
          <div className="vs-wheel-row">
            <div className="vs-wheel" data-testid="vs-pitch-wheel" aria-label="Scale lock pitch wheel">
              <div className="vs-wheel-center">
                <div className="vs-wheel-note" data-testid="vs-live-symbol">{liveSymbol}</div>
                <div className="small muted">
                  {liveMidi !== null ? midiName(liveMidi) : `${SHARPS[rootPc]} ${customPcs ? 'Custom' : scaleObj.label}`}
                </div>
              </div>
              {WHEEL_NOTES.map((label, pcNum) => {
                const angle = (pcNum / 12) * Math.PI * 2 - Math.PI / 2
                const r = compact ? 54 : 68
                const x = Math.cos(angle) * r
                const y = Math.sin(angle) * r
                const on = allowedSet.has(pcNum)
                const isRoot = pcNum === rootPc
                const isNow = liveMidi !== null && (((liveMidi % 12) + 12) % 12) === pcNum
                return (
                  <button
                    key={label}
                    type="button"
                    className={`vs-wheel-dot${on ? ' on' : ''}${isRoot ? ' root' : ''}${isNow ? ' now' : ''}`}
                    style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }}
                    onClick={() => toggleWheelNote(pcNum)}
                    title={`Tap to ${on ? 'lock out' : 'allow'} ${label}`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            {/* Vowel Wah Orb + Guitarist Bridges */}
            <div className="stack" style={{ flex: 1, minWidth: 170, gap: 8 }}>
              <div className={`vs-vowel-card vowel-${liveVowel}`} data-testid="vs-vowel-orb">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <b>👄 Vowel → {vowelTarget.toUpperCase()}</b>
                  <span className="badge sm">{liveVowel.toUpperCase()} · {liveCutoff} Hz</span>
                </div>
                <div className="row" style={{ gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                  {(['ooo', 'aaa', 'eee'] as const).map(vw => (
                    <span key={vw} className={`vs-vowel-pill${liveVowel === vw ? ' now' : ''}`}>
                      {vw === 'ooo' ? 'OOO (Dark)' : vw === 'aaa' ? 'AAA (Warm)' : 'EEE (Bright)'}
                    </span>
                  ))}
                </div>
                <div className="vs-meter" style={{ marginTop: 6 }}>
                  <div className="vs-meter-fill" style={{ width: `${Math.round(((liveCutoff - 440) / 5560) * 100)}%` }} />
                </div>
              </div>

              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button
                  className="btn sm"
                  disabled={!lastNotes.length}
                  onClick={() => void sendHumToGuitarTab()}
                  data-testid="vs-to-tab-btn"
                  title="Convert your hummed melody into fingered guitar tab in Play!"
                >
                  🎸 Hum → Guitar Tab
                </button>
                <button
                  className="btn sm"
                  disabled={!lastNotes.length && !lastChords.length}
                  onClick={sendChordsToStrum}
                  data-testid="vs-to-strum-btn"
                  title="Send your hummed chord progression straight to Strum Machine!"
                >
                  🎶 Chords → Strum Machine
                </button>
              </div>
              <span className="small muted">
                {lastNotes.length > 0
                  ? `Last melody: ${lastNotes.length} note${lastNotes.length === 1 ? '' : 's'} saved to Beat Maker`
                  : 'Tap Record, hum a bassline or play guitar — it snaps into your key and plays right back!'}
              </span>
            </div>
          </div>

          {/* Pack 1: Tap-to-Fix Melody Take Editor */}
          {lastNotes.length > 0 && (
            <div className="vs-fix-box stack" style={{ gap: 6 }} data-testid="vs-fix-notes">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <span className="small"><b>🛠 Tap-to-Fix Melody ({lastNotes.length} notes):</b> nudge ▲/▼ in scale or × delete glitch</span>
                <button
                  className="btn sm primary"
                  onClick={() => {
                    const res = applyNotesToBeat(lastNotes, beat.bpm, true)
                    if (res) setStatus(`✓ Re-applied ${res.count} fixed notes to Beat Maker!`)
                  }}
                  data-testid="vs-reapply-notes"
                >
                  ✓ Re-Apply Synth
                </button>
              </div>
              <div className="vs-fix-chips">
                {lastNotes.slice(0, 24).map((n, i) => (
                  <span key={`${n.startMs}-${i}`} className="vs-fix-chip">
                    <button type="button" className="vs-fix-step" onClick={() => nudgeNotePitch(i, -1)} aria-label="Note down">▼</button>
                    <span className="vs-fix-label">{midiName(n.midi)}</span>
                    <button type="button" className="vs-fix-step" onClick={() => nudgeNotePitch(i, 1)} aria-label="Note up">▲</button>
                    <button
                      type="button"
                      className="vs-fix-del"
                      onClick={() => setLastNotes(prev => prev.filter((_, idx) => idx !== i))}
                      aria-label="Delete note"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============ PACK 3 & PACK 4: VOCODER / CHOIR + VOICE PAD & VOCAL CHOPS ============ */}
      {mode === 'vocoder' && (
        <div className="stack" style={{ gap: 10 }} data-testid="vs-vocoder-panel">
          {/* Pack 3: Real On-Device Vocoder / Talkbox / 4-Part Bon Iver Choir / Lo-Fi Robot */}
          <div className="panel stack" style={{ gap: 8 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <b>🤖 Vocoder, Talkbox &amp; 4-Part Choir (Speaker-Safe)</b>
              <span className="small muted">
                {rawClip
                  ? `✓ Vocal clip ready (${(rawClip.data.length / rawClip.sr).toFixed(1)}s) · Key: ${SHARPS[rootPc]}${scaleObj.minor ? 'm' : ''}`
                  : 'Tap ● Record Vocal Clip above to capture up to 4s silently!'}
              </span>
            </div>

            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {([
                ['vocoder', '🤖 Daft Vocoder'],
                ['talkbox', '🎸 Talkbox'],
                ['choir', '✨ 4-Part Choir'],
                ['robot', '📼 Lo-Fi Robot'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  className={`btn sm${vocoderPreset === id ? ' primary' : ''}`}
                  onClick={() => {
                    setVocoderPreset(id)
                    if (rawClip) runAndPlayVocoder(id, vocoderWet)
                  }}
                  data-testid={`vs-fx-${id}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <label className="small row" style={{ gap: 5, alignItems: 'center' }}>
                Dry ↔ Wet ({Math.round(vocoderWet * 100)}%)
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={vocoderWet}
                  onChange={e => setVocoderWet(Number(e.target.value))}
                  data-testid="vs-vocoder-wet"
                />
              </label>
              <select
                className="select"
                value={rootPc}
                onChange={e => setRootPc(Number(e.target.value))}
                aria-label="Vocoder chord key"
              >
                {SHARPS.map((n, idx) => <option key={n} value={idx}>Chord Key: {n}</option>)}
              </select>
              <button
                className="btn sm primary"
                disabled={!rawClip}
                onClick={() => runAndPlayVocoder()}
                data-testid="vs-play-fx"
              >
                ▶ Hear Processed
              </button>
              <button
                className="btn sm"
                disabled={!rawClip}
                onClick={() => void dropProcessedToBeatPad()}
                data-testid="vs-save-fx-pad"
              >
                + Drop onto Beat Pad
              </button>
            </div>
          </div>

          {/* Pack 4: Koala-Style Voice Synth Pad & Auto Vocal-Chop Sampler */}
          <div className="panel stack" style={{ gap: 8 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <b>🎛 Koala-Style Voice Synth Pad &amp; Vocal Chops</b>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button
                  className="btn sm primary"
                  disabled={!rawClip}
                  onClick={makeVoiceSynthPadNow}
                  data-testid="vs-build-voice-pad"
                  title="Sing one held note ('Ahhh' / 'Oooo') -> play your own voice across a full keyboard!"
                >
                  🎤 Build Voice Pad
                </button>
                <button
                  className="btn sm"
                  disabled={!rawClip}
                  onClick={makeVocalChopsNow}
                  data-testid="vs-build-chops"
                  title="Auto-slice a sung phrase into 4–6 tap-to-play Vocal Chop pads!"
                >
                  ✂️ Auto Vocal Chops
                </button>
              </div>
            </div>

            {!voicePad && !vocalChops.length && (
              <p className="small muted" style={{ margin: 0 }}>
                Sing a held “Ahhh” and tap <b>🎤 Build Voice Pad</b> to play your own voice as a keyboard synth — or sing a quick hook and tap <b>✂️ Auto Vocal Chops</b> to slice it into Beat Maker pads!
              </p>
            )}

            {voicePad && (
              <div className="stack" style={{ gap: 6 }} data-testid="vs-voice-pad-keys">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <span className="small"><b>🎹 {voicePad.label}</b> — tap keys to play your voice in {SHARPS[rootPc]} {scaleObj.label}:</span>
                  <button className="btn sm" onClick={() => void saveVoicePadToBeatMaker()} data-testid="vs-save-voice-pad">
                    + Save Pad to Beat Maker
                  </button>
                </div>
                <div className="vs-mini-keys">
                  {voicePadKeys.map(m => (
                    <button
                      key={m}
                      type="button"
                      className={`vs-key-btn${m % 12 === rootPc ? ' root' : ''}`}
                      onClick={() => playFloatSample(voicePad.data, voicePad.sr, m - voicePad.rootMidi, 0.92)}
                    >
                      {midiName(m)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {vocalChops.length > 0 && (
              <div className="stack" style={{ gap: 6 }} data-testid="vs-chop-pads">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <span className="small"><b>✂️ Vocal Chop Pads ({vocalChops.length})</b> — tap to perform live chops:</span>
                  <button className="btn sm" onClick={() => void saveVocalChopsToBeatMaker()} data-testid="vs-save-chops">
                    + Load Chops to Beat Maker
                  </button>
                </div>
                <div className="vs-chop-grid">
                  {vocalChops.map(ch => (
                    <button
                      key={ch.id}
                      type="button"
                      className="vs-chop-pad"
                      onClick={() => playFloatSample(ch.data, ch.sr, 0, 0.92)}
                    >
                      <b>{ch.label}</b>
                      <span className="small muted">{(ch.endSec - ch.startSec).toFixed(2)}s</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

