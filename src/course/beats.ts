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
    id: 'bt1-start', unit: 1, n: 1, title: 'Start here: meet the beat maker', minutes: 20,
    goal: 'Make your first beat in ten minutes, and know where everything in the beat maker is.',
    topics: ['beats', 'grid', 'counting', 'drum kit', 'beat maker', 'first beat'],
    why: [
      p('You\'ve never made a beat? Perfect: this lesson assumes nothing. By the end you\'ll have made a real rock beat, played it, changed it, fixed a mistake and saved it. Every other lesson builds on these few moves.'),
      p('Each **Do it with me** below opens the beat maker as a floating window over this page and lights up the exact button to tap. It waits until you\'ve really done it. You can\'t get lost, and you can\'t break anything: **Undo** takes back anything.'),
    ],
    learn: [
      ['1 · The window', [
        p('The beat maker floats over the lesson like your other floating windows: drag its bar to move it, drag the corner (◢) to make it bigger, **◐** fades it so you can read the lesson underneath, **–** shrinks it to a bubble (it keeps playing), **↗** opens it full screen.'),
        tip('On the Fold\'s cover screen, make the window as tall as you can, or tap ↗ for the full screen. On the inner screen and the tablet it fits beside the lesson.'),
      ]],
      ['2 · Your first beat', [
        { tour: 'first-beat' },
        p('What you just did: **Kick** on beats 1 and 3, **Snare** on 2 and 4, **Hi-hat** on every 8th. That\'s the most-used beat in the world. Everything else is a variation of it.'),
      ]],
      ['3 · Where things are', [
        ul('**Top row**: ▶ Play, ● Rec (play the pads in live), the tempo (− 90 +) and the key.',
          '**Sounds ▾ / Studio ▾ / AI & Band ▾ / FX & Export ▾**: menus that open tool windows (the step grid, the mixer, the song timeline, saving…).',
          '**The edit row**: Undo, Redo, Clear, Erase, Count-in, Click, Beatbox it, Hum bass.',
          '**Clips & Scenes** (left): the parts of a song. **Pads** (right): tap to hear and play.'),
        p('Hold any button for a second and a one-line explanation pops up.'),
      ]],
      ['4 · Fix it, change it, keep it', [{ tour: 'edit-tools' }, { tour: 'tempo-key' }, { tour: 'save-export' }]],
    ],
    how: [p('Every lesson in this course has a **Do it with me** for its beat maker part, plus beats you can play right in the lesson and **Open in beat maker** to change them. Use the floating window for both.')],
    hear: { blocks: [beat('backbeat', { label: 'The beat you made' }), beat('rock', { label: 'The same idea, played by a rock kit' })], drills: [open('Make it again from empty', 'backbeat', 4, 'from memory, no guide')] },
    mistakes: [['Trying to learn every button first.', 'Make a beat first; learn the rest as you need it.'], ['Worrying about breaking it.', 'Undo takes back anything, as many steps as you like.'], ['Working in a tiny window.', 'Make the window big, or tap ↗ for the full screen.']],
    practice: {
      intro: 'Three short goals. Do them today; they take ten minutes.',
      goals: [['Your first beat', [{ label: 'Do it with me: Your first beat (step 2 of this lesson)', go: { lesson: 'bt1-start' }, minutes: 5, goal: 'finish the guided tour', note: 'this lesson' }]], ['From memory', [open('Rock beat from empty', 'backbeat', 4, 'no guide this time')]], ['Make it yours', [BM('change one kick and one hi-hat, then save it with a name', 5)]]],
      challenge: { ...BM('make the beat, change the tempo to 120, save it, all in under 3 minutes', 3, 'Speed round'), why: 'Doing it fast means you know it.' },
    },
    use: [[p('Put the beat on at 80 BPM and strum one chord on every beat (1 2 3 4), then on every 8th (1 & 2 &). That\'s your first jam over your own beat.')], [LOOP('strum over your first beat')]],
    check: {
      tasks: [{ skill: 'Apply', ...open('The rock beat from empty', 'backbeat', 3, 'kick 1 and 3, snare 2 and 4, hats on 8ths') }, { skill: 'Hear', ...open('Kick or snare?', 'roles-kick', 2, 'name what you hear') }, { skill: 'Play', ...BM('strum one chord on each beat over your beat', 4) }],
      asks: '(1) where the kick and snare go in the most common beat, (2) how to take back a mistake, (3) how to save a beat',
      points: ['kick on 1 and 3, snare on 2 and 4, hi-hat on the 8ths', 'Undo (as many steps as you like); Redo puts it back', 'FX & Export → Export WAV & Saved Beats → name it → Save'],
    },
    deeper: { blocks: [p('Next lesson: the grid in detail, counting 1 e & a and what each drum is for.')] },
  }),
  L({
    id: 'bt1-grid', unit: 1, n: 2, builds: ['bt1-start'], title: 'The grid: counting 1 e & a, and what each drum is for', minutes: 30,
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
      { tour: 'first-beat' },
      p('The beat maker opens as a floating window over this lesson (move it, resize it from the corner, fade it with ◐, or shrink it to a bubble). The big buttons are the **pads**: tap one to hear it. **Studio ▾ → Step Sequencer Grid** shows the 16 steps per bar as rows (one per drum): tap a box to put a hit there, tap again to take it out.'),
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
    id: 'bt1-backbeat', unit: 1, n: 3, title: 'The backbeat and where the kick goes', minutes: 35, builds: ['bt1-grid'],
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
    how: [{ tour: 'beatbox' }, 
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
    id: 'bt1-tempo', unit: 1, n: 4, title: 'Tempo and four-on-the-floor: speed sets the style', minutes: 30, builds: ['bt1-backbeat'],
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
    how: [{ tour: 'tempo-key' }, ul('Set the tempo with − / + next to Play (hold to go faster), or type it.', 'Open hat is its own pad: put it on the "&" columns (steps 3, 7, 11, 15).', 'Change the **kit** (Sounds) to hear the same beat on 808, 909, studio or rock drums.')],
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
    how: [{ tour: 'bars-copy' }, ul('**FX & Export ▾ → Settings & Quantize → Bars** sets the length: 1, 2, 4 or 8 bars. In the **Studio ▾ → Step Sequencer Grid**, **Bar 1 / Bar 2** buttons page through them.', '**Copy Bar 1→All**, then change only the last beat of bar 2.', 'The rows of **Clips & Scenes** (Intro, Verse, Chorus…) are separate parts; Unit 7 puts them in order with the **Song timeline**.')],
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
    how: [{ tour: 'edit-tools' }, ul('Grid tab: hold a hat step for its options; Erase (edit row) → tap the tambourine pad = that whole sound gone.', 'Clear → tap the pads you want gone → Clear these (This loop).', 'Undo if you took away too much.')],
    hear: { blocks: [p('Mute each part of the cluttered beat in turn (tap its name). Which one hurts the groove most? That\'s the one to keep.'), beat('cluttered')], drills: [open('Subtract until it grooves', 'cluttered', 8, 'remove hits until you like it more')] },
    mistakes: [['16th hats at fast tempos.', 'Quarters or 8ths at 140+.'], ['Adding a part when it doesn\'t feel right.', 'Try removing one first.']],
    practice: {
      intro: 'Same kick and snare, different hats; then the subtraction drill.',
      goals: [['Hat speeds', [open('Swap hat speeds', 'hats-8', 6, 'quarters, 8ths, 16ths at 80, 110 and 150 BPM')]], ['Subtract', [open('The subtraction drill', 'cluttered', 8, 'end with at most 4 parts')]], ['Feel it', [open('Hats with accents', 'hats-16', 4, 'loud on the beat, soft in between')]]],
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
    how: [{ tour: 'record-pads' }, ul('Set the tempo first: tap along with the song, or use the tempo detector in "Match a song\'s vibe" (the film button).', 'Count-in on, Click on, then place the snare, kick and hats.', 'Record it with ● Rec and tap the pads along with the song, then fix hits in the grid.')],
    hear: { blocks: [p('Rebuild each mystery beat before you press Show me.')], drills: [open('Mystery 1', 'mystery1', 5, 'by ear'), open('Mystery 2', 'mystery2', 5, 'by ear')] },
    mistakes: [['Starting with the hi-hat.', 'Snare, then kick, then hats.'], ['Chasing the exact drum sound.', 'Get the placement right; sounds come later.']],
    practice: {
      intro: 'Three by ear this week, from easy to harder.',
      goals: [['Train your ears', [{ label: 'Beat ear training: Where\'s the kick?, then Straight or swung?', go: { tool: 'beatear' }, minutes: 8, goal: '80% or more on both' }]], ['Mysteries', [open('Mystery 3', 'mystery3', 5, 'by ear, then check')]], ['A real song', [BM('rebuild 4 bars of a song you like in 15 minutes', 15)]], ['Speed', [BM('another song, 10 minutes this time', 10)]]],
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
    how: [ul('Each skeleton is one tap away: **Open in beat maker** under any grid here.', 'Full style versions to pull apart: **FX & Export ▾ → Settings & Quantize → Start from a preset style**, or **Studio ▾ → Beat Helper & Coach** → a style.')],
    hear: { blocks: [p('Which skeleton is it? Listen, then Show me.'), beat('halftime', { hide: true }), beat('house', { hide: true })], drills: [open('Rebuild the two-step', 'twostep', 5, 'kick 1 and the & of 3')] },
    mistakes: [['Learning every genre as new.', 'Find its skeleton first, then add the style\'s extras.'], ['Wrong snare place.', 'The snare decides the skeleton: 2 and 4, every beat, or 3.']],
    practice: {
      intro: 'One skeleton a day, like Roland\'s genre drill.',
      goals: [['Build all five', [open('Backbeat', 'rock', 4, 'from memory'), open('Four-on-the-floor', 'house', 4, 'from memory'), open('Half-time', 'halftime', 4, 'from memory')]], ['Two more', [open('Two-step', 'twostep', 4, 'from memory'), open('Tresillo', 'tresillo', 4, 'from memory')]], ['Name them by ear', [{ label: 'Beat ear training: Which style?', go: { tool: 'beatear' }, minutes: 6, goal: '5 of 6 right' }]]],
      challenge: { ...BM('all five skeletons from empty in 10 minutes', 10, 'Skeleton race'), why: 'They should come out of your fingers without thinking.' },
    },
    use: [[p('Play the same chord progression over each skeleton. Notice how your strumming changes on its own: driving over four-on-the-floor, laid back over half-time.')], [BAND('one progression over each skeleton')]],
    check: {
      tasks: [{ skill: 'Recall', label: 'Name the five skeletons and their snare places', go: { lesson: 'bt3-skeletons' }, minutes: 2, note: 'this lesson' }, { skill: 'Hear', ...open('Which skeleton?', 'halftime', 2, 'listen first') }, { skill: 'Apply', ...BM('all five from empty', 10) }, { skill: 'Play', ...open('Riff over a skeleton', 'rock', 4, 'your own riff, locked to the kick') }],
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
    how: [ul('Make your full-time beat, then **Studio ▾ → Song timeline → Keep my beat as Verse**.', 'In the **Studio ▾ → Step Sequencer Grid** move the snare from boxes 5 and 13 to box 9, then **Keep my beat as Chorus**.', 'Tap **▶ Verse** and **▶ Chorus** while it plays: full-time to half-time on the bar line.')],
    hear: { blocks: [beat('halftime', { hide: true, label: 'Full-time or half-time?' })], drills: [open('Make it half-time', 'rock', 4, 'move the snare to 3')] },
    mistakes: [['Slowing the tempo to get a heavy feel.', 'Keep the tempo, move the snare to 3.'], ['Thinning the hats too.', 'Keep the hats running: that\'s the contrast.']],
    practice: { intro: 'Every skeleton, half-timed.', goals: [['Rock to half-time', [open('Half-time rock', 'halftime', 5, 'then add a kick before beat 3')]], ['A/B switch', [BM('part A full-time, part B half-time; switch them live', 8)]], ['Hear it', [open('Full or half?', 'twostep-half', 3, 'listen, then say which')]]], challenge: { ...BM('a verse in full-time and a heavy half-time chorus at the same tempo', 8, 'Section round'), why: 'The most-used energy switch in modern songs.' } },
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
    how: [ul('Pads → the Latin kit voices (clave, conga, shaker) are in the kit list; swap Sounds ▾ if a pad shows something else.', 'Bars = 2 (FX & Export ▾ → Settings & Quantize) for the claves, so both sides fit.')],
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
    how: [{ tour: 'loud-soft' }, ul('Grid: **Soft / Normal / Accent** buttons above the rows choose how loud your next tapped step is; hit sizes show loudness.', 'Hold a box (don\'t just tap) for its quick repeats (×2–×4) and the chance it plays.', 'Recording with the pads: tap harder or softer for different loudness (on a touch screen it uses the press).', 'Tap it in, then **Tighten → Human** gives a natural loudness shape in one tap.')],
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
    how: [ul('**Studio ▾ → Step Sequencer Grid**: choose **Soft**, then tap the ghost boxes on the snare row.', 'Or a separate "Ghost" pad if your kit has one.', 'Hear them: mute everything but the snare (tap the other names here) to check they\'re quiet.')],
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
    how: [ul('Pads: Open hat, Pedal hat, Shaker, Tambourine, Conga are in the kit.', '**Sounds ▾ → 16-Pad Sampler & Mic → Edit pads → Choke group**: put closed and open hats in the same group so one cuts the other.', 'Hold a box in the **Studio ▾ → Step Sequencer Grid** and set its **chance** below 100% so a percussion hit doesn\'t play every time round.')],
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
    how: [{ tour: 'swing' }, ul('**FX & Export ▾ → Settings & Quantize → Swing** (0–100, where 100 = full triplet).', 'Swing moves every second 16th; 8th-note hats only swing if they fall on those steps, so use 16th hats to hear it clearly.', 'Tighten (after tapping a beat in) → Swing sets about 60%.')],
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
      ['1 · The blues shuffle', [beat('shuffle'), p('In KGuitar the shuffle is full swing (100 on the knob) on 8th-note ride or hat hits that fall on swung steps. Drumeo\'s shuffle lessons show the same pattern on a kit. Even more exact: **Time → 4/4 in triplets** (Settings & Quantize) gives a real triplet grid, the **Do it with me** below shows how.')]],
      ['2 · Lo-fi', [beat('lofi'), ul('Swing around 60–66%, soft velocities, some hat steps left out.', 'A rim layered under the snare.', 'A darker kit (Lo-fi or Vintage).')]],
      ['3 · Neo-soul', [beat('neosoul'), p('Ethan Hein on "Dilla time": the feel comes from **planned** offsets that repeat every bar, never random ones. Lesson 3 of this unit shows how.')]],
    ],
    how: [{ tour: 'time' }, ul('Kits: Lo-fi, Vintage and Jazz suit these styles (Sounds ▾).', 'Lower the drum volume a little (Mix) so lo-fi sits soft.', 'FX pad → filter for the muffled lo-fi sound.')],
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
        p('In KGuitar: **Studio ▾ → Step Sequencer Grid → Push / pull** slides each drum a few milliseconds early or late, exactly. Swing on the hats and a kick played in by hand (● Rec, then don\'t Tighten) gets you the rest of the way.')]],
      ['3 · Behind and ahead', [p('"Laid back" = the snare a touch behind the beat (relaxed, heavy). "On top" = a touch ahead (urgent). Rock drummers often play the snare slightly late; keep the kick on the grid so the floor stays solid.')]],
    ],
    how: [{ tour: 'pocket' }, ul('Record by hand: ● Rec with Count-in, tap the pads, then choose **Tighten → Human** (a touch of swing and natural loudness) or keep your own timing.', '**Swing** (FX & Export ▾ → Settings & Quantize) moves all the 16ths; **Push / pull** in the **Studio ▾ → Step Sequencer Grid** moves one drum early or late.')],
    hear: { blocks: [beat('boombap-straight', { vs: 'boombap', label: 'Grid vs swung' }), p('Same notes: only the feel changed.')], drills: [BM('record a beat by hand, then compare it with Tighten → Straight', 8)] },
    mistakes: [['Random humanise on everything.', 'Planned, repeating feel: swing, velocity, a consistent push or pull.'], ['Pushing the kick off the grid.', 'Keep the kick (and crashes) on the grid; feel the snare and hats.']],
    practice: { intro: 'Feel experiments.', goals: [['Hand-played', [BM('tap a beat in by hand three times, keep the best pass', 10)]], ['Compare', [open('Straight vs swung', 'boombap-straight', 5, 'set swing to taste')]], ['Push and pull', [BM('make the snare 15–25 ms late with Push / pull, then flip it on and off', 6)]]], challenge: { ...BM('a neo-soul beat where only the hats swing (record them by hand over a straight kick and snare)', 10, 'Layered feel'), why: 'Different feels per layer is the Dilla idea.' } },
    use: [[p('Play behind the beat on purpose: strum a touch late over a laid-back groove, then on top over an urgent one. Your guitar has a pocket too.')], [open('Lay back on guitar', 'neosoul', 6, 'a touch late, every time')]],
    check: { tasks: [{ skill: 'Recall', label: 'Say what the research found about random timing', go: { lesson: 'bt5-pocket' }, minutes: 2, note: 'this lesson' }, { skill: 'Apply', ...BM('a hand-played layer over a quantised kick', 6) }, { skill: 'Play', ...open('Play laid back', 'neosoul', 4, 'on guitar') }], asks: '(1) what research says about random timing, (2) what made the Dilla feel work, (3) what to keep on the grid', points: ['it doesn\'t add groove; early and exaggerated shifts hurt', 'planned offsets that repeat every bar', 'the kick and crashes'] },
    deeper: { video: { id: 'tB1B8vOZxRM', title: 'J-Dilla Inspired Hip Hop Beat' }, blocks: [vid('NqeioKu9StA', 'Drums SWING like J DILLA'), vid('9vmCuJBCs-c', 'Realistic Drum Grooves, No MPC')] },
  }),
]


