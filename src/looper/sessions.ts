// "My Loops" session library: save, list, load, delete, and export multi-track loop sessions (including all 4 tracks,
// audio takes, Part A & B, per-track FX, volumes, detected key/style, and the matching Beat Maker beat) in IndexedDB.
import type { Beat } from '../studio/beat'
import type { StoredTake } from './store'
import { encodeWav } from '../audio/tap'
import { shareFiles } from '../audio/shareFiles'

export interface SavedLoopSessionMeta {
  id: string
  name: string
  bpm: number
  keyLabel?: string
  style?: string
  tracksCount: number
  updated: number
}

export interface SavedLoopSession extends SavedLoopSessionMeta {
  session: unknown
  beat: Beat
  takes: StoredTake[]
}

const DB = 'kg-looper-sessions'
const STORE = 'sessions'

function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }) }
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db()
  return new Promise((res, rej) => {
    const r = fn(d.transaction(STORE, mode).objectStore(STORE))
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}

export async function saveLoopSession(item: SavedLoopSession): Promise<void> {
  await tx('readwrite', s => s.put(item))
}

export async function getLoopSession(id: string): Promise<SavedLoopSession | undefined> {
  try {
    return await tx<SavedLoopSession | undefined>('readonly', s => s.get(id) as IDBRequest<SavedLoopSession | undefined>)
  } catch {
    return undefined
  }
}

export async function deleteLoopSession(id: string): Promise<void> {
  try { await tx('readwrite', s => s.delete(id)) } catch { /* noop */ }
}

export async function listLoopSessions(): Promise<SavedLoopSessionMeta[]> {
  try {
    const all = (await tx<SavedLoopSession[]>('readonly', s => s.getAll() as IDBRequest<SavedLoopSession[]>)) ?? []
    return all
      .map(({ id, name, bpm, keyLabel, style, tracksCount, updated }) => ({ id, name, bpm, keyLabel, style, tracksCount, updated }))
      .sort((a, b) => b.updated - a.updated)
  } catch {
    return []
  }
}

/** Download or share an AudioBuffer as a clean WAV file (for "Export WAV Mix"). */
export async function exportWavBlob(buf: AudioBuffer, filename: string): Promise<string> {
  const chs = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c))
  const blob = encodeWav(chs, buf.sampleRate)
  const safe = `${filename.replace(/[^a-z0-9\-_ ]+/gi, '').trim() || 'KGuitar-Loop'}.wav`
  // the phone's share sheet on Android (a download link does nothing in the app), a download in a browser
  if (typeof document !== 'undefined') await shareFiles([{ name: safe, blob }], 'Save your loop')
  return `Exported ${safe} (${Math.round(blob.size / 1024)} KB).`
}

/** Several loops as their own WAV files (stems), shared together. */
export async function exportWavFiles(files: { name: string; buf: AudioBuffer }[]): Promise<string> {
  const out = files.map(f => {
    const chs = Array.from({ length: f.buf.numberOfChannels }, (_, c) => f.buf.getChannelData(c))
    return { name: `${f.name.replace(/[^a-z0-9\-_ ]+/gi, '').trim() || 'KGuitar-Loop'}.wav`, blob: encodeWav(chs, f.buf.sampleRate) }
  })
  if (typeof document !== 'undefined') await shareFiles(out, 'Save your loops')
  return `Exported ${out.length} track${out.length === 1 ? '' : 's'} as separate WAV files (${Math.round(out.reduce((a, f) => a + f.blob.size, 0) / 1024)} KB).`
}
