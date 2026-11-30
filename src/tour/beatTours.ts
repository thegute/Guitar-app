// The beat maker's guided tours ("Do it with me"): every function, taught by doing it in the real beat maker, for someone
// who has never made a beat (owner 2026-11-29). Each lesson of the Making beats course links the tours it uses.
import type { Tour, TourStep } from './tour'
import { byText, nextStep } from './tour'
import { refSong } from '../studio/refStore'
import { PLAY, blankBeat, cell, firstMissing, hitsOf, isPlaying, liveBeat, loadStart, menuItem, openBeatMaker, pad } from './beatKit'

const EIGHTHS = [1, 3, 5, 7, 9, 11, 13, 15]
/** a step that's done once the beat has played and you've stopped it (the count-in doesn't count as stopped) */
function playedThenStopped(say: string): TourStep {
  let heard = false
  return { say, target: PLAY, enter: () => { heard = isPlaying() }, check: () => { if (isPlaying()) heard = true; return heard && !isPlaying() } }
}
/** steps that need the song in: skipped when you didn't bring one in (Skip on the step before) */
const needSong = (st: TourStep): TourStep => ({ ...st, enter: () => { if (!refSong()) setTimeout(nextStep, 60) } })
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


// ---- shared bits
const ROCK = () => blankBeat({ bpm: 96 })
const rockRows = (b: ReturnType<typeof blankBeat>) => ({ ...b, rows: b.rows.map(r => ({ ...r, steps: r.steps.map((_, i) => (r.voice === 'kick' ? (i % 16 === 0 || i % 16 === 8 ? 0.8 : 0) : r.voice === 'snare' ? (i % 16 === 4 || i % 16 === 12 ? 0.8 : 0) : i % 2 === 0 ? 0.8 : 0)) })) })
const startRock = (o: Parameters<typeof blankBeat>[0] = {}) => () => { loadStart(rockRows(blankBeat({ bpm: 96, ...o }))); openBeatMaker() }
const menuStep = (menu: 'sounds' | 'studio' | 'ai' | 'fx', label: string, item: string, why: string): TourStep[] => [
  { say: `Tap **${label} ▾** at the top of the beat maker.`, target: `[data-testid=gb-menu-${menu}]`, tap: true, hint: `Look for ${label} ▾ in the top row of the beat maker.` },
  { say: `Tap **${item}**: ${why}`, target: menuItem(item), tap: true, hint: `In the little menu that opened, tap ${item}.`,
    // the menu closed again (a tap elsewhere, the beat starting): open it again so the item is there to tap
    enter: () => { let n = 0; const id = setInterval(() => { if (++n > 6 || menuItem(item)()) { clearInterval(id); if (!menuItem(item)()) (document.querySelector(`[data-testid=gb-menu-${menu}]`) as HTMLElement | null)?.click() } }, 250) } },
]
const done = (say = 'Tap **Done** on that window to put it away (your beat stays).'): TourStep => ({ say, target: '[data-testid=gb-tool-close]', tap: true })
const press = (say: string): TourStep => ({ say, target: PLAY, tap: true, check: isPlaying, hint: 'The Play button is top left in the beat maker.' })
const lv = (voice: string, step1: number) => liveBeat().rows.find(r => r.voice === voice)?.steps[step1 - 1] ?? 0
const paintBtn = (label: string) => byText('.seg[aria-label="Tap paints"] button', label)

