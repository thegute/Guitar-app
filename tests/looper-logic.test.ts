// The 4-track looper's maths: cycle phase, arming on the bar line (with a grace for a late press), Auto length,
// overdub folding, the seam crossfade, ducking, the first free loop setting the tempo, lengths on offer.
import { armBar, autoLength, duckCurve, equalSlices, foldTake, lengths, mixTakes, nextCycleBar, peaks, phaseBars, smoothSeam, tempoFromLoop } from '../src/looper/logic'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('  FAIL', m) } }
const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) <= e

// phase in a track's own cycle
ok(near(phaseBars(5, 1, 4), 0), 'bar 5 of a 4-bar loop that started on bar 1 is its start')
ok(near(phaseBars(6.5, 1, 4), 1.5), 'one and a half bars in')
ok(near(phaseBars(-1, 0, 4), 3), 'before the start wraps round')
ok(near(nextCycleBar(6.5, 1, 4), 9), 'next cycle starts on bar 9')
ok(near(nextCycleBar(9, 1, 4), 9), 'on a cycle start: that one')

// arming: the next bar line, or the one just gone for a late press
ok(armBar(3.5, 2) === 4, 'mid-bar → next bar')
ok(armBar(3.03, 2) === 3, '60 ms late → that bar (grace)')
ok(armBar(3.2, 2) === 4, '400 ms late → next bar')
ok(armBar(3, 2) === 3, 'exactly on the bar line → that bar')

// lengths and Auto
ok(lengths(1).join() === '1,2,4,8', `1-bar beat: ${lengths(1)}`)
ok(lengths(4).join() === '1,2,4,8,16,32', `4-bar beat: ${lengths(4)}`)
ok(autoLength(1.9, 1) === 2, 'closed a little early → 2 bars')
ok(autoLength(2.2, 1) === 2, 'closed a little late → 2 bars')
ok(autoLength(3.1, 1) === 4, '3.1 bars → 4')
ok(autoLength(14, 4) === 16, '14 bars over a 4-bar beat → 16')
ok(autoLength(0.4, 4) === 1, 'very short → 1 bar')

// overdub folding: two times round adds twice; phase lines up
{
  const len = 8
  const x = Float32Array.from({ length: 16 }, (_, i) => i + 1)
  const f = foldTake(x, len, 3)
  ok(f[3] === 1 + 9, `first sample lands at the phase it started (${f[3]})`)
  ok(f[2] === 8 + 16, `wraps round (${f[2]})`)
  const short = foldTake(Float32Array.from([1, 1]), 4, 6)
  ok(short[2] === 1 && short[3] === 1 && short[0] === 0, 'phase past the end wraps')
}
// mixing keeps peaks soft-limited
{
  const m = mixTakes([new Float32Array(4).fill(0.7), new Float32Array(4).fill(0.7)], 4)
  ok(m[0] < 1 && m[0] > 0.8, `soft limit (${m[0].toFixed(3)})`)
}
// seam: the start becomes the continuation of the end
{
  const x = new Float32Array(1000).fill(0)
  const after = new Float32Array(100).fill(1)
  const y = smoothSeam(x, after)
  ok(near(y[0], 1, 1e-6) && y[99] < 0.01 && y[500] === 0, `crossfade (${y[0].toFixed(3)}, ${y[99].toFixed(4)})`)
}
// ducking: dips while the lead plays, recovers in the gaps
{
  const sr = 1000
  const x = new Float32Array(4 * sr)
  for (let i = 0; i < sr; i++) x[i] = Math.sin(i) * 0.5
  for (let i = 2 * sr; i < 3 * sr; i++) x[i] = Math.sin(i) * 0.5
  const c = duckCurve(x, sr, 0.35, 0.02)
  ok(c[25] < 0.7, `dips while playing (${c[25].toFixed(2)})`)
  ok(c[95] > 0.9, `back up in the gap (${c[95].toFixed(2)})`)
  ok(duckCurve(new Float32Array(1000), 1000).every(v => v === 1), 'silence: no dip')
}
// the first free loop sets the tempo
{
  const a = tempoFromLoop(4, 8, 100)
  ok(a.bars === 2 && near(a.bpm, 120), `4 s with 8 beats heard → 2 bars at 120 (${JSON.stringify(a)})`)
  const b = tempoFromLoop(2.5, null, 90)
  ok(b.bars === 1 && near(b.bpm, 96), `2.5 s, no pulse, near 90 → 1 bar at 96 (${JSON.stringify(b)})`)
  const c = tempoFromLoop(9.6, 12, 100)
  ok(c.bpm >= 40 && c.bpm <= 240 && near((c.bars * 240) / c.bpm, 9.6, 1e-6), `odd beat count still fits whole bars (${JSON.stringify(c)})`)
}
// peaks and equal slices
ok(peaks(Float32Array.from([0, 0.5, -1, 0.25]), 2)[1] === 1, 'peaks are normalised')
ok(equalSlices(4, 4)[3].start === 3 && equalSlices(4, 4)[3].end === 4, 'equal slices')

