// A tiny made-up SoundFont for tests: two sine samples (a "piano" at C4 and a "kick" at C2), a piano preset (bank 0,
// program 0) with a global zone and a key range, and a drum kit preset (bank 128) with the kick on note 36.
export function makeSf2(): Uint8Array {
  const sr = 22050
  const sine = (hz: number, n: number, decay: number) => Array.from({ length: n }, (_, i) => Math.round(Math.sin((2 * Math.PI * hz * i) / sr) * Math.exp(-i / decay) * 20000))
  const s1 = sine(261.63, 4410, 3000), s2 = sine(55, 4410, 1500)
  const pad = 46
  const pcm: number[] = [...s1, ...new Array(pad).fill(0), ...s2, ...new Array(pad).fill(0)]
  const bytes: number[] = []
  const u8 = (v: number) => bytes.push(v & 255)
  const u16 = (v: number) => { u8(v); u8(v >> 8) }
  const u32 = (v: number) => { u16(v & 0xffff); u16((v >>> 16) & 0xffff) }
  const s16 = (v: number) => u16(v < 0 ? v + 65536 : v)
  const name = (s: string, n: number) => { for (let i = 0; i < n; i++) u8(i < s.length ? s.charCodeAt(i) : 0) }
  // build each chunk body separately
  const chunk = (id: string, body: number[]) => { const out: number[] = []; for (const c of id) out.push(c.charCodeAt(0)); const l = body.length; out.push(l & 255, (l >> 8) & 255, (l >> 16) & 255, (l >> 24) & 255, ...body); if (l & 1) out.push(0); return out }
  const take = (fn: () => void) => { const start = bytes.length; fn(); return bytes.splice(start) }
  const list = (kind: string, subs: number[][]) => chunk('LIST', [...[...kind].map(c => c.charCodeAt(0)), ...subs.flat()])
  const info = list('INFO', [chunk('ifil', take(() => { u16(2); u16(1) })), chunk('INAM', take(() => name('Test Font', 10)))])
  const sdta = list('sdta', [chunk('smpl', take(() => pcm.forEach(s16)))])
  const phdr = take(() => {
    name('Test Piano', 20); u16(0); u16(0); u16(0); u32(0); u32(0); u32(0)
    name('Test Kit', 20); u16(0); u16(128); u16(2); u32(0); u32(0); u32(0)
    name('EOP', 20); u16(0); u16(0); u16(3); u32(0); u32(0); u32(0)
  })
  // preset bags: piano = [global (attenuation), zone -> inst 0]; kit = [zone -> inst 1]
  const pbag = take(() => { u16(0); u16(0); u16(1); u16(0); u16(2); u16(0); u16(3); u16(0) })
  const pmod = take(() => { for (let i = 0; i < 10; i++) u8(0) })
  const pgen = take(() => { u16(48); s16(30); u16(41); u16(0); u16(41); u16(1); u16(0); u16(0) })
  const inst = take(() => { name('PianoInst', 20); u16(0); name('KitInst', 20); u16(2); name('EOI', 20); u16(3) })
  // inst bags: piano = [global (release), zone keys 0..127 sample 0 root 60 loop]; kit = [zone key 36 sample 1]
  const ibag = take(() => { u16(0); u16(0); u16(1); u16(0); u16(4); u16(0); u16(6); u16(0) })
  const imod = take(() => { for (let i = 0; i < 10; i++) u8(0) })
  const igen = take(() => {
    u16(38); s16(-1200) // release 0.5 s (global)
    u16(43); u8(0); u8(127); u16(54); s16(1); u16(53); u16(0) // piano zone: keys, loop, sample 0
    u16(43); u8(36); u8(36); u16(53); u16(1) // kit zone: note 36, sample 1
    u16(0); u16(0)
  })
  const a1 = 0, e1 = s1.length, a2 = s1.length + pad, e2 = a2 + s2.length
  const shdr = take(() => {
    name('piano C4', 20); u32(a1); u32(e1); u32(a1 + 1000); u32(a1 + 3000); u32(sr); u8(60); u8(0); u16(0); u16(1)
    name('kick', 20); u32(a2); u32(e2); u32(a2); u32(e2 - 1); u32(sr); u8(36); u8(0); u16(0); u16(1)
    name('EOS', 20); u32(0); u32(0); u32(0); u32(0); u32(0); u8(0); u8(0); u16(0); u16(0)
  })
  const pdta = list('pdta', [chunk('phdr', phdr), chunk('pbag', pbag), chunk('pmod', pmod), chunk('pgen', pgen), chunk('inst', inst), chunk('ibag', ibag), chunk('imod', imod), chunk('igen', igen), chunk('shdr', shdr)])
  const body = [...'sfbk'].map(c => c.charCodeAt(0)).concat(info, sdta, pdta)
  return new Uint8Array(chunk('RIFF', body))
}
