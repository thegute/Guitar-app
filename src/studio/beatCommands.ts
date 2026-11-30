// What you can say or type to the helper while the beat maker is open (no AI needed; owner 2026-11-29 idea 7):
// "make the snare a bit late", "snare on time", "push the hats", "more swing" / "less swing" / "no swing", "faster",
// "slower", "120 bpm", "add a fill", "make it trap" (or rock, house, boom bap, reggae, funk, lo-fi, metal, country…),
// "duck the bass", "triplets", "three four", "play", "stop", "undo". Pure: returns the new beat and what to say.
import { STARTERS, TIMES, setTime, type Beat } from './beat'

const VOICES: [RegExp, string][] = [[/\b(snare|snares)\b/, 'snare'], [/\b(kick|kicks|bass drum)\b/, 'kick'], [/\b(hat|hats|hi-?hats?)\b/, 'hat'], [/\b(clap|claps)\b/, 'clap'], [/\b(rim|rims)\b/, 'rim'], [/\b(ride)\b/, 'ride']]
const STYLE: [RegExp, string][] = [[/trap/, 'trap'], [/boom ?bap|hip ?hop/, 'boombap'], [/\bpop\b/, 'pop'], [/house|edm|dance|techno/, 'edm'], [/\brock\b/, 'rock'], [/metal|djent/, 'progmetal'], [/country|bluegrass/, 'country'], [/hawai|slack key/, 'hawaiian'], [/reggae|dub|ska/, 'reggaerock'], [/funk/, 'funkpop'], [/ballad/, 'popballad'], [/acoustic|folk/, 'acoustic'], [/math/, 'mathrock'], [/lo-?fi|chill/, 'lofi']]

export interface BeatCmd { beat?: Beat; say: string; play?: boolean; stop?: boolean; undo?: boolean; fill?: boolean }

export function beatCommand(b: Beat, raw: string): BeatCmd | null {
  const q = raw.toLowerCase().replace(/[.!?,]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!q || q.split(' ').length > 12) return null
  if (/^(play|play it|start|go)$/.test(q)) return { say: 'Playing.', play: true }
  if (/^(stop|stop it)$/.test(q)) return { say: 'Stopped.', stop: true }
  if (/^undo( that)?$/.test(q)) return { say: 'Undone.', undo: true }
  // tempo
  const bpm = /\b(\d{2,3})\s*(bpm|beats)\b/.exec(q)
  if (bpm) { const v = Math.max(40, Math.min(220, Number(bpm[1]))); return { beat: { ...b, bpm: v }, say: `Tempo ${v}.` } }
  if (/\b(faster|speed (it )?up|quicker)\b/.test(q)) return { beat: { ...b, bpm: Math.min(220, b.bpm + 6) }, say: `Faster: ${Math.min(220, b.bpm + 6)}.` }
  if (/\b(slower|slow (it )?down)\b/.test(q)) return { beat: { ...b, bpm: Math.max(40, b.bpm - 6) }, say: `Slower: ${Math.max(40, b.bpm - 6)}.` }
  // swing
  if (/\b(no swing|straight(en)?( it)?|swing off)\b/.test(q)) return { beat: { ...b, swing: 0 }, say: 'Straight: no swing.' }
  if (/\b(more swing|swing (it )?more|swing it|add swing|more shuffle)\b/.test(q)) { const v = Math.min(0.33, (b.swing ?? 0) + 0.08); return { beat: { ...b, swing: v }, say: `Swing ${Math.round((v / 0.33) * 100)}.` } }
  if (/\b(less swing|swing less)\b/.test(q)) { const v = Math.max(0, (b.swing ?? 0) - 0.08); return { beat: { ...b, swing: v }, say: `Swing ${Math.round((v / 0.33) * 100)}.` } }
  // push / pull
  const voice = VOICES.find(([re]) => re.test(q))?.[1]
  if (voice && /\b(late|lazy|laid back|behind|drag|pull)\b/.test(q)) { const ms = /\bbit|little|touch\b/.test(q) ? 12 : 20; return { beat: { ...b, nudge: { ...(b.nudge ?? {}), [voice]: ms } }, say: `The ${voice} is ${ms} ms late now: laid back. Say "${voice} on time" to undo it.` } }
  if (voice && /\b(early|ahead|push|rush)\b/.test(q)) { const ms = /\bbit|little|touch\b/.test(q) ? -8 : -15; return { beat: { ...b, nudge: { ...(b.nudge ?? {}), [voice]: ms } }, say: `The ${voice} is ${-ms} ms early now: urgent.` } }
  if (voice && /\bon time|on the grid|back\b/.test(q)) return { beat: { ...b, nudge: { ...(b.nudge ?? {}), [voice]: 0 } }, say: `The ${voice} is back on the grid.` }
  if (voice && /\b(louder|up)\b/.test(q)) { const v = Math.min(2, (b.voiceVol?.[voice] ?? 1) + 0.2); return { beat: { ...b, voiceVol: { ...(b.voiceVol ?? {}), [voice]: v } }, say: `${voice} louder.` } }
  if (voice && /\b(quieter|softer|down)\b/.test(q)) { const v = Math.max(0, (b.voiceVol?.[voice] ?? 1) - 0.2); return { beat: { ...b, voiceVol: { ...(b.voiceVol ?? {}), [voice]: v } }, say: `${voice} quieter.` } }
  if (voice && /\b(drop|remove|take out|mute|no)\b/.test(q)) return { beat: { ...b, rows: b.rows.map(r => (r.voice === voice ? { ...r, mute: true } : r)) }, say: `${voice} muted. Say "bring back the ${voice}" for it.` }
  if (voice && /\b(bring back|unmute)\b/.test(q)) return { beat: { ...b, rows: b.rows.map(r => (r.voice === voice ? { ...r, mute: false } : r)) }, say: `${voice} is back.` }
  // ducking, time
  if (/\b(duck|sidechain|pump)\b/.test(q)) return { beat: { ...b, duck: /\b(off|no)\b/.test(q) ? 0 : 0.4 }, say: /\b(off|no)\b/.test(q) ? 'Ducking off.' : 'The bass and chords now dip on every kick.' }
  if (/\btriplet/.test(q)) return { beat: setTime(b, '4/4t'), say: 'Triplet grid: each beat in three. Shuffles live here.' }
  const t = /\b(three four|3 4|waltz)\b/.test(q) ? '3/4' : /\b(six eight|6 8)\b/.test(q) ? '6/8' : /\b(five four|5 4)\b/.test(q) ? '5/4' : /\b(seven eight|7 8)\b/.test(q) ? '7/8' : /\b(four four|4 4|normal time)\b/.test(q) ? '4/4' : null
  if (t) return { beat: setTime(b, t), say: `${TIMES.find(x => x.id === t)!.label}.` }
  if (/\b(fill|drum roll)\b/.test(q)) return { say: 'Hold the Fill: it rolls into the next bar.', fill: true }
  // a style
  if (/\b(make it|style|like|turn it into|change to)\b/.test(q) || q.split(' ').length <= 3) {
    const st = STYLE.find(([re]) => re.test(q))?.[1]
    const s = st ? STARTERS.find(x => x.id === st) : null
    if (s) { const m = s.make(); return { beat: { ...m, key: b.key, minor: b.minor }, say: `${s.label}: ready. Undo brings your beat back.`, play: true } }
  }
  return null
}
