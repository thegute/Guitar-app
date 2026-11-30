// Beat maker Clear / Erase / Tighten (clearTools.ts).
import './test-env'
import type { Beat } from '../src/studio/beat'
import { clearEverything, clearTracks, clearVoices, eraseAt, tighten, voicesWithHits } from '../src/studio/clearTools'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('FAIL', m) } }
const steps = (on: number[]) => Array.from({ length: 32 }, (_, i) => (on.includes(i) ? 0.9 : 0))
const b: Beat = {
  name: 't', bpm: 90, bars: 2, swing: 0, kit: 'studio', key: 'A', minor: true, drumVol: 0.9,
  rows: [{ voice: 'kick', steps: steps([0, 8, 16]) }, { voice: 'snare', steps: steps([4, 12]) }, { voice: 'hat', steps: steps([2, 6, 10]) }],
  layers: [{ id: 'L1', label: 'pass 1', rows: [{ voice: 'kick', steps: steps([3]) }] }],
  tracks: [{ id: 'gb-bass', inst: 'bass', notes: [{ s: 0, l: 2, m: 45, v: 0.8 }], vol: 0.8, space: 0 }],
  part: 'A',
  parts: { B: { rows: [{ voice: 'kick', steps: steps([0]) }, { voice: 'snare', steps: steps([4]) }], tracks: [{ id: 'gb-bass', inst: 'bass', notes: [{ s: 0, l: 2, m: 40, v: 0.8 }], vol: 0.8, space: 0 }] } },
}
const sum = (r: { steps: number[] }[] | undefined, v: string) => (r ?? []).filter(x => x.voice === v).reduce((n, x) => n + x.steps.filter(s => s > 0).length, 0)

ok(voicesWithHits(b).sort().join() === 'hat,kick,snare', 'voices with hits')
const c1 = clearVoices(b, ['kick', 'hat'])
ok(sum(c1.rows, 'kick') === 0 && sum(c1.rows, 'hat') === 0 && sum(c1.rows, 'snare') === 2, 'selected pads cleared, others stay')
ok((c1.layers ?? []).length === 0, 'empty layer dropped')
ok(sum(c1.parts?.B?.rows, 'kick') === 1, 'this loop leaves part B alone')
ok(b.rows[0].steps[0] > 0, 'original beat untouched (undo keeps it)')
const c2 = clearVoices(b, ['kick'], 'song')
ok(sum(c2.parts?.B?.rows, 'kick') === 0 && sum(c2.parts?.B?.rows, 'snare') === 1, 'whole song clears that pad in part B too')
const c3 = clearTracks(b, ['gb-bass'])
ok(c3.tracks[0].notes.length === 0 && sum(c3.rows, 'kick') === 3, 'clear a lane keeps the drums')
const c4 = clearEverything(b)
ok(voicesWithHits(c4).length === 0 && c4.tracks[0].notes.length === 0 && c4.bpm === 90 && c4.key === 'A', 'clear all keeps tempo/key')
ok(c4.parts?.B?.tracks[0].notes.length === 1, 'clear all this loop keeps other parts')
const c5 = clearEverything(b, 'song')
ok(c5.parts?.B?.tracks[0].notes.length === 0 && sum(c5.parts?.B?.rows, 'snare') === 0, 'clear all whole song')
const e1 = eraseAt(b, 'kick', 8)
ok(sum(e1.rows, 'kick') === 2 && e1.rows[0].steps[8] === 0, 'erase under the line takes one hit')
ok(eraseAt(b, 'kick', 9) === b, 'nothing there = same beat (no undo step)')
ok(eraseAt(b, 'kick', 3).layers![0].rows[0].steps[3] === 0, 'erase reaches layers')
const t1 = tighten(b, 'straight'), t2 = tighten(b, 'swing'), t3 = tighten(b, 'human')
ok(t1.swing === 0 && t1.rows[2].steps[2] === 0.9, 'straight')
ok(t2.swing > 0.1 && t2.rows[0].steps[0] > t2.rows[2].steps[2], 'swing: offbeats softer')
ok(t3.swing > 0 && t3.rows[2].steps[2] !== t1.rows[2].steps[2] && JSON.stringify(tighten(b, 'human')) === JSON.stringify(t3), 'human is steady')
ok(sum(t3.rows, 'kick') === 3, 'tighten keeps every hit')

console.log(`beat-edit: ${checks - failed}/${checks}`)
if (failed) process.exit(1)
