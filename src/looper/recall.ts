// "That was good, keep it!" (from Liquid Looper's 30-second Recall, 2026-12-07): while the looper is on screen KGuitar
// is already listening, so the last 30 seconds you played can go onto a pad (or My recordings) after the fact. The
// quiet before and after the playing is trimmed off.
import { keepRecording } from '../audio/recordings'
import { encodeWav } from '../audio/tap'
import { loadBeat, newId } from '../studio/beat'
import { BANKS, padName, type BankId } from '../studio/pads'
import { saveSample } from '../studio/padSamples'
import { station } from './station'

export const RECALL_SECS = 30

/** Pure: where the playing starts and ends in x (seconds), leaving a little air (60 ms before, 250 ms after). Null when
 *  it's all quiet. */
export function playedPart(x: Float32Array, sr: number): { start: number; end: number } | null {
  const hop = Math.max(1, Math.round(sr * 0.01))
  const n = Math.floor(x.length / hop)
  const rms = new Float32Array(n)
  let top = 0
  for (let f = 0; f < n; f++) {
    let s = 0
    for (let i = f * hop, e = i + hop; i < e; i++) s += x[i] * x[i]
    rms[f] = Math.sqrt(s / hop)
    if (rms[f] > top) top = rms[f]
  }
  if (top < 0.004) return null
  const th = Math.max(0.002, top * 0.06)
  let a = 0, b = n - 1
  while (a < n && rms[a] < th) a++
  while (b > a && rms[b] < th) b--
  const start = Math.max(0, a * hop / sr - 0.06), end = Math.min(x.length / sr, (b + 1) * hop / sr + 0.25)
  return end - start > 0.05 ? { start, end } : null
}

function roomiest(): BankId {
  const b = loadBeat()
  const free = (k: BankId) => BANKS[k].filter(p => !b.pads?.[p]).length
  return free('B') >= free('A') ? 'B' : 'A'
}

/** The last `secs` you played, trimmed to the playing, onto a free pad or into My recordings. */
export async function recallLast(where: 'pad' | 'recordings', secs = RECALL_SECS): Promise<string> {
  const st = station()
  const got = await st.lastPlayed(secs)
  if (typeof got === 'string') return got
  const part = playedPart(got.x, got.sr)
  if (!part) return `Nothing heard in the last ${secs} seconds. Play something, then tap again.`
  const x = got.x.slice(Math.round(part.start * got.sr), Math.round(part.end * got.sr))
  const len = Math.round((x.length / got.sr) * 10) / 10
  if (where === 'recordings') {
    await keepRecording(encodeWav([x], got.sr), `Recall ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`, len)
    return `Kept the last ${len} s you played in My recordings.`
  }
  const b = loadBeat()
  const bank = roomiest()
  const pad = BANKS[bank].find(p => !b.pads?.[p]) ?? BANKS[bank][BANKS[bank].length - 1]
  const id = newId()
  await saveSample(id, x, got.sr)
  st.useBeat({ ...b, pads: { ...b.pads, [pad]: { src: 'rec', sample: id, start: 0, end: x.length / got.sr, name: 'Recall', mode: 'oneshot' } } })
  return `The last ${len} s you played is on pad ${padName(pad)} (Beat maker → Your pads).`
}
