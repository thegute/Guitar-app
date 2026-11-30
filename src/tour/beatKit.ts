// Small helpers the beat-maker tours share: open the beat maker in its floating window (wide enough on the Fold's cover),
// load a starting beat, read the live beat, and point at things (a step box, a pad, a menu item).
import { openFloatingCard } from '../float/bus'
import { loadBeat, pushBeat, type Beat, type DrumRow } from '../studio/beat'
import { hasTransport, sharedTransport } from '../studio/shared'
import { byText } from './tour'

/** the beat as it is right now (the beat maker's own copy while it's open) */
export const liveBeat = (): Beat => (hasTransport() ? sharedTransport().beat : loadBeat())
export const isPlaying = () => hasTransport() && sharedTransport().playing

/** open the beat maker as a floating window over this page; on a narrow screen it starts almost as wide as the screen */
export function openBeatMaker() {
  try {
    const W = innerWidth, cls = W < 600 ? 'narrow' : W < 960 ? 'tablet' : 'full'
    for (const where of ['learn', 'play', 'jam', 'songs', 'tools', 'settings', 'sing']) {
      const k = `kg:floatPlace:beats:${where}:${cls}`
      if (!localStorage.getItem(k)) {
        const w = cls === 'narrow' ? W - 12 : Math.min(620, W * 0.62)
        localStorage.setItem(k, JSON.stringify({ x: (W - 6) / W, y: 0.06, w, min: false, opacity: 1, zoom: 1 }))
      }
    }
  } catch { /* private window */ }
  openFloatingCard('beats')
  // a fresh start: put away a tool left open by an earlier tour (Clear / Erase panels, a tool window)
  setTimeout(() => {
    for (const sel of ['[data-testid=gb-clear-done]', '[data-testid=gb-tool-close]']) (document.querySelector(sel) as HTMLElement | null)?.click()
    // a Beatbox / Hum bass window left open
    const vin = document.querySelector('[data-testid=voice-in]')?.closest('.float-card')?.querySelector('[aria-label="Hide this card"]') as HTMLElement | null
    vin?.click()
    const erase = document.querySelector('[data-testid=gb-erase][aria-pressed=true]') as HTMLElement | null
    erase?.click()
  }, 400)
}

const row = (voice: DrumRow['voice'], n: number): DrumRow => ({ voice, steps: Array(n).fill(0) })
/** a fresh beat with just these drums, all boxes empty */
export function blankBeat(o: { voices?: DrumRow['voice'][]; bpm?: number; bars?: Beat['bars']; swing?: number; kit?: Beat['kit'] } = {}): Beat {
  const bars = o.bars ?? 1
  const n = bars * 16
  return {
    ...loadBeat(), name: 'My first beat', bpm: o.bpm ?? 90, bars, swing: o.swing ?? 0, kit: o.kit ?? 'studio',
    rows: (o.voices ?? ['kick', 'snare', 'hat']).map(v => row(v, n)), layers: [], tracks: [],
    part: 'A', parts: undefined, chain: undefined, chainOn: false,
    // a fresh start: none of the last tour's time signature, push/pull, drum mix, tuning or stacks
    time: '4/4', nudge: undefined, strip: undefined, duck: 0, tune: undefined, stack: undefined,
  }
}
export function loadStart(b: Beat) { pushBeat(b); try { localStorage.removeItem('kg:beatSong') } catch { /* private */ } }

/** the hits (step numbers from 0) a drum has in the live beat */
export function hitsOf(voice: string, b: Beat = liveBeat()): number[] {
  const r = b.rows.find(x => x.voice === voice)
  return r ? r.steps.map((v, i) => (v > 0 ? i : -1)).filter(i => i >= 0) : []
}
export const hasHit = (voice: string, step: number) => hitsOf(voice).includes(step)

const LABEL: Record<string, string> = { kick: 'Kick', snare: 'Snare', hat: 'Hi-hat', open: 'Open hat', clap: 'Clap' }
/** a box on the step grid: voice + step counted from 1 */
export const cell = (voice: string, step1: number) => `[aria-label^="${LABEL[voice] ?? voice} step ${step1} ("]`
/** the first empty box of a drum among these steps (from 1) */
export const firstMissing = (voice: string, steps1: number[]) => () => {
  const have = hitsOf(voice)
  const s = steps1.find(k => !have.includes(k - 1))
  return s ? document.querySelector(cell(voice, s)) : null
}
export const pad = (voice: string) => `.gb-pad[data-voice="${voice}"]`
export const menuItem = (text: string) => byText('.gb-menu-item', text)
export const PLAY = '[data-testid=gb-play-btn]'
