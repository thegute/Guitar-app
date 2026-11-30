// Song timeline: the play list, the length, scene beats from the deck's clips, the default song
import './test-env'
import { loadSong, playList, sceneBeat, sceneHasSound, songSeconds } from '../src/studio/songTimeline'
import type { Beat } from '../src/studio/beat'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('FAIL', m) } }
const song = loadSong()
ok(song.sections.length >= 5, 'a default song to start from')
const pl = playList({ sections: [{ scene: 0, times: 1, move: 'none' }, { scene: 1, times: 2, move: 'build' }] })
ok(pl.length === 3 && pl[1].section === 1 && pl[2].pass === 1, 'play list counts the times round')
const base = { name: 'b', bpm: 120, bars: 1, swing: 0, kit: 'studio', key: 'A', minor: true, drumVol: 1, rows: [], tracks: [], part: 'A' } as unknown as Beat
ok(Math.abs(songSeconds({ sections: [{ scene: 0, times: 2, move: 'none' }] }, base) - 4) < 1e-6, '2 loops of 1 bar at 120 = 4 s')
const empty = () => Array(8).fill(null)
const deck = { scale: 'minor', activeLane: 'drums', activeScene: 0, playingClip: { drums: 0, bass: -1, chords: -1, lead: -1 }, laneInst: { bass: 'bass', chords: 'grand', lead: 'synth' }, tones: { drums: { space: 0 }, bass: { space: 0 }, chords: { space: 0 }, lead: { space: 0 } },
  clips: { drums: [{ id: 'd', name: 'x', rows: [{ voice: 'kick', steps: [0.8, 0, 0, 0, 0.8, 0, 0, 0, 0.8, 0, 0, 0, 0.8, 0, 0, 0] }] }, ...empty().slice(1)], bass: [null, { id: 'b', name: 'y', notes: [{ s: 0, l: 4, m: 33, v: 0.9 }], inst: 'bass' }, ...empty().slice(2)], chords: empty(), lead: empty() } } as never
ok(sceneHasSound(deck, 0) && sceneHasSound(deck, 1) && !sceneHasSound(deck, 2), 'which scenes have sound')
const b0 = sceneBeat(base, deck, 0), b1 = sceneBeat(base, deck, 1)
ok(b0.rows.length === 1 && b0.tracks.length === 0, 'scene 0 = the kick only')
ok(b1.rows.length === 0 && b1.tracks.some(t => t.notes.length === 1), 'scene 1 = the bass only (no drums carried over)')
console.log(`song timeline: ${checks - failed}/${checks}`)
if (failed) process.exit(1)
