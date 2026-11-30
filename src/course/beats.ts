// The Making beats course (owner 2026-11-29: "real beat making theory and tips on how to make it pop", "as in depth as my
// guitar courses … zero to hero", "integrate it with learning how to use the in-app beat maker").
// Order and content come from the research (reports/Beat making course research.md, not in the repo): every program starts at
// the grid and ends at the mix (Ableton Learning Music, Berklee Online, Point Blank, Sound On Sound); groove lives in
// velocity, swing and subtraction (Roger Linn, Witek et al. 2014, Kilchenmann & Senn 2015); the wow factor is contrast
// and taking things away (Beat Kitchen, MusicRadar, iZotope); and for a guitarist the riff leads (Jean-Paul Gaster, UJAM).
// 9 units, 27 lessons. Every lesson teaches the idea AND the beat-maker buttons that do it; beats play inside the lesson
// (course/BeatBlock.tsx) and open in the beat maker. Grids are KGuitar's own, written from the style descriptions.
import type { Block } from '../learn/lessons'
import type { Go } from '../learn/path'
import type { CourseLesson, Step, Task } from './types'

// ---- small builders
const beat = (recipe: string, o: { label?: string; vs?: string; hide?: boolean; mute?: string[] } = {}): Block => ({ beat: { recipe, ...o } })
const vid = (id: string, title: string, note?: string): Block => ({ video: { id, title, note } })
const p = (t: string): Block => ({ p: t })
const ul = (...items: string[]): Block => ({ list: items })
const tip = (t: string): Block => ({ tip: t })
/** a task that opens a beat in the beat maker */
const open = (label: string, recipe: string, minutes: number, goal: string, note = 'opens in the beat maker'): Task => ({ label, go: { beat: recipe }, minutes, goal, note })
const go = (label: string, to: Go, minutes: number, note: string, goal?: string): Task => ({ label, go: to, minutes, note, goal })
const BM = (goal: string, minutes = 10, label = 'Beat maker'): Task => go(label, { jam: 'beats' }, minutes, 'Jam → Beat maker', goal)
const BAND = (goal: string) => go('Pocket Band / Jam: play guitar over a band', { jam: 'jam' }, 8, 'pick the style there', goal)
const LOOP = (goal: string) => go('Loop your guitar over the beat', { jam: 'loop' }, 10, 'the looper', goal)
const RHYTHM = (goal: string) => go('Rhythm trainer', { tool: 'rhythm' }, 5, 'Learn → Explore', goal)
const REC = (goal: string) => go('Save it and listen back', { tool: 'recordings' }, 5, 'My recordings', goal)

type Check = Task & { skill: 'Recall' | 'Apply' | 'Hear' | 'Play' }
interface Spec {
  id: string; unit: number; n: number; title: string; minutes: number; goal: string; topics: string[]; builds?: string[]
  why: Block[]
  learn: [string, Block[]][]
  /** "In the beat maker": the buttons that do it */
  how: Block[]
  hear: { blocks: Block[]; drills: Task[] }
  mistakes: [string, string][]
  practice: { intro: string; goals: [string, Task[]][]; challenge: Task & { why: string } }
  use: [Block[], Task[]]
  check: { tasks: Check[]; asks: string; points: string[] }
  deeper: { video?: { id: string; title: string }; blocks: Block[] }
}
const L = (s: Spec): CourseLesson => {
  const steps: Step[] = [
    { kind: 'why', title: 'Why this matters', blocks: s.why },
    ...s.learn.map(([title, blocks]) => ({ kind: 'learn' as const, title, blocks })),
    { kind: 'learn', title: 'In the beat maker', blocks: s.how },
    { kind: 'hear', title: 'Hear it', blocks: s.hear.blocks, drills: s.hear.drills },
    { kind: 'mistakes', title: 'Common mistakes', items: s.mistakes.map(([wrong, right]) => ({ wrong, right })) },
    { kind: 'practice', title: 'Practice goals', intro: s.practice.intro, challenge: s.practice.challenge, goals: s.practice.goals.map(([focus, tasks]) => ({ focus, tasks })) },
    { kind: 'use', title: 'Use it with your guitar', blocks: s.use[0], tasks: s.use[1] },
    { kind: 'check', title: 'Check', intro: 'Build it, hear it, play over it, then explain it back.', tasks: s.check.tasks,
      explain: { prompt: `I just finished the KGuitar beat-making lesson "${s.title}". Quiz me as my teacher, one question at a time: ${s.check.asks}. Keep it short.`, points: s.check.points } },
    { kind: 'deeper', title: 'Go deeper', video: s.deeper.video, books: [], blocks: s.deeper.blocks },
  ]
  return { id: s.id, course: 'beats', level: s.unit, n: s.n, title: s.title, goal: s.goal, minutes: s.minutes, topics: s.topics, builds: s.builds, steps }
}

/** the app's Swing knob for Roger Linn's swing percentages (KGuitar: 100 = full triplet) */
const SWING_KNOB = 'KGuitar\'s Swing knob shows 0–100, where 100 is a full triplet. Roger Linn\'s percentages (used on the MPC and in most guides) map like this: **54% ≈ 25 on the knob, 58% ≈ 50, 62% ≈ 75, 66% ≈ 100**.'