// =====================================================================================================================
// Unit 6 · Syncopation and rolls (intermediate)
// =====================================================================================================================
const U6: CourseLesson[] = [
  L({
    id: 'bt6-sync', unit: 6, n: 1, title: 'The syncopation sweet spot', minutes: 30, builds: ['bt5-swing'],
    goal: 'Use off-beat hits to make a beat groove more, and stop before the pulse gets lost.',
    topics: ['beats', 'syncopation', 'groove', 'anticipation'],
    why: [p('Witek and colleagues (2014) played 50 funk breaks to 66 listeners: **medium syncopation** made people want to move most; too little or too much rated lower (an upside-down U). A 2019 study with 201 people found the same. It\'s the clearest rule in groove research.')],
    learn: [
      ['1 · Low, medium, high', [beat('sync-low'), beat('sync-mid'), beat('sync-high')]],
      ['2 · How to add syncopation', [ul('A **kick anticipation**: a kick on the "a" just before a beat (step 8 or 16) pushes forward.', 'A kick on an "&" instead of the beat.', 'A ghost or open hat on an "e" or "a".', 'Leaving a strong beat **empty** (the one drop leaves beat 1 empty!).')]],
      ['3 · When to stop', [p('If you can\'t clap the beat any more, you\'ve gone too far. Keep at least the backbeat (or the kick on 1) as an anchor.')]],
    ],
    how: [ul('Use the "chance to play" option (hold a step) for an off-beat kick that only plays sometimes: variety without clutter.', 'Keep two versions as two scenes (Song timeline → Keep my beat as Verse, then Chorus) and flip ▶ Verse / ▶ Chorus to hear which grooves more.')],
    hear: { blocks: [beat('sync-mid', { vs: 'sync-high', label: 'Sweet spot vs too much' })], drills: [open('Pull the high one back', 'sync-high', 6, 'add an anchor until you can clap it')] },
    mistakes: [['Syncopating everything.', 'Keep an anchor: the backbeat or the 1.'], ['Never leaving the beat.', 'One or two off-beat hits per bar wake it up.']],
    practice: { intro: 'From boring to busy and back to the middle.', goals: [['Add', [open('Wake up the plain beat', 'sync-low', 6, 'two off-beat hits only')]], ['Pull back', [open('Calm the busy beat', 'sync-high', 6, 'until you can clap it')]], ['Chance', [BM('one kick with a 50% chance to play', 5)]]], challenge: { ...BM('the most syncopated beat you can still clap along to', 8, 'Edge round'), why: 'Finding the edge teaches you where the sweet spot is.' } },
    use: [[p('Syncopate your riff instead: keep the drums simple and put your chord stabs on the "&"s. Guitar and drums share the syncopation budget.')], [open('Syncopated strums over a plain beat', 'sync-low', 6, 'stabs on the &s')]],
    check: { tasks: [{ skill: 'Apply', ...open('Make it groove', 'sync-low', 4, 'two off-beat hits') }, { skill: 'Hear', ...open('Which is the sweet spot?', 'sync-mid', 2, 'listen') }, { skill: 'Play', ...open('Syncopate on guitar', 'sync-low', 4, 'stabs on the &s') }], asks: '(1) what the research found, (2) three ways to add syncopation, (3) how to know you went too far', points: ['medium syncopation grooves most', 'anticipations, kicks on &s, ghosts, leaving a beat empty', 'you can\'t clap it any more'] },
    deeper: { blocks: [p('Read: Witek et al. 2014, "Syncopation, body-movement and pleasure in groove music" (PLoS ONE, free online).')] },
  }),
  L({
    id: 'bt6-rolls', unit: 6, n: 2, title: 'Rolls, trap hats and the 808', minutes: 35, builds: ['bt6-sync'],
    goal: 'Write trap: a half-time clap, hi-hat rolls in 32nds and triplets, and an 808 that follows the kick.',
    topics: ['beats', 'trap', 'hi-hat rolls', '808', 'ratchet'],
    why: [p('Trap is half-time (clap on beat 3) at 130–150 BPM, and its signature is the **hi-hat roll**: one hat turned into a quick burst. Native Instruments\' trap recipe: 8th-note hats where some become three-note 32nd rolls.')],
    learn: [
      ['1 · Rolls vs no rolls', [beat('trap-norolls', { vs: 'trap', label: 'No rolls vs rolls' }), p('The numbers in the grid (2, 3, 4) are rolls: that many hits squeezed into one step.')]],
      ['2 · Kinds of roll', [ul('**×2 in a step** = 32nd notes: the classic trap roll.', '**×3 in a step** = a fast triplet burst.', '**×4** = a buzz.', 'Use them at the **end** of a phrase or before the clap, not everywhere.')]],
      ['3 · The 808', [p('The 808 is a long, low bass-drum note with a pitch. It **follows the kick** and holds; give it notes in your key (the Bass lane). The original 808 kick is close to a **50 Hz** sine; on phone speakers add some grit (FX) so it\'s heard (iZotope).')]],
    ],
    how: [{ tour: 'rolls' }, ul('Hold a hat step → **Roll ×2 / ×3 / ×4**.', 'Kit: **808** (Sounds ▾).', 'Bass lane: play or hum the 808 line (Hum bass on the edit row) and keep its notes on the kick steps.')],
    hear: { blocks: [beat('trap', { mute: ['hat'], label: 'Trap without hats' }), beat('trap')], drills: [open('Add rolls', 'trap-norolls', 6, 'two rolls per two bars')] },
    mistakes: [['Rolls on every beat.', 'One or two per phrase, leading into the clap or the next bar.'], ['An 808 that ignores the kick.', 'The 808 starts with the kick.']],
    practice: { intro: 'Trap in three steps.', goals: [['Skeleton', [open('Half-time clap + kick', 'trap-norolls', 5, 'clap on 3')]], ['Rolls', [open('Rolls', 'trap', 6, 'move them, then try ×3')]], ['808', [open('808 with the kick', 'trap', 8, 'change the bass notes, keep them on kicks')]]], challenge: { ...BM('a trap beat from empty with rolls and an 808 line, in 10 minutes', 10, 'Trap round'), why: 'The full style from scratch.' } },
    use: [[p('Over trap, guitar works best sparse: a clean arpeggio or a melody with space, high on the neck, so the 808 owns the low end.')], [open('Clean arpeggios over trap', 'trap', 8, 'high and sparse')]],
    check: { tasks: [{ skill: 'Apply', ...open('Add two rolls', 'trap-norolls', 4, '×2 and ×3') }, { skill: 'Hear', ...open('Rolls or not?', 'trap', 2, 'count them') }, { skill: 'Play', ...open('Guitar over trap', 'trap', 4, 'high and sparse') }], asks: '(1) where the clap goes in trap, (2) what a ×2 roll is, (3) how the 808 relates to the kick', points: ['beat 3 (half-time)', 'two hits in one 16th step: 32nd notes', 'it starts with the kick and holds a note in the key'] },
    deeper: { video: { id: 'jZ0rXewAKEg', title: 'Ultimate Trap Drum Tutorial in 4 minutes' }, blocks: [vid('Q2aK5LobRhc', 'How Southside does hi hats'), vid('d-fuAEu1-EE', '5 Tips: Working With 808s')] },
  }),
  L({
    id: 'bt6-poly', unit: 6, n: 3, title: 'Cross-rhythms, polymeter and odd groupings', minutes: 35, builds: ['bt6-sync'],
    goal: 'Hear and write groups of three over four, and a short loop running against a long one.',
    topics: ['beats', 'polyrhythm', 'polymeter', 'odd meters', 'prog'],
    why: [p('Prog, math rock, Afro-Cuban music and a lot of electronic music get their hypnotic pull from **cycles that don\'t line up**: a pattern of 3 over a beat of 4, or a 12-step loop over a 16-step loop that only meets again every few bars.')],
    learn: [
      ['1 · Three over four', [p('Accent every **third** 16th (steps 1, 4, 7, 10, 13, 16) while the backbeat keeps 4: a cross-rhythm.'), beat('poly3')]],
      ['2 · Polymeter: different loop lengths', [p('Give one row its **own length**. A 12-step hat pattern over a 16-step beat comes back to line up every 48 steps (3 bars).'), beat('polymeter')]],
      ['3 · Odd meters', [ul('**5/4** = 3 + 2 beats (20 steps).', '**7/8** = 2 + 2 + 3 eighths (14 steps).', 'Count the groups, not the numbers: "1-2-3 1-2".'), p('In KGuitar: **FX & Export ▾ → Settings & Quantize → Time** sets 5/4 or 7/8 (also 3/4, 6/8 and triplets); the grid counts the groups for you. A row\'s own Loop length gives polymeters on top.')]],
    ],
    how: [ul('**Studio ▾ → Step Sequencer Grid** → **Row tools** → a row\'s **Loop** makes it cycle on its own (3, 5, 6, 7, 12 … boxes) against the bar.', 'Set Bars to 4 (Settings & Quantize) so you can see the cycle come back round.')],
    hear: { blocks: [beat('poly3', { mute: ['kick', 'hat'], label: 'Just the 3-group and the snare' })], drills: [open('Make your own cross-rhythm', 'poly3', 6, 'try groups of 5 instead')] },
    mistakes: [['Everything in odd groups.', 'Keep one part steady (the backbeat) so the ear can feel the cross.'], ['Losing the 1.', 'Put a crash or a kick on the 1 so the cycle has a home.']],
    practice: { intro: 'Three experiments.', goals: [['3 over 4', [open('Cross-rhythm', 'poly3', 5, 'cowbell in 3s')]], ['Polymeter', [open('12 over 16', 'polymeter', 6, 'change the hat row length to 10')]], ['5/4 feel', [RHYTHM('clap 3+2 groups over a steady click')]]], challenge: { ...BM('a beat with one row in groups of 5 that still grooves', 8, 'Odd round'), why: 'The pull of an odd cycle over a steady one.' } },
    use: [[p('Play a riff in groups of three 16ths over a plain 4/4 beat: the classic prog/djent trick. The theory course\'s rhythm lessons have more.')], [open('A 3-group riff over 4', 'poly3', 8, 'accents every third 16th')]],
    check: { tasks: [{ skill: 'Apply', ...open('A 3-over-4 accent row', 'poly3', 4, 'from empty') }, { skill: 'Hear', ...open('When does it line up?', 'polymeter', 3, 'count the bars') }, { skill: 'Play', ...open('3-group riff', 'poly3', 4, 'on guitar') }], asks: '(1) what a cross-rhythm is, (2) what polymeter means, (3) how to count 7/8', points: ['a pattern in 3s over a beat in 4', 'loops of different lengths that line up later', '2 + 2 + 3'] },
    deeper: { blocks: [p('The prog course\'s rhythm unit uses the same ideas on guitar.')] },
  }),
]

