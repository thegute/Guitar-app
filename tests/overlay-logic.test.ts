// Unit tests for Android Floating Overlay Bubble helpers (src/overlay/bridge.ts & src/overlay/handGuideHelper.ts)
import assert from 'node:assert/strict'
import { appendChordTrail, formatTrailForJam, guessBestScale, type TrailChord } from '../src/overlay/bridge'
import { scaleBoxesToHandGroups, voicingToHandGroup } from '../src/overlay/handGuideHelper'

let pass = 0
function test(name: string, fn: () => void) {
  fn()
  pass++
  console.log(`  ok  ${name}`)
}

console.log('overlay-logic tests')

test('appendChordTrail deduplicates back-to-back chords and caps history at maxLen', () => {
  let trail: TrailChord[] = []
  trail = appendChordTrail(trail, 'Em', 'E', true, 4, 1)
  trail = appendChordTrail(trail, 'Em', 'E', true, 4, 2) // consecutive duplicate ignored
  assert.equal(trail.length, 1)
  trail = appendChordTrail(trail, 'C', 'C', false, 4, 3)
  trail = appendChordTrail(trail, 'G', 'G', false, 4, 4)
  trail = appendChordTrail(trail, 'D', 'D', false, 4, 5)
  trail = appendChordTrail(trail, 'Em', 'E', true, 4, 6) // repeat later IS allowed and trims oldest
  assert.deepEqual(formatTrailForJam(trail), ['C', 'G', 'D', 'Em'])
})

test('guessBestScale picks musical pentatonic / mode suggestions for major, minor, and dominant 7', () => {
  const gMaj = guessBestScale('G', false, 'G')
  assert.match(gMaj, /G major pentatonic/)
  assert.match(gMaj, /E minor pentatonic/)

  const eMin = guessBestScale('E', true, 'Em')
  assert.match(eMin, /E minor pentatonic/)
  assert.match(eMin, /G maj/)

  const a7 = guessBestScale('A', false, 'A7')
  assert.match(a7, /Mixolydian/)
})

test('voicingToHandGroup converts open & barre chords into numbered 1-2-3-4 HandGroups', () => {
  const openEm = voicingToHandGroup({ frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0] })
  assert.equal(openEm.open, true)
  assert.equal(openEm.base, 1)
  assert.equal(openEm.notes.length, 6)
  assert.equal(openEm.notes.find(n => n.string === 1)?.finger, 2)
  assert.equal(openEm.notes.find(n => n.string === 2)?.finger, 3)

  const barreAm = voicingToHandGroup({ frets: [5, 7, 7, 5, 5, 5], fingers: [1, 3, 4, 1, 1, 1], barres: [5] })
  assert.equal(barreAm.open, false)
  assert.equal(barreAm.base, 5)
  assert.deepEqual(barreAm.barre, { finger: 1, fret: 5, strings: [0, 3, 4, 5] })
})

test('scaleBoxesToHandGroups builds 5 pentatonic hand boxes with valid 0..4 finger assignments', () => {
  const stdGuitar = [40, 45, 50, 55, 59, 64]
  const boxes = scaleBoxesToHandGroups(9, true, stdGuitar) // A minor pentatonic
  assert.equal(boxes.length, 5)
  assert.equal(boxes[0].group.base, 5) // Box 1 starts at fret 5 (A on low E)
  for (const b of boxes) {
    assert.ok(b.group.notes.length >= 10, `box ${b.label} should have notes across strings`)
    for (const n of b.group.notes) {
      assert.ok(n.finger >= 0 && n.finger <= 4, `finger ${n.finger} out of 0..4 range`)
    }
  }
})

import {
  DEMO_CAPO_TAB,
  OVERLAY_INSTRUMENTS,
  OVERLAY_TUNINGS,
  RollingPcmRing,
  detectCapoFromTabAndAudio,
  detectPolyphonicGuitarMidis,
  formatStepsAsAsciiTab,
  getOverlayInstrument,
  getOverlayTuning,
  guitarMatchesTabStep,
  inferChordForTabWindow,
  matchAudioToTabStep,
  pimaForString,
  stepsToOverlayLiveHand,
} from '../src/overlay/tabVision'
import { computeDbSpectrum } from '../src/overlay/bridge'

