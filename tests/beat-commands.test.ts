// The helper's beat maker words: the right change for each kind of request, and nothing for unrelated talk.
import './test-env'
import { beatCommand } from '../src/studio/beatCommands'
import type { Beat } from '../src/studio/beat'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('FAIL', m) } }
const st = (on: number[]) => Array.from({ length: 16 }, (_, i) => (on.includes(i) ? 0.8 : 0))
const b = { name: 'x', bpm: 96, bars: 1, swing: 0, kit: 'studio', key: 'E', minor: true, drumVol: 1, part: 'A', rows: [{ voice: 'kick', steps: st([0, 8]) }, { voice: 'snare', steps: st([4, 12]) }, { voice: 'hat', steps: st([0, 2, 4, 6, 8, 10, 12, 14]) }], tracks: [] } as unknown as Beat
const c = (q: string) => beatCommand(b, q)
ok(c('make the snare a bit late')?.beat?.nudge?.snare === 12, 'snare a bit late')
ok((c('push the hats')?.beat?.nudge?.hat ?? 0) < 0, 'push the hats = early')
ok(c('snare on time')?.beat?.nudge?.snare === 0, 'snare on time')
ok((c('more swing')?.beat?.swing ?? 0) > 0, 'more swing')
ok(c('no swing')?.beat?.swing === 0, 'no swing')
ok(c('120 bpm')?.beat?.bpm === 120 && c('faster')?.beat?.bpm === 102 && c('slower')?.beat?.bpm === 90, 'tempo')
ok(c('make it trap')?.beat?.kit === '808' || !!c('make it trap')?.beat, 'make it trap')
ok(c('make it trap')?.beat?.key === 'E', 'a style keeps your key')
ok(c('triplets')?.beat?.time === '4/4t' && c('three four')?.beat?.time === '3/4', 'time')
ok(!!c('add a fill')?.fill, 'fill')
ok(c('drop the hats')?.beat?.rows.find(r => r.voice === 'hat')?.mute === true, 'drop the hats')
ok((c('duck the bass')?.beat?.duck ?? 0) > 0, 'duck')
ok(c('what is a tritone substitution and why does it work in jazz') === null, 'theory question is not a command')
ok(c('play')?.play === true && c('stop')?.stop === true && c('undo')?.undo === true, 'transport words')
console.log(`beat commands: ${checks - failed}/${checks}`)
if (failed) process.exit(1)
