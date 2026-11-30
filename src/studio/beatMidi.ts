// "Save as MIDI" (owner 2026-11-29, gap 8): the beat as notes, not sound, so it opens in GarageBand, Logic, Ableton, FL or
// Gig Performer on the Mac and stays editable there (swap the drum sounds, move hits). A standard MIDI file, type 1:
// track 0 = tempo + time signature, track 1 = drums on channel 10 (General MIDI drum notes), then one track per instrument
// part (bass, chords, keys …). Swing, loudness, quick repeats (rolls), per-drum timing (push/pull) and the bar length are kept.
import type { Beat, DrumRow, Track } from './beat'
import { timeOf } from './beat'

const PPQ = 480
/** General MIDI drum notes for the kit's voices (anything else falls back to a close relative) */
export const GM_DRUM: Record<string, number> = {
  kick: 36, snare: 38, rim: 37, clap: 39, ghost: 38, hat: 42, pedal: 44, open: 46, crash: 49, ride: 51, bell: 53, china: 52, splash: 55,
  tom1: 48, tom2: 45, tom3: 41, tamb: 54, cowbell: 56, shaker: 70, conga: 63, congalo: 64, bongo: 60, bongolo: 61, clave: 75,
  guiro: 73, agogo: 67, cajon: 64, cajonslap: 63, snap: 39, brush: 38, brushtap: 37, riser: 49, impact: 57, roto1: 48, roto2: 45, roto3: 41,
}
const GM_PROGRAM: Record<string, number> = {
  bass: 33, synthbass: 38, 'synth-bass': 38, sub: 38, grand: 0, piano: 0, epiano: 4, rhodes: 4, wurli: 4, organ: 16, strings: 48,
  choir: 52, acoustic: 25, electric: 27, clean: 27, nylon: 24, pad: 89, lead: 80, synth: 81, banjo: 105, bell: 14,
}
function programFor(inst: string): number {
  const id = inst.toLowerCase()
  for (const [k, p] of Object.entries(GM_PROGRAM)) if (id === k || id.includes(k)) return p
  return 0
}

const vlq = (v: number): number[] => {
  v = Math.max(0, Math.round(v))
  const out = [v & 0x7f]
  while ((v >>= 7)) out.unshift((v & 0x7f) | 0x80)
  return out
}
const u16 = (n: number) => [(n >> 8) & 0xff, n & 0xff]
const u32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]
const vel = (v: number) => Math.max(1, Math.min(127, Math.round(v * 127)))

interface Ev { t: number; d: number[]; order: number }
function chunk(events: Ev[]): number[] {
  events.sort((a, b) => a.t - b.t || a.order - b.order)
  const body: number[] = []
  let last = 0
  for (const e of events) { body.push(...vlq(e.t - last), ...e.d); last = e.t }
  body.push(0, 0xff, 0x2f, 0x00)
  return [0x4d, 0x54, 0x72, 0x6b, ...u32(body.length), ...body]
}
const nameEv = (name: string): Ev => ({ t: 0, d: [0xff, 0x03, ...vlq(name.length), ...[...name].map(c => c.charCodeAt(0) & 0x7f)], order: -2 })

/** ticks of a 16th step, with swing (every second 16th late) and a per-drum nudge in ms */
function stepTick(i: number, beat: Beat, nudgeMs = 0): number {
  const ts = timeOf(beat)
  const sixteenth = PPQ / ts.perBeat
  const swing = i % 2 === 1 && ts.perBeat === 4 ? (beat.swing ?? 0) * sixteenth * 2 : 0
  const msTicks = (nudgeMs / 1000) * (beat.bpm / 60) * PPQ
  return Math.max(0, i * sixteenth + swing + msTicks)
}

export function beatToMidi(beat: Beat, o: { loops?: number } = {}): Uint8Array {
  const loops = Math.max(1, o.loops ?? 1)
  const ts = timeOf(beat)
  const n = beat.bars * ts.steps
  const step = PPQ / ts.perBeat
  const loopTicks = n * step
  const usPerQ = Math.round(60_000_000 / beat.bpm)
  const meta: Ev[] = [
    nameEv(beat.name || 'KGuitar beat'),
    { t: 0, d: [0xff, 0x51, 0x03, (usPerQ >> 16) & 0xff, (usPerQ >> 8) & 0xff, usPerQ & 0xff], order: -1 },
    { t: 0, d: [0xff, 0x58, 0x04, ts.sig[0], Math.round(Math.log2(ts.sig[1])), 24, 8], order: -1 },
  ]
  // drums: every row, every layer
  const rows: DrumRow[] = [...beat.rows.filter(r => !r.mute), ...(beat.layers ?? []).filter(l => !l.mute).flatMap(l => l.rows)]
  const drums: Ev[] = [nameEv('Drums')]
  const nudge = beat.nudge ?? {}
  for (let L = 0; L < loops; L++) {
    for (const r of rows) {
      const note = GM_DRUM[r.voice] ?? 38
      const len = r.len ?? n
      for (let i = 0; i < n; i++) {
        const lv = r.steps[i % len] ?? 0
        if (lv <= 0) continue
        const rat = Math.max(1, r.rat?.[i % len] ?? 1)
        const t0 = L * loopTicks + stepTick(i, beat, nudge[r.voice] ?? 0)
        const sub = step / rat
        for (let k = 0; k < rat; k++) {
          const t = Math.round(t0 + k * sub)
          drums.push({ t, d: [0x99, note, vel(lv * (k ? 0.85 : 1))], order: 1 }, { t: t + Math.max(10, Math.round(sub * 0.5)), d: [0x89, note, 0], order: 0 })
        }
      }
    }
  }
  // instrument tracks (bass, chords …) on channels 1–9, 11–16
  const chans = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15]
  const tracks = beat.tracks.filter((t: Track) => !t.mute && t.notes.length).slice(0, chans.length).map((t: Track, k) => {
    const ch = chans[k]
    const ev: Ev[] = [nameEv(t.inst), { t: 0, d: [0xc0 | ch, programFor(t.inst)], order: -1 }]
    const tlen = t.len ?? n
    for (let L = 0; L < loops; L++) {
      for (let rep = 0; rep * tlen < n; rep++) {
        for (const nt of t.notes) {
          const s = nt.s + rep * tlen
          if (s >= n) continue
          const on = Math.round(L * loopTicks + stepTick(s, beat))
          const off = Math.round(on + Math.max(1, nt.l) * step * 0.95)
          ev.push({ t: on, d: [0x90 | ch, Math.max(0, Math.min(127, nt.m)), vel(nt.v)], order: 1 }, { t: off, d: [0x80 | ch, Math.max(0, Math.min(127, nt.m)), 0], order: 0 })
        }
      }
    }
    return ev
  })
  const all = [meta, drums, ...tracks]
  const bytes = [0x4d, 0x54, 0x68, 0x64, ...u32(6), ...u16(1), ...u16(all.length), ...u16(PPQ), ...all.flatMap(chunk)]
  return new Uint8Array(bytes)
}

/** save it: the share sheet on the phone (Files, Drive, email …), a download on the web */
export async function saveBeatMidi(beat: Beat, loops = 4) {
  const bytes = beatToMidi(beat, { loops })
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const name = `${(beat.name || 'kguitar-beat').replace(/[^\w-]+/g, '-')}.mid`
  const { shareFiles } = await import('../audio/shareFiles')
  await shareFiles([{ name, blob: new Blob([copy.buffer], { type: 'audio/midi' }) }], 'Save the beat as MIDI')
  return name
}
