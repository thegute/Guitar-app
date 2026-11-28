// Unit tests for Speaker-First Voice Studio (Vochlea-inspired Voice -> Beats, Sounds & Synths):
// Beatbox acoustic feature extraction & classification (built-in + 4-tap personal training),
// Auto-BPM estimation, Scale/Custom Pitch-Wheel quantization, Auto-Key Detect, Anchor/Smooth pitch bend,
// 1-Note-to-Chords, Vowel Formant Wah analyzer (OOO/AAA/EEE), Beat Maker drum & synth/wah bridges,
// Hum-to-Guitar-Tab, Strum Machine progression bridge, and Phone <-> Tablet profile Cloud Sync.
import assert from 'node:assert/strict'
import {
  BEATBOX_SLOTS,
  VOICE_SCALES,
  VOICE_SYNTH_PRESETS,
  VoiceNoteStabilizer,
  analyzeVowelFromBins,
  buildTrainedTrigger,
  buildVoiceChord,
  classifyBeatboxHit,
  commitBeatboxHitsToBeat,
  commitVoiceTakeToBeat,
  detectSungKey,
  estimateBeatboxBpm,
  extractBeatboxFeature,
  quantizePitchToScale,
  rmsToVelocity,
  voiceChordsToStrumChart,
  voiceMelodyToGuitarSongDoc,
} from '../src/studio/voiceSynthEngine'
import {
  applyGrooveTightness,
  buildAdvancedVoiceTrack,
  buildVocalChopPads,
  buildVoiceSynthPad,
  cleanBeatboxHits,
  cleanVoiceNotes,
  drumifyOnsetsToBeat,
  fitMidiToRegister,
  renderVocalEffect,
} from '../src/studio/voiceProFx'
import { STARTERS } from '../src/studio/beat'
import { mergeBackups } from '../src/sync/cloudSync'

let passed = 0
function test(name: string, fn: () => void) {
  fn()
  passed++
}

function synthBins(sr: number, fftSize: number, peaks: [number, number][]): Float32Array {
  const bins = new Float32Array(fftSize / 2)
  const binHz = sr / fftSize
  for (const [hz, amp] of peaks) {
    const idx = Math.round(hz / binHz)
    for (let d = -2; d <= 2; d++) {
      const i = idx + d
      if (i >= 1 && i < bins.length) bins[i] += amp * (1 - Math.abs(d) * 0.25)
    }
  }
  return bins
}

function synthWave(sr: number, len: number, hz: number, noise = 0): Float32Array {
  const buf = new Float32Array(len)
  let seed = 1337
  for (let i = 0; i < len; i++) {
    seed = (seed * 16807) % 2147483647
    const r = (seed / 2147483647) * 2 - 1
    buf[i] = Math.sin((2 * Math.PI * hz * i) / sr) * (1 - noise) + r * noise
  }
  return buf
}

test('Beatbox classifier separates Kick, Snare, Closed Hat & Open Hat out of the box + personal training', () => {
  assert.equal(BEATBOX_SLOTS.length, 8)
  const sr = 48000
  const kickFeat = extractBeatboxFeature(synthWave(sr, 2048, 85, 0.05), synthBins(sr, 2048, [[85, 1.0], [180, 0.5]]), sr, 0.18)
  const snareFeat = extractBeatboxFeature(synthWave(sr, 2048, 1200, 0.55), synthBins(sr, 2048, [[900, 0.8], [2400, 1.0], [4500, 0.45]]), sr, 0.34)
  const hatFeat = extractBeatboxFeature(synthWave(sr, 2048, 6500, 0.9), synthBins(sr, 2048, [[3200, 0.45], [6800, 1.0], [8400, 0.8]]), sr, 0.14)
  const openFeat = extractBeatboxFeature(synthWave(sr, 2048, 6500, 0.9), synthBins(sr, 2048, [[3200, 0.45], [6800, 1.0], [8400, 0.8]]), sr, 0.82)

  assert.equal(classifyBeatboxHit(kickFeat, ['kick', 'snare', 'hat', 'open']).voice, 'kick')
  assert.equal(classifyBeatboxHit(snareFeat, ['kick', 'snare', 'hat', 'open']).voice, 'snare')
  assert.equal(classifyBeatboxHit(hatFeat, ['kick', 'snare', 'hat', 'open']).voice, 'hat')
  assert.equal(classifyBeatboxHit(openFeat, ['kick', 'snare', 'hat', 'open']).voice, 'open')

  // Personal 4-tap training overrides custom clap sound cleanly
  const customClap = extractBeatboxFeature(synthWave(sr, 2048, 1400, 0.4), synthBins(sr, 2048, [[1100, 1.0], [1600, 0.9]]), sr, 0.25)
  const trained = { clap: buildTrainedTrigger('clap', [customClap, customClap, customClap, customClap]) }
  assert.equal(classifyBeatboxHit(customClap, ['kick', 'snare', 'clap'], trained).voice, 'clap')
  assert.ok(rmsToVelocity(0.22) > rmsToVelocity(0.04))
})

