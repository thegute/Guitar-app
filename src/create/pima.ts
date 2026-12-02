// Right-hand p-i-m-a fingerstyle cues and left-hand playability assessment (wired into hand/engine.ts).
import { flatten, type Song, type SongNote, type SongTrack } from '../tabs/model'
import { handGroups } from '../play/handShape'

export type PimaFinger = 'p' | 'i' | 'm' | 'a'

/** Assign right-hand p-i-m-a plucking cues to every note in a fingerstyle track (mutates notes in place & returns track). */
export function assignPima(track: SongTrack): SongTrack {
  const nStr = track.tuning.length
  let lastTrebleStr = -1
  let lastTrebleFinger: PimaFinger = 'm'
  for (const bar of track.bars) {
    for (const step of bar.steps) {
      if (!step.notes.length) continue
      const sorted = [...step.notes].sort((a, b) => a.string - b.string)
      if (sorted.length === 1) {
        const n = sorted[0]
        const base = defaultFinger(n.string, nStr)
        if (base === 'p') {
          n.pima = 'p'
        } else if (n.string === lastTrebleStr && step.dur <= 0.6) {
          // Alternate i <-> m (or m <-> a on high e) on repeated treble notes
          if (n.string === nStr - 1) n.pima = lastTrebleFinger === 'a' ? 'm' : 'a'
          else n.pima = lastTrebleFinger === 'i' ? 'm' : 'i'
          lastTrebleFinger = n.pima
        } else {
          n.pima = base
          lastTrebleStr = n.string
          lastTrebleFinger = base
        }
      } else {
        // Simultaneous notes (pinches & chords): lowest bass string gets p, upper notes get i, m, a in order
        const trebleFingers: PimaFinger[] = ['i', 'm', 'a']
        let ti = 0
        for (let idx = 0; idx < sorted.length; idx++) {
          const n = sorted[idx]
          if (idx === 0 && n.string <= Math.max(2, nStr - 4)) {
            n.pima = 'p'
          } else {
            const def = defaultFinger(n.string, nStr)
            if (def !== 'p' && !sorted.slice(0, idx).some(x => x.pima === def)) {
              n.pima = def
              ti = Math.max(ti, trebleFingers.indexOf(def) + 1)
            } else {
              n.pima = trebleFingers[Math.min(ti++, trebleFingers.length - 1)]
            }
          }
        }
        const top = sorted[sorted.length - 1]
        if (top.pima && top.pima !== 'p') { lastTrebleStr = top.string; lastTrebleFinger = top.pima }
      }
    }
  }
  return track
}

function defaultFinger(s: number, nStr: number): PimaFinger {
  if (nStr <= 4) {
    // 4-string instrument (ukulele/bass)
    return s === 0 ? 'p' : s === 1 ? 'i' : s === 2 ? 'm' : 'a'
  }
  // 6-string guitar: 0=E, 1=A, 2=D -> p; 3=G -> i; 4=B -> m; 5=e -> a
  if (s <= nStr - 4) return 'p'
  if (s === nStr - 3) return 'i'
  if (s === nStr - 2) return 'm'
  return 'a'
}

/** Label for a single step's right-hand pluck (e.g. "p+a", "p", "i"). */
export function stepPimaLabel(notes: SongNote[]): string {
  const fs = [...notes].sort((a, b) => a.string - b.string).map(n => n.pima).filter((x): x is PimaFinger => !!x)
  return fs.join('+')
}

export interface PlayabilitySummary {
  maxStretch: number
  minFret: number
  maxFret: number
  shifts: number
  openPct: number
  positionLabel: string
  comfortable: boolean
  beginnerFriendly: boolean
  /** human-readable badge string */
  badge: string
}

/** Assess left-hand playability using the real hand engine (handShape.ts / hand/engine.ts). */
export function assessPlayability(song: Song, instId = 'guitar'): PlayabilitySummary {
  const track = song.tracks[0]
  if (!track) {
    return { maxStretch: 0, minFret: 0, maxFret: 0, shifts: 0, openPct: 100, positionLabel: 'Open position', comfortable: true, beginnerFriendly: true, badge: 'Open position' }
  }
  const flats = flatten(track)
  let maxStretch = 0, minFret = 99, maxFret = 0, totalNotes = 0, openNotes = 0
  for (const f of flats) {
    const fretted = f.step.notes.filter(n => n.fret > 0).map(n => n.fret)
    totalNotes += f.step.notes.length
    openNotes += f.step.notes.filter(n => n.fret === 0).length
    if (fretted.length) {
      const lo = Math.min(...fretted), hi = Math.max(...fretted)
      maxStretch = Math.max(maxStretch, hi - lo)
      minFret = Math.min(minFret, lo)
      maxFret = Math.max(maxFret, hi)
    }
  }
  if (minFret === 99) minFret = 0
  const groups = handGroups(flats, { inst: instId })
  const shifts = Math.max(0, groups.length - 1)
  const openPct = totalNotes ? Math.round((openNotes / totalNotes) * 100) : 100
  const positionLabel = maxFret <= 4 ? 'Open position' : maxFret <= 7 ? `Frets ${minFret || 1}–${maxFret}` : `Up the neck (to fret ${maxFret})`
  const comfortable = maxStretch <= 4
  const beginnerFriendly = maxStretch <= 3 && maxFret <= 5
  const stretchText = maxStretch === 0 ? 'No stretch' : `Max stretch ${maxStretch} fret${maxStretch === 1 ? '' : 's'}`
  const shiftText = shifts === 0 ? '1 hand position' : `${shifts} shift${shifts === 1 ? '' : 's'}`
  const badge = `${positionLabel} · ${stretchText} · ${shiftText}`
  return { maxStretch, minFret, maxFret, shifts, openPct, positionLabel, comfortable, beginnerFriendly, badge }
}