// =====================================================================================================================
// Unit 1 · The grid (beginner)
// =====================================================================================================================
const U1: CourseLesson[] = [
  L({
    id: 'bt1-grid', unit: 1, n: 1, title: 'The grid: counting 1 e & a, and what each drum is for', minutes: 30,
    goal: 'Count a bar in sixteen steps, name the job of the kick, snare and hi-hat, and place hits on the grid.',
    topics: ['beats', 'grid', 'counting', 'drum kit'],
    why: [
      p('Every beat ever made sits on a grid. A bar of 4/4 has **4 beats**, and each beat splits into **4 sixteenth notes**: that\'s the 16 steps you see in the beat maker. Once you can count the grid out loud, you can read, write and copy any beat.'),
      p('Ableton\'s free course, Berklee\'s drum programming course and Point Blank\'s beat-making course all start right here, before any notes or chords. Beats come first because rhythm is what people feel first.'),
    ],
    learn: [
      ['1 · Sixteen steps, counted out loud', [
        p('Count each beat as **"1 e & a"**: "1" is the beat, "&" is halfway, "e" and "a" are the quarters in between. A bar goes **1 e & a 2 e & a 3 e & a 4 e & a**. Steps 1, 5, 9 and 13 are the beats (the bold columns in every grid in this course).'),
        beat('pulse', { label: 'Hear the beats (1 2 3 4)' }),
        beat('eighths', { label: 'Now the 8ths (1 & 2 & …)' }),
        beat('sixteenths', { label: 'And every 16th (1 e & a …)' }),
        tip('Count along out loud while each one plays. Counting is the skill every other lesson leans on.'),
      ]],
      ['2 · Three drums, three jobs: low, middle, high', [
        ul('**Kick** (bass drum): the low thump, played by the foot. It\'s the floor the beat stands on and where the bass usually lands.',
          '**Snare**: the middle crack, played by a hand. It\'s the accent people clap along to.',
          '**Hi-hat**: the high tick, the other hand. It\'s the clock that keeps time between the big hits.'),
        p('Sound On Sound\'s classic drum-programming series puts it simply: kick low, snare middle, hat high. Most beats are those three, plus a few extras for colour (clap, rim, open hat, shaker, crash).'),
        beat('roles-kick'), beat('roles-snare'),
        beat('backbeat', { label: 'All three together' }),
        tip('Tap a row\'s name in the grid to mute it. Mute the hat and the beat feels slow; mute the snare and it loses its "clap here"; mute the kick and it floats.'),
      ]],
      ['3 · Two hands, two feet', [
        p('A real drummer has two hands and two feet, so **no more than four sounds hit on the same step** (and only one of the two hands can play a closed hi-hat while the other hits the snare). Beats that follow this rule sound like a person; beats that break it sound like a machine, which is fine in electronic music, but do it on purpose.'),
      ]],
    ],
    how: [
      p('Open **Jam → Beat maker**. The big buttons are the **pads**: tap one to hear it. The **Grid** tab shows the 16 steps per bar as rows (one per drum): tap a box to put a hit there, tap again to take it out.'),
      ul('**Play** plays the loop; **Count-in** (on the edit row) gives you clicks first.',
        '**Click** adds a metronome tick so you can hear the beats.',
        '**Undo** takes back the last thing you did, as many times as you like; **Redo** puts it back.',
        '**Clear** → tap the pads to clear → **Clear these**, when you want a fresh start.',
        'Hold any button for a second: a one-line explanation pops up.'),
    ],
    hear: {
      blocks: [
        p('Close your eyes and count "1 e & a" while this plays. Then work out: on which counts does the kick play? The snare? Tap Show me to check.'),
        beat('backbeat', { hide: true, label: 'Mystery: count it' }),
      ],
      drills: [RHYTHM('clap 8ths and 16ths with the click until it feels easy')],
    },
    mistakes: [
      ['Counting only "1 2 3 4".', 'Count every step: "1 e & a 2 e & a …". You can\'t place a hit on a count you aren\'t saying.'],
      ['Putting a hit on every step "to make it full".', 'A beat is as much the gaps as the hits. Start with less.'],
      ['Six sounds on one step.', 'Two hands, two feet: four at most, unless it\'s on purpose.'],
    ],
    practice: {
      intro: 'Short and hands-on: open the beat maker next to this lesson.',
      goals: [
        ['Count it', [RHYTHM('count 1 e & a out loud for two minutes with the click')]],
        ['Place it', [open('Rebuild the three-drum beat', 'backbeat', 5, 'clear it (Clear → Clear all), then put it back hit by hit from the grid above')]],
        ['Roles', [BM('make a beat with only kick and hat, then add the snare: hear what the snare adds', 5)]],
      ],
      challenge: { ...BM('from an empty grid: kick on 1 and 3, snare on 2 and 4, hat on every 8th, in under two minutes', 5, 'Speed round'), why: 'Placing hits fast is what lets you try ideas before they slip away.' },
    },
    use: [[p('Put the beat on Play and strum one chord along: down on every beat, then down-up on the 8ths. You\'re now locked to the same grid as the drums.')], [open('Strum over the basic beat', 'backbeat', 5, 'one chord, down-strums on the beats')]],
    check: {
      tasks: [
        { skill: 'Apply', ...open('Build kick 1 + 3, snare 2 + 4, hats on 8ths', 'backbeat', 4, 'from an empty grid') },
        { skill: 'Hear', ...RHYTHM('count a 16th-note line without losing your place') },
        { skill: 'Play', ...open('Strum 8ths over it', 'backbeat', 4, 'stay with the hat') },
      ],
      asks: '(1) how a bar of 4/4 is counted in 16ths, (2) the job of the kick, snare and hi-hat, (3) the two-hands-two-feet rule',
      points: ['1 e & a 2 e & a 3 e & a 4 e & a: 16 steps', 'kick = low floor, snare = middle accent, hat = high clock', 'at most four sounds on one step, like a real drummer'],
    },
    deeper: {
      video: { id: '23qiThX93bE', title: 'How To Program Drum Grooves' },
      blocks: [
        p('Rick Beato programs grooves from scratch and talks through why each hit goes where it does.'),
        vid('sOHl4VB5j6Y', 'How to make your first drum beat', 'A step-grid walkthrough: the same grid you have in KGuitar.'),
      ],
    },
  }),
  L({
    id: 'bt1-backbeat', unit: 1, n: 2, title: 'The backbeat and where the kick goes', minutes: 35, builds: ['bt1-grid'],
    goal: 'Write a backbeat (snare on 2 and 4) and move the kick to push, relax or pick up the groove.',
    topics: ['beats', 'backbeat', 'kick placement', 'rock'],
    why: [
      p('Snare on **2 and 4** is called the **backbeat**. It\'s the "clap here" of rock, pop, funk, hip-hop and most music you know. Keep the snare there and you can move the kick around almost anywhere: that\'s where beats get their personality.'),
    ],
    learn: [
      ['1 · The backbeat (steps 5 and 13)', [
        p('Beat 2 is step 5 and beat 4 is step 13. Ableton\'s course teaches it exactly like that: "snare on steps 5 and 13". The kick starts simple: beats 1 and 3 (steps 1 and 9).'),
        beat('backbeat'),
      ]],
      ['2 · Moving the kick', [
        p('Small kick moves change the whole feel. A kick **on the & of 3** (step 11) pushes the bar forward: it\'s the most-used rock beat in the world. A kick **on the a of 4** (step 16) is a **pickup** that leans into the next bar.'),
        beat('backbeat', { vs: 'backbeat-push', label: 'Plain vs pushed' }),
        beat('backbeat-pickup'),
        tip('A kick just before a beat ("anticipation") pushes the groove forward; a kick on the beat feels solid and calm. Choose on purpose.'),
      ]],
      ['3 · Less is more', [
        p('Research on groove (Witek and colleagues, 2014) found that **a medium amount of off-beat rhythm makes people want to move most**. Too plain is boring, too busy loses the pulse. One or two off-beat kicks per bar is usually the sweet spot.'),
        beat('backbeat-push', { vs: 'backbeat-busy', label: 'Sweet spot vs too busy' }),
      ]],
    ],
    how: [
      ul('Grid tab: the snare row\'s steps 5 and 13 (the "2" and "4" columns) make the backbeat.',
        'Try moving one kick at a time: take the kick off step 9 and put it on 11, play, listen.',
        'Two versions to compare? Make part **B** a copy of part **A** (Parts) and change only B: switch between them while it plays.'),
    ],
    hear: {
      blocks: [p('Which kick is moving? Listen, count, then Show me.'), beat('mystery1', { hide: true }), beat('mystery2', { hide: true })],
      drills: [open('Copy mystery beat 2 by ear', 'mystery2', 6, 'build it in the beat maker before you look')],
    },
    mistakes: [
      ['Moving the snare around to make it interesting.', 'Keep the backbeat steady; move the kick instead.'],
      ['Kicks on every 8th.', 'One or two off-beat kicks per bar is the sweet spot.'],
    ],
    practice: {
      intro: 'Five kick patterns, same snare and hat.',
      goals: [
        ['Push', [open('The pushed rock beat', 'backbeat-push', 5, 'then try the push on the & of 1 instead')]],
        ['Pickup', [open('Add a pickup', 'backbeat-pickup', 5, 'then move it to the & of 4: which do you like?')]],
        ['Your own', [BM('write three different kick patterns over the same backbeat; save the one you like best', 10)]],
      ],
      challenge: { ...open('Take the busy one back to groovy', 'backbeat-busy', 6, 'remove kicks one at a time until it grooves'), why: 'Subtraction is the most-used skill in beat making.' },
    },
    use: [[p('Play a riff or a strum over each version. Notice how your strumming wants to follow the kick: where the kick pushes, your strum wants to accent.')], [open('Riff over the pushed beat', 'backbeat-push', 6, 'accent your strum where the kick is')]],
    check: {
      tasks: [
        { skill: 'Apply', ...BM('a backbeat with a pushed kick, from empty', 4) },
        { skill: 'Hear', ...open('Name where the kick moved', 'mystery1', 3, 'count, then check in the grid') },
        { skill: 'Play', ...open('Strum over it, accents with the kick', 'backbeat-push', 4, 'with the mic or just your ear') },
      ],
      asks: '(1) what the backbeat is and its step numbers, (2) what a kick on the & of 3 does, (3) the sweet-spot rule for syncopation',
      points: ['snare on 2 and 4: steps 5 and 13', 'it pushes the bar forward', 'a medium amount of off-beat hits grooves most; too busy loses the pulse'],
    },
    deeper: { video: { id: 'iaXp19vp_6Q', title: 'How to Make a Rock Backbeat' }, blocks: [p('A drummer\'s view of the backbeat: the same counts, played on a kit.')] },
  }),
  L({
    id: 'bt1-tempo', unit: 1, n: 3, title: 'Tempo and four-on-the-floor: speed sets the style', minutes: 30, builds: ['bt1-backbeat'],
    goal: 'Choose a tempo that fits a style and write a four-on-the-floor dance beat.',
    topics: ['beats', 'tempo', 'four on the floor', 'house', 'disco'],
    why: [p('The same pattern at 70 BPM is a ballad and at 160 it\'s punk. Every style lives in a **tempo range**, and choosing the tempo is the first decision of every beat.')],
    learn: [
      ['1 · The same beat, three speeds', [beat('rock-slow'), beat('rock'), beat('rock-fast'),
        p('At fast tempos drummers often thin the hats to quarters (the punk version above): 8ths at 160 BPM sound cluttered.')]],
      ['2 · Tempo ranges (rough guide)', [ul('Ballads and lo-fi: **70–90**', 'Hip-hop / boom-bap: **85–95**', 'Funk: **95–110**', 'Pop and rock: **90–140**', 'House: **118–128**', 'Trap: written **130–150**, felt at half (65–75)', 'Drum & bass: **170–176**', 'Punk and fast metal: **160–200+**'),
        tip('These come from common practice (Native Instruments\' genre guides and drummers\' habits); songs break them all the time. Use them as a starting point.')]],
      ['3 · Four-on-the-floor', [
        p('Put the kick on **every beat** (steps 1, 5, 9, 13) and you get **four-on-the-floor**, the engine of disco, house and techno. The clap or snare still marks 2 and 4, and an **open hi-hat on every "&"** gives the famous lift.'),
        beat('house-closed', { vs: 'house', label: 'Without vs with the off-beat open hat' }),
        beat('disco'),
      ]],
    ],
    how: [ul('Set the tempo with − / + next to Play (hold to go faster), or type it.', 'Open hat is its own pad: put it on the "&" columns (steps 3, 7, 11, 15).', 'Change the **kit** (Sounds) to hear the same beat on 808, 909, studio or rock drums.')],
    hear: { blocks: [p('Fast or slow, dance or rock? Listen, then Show me.'), beat('mystery3', { hide: true })], drills: [open('Rebuild mystery 3', 'mystery3', 5, 'four kicks, two claps, four open hats')] },
    mistakes: [['Picking the tempo last.', 'Pick the style\'s tempo first: the right pattern at the wrong tempo still sounds wrong.'], ['Open hat on the beat.', 'Off-beat ("&") open hats give the lift.']],
    practice: {
      intro: 'One pattern, many tempos; then four-on-the-floor.',
      goals: [
        ['Tempo', [open('The rock beat at 3 tempos', 'rock', 6, 'try 75, 110 and 150: which hats fit each?')]],
        ['House', [open('Build a house beat', 'house', 6, 'then try the kit on 909 and 808')]],
        ['Disco', [open('Disco lift', 'disco', 5, 'mute the open hat and hear the lift vanish')]],
      ],
      challenge: { ...BM('a four-on-the-floor beat at 124 with clap on 2 and 4 and open hats on the &s, from empty in 2 minutes', 4, 'Speed round'), why: 'The house beat is the second skeleton you\'ll use forever.' },
    },
    use: [[p('Play muted 16th-note strums (funk "chk") over the house beat: four-on-the-floor plus guitar scratches is the disco and nu-disco sound.')], [open('Scratch over house', 'house', 6, 'muted 16ths, accent the &s')]],
    check: {
      tasks: [
        { skill: 'Apply', ...BM('a house beat at 124 from empty', 4) },
        { skill: 'Recall', label: 'Say the tempo ranges of house, hip-hop and drum & bass, then check', go: { lesson: 'bt1-tempo' }, minutes: 2, note: 'this lesson' },
        { skill: 'Play', ...open('Play guitar over the disco beat', 'disco', 4, 'accents on the open hats') },
      ],
      asks: '(1) why tempo comes first, (2) what four-on-the-floor is, (3) where the open hat goes and why',
      points: ['each style lives in a tempo range; the wrong tempo sounds wrong', 'kick on every beat (steps 1, 5, 9, 13)', 'on the & s (steps 3, 7, 11, 15): it lifts the groove'],
    },
    deeper: { video: { id: 'NQlBTwvwaAs', title: 'Four on the Floor' }, blocks: [vid('6DNi_bZ_2XA', 'House Drum Patterns', 'More house variations on a step grid.')] },
  }),
]