// what you can say to the helper on the looper page
{
  const { looperCommand } = await import('../src/looper/commands')
  const calls: string[] = []
  const tracks = ['rhythm', 'embellish', 'bass', 'lead'].map(role => ({ role, vol: 1, mute: false, solo: false, parts: {} }))
  const st = {
    s: { sel: 0, part: 'A', tracks },
    press: (i: number) => { calls.push(`press ${i}`); return Promise.resolve() },
    stop: () => calls.push('stop'), stopNow: () => calls.push('stopNow'), start: () => calls.push('start'),
    undo: (i: number) => calls.push(`undo ${i}`), redo: (i: number) => calls.push(`redo ${i}`), clear: (i: number) => calls.push(`clear ${i}`),
    switchPart: (p?: string) => calls.push(`part ${p}`), setTrack: (i: number, p: object) => calls.push(`set ${i} ${JSON.stringify(p)}`),
    loopOf: () => null,
  } as never
  const say = (q: string) => { calls.length = 0; const r = looperCommand(st, q); return { r, c: calls.join(',') } }
  ok(say('record track 2').c === 'press 1', 'record track 2')
  ok(say('Record the bass').c === 'press 2', `record the bass → ${say('Record the bass').c}`)
  ok(say('mute track one').c.startsWith('set 0 {"mute":true}'), 'mute track one')
  ok(say('switch to the chorus').c === 'part B', 'chorus → part B')
  ok(say('back to the verse').c === 'part A', 'verse → part A')
  ok(say('stop').c === 'stop' && say('stop now').c === 'stopNow', 'stop / stop now')
  ok(say('undo').c === 'undo 0', 'undo on the selected track')
  ok(say('clear track 4').c === 'clear 3', 'clear track 4')
  ok(say('clear everything').c === '', 'clear everything is not done by voice')
  ok(say('lead louder').c.startsWith('set 3 {"vol"'), 'lead louder')
  ok(looperCommand(st, 'I really love the way the second track sounds when it is quiet and soft') === null, 'a long sentence is not a command')
  ok(looperCommand(st, 'hello') === null, 'hello is not a command')
}
console.log(`looper logic + commands: ${checks} checks, ${failed} failed`)
if (failed) process.exit(1)

// ---- start when I play: the attack, the trigger, the pre-roll
import { findAttack, PlayTrigger, wrapPreRoll } from '../src/looper/logic'
{
  const sr = 48000
  const x = new Float32Array(sr)
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() - 0.5) * 0.002
  const at = 12000
  for (let i = at; i < x.length; i++) x[i] += Math.sin(i * 0.05) * Math.exp(-(i - at) / 8000) * Math.min(1, (i - at) / 48)
  const a = findAttack(x, sr)
  console.log('attack found at', a, 'true', at)
  if (!(a <= at && at - a < sr * 0.02)) throw new Error(`attack ${a} vs ${at}`)
  const t = new PlayTrigger()
  let fired = -1
  const levels = [0.003, 0.004, 0.003, 0.005, 0.004, 0.003, 0.004, 0.003, 0.004, 0.2]
  levels.forEach((l, i) => { if (fired < 0 && t.feed(l)) fired = i })
  if (fired !== 9) throw new Error('trigger ' + fired)
  const t2 = new PlayTrigger(); if ([0.01, 0.012, 0.011, 0.01, 0.012, 0.011, 0.013, 0.012, 0.011, 0.013].some(l => t2.feed(l))) throw new Error('hiss triggered')
  const w = wrapPreRoll(Float32Array.from([1, 2, 10, 20, 30, 40]), 2, 4)
  if (w.join() !== '10,20,31,42') throw new Error('wrap ' + w.join())
  console.log('start when I play: ok')
}