test('detectPolyphonicGuitarMidis extracts simultaneous capo notes and rejects sub-capo ghosts', () => {
  const sr = 16000
  const n = 2048
  const pcm = new Float32Array(n)
  // Synthesize a Capo-4 acoustic double-stop: G-shape bass B2 (MIDI 47, ~123.5 Hz) + high B4 (MIDI 71, ~493.9 Hz) + D#4 (MIDI 63, ~311.1 Hz)
  // Plus a low rumble at 82 Hz (E2, MIDI 40) that should be REJECTED because Capo 4 floor is MIDI 44!
  const freqs = [82.41, 123.47, 311.13, 493.88]
  const amps = [0.25, 0.45, 0.35, 0.3]
  for (let i = 0; i < n; i++) {
    let v = 0
    for (let k = 0; k < freqs.length; k++) {
      v += Math.sin((2 * Math.PI * freqs[k] * i) / sr) * amps[k]
      v += Math.sin((2 * Math.PI * freqs[k] * 2 * i) / sr) * amps[k] * 0.45
    }
    pcm[i] = v
  }
  const db = computeDbSpectrum(pcm, n)
  const detected = detectPolyphonicGuitarMidis(db, sr / n, 44, 84, 4)
  const midis = detected.map(d => d.midi)
  assert.ok(midis.includes(47), `expected B2 (47) in ${midis}`)
  assert.ok(midis.includes(63), `expected D#4 (63) in ${midis}`)
  assert.ok(!midis.includes(40), `sub-capo E2 (40) should be rejected by Capo 4 floor (44): ${midis}`)
})

test('matchAudioToTabStep & guitarMatchesTabStep honor capo and tuning offsets', () => {
  const std = getOverlayTuning('std').midis
  assert.equal(OVERLAY_TUNINGS.length >= 6, true)
  // Step 0 of DEMO_CAPO_TAB is low E fret 3 + B fret 0; with Capo 4 -> sounding MIDI 47 (B2) & 63 (D#4)
  assert.equal(guitarMatchesTabStep(DEMO_CAPO_TAB[0], [47, 63], std, 4), true)
  assert.equal(guitarMatchesTabStep(DEMO_CAPO_TAB[0], [40, 59], std, 4), false)
  // Next step (step 1) is G string open (55 + 4 = 59 = B3)
  const nextIdx = matchAudioToTabStep(DEMO_CAPO_TAB, 0, [59], std, 4)
  assert.equal(nextIdx, 1)
})

test('detectCapoFromTabAndAudio identifies exact Capo fret from on-screen tab vs live audio', () => {
  const std = getOverlayTuning('std').midis
  // Tab shows low E fret 3 + B fret 0; audio plays B2 (47) + D#4 (63) -> Capo 4!
  const hit = detectCapoFromTabAndAudio(DEMO_CAPO_TAB[0], [47, 63], std)
  assert.ok(hit)
  assert.equal(hit.capo, 4)
  assert.ok(hit.confidence >= 0.7)
})

test('inferChordForTabWindow tags both Capo shape chord and concert sounding chord', () => {
  const std = getOverlayTuning('std').midis
  // Bar 0 of DEMO_CAPO_TAB outlines G-B-D-F# (Gmaj7 shape); with Capo 4 it sounds as Bmaj7!
  const chord = inferChordForTabWindow(DEMO_CAPO_TAB, 0, std, 4, false)
  assert.ok(chord)
  assert.equal(chord.shapeChord, 'Gmaj7')
  assert.equal(chord.soundingChord, 'Bmaj7')
})

test('formatStepsAsAsciiTab exports clean shareable ASCII tab with Capo & Tuning header', () => {
  const std = getOverlayTuning('std').midis
  const txt = formatStepsAsAsciiTab(DEMO_CAPO_TAB.slice(0, 4), std, 4, 'Capo Demo')
  assert.match(txt, /Capo Demo · Capo 4/)
  assert.match(txt, /E\s*\|3-/)
  assert.equal(txt.split('\n').length, 7) // 1 header + 6 strings
})

test('stepsToOverlayLiveHand builds Capo-relative frets, Hand Size, Alt Fingering & Multi-Instrument', () => {
  const std = getOverlayTuning('std').midis
  assert.equal(OVERLAY_INSTRUMENTS.length, 4)
  assert.equal(getOverlayInstrument('uke4').strings, 4)
  const res = stepsToOverlayLiveHand(DEMO_CAPO_TAB, 0, std, 4, { showPima: true, handSize: 'small', altIndex: 1 })
  assert.ok(res)
  assert.match(res.label, /Capo 4/)
  assert.equal(res.pimaCue, 'p+m')
  assert.equal(pimaForString(5, 6), 'a')
  assert.equal(res.liveHand.activeNow.length, 2)
  assert.equal(res.liveHand.activeNow[0].fret, 3)
  assert.ok(res.liveHand.nextNotes && res.liveHand.nextNotes.length > 0)
})

test('RollingPcmRing stores and snapshots the latest audio cleanly across wraparound', () => {
  const ring = new RollingPcmRing(2, 100) // capacity = 200 samples
  const a = new Float32Array(150).map((_, i) => i)
  const b = new Float32Array(100).map((_, i) => 150 + i)
  ring.push(a)
  ring.push(b) // total 250 pushed -> keeps last 200 (50..249)
  assert.equal(ring.secondsAvailable(), 2)
  const snap = ring.snapshot(1) // last 100 samples -> 150..249
  assert.equal(snap.length, 100)
  assert.equal(snap[0], 150)
  assert.equal(snap[99], 249)
})

console.log(`overlay-logic: ${pass} passed`)