// =====================================================================================================================
// Unit 2 · Bars, hats and beats by ear (beginner)
// =====================================================================================================================
const U2: CourseLesson[] = [
  L({
    id: 'bt2-bars', unit: 2, n: 1, title: 'Bars and phrases: the two-bar loop', minutes: 30, builds: ['bt1-backbeat'],
    goal: 'Write a two-bar loop where bar 2 answers bar 1, and think in 4- and 8-bar phrases.',
    topics: ['beats', 'bars', 'phrases', 'variation'],
    why: [p('A one-bar loop gets boring fast. Sound On Sound\'s drum programming series suggests working in **two-bar blocks with a varied second bar**: bar 1 asks, bar 2 answers. Music also moves in **phrases of 4 and 8 bars**, and listeners feel those edges even if they can\'t name them.')],
    learn: [
      ['1 · One bar vs two bars', [beat('loop1', { vs: 'loop2', label: 'One bar vs two bars' }),
        p('In the two-bar loop, bar 2 changes only the end: an extra kick, a ghost snare, an open hat leading back to the 1. Small changes at the **end** of a bar point forward to what comes next.')]],
      ['2 · Phrases: 4 and 8 bars', [p('Most songs change something every **4 or 8 bars** (iZotope, Beat Kitchen). Count bars like this: "**1**-2-3-4, **2**-2-3-4, **3**-2-3-4, **4**-2-3-4". The end of bar 4 and bar 8 is where fills and changes go (Unit 7).')]],
    ],
    how: [ul('**Settings** in the beat maker (or the Beat Settings tool) sets the length: 1, 2, 4 or 8 bars. The grid pages through the bars.', 'Copy bar 1 into bar 2, then change only the last beat of bar 2.', 'Parts **A–D** are separate loops (Unit 7 uses them for verse, chorus, bridge and fill).')],
    hear: { blocks: [p('Which bar changes, and on which beat? Listen to a few loops before you look.'), beat('loop2', { hide: true })], drills: [open('Copy the two-bar loop by ear', 'loop2', 6, 'bar 2 first, then check')] },
    mistakes: [['Changing everything in bar 2.', 'Keep most of bar 1 and change the end: the answer should sound related to the question.'], ['A 16-bar loop with no changes at all.', 'Change something small every 4 or 8 bars.']],
    practice: {
      intro: 'Two bars, then four.',
      goals: [['Answer bar 1', [open('Make bar 2 answer', 'loop1', 6, 'set 2 bars, change only beat 4 of bar 2')]], ['Count bars', [RHYTHM('count "1-2-3-4, 2-2-3-4 …" over 8 bars without losing your place')]], ['Four bars', [BM('make 4 bars: bars 1–3 the same, bar 4 ends differently', 8)]]],
      challenge: { ...BM('a 4-bar loop where bar 2 and bar 4 each end differently, in 5 minutes', 5, 'Variation round'), why: 'Tiny endings keep a loop alive for minutes.' },
    },
    use: [[p('Loop the two-bar beat and play a riff that also has a question and an answer: the same first half, a different ending. Drums and guitar now breathe together.')], [open('Riff in two-bar phrases', 'loop2', 6, 'change your ending when the drums do')]],
    check: {
      tasks: [{ skill: 'Apply', ...BM('a two-bar loop with an answering bar 2', 4) }, { skill: 'Hear', ...open('Say which beat of bar 2 changes', 'loop2', 3, 'count, then look') }, { skill: 'Play', ...open('Play a riff in two-bar phrases', 'loop2', 4, 'question, answer') }],
      asks: '(1) why a two-bar loop beats a one-bar loop, (2) where in bar 2 to make the change, (3) how often songs change something',
      points: ['bar 2 answers bar 1, so it stays interesting', 'near the end, pointing to the next bar', 'every 4 or 8 bars'],
    },
    deeper: { video: { id: '1s1eFLGkOOw', title: 'How To Program REALISTIC Drums' }, blocks: [p('Realistic variation from bar to bar, the drummer way.')] },
  }),
  L({
    id: 'bt2-hats', unit: 2, n: 2, title: 'Hi-hats: quarters, 8ths, 16ths, and taking things away', minutes: 30, builds: ['bt2-bars'],
    goal: 'Choose the hi-hat speed that fits the tempo and make a beat better by removing hits.',
    topics: ['beats', 'hi-hats', 'subtraction', 'density'],
    why: [p('The hi-hat sets how **busy** a beat feels. The same kick and snare with quarter, 8th or 16th hats are three different moods. And good rhythm, as Sound On Sound puts it, is "more a matter of **subtraction** than addition".')],
    learn: [
      ['1 · Three speeds', [beat('hats-q'), beat('hats-8'), beat('hats-16'), p('Quarters at fast tempos, 8ths in the middle, 16ths at slow tempos (or with accents so they don\'t sound like a sewing machine).')]],
      ['2 · Subtraction', [beat('cluttered', { vs: 'subtracted', label: 'Cluttered vs subtracted' }), p('The second version has fewer parts and fewer hits, and it grooves more: each sound has room. When a beat feels wrong, try **taking something out** before adding anything.')]],
    ],
    how: [ul('Grid tab: hold a hat step for its options; Erase (edit row) → tap the tambourine pad = that whole sound gone.', 'Clear → tap the pads you want gone → Clear these (This loop).', 'Undo if you took away too much.')],
    hear: { blocks: [p('Mute each part of the cluttered beat in turn (tap its name). Which one hurts the groove most? That\'s the one to keep.'), beat('cluttered')], drills: [open('Subtract until it grooves', 'cluttered', 8, 'remove hits until you like it more')] },
    mistakes: [['16th hats at fast tempos.', 'Quarters or 8ths at 140+.'], ['Adding a part when it doesn\'t feel right.', 'Try removing one first.']],
    practice: {
      intro: 'Same kick and snare, different hats; then the subtraction drill.',
      goals: [['Hat speeds', [open('Swap hat speeds', 'hats-8', 6, 'quarters, 8ths, 16ths at 80, 110 and 150 BPM')]], ['Subtract', [open('The subtraction drill', 'cluttered', 8, 'end with at most 4 parts')]]],
      challenge: { ...open('Fewest hits that still groove', 'subtracted', 6, 'can you remove one more hit and keep it?'), why: 'Knowing what not to play is a pro skill.' },
    },
    use: [[p('Your strumming hand is a hi-hat too. Over a beat with 8th hats, strum 8ths; over quarter hats, try 16th strums: the guitar fills the space the hat left.')], [open('Strum into the hat gaps', 'hats-q', 5, '16th strums over quarter hats')]],
    check: {
      tasks: [{ skill: 'Apply', ...open('Clean up the cluttered beat', 'cluttered', 6, 'four parts or fewer') }, { skill: 'Hear', ...open('Name the hat speed', 'hats-16', 2, 'quarters, 8ths or 16ths?') }, { skill: 'Play', ...open('Fill the hat gaps on guitar', 'hats-q', 4, 'strum 16ths') }],
      asks: '(1) how hat speed changes a beat, (2) which hat speed fits fast tempos, (3) what subtraction means',
      points: ['busier hats feel more urgent', 'quarters or 8ths', 'take hits away to give each sound room'],
    },
    deeper: { video: { id: '-wrOcK88N9o', title: 'How to Program Hi-Hats' }, blocks: [vid('EG7BbBwqzTg', '3 Hi Hat Patterns EVERY Drummer Should Practice', 'Three patterns from a drummer, to copy onto the grid.')] },
  }),
  L({
    id: 'bt2-ear', unit: 2, n: 3, title: 'Beats by ear: listen, count, rebuild', minutes: 40, builds: ['bt2-hats'],
    goal: 'Copy a beat you hear onto the grid: kick and snare first, then hats, then the details.',
    topics: ['beats', 'ear training', 'transcription', 'remakes'],
    why: [p('Ableton\'s course has you recreate famous beats in the very first chapter, and producers call remakes the best practice there is (EDMProd, Roland). Splice\'s routine: **listen at least three times, write out the count, mark each hit, then rebuild it**.')],
    learn: [
      ['1 · The order that works', [ul('**Listen 3 times** without touching anything. Tap your foot on the beats.', '**Snare first**: where does the crack land? Usually 2 and 4 (or 3 in half-time).', '**Kick next**: count "1 e & a" and say each kick\'s count out loud.', '**Hats last**: quarters, 8ths or 16ths? Any open hats?', '**Details**: ghosts, extra percussion, the end of bar 2.')]],
      ['2 · Mystery beats', [beat('mystery1', { hide: true }), beat('mystery2', { hide: true }), beat('mystery3', { hide: true })]],
      ['3 · Songs you love', [p('Pick a song with clear drums. Loop 4–8 bars (YouTube\'s A–B loop in Play, or the Mini video card) and rebuild it in the beat maker in 10–15 minutes (Roland\'s Monday drill). Don\'t chase the exact sound; get the **placement** right.')]],
    ],
    how: [ul('Set the tempo first: tap along with the song, or use the tempo detector in "Match a song\'s vibe" (the film button).', 'Count-in on, Click on, then place the snare, kick and hats.', 'Record it with ● Rec and tap the pads along with the song, then fix hits in the grid.')],
    hear: { blocks: [p('Rebuild each mystery beat before you press Show me.')], drills: [open('Mystery 1', 'mystery1', 5, 'by ear'), open('Mystery 2', 'mystery2', 5, 'by ear')] },
    mistakes: [['Starting with the hi-hat.', 'Snare, then kick, then hats.'], ['Chasing the exact drum sound.', 'Get the placement right; sounds come later.']],
    practice: {
      intro: 'Three by ear this week, from easy to harder.',
      goals: [['Mysteries', [open('Mystery 3', 'mystery3', 5, 'by ear, then check')]], ['A real song', [BM('rebuild 4 bars of a song you like in 15 minutes', 15)]], ['Speed', [BM('another song, 10 minutes this time', 10)]]],
      challenge: { ...BM('rebuild a beat from a song in a style you never play', 15, 'Stretch round'), why: 'Unfamiliar styles teach you the most (Roland\'s Tuesday drill).' },
    },
    use: [[p('Rebuild the drums of a song you play on guitar, then play your part over your rebuilt drums. You\'ll hear exactly where the guitar locks with the kick.')], [LOOP('your song\'s riff over your rebuilt drums')]],
    check: {
      tasks: [{ skill: 'Hear', ...open('Rebuild mystery 2 by ear', 'mystery2', 5, 'without looking') }, { skill: 'Apply', ...BM('rebuild 4 bars of a song in 15 minutes', 15) }, { skill: 'Play', ...LOOP('play your song over your rebuilt beat') }],
      asks: '(1) the order to rebuild a beat in, (2) why listen three times first, (3) what matters more, placement or sound',
      points: ['snare, kick, hats, then details', 'you hear more each time before you commit', 'placement; sounds can be swapped later'],
    },
    deeper: { blocks: [p('Make it a habit: one remake a week, a song just past your level (EDMProd).')] },
  }),
]