export const LOUD_SOFT: Tour = {
  id: 'loud-soft', title: 'Loud and soft hits', minutes: 5, lesson: 'bt4-velocity',
  goal: 'Make the hi-hat breathe: strong on the beat, soft in between.',
  setup: startRock(),
  steps: [
    { say: 'Real drummers never hit every note the same. In the beat maker each box can be **Soft**, **Normal** or **Accent** (loud). Let\'s make the hi-hat breathe.', next: true },
    ...menuStep('studio', 'Studio', 'Step Sequencer Grid', 'the boxes.'),
    { say: 'Above the grid: **Soft · Normal · Accent**. That\'s what your next tap paints. Tap **Accent**.', target: paintBtn('Accent'), tap: true },
    { say: 'Tap the Hi-hat on the beats: boxes **1, 5, 9, 13** (1 2 3 4). They get louder (brighter).', target: () => { const s = [1, 5, 9, 13].find(k => lv('hat', k) < 0.99); return s ? document.querySelector(cell('hat', s)) : null }, check: () => [1, 5, 9, 13].every(k => lv('hat', k) >= 0.99) },
    { say: 'Now tap **Soft**.', target: paintBtn('Soft'), tap: true },
    { say: 'Tap the Hi-hat on the "&"s: boxes **3, 7, 11, 15**. They go quiet.', target: () => { const s = [3, 7, 11, 15].find(k => Math.abs(lv('hat', k) - 0.45) > 0.02); return s ? document.querySelector(cell('hat', s)) : null }, check: () => [3, 7, 11, 15].every(k => Math.abs(lv('hat', k) - 0.45) < 0.02) },
    done(),
    press('Press **▶ Play**: hear the hats go **loud**-soft-**loud**-soft. That swing in volume is called **dynamics**.'),
    playedThenStopped('Compare it in your head with a flat hi-hat: this one sounds like a person. Tap **■ Stop** when you\'re ready.'),
  ],
  done: 'Your hats now have dynamics. Use Accent for the beat you want felt, Soft for the notes in between, and Soft on the snare for ghost notes.',
}

export const TEMPO_KEY: Tour = {
  id: 'tempo-key', title: 'Tempo and key', minutes: 3, lesson: 'bt1-tempo',
  goal: 'Speed the beat up and down and set the song\'s key.',
  setup: startRock(),
  steps: [
    { say: 'The number next to Play is the **tempo** in BPM (beats per minute). 96 is a relaxed rock beat.', target: '[data-testid=gb-led-bar]', next: true },
    { say: 'Tap **+** until it reads **120** or more (each tap adds 2). Faster = more energy.', target: '[aria-label="Faster BPM"]', check: () => liveBeat().bpm >= 120 },
    press('Press **▶ Play** and listen to it at 120.'),
    { say: 'While it plays, tap **−** until it\'s **80** or less. Same beat, a different mood: slow = heavy or chilled.', target: '[aria-label="Slower BPM"]', check: () => liveBeat().bpm <= 80 },
    { say: 'Tap **■ Stop**.', target: PLAY, check: () => !isPlaying() },
    { say: 'Next to the tempo is the **key** (C). It decides which notes the bass, chords and lead pads play. Change it to the key of a song you play (try **G**).', target: '[data-testid=gb-key-select]', check: () => liveBeat().key !== 'C' },
  ],
  done: 'Tempo sets the style (70 ballad, 90 hip hop, 120 rock and pop, 140 trap, 170 drum and bass); the key makes the bass and chords fit your guitar.',
}

export const EDIT_TOOLS: Tour = {
  id: 'edit-tools', title: 'Undo, Clear and Erase', minutes: 4, lesson: 'bt2-hats',
  goal: 'Fix mistakes without fear: undo, clear a sound, erase while it plays.',
  setup: startRock(),
  steps: [
    { say: 'The row under the top bar is for fixing things. Nothing you do here is final: **Undo** takes it back.', target: '[data-testid=gb-editbar]', next: true },
    { say: 'Tap **Clear**.', target: '[data-testid=gb-clear]', tap: true },
    { say: 'Now tap the **Hi-hat** pad: it glows (picked to clear).', target: pad('hat'), tap: true, hint: 'Tap the Hi-hat pad in the pads area.' },
    { say: 'Tap **Clear these**: the hi-hat is gone from the loop.', target: '[data-testid=gb-clear-these]', check: () => hitsOf('hat').length === 0 },
    { say: 'Oops? Tap **Undo**: it comes back.', target: '[data-testid=gb-undo]', check: () => hitsOf('hat').length > 0 },
    { say: '**Redo** (next to it) does the opposite: it puts back what Undo took away. You can Undo many steps back.', target: '[data-testid=gb-redo]', next: true },
    { say: 'Tap **Done** to close Clear.', target: '[data-testid=gb-clear-done]', tap: true },
  ],
  done: 'Undo and Redo work on everything you do in the beat maker, as many steps back as you like. Clear picks sounds to empty; Erase (next to it) rubs out hits while the beat plays.',
}

