// Your saved songs: the tab, its YouTube link and your chord edits. Stored on the device (IndexedDB).
import type { Song } from './model'
import type { InstrumentId } from '../instrument'

export interface SongDoc {
  id: string
  title: string
  artist?: string
  source: 'gp' | 'text' | 'chords' | 'example' | 'lesson' | 'jam' | 'songbook'
  /** how it came in, when that matters for the Library's filters: scanned by the Riff Scanner (video, picture, sound), worked out
   *  from a recording (Find the chords / Notes from a recording), or read from one of his PDF books */
  origin?: 'scan' | 'recording' | 'book'
  /** which bank the song lives in: the instrument mode it was added in */
  inst?: InstrumentId
  song: Song
  youtube?: string
  /** your chord edits, by bar index ('' = no chord) */
  chords?: Record<number, string>
  /** key you picked instead of the detected one */
  key?: { root: string; minor: boolean }
  track?: number
  /** where you left off */
  cursor?: number
  /** a YouTube video lined up with the tab: video time of bar 1 and the recording's tempo */
  ytSync?: { offset: number; bpm: number }
  /** bars to practise over and over (inclusive) */
  loop?: { from: number; to: number }
  /** play it re-fingered for your hand ("Make it easier"); the tab as written stays saved */
  easier?: boolean
  /** play it in the tuning you're in instead of retuning */
  adapt?: boolean
  /** play it without its capo */
  noCapo?: boolean
  /** chord sheets: extra capo frets with easier shapes (Smart capo) */
  smartCapo?: number
  /** song transposition in semitones (-11..+11) applied in Play */
  transpose?: number
  /** explicit capo override (0..11) synced in Play */
  capo?: number
  /** keep Capo N synced with key transposition so fret shapes stay familiar */
  capoSync?: boolean
  /** a coach's micro-drill: the song (and bar) it was cut from, to go back to */
  drillOf?: { id: string; title: string; bar: number }
  /** your own choices, by "track:flat step:string": a finger, or the note moved to another string */
  hand?: Record<string, { finger?: number; string?: number; fret?: number }>
  /** metadata for tabs created in Create (style, difficulty, chord layer, progression) for Level-Up & Remix */
  createMeta?: {
    style: string
    difficulty: 'beginner' | 'regular'
    chordLayer: boolean
    part: 'melody' | 'lead' | 'riff'
    seed: number
    tonic?: string
    mode?: string
    chords?: string[]
  }
  updated: number
}

const DB = 'kguitar'
const STORE = 'songs'
let dbp: Promise<IDBDatabase> | null = null
const memory = new Map<string, SongDoc>() // fallback when IndexedDB is unavailable

function db(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      try {
        const r = indexedDB.open(DB, 1)
        r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' })
        r.onsuccess = () => res(r.result)
        r.onerror = () => rej(r.error)
      } catch (e) {
        rej(e)
      }
    })
  }
  return dbp
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db()
  return new Promise((res, rej) => {
    const r = fn(d.transaction(STORE, mode).objectStore(STORE))
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}

/**
 * The instrument a song belongs to. Songs remember the mode they were added in; older songs (from before
 * the banks were split) are sorted by their strings: six = guitar, four tuned to A on top = tenor ukulele,
 * four tuned to E on top = baritone ukulele.
 */
export function docInstrument(doc: SongDoc): InstrumentId {
  if (doc.inst) return doc.inst
  const tracks = doc.song.tracks
  const pick = tracks[doc.track ?? 0] ?? tracks[0]
  if (!pick || pick.tuning.length >= 5) return 'guitar'
  if (pick.tuning.length === 4) {
    const top = Math.max(...pick.tuning)
    if (top % 12 === 9) return 'tenor'
    if (top % 12 === 4) return 'baritone'
  }
  return 'guitar'
}

/** Saved songs, newest first. Pass an instrument to get only that instrument's bank. */
export async function listSongs(inst?: InstrumentId): Promise<SongDoc[]> {
  let all: SongDoc[]
  try {
    all = await tx<SongDoc[]>('readonly', s => s.getAll())
  } catch {
    all = [...memory.values()]
  }
  return all.filter(d => !inst || docInstrument(d) === inst).sort((a, b) => b.updated - a.updated)
}
/** A built-in tab (example, songbook part) made fresh so fixes in a new build reach it, keeping what you added to
 *  your saved copy: video link and sync, chord edits, key, loop, track and where you left off. Saves and returns it. */
export async function refreshBuiltIn(fresh: SongDoc): Promise<SongDoc> {
  const old = await getSong(fresh.id)
  const doc: SongDoc = old
    ? { ...fresh, youtube: old.youtube, ytSync: old.ytSync, chords: old.chords, key: old.key, loop: old.loop, track: old.track, cursor: old.cursor, easier: old.easier, hand: old.hand, adapt: old.adapt, noCapo: old.noCapo, smartCapo: old.smartCapo, transpose: old.transpose, capo: old.capo, capoSync: old.capoSync,
        // a tempo or time signature you set (tapped, asked, typed) stays; the built-in one otherwise
        ...(old.song.tempoFrom && old.song.tempoFrom !== 'file' && old.song.tempoFrom !== 'guess' ? { song: { ...fresh.song, tempo: old.song.tempo, tempoFrom: old.song.tempoFrom, timeSig: old.song.timeSig ?? fresh.song.timeSig, meter: old.song.meter ?? fresh.song.meter, fileTempo: fresh.song.tempo } } : {}) }
    : fresh
  await saveSong(doc)
  return doc
}

export async function getSong(id: string): Promise<SongDoc | undefined> {
  try {
    return await tx<SongDoc | undefined>('readonly', s => s.get(id))
  } catch {
    return memory.get(id)
  }
}
export async function saveSong(doc: SongDoc): Promise<void> {
  memory.set(doc.id, doc)
  try {
    await tx('readwrite', s => s.put(doc))
  } catch {
    /* kept in memory for this session */
  }
}
export async function deleteSong(id: string): Promise<void> {
  memory.delete(id)
  try {
    await tx('readwrite', s => s.delete(id))
  } catch {
    /* nothing stored */
  }
}

export function newId() {
  return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

/** Accepts youtube.com/watch?v=, youtu.be/, /shorts/, /embed/, /live/ links or a bare video id. */
export function youtubeId(url: string): string | null {
  const u = url.trim()
  if (/^[\w-]{11}$/.test(u)) return u
  const m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/.exec(u)
  return m ? m[1] : null
}
/** Start time from ?t=1m30s or &t=90 */
export function youtubeStart(url: string): number {
  const m = /[?&#](?:t|start)=([\dhms]+)/.exec(url)
  if (!m) return 0
  const v = m[1]
  if (/^\d+$/.test(v)) return parseInt(v, 10)
  const h = /(\d+)h/.exec(v), mi = /(\d+)m/.exec(v), s = /(\d+)s/.exec(v)
  return (h ? +h[1] * 3600 : 0) + (mi ? +mi[1] * 60 : 0) + (s ? +s[1] : 0)
}