// =====================================================================================================================
// Unit 3 · The five skeletons (beginner → intermediate)
// =====================================================================================================================
const U3: CourseLesson[] = [
  L({
    id: 'bt3-skeletons', unit: 3, n: 1, title: 'Five skeletons behind every style', minutes: 35, builds: ['bt2-ear'],
    goal: 'Recognise and write the five kick/snare skeletons most genres are built on.',
    topics: ['beats', 'genres', 'skeletons'],
    why: [p('Twenty-odd styles boil down to **five kick-and-snare skeletons**. Each style is a skeleton plus a tempo, a hat speed, a swing amount and one or two extra hits. Learn the five and new styles stop being a new language.')],
    learn: [
      ['1 · Backbeat', [p('Snare on 2 and 4. Rock, pop, funk, boom-bap, R&B.'), beat('rock')]],
      ['2 · Four-on-the-floor', [p('Kick on every beat. Disco, house, techno, steppers reggae.'), beat('house')]],
      ['3 · Half-time', [p('Snare on 3 only. Trap, dubstep, half-time rock, the reggae one drop.'), beat('halftime')]],
      ['4 · Two-step', [p('Kick on 1 and the & of 3, snare on 2 and 4, at high tempo: drum & bass.'), beat('twostep')]],
      ['5 · Tresillo / clave', [p('3 + 3 + 2: the Latin and Caribbean timeline, also under reggaeton and a lot of pop.'), beat('tresillo')]],
    ],
    how: [ul('Each skeleton is one tap away: Open in beat maker under any grid here.', 'Starters in the beat maker (Studio ▾ → a style) give you a full style version to pull apart.')],
    hear: { blocks: [p('Which skeleton is it? Listen, then Show me.'), beat('halftime', { hide: true }), beat('house', { hide: true })], drills: [open('Rebuild the two-step', 'twostep', 5, 'kick 1 and the & of 3')] },
    mistakes: [['Learning every genre as new.', 'Find its skeleton first, then add the style\'s extras.'], ['Wrong snare place.', 'The snare decides the skeleton: 2 and 4, every beat, or 3.']],
    practice: {
      intro: 'One skeleton a day, like Roland\'s genre drill.',
      goals: [['Build all five', [open('Backbeat', 'rock', 4, 'from memory'), open('Four-on-the-floor', 'house', 4, 'from memory'), open('Half-time', 'halftime', 4, 'from memory')]], ['Two more', [open('Two-step', 'twostep', 4, 'from memory'), open('Tresillo', 'tresillo', 4, 'from memory')]]],
      challenge: { ...BM('all five skeletons from empty in 10 minutes', 10, 'Skeleton race'), why: 'They should come out of your fingers without thinking.' },
    },
    use: [[p('Play the same chord progression over each skeleton. Notice how your strumming changes on its own: driving over four-on-the-floor, laid back over half-time.')], [BAND('one progression over each skeleton')]],
    check: {
      tasks: [{ skill: 'Recall', label: 'Name the five skeletons and their snare places', go: { lesson: 'bt3-skeletons' }, minutes: 2, note: 'this lesson' }, { skill: 'Hear', ...open('Which skeleton?', 'halftime', 2, 'listen first') }, { skill: 'Apply', ...BM('all five from empty', 10) }],
      asks: '(1) the five skeletons, (2) where the snare sits in each, (3) how a style is built from a skeleton',
      points: ['backbeat, four-on-the-floor, half-time, two-step, tresillo/clave', '2 and 4; on 2 and 4 with a kick every beat; 3; 2 and 4 at high tempo; 3+3+2 timeline', 'skeleton + tempo + hats + swing + one or two extra hits'],
    },
    deeper: { video: { id: 'QcCgskHQwqk', title: 'DnB Drums Explained' }, blocks: [vid('4ByDrYQbO_A', 'What Is A Two-Step Beat?')] },
  }),
  L({
    id: 'bt3-halftime', unit: 3, n: 2, title: 'Half-time and the power of one snare', minutes: 30, builds: ['bt3-skeletons'],
    goal: 'Turn any beat half-time by moving the snare, and use it for big, heavy sections.',
    topics: ['beats', 'half-time', 'trap', 'dubstep'],
    why: [p('Move **one snare** and the whole song seems to slow down, without changing the tempo. That\'s half-time: the trick behind trap, dubstep and every "heavy" chorus in rock and metal.')],
    learn: [
      ['1 · Same tempo, half the feel', [beat('twostep', { vs: 'twostep-half', label: 'Two-step vs half-time' }), p('Only the snare moved (from 2 and 4 to 3). The hats still run at full speed, which is why half-time feels heavy **and** busy.')]],
      ['2 · Half-time sections', [p('Beat Kitchen\'s breakdown trick: a half-time section keeps the tempo but moves the snare to beat 3. Rock and metal bands do it for the last chorus or the breakdown.')]],
    ],
    how: [ul('Make part B a copy of A (Parts), then in B move the snare from steps 5 and 13 to step 9.', 'Switch A ↔ B while it plays: full-time to half-time on the bar line.')],
    hear: { blocks: [beat('halftime', { hide: true, label: 'Full-time or half-time?' })], drills: [open('Make it half-time', 'rock', 4, 'move the snare to 3')] },
    mistakes: [['Slowing the tempo to get a heavy feel.', 'Keep the tempo, move the snare to 3.'], ['Thinning the hats too.', 'Keep the hats running: that\'s the contrast.']],
    practice: { intro: 'Every skeleton, half-timed.', goals: [['Rock to half-time', [open('Half-time rock', 'halftime', 5, 'then add a kick before beat 3')]], ['A/B switch', [BM('part A full-time, part B half-time; switch them live', 8)]]], challenge: { ...BM('a verse in full-time and a heavy half-time chorus at the same tempo', 8, 'Section round'), why: 'The most-used energy switch in modern songs.' } },
    use: [[p('Play big open chords once per bar over half-time, then switch to 8th-note chugs over full-time. Same riff, two sizes.')], [open('Half-time chorus', 'halftime', 6, 'whole notes, let them ring')]],
    check: { tasks: [{ skill: 'Apply', ...open('Turn the rock beat half-time', 'rock', 3, 'one move') }, { skill: 'Hear', ...open('Full or half?', 'twostep-half', 2, 'listen') }, { skill: 'Play', ...open('Chords over half-time', 'halftime', 4, 'ringing chords') }], asks: '(1) what makes a beat half-time, (2) why it feels heavy, (3) where songs use it', points: ['the snare moves to beat 3 at the same tempo', 'the backbeat comes half as often while the hats keep going', 'breakdowns, last choruses, trap and dubstep'] },
    deeper: { blocks: [p('Try it on Pocket Band too: Make me a backing track → "half-time rock".')] },
  }),
  L({
    id: 'bt3-clave', unit: 3, n: 3, title: 'Clave and the tresillo: 3 + 3 + 2', minutes: 35, builds: ['bt3-skeletons'],
    goal: 'Play and place the tresillo and the son, rumba and bossa claves, and feel 3-2 vs 2-3.',
    topics: ['beats', 'clave', 'tresillo', 'latin', 'bossa nova'],
    why: [p('The **clave** is a rhythm timeline that the whole band follows in Afro-Cuban and Brazilian music. Its first half, the **tresillo** (3 + 3 + 2), is everywhere: reggaeton, dancehall, pop, even rock riffs. Clutch\'s drummer Jean-Paul Gaster says he asks of every riff: is it 2-3 or 3-2?')],
    learn: [
      ['1 · The tresillo', [p('Count 16ths in groups of **3 + 3 + 2 + 3 + 3 + 2**: hits on steps 1, 4, 7, 9, 12, 15.'), beat('tresillo'), beat('dembow')]],
      ['2 · Son clave 3-2 and 2-3', [p('Son clave over two bars: **3 side** (1, 4, 7) then **2 side** (11, 13). Start on the other bar and it\'s **2-3**. The band, the song and the melody decide which way round.'), beat('son32'), beat('son23')]],
      ['3 · Rumba and bossa', [p('Rumba clave moves the third note one step later (1, 4, 8 | 11, 13): edgier. The bossa nova rim pattern is 1, 4, 7 | 11, 14, over a gentle kick.'), beat('rumba32'), beat('bossa')]],
    ],
    how: [ul('Pads → the Latin kit voices (clave, conga, shaker) are in the kit list; swap Sounds ▾ if a pad shows something else.', 'Bars = 2 for the claves, so both sides fit.')],
    hear: { blocks: [p('3-2 or 2-3? Listen for which bar has three hits.'), beat('son23', { hide: true })], drills: [open('Clap the tresillo, then build it', 'tresillo', 4, 'count 3+3+2')] },
    mistakes: [['Swapping 3-2 and 2-3 in the middle of a song.', 'Pick one and keep it.'], ['Counting the clave in 4s.', 'Count 3 + 3 + 2.']],
    practice: { intro: 'Clap it, then build it.', goals: [['Tresillo', [RHYTHM('clap 3+3+2 against the click')]], ['Claves', [open('Son 3-2', 'son32', 4, 'add a kick on 1'), open('Rumba 3-2', 'rumba32', 4, 'hear the late third note')]], ['Bossa', [open('Bossa nova', 'bossa', 6, 'slow it to 110 and play along')]]], challenge: { ...BM('a beat where the kick plays the tresillo and the snare keeps 2 and 4', 6, 'Mash-up'), why: 'A pop/dancehall favourite: two skeletons at once.' } },
    use: [[p('Play a riff whose accents follow 3+3+2 over the tresillo beat; then play bossa chords (soft thumb bass on the beats, chords on the clave).')], [open('Bossa comping', 'bossa', 8, 'chords with the rim')]],
    check: { tasks: [{ skill: 'Apply', ...BM('son clave 3-2 from memory', 3) }, { skill: 'Hear', ...open('3-2 or 2-3?', 'son23', 2, 'listen first') }, { skill: 'Play', ...open('A tresillo riff', 'tresillo', 4, 'accents on 1, 4, 7') }], asks: '(1) the tresillo count, (2) the son clave 3-2 steps, (3) how rumba differs', points: ['3 + 3 + 2: steps 1, 4, 7', '1, 4, 7 | 11, 13', 'the third note moves one step later (8)'] },
    deeper: { video: { id: 'DZok3MaiiD4', title: 'Clave rhythms for beginners' }, blocks: [vid('nCv1Zu9Iocw', 'Son and Rumba Clave')] },
  }),
]