export const RECORD_PADS: Tour = {
  id: 'record-pads', title: 'Play it in on the pads', minutes: 5, lesson: 'bt2-ear',
  goal: 'Record a kick and snare by tapping the pads in time, then tighten it.',
  setup: () => { loadStart({ ...blankBeat({ bpm: 80 }) }); openBeatMaker() },
  steps: [
    { say: 'You can also **play** a beat in, like a drummer. First tap the **Kick** pad and the **Snare** pad to hear them.', target: pad('kick'), tap: true },
    { say: 'Now the **Snare** pad.', target: pad('snare'), tap: true },
    { say: '**Count-in 4** means 4 clicks before recording, so you come in on time. **Click** gives a tick on every beat. Turn **Click** on.', target: '[data-testid=gb-click]', tap: true },
    { say: 'Tap **● Rec**. After 4 clicks, tap **Kick** on 1 and 3 and **Snare** on 2 and 4 ("boom - crack - boom - crack"). Keep going for a couple of loops.', target: '[data-testid=gb-rec-btn]', check: () => hitsOf('kick').length + hitsOf('snare').length >= 3, hint: 'Tap ● Rec first, then the Kick and Snare pads in time.' },
    { say: 'Nice! Tap **● Rec** again to stop recording.', target: '[data-testid=gb-rec-btn]', tap: true },
    { say: 'Your taps are a little early or late (everyone\'s are). **Tighten** lines them up: tap **Straight**.', target: '[data-testid=gb-tighten-straight]', tap: true, hint: 'The Tighten row appears under the edit row after recording.' },
    playedThenStopped('Press **▶ Play** to hear it, then **■ Stop**.'),
  ],
  done: 'Recording on the pads is how producers keep a human feel. Straight snaps to the grid, Swing gives it a shuffle, Human keeps a little looseness.',
}

export const SWING_TOUR: Tour = {
  id: 'swing', title: 'Add swing', minutes: 3, lesson: 'bt5-swing',
  goal: 'Turn a straight beat into a swung one.',
  setup: startRock({ bpm: 90 }),
  steps: [
    press('Press **▶ Play**: this is **straight**: every hi-hat exactly even.'),
    ...menuStep('fx', 'FX & Export', 'Settings & Quantize', 'tempo-wide settings, swing among them.'),
    { say: 'Drag the **Swing** slider to about **50** while it plays. Hear the hats start to bounce: every second one lands a little late.', target: '[data-testid=gb-swing]', check: () => liveBeat().swing >= 0.14 },
    { say: 'Try all the way (**100** = a full shuffle, like blues) and back to about 30 (a light hip hop swing). Then tap Next.', target: '[data-testid=gb-swing]', next: true },
    done(),
    { say: 'Tap **■ Stop**.', target: PLAY, check: () => !isPlaying() },
  ],
  done: 'Swing is what makes boom bap, funk, blues and lo-fi feel good. On an MPC, 54% ≈ 25 here, 58% ≈ 50, 62% ≈ 75, 66% ≈ 100.',
}

export const TIME_SIG: Tour = {
  id: 'time', title: 'Triplets and odd times', minutes: 6, lesson: 'bt5-shuffle',
  goal: 'Switch the grid to triplets and write a real shuffle, then try 3/4 and 7/8.',
  setup: () => { loadStart(blankBeat({ bpm: 80 })); openBeatMaker() },
  steps: [
    ...menuStep('fx', 'FX & Export', 'Settings & Quantize', 'where the time signature is.'),
    { say: 'Under **Time**, pick **4/4 in triplets (12/8 feel)**: every beat now splits in **three** instead of four.', target: '[data-testid=gb-time]', check: () => liveBeat().time === '4/4t', hint: 'Open the Time list and pick "4/4 in triplets".' },
    done(),
    ...menuStep('studio', 'Studio', 'Step Sequencer Grid', 'the boxes, now counted "1 trip let 2 trip let…".'),
    { say: 'Kick on **1** and **3**: boxes **1** and **7**.', target: () => document.querySelector(cell('kick', hitsOf('kick').includes(0) ? 7 : 1)), check: () => hitsOf('kick').includes(0) && hitsOf('kick').includes(6) },
    { say: 'Snare on **2** and **4**: boxes **4** and **10**.', target: () => document.querySelector(cell('snare', hitsOf('snare').includes(3) ? 10 : 4)), check: () => hitsOf('snare').includes(3) && hitsOf('snare').includes(9) },
    { say: 'Now the shuffle: hi-hat on each beat and its **"let"**: boxes **1, 3, 4, 6, 7, 9, 10, 12** (long-short, long-short).', target: firstMissing('hat', [1, 3, 4, 6, 7, 9, 10, 12]), check: () => [1, 3, 4, 6, 7, 9, 10, 12].every(k => hitsOf('hat').includes(k - 1)) },
    done(),
    playedThenStopped('Press **▶ Play**: a true shuffle, the blues feel. Swing fakes this; triplets are the real thing. **■ Stop** when you\'re ready.'),
    { say: 'Other times live in the same list: **3/4** (waltz), **6/8** (two big beats of three), **5/4** and **7/8** (prog). Each has its own count above the grid. Tap Next.', next: true },
  ],
  done: 'Triplets for shuffles, slow blues and trap triplet rolls; 3/4 and 6/8 for ballads and folk; 5/4 and 7/8 for prog. Your guitar riff decides which one.',
}

