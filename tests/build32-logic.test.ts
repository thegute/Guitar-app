import './test-env'
import { strict as assert } from 'node:assert'
import { trimSilence, sliceAtOnsets, detectRoot, reversed, isPlain } from '../src/studio/pads'

const sr = 44100
/** plucked notes: decaying sines starting at the given times */
function plucks(times: number[], midis: number[], dur = 3) {
  const x = new Float32Array(Math.round(sr * dur))
  times.forEach((t, k) => {
    const f = 440 * Math.pow(2, (midis[k] - 69) / 12)
    const i0 = Math.round(t * sr)
    for (let i = i0; i < x.length; i++) { const tt = (i - i0) / sr; x[i] += 0.6 * Math.exp(-tt * 4) * Math.sin(2 * Math.PI * f * tt) }
  })
  return x
}
{
  // silence, a sound from 0.5 s to ~1.3 s, silence
  const x = plucks([0.5], [57], 2.5)
  const c = trimSilence(x, sr)
  assert.ok(c.start > 0.45 && c.start < 0.5, `start ${c.start}`)
  assert.ok(c.end > 1.0 && c.end < 2.5, `end ${c.end}`)
  assert.deepEqual(trimSilence(new Float32Array(1000), sr), { start: 0, end: 1000 / sr })
  // a riff of 5 notes is cut into 5 slices at the right places
  const t = [0.2, 0.6, 1.0, 1.35, 1.9]
  const r = plucks(t, [64, 67, 69, 67, 64])
  const s = sliceAtOnsets(r, sr)
  assert.equal(s.length, 5, JSON.stringify(s))
  s.forEach((sl, i) => assert.ok(Math.abs(sl.start + 0.01 - t[i]) < 0.03, `slice ${i} at ${sl.start}`))
  assert.equal(sliceAtOnsets(r, sr, 3).length, 3)
  // the note of a recording
  assert.equal(detectRoot(plucks([0], [57], 1), sr), 57)
  assert.equal(detectRoot(plucks([0], [64], 1), sr), 64)
  assert.equal(detectRoot(plucks([0], [45], 1), sr), 45)
  // noise has no note
  const n = new Float32Array(sr); for (let i = 0; i < n.length; i++) n[i] = Math.random() - 0.5
  assert.equal(detectRoot(n, sr), null)
  assert.deepEqual([...reversed(new Float32Array([1, 2, 3]))], [3, 2, 1])
  assert.equal(isPlain(undefined), true); assert.equal(isPlain({ src: 'kit' }), true); assert.equal(isPlain({ src: 'kit', pitch: 2 }), false); assert.equal(isPlain({ src: 'rec' }), false)
  console.log('pads: ok')
}

// ---- effects pad mapping
import { fxParams, tapeLag, dueMoves, tidyMoves, type FxMove } from '../src/studio/fx'
{
  const sd = 0.125
  const f0 = fxParams('filter', 0, 0, sd) as { type: string; freq: number }, f1 = fxParams('filter', 1, 1, sd) as { type: string; freq: number; q: number }
  assert.equal(f0.type, 'lowpass'); assert.ok(f0.freq < 150); assert.equal(f1.type, 'highpass'); assert.ok(f1.freq > 5000 && f1.q > 10)
  assert.equal((fxParams('stutter', 0, 0, sd) as { slice: number }).slice, 0.5)
  assert.equal((fxParams('stutter', 1, 0, sd) as { slice: number }).slice, 0.0625)
  assert.equal((fxParams('echo', 0.5, 0, sd) as { time: number }).time, 0.375)
  assert.ok((fxParams('crush', 1, 1, sd) as { bits: number }).bits <= 2)
  // dub throw: dotted 8th, repeats always die away; tape stop: 1 beat → 1 bar, never past the 2 s delay line
  const d = fxParams('dub', 1, 1, sd) as { time: number; feedback: number }
  assert.equal(d.time, 0.375); assert.ok(d.feedback < 0.9)
  const q = fxParams('tapestop', 0, 0, sd) as { stop: number }, sl = fxParams('tapestop', 1, 1, 0.25) as { stop: number }
  assert.equal(q.stop, 0.5); assert.ok(sl.stop <= 3.8 && tapeLag(sl.stop, sl.stop) < 2)
  assert.equal(tapeLag(2, 2), 1); assert.ok(tapeLag(0.5, 2) < tapeLag(1, 2) && tapeLag(5, 2) === 1)
  // recorded moves: due between two loop positions (with the wrap), a finger left down is closed
  const mv = (at: number, type: FxMove['type']): FxMove => ({ at, type, kind: 'filter', x: 0.5, y: 0.5 })
  const ms = tidyMoves([mv(0.9, 'down'), mv(0.95, 'move'), mv(0.1, 'move'), mv(0.2, 'move')])
  assert.equal(ms[ms.length - 1].type, 'up')
  assert.deepEqual(dueMoves([mv(0.1, 'down'), mv(0.5, 'up')], 0.4, 0.6).map(m => m.at), [0.5])
  assert.deepEqual(dueMoves([mv(0.05, 'down'), mv(0.95, 'up')], 0.9, 0.1).map(m => m.at), [0.95, 0.05])
  assert.equal(tidyMoves([mv(0.1, 'move'), mv(0.2, 'up')]).length, 0)
  console.log('effects pad: ok')
}

