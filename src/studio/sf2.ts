// SoundFont (.sf2) reader (from Liquid Looper's SoundFont import, 2026-12-07). Pure: an ArrayBuffer in, the presets out,
// each flattened to the zones a player needs (which keys and velocities, which sample, its root note and tuning, its loop,
// how loud, how long the release). The sample sound stays in the file's 16-bit block until a preset is kept.

export interface SfSampleRef { idx: number; start: number; end: number; loopStart: number; loopEnd: number; sr: number; name: string }
export interface SfZone {
  lo: number; hi: number; vlo: number; vhi: number
  sample: number
  /** sample frames used (after the zone's offsets), relative to the whole sample block */
  start: number; end: number
  /** loop points relative to `start`; loop false = play once */
  loop: boolean; loopStart: number; loopEnd: number
  root: number
  /** cents: coarse + fine tune + the sample's pitch correction */
  tune: number
  /** dB of attenuation (positive = quieter) */
  atten: number
  attack: number; release: number
  /** −1..1 */
  pan: number
  sr: number
}
export interface SfPreset { name: string; bank: number; program: number; zones: SfZone[] }
export interface SfFile { name: string; presets: SfPreset[]; samples: SfSampleRef[]; /** the 16-bit sample block */ pcm: Int16Array }

const str = (d: DataView, o: number, n: number) => {
  let s = ''
  for (let i = 0; i < n; i++) { const c = d.getUint8(o + i); if (!c) break; s += String.fromCharCode(c) }
  return s.trim()
}

interface Chunk { id: string; off: number; len: number }
function chunks(d: DataView, off: number, end: number): Chunk[] {
  const out: Chunk[] = []
  while (off + 8 <= end) {
    const id = str(d, off, 4), len = d.getUint32(off + 4, true)
    out.push({ id, off: off + 8, len })
    off += 8 + len + (len & 1)
  }
  return out
}

/** timecents → seconds */
const tc = (v: number) => Math.pow(2, v / 1200)

type Gens = Map<number, number>
const RANGE = new Set([43, 44])

/** Read a .sf2 file. Throws when it isn't one. */
export function parseSf2(buf: ArrayBuffer): SfFile {
  const d = new DataView(buf)
  if (str(d, 0, 4) !== 'RIFF' || str(d, 8, 4) !== 'sfbk') throw new Error('Not a SoundFont (.sf2) file')
  const top = chunks(d, 12, Math.min(buf.byteLength, 8 + d.getUint32(4, true)))
  const list = (kind: string) => { const c = top.find(x => x.id === 'LIST' && str(d, x.off, 4) === kind); return c ? chunks(d, c.off + 4, c.off + c.len) : [] }
  const info = list('INFO'), sdta = list('sdta'), pdta = list('pdta')
  const nameC = info.find(c => c.id === 'INAM')
  const name = nameC ? str(d, nameC.off, nameC.len) : 'SoundFont'
  const smpl = sdta.find(c => c.id === 'smpl')
  if (!smpl) throw new Error('This SoundFont has no samples')
  const pcm = new Int16Array(buf.slice(smpl.off, smpl.off + (smpl.len & ~1)))
  const get = (id: string) => { const c = pdta.find(x => x.id === id); if (!c) throw new Error(`SoundFont is missing ${id}`); return c }
  const rec = <T>(id: string, size: number, read: (o: number) => T): T[] => { const c = get(id); const n = Math.floor(c.len / size); return Array.from({ length: n }, (_, i) => read(c.off + i * size)) }
  const phdr = rec('phdr', 38, o => ({ name: str(d, o, 20), program: d.getUint16(o + 20, true), bank: d.getUint16(o + 22, true), bag: d.getUint16(o + 24, true) }))
  const pbag = rec('pbag', 4, o => d.getUint16(o, true))
  const pgen = rec('pgen', 4, o => ({ op: d.getUint16(o, true), lo: d.getUint8(o + 2), hi: d.getUint8(o + 3), v: d.getInt16(o + 2, true) }))
  const inst = rec('inst', 22, o => ({ name: str(d, o, 20), bag: d.getUint16(o + 20, true) }))
  const ibag = rec('ibag', 4, o => d.getUint16(o, true))
  const igen = rec('igen', 4, o => ({ op: d.getUint16(o, true), lo: d.getUint8(o + 2), hi: d.getUint8(o + 3), v: d.getInt16(o + 2, true) }))
  const shdr = rec('shdr', 46, o => ({
    name: str(d, o, 20), start: d.getUint32(o + 20, true), end: d.getUint32(o + 24, true), loopStart: d.getUint32(o + 28, true),
    loopEnd: d.getUint32(o + 32, true), sr: d.getUint32(o + 36, true), pitch: d.getUint8(o + 40), corr: d.getInt8(o + 41), type: d.getUint16(o + 44, true),
  }))
  const samples: SfSampleRef[] = shdr.slice(0, -1).map((s, idx) => ({ idx, start: s.start, end: s.end, loopStart: s.loopStart, loopEnd: s.loopEnd, sr: s.sr, name: s.name }))

  // generators of each bag: ranges packed as lo | hi << 8
  const bagGens = (bags: number[], gens: { op: number; lo: number; hi: number; v: number }[], b: number): Gens => {
    const m: Gens = new Map()
    for (let g = bags[b]; g < (bags[b + 1] ?? gens.length); g++) { const x = gens[g]; m.set(x.op, RANGE.has(x.op) ? x.lo | (x.hi << 8) : x.v) }
    return m
  }
  const zonesOf = (bags: number[], gens: { op: number; lo: number; hi: number; v: number }[], from: number, to: number, last: number) => {
    const zs: Gens[] = []
    let global: Gens | null = null
    for (let b = from; b < to; b++) {
      const g = bagGens(bags, gens, b)
      if (!g.has(last)) { if (b === from) global = g; continue }
      zs.push(g)
    }
    return { global, zs }
  }
  const rng = (g: Gens, op: number): [number, number] => { const v = g.get(op); return v === undefined ? [0, 127] : [v & 255, (v >> 8) & 255] }
  const val = (a: Gens | null, b: Gens | null, op: number, def = 0) => b?.get(op) ?? a?.get(op) ?? def

  const presets: SfPreset[] = []
  for (let p = 0; p < phdr.length - 1; p++) {
    const P = phdr[p]
    const { global: pg, zs: pzs } = zonesOf(pbag, pgen, P.bag, phdr[p + 1].bag, 41)
    const zones: SfZone[] = []
    for (const pz of pzs) {
      const ii = pz.get(41)!
      if (ii >= inst.length - 1) continue
      const [plo, phi] = rng(pz.has(43) ? pz : pg ?? pz, 43), [pvlo, pvhi] = rng(pz.has(44) ? pz : pg ?? pz, 44)
      const { global: ig, zs: izs } = zonesOf(ibag, igen, inst[ii].bag, inst[ii + 1].bag, 53)
      for (const iz of izs) {
        const si = iz.get(53)!
        const S = shdr[si]
        if (!S || si >= shdr.length - 1 || S.type & 0x8000) continue
        const [ilo, ihi] = rng(iz.has(43) ? iz : ig ?? iz, 43), [ivlo, ivhi] = rng(iz.has(44) ? iz : ig ?? iz, 44)
        const lo = Math.max(plo, ilo), hi = Math.min(phi, ihi), vlo = Math.max(pvlo, ivlo), vhi = Math.min(pvhi, ivhi)
        if (lo > hi || vlo > vhi) continue
        const off = (fine: number, coarse: number) => val(ig, iz, fine) + val(ig, iz, coarse) * 32768
        const start = S.start + off(0, 4), end = S.end + off(1, 12)
        const ls = S.loopStart + off(2, 45), le = S.loopEnd + off(3, 50)
        const mode = val(ig, iz, 54)
        const root = val(ig, iz, 58, -1)
        const add = (op: number, def = 0) => val(ig, iz, op, def) + (pz.get(op) ?? pg?.get(op) ?? 0)
        zones.push({
          lo, hi, vlo, vhi, sample: si, start, end,
          loop: (mode === 1 || mode === 3) && le > ls + 8 && ls >= start && le <= end,
          loopStart: ls - start, loopEnd: le - start,
          root: root >= 0 && root <= 127 ? root : S.pitch === 255 ? 60 : S.pitch,
          tune: add(51) * 100 + add(52) + S.corr,
          atten: Math.max(0, add(48)) / 10,
          attack: Math.min(4, tc(add(34, -12000))),
          release: Math.min(6, Math.max(0.03, tc(add(38, -12000)))),
          pan: Math.max(-1, Math.min(1, add(17) / 500)),
          sr: S.sr,
        })
      }
    }
    if (zones.length) presets.push({ name: P.name || `Preset ${P.program}`, bank: P.bank, program: P.program, zones })
  }
  presets.sort((a, b) => a.bank - b.bank || a.program - b.program)
  return { name, presets, samples, pcm }
}