export const ROLLS: Tour = {
  id: 'rolls', title: 'Hi-hat rolls and maybe-hits', minutes: 4, lesson: 'bt6-rolls',
  goal: 'Put a trap hi-hat roll in, and a kick that only plays sometimes.',
  setup: startRock({ bpm: 140 }),
  steps: [
    ...menuStep('studio', 'Studio', 'Step Sequencer Grid', 'the boxes.'),
    { say: '**Hold** the Hi-hat box **15** for a second (don\'t just tap): a panel opens under the grid.', target: cell('hat', 15), check: () => !!document.querySelector('[data-testid=st-hold-opts]') },
    { say: 'Tap **×3**: that box now plays 3 quick hits: a **roll**, the trap hi-hat sound.', target: '[data-testid=st-rat-3]', check: () => (liveBeat().rows.find(r => r.voice === 'hat')?.rat?.[14] ?? 1) === 3 },
    { say: 'Tap **Done** on that panel.', target: '[data-testid=st-hold-done]', tap: true },
    { say: 'Now **hold** the Kick box **12**.', target: cell('kick', 12), check: () => !!document.querySelector('[data-testid=st-hold-opts]') },
    { say: 'Tap **50%**: that kick plays only about half the times round, so the loop never sounds exactly the same.', target: '[data-testid=st-prob-50]', check: () => Math.abs((liveBeat().rows.find(r => r.voice === 'kick')?.prob?.[11] ?? 1) - 0.5) < 0.01 },
    { say: 'Tap **Done**.', target: '[data-testid=st-hold-done]', tap: true },
    done(),
    playedThenStopped('Press **▶ Play** and listen for the roll at the end of each bar and the kick that comes and goes. **■ Stop** when you\'re ready.'),
  ],
  done: 'Rolls (×2 ×3 ×4) are the trap hi-hat trick; a chance below 100% keeps a loop alive. Use both sparingly: one roll per bar or two is plenty.',
}

export const POCKET: Tour = {
  id: 'pocket', title: 'Push and pull: the pocket', minutes: 4, lesson: 'bt5-pocket',
  goal: 'Make the snare a little late so the beat sits back and feels heavy.',
  setup: startRock({ bpm: 86 }),
  steps: [
    ...menuStep('studio', 'Studio', 'Step Sequencer Grid', 'the boxes.'),
    { say: 'Tap **Push / pull**: a slider for each drum appears under the grid.', target: '[data-testid=st-feel]', check: () => !!document.querySelector('[data-testid=st-feel-panel]') },
    press('Press **▶ Play** first, so you hear the change happen.'),
    { say: 'Slide the **Snare** to the right, to about **20 ms late**. Listen: the beat leans back and gets heavier. That\'s the **pocket**.', target: '[data-testid=st-nudge-snare]', check: () => (liveBeat().nudge?.snare ?? 0) >= 12 },
    { say: 'Now try the **Hi-hat** a little **early** (left): it feels more urgent. Then put it back to the middle. Tap Next when you\'ve heard both.', target: '[data-testid=st-nudge-hat]', next: true },
    done(),
    { say: 'Tap **■ Stop**.', target: PLAY, check: () => !isPlaying() },
  ],
  done: 'A late snare is the secret of laid-back hip hop, neo-soul and slow rock; early hats push punk and drum and bass. Small amounts: 10–25 ms.',
}