{
  // smart bass: heard notes → one-note bass line, an octave down, folded into the bass range, pulled toward the 16ths
  const { bassLine } = await import('../src/looper/smartBass')
  const beat = 0.5
  const heard = [
    { start: 0.02, dur: 0.4, midi: 52, amp: 0.8 }, { start: 0.03, dur: 0.4, midi: 59, amp: 0.5 }, // E3 + an overtone together
    { start: 0.52, dur: 0.3, midi: 55, amp: 0.7 },
    { start: 1.0, dur: 0.1, midi: 70, amp: 0.05 }, // a ghost
    { start: 1.49, dur: 2, midi: 45, amp: 0.9 },
  ]
  const line = bassLine(heard, beat, 8, 0.5)
  const ok = line.length === 3 && line[0].m === 40 && line[1].m === 43 && line[2].m === 33 && Math.abs(line[0].b - 0.02) < 1e-9 && line[2].d <= 8 - line[2].b
  console.log('smart bass line:', ok ? 'ok' : 'WRONG ' + JSON.stringify(line))
  if (!ok) process.exitCode = 1
}

// ---- the beat that follows your loop (from Liquid Looper)
import { accentsPerStep, followRows } from '../src/looper/followBeat'
{
  const sr = 8000, bars = 2, bpm = 120, stepSec = 60 / bpm / 4
  const x = new Float32Array(Math.round(bars * 16 * stepSec * sr))
  // strums on steps 0, 3, 6 and 10 of each bar (loud), a soft one on 8
  for (let b = 0; b < bars; b++) for (const [k, a] of [[0, 1], [3, 0.9], [6, 0.85], [10, 0.9], [8, 0.2]] as const) {
    const at = Math.round((b * 16 + k) * stepSec * sr)
    for (let i = 0; i < 800 && at + i < x.length; i++) x[at + i] = a * Math.sin(i * 0.3) * Math.exp(-i / 300)
  }
  const acc = accentsPerStep(x, sr, bars)
  const rows = followRows(acc, 2)
  const kick = rows[0].steps.slice(0, 16).map((v, k) => (v > 0 ? k : -1)).filter(k => k >= 0)
  const snare = rows[1].steps.slice(0, 16).map((v, k) => (v > 0 ? k : -1)).filter(k => k >= 0)
  const ok = acc[3] > 0.6 && acc[8] < 0.4 && kick.join() === '0,3,6,10' && snare.join() === '4,12' && rows[0].steps.length === 32
  console.log('beat follows my loop:', ok ? 'ok' : 'WRONG ' + JSON.stringify({ acc: acc.map(v => +v.toFixed(2)), kick, snare }))
  if (!ok) process.exitCode = 1
}

// ---- Recall: only the playing is kept
import { playedPart } from '../src/looper/recall'
{
  const sr = 8000, x = new Float32Array(sr * 10)
  for (let i = Math.round(sr * 3); i < sr * 6; i++) x[i] = 0.3 * Math.sin(i * 0.2) * Math.exp(-(i - sr * 3) / (sr * 2))
  for (let i = 0; i < x.length; i++) x[i] += (Math.random() - 0.5) * 0.001
  const p = playedPart(x, sr)
  const ok = !!p && Math.abs(p.start - 2.94) < 0.05 && p.end > 5 && p.end < 6.4 && playedPart(new Float32Array(sr * 5), sr) === null
  console.log('recall keeps only the playing:', ok ? 'ok' : 'WRONG ' + JSON.stringify(p))
  if (!ok) process.exitCode = 1
}