// =====================================================================================================================
// Unit 7 · Fills and song form (advanced)
// =====================================================================================================================
const U7: CourseLesson[] = [
  L({
    id: 'bt7-fills', unit: 7, n: 1, title: 'Fills that fit: one beat, one bar, two bars', minutes: 35, builds: ['bt2-bars'],
    goal: 'Write fills that match the size of the change, end with a crash on the 1, and sound like two hands.',
    topics: ['beats', 'fills', 'crash', 'transitions'],
    why: [p('Fills tell the listener "something is about to change". Every source agrees on the pattern: a **fill before the change**, a **crash on the 1** of the new section. The skill is making the fill the right **size**.')],
    learn: [
      ['1 · Scale the fill to the change', [ul('**End of bar 4**: a one-beat fill.', '**End of bar 8**: a one-bar fill.', '**Before the chorus**: a two-bar roll and maybe a moment of silence.'), beat('fill-beat'), beat('fill-bar')]],
      ['2 · Sounding human', [ul('Alternate loud and soft hits like two hands (Splice).', 'No more than two hands and two feet per step.', 'Keep the **kick under the fill** in heavy styles so the bottom doesn\'t drop out (UJAM).', 'Stack the crash with a kick so it hits hard (MusicRadar).')]],
    ],
    how: [ul('Set 4 bars; write the fill in the last beat or bar of bar 4.', 'Or make a fill scene and put it in the **Song timeline** after three times round the verse.', '**Studio ▾ → Beat Helper & Coach → Auto Fill** writes one for you: then make it yours.', 'Toms: High, Mid and Low tom pads.')],
    hear: { blocks: [beat('fill-bar', { hide: true, label: 'Where does the fill start?' })], drills: [open('Write a one-beat fill', 'rock', 6, 'set 4 bars, fill beat 4 of bar 4')] },
    mistakes: [['A machine-gun fill (all hits the same loudness).', 'Alternate loud and soft.'], ['A huge fill before a tiny change.', 'Scale the fill to the change.'], ['No crash after the fill.', 'Crash (with a kick) on the 1.']],
    practice: { intro: 'Three sizes.', goals: [['One beat', [open('Small fill', 'fill-beat', 5, 'change the notes, keep the size')]], ['One bar', [open('Tom fill', 'fill-bar', 6, 'high to low')]], ['Part D', [BM('put a fill in part D and chain A A A D', 8)]]], challenge: { ...BM('an 8-bar beat with a small fill at bar 4 and a bigger one at bar 8', 10, 'Fill round'), why: 'The 4/8-bar habit in action.' } },
    use: [[p('Fills are for guitar too: a little lick at the end of bar 4, a bigger run at bar 8. Play yours where the drums fill, or in the space just before (call and response).')], [open('Guitar fills with the drums', 'fill-bar', 8, 'a lick in the fill bar'), { label: 'Fills between chords', go: { tool: 'fills' }, minutes: 10, note: 'the fills workshop' }]],
    check: { tasks: [{ skill: 'Apply', ...BM('a one-bar fill into a crash', 5) }, { skill: 'Hear', ...open('Where is the fill?', 'fill-bar', 2, 'count bars') }, { skill: 'Play', ...open('A lick in the fill bar', 'fill-bar', 4, 'on guitar') }], asks: '(1) the fill-size rule, (2) how to make a fill sound human, (3) what lands on the 1 after a fill', points: ['one beat at bar 4, one bar at bar 8, two bars before big changes', 'alternate loud/soft, two hands two feet, kick under it', 'a crash stacked with a kick'] },
    deeper: { video: { id: 'OnhcRnQHsIg', title: 'How to Make Drum Fills' }, blocks: [vid('KGVjwHMUjIk', 'A Drum Fill Recipe For Transitions And Pre-Drops')] },
  }),
  L({
    id: 'bt7-energy', unit: 7, n: 2, title: 'Make it pop: builds, drops, breakdowns and silence', minutes: 40, builds: ['bt7-fills'],
    goal: 'Control energy with builds, drops, breakdowns and stops, so the big moments hit hard.',
    topics: ['beats', 'arrangement', 'build', 'drop', 'breakdown', 'wow factor'],
    why: [p('The "wow factor" is mostly **contrast**: a beat sounds huge because of what came just before it. Beat Kitchen: a drop after a **16-bar build** hits much harder than one after 8 bars at full power. And the strongest transition trick is **silence**.')],
    learn: [
      ['1 · The build', [p('A snare roll that speeds up (quarters → 8ths → 16ths), gets a little louder, maybe rises in pitch; filter opening; the kick drops out at the end.'), beat('roll-build')]],
      ['2 · The drop and the crash', [beat('drop'), p('Everything back at once, with a crash (and an impact) on the 1. Make drop 2 different from drop 1 (new hats, a ride, a percussion layer).')]],
      ['3 · Breakdowns and subtraction', [beat('breakdown'), ul('Strip to **one or two parts** for around 16 bars.', 'Drop the hats **one bar before** the breakdown, or the bass for the last two beats (Beat Kitchen).', 'A **fake build** that falls into a breakdown is a great surprise.')]],
      ['4 · Silence before the 1', [beat('stop'), p('MusicRadar\'s "anacrusis" trick: mute everything for about **two beats** before the downbeat, then hit the 1 with everything. Or mute the drums for the first beat of the new section instead.')]],
    ],
    how: [ul('Scenes: **Verse**, **Chorus**/**Drop**, **Bridge** (breakdown), **Build**. The **Song timeline** puts them in order, with moves: **Filter build**, **Gap before the next part**, fades.', 'FX pad (FX & Export ▾): **filter** sweep for builds, **echo/reverb** throw on the last snare, **stutter** for glitchy transitions.', 'Erase while it plays: rub out hits live to make a breakdown on the fly.')],
    hear: { blocks: [p('Play the build, then the drop, back to back.'), beat('roll-build'), beat('drop')], drills: [open('Make a stop', 'rock', 6, 'silence the last two beats of bar 4')] },
    mistakes: [['Everything at full power all the time.', 'Contrast: take things away so the return hits.'], ['A short build before the big drop.', 'Longer builds (up to 16 bars) for bigger drops.'], ['Drop 2 = drop 1.', 'Change something.']],
    practice: { intro: 'Build an energy curve.', goals: [['Build', [open('Snare roll build', 'roll-build', 6, 'make it 8 bars')]], ['Drop', [open('The drop', 'drop', 5, 'add one new layer for drop 2')]], ['Silence', [open('The stop', 'stop', 5, 'try one beat, then two')]]], challenge: { ...BM('a 3-minute arrangement: intro, build, drop, breakdown, build, bigger drop, changing something every 8 bars', 20, 'Arrangement round'), why: 'The research\'s signature drill: an arrangement from very little.' } },
    use: [[p('Do it on guitar: palm-muted 8ths in the verse, let chords ring in the breakdown, stop dead for the two silent beats, then hit the chorus chord on the 1 with the crash.')], [open('Guitar stop and hit', 'stop', 6, 'stop with the drums, hit the 1'), LOOP('verse–build–drop with your guitar')]],
    check: { tasks: [{ skill: 'Apply', ...BM('a build into a drop with a crash', 8) }, { skill: 'Hear', ...open('Where is the silence?', 'stop', 2, 'count it') }, { skill: 'Play', ...open('Stop and hit with the band', 'stop', 4, 'on guitar') }], asks: '(1) why contrast makes the wow, (2) how a build works, (3) the silence trick', points: ['a part sounds big next to something smaller', 'faster snare, louder, filter opening, the kick drops out', 'about two beats of silence before the 1'] },
    deeper: { video: { id: 'xeWaObx2qHk', title: '7 Tips for Build-Ups, Fills, & Transitions' }, blocks: [vid('LoAX_G0RjJI', 'Beat Transitions and Hard Drops')] },
  }),
  L({
    id: 'bt7-song', unit: 7, n: 3, title: 'From loop to song: parts A–D and the 8-bar rule', minutes: 40, builds: ['bt7-energy'],
    goal: 'Turn a loop into a song with verse, chorus, bridge and fills, changing something every 8 bars.',
    topics: ['beats', 'arrangement', 'song form', 'parts'],
    why: [p('Loop fatigue is a classic beginner problem (MusicRadar). The cure: think in **sections**. iZotope says to make verses darker and quieter, write the **chorus first**, and remember that "mixing can\'t save an unfinished song".')],
    learn: [
      ['1 · A plan for a guitar song', [ul('**A · Verse**: the main beat, a little thinner (closed hats, fewer kicks).', '**B · Chorus**: bigger (open hats or ride, a crash on the 1, maybe four-on-the-floor or a busier kick).', '**C · Bridge/breakdown**: half-time or stripped down.', '**D · Fill/turnaround**: the bar that leads back.'), p('This A–D mapping is KGuitar\'s own way to use the parts.')]],
      ['2 · The 8-bar rule', [p('Beat Kitchen: build in **8-bar blocks** and add, remove or change something at each boundary. Small variations every 4–8 bars keep a loop alive (iZotope).')]],
      ['3 · Finishing', [p('Soundfly\'s advice for getting fast: finish ideas, even rough ones. Aim for a 1-minute song before a perfect 8-bar loop.')]],
    ],
    how: [{ tour: 'scenes' }, { tour: 'song' }, ul('**Scenes**: keep your beat as Verse, change it and keep it as Chorus; Bridge half-time; a Build with a fill.', '**Song timeline**: put them in order, e.g. Intro, Verse ×2, Build, Chorus ×2, Verse, Chorus, Outro.', 'Clear (This loop / Whole song) and Undo make experimenting safe.', 'Bounce & Save (FX & Export ▾) makes a WAV of the whole song; send it to My recordings.')],
    hear: { blocks: [p('Hear verse vs chorus density: thin vs full.'), beat('hats-8', { vs: 'drop', label: 'Verse vs chorus' })], drills: [BM('make parts A and B and switch between them live', 8)] },
    mistakes: [['One loop for the whole song.', 'Sections, and a change every 8 bars.'], ['Chorus no bigger than the verse.', 'More energy in B: open hats, crash, more kicks.']],
    practice: { intro: 'One song in four parts.', goals: [['Parts', [BM('A verse, B chorus, C breakdown, D fill', 15)]], ['Chain', [BM('chain A A B A A B C B and play it through', 5)]], ['Save', [REC('bounce it and listen on your phone speaker')]]], challenge: { ...BM('a full 1-minute song in 20 minutes', 20, 'Finish round'), why: 'Finishing fast is the mark of a working beat maker (Soundfly).' } },
    use: [[p('Write your guitar part per section: verse riff over A, chorus chords over B, something different over C. Record it with the looper or My recordings.')], [LOOP('your guitar over your A–D song'), REC('your first beat + guitar song')]],
    check: { tasks: [{ skill: 'Apply', ...BM('a chained A–D song', 15) }, { skill: 'Recall', label: 'Say what each part A–D is for', go: { lesson: 'bt7-song' }, minutes: 2, note: 'this lesson' }, { skill: 'Play', ...LOOP('guitar over your song') }], asks: '(1) what A–D can be used for, (2) the 8-bar rule, (3) how to beat loop fatigue', points: ['verse, chorus, bridge/breakdown, fill', 'change something at each 8-bar boundary', 'sections, small changes, finish ideas'] },
    deeper: { blocks: [p('Pocket Band\'s "Make me a backing track" shows a style\'s whole band; open it in the beat maker and pull it apart into parts.')] },
  }),
]