export const BARS_COPY: Tour = {
  id: 'bars-copy', title: 'Two bars: a call and an answer', minutes: 5, lesson: 'bt2-bars',
  goal: 'Make the loop two bars long and change the second bar.',
  setup: startRock({ bars: 1 }),
  steps: [
    ...menuStep('fx', 'FX & Export', 'Settings & Quantize', 'where the loop length is.'),
    { say: 'Under **Bars**, tap **2**: the loop is now two bars long.', target: byText('.st-bars button', '2'), check: () => liveBeat().bars === 2 },
    done(),
    ...menuStep('studio', 'Studio', 'Step Sequencer Grid', 'the boxes.'),
    { say: 'Tap **Copy Bar 1→All** so bar 2 starts as a copy of bar 1.', target: '[data-testid=st-copy-bar1]', check: () => hitsOf('kick').includes(16) },
    { say: 'Tap **Bar 2** to see the second bar.', target: byText('.seg[aria-label="Which bars"] button', 'Bar 2'), tap: true },
    { say: 'Make bar 2 answer bar 1: add a Kick on box **15** (the "&" of 4), a little push into the next loop.', target: cell('kick', 31), check: () => hitsOf('kick').includes(30) },
    done(),
    playedThenStopped('Press **▶ Play**: bar 1 asks, bar 2 answers. **■ Stop** when you\'re ready.'),
  ],
  done: 'Most grooves are two bars: the same idea twice, with a small change at the end of the second. That change is what makes people nod.',
}

export const SCENES: Tour = {
  id: 'scenes', title: 'Song parts with scenes', minutes: 5, lesson: 'bt7-song',
  goal: 'Make a verse and a chorus and switch between them.',
  setup: startRock({ bpm: 100 }),
  steps: [
    { say: 'On the left are **Clips & Scenes**: each row is a part of a song (Intro, Verse, Build, Chorus…), each column an instrument (Drums, Bass, Chords, Lead).', target: '[data-testid=gb-clip-matrix]', next: true },
    { say: 'Tap **▶ Verse**: the beat maker fills the Verse row with drums, bass and chords in your key, and plays it.', target: '[data-testid=gb-scene-1]', tap: true },
    { say: 'Now tap **▶ Chorus**: a bigger part. It switches on the next loop.', target: '[data-testid=gb-scene-3]', tap: true },
    { say: 'Go back and forth: **▶ Verse**, then **▶ Chorus**. That\'s how a song moves. Tap Next when you\'ve tried it.', target: '[data-testid=gb-scene-1]', next: true },
    { say: 'Tap **■ Stop**.', target: PLAY, check: () => !isPlaying() },
  ],
  done: 'Scenes are your song\'s sections. Tap a single slot to change just one instrument; an empty slot with ✨ fills itself.',
}

export const SONG: Tour = {
  id: 'song', title: 'Make it a song', minutes: 6, lesson: 'bt7-song',
  goal: 'Put parts in order with a build and a gap before the chorus, and play the whole song.',
  setup: startRock({ bpm: 100 }),
  steps: [
    { say: 'First, fill two parts: tap **▶ Verse** (the beat maker makes a verse in your key)…', target: '[data-testid=gb-scene-1]', tap: true },
    { say: '…then **▶ Chorus**.', target: '[data-testid=gb-scene-3]', tap: true },
    { say: 'And **▶ Build** and **▶ Intro** too, if you like. (Any part you leave empty gets made for you when the song plays.) Tap Next.', target: '[data-testid=gb-scene-2]', next: true },
    ...menuStep('studio', 'Studio', 'Song timeline', 'your parts in order.'),
    { say: 'Each row is a part, **×1 ×2 ×4** is how many times it plays, and the last list is its **move**: Fade in, Filter build, Gap before the next part, Fade out. The song is already laid out for you.', target: '[data-testid=song-timeline]', next: true },
    { say: 'Look at part 3: **Filter build** opens the sound up into the chorus. Part 4 has a **Gap before the next part**: one beat of silence that makes the next part hit. Tap **▶ Play the song**.', target: '[data-testid=song-play]', tap: true },
    { say: 'Listen for the fade in, the build, and the gap. When you\'ve heard enough, tap **Stop**.', target: '[data-testid=song-stop]', tap: true },
    { say: 'Change anything: pick another part in a row, add a part, or move a row up. Your own beat goes in with **Keep my beat as** (pick a part, tap **Keep it there**). Tap Next when you\'re done.', target: '[data-testid=song-keep]', next: true },
    done(),
  ],
  done: 'That\'s song form: the same few parts, in an order, with changes between them. Most songs are Intro, Verse, Chorus, Verse, Chorus, Bridge, Chorus, Outro.',
}

