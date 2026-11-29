// Unit tests for 3D Ghost Hand & Hand Coach voicing/triad/arpeggio/tab conversion across all chord types.
import assert from 'node:assert/strict'
import { voicingToLiveHand, singleStepToLiveHand } from '../src/hand/voicingHand'
import { CHORD_GROUPS } from '../src/theory/chords'
import { chordShapes, current, setInstrument } from '../src/instrument'
import { cagedShapes } from '../src/learn/caged'

setInstrument('guitar')
const guitar = current()

let passed = 0
function test(name: string, fn: () => void) {
  fn()
  passed++
}

test('Open Em has active fingers 2 & 3, open position, zero muted strings', () => {
  const res = voicingToLiveHand('Em', { frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], barres: [] })
  assert.equal(res.group.open, true)
  assert.equal(res.group.base, 1)
  assert.equal(res.group.barre, undefined)
  assert.deepEqual(res.mutedStrings, [])
  const fretted = res.activeNow.filter(n => n.fret > 0)
  assert.deepEqual(fretted, [
    { string: 1, fret: 2, finger: 2 },
    { string: 2, fret: 2, finger: 3 },
  ])
})

test('Open C has Low E muted, fingers 3-2-1, open position', () => {
  const res = voicingToLiveHand('C', { frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], barres: [] })
  assert.equal(res.group.open, true)
  assert.deepEqual(res.mutedStrings, [0])
  assert.equal(res.activeNow.find(n => n.string === 4)?.finger, 1)
  assert.equal(res.activeNow.find(n => n.string === 2)?.finger, 2)
  assert.equal(res.activeNow.find(n => n.string === 1)?.finger, 3)
})

test('F Major Barre detects full-finger Index barre on fret 1', () => {
  const res = voicingToLiveHand('F', { frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], barres: [1], baseFret: 1 })
  assert.equal(res.group.barre?.fret, 1)
  assert.equal(res.group.barre?.finger, 1)
  assert.deepEqual(res.group.barre?.strings, [0, 4, 5])
})

test('A Major Barre at Fret 5 sets base=5, open=false, and infers barre even when fingers are omitted', () => {
  const res = voicingToLiveHand('A', { frets: [5, 7, 7, 6, 5, 5], fingers: [0, 0, 0, 0, 0, 0], barres: [], baseFret: 5 })
  assert.equal(res.group.open, false)
  assert.equal(res.group.base, 5)
  assert.equal(res.group.barre?.fret, 5)
  assert.equal(res.group.barre?.finger, 1)
  assert.equal(res.activeNow.find(n => n.string === 3)?.finger, 2)
  assert.equal(res.activeNow.find(n => n.string === 1)?.finger, 3)
  assert.equal(res.activeNow.find(n => n.string === 2)?.finger, 4)
})

test('High-fret 3-note triad (Fret 7) infers clean 1-4 fingers and mutes unused strings', () => {
  const res = voicingToLiveHand('D triad', { frets: [-1, -1, -1, 7, 7, 5], baseFret: 5 })
  assert.equal(res.group.open, false)
  assert.equal(res.group.base, 5)
  assert.deepEqual(res.mutedStrings, [0, 1, 2])
  assert.equal(res.activeNow.length, 3)
  for (const n of res.activeNow) {
    assert.ok(n.finger >= 1 && n.finger <= 4, `expected finger 1..4, got ${n.finger}`)
  }
})

test('Single-note tab/arpeggio step at Fret 12 activates only active finger & keeps 4-fret box', () => {
  const res = singleStepToLiveHand({
    label: 'Lead Fr 12',
    boxNotes: [
      { string: 3, fret: 10 },
      { string: 3, fret: 12 },
      { string: 4, fret: 10 },
      { string: 4, fret: 13 },
    ],
    active: [{ string: 3, fret: 12 }],
    base: 10,
    nStr: 6,
  })
  assert.equal(res.group.open, false)
  assert.equal(res.group.base, 10)
  assert.deepEqual(res.activeNow, [{ string: 3, fret: 12, finger: 3 }])
  assert.deepEqual(res.mutedStrings, [0, 1, 2, 4, 5])
})

test('Every chord type across CHORD_GROUPS converts cleanly for 6-string guitar', () => {
  // uses module-level guitar instance
  let shapesChecked = 0
  for (const grp of CHORD_GROUPS) {
    for (const t of grp.types) {
      const vs = chordShapes('C', t.suffix, guitar)
      for (const v of vs) {
        const res = voicingToLiveHand(`C${t.suffix}`, v, { nStr: guitar.strings })
        assert.ok(res.group.base >= 1 && res.group.base <= 19)
        for (const n of res.activeNow) {
          assert.ok(n.string >= 0 && n.string < 6)
          assert.ok(n.finger >= 0 && n.finger <= 4)
        }
        shapesChecked++
      }
    }
  }
  assert.ok(shapesChecked > 100, `expected >100 chord shapes checked, got ${shapesChecked}`)
})

