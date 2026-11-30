// Time signatures: steps per bar, changing the time keeps what fits, MIDI writes the signature and the right step length.
import './test-env'
import { TIMES, setTime, stepsPerBar, timeOf, totalSteps, setBars, type Beat } from '../src/studio/beat'
import { beatToMidi } from '../src/studio/beatMidi'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('FAIL', m) } }
const st = (on: number[], n = 16) => Array.from({ length: n }, (_, i) => (on.includes(i) ? 0.8 : 0))
const base = { name: 't', bpm: 90, bars: 2, swing: 0.2, kit: 'studio', key: 'A', minor: true, drumVol: 1, part: 'A',
  rows: [{ voice: 'kick', steps: st([0, 8, 16, 24], 32) }, { voice: 'snare', steps: st([4, 12, 20, 28], 32) }],
  tracks: [{ id: 'b', inst: 'bass', notes: [{ s: 0, l: 2, m: 33, v: 0.9 }, { s: 14, l: 2, m: 33, v: 0.9 }, { s: 16, l: 2, m: 36, v: 0.9 }], vol: 1, space: 0 }] } as unknown as Beat
for (const t of TIMES) {
  ok(t.groups[0] === 0 && t.groups.every(g => g < t.steps) && t.counts.length === t.steps, `${t.id}: groups and counts fit`)
  const b = setTime(base, t.id)
  ok(totalSteps(b) === 2 * t.steps && b.rows.every(r => r.steps.length === 2 * t.steps), `${t.id}: rows sized to ${2 * t.steps}`)
  ok(b.rows[0].steps[0] > 0 && b.rows[0].steps[t.steps] > 0, `${t.id}: the kick on 1 stays on 1 in both bars`)
  ok(b.tracks[0].notes.every(n => n.s < 2 * t.steps), `${t.id}: notes inside the loop`)
  const bars4 = setBars(b, 4)
  ok(totalSteps(bars4) === 4 * t.steps && bars4.rows[0].steps.length === 4 * t.steps, `${t.id}: 4 bars`)
  const midi = beatToMidi(b)
  const i = [...midi].findIndex((v, k) => v === 0xff && midi[k + 1] === 0x58)
  ok(i > 0 && midi[i + 3] === t.sig[0] && 2 ** midi[i + 4] === t.sig[1], `${t.id}: MIDI time signature ${t.sig.join('/')}`)
}
ok(stepsPerBar(base) === 16 && timeOf(base).id === '4/4', 'no time = 4/4')
ok(setTime(base, '4/4t').swing === 0, 'triplets drop the 16th swing')
ok(setTime(setTime(base, '3/4'), '4/4').time === undefined, 'back to 4/4 clears it')
console.log(`time signatures: ${checks - failed}/${checks}`)
if (failed) process.exit(1)