// =====================================================================================================================
// Unit 8 · Sound and low end (advanced)
// =====================================================================================================================
const U8: CourseLesson[] = [
  L({
    id: 'bt8-sounds', unit: 8, n: 1, title: 'Choosing sounds and layering them', minutes: 35, builds: ['bt4-colour'],
    goal: 'Pick drum sounds that fit the song and layer two sounds only when there\'s a reason.',
    topics: ['beats', 'sound selection', 'layering', 'kits', 'samples'],
    why: [p('A great pattern with the wrong sounds still sounds wrong. Pros pick sounds **in context** (with the rest of the music playing) and design their own layered drums instead of living on presets (Production Expert). Attack Magazine\'s rule for layering: "**only layer when there is a good reason**".')],
    learn: [
      ['1 · Pick in context', [ul('Choose the kit with the bass and guitar playing, not soloed.', 'Match the style: tight and dry for funk, big and roomy for rock, 808 for trap, dusty for lo-fi.', 'A sound that\'s perfect alone can be too big in the mix.')]],
      ['2 · Layering: snare + clap', [beat('layer-snare', { mute: ['clap'], label: 'Snare alone' }), beat('layer-snare', { label: 'Snare + soft clap' }),
        p('Attack Magazine\'s recipe: line the clap up with the snare, shorten its tail, **turn the clap down about 8 dB and tune it down a semitone**, a little reverb. Each layer gets its own job (one brings the crack, one the body).')]],
      ['3 · Tune your drums', [p('A semitone or two up or down often makes a drum sit better (MusicRadar). Kicks and 808s especially should fit the song\'s key (next lesson).')]],
    ],
    how: [{ tour: 'sounds' }, ul('**Sounds ▾** → kit: Studio, Big rock, Metal, Jazz, Vintage, Lo-fi, 808, 909.', '**Sounds ▾ → 16-Pad Sampler & Mic → Edit pads**: pitch (semitones), volume, fades, reverse, choke.', '**Get a sound**: record your own (a knock on the guitar body makes a great percussion layer), or take one from a file.', 'Layer: **Track Mixer → Drum mix → Layer with** stacks a second sound on a drum (Snare + Clap).')],
    hear: { blocks: [beat('layer-snare', { mute: ['clap'], vs: 'layer-snare', label: 'Alone vs layered' })], drills: [BM('try one beat on four kits and pick the one that fits your guitar sound', 8)] },
    mistakes: [['Layering everything "to make it bigger".', 'Layer only with a reason; give each layer a job.'], ['Choosing sounds soloed.', 'Choose them with the music playing.'], ['The clap as loud as the snare.', 'Clap well under the snare.']],
    practice: { intro: 'Sounds, then layers.', goals: [['Kits', [open('Four kits, one beat', 'rock', 8, 'which fits your guitar tone?')]], ['Layer', [open('Snare + clap', 'layer-snare', 6, 'clap soft and a semitone down')]], ['Your sound', [go('Record a pad sound', { jam: 'beats' }, 8, 'Your pads → hold a pad (Sample mode)', 'knock on your guitar and use it as percussion')]]], challenge: { ...BM('a beat where one sound is something you recorded yourself', 10, 'Signature sound'), why: 'Your own sounds are the start of a personal style.' } },
    use: [[p('Match the drums to your guitar tone: clean acoustic → brushes or a soft kit; crunch → studio or rock; high gain → metal kit with a tight kick.')], [BM('pick the kit for your clean tone and your dirty tone', 6)]],
    check: { tasks: [{ skill: 'Apply', ...open('Layer a clap under the snare', 'layer-snare', 4, 'soft, a semitone down') }, { skill: 'Hear', ...open('Alone or layered?', 'layer-snare', 2, 'listen') }, { skill: 'Play', ...BM('play over two kits and choose', 4) }], asks: '(1) how to choose sounds, (2) the clap-and-snare recipe, (3) when to layer', points: ['in context, matching the style', 'clap lined up, shorter, about 8 dB down and a semitone lower', 'only with a reason; each layer has a job'] },
    deeper: { video: { id: 'MISOo6Nt6U0', title: 'How to Pick the RIGHT Drum Samples (5 Rules)' }, blocks: [vid('2JnaEZ9Z6a8', 'Drum Layering, Beginner to Pro'), vid('U1p52sNsG7Q', 'Beefing up Your Snare')] },
  }),
  L({
    id: 'bt8-lowend', unit: 8, n: 2, title: 'Kick and bass: one low end, not two', minutes: 35, builds: ['bt8-sounds'],
    goal: 'Lock the bass to the kick, tune the kick to the key, and keep the low end clear.',
    topics: ['beats', 'kick', 'bass', '808', 'tuning', 'sidechain'],
    why: [p('The kick and the bass share the bottom of the sound. When they fight, a beat sounds muddy and weak; when they lock, it hits. The arrangement fixes this first: **bass notes land with the kick**.')],
    learn: [
      ['1 · Lock the rhythm', [beat('kickbass-lock', { vs: 'kickbass-clash', label: 'Locked vs fighting' }), p('In the locked version every bass note starts with a kick. Funk, rock and reggae bass players think the same way.')]],
      ['2 · Tune the kick (and the 808)', [p('Move the kick by semitones against the bass until it sounds like part of the chord, then fine-tune (Attack Magazine). Trick: tune it an octave or two up where you can hear the pitch, then bring it back down. Long 808s need it most.')]],
      ['3 · Make room', [ul('Sound On Sound\'s kick/bass tips: kick body around **70–90 Hz**, the bass\'s character around **220–300 Hz**.', '**Duck** the bass about 3 dB on each kick (sidechain), more in harder styles.', 'Move keys or chords **up an octave** out of the kick and bass\'s space before reaching for EQ (iZotope).')]],
    ],
    how: [{ tour: 'bass-lane' }, { tour: 'tune-stack' }, ul('**Bass lane**: put bass notes on the kick steps (or Hum bass, then move notes onto the kicks).', '**Track Mixer → Drum mix → Tune to the key** puts the kick on the song\'s note.', '**Track Mixer**: bass and drums levels; **Duck to the kick** dips the bass on every kick.')],
    hear: { blocks: [beat('kickbass-clash', { mute: ['snare', 'hat'], label: 'Fighting, kick + bass only' }), beat('kickbass-lock', { mute: ['snare', 'hat'], label: 'Locked, kick + bass only' })], drills: [open('Lock the clashing bass', 'kickbass-clash', 8, 'move each bass note onto a kick')] },
    mistakes: [['Bass notes in every gap between kicks.', 'Start bass notes with the kick.'], ['An untuned kick under a bass line.', 'Tune it to the key by semitones.'], ['Chords in the same low range as the bass.', 'Move them up an octave.']],
    practice: { intro: 'Low end three ways.', goals: [['Lock', [open('Lock it', 'kickbass-clash', 8, 'every bass note with a kick')]], ['Tune', [BM('tune the kick pad up and down by semitones until it fits the bass', 6)]], ['Room', [BM('move the chords lane up an octave and listen to the low end clear', 5)]]], challenge: { ...open('A bass line of your own, locked to the kick', 'kickbass-lock', 10, 'hum it, then lock it'), why: 'The kick–bass lock is what makes beats hit.' } },
    use: [[p('Your guitar\'s low strings live near the bass. Over a full beat with bass, play chords higher on the neck or palm-muted, and let the bass own the bottom.')], [open('Guitar above the bass', 'kickbass-lock', 6, 'chords on the top four strings')]],
    check: { tasks: [{ skill: 'Apply', ...open('Lock the bass', 'kickbass-clash', 5, 'onto the kicks') }, { skill: 'Hear', ...open('Locked or fighting?', 'kickbass-lock', 2, 'listen') }, { skill: 'Play', ...open('Chords above the bass', 'kickbass-lock', 4, 'on guitar') }], asks: '(1) the kick–bass rhythm rule, (2) how to tune a kick, (3) two ways to make room in the low end', points: ['bass notes start with the kick', 'by semitones against the bass (tune it up an octave to hear it)', 'duck the bass on the kick; move other parts up an octave'] },
    deeper: { video: { id: 'WzNA8UTR_uI', title: 'How To Tune Your Kicks and 808s' }, blocks: [vid('fmrNSZRVJKY', 'Your Kick Drum Matters'), vid('h__5XDowL_4', 'Choose The Perfect Kick in 60 Seconds')] },
  }),
  L({
    id: 'bt8-mix', unit: 8, n: 3, title: 'Mixing drums: levels, space and punch', minutes: 35, builds: ['bt8-lowend'],
    goal: 'Balance the kit, keep it punchy and leave room for your guitar.',
    topics: ['beats', 'mixing', 'compression', 'eq', 'panning', 'headroom'],
    why: [p('Good mixes start with **levels** and **arrangement**, not plug-ins. A few starting numbers help, and one guitarist-friendly rule: keep the drums **fairly narrow so the guitars sound wide** (Sound On Sound).')],
    learn: [
      ['1 · Levels first', [ul('Kick and snare the loudest drums; hats and percussion well under them.', 'Leave about **6 dB of headroom** (iZotope): the meter shouldn\'t hit the top.', 'Check on your phone speaker too: if the kick vanishes, it needs grit or a higher click (iZotope on 808s).')]],
      ['2 · Punch', [p('"Punch comes from shaping the transient" (iZotope). Starting points: snare body 150–300 Hz, cut "box" 300–700 Hz, attack 2–4 kHz; gentle bus compression around 2:1 with a few dB of reduction for glue (MusicRadar). Parallel compression thickens without killing the hit.')]],
      ['3 · Space for the guitar', [ul('Drums fairly narrow, guitars wider.', 'Hats and rides can crowd a melody; a soft shaker usually won\'t (iZotope).', 'On the Pocket Master rig KGuitar plays mono: narrow drums still work there.')]],
    ],
    how: [{ tour: 'mix' }, ul('**🎚 Volumes** / **Mix** (Track Mixer): a level per drum sound and per lane.', '**FX pad**: filter and reverb by feel.', '**Bounce & Save** → WAV, then listen on the phone speaker and in headphones.', '**Drum mix** (Track Mixer): pan, low / middle / high, Punch for each drum, and Duck to the kick.')],
    hear: { blocks: [beat('perc-layers', { label: 'Listen: can you hear every part?' })], drills: [BM('balance a beat: kick and snare loudest, hats and percussion under', 8)] },
    mistakes: [['Turning everything up.', 'Turn things down; leave headroom.'], ['Hats as loud as the snare.', 'Hats well under kick and snare.'], ['Mixing on headphones only.', 'Check on the phone speaker too.']],
    practice: { intro: 'A quick mix routine for every beat.', goals: [['Levels', [BM('set kick, snare, hats, percussion levels with the guitar playing', 8)]], ['Check', [REC('bounce it, listen on speaker and headphones')]], ['Width and punch', [BM('pan the hats a little right, Punch on the kick, Duck to the kick at 30%', 8)]]], challenge: { ...BM('mix a beat so your guitar sits on top without turning the guitar up', 10, 'Room round'), why: 'Making space is better than fighting for volume.' } },
    use: [[p('Play your guitar through the Pocket Band or beat maker and set the drums so you can hear every note you play. Use the floating Mixer for the band.')], [BAND('balance the band under your playing')]],
    check: { tasks: [{ skill: 'Apply', ...BM('balance a beat with headroom', 6) }, { skill: 'Recall', label: 'Say three mixing starting points', go: { lesson: 'bt8-mix' }, minutes: 2, note: 'this lesson' }, { skill: 'Play', ...BAND('guitar on top of the drums') }], asks: '(1) what to fix first in a mix, (2) how much headroom, (3) how to make room for guitar', points: ['levels and arrangement', 'about 6 dB', 'narrow drums, softer hats, guitars wider'] },
    deeper: { video: { id: 'VFGGX1iCgrc', title: 'Punchier Drums with EQ' }, blocks: [vid('rvN3jLANPrE', 'Punch and Depth with Parallel Compression'), vid('MLsp9irTZu8', 'Drum Compression Mixing Tutorial')] },
  }),
]