test('All 5 CAGED shapes (Major & Minor) convert cleanly up the neck', () => {
  // uses module-level guitar instance
  for (const minor of [false, true]) {
    const shapes = cagedShapes(0, minor, guitar)
    assert.equal(shapes.length, 5)
    for (const sh of shapes) {
      const res = voicingToLiveHand(`C${minor ? 'm' : ''} · ${sh.letter}`, { frets: sh.frets, baseFret: Math.max(1, sh.lo) }, { nStr: 6 })
      assert.ok(res.activeNow.length >= 3)
      for (const n of res.activeNow) {
        assert.ok(n.finger >= 0 && n.finger <= 4)
      }
    }
  }
})

import { voicingForFlowChord } from '../src/theory/flowVoicings'
import { handGroups, liveHandState } from '../src/play/handShape'
import type { FlatStep } from '../src/tabs/model'

test('C Top 3 triad past fret 12 uses 2 fingers on fret 12 and 1 finger on fret 13 (never open+13)', () => {
  const at5 = voicingForFlowChord('C', guitar, 'triad-top', 5)!
  assert.ok(!(at5.voicing.frets.includes(0) && at5.voicing.frets.some(f => f > 4)), `impossible grip: ${at5.voicing.frets}`)

  const at12 = voicingForFlowChord('C', guitar, 'triad-top', 12)!
  assert.deepEqual(at12.voicing.frets, [-1, -1, -1, 12, 13, 12])
  const lh = voicingToLiveHand('C', at12.voicing, { nStr: 6 })
  const on12 = lh.activeNow.filter(n => n.fret === 12)
  const on13 = lh.activeNow.filter(n => n.fret === 13)
  assert.equal(on12.length, 2, 'must have 2 fingers on fret 12')
  assert.equal(on13.length, 1, 'must have 1 finger on fret 13')
  assert.equal(new Set(lh.activeNow.map(n => n.finger)).size, 3, 'all 3 fingers distinct')

  // Exhaustive check across all 12 keys x major/minor x 3 triad styles x 4 anchors (288 triads)
  const roots = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
  for (const root of roots) {
    for (const q of ['', 'm']) {
      for (const style of ['triad-top', 'triad-mid', 'triad-low'] as const) {
        for (const anchor of [3, 5, 8, 12]) {
          const r = voicingForFlowChord(root + q, guitar, style, anchor)!
          assert.ok(r, `missing triad for ${root}${q} ${style} @${anchor}`)
          assert.ok(!(r.voicing.frets.includes(0) && r.voicing.frets.some(f => f > 4)), `open+high fret on ${root}${q} ${style} @${anchor}`)
          const live = voicingToLiveHand(root + q, r.voicing, { nStr: 6 })
          const barreF = live.group.barre?.fret ?? -1
          const seen = new Set<number>()
          for (const n of live.activeNow) {
            if (n.fret <= 0) continue
            if (n.fret === barreF && n.finger === live.group.barre?.finger) continue
            assert.ok(!seen.has(n.finger), `duplicate non-barre finger ${n.finger} on ${root}${q} ${style} @${anchor}`)
            seen.add(n.finger)
          }
        }
      }
    }
  }
})

test('liveHandState holds full chord grip during fingerpicked arpeggio bar while highlighting plucked string', () => {
  const STD = [40, 45, 50, 55, 59, 64]
  const mk = (bar: number, idx: number, string: number, fret: number): FlatStep => ({
    bar,
    idx,
    step: { dur: 0.5, notes: [{ string, fret, midi: STD[string] + fret }] },
  })
  // Broken Open C chord: A-3 -> D-2 -> G-0 -> B-1 -> G-0 -> D-2
  const flat: FlatStep[] = [
    mk(0, 0, 1, 3),
    mk(0, 1, 2, 2),
    mk(0, 2, 3, 0),
    mk(0, 3, 4, 1),
    mk(0, 4, 3, 0),
    mk(0, 5, 2, 2),
  ]
  const groups = handGroups(flat, { inst: 'guitar', stringNames: ['E', 'A', 'D', 'G', 'B', 'e'] })
  const onOpenG = liveHandState(flat, groups, 2)!
  assert.equal(onOpenG.nowNotes[0].string, 3)
  assert.equal(onOpenG.nowNotes[0].fret, 0)
  // All 3 fretted fingers of the C grip stay planted in holdNotes while plucking open G!
  const heldStrings = onOpenG.holdNotes.map(n => `${n.string}:${n.fret}`).sort()
  assert.deepEqual(heldStrings, ['1:3', '2:2', '4:1'])
})

