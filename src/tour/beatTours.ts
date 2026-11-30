// The beat maker's guided tours ("Do it with me"): every function, taught by doing it in the real beat maker, for someone
// who has never made a beat (owner 2026-11-29). Each lesson of the Making beats course links the tours it uses.
import type { Tour, TourStep } from './tour'
import { PLAY, blankBeat, cell, firstMissing, hitsOf, isPlaying, liveBeat, loadStart, menuItem, openBeatMaker } from './beatKit'

const EIGHTHS = [1, 3, 5, 7, 9, 11, 13, 15]
/** a step that's done once the beat has played and you've stopped it (the count-in doesn't count as stopped) */
function playedThenStopped(say: string): TourStep {
  let heard = false
  return { say, target: PLAY, enter: () => { heard = isPlaying() }, check: () => { if (isPlaying()) heard = true; return heard && !isPlaying() } }
}
const openGrid = [
  { say: 'Tap **Studio ▾** at the top of the beat maker.', target: '[data-testid=gb-menu-studio]', tap: true, hint: 'Look for the Studio ▾ button in the top row of the beat maker.' },
  { say: 'Now tap **Step Sequencer Grid**: the boxes where you write a beat.', target: menuItem('Step Sequencer Grid'), tap: true, hint: 'In the little menu that opened, tap Step Sequencer Grid.' },
]

export const FIRST_BEAT: Tour = {
  id: 'first-beat',
  title: 'Your first beat',
  goal: 'Write a rock beat on the grid and play it.',
  minutes: 5,
  lesson: 'bt1-grid',
  setup: () => { loadStart(blankBeat({ bpm: 90 })); openBeatMaker() },
  steps: [
    { say: 'This window is the **beat maker**. A beat is a loop of **16 little boxes** per bar, counted **1 e & a 2 e & a 3 e & a 4 e & a**. A lit box = that drum plays there. Let\'s make your first one.', next: true },
    ...openGrid,
    { say: 'Each row is one drum: **Kick** (the low boom), **Snare** (the crack), **Hi-hat** (the tick). Tap the **Kick**\'s first box: beat **1**.', target: cell('kick', 1), check: () => hitsOf('kick').includes(0), hint: 'Tap the very first box in the Kick row (the glowing one).' },
    { say: 'Now the Kick on beat **3**: box **9**.', target: cell('kick', 9), check: () => hitsOf('kick').includes(8), hint: 'Box 9 in the Kick row: count 1 e & a 2 e & a 3, that\'s it.' },
    { say: 'The **Snare** on beat **2**: box **5**.', target: cell('snare', 5), check: () => hitsOf('snare').includes(4) },
    { say: 'And the Snare on beat **4**: box **13**. Snare on 2 and 4 is called the **backbeat**: it\'s in almost every song you know.', target: cell('snare', 13), check: () => hitsOf('snare').includes(12) },
    { say: 'Now the **Hi-hat** on every other box: **1, 3, 5, 7, 9, 11, 13, 15** (1 & 2 & 3 & 4 &). Tap each glowing one.', target: firstMissing('hat', EIGHTHS), check: () => EIGHTHS.every(s => hitsOf('hat').includes(s - 1)), hint: 'Tap the glowing Hi-hat box; the light moves to the next one.' },
    { say: 'Nice beat! Tap **Done** on the grid window to put it away (your beat stays).', target: '[data-testid=gb-tool-close]', tap: true },
    { say: 'Press **▶ Play**. You\'ll hear 4 clicks first (the count-in), then your beat.', target: PLAY, tap: true, check: isPlaying, hint: 'The Play button is top left in the beat maker.' },
    playedThenStopped('That\'s a **rock beat**: kick on 1 and 3, snare on 2 and 4, hi-hat on every 8th. Count along out loud: "1 & 2 & 3 & 4 &". Tap **■ Stop** when you\'re ready.'),
  ],
  done: 'You made your first beat! It\'s saved in the beat maker. Next: try moving one kick and hear how the feel changes.',
}

/** every tour, by id */
export const BEAT_TOURS: Tour[] = [FIRST_BEAT]
export const beatTour = (id: string) => BEAT_TOURS.find(t => t.id === id)

/** for the lesson checks: does the live beat have these hits (steps from 1)? */
export function beatHas(voice: string, steps1: number[]) { const h = hitsOf(voice, liveBeat()); return steps1.every(s => h.includes(s - 1)) }