// =====================================================================================================================
// Unit 4 · Dynamics (intermediate)
// =====================================================================================================================
const U4: CourseLesson[] = [
  L({
    id: 'bt4-velocity', unit: 4, n: 1, title: 'Velocity: three loudness levels and the hi-hat ladder', minutes: 35, builds: ['bt3-skeletons'],
    goal: 'Write beats with accents, normal hits and soft hits, and shape a hi-hat line so it breathes.',
    topics: ['beats', 'velocity', 'dynamics', 'accents', 'hi-hats'],
    why: [p('The number one beginner mistake on every list (MusicRadar, Produce Like A Pro) is **every hit at the same loudness**. Roger Linn, who designed the MPC, ranks **varied hi-hat loudness** as the biggest groove factor after swing. This lesson is the fastest way to make your beats sound real.')],
    learn: [
      ['1 · Three levels', [ul('**Accent** (loud): the hits that matter: snare backbeat, the 1.', '**Normal**: most hits.', '**Soft / ghost**: quiet hits in between that you feel more than hear.'), beat('flat', { vs: 'dynamic', label: 'Flat vs dynamic' })]],
      ['2 · The hi-hat ladder', [p('Splice\'s humanising guide: give the hats the most variation. **Beat 1 loudest, then 3, then 2 and 4, off-beats softest.** Kick and snare vary only a little.'), beat('hat-ladder')]],
      ['3 · Velocity beats randomness', [p('Groove research is clear: quantised beats rate about as groovy as human-played ones, and **random timing jitter doesn\'t help** (Kilchenmann & Senn 2015). Shaping loudness on purpose does. So shape velocity first; leave timing on the grid for now.')]],
    ],
    how: [ul('Grid: **Soft / Normal / Accent** buttons above the rows choose how loud your next tapped step is; hit sizes show loudness.', 'Hold a step for its options: loudness, rolls (×2–×4) and the chance it plays.', 'Recording with the pads: tap harder or softer for different loudness (on a touch screen it uses the press).', 'Tap it in, then **Tighten → Human** gives a natural loudness shape in one tap.')],
    hear: { blocks: [p('Flat or dynamic? Tap between them while it plays.'), beat('dynamic', { vs: 'flat' })], drills: [open('Shape the flat beat', 'flat', 8, 'accents on 1 and the backbeat, soft off-beat hats')] },
    mistakes: [['Every hit at full loudness.', 'Three levels: accent, normal, soft.'], ['Random loudness on everything.', 'A pattern: the ladder for hats, small changes on kick and snare.']],
    practice: { intro: 'Take any beat you made and give it three levels.', goals: [['The ladder', [open('Hi-hat ladder', 'hat-ladder', 4, 'build it on 16ths too')]], ['Fix flat', [open('Make the flat beat breathe', 'flat', 8, 'compare with the dynamic version')]], ['Your beats', [BM('reshape two of your old beats with three levels', 10)]]], challenge: { ...BM('a 16th-hat beat that doesn\'t sound like a sewing machine', 8, 'Ladder round'), why: 'Busy hats only work with shape.' } },
    use: [[p('Your strumming has velocity too: accent the backbeat strums, keep the in-between strums light. Play along and match the drums\' shape.')], [open('Strum with the accents', 'dynamic', 5, 'loud on 2 and 4')]],
    check: { tasks: [{ skill: 'Apply', ...open('Fix the flat beat', 'flat', 5, 'three levels') }, { skill: 'Hear', ...open('Which is dynamic?', 'dynamic', 2, 'listen') }, { skill: 'Play', ...open('Accent with the backbeat', 'dynamic', 4, 'on guitar') }], asks: '(1) the three loudness levels, (2) the hi-hat ladder, (3) why velocity beats random timing', points: ['accent, normal, soft/ghost', '1 loudest, then 3, then 2 and 4, off-beats softest', 'research: shaped loudness adds groove; random jitter doesn\'t'] },
    deeper: { video: { id: '4_Sc8guLunY', title: 'Humanise Your Hi Hats' }, blocks: [vid('f0Gz6q21siI', '2 Tricks to Program More Realistic Hi Hats')] },
  }),
  L({
    id: 'bt4-ghost', unit: 4, n: 2, title: 'Ghost notes: the quiet hits that make funk breathe', minutes: 35, builds: ['bt4-velocity'],
    goal: 'Add soft snare ghost notes around the backbeat without muddying it.',
    topics: ['beats', 'ghost notes', 'funk', 'dynamics'],
    why: [p('Funk drummers fill the gaps around the backbeat with **ghost notes**: very soft snare taps on the "e"s and "a"s. You barely hear them, but take them out and the groove goes stiff.')],
    learn: [
      ['1 · With and without', [beat('funk-noghost', { vs: 'funk', label: 'No ghosts vs ghosts' }), p('Native Instruments\' funk recipe: kicks on 1, the & of 1 and the & of 3, ghosts around the snare, an **open hat on step 15** for the lift.')]],
      ['2 · Too loud is mud', [beat('funk', { vs: 'funk-loudghost', label: 'Soft ghosts vs loud ghosts' }), p('Ghosts must be **much** quieter than the backbeat (around a third of its loudness). Loud ghosts turn into a busy, muddy snare part.')]],
      ['3 · Where they go', [ul('Right before or after a backbeat: the "a" of 1, the "e" of 3, the "a" of 4.', 'Not on top of a kick (two hands, two feet: the ghost hand is free there, but it clutters).', 'Fewer is better: 2–4 per bar.')]],
    ],
    how: [ul('Grid: choose **Soft**, then tap the ghost steps on the snare row.', 'Or a separate "Ghost" pad if your kit has one.', 'Hear them: mute everything but the snare (tap the other names here) to check they\'re quiet.')],
    hear: { blocks: [p('Mute the kick and hats and listen to the snare alone. Count the ghosts.'), beat('funk', { mute: ['kick', 'hat'] })], drills: [open('Add ghosts to the plain funk beat', 'funk-noghost', 6, 'soft, 2–4 per bar')] },
    mistakes: [['Ghosts as loud as the backbeat.', 'About a third of the backbeat\'s loudness.'], ['A ghost on every free step.', '2–4 per bar, near the backbeat.']],
    practice: { intro: 'Ghosts on three beats you already have.', goals: [['Funk', [open('Ghosts on the funk beat', 'funk-noghost', 6, 'then compare with the lesson\'s version')]], ['Boom bap', [open('Ghosts on boom bap', 'boombap', 6, 'one ghost before each snare')]], ['Rock', [open('Ghosts on rock', 'rock', 5, 'one per bar is enough')]]], challenge: { ...BM('a funk beat with ghosts where you can still hear the backbeat clearly', 8, 'Clean ghosts'), why: 'The balance is the whole skill.' } },
    use: [[p('Funk guitar is a drum part: your muted scratches are the guitar\'s ghost notes. Scratch on the ghost steps, stab a chord on the backbeat.')], [open('Scratch with the ghosts', 'funk', 8, '16th motor, stabs on 2 and 4'), { label: 'The funk course', go: { lesson: 'k3-scratch' }, minutes: 10, note: 'scratches and ghost notes on guitar' }]],
    check: { tasks: [{ skill: 'Apply', ...open('Add ghosts', 'funk-noghost', 4, '2–4 per bar, soft') }, { skill: 'Hear', ...open('Loud or soft ghosts?', 'funk-loudghost', 2, 'which one is mud?') }, { skill: 'Play', ...open('Scratch with the ghosts', 'funk', 4, 'on guitar') }], asks: '(1) what a ghost note is, (2) how loud it should be, (3) where ghosts go', points: ['a very soft snare tap between the big hits', 'about a third of the backbeat', 'near the backbeat on e and a; 2–4 per bar'] },
    deeper: { video: { id: 'wT9TFgx7Ju8', title: 'Using Ghost Notes' }, blocks: [vid('qy7OHHjbBEs', 'Funk Drum Beats'), vid('47rP2Y5ve_Y', 'Linear and Stepped Hi-hat Ghost Note Grooves')] },
  }),
  L({
    id: 'bt4-colour', unit: 4, n: 3, title: 'Open hats, percussion and bounce', minutes: 35, builds: ['bt4-ghost'],
    goal: 'Use open/closed hats, shakers and percussion layers to add movement without clutter.',
    topics: ['beats', 'open hat', 'percussion', 'afrobeats', 'shaker'],
    why: [p('Pros add **percussion** (shaker, tambourine, conga) and open hats for movement. Production Expert lists "no percussion, only preset sounds" as a beginner mistake. But each layer needs a job, or it\'s clutter.')],
    learn: [
      ['1 · Open and closed hats talk', [p('An open hat rings until the next closed hat **chokes** it. Put an open hat just before a beat (the "&" or "a") and it pulls the groove forward.'), beat('openclose')]],
      ['2 · Shaker cycles', [p('Audeobox\'s Afrobeats recipe: a shaker on every 16th with a loudness cycle (strong-soft-strong-soft). The goal is "**bounce over impact**".'), beat('afrobeats')]],
      ['3 · One job per layer', [beat('backbeat', { vs: 'perc-layers', label: 'Kit only vs with percussion' }), p('The shaker adds motion, the tambourine adds sparkle on the backbeat. iZotope\'s warning: rides and tambourines can crowd a vocal (or a guitar melody); a soft shaker usually won\'t.')]],
    ],
    how: [ul('Pads: Open hat, Pedal hat, Shaker, Tambourine, Conga are in the kit.', 'Edit pads (Your pads) → **Choke group**: put closed and open hats in the same group so one cuts the other.', 'Use the chance-to-play option (hold a step) on a percussion hit so it doesn\'t play every time round.')],
    hear: { blocks: [p('Mute the shaker, then the conga, in the Afrobeats beat: which one makes the bounce?'), beat('afrobeats')], drills: [open('Add one percussion layer with a job', 'rock', 6, 'shaker or tambourine')] },
    mistakes: [['Open hat on the beat.', 'Just before a beat, on an & or a.'], ['Adding percussion with no job.', 'Motion, sparkle or accent: one job per layer.']],
    practice: { intro: 'Colour three beats.', goals: [['Open/closed', [open('Open hat pulls', 'openclose', 5, 'move the open hat and hear the pull change')]], ['Afrobeats', [open('Bounce', 'afrobeats', 8, 'soft shaker cycle, then a conga')]], ['Choke', [BM('set closed and open hats in one choke group', 5)]]], challenge: { ...BM('a beat with exactly one percussion layer that makes it better', 8, 'One layer'), why: 'Choosing the one layer is better than adding five.' } },
    use: [[p('Over the Afrobeats beat, play light palm-muted single notes or a high-neck riff: let the shaker carry the 16ths so you don\'t have to.')], [open('Afrobeats guitar', 'afrobeats', 8, 'light, bouncy, high on the neck')]],
    check: { tasks: [{ skill: 'Apply', ...BM('open/closed hats in a choke group', 4) }, { skill: 'Hear', ...open('Which layer makes the bounce?', 'afrobeats', 3, 'mute them one by one') }, { skill: 'Play', ...open('Play over the bounce', 'afrobeats', 4, 'light') }], asks: '(1) what a choke does, (2) where an open hat goes, (3) the one-job rule for percussion', points: ['the closed hat cuts the open one', 'just before a beat', 'each layer adds motion, sparkle or accent, or it goes'] },
    deeper: { blocks: [p('Pocket Band\'s drum styles and Pocket Drummer have percussion-heavy grooves to study: open them from the floating cards menu.')] },
  }),
]

