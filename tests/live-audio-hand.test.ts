import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  clearLiveAudioHand,
  getLiveAudioHand,
  mapMidisToGuitarLiveHand,
  notifyLiveAudioNotes,
  recognizeChordSymbol,
  subscribeLiveAudioHand,
} from '../src/hand/liveAudioHand'

const STD_TUNING = [40, 45, 50, 55, 59, 64]

test('recognizeChordSymbol identifies triads, 7ths, and power chords', () => {
  assert.equal(recognizeChordSymbol([48, 52, 55, 60]), 'C')
  assert.equal(recognizeChordSymbol([45, 52, 57, 60, 64]), 'Am')
  assert.equal(recognizeChordSymbol([43, 47, 50, 53]), 'G7')
  assert.equal(recognizeChordSymbol([40, 47, 52]), 'E5')
  assert.equal(recognizeChordSymbol([50, 53, 57, 60]), 'Dm7')
  assert.equal(recognizeChordSymbol([41, 45, 48, 52]), 'Fmaj7')
  assert.equal(recognizeChordSymbol([60]), undefined)
})

test('mapMidisToGuitarLiveHand honors neck zone anchor and stringHint', () => {
  // Middle C (MIDI 60) near fret 2 -> B string fret 1
  const low = mapMidisToGuitarLiveHand([60], STD_TUNING, 2, false)
  assert.ok(low)
  assert.equal(low.liveHand.activeNow[0].string, 4)
  assert.equal(low.liveHand.activeNow[0].fret, 1)

  // Middle C near fret 9 -> D string fret 10 or G string fret 5 -> closer to 9 is D string fret 10
  const high = mapMidisToGuitarLiveHand([60], STD_TUNING, 9, false)
  assert.ok(high)
  assert.equal(high.liveHand.activeNow[0].string, 2)
  assert.equal(high.liveHand.activeNow[0].fret, 10)

  // Explicit stringHint = 3 (G string, open=55) -> fret 5
  const hinted = mapMidisToGuitarLiveHand([60], STD_TUNING, 1, false, 3)
  assert.ok(hinted)
  assert.equal(hinted.liveHand.activeNow[0].string, 3)
  assert.equal(hinted.liveHand.activeNow[0].fret, 5)
})

test('notifyLiveAudioNotes coalesces simultaneous chord notes into one chord event', async () => {
  clearLiveAudioHand()
  let count = 0
  const unsub = subscribeLiveAudioHand(() => { count++ })
  try {
    notifyLiveAudioNotes(0, [48], { source: 'keys' })
    notifyLiveAudioNotes(0, [52], { source: 'keys' })
    notifyLiveAudioNotes(0, [55], { source: 'keys' })
    await new Promise(r => setTimeout(r, 60))
    const ev = getLiveAudioHand()
    assert.equal(count, 1)
    assert.ok(ev)
    assert.equal(ev.chordSymbol, 'C')
    assert.deepEqual(ev.midis, [48, 52, 55])
  } finally {
    unsub()
    clearLiveAudioHand()
  }
})

test('decodeInt16PcmBase64 and computeDbSpectrum resolve a 440 Hz A4 peak accurately', async () => {
  const { decodeInt16PcmBase64, computeDbSpectrum } = await import('../src/overlay/bridge')
  const sr = 16000
  const n = 2048
  const bytes = new Uint8Array(n * 2)
  for (let i = 0; i < n; i++) {
    const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 28000)
    const u = sample < 0 ? sample + 0x10000 : sample
    bytes[i * 2] = u & 0xff
    bytes[i * 2 + 1] = (u >> 8) & 0xff
  }
  const b64 = Buffer.from(bytes).toString('base64')
  const pcm = decodeInt16PcmBase64(b64)
  assert.equal(pcm.length, n)
  const db = computeDbSpectrum(pcm, n)
  assert.equal(db.length, n / 2)
  let peakBin = 0
  for (let i = 1; i < db.length; i++) if (db[i] > db[peakBin]) peakBin = i
  const peakHz = peakBin * (sr / n)
  assert.ok(Math.abs(peakHz - 440) < 10, `expected ~440Hz peak, got ${peakHz}Hz`)
})