import {
  allChordVersions,
  filterChordVersions,
  pickVersionForZone,
  versionsForFlowStyle,
} from '../src/theory/chordVersions'

test('allChordVersions("C") includes Open C, Fret 3 A-Barre, Fret 8 E-Barre, Fret 10 D-Shape, and triads', () => {
  const vs = allChordVersions('C', guitar)
  assert.ok(vs.length >= 10, `expected >= 10 C versions, got ${vs.length}`)

  const openC = vs.find(v => v.category === 'open' && v.voicing.frets.join(',') === '-1,3,2,0,1,0')
  assert.ok(openC, 'missing Open C [-1,3,2,0,1,0]')

  const barre3 = vs.find(v => v.category === 'barre' && v.baseFret === 3 && v.voicing.frets.join(',') === '-1,3,5,5,5,3')
  assert.ok(barre3, 'missing Fret 3 A-Barre [-1,3,5,5,5,3]')

  const barre8 = vs.find(v => v.category === 'barre' && v.baseFret === 8 && v.voicing.frets.join(',') === '8,10,10,9,8,8')
  assert.ok(barre8, 'missing Fret 8 E-Barre [8,10,10,9,8,8]')

  const onlyBarres = filterChordVersions(vs, 'barre')
  assert.ok(onlyBarres.length >= 2, 'Barres filter should contain at least E-barre and A-barre')
  assert.ok(onlyBarres.some(v => v.baseFret === 3) && onlyBarres.some(v => v.baseFret === 8))

  const onlyTriads = filterChordVersions(vs, 'triads')
  assert.ok(onlyTriads.length >= 6, `expected >= 6 triad inversions up the neck, got ${onlyTriads.length}`)
  // Must include the fixed Fret 12 C Top 3 D-shape triad
  assert.ok(onlyTriads.some(v => v.voicing.frets.join(',') === '-1,-1,-1,12,13,12'), 'missing Fret 12 C Top 3 triad')
})

test('pickVersionForZone voice-leads C -> G -> Am -> F smoothly around Fret 8 when anchored high', () => {
  const cFull = versionsForFlowStyle(allChordVersions('C', guitar), 'open')
  const c8 = cFull.find(v => v.baseFret === 8 && v.category === 'barre')!
  assert.ok(c8, 'missing C Fret 8 E-Barre')

  let anchor = c8.avgFret
  for (const sym of ['G', 'Am', 'F']) {
    const pool = versionsForFlowStyle(allChordVersions(sym, guitar), 'open')
    const picked = pickVersionForZone(pool, 'any', anchor)!
    assert.ok(picked, `no version picked for ${sym}`)
    assert.ok(
      picked.baseFret >= 5 && picked.baseFret <= 11,
      `expected ${sym} to voice-lead near Fret 8 (anchor=${anchor.toFixed(1)}), got Fret ${picked.baseFret} (${picked.shortLabel})`,
    )
    anchor = picked.avgFret
  }

  // Explicit High zone picks frets >= 7
  const gHigh = pickVersionForZone(versionsForFlowStyle(allChordVersions('G', guitar), 'open'), 'high')!
  assert.ok(gHigh.baseFret >= 7, `expected High zone G at fret >= 7, got ${gHigh.baseFret}`)

  // Explicit Low zone picks low/open position
  const cLow = pickVersionForZone(cFull, 'low')!
  assert.ok(cLow.baseFret <= 4, `expected Low zone C at fret <= 4, got ${cLow.baseFret}`)
})

test('allChordVersions across 12 keys (major, minor, 7) has zero impossible open+high-fret grips and both barres', () => {
  const roots = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
  for (const root of roots) {
    for (const q of ['', 'm', '7']) {
      const vs = allChordVersions(root + q, guitar)
      assert.ok(vs.length >= 2, `too few versions for ${root}${q}: ${vs.length}`)
      const barres = filterChordVersions(vs, 'barre')
      assert.ok(barres.length >= 2, `expected >= 2 barres for ${root}${q}, got ${barres.length}`)
      for (const v of vs) {
        const fs = v.voicing.frets
        assert.ok(!(fs.includes(0) && fs.some(f => f > 4)), `impossible open+high grip on ${root}${q}: ${fs}`)
      }
    }
  }
})

console.log(`hand3d-voicing.test.ts: ${passed} passed`)