// ---- fast pads: when a tap may skip the mixer, and the speed test's sums
import { fastAllowed, heardAfter, median } from '../src/studio/fastPads'
{
  const base = { on: true, native: true, effectOn: false, recordingMix: false, oneshot: true, ownStrip: false }
  assert.ok(fastAllowed(base))
  assert.ok(!fastAllowed({ ...base, effectOn: true }) && !fastAllowed({ ...base, recordingMix: true }) && !fastAllowed({ ...base, ownStrip: true }) && !fastAllowed({ ...base, oneshot: false }) && !fastAllowed({ ...base, on: false }) && !fastAllowed({ ...base, native: false }))
  const sr = 8000, x = new Float32Array(sr)
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() - 0.5) * 0.004
  for (let i = 0; i < 40; i++) x[Math.round(0.462 * sr) + i] = 0.5 * Math.sin(i)
  const d = heardAfter(x, sr, 0.4, 0.7)!
  assert.ok(Math.abs(d - 0.062) < 0.003, `heard after ${d}`)
  assert.equal(heardAfter(x, sr, 0.6, 0.9), null)
  assert.equal(median([30, 90, 32, 31]), 31.5)
  console.log('fast pads: ok')
}

// ---- parts A–D and the song chain
import { STARTERS, switchPart, partsMade, playOrder, beatInPart, setBars, deletePart, curPart } from '../src/studio/beat'
{
  let b = STARTERS.find(s => s.id === 'pop')!.make()
  assert.deepEqual(partsMade(b), ['A'])
  const kicksA = b.rows.find(r => r.voice === 'kick')!.steps.join()
  b = switchPart(b, 'B')           // B starts as a copy of A
  assert.equal(curPart(b), 'B'); assert.deepEqual(partsMade(b), ['A', 'B'])
  b = { ...b, rows: b.rows.map(r => (r.voice === 'kick' ? { ...r, steps: r.steps.map(() => 0) } : r)) }   // change B
  assert.equal(beatInPart(b, 'A').rows.find(r => r.voice === 'kick')!.steps.join(), kicksA, 'A kept')
  b = switchPart(b, 'A')
  assert.equal(b.rows.find(r => r.voice === 'kick')!.steps.join(), kicksA)
  assert.ok(beatInPart(b, 'B').rows.find(r => r.voice === 'kick')!.steps.every(v => v === 0), 'B kept its change')
  // the song plays only when on, and only parts that exist
  b = { ...b, chain: ['A', 'A', 'B', 'C', 'A'] }
  assert.deepEqual(playOrder(b), ['A'])
  b = { ...b, chainOn: true }
  assert.deepEqual(playOrder(b), ['A', 'A', 'B', 'A'])
  // bars change every part
  b = setBars(b, 8)
  assert.equal(beatInPart(b, 'B').rows[0].steps.length, 128)
  b = deletePart(b, 'B')
  assert.deepEqual(partsMade(b), ['A']); assert.deepEqual(b.chain, ['A', 'A', 'C', 'A'])
  // an empty new part
  const e = switchPart(b, 'C', 'empty')
  assert.ok(e.rows.every(r => r.steps.every(v => v === 0)) && e.tracks.every(t => t.notes.length === 0))
  console.log('parts and song: ok')
}