// =====================================================================================================================
// Unit 9 · Beats for your guitar (advanced → pro)
// =====================================================================================================================
const U9: CourseLesson[] = [
  L({
    id: 'bt9-riff', unit: 9, n: 1, title: 'Write a beat for your riff', minutes: 40, builds: ['bt7-song', 'bt8-lowend'],
    goal: 'Start from your riff and build drums that serve it: find the 1, kick the accents, snare on 2 and 4.',
    topics: ['beats', 'guitar', 'riff', 'songwriting', 'metal'],
    why: [p('Most beat courses end with a track. For a guitarist the goal is **a beat that serves your riff**. Clutch\'s drummer Jean-Paul Gaster: find the 1, then the pulse, decide 2-3 or 3-2, and treat the **riff as the lead**, staying "out of the way".')],
    learn: [
      ['1 · The recipe', [ul('**Loop the riff** (the looper or My recordings).', '**Find the 1** and the tempo (tap along; Match a song\'s vibe can detect it).', '**Mark the accents**: where does the riff hit hardest?', '**Kicks on 2–3 of those accents per bar**, not on every note (UJAM).', '**Snare on 2 and 4** (on 3 for reggae, half-time for heavy parts).', '**Hats fill the gaps**; add **one kick a 16th before a snare** for "pop" (UJAM).', '**Start simple**, get busier as the song builds.')]],
      ['2 · Kicks on accents', [beat('metal-accents'), beat('metal-dbl'), beat('metal-gallop'), p('Metal shows it clearly: the kick follows the riff\'s accents (or doubles a gallop), the snare stays on 2 and 4.')]],
      ['3 · Drums first, riff second', [p('The other way round is a great songwriting drill: write a beat, then a riff that fits it (Devyriffs, Jacob Martin\'s videos below).')]],
    ],
    how: [{ tour: 'hum' }, { tour: 'guitar-loop' }, ul('**Looper** (Jam → Looper or the strip): record your riff in time with the beat clock.', '**Beatbox it** or ● Rec: tap the kick on your riff\'s accents while the riff loops.', 'Tighten → Straight, then fix hits in the grid.', 'A scene for each riff section; the **Song timeline** puts them in order.')],
    hear: { blocks: [p('Mute the kick and hum a riff on the accents you hear in the snare and hats: that\'s where your guitar wants to hit.'), beat('metal-accents', { mute: ['kick'] })], drills: [LOOP('loop your riff and tap kicks on its accents')] },
    mistakes: [['A kick on every riff note.', 'Two or three of the strongest accents per bar.'], ['Drums busier than the riff.', 'The riff leads; the drums support.'], ['Losing the 1.', 'Find it first; crash on it at section starts.']],
    practice: { intro: 'One riff, three beats.', goals: [['Recipe', [LOOP('your riff → kicks on accents → snare 2 and 4 → hats')]], ['Versions', [BM('the same riff with a simple, a medium and a busy beat (parts A, B, C)', 15)]], ['Reverse', [BM('write a beat first, then a riff for it', 15)]]], challenge: { ...BM('a full beat for a riff of yours in 10 minutes', 10, '10-minute beat'), why: 'Speed of finishing is the pro mark (Soundfly).' } },
    use: [[p('Record the riff and your beat together, then play the riff live over the beat until it locks.')], [REC('riff + beat, then listen back')]],
    check: { tasks: [{ skill: 'Apply', ...LOOP('kicks on your riff\'s accents') }, { skill: 'Play', ...BM('play your riff over your beat', 5) }, { skill: 'Recall', label: 'Say the seven steps of the recipe', go: { lesson: 'bt9-riff' }, minutes: 2, note: 'this lesson' }], asks: '(1) the beat-for-a-riff recipe, (2) where the kicks go, (3) who leads, drums or riff', points: ['loop, find the 1, mark accents, kicks on accents, snare 2 and 4, hats, one pickup kick', 'on 2–3 of the riff\'s accents per bar', 'the riff leads'] },
    deeper: { video: { id: 'MkV6SCRzmH4', title: 'How to program drums. For guitar players!' }, blocks: [vid('Q_h2abLM4iw', 'Program Drums to Metal Guitars'), vid('31OPGM9Zkkw', 'How to Write Guitar Riffs Using Drums'), vid('_mUwjMQTP2k', 'When the drums are written first'), vid('cYzfCX2Siy8', 'How to Program Metal Drums'), vid('ekhd1-GYPDo', 'Introduction To Double Bass')] },
  }),
  L({
    id: 'bt9-styles', unit: 9, n: 2, title: 'Drums and guitar in your styles: reggae, country, ska, funk, metal', minutes: 40, builds: ['bt9-riff'],
    goal: 'Know how the drums and guitar share the job in the styles you play, starting with reggae\'s one drop.',
    topics: ['beats', 'guitar', 'reggae', 'one drop', 'country', 'ska', 'funk', 'metal'],
    why: [p('In every style the drums and guitar divide the work. The clearest case: the reggae **one drop** exists because a snare on 2 and 4 would **collide with the skank** guitar on those beats, so the drums move their accent to beat 3 (MusicRadar).')],
    learn: [
      ['1 · Reggae: one drop, steppers', [beat('reggae-backbeat', { vs: 'onedrop', label: 'Backbeat (fights the skank) vs one drop' }), beat('steppers'),
        p('One drop: beat 1 **empty**, kick and rim together on 3, hats with a little swing and an open hat at the end. Steppers: four-on-the-floor under the skank. (Sources disagree on "rockers": some say a kick on every beat, some say 1 and 3.)')]],
      ['2 · Country train beat and ska', [beat('train'), beat('ska'), p('The train beat is snare 16ths with accents on 2 and 4 (try brushes). Ska puts the hats on the off-beats, right with the skank.')]],
      ['3 · Funk and metal', [p('Funk: guitar scratches are the hi-hat\'s partner; keep the guitar\'s 16ths and the drums\' 16ths in the same swing. Metal: the kick doubles the riff\'s accents or gallop; the snare holds 2 and 4.'), beat('funk'), beat('metal-gallop')]],
    ],
    how: [ul('Jam → Pocket Band → Make me a backing track: "reggae one drop", "country train", "ska" — then Open in beat maker to see how it\'s built.', 'Style starters: **Studio ▾ → Beat Helper & Coach** → a style.')],
    hear: { blocks: [p('One drop or backbeat?'), beat('onedrop', { hide: true })], drills: [open('Rebuild the one drop', 'onedrop', 5, 'beat 1 empty!')] },
    mistakes: [['A 2-and-4 snare under a reggae skank.', 'The one drop: accent on 3.'], ['Guitar and drums both busy in funk.', 'Share the 16ths; leave each other gaps.']],
    practice: { intro: 'Your styles, drums and guitar together.', goals: [['Reggae', [open('One drop + skank', 'onedrop', 8, 'skank on 2 and 4'), { label: 'The reggae course', go: { lesson: 'r1-skank' }, minutes: 10, note: 'skank and one drop on guitar' }]], ['Country/ska', [open('Train beat', 'train', 6, 'boom-chick on guitar'), open('Ska', 'ska', 6, 'skank on the off-beats')]], ['Funk/metal', [open('Funk', 'funk', 6, 'scratch with the ghosts'), open('Gallop', 'metal-gallop', 6, 'gallop riff with the kick')]]], challenge: { ...BM('your own one drop with a fill every 4 bars (side-stick → snare, laid-back triplet hats)', 10, 'Reggae round'), why: 'MusicRadar\'s reggae turnaround, in your own beat.' } },
    use: [[p('Play each style\'s guitar part over its beat: skank over the one drop, boom-chick over the train beat, scratches over funk, gallop over metal.')], [BAND('your favourite style, guitar and band together')]],
    check: { tasks: [{ skill: 'Apply', ...open('Build the one drop', 'onedrop', 4, 'from memory') }, { skill: 'Hear', ...open('One drop or backbeat?', 'reggae-backbeat', 2, 'listen') }, { skill: 'Play', ...open('Skank over the one drop', 'onedrop', 5, 'on guitar') }], asks: '(1) why the one drop exists, (2) the one-drop pattern, (3) how funk drums and guitar share the 16ths', points: ['a 2-and-4 snare collides with the skank', 'beat 1 empty, kick and rim on 3', 'they share them and leave each other gaps'] },
    deeper: { video: { id: 'veUbnfi7fwk', title: 'One Drop, 6 Variations' }, blocks: [vid('9vkgG13ooMY', 'Creating REALISTIC Reggae Drums, One Drop')] },
  }),
  L({
    id: 'bt9-pro', unit: 9, n: 3, title: 'Going pro: remakes, finishing fast and your own sound', minutes: 40, builds: ['bt9-styles'],
    goal: 'Build a weekly practice routine that turns you into a fast, personal beat maker.',
    topics: ['beats', 'practice', 'remakes', 'workflow', 'style'],
    why: [p('What separates a pro, according to the teachers: a **personal feel and sound palette**, rebuilding any groove by ear, arrangements that serve the song, and **finishing ideas in 10–20 minutes** (Soundfly). The way there is short, timed, regular practice.')],
    learn: [
      ['1 · A weekly routine', [ul('**Monday · Remake**: 4–8 bars of a song\'s drums in 10–15 minutes (Roland).', '**Tuesday · New style**: a beat in a genre you don\'t play.', '**Wednesday · Feel**: one beat, five swings and loudness shapes.', '**Thursday · Band**: add bass (hum it) and chords over Tuesday\'s beat.', '**Friday · Finish**: a full A–D song with your guitar, then save it.'), p('Soundfly: cut idea time from 20 to 15 to 10 minutes, use limits (one kit, three sounds), and finish what you start. EDMProd: remake songs just past your level and save what you learn as templates.')]],
      ['2 · Your sound', [ul('Record your own pad sounds (guitar knocks, your voice, Get a sound).', 'Keep favourite beats as templates (Saved beats).', 'Choose your feel on purpose: your swing amount, your ghost habits.')]],
      ['3 · The checklist (catches beginner mistakes)', [ul('Are all hits the same loudness?', 'More than four sounds on one step?', 'Eight identical bars with no fill or change?', 'Boom bap or lo-fi with no swing?', 'Snare in the wrong place for the style?', 'Tempo outside the style\'s range?')]],
    ],
    how: [{ tour: 'reference' }, { tour: 'save-export' }, ul('Count-in + Click + ● Rec for quick ideas; Beatbox it for ideas away from the pads.', 'Saved beats (FX & Export ▾) for templates; Bounce for finished songs; My recordings to compare week to week.', 'The Pocket Band → Open in beat maker gives you a style\'s band to remake.')],
    hear: { blocks: [p('Remake drill: rebuild these by ear, timed.'), beat('mystery1', { hide: true }), beat('boombap', { hide: true }), beat('afrobeats', { hide: true })], drills: [open('Timed remake', 'boombap', 10, 'by ear in 10 minutes')] },
    mistakes: [['Endless tweaking of one loop.', 'Finish ideas; time-box them.'], ['Only making beats in your favourite style.', 'One new style a week.']],
    practice: { intro: 'Run the weekly routine for a month.', goals: [['This week', [BM('Monday remake (15 min)', 15), BM('Tuesday new style (10 min)', 10)]], ['Finish', [BM('Friday: a finished song with guitar (Song timeline)', 30), REC('keep it in My recordings')]], ['Compare', [BM('compare with a song you love in Reference track, fix one thing', 10)]]], challenge: { ...BM('ten beats this week, ten minutes each', 100, 'Ten in a week'), why: 'Volume with limits builds speed and taste (Soundfly).' } },
    use: [[p('Make a beat for a song you\'re learning on guitar every week, and play the song over it. Your guitar practice and beat practice become one habit.')], [LOOP('this week\'s song over your own beat')]],
    check: { tasks: [{ skill: 'Apply', ...BM('a finished A–D song in 20 minutes', 20) }, { skill: 'Hear', ...open('Timed remake', 'afrobeats', 10, 'by ear') }, { skill: 'Play', ...LOOP('your guitar over your finished song') }], asks: '(1) what marks a pro beat maker, (2) the weekly routine, (3) the beginner-mistake checklist', points: ['personal feel and sounds, remakes by ear, finishing fast', 'remake, new style, feel, band, finish', 'flat loudness, too many hits per step, no changes, no swing where needed, wrong snare, wrong tempo'] },
    deeper: { blocks: [p('Keep going: every course lesson comes back for short reviews on its review days (Learn → Today), and the beat maker\'s Helper can coach a beat you\'re working on.')] },
  }),
]

export const BEATS: CourseLesson[] = [...U1, ...U2, ...U3, ...U4, ...U5, ...U6, ...U7, ...U8, ...U9]