test('Free-time Beatbox Auto-BPM detector locks onto natural groove tempo', () => {
  // 120 BPM quarter + eighth hits -> 500ms / 250ms spacing
  const hits120 = [0, 250, 500, 750, 1000, 1250, 1500, 2000]
  const bpm120 = estimateBeatboxBpm(hits120)
  assert.ok(Math.abs(bpm120 - 120) <= 2, `expected ~120 BPM, got ${bpm120}`)

  // 92 BPM -> beat = 652.17ms
  const hits92 = Array.from({ length: 8 }, (_, i) => i * (60000 / 92))
  const bpm92 = estimateBeatboxBpm(hits92)
  assert.ok(Math.abs(bpm92 - 92) <= 2, `expected ~92 BPM, got ${bpm92}`)
})

test('Scale Lock, Custom Pitch Wheel, Auto-Key Detect & Anchor/Smooth Pitch Bend', () => {
  assert.ok(VOICE_SCALES.length >= 10)
  assert.ok(VOICE_SYNTH_PRESETS.length >= 10)
  // C major pentatonic: C D E G A (0,2,4,7,9). F (65) should snap cleanly to E (64) or G (67) -> E (64) is 1 semi away!
  assert.equal(quantizePitchToScale(65.1, 0, 'major pentatonic').midi, 64)
  // Custom pitch wheel allowing only A (9) & E (4)
  assert.equal(quantizePitchToScale(68.2, 9, 'major', [4, 9]).midi, 69)

  // Auto-key detect on an A minor melody resolving on A
  const det = detectSungKey([57, 60, 62, 64, 67, 64, 62, 60, 57])
  assert.equal(det.rootPc, 9)
  assert.equal(det.scaleId, 'minor')

  // Anchor (IntelliBend) holds note cleanly with ±28¢ deadzone, bends beyond ±28¢, and steps cleanly on 2 consecutive frames
  const stab = new VoiceNoteStabilizer()
  const f1 = stab.step(60.05, 0, 'major', 'anchor')
  assert.equal(f1.midi, 60)
  assert.equal(f1.changed, true)
  const f2 = stab.step(60.15, 0, 'major', 'anchor') // +15¢ inside deadzone -> 0 bend
  assert.equal(f2.changed, false)
  assert.equal(f2.bendCents, 0)
  const f3 = stab.step(60.55, 0, 'major', 'anchor') // +55¢ intentional bend -> positive bend
  assert.ok(f3.bendCents > 20)
  stab.step(62.0, 0, 'major', 'anchor') // 1st frame on D
  const f5 = stab.step(62.0, 0, 'major', 'anchor') // 2nd consecutive frame -> steps to D
  assert.equal(f5.midi, 62)
  assert.equal(f5.changed, true)
})

