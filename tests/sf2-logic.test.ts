// SoundFont reader (from Liquid Looper): a tiny made-up .sf2 with a piano preset and a drum kit.
import { strict as assert } from 'node:assert'
import { writeFileSync, mkdirSync } from 'node:fs'
import { makeSf2 } from './sf2-make'
import { parseSf2, sfGroup, zoneFor, zoneRate } from '../src/studio/sf2'

const bytes = makeSf2()
mkdirSync('tests/fixtures', { recursive: true })
writeFileSync('tests/fixtures/tiny.sf2', bytes)
const f = parseSf2(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer)
assert.equal(f.name, 'Test Font')
assert.deepEqual(f.presets.map(p => [p.name, p.bank, p.program]), [['Test Piano', 0, 0], ['Test Kit', 128, 0]])
const piano = f.presets[0], kit = f.presets[1]
const z = zoneFor(piano.zones, 72)!
assert.equal(z.root, 60); assert.ok(z.loop && z.loopStart === 1000 && z.loopEnd === 3000, 'loop points relative to the start')
assert.equal(z.atten, 3, 'the preset global zone adds 3 dB of attenuation')
assert.ok(Math.abs(z.release - 0.5) < 0.01, 'release from the instrument global zone')
assert.ok(Math.abs(zoneRate(z, 72) - 2) < 1e-9, 'an octave up plays twice as fast')
assert.equal(sfGroup(piano), 'Keys'); assert.equal(sfGroup(kit), 'Drums')
assert.equal(zoneFor(kit.zones, 36)!.root, 36)
assert.ok(f.pcm.length > 8000)
assert.throws(() => parseSf2(new ArrayBuffer(64)), /Not a SoundFont/)
assert.equal(sfGroup({ name: 'Fretless Bass', bank: 0, program: 35 }), 'Bass')
assert.equal(sfGroup({ name: 'Choir Aahs', bank: 0, program: 52 }), 'Voices')
assert.equal(sfGroup({ name: 'Strings', bank: 0, program: 48 }), 'Strings')
console.log('soundfont reader: ok')
