import assert from 'node:assert/strict'
import {
  build3NpsPattern,
  buildDiagonalPentatonic,
  buildDoubleStops,
  buildRootOctaveLinks,
  buildShellVoicings,
  buildTriadsOnStringSet,
  computeAtlasDots,
} from '../src/theory/atlasEngine'

const STD6 = [40, 45, 50, 55, 59, 64]

for (let pos = 0; pos < 7; pos++) {
  const dots = build3NpsPattern('G', 'ionian', pos, STD6, 0)
  assert.ok(dots.length >= 15, `3NPS pos ${pos} should have >=15 dots`)
}

assert.equal(new Set(buildDiagonalPentatonic('A', true, STD6, 0).map(d => d.string)).size, 6)
assert.ok(buildTriadsOnStringSet('C', 'maj', 3, false, STD6, 0).length >= 6)
assert.ok(buildTriadsOnStringSet('C', 'maj', 3, true, STD6, 0).length >= 6)
assert.ok(buildDoubleStops('G', 'ionian', '3rds', STD6, 0).length > 6)
assert.ok(buildDoubleStops('G', 'ionian', '6ths', STD6, 0).length > 6)
assert.ok(buildShellVoicings('A', 'm7', STD6, 0).length >= 6)
assert.ok(buildRootOctaveLinks('A', STD6, 0, 15).length >= 4)

const combined = computeAtlasDots({
  rootKey: 'A',
  scaleId: 'minorPent',
  layer: 'full',
  posIndex: 0,
  arpType: 'm7',
  triadQuality: 'min',
  doubleStopKind: '3rds',
  tuning: STD6,
  capo: 0,
  showArpOverlay: true,
  nextChordRoot: 'D',
  nextChordMinor: true,
  liveMidi: 57,
})
assert.ok(combined.some(d => d.role === 'live' && d.midi === 57))
assert.ok(combined.some(d => d.role === 'resolve'))
assert.ok(combined.some(d => d.role === 'guide'))

console.log('atlas-logic: all checks passed')
