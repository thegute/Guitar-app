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

// ---- voice in (beatbox + hum)
{
  const { snapHits, placeBeatbox, humToNotes, moveInKey, placeBass, nextFix, OnsetPicker } = await import('../src/studio/voiceIn')
  const sh = snapHits([{ voice: 'kick', t: 0.01, vel: 0.5 }, { voice: 'kick', t: 0.02, vel: 0.9 }, { voice: 'snare', t: 0.6, vel: 0.8 }, { voice: 'hat', t: 1.19, vel: 0.6 }], 100, 32)
  ok(sh.length === 3 && sh[0].vel === 0.9 && sh[1].step === 4 && sh[2].step === 8, 'hits snap to 16ths, one per sound per step')
  const pb = placeBeatbox(b, sh, 'add')
  ok(sum(pb.rows, 'kick') === 3 && pb.rows[0].steps[0] === 0.9, 'add keeps the beat (kick 0 already there)')
  ok(sum(pb.rows, 'snare') === 2 && sum(pb.rows, 'hat') === 4, 'add puts new hits in')
  const pr = placeBeatbox(b, sh, 'replace')
  ok(sum(pr.rows, 'kick') === 1 && sum(pr.rows, 'snare') === 1 && sum(pr.rows, 'hat') === 1, 'replace = only the take')
  ok(nextFix('kick') === 'snare' && nextFix('hat') === null, 'fix cycles Boom → Ka → Tss → gone')
  // hum: A3 for a beat then C4 for a beat at 100 bpm (frames every 20 ms), a little sharp
  const fr: { t: number; midi: number | null; level: number }[] = []
  for (let t = 0; t < 0.6; t += 0.02) fr.push({ t, midi: 57.2, level: 0.5 })
  for (let t = 0.6; t < 1.2; t += 0.02) fr.push({ t, midi: 60.1, level: 0.5 })
  fr.push({ t: 1.22, midi: 64, level: 0.5 }) // a blip
  const hn = humToNotes(fr, { bpm: 100, nSteps: 32, rootPc: 9, minor: true })
  ok(hn.length === 2 && hn[0].step === 0 && hn[0].len === 4 && hn[1].step === 4, `hum → two notes on the grid (${JSON.stringify(hn)})`)
  ok(hn[0].midi === 45 && hn[1].midi === 48, 'moved to bass range, in the key (A2, C3)')
  ok(moveInKey(45, 1, 9, true) === 47 && moveInKey(48, -1, 9, true) === 47, 'move a note up/down in A minor')
  const bb = placeBass(b, hn, 'bass')
  ok(bb.tracks.find(x => x.id === 'gb-bass')!.notes.length === 2, 'hum lands on the Bass lane')
  // onset picker: quiet, then a loud jump → one onset after the next frame
  const op = new OnsetPicker()
  const z = new Float32Array(256), m = new Float32Array(128)
  let got = 0
  const rmsSeq = [0.001, 0.001, 0.2, 0.15, 0.05, 0.001, 0.001, 0.25, 0.1, 0.01]
  rmsSeq.forEach((r, i) => { const o = op.feed(z, m, 44100, r, i * 0.02); if (o) got++ })
  ok(got === 2, `two mouth sounds found (${got})`)
}

console.log(`beat-edit: ${checks - failed}/${checks}`)
if (failed) process.exit(1)
