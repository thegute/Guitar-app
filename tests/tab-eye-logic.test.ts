// Tab Eye (floating hand over YouTube): the reading pieces brought over from Fretly (owner 2026-12-06 "the best of both
// apps"): staff-cropped playhead, page flips, glowing note, Android text reader fusion, pause-proof, yellow bar, guitarist brain.
import assert from 'node:assert/strict'
import { coloredNoteX, cropGrayY, isUniformBrightnessFade, playheadX, shadedBarRange, toGray, type Gray } from '../src/scan/image'
import { stemOnPage } from '../src/scan/tabRead'
import { parseHeadstockDisplay } from '../src/hand/guitar3dScene'
import {
  DEMO_CAPO_TAB,
  detectCapoFromTabAndAudio,
  didTabPageFlip,
  formatStepsAsAsciiTab,
  guitarMatchesTabStep,
  inferChordForTabWindow,
  parseMlDigitsJson,
  readOverlayTabFrameWithMl,
  sanitizeTabSteps,
  stepsToOverlayLiveHand,
} from '../src/overlay/tabVision'

const STD6 = [40, 45, 50, 55, 59, 64]
let passed = 0
function test(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ✓ ${name}`) } catch (err) { console.error(`  ✕ ${name}`); throw err }
}
test('Dark-mode YouTube playhead diff & staff-cropped cursor tracking move cleanly', () => {
  const w = 240, h = 120
  const makeDarkFrame = (cursorX: number): Gray => {
    const px = new Float32Array(w * h).fill(0.08) // dark YouTube background
    // Bright white/yellow playhead inside the tab band (y = 40..90)
    for (let y = 40; y < 90; y++) {
      for (let x = cursorX - 2; x <= cursorX + 2; x++) {
        if (x >= 0 && x < w) px[y * w + x] = 0.92
      }
    }
    return { w, h, px }
  }
  const prev = makeDarkFrame(60)
  const cur = makeDarkFrame(140)
  const prevStaff = cropGrayY(prev, 38, 92)
  const curStaff = cropGrayY(cur, 38, 92)
  const detected = playheadX(curStaff, prevStaff)
  assert.ok(detected !== null, 'dark-mode playhead should be detected via polarity-aware diff')
  assert.ok(Math.abs(detected - 140) <= 4, `expected new playhead near x=140, got ${detected}`)
})

test('didTabPageFlip resets to Beat 1 when >50% of tab frets change to a new measure', () => {
  assert.equal(didTabPageFlip(DEMO_CAPO_TAB, DEMO_CAPO_TAB), false)
  const newPage = DEMO_CAPO_TAB.map((st, i) => ({
    ...st,
    notes: st.notes.map(n => ({ string: n.string, fret: n.fret + 7 + (i % 2) })),
  }))
  assert.equal(didTabPageFlip(DEMO_CAPO_TAB, newPage), true)
})

test('Staff-local coloredNoteX nails a glowing active fret highlight while ignoring colorful YouTube video above the tab', () => {
  const w = 240, h = 140
  const rgba = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4
      if (y < 70) {
        // Colorful YouTube guitarist / background above the tab strip (bright orange/blue!)
        rgba[k] = 240; rgba[k + 1] = 110; rgba[k + 2] = 20; rgba[k + 3] = 255
      } else {
        // Dark neutral tab band below (y = 70..139)
        rgba[k] = 20; rgba[k + 1] = 22; rgba[k + 2] = 26; rgba[k + 3] = 255
      }
    }
  }
  // Paint ONE glowing yellow active fret highlight on a single string inside the tab at x = 165, y = 96..112
  for (let y = 96; y <= 112; y++) {
    for (let x = 160; x <= 170; x++) {
      const k = (y * w + x) * 4
      rgba[k] = 250; rgba[k + 1] = 220; rgba[k + 2] = 20; rgba[k + 3] = 255
    }
  }
  const gray = toGray(rgba, w, h)
  const staff = cropGrayY(gray, 72, 136)
  const foundX = coloredNoteX(staff, 10, w - 10)
  assert.ok(foundX !== null, 'coloredNoteX should detect single-string glowing active fret')
  assert.ok(Math.abs(foundX - 165) <= 6, `expected glowing note near x=165, got ${foundX}`)
})

test('Offline ML Kit neural digit fusion snaps frets to 6 strings & tracks glowing highlight even on blurry video tabs', () => {
  const w = 240, h = 100
  const rgba = new Uint8ClampedArray(w * h * 4)
  // Neutral dark compressed video frame (zero sharp template digits, faint lines!)
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = 18; rgba[i * 4 + 1] = 20; rgba[i * 4 + 2] = 24; rgba[i * 4 + 3] = 255
  }
  // Glowing yellow active note around x = 160 on Low E string (y = 86)
  for (let y = 78; y <= 92; y++) {
    for (let x = 154; x <= 166; x++) {
      const k = (y * w + x) * 4
      rgba[k] = 250; rgba[k + 1] = 220; rgba[k + 2] = 20
    }
  }
  const gray = toGray(rgba, w, h)
  // Aim-Box 6-string Y positions for h=100: [14, 28, 43, 57, 72, 86] (High e=5 -> Low E=0)
  const ml = parseMlDigitsJson('[[60,86,3],[60,72,2],[60,57,0],[160,86,0],[160,72,2]]')
  assert.equal(ml.length, 5)
  const res = readOverlayTabFrameWithMl(gray, ml, undefined, 6, true)
  assert.equal(res.found, true)
  assert.equal(res.usedMl, true)
  assert.equal(res.steps.length, 2)
  assert.equal(res.steps[0].notes.length, 3) // simultaneous 3-note chord at x=60!
  assert.equal(res.steps[0].notes[0].string, 0) // Low E fret 3
  assert.equal(res.steps[0].notes[0].fret, 3)
  assert.ok(res.trackKind === 'playhead' || res.trackKind === 'highlight')
  assert.equal(res.activeIdx, 1) // snapped right to glowing yellow chord at x=160!
})

test('Pause-Proof isUniformBrightnessFade rejects YouTube pause overlay dimming so paused videos never play phantom notes', () => {
  const w = 160, h = 60
  const before: Gray = { w, h, px: new Float32Array(w * h).fill(0.92) }
  const dimmed: Gray = { w, h, px: new Float32Array(w * h).fill(0.62) }
  assert.equal(isUniformBrightnessFade(before, dimmed), true)
  assert.equal(playheadX(dimmed, before), null)
})

test('shadedBarRange catches soft pastel yellow active measure wash on white YouTube tabs', () => {
  const w = 300, h = 70
  const rgba = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4
      if (x >= 210 && x <= 265) {
        // Soft pastel yellow active bar (Easy Guitar Tabs Tutorial style!)
        rgba[k] = 253; rgba[k + 1] = 250; rgba[k + 2] = 205; rgba[k + 3] = 255
      } else {
        // Clean neutral white tab paper
        rgba[k] = 246; rgba[k + 1] = 246; rgba[k + 2] = 246; rgba[k + 3] = 255
      }
    }
  }
  const g = toGray(rgba, w, h)
  const bar = shadedBarRange(g)
  assert.ok(bar !== null, 'pastel yellow measure should be detected')
  assert.ok(bar.x0 >= 205 && bar.x1 <= 270, `unexpected shaded bar range: ${bar.x0}..${bar.x1}`)
})

test('Guitarist Brain sanitizeTabSteps drops lone impossible outlier frets and unplayable 12-fret chord spans', () => {
  const dirty = [
    { x: 20, notes: [{ string: 4, fret: 3 }], dur: 0.5, barIdx: 0 },
    { x: 50, notes: [{ string: 4, fret: 1 }], dur: 0.5, barIdx: 0 },
    { x: 80, notes: [{ string: 3, fret: 19 }], dur: 0.5, barIdx: 0 }, // lone impossible OCR outlier!
    { x: 110, notes: [{ string: 4, fret: 3 }, { string: 0, fret: 15 }], dur: 0.5, barIdx: 0 }, // unplayable 12-fret span!
    { x: 140, notes: [{ string: 5, fret: 0 }], dur: 0.5, barIdx: 0 },
  ]
  const clean = sanitizeTabSteps(dirty)
  assert.equal(clean.length, 4) // outlier step at x=80 dropped!
  assert.ok(!clean.some(st => st.notes.some(n => n.fret === 19)))
  const chordStep = clean.find(st => st.x === 110)!
  assert.equal(chordStep.notes.length, 1)
  assert.equal(chordStep.notes[0].fret, 3)
})

test('Rhythm stems crossing empty strings are not fret 1s (built-in reader and ML Kit both)', () => {
  const W = 300, H = 260, gap = 24, top = 40
  const px = new Float32Array(W * H).fill(0.95)
  const ly = (k: number) => top + k * gap // k = 0 top line (high e)
  for (let k = 0; k < 6; k++) for (let x = 0; x < W; x++) { px[ly(k) * W + x] = 0.3; px[(ly(k) + 1) * W + x] = 0.3 }
  const box = (x: number, k: number) => { for (let dy = -9; dy <= 9; dy++) for (let dx = -7; dx <= 7; dx++) px[(ly(k) + dy) * W + x + dx] = 0.95 }
  const one = (x: number, k: number) => { box(x, k); for (let dy = -8; dy <= 8; dy++) { px[(ly(k) + dy) * W + x] = 0.05; px[(ly(k) + dy) * W + x + 1] = 0.05 } }
  const stem = (x: number, fromK: number) => { for (let y = ly(fromK) + 10; y <= ly(5) + 34; y++) { px[y * W + x] = 0.05; px[y * W + x + 1] = 0.05 } }
  // a chord whose lowest note is on the G (k=2): its stem crosses D, A and low E
  one(100, 1); one(100, 2); stem(100, 2)
  // a real 1 on the low E with its stem under it
  one(200, 5); stem(200, 5)
  const g = { w: W, h: H, px }
  const lines = [0, 1, 2, 3, 4, 5].map(ly)
  assert.ok(stemOnPage(g, 100, lines[4], gap, 0.5), 'stem across the A string')
  assert.ok(stemOnPage(g, 100, lines[5], gap, 0.5), 'stem across the low E')
  assert.ok(!stemOnPage(g, 200, lines[5], gap, 0.5), 'a printed 1 with its stem is a number')
  assert.ok(!stemOnPage(g, 100, lines[1], gap, 0.5), 'a printed 1 at the top of the chord is a number')
})

test('parseHeadstockDisplay shows live Chord/Key when playing and Chrome Brandy medallion when idle', () => {
  assert.deepEqual(parseHeadstockDisplay('G (Capo 2)', true), { text: 'G', isKey: false })
  assert.deepEqual(parseHeadstockDisplay('Am7', true), { text: 'Am7', isKey: false })
  assert.deepEqual(parseHeadstockDisplay('A Box 1', true), { text: 'A', isKey: true })
  assert.deepEqual(parseHeadstockDisplay('G', false), { text: null, isKey: false })
  assert.deepEqual(parseHeadstockDisplay('', true), { text: null, isKey: false })
})


test('The floating hand uses the hand brain: a G chord gets two different fingers on its two 3rd-fret notes', () => {
  const st = (notes: [number, number][]) => ({ x: 0, dur: 0.5, barIdx: 0, notes: notes.map(([string, fret]) => ({ string, fret })) })
  const steps = [st([[0, 3], [1, 2], [2, 0], [3, 0], [4, 0], [5, 3]])] as any
  const r = stepsToOverlayLiveHand(steps, 0, STD6)!
  const f = Object.fromEntries(r.liveHand.activeNow.map(n => [n.string, n.finger]))
  assert.notEqual(f[0], f[5], 'low and high G are different fingers')
  assert.ok(f[1] < f[0], 'the A-string 2 is a lower finger than the low-E 3')
})

test('A tapped note ("T") gets its own dot and the fretting hand leaves it alone', () => {
  const steps = [{ x: 0, dur: 0.5, barIdx: 0, notes: [{ string: 5, fret: 12, tech: 'T' }, { string: 4, fret: 5 }] }] as any
  const r = stepsToOverlayLiveHand(steps, 0, STD6)!
  assert.deepEqual(r.liveHand.tapNotes, [{ string: 5, fret: 12, finger: 5 }])
  assert.ok(!r.liveHand.activeNow.some(n => n.fret === 12), 'the fretting hand does not reach for the tap')
})

console.log(`tab-eye: ${passed} passed`)