export const BASS_LANE: Tour = {
  id: 'bass-lane', title: 'Add a bass line', minutes: 5, lesson: 'bt8-lowend',
  goal: 'Play bass notes that fit the key, locked to your kick.',
  setup: startRock({ bpm: 92 }),
  steps: [
    { say: 'Above the clips are the instruments. Tap **Bass**.', target: '[data-testid=gb-lane-bass]', tap: true },
    { say: 'The pads now play **bass notes in the key**: every pad fits, no wrong notes. The one marked **ROOT** is home.', target: '[data-testid=gb-scale-pads]', next: true },
    press('Press **▶ Play**.'),
    { say: 'Tap the **ROOT** pad every time you hear the kick ("boom"). Bass + kick together = the low end that makes a beat feel heavy.', target: '[data-testid=gb-scale-pad-0]', tap: true },
    { say: 'Keep playing along; try the other pads too. Tap Next when you\'re done.', target: '[data-testid=gb-scale-pads]', next: true },
    { say: 'Tap **Drums** to go back to the drum pads.', target: '[data-testid=gb-lane-drums]', tap: true },
    { say: 'Tap **■ Stop**.', target: PLAY, check: () => !isPlaying() },
  ],
  done: 'The bass lane follows the key you set (top bar). Put the bass on the same steps as the kick and they sound like one big instrument. Hum bass (edit row) turns your humming into a bass line.',
}

export const SOUNDS: Tour = {
  id: 'sounds', title: 'Change the drum sounds', minutes: 4, lesson: 'bt8-sounds',
  goal: 'Hear the same beat on different kits and add a ready-made layer.',
  setup: startRock({ bpm: 96 }),
  steps: [
    press('Press **▶ Play**.'),
    { say: 'Above the pads is the **kit**. Pick **808** while it plays: the same beat, a hip hop / trap sound.', target: '[data-testid=gb-sound-select]', check: () => liveBeat().kit === '808' },
    { say: 'Now pick **Big rock kit** (or any other): same notes, a totally different song. Then tap Next.', target: '[data-testid=gb-sound-select]', next: true },
    ...menuStep('sounds', 'Sounds', 'Drum Layers', 'ready-made patterns you add on top.'),
    { say: 'Tap **+ Shaker 16ths**: a layer on top of your beat (tap again to take it off).', target: byText('button', 'Shaker 16ths'), check: () => (liveBeat().layers ?? []).length > 0 },
    done(),
    { say: 'Tap **■ Stop**.', target: PLAY, check: () => !isPlaying() },
  ],
  done: 'Sound choice changes the style more than the pattern does: 808 for trap and hip hop, 909 for house, studio and rock kits for bands.',
}

export const MIX: Tour = {
  id: 'mix', title: 'Mix the drums', minutes: 6, lesson: 'bt8-mix',
  goal: 'Balance the drums, spread them left and right, add punch, and duck the bass to the kick.',
  setup: startRock({ bpm: 96 }),
  steps: [
    press('Press **▶ Play**.'),
    ...menuStep('fx', 'FX & Export', 'Track Mixer & Volumes', 'a volume for every part.'),
    { say: 'Under **Drums**, pull the **Hi-hat** slider down a bit while it plays. The beat gets fatter: kick and snare come forward. Tap Next when it sounds balanced.', target: byText('.gb-tool-body label, .gb-tool-body .row, .gb-tool-body div', 'Hi-hat'), next: true },
    { say: 'Further down is the **Drum mix**: one drum at a time. Pick **Hi-hat** in its list.', target: '[data-testid=mix-drum-pick]', check: () => (document.querySelector('[data-testid=mix-drum-pick]') as HTMLSelectElement | null)?.value === 'hat' },
    { say: 'Slide **Left / right** a little to the right: the hats move to one side and the beat gets wider (listen on headphones).', target: '[data-testid=mix-pan]', check: () => (liveBeat().strip?.hat?.pan ?? 0) >= 0.15 },
    { say: 'Now pick **Kick** in the list.', target: '[data-testid=mix-drum-pick]', check: () => (document.querySelector('[data-testid=mix-drum-pick]') as HTMLSelectElement | null)?.value === 'kick' },
    { say: 'Turn up **Punch** to about half: the kick gets tighter and hits harder.', target: '[data-testid=mix-punch]', check: () => (liveBeat().strip?.kick?.punch ?? 0) >= 0.3 },
    { say: 'Last: **Duck to the kick** to about 30%. The bass and chords now dip on every kick so it cuts through (add a bass line to really hear it).', target: '[data-testid=mix-duck]', check: () => (liveBeat().duck ?? 0) >= 0.2 },
    done(),
    { say: 'Tap **■ Stop**.', target: PLAY, check: () => !isPlaying() },
  ],
  done: 'A good starting balance: kick and snare loudest, hats and percussion lower, the bass as loud as the kick. Your guitar needs room on top too.',
}