// ---- WAV files for Save as audio
import { encodeWav } from '../src/audio/tap'
{
  const l = new Float32Array([0, 0.5, -0.5, 1, -1, 2]), r = new Float32Array(6)
  const blob = encodeWav([l, r], 44100)
  const b = new Uint8Array(await blob.arrayBuffer())
  const v = new DataView(b.buffer)
  assert.equal(String.fromCharCode(...b.slice(0, 4)), 'RIFF'); assert.equal(String.fromCharCode(...b.slice(8, 12)), 'WAVE')
  assert.equal(v.getUint16(22, true), 2); assert.equal(v.getUint32(24, true), 44100); assert.equal(v.getUint32(40, true), 6 * 2 * 2)
  assert.equal(v.getInt16(44 + 4, true), 16383)   // 0.5 on the left, frame 1
  assert.equal(v.getInt16(44 + 4 * 5, true), 32767) // clipped
  console.log('wav: ok')
}

// ---- the helper: voice audio tidied, first sentence first, short spoken / fuller typed answers
import { tidySpeech, firstSentence } from '../src/assistant/speak'
import { systemPrompt } from '../src/assistant/plan'
{
  const rate = 24000
  // 0.3 s silence, 1 s "voice" (a low hum), 0.5 s of hiss
  const x = new Float32Array(Math.round(rate * 1.8))
  for (let i = 0; i < x.length; i++) {
    const t = i / rate
    if (t >= 0.3 && t < 1.3) x[i] = 0.3 * Math.sin(2 * Math.PI * 180 * t)
    else if (t >= 1.3) x[i] = (Math.random() * 2 - 1) * 0.2
  }
  const y = tidySpeech(x, rate)
  const secs = y.length / rate
  assert.ok(secs > 1.2 && secs < 1.55, `tidied length ${secs}`)   // lead 0.25 + voice ~1.0 + small tails, no hiss
  assert.equal(y[0], 0); assert.ok(Math.abs(y[y.length - 1]) < 0.01, 'fades out')
  // first sentence split
  assert.deepEqual(firstSentence('Short answer.'), ['Short answer.', ''])
  const long = 'An augmented chord sounds tense and dreamy. It has a raised fifth, so the top note wants to move up. Try C, E and G sharp on the top strings.'
  const [a, b] = firstSentence(long)
  assert.equal(a, 'An augmented chord sounds tense and dreamy.'); assert.ok(b.startsWith('It has'))
  const v = systemPrompt('general', '', [], null, 'voice'), t = systemPrompt('general', '', [], null, 'typed')
  assert.ok(/1-3 short sentences/.test(v) && /3 or 4 short paragraphs/.test(t))
  assert.equal(v.slice(0, v.indexOf('--- NOW ---')), t.slice(0, t.indexOf('--- NOW ---')), 'the cached part is the same')
  console.log('helper voice and length: ok')
}
{
  const { LESSON_EXTRAS, lessonVideo } = await import('../src/learn/lessonExtras')
  const ids = Object.values(LESSON_EXTRAS).flatMap(x => [x.video, x.uke, x.bari]).filter(Boolean).map(v => v!.id)
  for (const id of ids) assert.match(id, /^[\w-]{11}$/, `youtube id ${id}`)
  assert.equal(lessonVideo('reading', 'tenor')?.id, 'tk7N8pfhtnA')
  assert.equal(lessonVideo('reading', 'baritone')?.id, 'gADlway3GVA')
  assert.equal(lessonVideo('reading', 'guitar')?.id, LESSON_EXTRAS.reading.video!.id)
  assert.equal(lessonVideo('slash', 'baritone')?.id, LESSON_EXTRAS.slash.video!.id, 'falls back to the guitar video')
  const uke = Object.values(LESSON_EXTRAS).filter(x => x.uke).length, bari = Object.values(LESSON_EXTRAS).filter(x => x.bari).length
  assert.ok(uke >= 20 && bari >= 10, `uke ${uke} bari ${bari}`)
  console.log(`lesson videos per instrument (${uke} uke, ${bari} baritone): ok`)
}