test('1-Note-to-Chords & Live Vowel Formant Wah analyzer (OOO / AAA / EEE)', () => {
  const cTri = buildVoiceChord(60, 0, false, 'triad', 'close')
  assert.equal(cTri.symbol, 'C')
  assert.deepEqual(cTri.midis, [60, 64, 67])

  const am7 = buildVoiceChord(57, 9, true, 'seventh', 'close')
  assert.equal(am7.symbol, 'Am7')
  assert.equal(am7.midis.length, 4)

  const sr = 48000
  const ooo = analyzeVowelFromBins(synthBins(sr, 2048, [[320, 1.0], [420, 0.7]]), sr)
  const aaa = analyzeVowelFromBins(synthBins(sr, 2048, [[760, 1.0], [1150, 0.85]]), sr)
  const eee = analyzeVowelFromBins(synthBins(sr, 2048, [[300, 0.4], [2400, 1.0], [2900, 0.8]]), sr)
  assert.equal(ooo.vowel, 'ooo')
  assert.equal(aaa.vowel, 'aaa')
  assert.equal(eee.vowel, 'eee')
  assert.ok(ooo.cutoffHz < aaa.cutoffHz && aaa.cutoffHz < eee.cutoffHz)
})

test('Bridges into Beat Maker (Drums + Synth/Vowel Wah), Play Guitar Tab, Strum Machine & Cloud Sync', () => {
  const base = STARTERS[0].make()
  const withDrums = commitBeatboxHitsToBeat(
    base,
    [
      { voice: 'kick', timeMs: 0, vel: 0.9 },
      { voice: 'hat', timeMs: 250, vel: 0.6 },
      { voice: 'snare', timeMs: 500, vel: 0.85 },
    ],
    120,
    1,
    true,
  )
  assert.equal(withDrums.bpm, 120)
  assert.ok(withDrums.rows.some(r => r.voice === 'kick' && r.steps[0] >= 0.85))
  assert.ok(withDrums.rows.some(r => r.voice === 'snare' && r.steps[4] >= 0.8))

  const withSynth = commitVoiceTakeToBeat(
    withDrums,
    [
      { midi: 57, startMs: 0, durMs: 480, vel: 0.8, cutoffHz: 620 },
      { midi: 60, startMs: 500, durMs: 480, vel: 0.85, cutoffHz: 3900 },
    ],
    { instrId: 'juno', bpm: 120, chordMode: 'triad', keyPc: 9, minor: true },
  )
  const junoTrack = withSynth.tracks.find(t => t.inst === 'juno')
  assert.ok(junoTrack && junoTrack.notes.length === 6)
  assert.equal(junoTrack.notes[0].f, 620)
  assert.equal(junoTrack.notes[3].f, 3900)

  const doc = voiceMelodyToGuitarSongDoc(
    [
      { midi: 57, startMs: 0, durMs: 500, vel: 0.8 },
      { midi: 60, startMs: 500, durMs: 500, vel: 0.8 },
      { midi: 62, startMs: 1000, durMs: 500, vel: 0.8 },
    ],
    { key: 'A', scaleLabel: 'Minor Pentatonic', bpm: 100, tuning: [40, 45, 50, 55, 59, 64] },
  )
  assert.ok(doc.song.tracks[0].bars.length >= 1)
  assert.equal(doc.song.tracks[0].bars[0].steps.length, 3)

  const chart = voiceChordsToStrumChart(['Am', 'F', 'C', 'G'], 'A', true, 100)
  assert.equal(chart.bars.length, 4)
  assert.equal(chart.bars[0].chords[0], 'Am')

  // Cloud Sync merges trained voice triggers across Phone & Tablet without losing either
  const merged = mergeBackups(
    {
      app: 'KGuitar', version: 1, createdAt: 1000,
      storage: {
        'kg:voiceStudioProfile': JSON.stringify({ version: 1, triggers: { kick: { updatedAt: 500 } }, updatedAt: 500 }),
        'kg:voiceStudioProfiles': JSON.stringify([{ id: 'default', name: 'Default', updatedAt: 100 }, { id: 'p-phone', name: 'Phone Room', updatedAt: 500 }]),
      },
      songs: [],
    },
    {
      app: 'KGuitar', version: 1, createdAt: 2000,
      storage: {
        'kg:voiceStudioProfile': JSON.stringify({ version: 1, triggers: { snare: { updatedAt: 600 } }, updatedAt: 600 }),
        'kg:voiceStudioProfiles': JSON.stringify([{ id: 'default', name: 'Default', updatedAt: 200 }, { id: 'p-tab', name: 'Tablet Kit', updatedAt: 700 }]),
      },
      songs: [],
    },
  )
  const vp = JSON.parse(merged.merged.storage['kg:voiceStudioProfile']) as { triggers: Record<string, unknown> }
  assert.ok(vp.triggers.kick && vp.triggers.snare)
  const vps = JSON.parse(merged.merged.storage['kg:voiceStudioProfiles']) as { id: string; updatedAt: number }[]
  assert.equal(vps.length, 3)
  assert.equal(vps.find(p => p.id === 'default')?.updatedAt, 200)
})