export const TUNE_STACK: Tour = {
  id: 'tune-stack', title: 'Tune the kick, stack the snare', minutes: 5, lesson: 'bt8-lowend',
  goal: 'Put the kick on the song\'s key note and make a fatter snare from two sounds.',
  setup: () => { loadStart({ ...rockRows(blankBeat({ bpm: 90, kit: '808' })), key: 'A', minor: true }); openBeatMaker() },
  steps: [
    press('Press **▶ Play**: an 808 kit, in the key of A.'),
    ...menuStep('fx', 'FX & Export', 'Track Mixer & Volumes', 'the mix.'),
    { say: 'In the **Drum mix**, pick **Kick**.', target: '[data-testid=mix-drum-pick]', check: () => (document.querySelector('[data-testid=mix-drum-pick]') as HTMLSelectElement | null)?.value === 'kick' },
    { say: 'Tap **Tune to the key**: the kick moves to the note A, so it agrees with the bass instead of fighting it. (The − / + buttons move it by hand.)', target: '[data-testid=mix-tune-key]', check: () => (liveBeat().tune?.kick ?? 0) !== 0, hint: 'If you don\'t see Tune to the key, wait a second for the kit to load.' },
    { say: 'Now pick **Snare** in the list.', target: '[data-testid=mix-drum-pick]', check: () => (document.querySelector('[data-testid=mix-drum-pick]') as HTMLSelectElement | null)?.value === 'snare' },
    { say: 'Under **Layer with**, choose **Clap**: every snare now plays a clap with it. Wider and bigger: a classic trick.', target: '[data-testid=mix-stack]', check: () => (liveBeat().stack?.snare ?? []).includes('clap') },
    done(),
    { say: 'Tap **■ Stop**.', target: PLAY, check: () => !isPlaying() },
  ],
  done: 'Tuned kicks and 808s are why pro low end sounds clean. Bonus: on the Bass lane, the "808 sub (slides)" sound glides between notes that overlap: make a note long enough to touch the next one and it slides.',
}

export const REFERENCE: Tour = {
  id: 'reference', title: 'Compare with a song you love', minutes: 6, lesson: 'bt9-pro',
  goal: 'Bring in a YouTube song, loop a part, flip between it and your beat, and take its tempo.',
  setup: startRock({ bpm: 96 }),
  steps: [
    ...menuStep('ai', 'AI & Band', 'Reference track', 'the song you compare with.'),
    { say: 'Paste a **YouTube link** of a song with a beat you like (or tap **Or pick a song file**). Play the part you want, tap **Record it**, then **Stop** after 10–30 seconds. I\'ll wait.', target: '[data-testid=ref-track]', check: () => !!refSong(), hint: 'Paste a link in the box, then Record it while the video plays.' },
    needSong({ say: 'Tap **My beat**: your beat plays. Then **The song**. Flip a few times: which kick is bigger? Which hats are brighter?', target: '[data-testid=ref-hear-beat]', tap: true }),
    needSong({ say: 'Now **The song**.', target: '[data-testid=ref-hear-song]', tap: true }),
    needSong({ say: 'If the tempo it found looks right, tap **Use … BPM** so your beat matches the song. (Not sure? Tap Next.)', target: '[data-testid=ref-facts]', next: true }),
    needSong({ say: 'Move **Loop from** to the part you want to match (a chorus, say). Then change one thing in your beat and flip again. Tap Next when you\'re done.', target: '[data-testid=ref-from]', next: true }),
    done(),
  ],
  done: 'Pros check against a reference every few minutes: your ears get used to your own beat fast. The song stays on this phone while the app is open.',
}

export const SAVE_EXPORT: Tour = {
  id: 'save-export', title: 'Save your beat', minutes: 3, lesson: 'bt9-pro',
  goal: 'Name and save a beat, and make a WAV of it.',
  setup: startRock(),
  steps: [
    ...menuStep('fx', 'FX & Export', 'Export WAV & Saved Beats', 'saving and exporting.'),
    { say: 'Type a **name** for your beat and tap **Save**. Saved beats stay on your phone and open from here.', target: byText('.gb-tool-body button', 'Save'), tap: true },
    { say: '**Save as audio (WAV)** makes a sound file you can share or play over in another app. **Bounce into one loop** squashes everything into one sound. Tap Next.', next: true },
    done(),
  ],
  done: 'Save often: Undo only lasts while the beat maker is open, saved beats last for good.',
}

