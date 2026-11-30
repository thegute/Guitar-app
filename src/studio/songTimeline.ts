// Song timeline (owner 2026-11-29, gap 7): put your scenes (Intro, Verse, Chorus …) in order, each played a number of
// times, with a move on it (fade in, filter build, fade out, a drop of silence before the next part). The transport swaps
// sections exactly on the loop line (queueAtLoop) and the moves ramp its song volume and filter (autoGain / autoFilt).
// Pure logic + the player; the window is SongTimeline.tsx.
import { audio } from '../audio/engine'
import { totalSteps, type Beat } from './beat'
import { applyLaneClipToBeat, type GrooveDeckState, type GrooveLaneId } from './groovebox'
import type { StudioTransport } from './transport'

export type Move = 'none' | 'fadein' | 'build' | 'fadeout' | 'drop'
export const MOVES: { id: Move; label: string; hint: string }[] = [
  { id: 'none', label: 'Just play', hint: 'No change.' },
  { id: 'fadein', label: 'Fade in', hint: 'Starts silent and comes up: a soft start.' },
  { id: 'build', label: 'Filter build', hint: 'Starts muffled and opens up to full brightness: the tension before a chorus or drop.' },
  { id: 'drop', label: 'Gap before the next part', hint: 'Everything stops for the last beat, so the next part hits harder.' },
  { id: 'fadeout', label: 'Fade out', hint: 'Goes down to silence: an ending.' },
]
export interface Section { scene: number; times: number; move: Move }
export interface Song { sections: Section[] }

const KEY = 'kg:songTimeline'
export function loadSong(): Song {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null') as Song | null; if (s && Array.isArray(s.sections)) return s } catch { /* fresh */ }
  return { sections: [{ scene: 0, times: 1, move: 'fadein' }, { scene: 1, times: 2, move: 'none' }, { scene: 2, times: 1, move: 'build' }, { scene: 3, times: 2, move: 'drop' }, { scene: 1, times: 2, move: 'none' }, { scene: 3, times: 2, move: 'none' }, { scene: 7, times: 1, move: 'fadeout' }] }
}
export function saveSong(s: Song) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private */ } }

const LANES: GrooveLaneId[] = ['drums', 'bass', 'chords', 'lead']
/** the beat a scene plays: the base beat with each lane's clip for that scene (an empty lane is silent) */
export function sceneBeat(base: Beat, deck: GrooveDeckState, scene: number): Beat {
  let b: Beat = { ...base, layers: [], parts: undefined, chain: undefined, chainOn: false }
  for (const lane of LANES) b = applyLaneClipToBeat(b, lane, deck.clips[lane][scene] ?? null, lane === 'drums' ? base.kit : deck.laneInst[lane], deck.tones[lane])
  return b
}
export const sceneHasSound = (deck: GrooveDeckState, scene: number) => LANES.some(l => !!deck.clips[l][scene])

/** the order sections play in: each section `times` loops */
export function playList(song: Song): { section: number; pass: number }[] {
  const out: { section: number; pass: number }[] = []
  song.sections.forEach((s, i) => { for (let k = 0; k < Math.max(1, s.times); k++) out.push({ section: i, pass: k }) })
  return out
}
/** how long the song is, seconds */
export function songSeconds(song: Song, base: Beat): number {
  const loop = (totalSteps(base) * 60) / base.bpm / 4
  return song.sections.reduce((a, s) => a + loop * Math.max(1, s.times), 0)
}

/** a section's move, set on the transport's song volume and filter from `t` over `dur` seconds */
export function applyMove(tr: StudioTransport, move: Move, t: number, dur: number, beatSec: number, first: boolean) {
  const g = tr.autoGain.gain, f = tr.autoFilt.frequency
  g.cancelScheduledValues(t); f.cancelScheduledValues(t)
  g.setValueAtTime(move === 'fadein' ? 0.0001 : 1, t)
  f.setValueAtTime(move === 'build' ? 350 : 20000, t)
  if (move === 'fadein') g.exponentialRampToValueAtTime(1, t + dur)
  if (move === 'fadeout') { g.setValueAtTime(1, t); g.linearRampToValueAtTime(0.0001, t + dur) }
  if (move === 'build') f.exponentialRampToValueAtTime(20000, t + dur)
  if (move === 'drop') { g.setValueAtTime(1, t + dur - beatSec); g.linearRampToValueAtTime(0.0001, t + dur - beatSec + 0.02) }
  void first
}
export function resetMoves(tr: StudioTransport) {
  const now = audio().currentTime
  tr.autoGain.gain.cancelScheduledValues(now); tr.autoFilt.frequency.cancelScheduledValues(now)
  tr.autoGain.gain.setTargetAtTime(1, now, 0.03); tr.autoFilt.frequency.setTargetAtTime(20000, now, 0.03)
}

/** Play the song: section after section on the loop line, each with its move. Returns stop(). */
export function playSong(tr: StudioTransport, song: Song, base: Beat, deck: GrooveDeckState, play: (countIn?: number) => void, stop: () => void, onNow: (i: number, pass: number) => void): () => void {
  const list = playList(song)
  if (!list.length) return () => {}
  let k = 0
  let stopped = false
  const loopSec = () => (totalSteps(tr.beat) * 60) / tr.beat.bpm / 4
  const beatSec = () => 60 / tr.beat.bpm
  const startSection = (idx: number, t: number) => {
    if (stopped) return
    const it = list[idx]
    const sec = song.sections[it.section]
    onNow(it.section, it.pass)
    if (it.pass === 0) applyMove(tr, sec.move, t, loopSec() * Math.max(1, sec.times), beatSec(), idx === 0)
    // queue what comes next
    const nx = idx + 1
    if (nx < list.length) {
      const next = song.sections[list[nx].section]
      tr.queueAtLoop(sceneBeat(base, deck, next.scene), tt => { k = nx; startSection(nx, tt) })
    } else {
      // the end: stop after this loop
      tr.queueAtLoop({ ...sceneBeat(base, deck, sec.scene), rows: [], tracks: [] }, () => { onNow(-1, 0); setTimeout(() => { if (!stopped) { stopped = true; resetMoves(tr); stop() } }, 50) })
    }
  }
  const first = sceneBeat(base, deck, song.sections[list[0].section].scene)
  if (tr.playing) stop()
  tr.setBeat(first)
  play(0)
  startSection(0, audio().currentTime + 0.05)
  return () => { stopped = true; tr.clearQueue(); resetMoves(tr); void k }
}