test('Pack 1: Voice Register folding, Auto Ghost-Cleanup & Groove Tightness slider', () => {
  // Register folding keeps baritone voice inside D2..G4 (38..67) and guitar inside E2..D6 (40..86)
  assert.ok(fitMidiToRegister(84, 'low') <= 67 && fitMidiToRegister(84, 'low') >= 38)
  assert.ok(fitMidiToRegister(28, 'guitar') >= 40 && fitMidiToRegister(28, 'guitar') <= 86)

  // Ghost cleanup removes <65ms double-triggers & quiet noise pops, keeping stronger hit
  const cleanedHits = cleanBeatboxHits([
    { voice: 'kick', timeMs: 100, vel: 0.7 },
    { voice: 'snare', timeMs: 130, vel: 0.92 }, // within 65ms -> louder snare wins
    { voice: 'hat', timeMs: 300, vel: 0.12 },   // below minVel -> stripped
    { voice: 'hat', timeMs: 500, vel: 0.75 },
  ])
  assert.equal(cleanedHits.length, 2)
  assert.equal(cleanedHits[0].voice, 'snare')

  // Melody ghost cleanup strips <55ms pitch blips and merges adjacent micro-splits of same note
  const cleanedNotes = cleanVoiceNotes([
    { midi: 60, startMs: 0, durMs: 35, vel: 0.8 },    // <55ms blip -> stripped
    { midi: 62, startMs: 100, durMs: 200, vel: 0.7 },
    { midi: 62, startMs: 320, durMs: 180, vel: 0.85 }, // 20ms gap same midi -> merged
  ])
  assert.equal(cleanedNotes.length, 1)
  assert.equal(cleanedNotes[0].midi, 62)
  assert.equal(cleanedNotes[0].durMs, 400)

  // Groove tightness: 0% keeps raw timeMs, 100% snaps directly to 1/16th grid (125ms at 120 BPM)
  const rawHit = [{ voice: 'kick' as const, timeMs: 145, vel: 0.9 }]
  assert.equal(applyGrooveTightness(rawHit, 120, 0)[0].timeMs, 145)
  assert.equal(applyGrooveTightness(rawHit, 120, 1)[0].timeMs, 125)
  const pocket = applyGrooveTightness(rawHit, 120, 0.5)[0].timeMs
  assert.ok(pocket > 125 && pocket < 145)
})

test('Pack 2: Voice Arpeggiator, Chord Rhythm Patterns & Vowel FX Targets (Wah/Stutter/Drive/Shimmer)', () => {
  const base = STARTERS[0].make()
  const heldNote = [{ midi: 57, startMs: 0, durMs: 1000, vel: 0.8, cutoffHz: 4600 }]

  // Arpeggiator Up at 1/16th turns 1 held note (8 steps at 120 BPM) into 8 arpeggiated 16th notes!
  const arpBeat = buildAdvancedVoiceTrack(base, heldNote, {
    instrId: 'juno', bpm: 120, chordMode: 'triad', voicing: 'close',
    chordRhythm: 'pad', arpMode: 'up', arpRate: '16th',
    vowelTarget: 'wah', vowelOn: true, keyPc: 9, minor: true,
  })
  const arpTrack = arpBeat.tracks.find(t => t.inst === 'juno')
  assert.ok(arpTrack && arpTrack.notes.length === 8)

  // Chord Rhythm Stabs creates rhythmic chord hits instead of 1 long pad
  const stabBeat = buildAdvancedVoiceTrack(base, heldNote, {
    instrId: 'wurlitzer', bpm: 120, chordMode: 'triad', voicing: 'close',
    chordRhythm: 'stabs', arpMode: 'off', arpRate: '8th',
    vowelTarget: 'shimmer', vowelOn: true, keyPc: 9, minor: true,
  })
  const stabTrack = stabBeat.tracks.find(t => t.inst === 'wurlitzer')
  // 3 stab positions × (3 triad notes + 1 shimmer octave note because cutoffHz=4600 is bright!) = 12 notes
  assert.ok(stabTrack && stabTrack.notes.length === 12)

  // Vowel Stutter Gate triggers rhythmic 16th stutters on bright EEE vowel
  const stutterBeat = buildAdvancedVoiceTrack(base, heldNote, {
    instrId: 'prophet', bpm: 120, chordMode: 'single', voicing: 'close',
    chordRhythm: 'pad', arpMode: 'off', arpRate: '8th',
    vowelTarget: 'stutter', vowelOn: true, keyPc: 9, minor: true,
  })
  const stTrack = stutterBeat.tracks.find(t => t.inst === 'prophet')
  assert.ok(stTrack && stTrack.notes.length === 4)
})

