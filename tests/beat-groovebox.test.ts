// Unit tests for the tactile Beat Maker Groovebox engine (11 scales, diatonic chords, 4x8 clip matrix,
// 1-tap AI clip filler, arpeggiator engine, and live MIDI-to-3D-Guitar-Hand mapping).
import assert from 'node:assert/strict'
import {
  GROOVE_SCALES,
  NUM_SCENES,
  applyLaneClipToBeat,
  arpIntervalMs,
  diatonicChordPads,
  generateLaneClip,
  initGrooveDeckFromBeat,
  midiToGuitarHand,
  nextArpNote,
  scalePadNotes,
  scalePcs,
} from '../src/studio/groovebox'
import { STARTERS } from '../src/studio/beat'

const STD_TUNING = [40, 45, 50, 55, 59, 64]
let passed = 0
function test(name: string, fn: () => void) {
  fn()
  passed++
}

test('All 11 musical scales generate strictly in-scale pad notes with root flags', () => {
  assert.equal(GROOVE_SCALES.length, 11)
  for (const sc of GROOVE_SCALES) {
    const allowed = new Set(scalePcs(0, sc.id)) // Key of C
    const pads = scalePadNotes('C', sc.id, 4, 16)
    assert.equal(pads.length, 16)
    assert.equal(pads[0].isRoot, true, `pad 0 should be root for ${sc.id}`)
    for (const p of pads) {
      assert.ok(allowed.has(p.midi % 12), `note ${p.note} (${p.midi}) outside scale ${sc.id}`)
    }
  }
})

test('diatonicChordPads produces 8 musical in-key chords with Roman numerals and 7ths toggle', () => {
  const cMaj = diatonicChordPads('C', 'major', 4, false)
  assert.equal(cMaj.length, 8)
  assert.equal(cMaj[0].symbol, 'C')
  assert.equal(cMaj[0].roman, 'I')
  assert.equal(cMaj[1].symbol, 'Dm')
  assert.equal(cMaj[5].symbol, 'Am')
  assert.equal(cMaj[7].symbol, 'G7')

  const cMaj7 = diatonicChordPads('C', 'major', 4, true)
  assert.equal(cMaj7[0].symbol, 'Cmaj7')
  assert.equal(cMaj7[1].symbol, 'Dm7')
  assert.equal(cMaj7[4].symbol, 'G7')
})

test('Arpeggiator sequence modes (up, down, updown, random) and tempo interval work cleanly', () => {
  const triad = [60, 64, 67]
  assert.deepEqual([0, 1, 2, 3].map(i => nextArpNote(triad, 'up', i)), [60, 64, 67, 60])
  assert.deepEqual([0, 1, 2, 3].map(i => nextArpNote(triad, 'down', i)), [67, 64, 60, 67])
  assert.deepEqual([0, 1, 2, 3, 4].map(i => nextArpNote(triad, 'updown', i)), [60, 64, 67, 64, 60])
  assert.ok(triad.includes(nextArpNote(triad, 'random', 5)!))
  assert.equal(arpIntervalMs(120, '1/8'), 250)
  assert.equal(arpIntervalMs(120, '1/16'), 125)
})

test('4x8 Clip Matrix initializes from Beat and 1-tap AI clip filler generates valid notes for all 4 lanes', () => {
  const baseBeat = STARTERS[0].make()
  const deck = initGrooveDeckFromBeat(baseBeat)
  assert.equal(deck.clips.drums.length, NUM_SCENES)
  assert.equal(deck.clips.bass.length, NUM_SCENES)
  assert.equal(deck.clips.chords.length, NUM_SCENES)
  assert.equal(deck.clips.lead.length, NUM_SCENES)

  let b = baseBeat
  for (const lane of ['drums', 'bass', 'chords', 'lead'] as const) {
    const clip = generateLaneClip(lane, b, 'dorian', 3, deck.laneInst[lane === 'drums' ? 'bass' : lane])
    b = applyLaneClipToBeat(b, lane, clip, deck.laneInst[lane === 'drums' ? 'bass' : lane], deck.tones[lane])
    if (lane === 'drums') {
      assert.ok(b.rows.length >= 2, 'drums clip should populate drum rows')
    } else {
      assert.ok((clip.notes?.length ?? 0) > 0, `${lane} clip should generate playable notes`)
    }
  }
  assert.ok(b.tracks.length >= 3, 'Beat should now have bass, chords, and lead tracks')
})

test('midiToGuitarHand maps single notes & arpeggio steps to valid guitar strings/frets for 3D Ghost Hand', () => {
  // Middle C (MIDI 60) anchored near fret 5 -> G string fret 5 (55 + 5 = 60)
  const c4 = midiToGuitarHand(60, STD_TUNING, 5)!
  assert.ok(c4, 'expected valid mapping for C4')
  assert.equal(STD_TUNING[c4.string] + c4.fret, 60)
  assert.equal(c4.liveHand.activeNow.length, 1)
  assert.equal(c4.liveHand.activeNow[0].fret, c4.fret)

  // Low sub-bass note (MIDI 36) folds up cleanly into playable guitar range
  const low = midiToGuitarHand(36, STD_TUNING, 3)!
  assert.ok(low && low.fret >= 0 && low.fret <= 17)
})

console.log(`beat-groovebox.test.ts: ${passed} passed`)
