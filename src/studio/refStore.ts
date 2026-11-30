// The reference song you're comparing with, kept while the app is open (RefTrack.tsx). Tiny on purpose: the tours and
// other screens read it without loading the beat maker.
export interface RefSong { x: Float32Array; sr: number; name: string; bpm: number | null; key: { root: string; minor: boolean } | null; from: number; to: number; gain: number }
let kept: RefSong | null = null
const subs = new Set<() => void>()
export const refSong = () => kept
export function onRefSong(f: () => void) { subs.add(f); return () => { subs.delete(f) } }
export function setRefSong(r: RefSong | null) { kept = r; subs.forEach(f => f()); try { dispatchEvent(new CustomEvent('kg-ref-song')) } catch { /* tests */ } }