/** Pure: the zone for a key (and velocity 0..127): the first that covers both, else the nearest key. */
export function zoneFor(zones: SfZone[], midi: number, vel = 100): SfZone | null {
  const exact = zones.find(z => midi >= z.lo && midi <= z.hi && vel >= z.vlo && vel <= z.vhi) ?? zones.find(z => midi >= z.lo && midi <= z.hi)
  if (exact) return exact
  let best: SfZone | null = null, bd = 1e9
  for (const z of zones) { const dd = midi < z.lo ? z.lo - midi : midi - z.hi; if (dd < bd) { bd = dd; best = z } }
  return best
}

/** Pure: the playback rate for a key on a zone (the sample's own rate is handled by its AudioBuffer). */
export const zoneRate = (z: SfZone, midi: number) => Math.pow(2, (midi - z.root) / 12 + z.tune / 1200)

/** Pure: which beat maker group a preset belongs in (General MIDI program numbers; bank 128 = drum kits). */
export function sfGroup(p: Pick<SfPreset, 'name' | 'bank' | 'program'>): 'Keys' | 'Guitars' | 'Bass' | 'Strings' | 'Voices' | 'Winds and brass' | 'Mallets and bells' | 'Synths' | 'Drums' {
  if (p.bank === 128) return 'Drums'
  const n = p.name.toLowerCase()
  if (/choir|voice|vox|aah|ooh/.test(n)) return 'Voices'
  if (/bass/.test(n) && !/bassoon/.test(n)) return 'Bass'
  if (/guitar|gtr/.test(n)) return 'Guitars'
  const g = p.program
  if (g < 8 || (g >= 16 && g < 24)) return 'Keys'
  if (g < 16) return 'Mallets and bells'
  if (g < 32) return 'Guitars'
  if (g < 40) return 'Bass'
  if (g >= 52 && g <= 54) return 'Voices'
  if (g < 56) return 'Strings'
  if (g < 80) return 'Winds and brass'
  if (g >= 112 && g < 120) return 'Mallets and bells'
  return 'Synths'
}
