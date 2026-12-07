// SoundFont instruments in KGuitar (from Liquid Looper, 2026-12-07): the presets you keep from a .sf2 file become beat
// maker instruments (`sf:<id>`, played on the keyboard, the piano roll and note / chord pads); a drum kit preset goes onto
// your pads. Only the samples of the presets you keep are saved (IndexedDB kg-sf), so a big SoundFont doesn't fill the phone.
import { audio } from '../audio/engine'
import type { Handle } from '../audio/pluck'
import { sfGroup, zoneFor, zoneRate, type SfFile, type SfPreset, type SfZone } from './sf2'

export interface SfListed { id: string; name: string; group: Exclude<ReturnType<typeof sfGroup>, 'Drums'> }
interface StoredZone extends SfZone { key: string }
interface StoredInst { id: string; name: string; group: SfListed['group']; zones: StoredZone[] }
interface StoredSample { key: string; sr: number; pcm: Int16Array }

const LIST = 'kg:sfInstrs'
const DB = 'kg-sf'
function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => { r.result.createObjectStore('insts', { keyPath: 'id' }); r.result.createObjectStore('samples', { keyPath: 'key' }) }
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
async function put(store: 'insts' | 'samples', v: unknown) {
  const d = await db()
  await new Promise<void>((res, rej) => { const t = d.transaction(store, 'readwrite'); t.objectStore(store).put(v); t.oncomplete = () => res(); t.onerror = () => rej(t.error) })
}
async function get<T>(store: 'insts' | 'samples', key: string): Promise<T | undefined> {
  const d = await db()
  return new Promise((res, rej) => { const r = d.transaction(store).objectStore(store).get(key); r.onsuccess = () => res(r.result as T | undefined); r.onerror = () => rej(r.error) })
}
async function del(store: 'insts' | 'samples', key: string) {
  const d = await db()
  await new Promise<void>((res, rej) => { const t = d.transaction(store, 'readwrite'); t.objectStore(store).delete(key); t.oncomplete = () => res(); t.onerror = () => rej(t.error) })
}

/** The SoundFont instruments you kept (for the instrument lists, read without waiting). */
export function sfInstrs(): SfListed[] {
  try { const v = JSON.parse(localStorage.getItem(LIST) ?? '[]') as SfListed[]; return Array.isArray(v) ? v : [] } catch { return [] }
}
function setList(l: SfListed[]) { try { localStorage.setItem(LIST, JSON.stringify(l)) } catch { /* private */ } }

/** A short tag for a file, so two SoundFonts' samples never mix. */
export function fileTag(f: SfFile, fileName: string): string {
  let h = 5381
  for (const c of `${fileName}|${f.name}|${f.pcm.length}`) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0
  return h.toString(36)
}

/** Keep one preset as an instrument. */
export async function keepPreset(f: SfFile, p: SfPreset, tag: string): Promise<SfListed> {
  const id = `sf:${tag}-${p.bank}-${p.program}`
  const group = sfGroup(p) as SfListed['group']
  const zones: StoredZone[] = []
  const saved = new Set<string>()
  for (const z of p.zones) {
    const key = `${tag}:${z.sample}:${z.start}:${z.end}`
    if (!saved.has(key)) {
      saved.add(key)
      const a = Math.max(0, Math.min(f.pcm.length, z.start)), b = Math.max(a, Math.min(f.pcm.length, z.end))
      await put('samples', { key, sr: z.sr, pcm: f.pcm.slice(a, b) } as StoredSample)
    }
    zones.push({ ...z, key })
  }
  await put('insts', { id, name: p.name, group, zones } as StoredInst)
  const listed: SfListed = { id, name: `${p.name} (SoundFont)`, group }
  setList([...sfInstrs().filter(x => x.id !== id), listed].sort((a, b) => a.name.localeCompare(b.name)))
  return listed
}

/** Forget a kept instrument (its samples too). */
export async function dropSfInstr(id: string) {
  const rec = await get<StoredInst>('insts', id)
  if (rec) for (const k of new Set(rec.zones.map(z => z.key))) { try { await del('samples', k) } catch { /* gone */ } }
  try { await del('insts', id) } catch { /* gone */ }
  setList(sfInstrs().filter(x => x.id !== id))
  loaded.delete(id)
}

// ---- playing
const loaded = new Map<string, { zones: StoredZone[]; bufs: Map<string, AudioBuffer> }>()
const loading = new Map<string, Promise<void>>()

function toBuffer(ctx: BaseAudioContext, s: StoredSample): AudioBuffer {
  const b = ctx.createBuffer(1, Math.max(1, s.pcm.length), s.sr)
  const ch = b.getChannelData(0)
  for (let i = 0; i < s.pcm.length; i++) ch[i] = s.pcm[i] / 32768
  return b
}

/** Load a kept instrument's samples (once). */
export function loadSf(id: string): Promise<void> {
  if (loaded.has(id)) return Promise.resolve()
  let p = loading.get(id)
  if (!p) {
    p = (async () => {
      const rec = await get<StoredInst>('insts', id)
      if (!rec) return
      const ctx = audio(), bufs = new Map<string, AudioBuffer>()
      for (const k of new Set(rec.zones.map(z => z.key))) { const s = await get<StoredSample>('samples', k); if (s) bufs.set(k, toBuffer(ctx, s)) }
      loaded.set(id, { zones: rec.zones, bufs })
    })().finally(() => loading.delete(id))
    loading.set(id, p)
  }
  return p
}

/** One voice of a zone into `dest` (works in an OfflineAudioContext too, for rendering a drum onto a pad). */
export function sfVoice(ctx: BaseAudioContext, z: SfZone, buf: AudioBuffer, midi: number, when: number, vel: number, dest: AudioNode): Handle {
  const t = Math.max(when, ctx.currentTime)
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.playbackRate.value = zoneRate(z, midi)
  if (z.loop) { src.loop = true; src.loopStart = z.loopStart / z.sr; src.loopEnd = z.loopEnd / z.sr }
  const g = ctx.createGain()
  const level = vel * Math.pow(10, -z.atten / 20)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(level, t + Math.max(0.003, z.attack))
  let out: AudioNode = g
  if (z.pan) { const pn = ctx.createStereoPanner(); pn.pan.value = z.pan; g.connect(pn); out = pn }
  src.connect(g)
  out.connect(dest)
  src.start(t)
  if (!z.loop) src.stop(t + buf.duration / src.playbackRate.value + 0.05)
  let stopped = false
  return {
    stop(at?: number) {
      if (stopped) return
      stopped = true
      const s = Math.max(at ?? ctx.currentTime, t)
      g.gain.cancelScheduledValues(s)
      g.gain.setValueAtTime(g.gain.value || level, s)
      g.gain.setTargetAtTime(0, s, z.release / 4)
      try { src.stop(s + z.release + 0.1) } catch { /* already stopped */ }
    },
  }
}

/** Play a note on a kept SoundFont instrument (silent until it's loaded; it starts loading). */
export function playSf(id: string, midi: number, when: number, vel: number, dest: AudioNode): Handle {
  const inst = loaded.get(id)
  if (!inst) { void loadSf(id); return { stop() {} } }
  const z = zoneFor(inst.zones, midi, Math.round(vel * 127))
  const buf = z && inst.bufs.get((z as StoredZone).key)
  if (!z || !buf) return { stop() {} }
  return sfVoice(audio(), z, buf, midi, when, vel, dest)
}
