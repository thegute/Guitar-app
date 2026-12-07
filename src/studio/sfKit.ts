// A SoundFont drum kit onto your pads (from Liquid Looper, 2026-12-07): each General MIDI drum of a kit preset (bank 128)
// is rendered once and saved as one of your pads.
import { loadBeat, newId, pushBeat } from './beat'
import { BANKS, padName, type BankId } from './pads'
import { saveSample } from './padSamples'
import { zoneFor, zoneRate, type SfFile, type SfPreset } from './sf2'
import { sfVoice } from './sfInstr'

/** The General MIDI drums that go on pads, in the order the pads are laid out. */
export const KIT_NOTES: { midi: number; name: string }[] = [
  { midi: 36, name: 'Kick' }, { midi: 38, name: 'Snare' }, { midi: 42, name: 'Closed hat' }, { midi: 46, name: 'Open hat' },
  { midi: 39, name: 'Clap' }, { midi: 37, name: 'Rim' }, { midi: 49, name: 'Crash' }, { midi: 51, name: 'Ride' },
  { midi: 45, name: 'Low tom' }, { midi: 48, name: 'Mid tom' }, { midi: 50, name: 'High tom' }, { midi: 44, name: 'Pedal hat' },
  { midi: 54, name: 'Tambourine' }, { midi: 56, name: 'Cowbell' }, { midi: 70, name: 'Shaker' }, { midi: 75, name: 'Claves' },
]

/** Render each drum of a kit preset and put it on a bank of your pads (closed / open / pedal hat choke each other). */
export async function kitToPads(f: SfFile, p: SfPreset, bank?: BankId): Promise<string> {
  const b0 = loadBeat()
  const free = (k: BankId) => BANKS[k].filter(x => !b0.pads?.[x]).length
  const bk = bank ?? (free('B') >= free('A') ? 'B' : 'A')
  const sr = 44100
  const defs: [string, NonNullable<NonNullable<ReturnType<typeof loadBeat>['pads']>[string]>][] = []
  let k = 0
  for (const dn of KIT_NOTES) {
    const z = zoneFor(p.zones, dn.midi, 110)
    if (!z || dn.midi < z.lo || dn.midi > z.hi) continue
    const a = Math.max(0, z.start), e = Math.min(f.pcm.length, z.end)
    if (e - a < 32) continue
    const len = Math.min(2.5, (e - a) / z.sr / zoneRate(z, dn.midi) + 0.05)
    const off = new OfflineAudioContext(1, Math.round(len * sr), sr)
    const buf = off.createBuffer(1, e - a, z.sr)
    const ch = buf.getChannelData(0)
    for (let i = a; i < e; i++) ch[i - a] = f.pcm[i] / 32768
    sfVoice(off, { ...z, loop: false, pan: 0, attack: 0 }, buf, dn.midi, 0, 0.9, off.destination)
    const out = (await off.startRendering()).getChannelData(0)
    const id = newId()
    await saveSample(id, out.slice(), sr)
    const pad = BANKS[bk][k++]
    defs.push([pad, { src: 'rec', sample: id, start: 0, end: out.length / sr, name: dn.name, mode: 'oneshot', ...(/hat/i.test(dn.name) ? { choke: 2 } : {}) }])
    if (k >= BANKS[bk].length) break
  }
  if (!defs.length) return `No drums found in ${p.name}.`
  pushBeat({ ...b0, pads: { ...b0.pads, ...Object.fromEntries(defs) } })
  return `${p.name}: ${defs.length} drums on pads ${padName(defs[0][0])} to ${padName(defs[defs.length - 1][0])} (Your pads, bank ${bk}).`
}