export const BEATBOX: Tour = {
  id: 'beatbox', title: 'Beatbox a beat in', minutes: 4, lesson: 'bt1-backbeat',
  goal: 'Say the beat (Boom, Ka, Tss) and turn it into drums.',
  setup: () => { loadStart(blankBeat({ bpm: 90 })); openBeatMaker() },
  steps: [
    { say: 'You can **say** a beat: **Boom** = kick, **Ka** = snare, **Tss** = hi-hat. Tap **Beatbox it**.', target: '[data-testid=gb-beatbox]', tap: true },
    { say: 'It learns your voice first: say each sound when it asks. Then **Record one loop**, check it, and **Keep**. I\'ll wait: tap Next when your beat is in.', next: true },
  ],
  done: 'Beatboxing is the fastest way to get an idea down before it\'s gone. Fix single hits by tapping them in the review.',
}

export const HUM: Tour = {
  id: 'hum', title: 'Hum a bass line', minutes: 4, lesson: 'bt9-riff',
  goal: 'Hum a bass line over the beat and keep it.',
  setup: startRock({ bpm: 90 }),
  steps: [
    { say: 'Tap **Hum bass**.', target: '[data-testid=gb-hum]', tap: true },
    { say: 'Tap **Record one loop**, wait for the 4 clicks, then hum low and simple, one note at a time. Check it, then **Keep**. Tap Next when it\'s in.', next: true },
  ],
  done: 'Your hum becomes bass notes snapped to the key, moved down to bass range. Tap a note in the review to move it up or down.',
}

export const GUITAR_LOOP: Tour = {
  id: 'guitar-loop', title: 'Loop your guitar over the beat', minutes: 5, lesson: 'bt9-riff',
  goal: 'Record a guitar loop that stays locked to the beat, then add a second part on top.',
  setup: startRock({ bpm: 90 }),
  steps: [
    { say: 'The **Guitar Loop** strip records your guitar over the beat, locked to its bars: it always lands in time.', target: '[data-testid=gb-guitar-strip]', next: true },
    press('Start the beat: tap **Play**.'),
    { say: 'Have your guitar ready. Tap **● Loop**: recording starts on the next bar line. Play one or two bars of chords, then tap **■ Loop** to close it. (No guitar handy? Tap Skip.)', target: '[data-testid=gb-guitar-loop]', check: () => /locked/.test(document.querySelector('[data-testid=gb-guitar-strip]')?.textContent ?? ''), hint: 'The ● Loop button is on the Guitar Loop strip under the scenes.' },
    { say: 'Your loop plays with the beat. Tap **4-Track**: four tracks, so you can add a lead, a bass line on the guitar, or a harmony.', target: '[data-testid=gb-guitar-4track]', tap: true },
    { say: 'Each track has its own record button, volume and undo, and a pedal can run it hands-free. Record a lead over your chords, then tap Next.', next: true },
    { say: 'Tap **Done** to put it away (your loops stay).', target: '[data-testid=gb-tool-close]', tap: true },
    playedThenStopped('Stop the beat with **Stop** when you\'re finished.'),
  ],
  done: 'Change the beat (or swap scenes) while your loops play: they follow the tempo. Jam → Looper has the same loops, full size.',
}

/** every tour, by id */
export const BEAT_TOURS: Tour[] = [FIRST_BEAT, LOUD_SOFT, TEMPO_KEY, EDIT_TOOLS, RECORD_PADS, SWING_TOUR, TIME_SIG, POCKET, ROLLS, BARS_COPY, SCENES, SONG, BASS_LANE, TUNE_STACK, SOUNDS, MIX, REFERENCE, SAVE_EXPORT, BEATBOX, HUM, GUITAR_LOOP]
export const beatTour = (id: string) => BEAT_TOURS.find(t => t.id === id)

/** for the lesson checks: does the live beat have these hits (steps from 1)? */
export function beatHas(voice: string, steps1: number[]) { const h = hitsOf(voice, liveBeat()); return steps1.every(s => h.includes(s - 1)) }
