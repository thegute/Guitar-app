// Save as MIDI: a real standard MIDI file with the right hits, tempo, rolls, swing and instrument notes.
import './test-env'
import { beatToMidi, GM_DRUM } from '../src/studio/beatMidi'
import type { Beat } from '../src/studio/beat'
import { tuneToKey } from '../src/studio/DrumMix'
import { makeRef, matchGain } from '../src/studio/RefTrack'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('FAIL', m) } }
const st = (on: number[], n = 16) => Array.from({ length: n }, (_, i) => (on.includes(i) ? 0.8 : 0))
const beat = {
  name: 'Test', bpm: 120, bars: 1, swing: 0, kit: 'studio', key: 'A', minor: true, drumVol: 1, part: 'A',
  rows: [{ voice: 'kick', steps: st([0, 8]) }, { voice: 'snare', steps: st([4, 12]) }, { voice: 'hat', steps: st([0, 2, 4, 6, 8, 10, 12, 14]), rat: Array.from({ length: 16 }, (_, i) => (i === 14 ? 3 : 1)) }],
  tracks: [{ id: 'b', inst: 'bass', notes: [{ s: 0, l: 4, m: 33, v: 0.9 }, { s: 8, l: 4, m: 36, v: 0.9 }], vol: 1, space: 0 }],
} as unknown as Beat

// a tiny reader
function read(b: Uint8Array) {
  let p = 0
  const str = (n: number) => String.fromCharCode(...b.slice(p, p + n))
  const u = (n: number) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + b[p + i]; p += n; return v }
  ok(str(4) === 'MThd', 'header'); p += 4
  u(4); const fmt = u(2), ntr = u(2), ppq = u(2)
  const tracks: { t: number; s: number; d1: number; d2: number; meta?: number; data?: number[] }[][] = []
  for (let k = 0; k < ntr; k++) {
    ok(str(4) === 'MTrk', `track ${k}`); p += 4
    const len = u(4), end = p + len
    let t = 0, run = 0
    const evs: typeof tracks[number] = []
    while (p < end) {
      let v = 0, c
      do { c = b[p++]; v = (v << 7) | (c & 0x7f) } while (c & 0x80)
      t += v
      let s = b[p]
      if (s & 0x80) { p++; run = s } else s = run
      if (s === 0xff) { const meta = b[p++]; let l = 0; do { c = b[p++]; l = (l << 7) | (c & 0x7f) } while (c & 0x80); evs.push({ t, s, d1: 0, d2: 0, meta, data: [...b.slice(p, p + l)] }); p += l }
      else if ((s & 0xf0) === 0xc0) { evs.push({ t, s, d1: b[p++], d2: 0 }) }
      else { evs.push({ t, s, d1: b[p++], d2: b[p++] }) }
    }
    tracks.push(evs)
  }
  return { fmt, ntr, ppq, tracks }
}
const m = read(beatToMidi(beat, { loops: 2 }))
ok(m.fmt === 1 && m.ntr === 3 && m.ppq === 480, `format 1, 3 tracks, 480 ppq (${m.fmt} ${m.ntr} ${m.ppq})`)
const tempo = m.tracks[0].find(e => e.meta === 0x51)!.data!
ok(((tempo[0] << 16) | (tempo[1] << 8) | tempo[2]) === 500000, '120 BPM')
const ons = m.tracks[1].filter(e => e.s === 0x99 && e.d2 > 0)
ok(ons.filter(e => e.d1 === GM_DRUM.kick).length === 4, 'kick 2 hits x 2 loops')
ok(ons.filter(e => e.d1 === GM_DRUM.snare).length === 4, 'snare 2 x 2')
ok(ons.filter(e => e.d1 === GM_DRUM.hat).length === (7 + 3) * 2, 'hats with a 3-hit roll, x 2')
ok(ons.find(e => e.d1 === GM_DRUM.snare)!.t === 480, 'snare on beat 2')
const bass = m.tracks[2].filter(e => (e.s & 0xf0) === 0x90 && e.d2 > 0)
ok(bass.length === 4 && bass[0].d1 === 33, 'bass notes')
ok(m.tracks[2].some(e => (e.s & 0xf0) === 0xc0 && e.d1 === 33), 'bass program')
// swing moves the off-16ths later
const sw = read(beatToMidi({ ...beat, swing: 0.33 } as Beat)).tracks[1].filter(e => e.s === 0x99 && e.d2 > 0 && e.d1 === GM_DRUM.hat)
ok(sw[0].t === 0 && sw[1].t === 240, 'even 8ths stay on the 8th (swing moves odd 16ths only)')
// push / pull lands in the file; Tune to the key
const nudged = read(beatToMidi({ ...beat, nudge: { snare: 20 } } as Beat)).tracks[1].filter(e => e.s === 0x99 && e.d2 > 0 && e.d1 === GM_DRUM.snare)
ok(nudged[0].t === 480 + Math.round(0.02 * 2 * 480), `late snare: 20 ms at 120 BPM = 19 ticks late (${nudged[0].t})`)
ok(tuneToKey(55, 'A') === 0 && tuneToKey(55, 'C') === 3 && tuneToKey(55, 'G') === -2 && tuneToKey(61.7, 'A') === -2, 'tune to the key')
// reference track: a 100 BPM click track in A minor (A, C, E tones) -> tempo found, loudness matched
{
  const sr = 22050, secs = 12, x = new Float32Array(sr * secs)
  for (let b = 0; b < secs * 100 / 60; b++) { const a = Math.floor(b * 0.6 * sr); for (let i = 0; i < 2000 && a + i < x.length; i++) x[a + i] += Math.exp(-i / 300) * (Math.random() * 2 - 1) * 0.8 }
  const notes = [220, 261.63, 329.63]
  for (let i = 0; i < x.length; i++) x[i] += 0.05 * notes.reduce((acc, f) => acc + Math.sin((2 * Math.PI * f * i) / sr), 0)
  const r = makeRef(x, sr, 'test')
  ok(r.bpm !== null && Math.abs(r.bpm - 100) <= 2, `reference tempo ~100 (${r.bpm})`)
  ok(!!r.key && (r.key.root === 'A' && r.key.minor || r.key.root === 'C' && !r.key.minor), `reference key A minor / C major (${JSON.stringify(r.key)})`)
  const g = matchGain(x, 0, 4, sr)
  ok(g > 0.05 && g < 6, `match gain ${g}`)
}
console.log(`beat midi: ${checks - failed}/${checks}`)
if (failed) process.exit(1)