// =====================================================================================================================
// Unit 5 · Feel and swing (intermediate)
// =====================================================================================================================
const U5: CourseLesson[] = [
  L({
    id: 'bt5-swing', unit: 5, n: 1, title: 'Swing is a number: 50% to 66%', minutes: 35, builds: ['bt4-velocity'],
    goal: 'Hear and set swing amounts from straight to full triplet, and choose one for a style.',
    topics: ['beats', 'swing', 'feel', 'boom bap'],
    why: [p('Roger Linn built swing into the LM-1 and the MPC: every second 16th lands a little late. On his scale **50% is straight and 66% is a full triplet**; values between "make a rigid beat feel like it moves people". After velocity, swing is the biggest groove tool you have.')],
    learn: [
      ['1 · Hear the steps', [beat('straight16'), beat('swing54'), beat('swing58'), beat('swing62'), beat('swing66'), tip(SWING_KNOB)]],
      ['2 · What each amount is for', [ul('**54%**: loosens straight 16ths without sounding swung (Linn). Great for pop and house.', '**58–62%**: hip-hop, R&B, funk. At 90 BPM Linn finds 62% looser than 66%.', '**66%**: a real shuffle / triplet feel: blues, jazz, some hip-hop.', 'Faster tempos usually swing **less** (jazz research: about 2:1 at 130–140 BPM, 1.6:1 at 170–190).')]],
      ['3 · Straight ruins boom bap', [beat('boombap-straight', { vs: 'boombap', label: 'Straight vs swung' })]],
    ],
    how: [ul('**Tweak** tab → Swing knob (0–100, where 100 = full triplet).', 'Swing moves every second 16th; 8th-note hats only swing if they fall on those steps, so use 16th hats to hear it clearly.', 'Tighten (after tapping a beat in) → Swing sets about 60%.')],
    hear: { blocks: [p('Which swing amount? Straight, a touch, medium or full?'), beat('swing62', { hide: true })], drills: [open('Find the swing you like', 'straight16', 6, 'try 25, 50, 75 and 100 on the knob')] },
    mistakes: [['Swinging everything to 100.', 'Most styles live between 54% and 62%.'], ['Swinging 8th-note hats and hearing nothing.', 'Swing moves 16ths: use 16th hats or 16th kicks to hear it.']],
    practice: { intro: 'Same beat, five swings.', goals: [['Ear', [open('Straight → triplet', 'straight16', 6, 'step through the knob')]], ['Boom bap', [open('Swing the boom bap', 'boombap-straight', 6, 'find the head-nod')]], ['Style', [BM('set swing for house (54), boom bap (58–62) and a shuffle (66)', 8)]]], challenge: { ...open('Guess the swing', 'swing58', 4, 'set the knob by ear, then compare'), why: 'Hearing swing amounts is a producer\'s ear skill.' } },
    use: [[p('Swung drums need swung guitar: play 16th-note strums and let the "e" and "a" land late with the hats. Straight guitar over swung drums sounds wrong.')], [open('Swing your strumming', 'swing58', 6, 'match the hats')]],
    check: { tasks: [{ skill: 'Hear', ...open('Name the swing', 'swing62', 2, 'listen') }, { skill: 'Apply', ...open('Swing the boom bap', 'boombap-straight', 4, 'to about 58%') }, { skill: 'Play', ...open('Swung strums', 'swing58', 4, 'on guitar') }], asks: '(1) what 50% and 66% swing mean, (2) what 54% is good for, (3) how tempo affects swing', points: ['straight; full triplet', 'loosening straight 16ths without sounding swung', 'faster tempos swing less'] },
    deeper: { video: { id: 'xFwWEWcFTmM', title: 'What Is Quintuplet Swing?' }, blocks: [p('Quintuplet swing sits between straight and triplet: a way to think about the in-between amounts.')] },
  }),
  L({
    id: 'bt5-shuffle', unit: 5, n: 2, title: 'Shuffle, lo-fi and laid-back feels', minutes: 35, builds: ['bt5-swing'],
    goal: 'Write a blues shuffle, a lo-fi beat and a neo-soul groove, each with its own feel.',
    topics: ['beats', 'shuffle', 'blues', 'lo-fi', 'neo-soul'],
    why: [p('Three styles that live on feel more than on notes. The shuffle is full triplet swing; lo-fi is soft, swung and a little broken; neo-soul is lazy and warm.')],
    learn: [
      ['1 · The blues shuffle', [beat('shuffle'), p('In KGuitar the shuffle is full swing (100 on the knob) on 8th-note ride or hat hits that fall on swung steps. Drumeo\'s shuffle lessons show the same pattern on a kit. (A true triplet grid would be even more exact: it\'s on the beat maker wish list.)')]],
      ['2 · Lo-fi', [beat('lofi'), ul('Swing around 60–66%, soft velocities, some hat steps left out.', 'A rim layered under the snare.', 'A darker kit (Lo-fi or Vintage).')]],
      ['3 · Neo-soul', [beat('neosoul'), p('Ethan Hein on "Dilla time": the feel comes from **planned** offsets that repeat every bar, never random ones. Lesson 3 of this unit shows how.')]],
    ],
    how: [ul('Kits: Lo-fi, Vintage and Jazz suit these styles (Sounds ▾).', 'Lower the drum volume a little (Mix) so lo-fi sits soft.', 'FX pad → filter for the muffled lo-fi sound.')],
    hear: { blocks: [p('Shuffle, lo-fi or neo-soul?'), beat('neosoul', { hide: true })], drills: [open('Rebuild the shuffle', 'shuffle', 5, 'ride on the swung 8ths')] },
    mistakes: [['A shuffle at 70% swing on the knob.', 'Full swing (100) for a real shuffle: "almost swung" sounds unsure.'], ['Lo-fi as loud as rock.', 'Soft hits, darker kit.']],
    practice: { intro: 'One style a session.', goals: [['Shuffle', [open('Blues shuffle', 'shuffle', 6, 'play a 12-bar over it')]], ['Lo-fi', [open('Lo-fi', 'lofi', 6, 'take out two more hats')]], ['Neo-soul', [open('Neo-soul', 'neosoul', 6, 'add one rim ghost')]]], challenge: { ...BM('a lo-fi beat from empty with its own soft, swung feel', 10, 'Feel round'), why: 'Feel is a choice you can make on purpose.' } },
    use: [[p('Play a 12-bar blues shuffle (the theory course\'s blues lesson) over the shuffle beat; over neo-soul, try slides and soft extended chords (the neo-soul course).')], [open('12-bar over the shuffle', 'shuffle', 8, 'shuffle your strumming too'), { label: 'Neo-soul chords', go: { lesson: 'n1-chords' }, minutes: 10, note: 'the neo-soul course' }]],
    check: { tasks: [{ skill: 'Apply', ...open('A shuffle', 'shuffle', 4, 'full swing') }, { skill: 'Hear', ...open('Which feel?', 'lofi', 2, 'name the style') }, { skill: 'Play', ...open('12-bar over the shuffle', 'shuffle', 5, 'on guitar') }], asks: '(1) how to make a shuffle in KGuitar, (2) three marks of lo-fi, (3) what makes neo-soul feel lazy', points: ['full swing on 8th-note hits on swung steps', 'swing, soft hits, missing hats, a darker kit', 'planned offsets that repeat, and soft, sparse hits'] },
    deeper: { video: { id: 'gt2Sp_iG2hU', title: 'Blues Shuffle Beats' }, blocks: [vid('Ky7jN8QmxDo', 'Lofi Drums Tutorial'), vid('KmVJZf92RtE', 'The REAL Way To Play The Blues')] },
  }),
  L({
    id: 'bt5-pocket', unit: 5, n: 3, title: 'The pocket: timing on purpose (the Dilla idea)', minutes: 35, builds: ['bt5-shuffle'],
    goal: 'Understand what research says about timing, and use planned, repeating offsets instead of random humanise.',
    topics: ['beats', 'pocket', 'microtiming', 'dilla', 'humanize'],
    why: [p('"Humanise" buttons add random timing. The research says that\'s the weakest trick there is: listeners can barely hear shifts under **30 ms**, perfectly quantised beats rated **highest** in one rock study, and shifts of 15–25 ms **early** lowered groove the most. What works is **planned feel that repeats**.')],
    learn: [
      ['1 · What the research says', [ul('Quantised beats rate about as groovy as human-played ones (160 listeners, Senn et al. 2016).', 'Exaggerated or early timing hurts.', 'Experts move a little more to real timing, but only when it\'s consistent (Kilchenmann & Senn 2015).', 'Roger Linn: velocity and swing, not random offsets.')]],
      ['2 · Dilla time', [p('J Dilla\'s famous "drunk" feel was **planned**: some layers straight, some swung, some early or late, and the offsets **identical every bar** (Dan Charnas, via Ethan Hein). Moving a whole snare part a 32nd note **early** gives the limping feel.'),
        p('In KGuitar today you can get close with swing on the hats and the kick played in by hand (● Rec, then don\'t Tighten). A per-row "push/pull" control is on the beat maker wish list so this can be done exactly.')]],
      ['3 · Behind and ahead', [p('"Laid back" = the snare a touch behind the beat (relaxed, heavy). "On top" = a touch ahead (urgent). Rock drummers often play the snare slightly late; keep the kick on the grid so the floor stays solid.')]],
    ],
    how: [ul('Record by hand: ● Rec with Count-in, tap the pads, then choose **Tighten → Human** (a touch of swing and natural loudness) or keep your own timing.', 'Swing on the Tweak tab affects all 16ths; for different swing per part, put one part in a layer recorded by hand.')],
    hear: { blocks: [beat('boombap-straight', { vs: 'boombap', label: 'Grid vs swung' }), p('Same notes: only the feel changed.')], drills: [BM('record a beat by hand, then compare it with Tighten → Straight', 8)] },
    mistakes: [['Random humanise on everything.', 'Planned, repeating feel: swing, velocity, a consistent push or pull.'], ['Pushing the kick off the grid.', 'Keep the kick (and crashes) on the grid; feel the snare and hats.']],
    practice: { intro: 'Feel experiments.', goals: [['Hand-played', [BM('tap a beat in by hand three times, keep the best pass', 10)]], ['Compare', [open('Straight vs swung', 'boombap-straight', 5, 'set swing to taste')]]], challenge: { ...BM('a neo-soul beat where only the hats swing (record them by hand over a straight kick and snare)', 10, 'Layered feel'), why: 'Different feels per layer is the Dilla idea.' } },
    use: [[p('Play behind the beat on purpose: strum a touch late over a laid-back groove, then on top over an urgent one. Your guitar has a pocket too.')], [open('Lay back on guitar', 'neosoul', 6, 'a touch late, every time')]],
    check: { tasks: [{ skill: 'Recall', label: 'Say what the research found about random timing', go: { lesson: 'bt5-pocket' }, minutes: 2, note: 'this lesson' }, { skill: 'Apply', ...BM('a hand-played layer over a quantised kick', 6) }, { skill: 'Play', ...open('Play laid back', 'neosoul', 4, 'on guitar') }], asks: '(1) what research says about random timing, (2) what made the Dilla feel work, (3) what to keep on the grid', points: ['it doesn\'t add groove; early and exaggerated shifts hurt', 'planned offsets that repeat every bar', 'the kick and crashes'] },
    deeper: { video: { id: 'tB1B8vOZxRM', title: 'J-Dilla Inspired Hip Hop Beat' }, blocks: [vid('NqeioKu9StA', 'Drums SWING like J DILLA'), vid('9vmCuJBCs-c', 'Realistic Drum Grooves, No MPC')] },
  }),
]

export const BEATS: CourseLesson[] = [...U1, ...U2, ...U3, ...U4, ...U5]
