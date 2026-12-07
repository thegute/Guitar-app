// Tab Eye accuracy test (runs in `npm test`, so every build checks it): three short fake tab videos
// (tests/fixtures/tabeye, made by tools/tab-video-bench/make_frames.py with BARS=6 SNAP=0.15: a scrolling tab with a
// cursor line, a page with a moving line, a page with a yellow bar; 480p YouTube quality, phone capture, Aim Box crop)
// go through the same pipeline as the phone: every snapshot for motion 60 ms after it's taken, Google's reader's digits
// (a stand-in) for some snapshots 250 ms later. Every 10 ms the hand's note is checked against the real one.
// The full bench (more styles, the old engine, the trained reader) is tests/tab-video-bench.ts.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { toGray, type Gray } from '../src/scan/image'
import { TabEyeTracker } from '../src/overlay/tabTracker'
import type { MlDigitBox } from '../src/overlay/tabVision'

interface Truth {
  w: number
  h: number
  steps: { t: number; notes: { string: number; fret: number }[] }[]
  frames: { t: number; ml: number[][] }[]
}
const key = (ns: { string: number; fret: number }[]) => ns.map(n => `${n.string}:${n.fret}`).sort().join(' ')

function load(style: string): { truth: Truth; frames: Gray[] } {
  const dir = `tests/fixtures/tabeye/${style}`
  const truth = JSON.parse(readFileSync(`${dir}/truth.json`, 'utf8')) as Truth
  const buf = readFileSync(`${dir}/frames.bin`)
  const frames: Gray[] = []
  for (let o = 0; o < buf.length;) {
    const n = buf.readUInt32LE(o); o += 4
    const rgb = inflateSync(buf.subarray(o, o + n)); o += n
    const { w, h } = truth
    const rgba = new Uint8ClampedArray(w * h * 4)
    for (let i = 0, j = 0; i < w * h; i++, j += 3) { rgba[i * 4] = rgb[j]; rgba[i * 4 + 1] = rgb[j + 1]; rgba[i * 4 + 2] = rgb[j + 2]; rgba[i * 4 + 3] = 255 }
    frames.push(toGray(rgba, w, h))
  }
  return { truth, frames }
}

function play(style: string) {
  const { truth, frames } = load(style)
  const eye = new TabEyeTracker({ strings: 6 })
  const evs: { at: number; i: number; read: boolean }[] = []
  let mlFree = 0
  truth.frames.forEach((f, i) => {
    evs.push({ at: f.t + 0.06, i, read: false })
    if (f.t >= mlFree) { evs.push({ at: f.t + 0.31, i, read: true }); mlFree = f.t + 0.25 }
  })
  evs.sort((a, b) => a.at - b.at)
  const keys = truth.steps.map(s => key(s.notes))
  const at = (t: number) => { let j = 0; while (j + 1 < truth.steps.length && truth.steps[j + 1].t <= t) j++; return j }
  let ev = 0, total = 0, within = 0
  const first = truth.steps[0].t, last = truth.steps[truth.steps.length - 1].t + 0.6
  // the first second is the tracker finding the tab: scored from 1 s after the first note
  for (let t = 0; t < last; t += 0.01) {
    while (ev < evs.length && evs[ev].at <= t) {
      const e = evs[ev++]
      const f = truth.frames[e.i]
      if (e.read) eye.read(frames[e.i], f.ml.map(r => ({ x: r[0], y: r[1], fret: r[2], w: r[3], h: r[4] }) as MlDigitBox), f.t * 1000, true)
      else eye.see(frames[e.i], f.t * 1000)
    }
    if (t < first + 1) continue
    const s = eye.now(t * 1000)
    total++
    if (!s) continue
    const k = key(s.notes)
    if (k === keys[at(t)] || k === keys[at(t - 0.1)] || k === keys[at(t + 0.1)]) within++
  }
  const got = eye.steps().map(s => key(s.notes))
  let i = 0
  for (const g of got) if (i < keys.length && g === keys[i]) i++
  return { within: within / total, tabRight: i / keys.length, extra: got.length - i }
}

for (const [style, want] of [['scroll-line', 0.97], ['page-line', 0.97], ['yellow-bar', 0.95]] as const) {
  const r = play(style)
  console.log(`tab eye ${style}: right note within 0.1 s ${(r.within * 100).toFixed(1)}%, tab read ${(r.tabRight * 100).toFixed(1)}%, ${r.extra} extra`)
  assert.ok(r.tabRight >= 0.97, `${style}: the remembered tab is right (${(r.tabRight * 100).toFixed(1)}%)`)
  assert.ok(r.extra <= 2, `${style}: no made-up notes in the remembered tab (${r.extra})`)
  assert.ok(r.within >= want, `${style}: the hand shows the right note (${(r.within * 100).toFixed(1)}% < ${want * 100}%)`)
}
console.log('Tab Eye tests passed!')

// Pausing: the video stops for 2 s in the middle (the phone sends "the screen is exactly the same" every 0.2 s).
// The hand must hold still during the pause and be right again soon after the video plays on.
{
  const { truth, frames } = load('scroll-line')
  const eye = new TabEyeTracker({ strings: 6 })
  const keys = truth.steps.map(s => key(s.notes))
  const at = (t: number) => { let j = 0; while (j + 1 < truth.steps.length && truth.steps[j + 1].t <= t) j++; return j }
  const pauseAt = 7, pauseLen = 2
  // song time -> wall time
  const wall = (t: number) => (t < pauseAt ? t : t + pauseLen)
  type Ev = { at: number; run: () => void }
  const evs: Ev[] = []
  let mlFree = 0
  truth.frames.forEach((f, i) => {
    const t = wall(f.t)
    evs.push({ at: t + 0.06, run: () => eye.see(frames[i], t * 1000) })
    if (f.t >= mlFree) { evs.push({ at: t + 0.31, run: () => eye.read(frames[i], f.ml.map(r => ({ x: r[0], y: r[1], fret: r[2], w: r[3], h: r[4] })), t * 1000, true) }); mlFree = f.t + 0.25 }
  })
  for (let t = pauseAt; t < pauseAt + pauseLen; t += 0.2) evs.push({ at: t + 0.06, run: () => eye.unchanged(t * 1000) })
  evs.sort((a, b) => a.at - b.at)
  let ev = 0, held: string | null = null, moved = 0, total = 0, within = 0
  for (let w = 0; w < wall(truth.steps[truth.steps.length - 1].t); w += 0.01) {
    while (ev < evs.length && evs[ev].at <= w) evs[ev++].run()
    const s = eye.now(w * 1000)
    if (w > pauseAt + 0.6 && w < pauseAt + pauseLen) {
      const k = s ? key(s.notes) : '-'
      if (held === null) held = k
      else if (k !== held) moved++
      continue
    }
    if (w < pauseAt + pauseLen + 0.8 || !s) continue // allow a moment to find the speed again after playing on
    const t = w - pauseLen
    total++
    const k = key(s.notes)
    if (k === keys[at(t)] || k === keys[at(t - 0.1)] || k === keys[at(t + 0.1)]) within++
  }
  console.log(`tab eye pause: hand moved ${moved} times while paused; after playing on: ${(within / total * 100).toFixed(1)}% right`)
  assert.equal(moved, 0, 'the hand holds still while the video is paused')
  assert.ok(within / total >= 0.95, `the hand is right again after the pause (${(within / total * 100).toFixed(1)}%)`)
}
console.log('Tab Eye pause test passed!')