test('Pack 3 & Pack 4: Vocoder / Talkbox / 4-Part Choir / Lo-Fi Robot & Voice Pad / Auto Vocal Chops', () => {
  const sr = 24000
  const len = Math.floor(sr * 1.2)
  const vocal = new Float32Array(len)
  // Synthesize a realistic 3-syllable vocal phrase around A3 (220 Hz) with harmonics
  for (let i = 0; i < len; i++) {
    const t = i / sr
    const env = (t > 0.08 && t < 0.36) || (t > 0.46 && t < 0.74) || (t > 0.84 && t < 1.12) ? 0.65 : 0.002
    vocal[i] = env * (0.65 * Math.sin(2 * Math.PI * 220 * t) + 0.35 * Math.sin(2 * Math.PI * 660 * t))
  }

  for (const preset of ['vocoder', 'talkbox', 'choir', 'robot'] as const) {
    const out = renderVocalEffect(vocal, sr, preset, { rootPc: 9, minor: true, wet: 0.9 })
    assert.equal(out.length, vocal.length)
    let peak = 0
    for (let i = 0; i < out.length; i++) {
      assert.ok(Number.isFinite(out[i]) && Math.abs(out[i]) <= 1.0, `${preset} sample out of bounds`)
      peak = Math.max(peak, Math.abs(out[i]))
    }
    assert.ok(peak > 0.05, `${preset} rendered silent audio`)
  }

  const pad = buildVoiceSynthPad(vocal, sr, 57)
  assert.ok(pad.data.length > sr * 0.15)
  assert.ok(pad.rootMidi >= 36 && pad.rootMidi <= 84)

  const chops = buildVocalChopPads(vocal, sr, 6)
  assert.ok(chops.length >= 2 && chops.length <= 6)
  assert.ok(chops.every(ch => ch.data.length > 0))
})

test('Pack 5: Drumify turns ANY tapped/clapped rhythm into full Kick + Snare + Hat + Ghost groove across all 5 styles', () => {
  const base = STARTERS[0].make()
  const taps = [
    { timeMs: 0, vel: 0.9 },
    { timeMs: 375, vel: 0.55 },
    { timeMs: 500, vel: 0.88 },
    { timeMs: 1000, vel: 0.85 },
    { timeMs: 1500, vel: 0.92 },
  ]
  for (const style of ['rock', 'hiphop', 'funk', 'lofi', 'house'] as const) {
    const beat = drumifyOnsetsToBeat(base, taps, 120, style, true)
    assert.equal(beat.bpm, 120)
    const kick = beat.rows.find(r => r.voice === 'kick')
    const snare = beat.rows.find(r => r.voice === 'snare')
    const hat = beat.rows.find(r => r.voice === 'hat')
    assert.ok(kick && kick.steps.some(v => v > 0), `${style} missing kick`)
    assert.ok(snare && snare.steps.some(v => v > 0), `${style} missing snare`)
    assert.ok(hat && (hat.steps.some(v => v > 0) || style === 'house'), `${style} missing hat`)
  }
})

console.log(`voice-synth-studio: ${passed}/${passed} passed`)

