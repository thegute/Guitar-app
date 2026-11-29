// The bluegrass flatpicking course (notes/COURSES-PLAN.md): 10 lessons in 5 units, built around Lessons With Marcel, Jason Carey,
// Brandon Johnson and Andy Wood (videos from the Mac's review-2-bluegrass into watchBluegrass.ts), with public-domain fiddle tunes
// and songs from the songbook. Tunes that aren't public domain (Blackberry Blossom, Whiskey Before Breakfast, Beaumont Rag) are
// learned from the teachers' videos and pinned from Songsterr under "Songs for this lesson", never put in the songbook.
import type { Go } from '../learn/path'
import type { CourseLesson, Task } from './types'

const x = (label: string, exercise: string, minutes: number, goal?: string): Task => ({ label, exercise, minutes, goal })
const go = (label: string, to: Go, minutes: number, note: string, goal?: string): Task => ({ label, go: to, minutes, note, goal })
const tune = (label: string, song: string, part: string, minutes = 8, goal?: string): Task => ({ label, go: { songbook: { song, part } }, minutes, note: 'songbook, opens in Play', goal })
const licks = (label: string, style: string, minutes: number, goal?: string): Task => ({ label, go: { licks: style }, minutes, note: 'the must-know licks', goal })
const FILLS = (goal: string) => go('Fills workshop: Tony Rice / Billy Strings', { tool: 'fills' }, 8, 'pick the bluegrass style there', goal)
const JAM = (goal: string) => go('Jam: play over a bluegrass band', { jam: 'jam' }, 8, 'choose the Bluegrass style', goal)

// ---- Unit 1 · Rhythm -------------------------------------------------------------------------------------------

export const B1_RHYTHM: CourseLesson = {
  id: 'b1-rhythm', course: 'bluegrass', level: 1, n: 1, title: 'Bluegrass rhythm: boom-chuck and the drive', minutes: 40,
  goal: 'Play boom-chuck rhythm on G, C and D with alternating bass notes, steady down-strums and the forward "drive" of a bluegrass band.',
  topics: ['bluegrass', 'flatpicking', 'rhythm', 'strumming'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'In a bluegrass band the guitar is the **rhythm engine**. There\'s no drummer: the bass plays the beat, the mandolin chops the off-beat, and the guitar does both, a bass note and a strum. Most of your time in a jam is spent playing rhythm, so this is the most important skill in the style.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Boom and chuck', blocks: [
        { list: [
          '**Boom**: pick the chord\'s root on the bass strings on beat 1.',
          '**Chuck**: strum the higher strings of the chord on beat 2, short and crisp.',
          'On beat 3 play the **alternate bass** (usually the 5th of the chord), then strum again on 4.',
          'G: root on the low E string (fret 3), alternate on the D string (open). C: root on the A string (fret 3), alternate on the low E (fret 3, a G). D: root on the open D, alternate on the open A.',
        ] },
      ],
    },
    {
      kind: 'learn', title: '2 · The drive', blocks: [
        { p: 'Bluegrass rhythm leans **forward**: the chuck is right on (or a hair ahead of) the beat, never late. Keep the strums short by easing off the fretting pressure just after each one; the space between strums is part of the groove. A heavy pick and firm downstrokes give the punch.' },
      ],
    },
    {
      kind: 'learn', title: '3 · Boom-chicka', blocks: [
        { p: 'Add an upstroke after each chuck (boom-chick-a) for a fuller, busier sound at slower tempos. At fast tempos, go back to plain boom-chuck.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Strumming all six strings on the chuck.', right: 'Just the higher strings: the bass note and the strum should sound like two instruments.' },
        { wrong: 'Long ringing strums.', right: 'Short chucks with space after them.' },
        { wrong: 'Dragging behind the beat.', right: 'Lean forward: right on the beat or a hair ahead.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Metronome on 2 and 4 (where the mandolin chops) once you can.',
      challenge: { ...tune('Nine Pound Hammer: backing', 'ninepound', 'boom', 8, 'the whole song at 120 BPM, driving'), why: 'A song that never stops: boom-chuck all the way through at a real jam tempo.' },
      goals: [
        { focus: 'Boom-chuck', tasks: [x('Boom-chick (bass and strum)', 'ST-1', 5, 'G, C and D at 90 BPM')] },
        { focus: 'Boom-chicka', tasks: [x('Boom-chicka (bass, down-up)', 'ST-2', 5, 'at 90 BPM')] },
        { focus: 'Changes', tasks: [x('Down on every beat: I – IV – V (G C D)', 'ST-9', 5, 'clean changes at 100 BPM')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Back up a song and a fiddle tune: your job is to make the band feel steady.' },
      ],
      tasks: [tune('Boil Them Cabbage Down: backing', 'cabbage', 'boom', 6), tune('Soldier\'s Joy: backing', 'soldier', 'boom', 6), JAM('boom-chuck for two minutes without a stumble')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play these with the mic.',
      tasks: [
        { skill: 'Play', ...x('Boom-chick', 'ST-1', 3) },
        { skill: 'Play', ...tune('Nine Pound Hammer: backing', 'ninepound', 'boom', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Bluegrass rhythm: boom-chuck and the drive". Quiz me as my teacher, one question at a time: (1) what boom and chuck are, (2) the alternate bass notes for G, C and D, (3) what the drive is, (4) when to use boom-chicka. Keep it short.',
        points: ['bass note on 1 and 3, short strum of the higher strings on 2 and 4', 'G: low E 3 then open D; C: A 3 then low E 3; D: open D then open A', 'leaning forward, short chucks, right on the beat', 'adds an upstroke; for slower tempos'],
      },
    },
  ],
}

export const B2_RUNS: CourseLesson = {
  id: 'b2-runs', course: 'bluegrass', level: 1, n: 2, title: 'G runs and bass runs between chords', minutes: 40,
  goal: 'Walk the bass from one chord to the next, and end phrases with the classic G run.',
  builds: ['b1-rhythm'],
  topics: ['bluegrass', 'flatpicking', 'bass-runs', 'rhythm'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Between the boom-chucks, good bluegrass rhythm players **walk** the bass from chord to chord and finish a singer\'s line with a **G run**, the most famous lick in bluegrass (from Lester Flatt). They make the rhythm part sound alive and tell the band where the song is going.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Bass walks', blocks: [
        { list: [
          'G to C, walking up: G (low E, fret 3), A (open A), B (A string, fret 2), then C (A string, fret 3) on the new chord.',
          'C to G, walking down: C, B, A, then G.',
          'G to D: G, A, B (or F♯), then D. Play the walk in the last bar before the change, one note per beat.',
        ] },
      ],
    },
    {
      kind: 'learn', title: '2 · The G run', blocks: [
        { p: 'The G run is a quick bluesy phrase that ends a line on G. Its sound comes from the **minor 3rd sliding to the major 3rd** (A♯ to B on the A string, frets 1 to 2), then the open D and a high note back to G. It goes in the last bar of a verse or a break, where the singer breathes. Learn it from the teachers\' videos above at slow speed first.' },
      ],
    },
    {
      kind: 'learn', title: '3 · When to use them', blocks: [
        { p: 'Don\'t walk every change. Walks and runs are punctuation: at the end of a line, into a new section, when the singer pauses. The rest of the time, steady boom-chuck.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'A walk that arrives late on the new chord.', right: 'One note per beat, landing on the 1 of the new chord.' },
        { wrong: 'G runs everywhere.', right: 'At the ends of lines, where there\'s space.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Slowly, then with the band.',
      challenge: { ...tune('Man of Constant Sorrow: backing', 'sorrow', 'boom', 8, 'a G run at the end of every line'), why: 'A song with natural spaces for G runs.' },
      goals: [
        { focus: 'Bass walks', tasks: [x('Boom-chick (bass and strum)', 'ST-1', 5, 'add a walk into every chord change')] },
        { focus: 'Licks', tasks: [licks('Bluegrass licks: the G run and friends', 'bluegrass', 8, 'the G run clean at 90 BPM')] },
        { focus: 'Fills', tasks: [FILLS('the bass walk-ups step')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Back up a song with walks into the changes and a G run at the end of each line.' },
      ],
      tasks: [tune('Will the Circle Be Unbroken: backing', 'circle', 'boom', 8), tune('In the Pines: backing', 'inthepines', 'boom', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play these with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Nine Pound Hammer: backing with walks', 'ninepound', 'boom', 4) },
        { skill: 'Play', ...x('Boom-chicka', 'ST-2', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "G runs and bass runs between chords". Quiz me as my teacher, one question at a time: (1) how to walk from G to C, (2) what makes the G run sound bluesy, (3) when to use walks and runs. Keep it short.',
        points: ['G, A, B, then C on the new chord, one note per beat', 'the minor 3rd sliding to the major 3rd (A♯ to B)', 'as punctuation: ends of lines, into a new section, when the singer pauses'],
      },
    },
  ],
}

// ---- Unit 2 · Melody -------------------------------------------------------------------------------------------

export const B3_CARTER: CourseLesson = {
  id: 'b3-carter', course: 'bluegrass', level: 2, n: 1, title: 'Carter style: melody on the bass strings', minutes: 45,
  goal: 'Play a melody on the low strings with strums in between, so the guitar carries the tune and the rhythm together.',
  builds: ['b2-runs'],
  topics: ['bluegrass', 'flatpicking', 'carter-style', 'melody'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Maybelle Carter (of the Carter Family, recording from 1927) worked out a way to play the **melody on the bass strings** and fill the gaps with brushed strums. It\'s how one guitar plays a whole song, and it\'s the bridge between rhythm and lead in bluegrass. Wildwood Flower is the classic piece.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Melody low, strums high', blocks: [
        { p: 'Hold the chord. Pick the melody notes on the low strings (often reached with one finger while the chord stays down), and when the melody holds a long note, **brush** the higher strings of the chord. The melody should stand out; the strums are quieter.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Hammer-ons from open strings', blocks: [
        { p: 'Many Carter-style melodies hammer on from an open string (open D to fret 2, open A to fret 2). It gives the bouncy, old-time feel and saves picking.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Strums as loud as the melody, so the tune is lost.', right: 'Melody strong, strums light.' },
        { wrong: 'Letting go of the chord to reach melody notes.', right: 'Keep the chord down and reach with a free finger where you can.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Sing or hum the melody first, then find it on the low strings.',
      challenge: { ...tune('Wildwood Flower: Carter-style backing', 'wildwood', 'boom', 8, 'the whole chord sequence with bass melody notes'), why: 'The piece that defined the style: work out the melody over these chords from the teachers\' videos.' },
      goals: [
        { focus: 'A full arrangement', tasks: [tune('Cripple Creek: full arrangement', 'cripple', 'full', 8, 'melody on the bass strings, strums between')] },
        { focus: 'Another', tasks: [tune('Angeline the Baker: full arrangement', 'angeline', 'full', 8)] },
        { focus: 'Boom-chick first', tasks: [x('Boom-chick (bass and strum)', 'ST-1', 4, 'relaxed, so the melody can sit on top')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a song with melody on the bass strings for one verse, then boom-chuck for the next. The contrast is a classic arrangement.' },
      ],
      tasks: [tune('Keep on the Sunny Side: Carter style', 'sunny', 'carter', 8), tune('Boil Them Cabbage Down: Carter style', 'cabbage', 'carter', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play these with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Cripple Creek: full arrangement', 'cripple', 'full', 4) },
        { skill: 'Play', ...tune('Keep on the Sunny Side: Carter style', 'sunny', 'carter', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Carter style: melody on the bass strings". Quiz me as my teacher, one question at a time: (1) what Carter style is and who invented it, (2) how melody and strums are balanced, (3) why hammer-ons from open strings are common. Keep it short.',
        points: ['melody on the low strings with brushed strums between; Maybelle Carter', 'melody strong, strums light', 'they give the bouncy old-time feel and save picking'],
      },
    },
  ],
}

export const B4_FIDDLE1: CourseLesson = {
  id: 'b4-fiddle1', course: 'bluegrass', level: 2, n: 2, title: 'First fiddle tunes: down-up picking and the melody', minutes: 45,
  goal: 'Learn a fiddle tune\'s A and B parts, picked down on the beat and up off it, and play it with the band at an easy tempo.',
  builds: ['b3-carter', 't1-alt1'],
  topics: ['bluegrass', 'flatpicking', 'fiddle-tunes', 'alternate-picking'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Fiddle tunes are the lead repertoire of bluegrass guitar, the tunes everyone plays at jams. They\'re built from steady eighth notes, so they train your picking and timing better than any exercise, and once you know a few, the rest come quickly.' },
      ],
    },
    {
      kind: 'learn', title: '1 · How fiddle tunes are built', blocks: [
        { p: 'Most have two parts, **A** and **B**, each usually 8 bars, each played twice: **AABB**, then round again. The A part is often lower, the B part higher. Learn the A part, then the B part, then join them.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Down on the beat', blocks: [
        { p: 'Steady eighth notes: **down on every beat, up on every "and"**, even when you change strings. When a note lasts a quarter note, the hand still swings: down, (miss), down. This keeps the flatpicker\'s groove.' },
      ],
    },
    {
      kind: 'learn', title: '3 · Learning a tune', blocks: [
        { list: [
          'Hear it first: play the songbook version and the teachers\' videos.',
          'Two bars at a time, slowly, then join pairs.',
          'Loop the hard bars (Practise bars in Songs for this lesson does it for you).',
          'Then with the band at a slow tempo, and up from there.',
        ] },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Picking with whatever stroke comes next.', right: 'Down on the beat, up off it, always.' },
        { wrong: 'Learning the whole tune at once.', right: 'Two bars at a time, A part first.' },
        { wrong: 'Speeding up in the easy parts.', right: 'Metronome or band; the same tempo all the way through.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Slow tempos first: 70–80 BPM is a real achievement.',
      challenge: { ...tune('Soldier\'s Joy (melody)', 'soldier', 'melody', 10, 'A and B parts at 90 BPM'), why: 'One of the most played jam tunes there is.' },
      goals: [
        { focus: 'First tune', tasks: [tune('Eighth of January (melody)', 'eighthjan', 'melody', 8, 'A and B at 80 BPM')] },
        { focus: 'Second tune', tasks: [tune('Sail Away Ladies (melody)', 'sailaway', 'melody', 8, 'at 80 BPM')] },
        { focus: 'Third tune', tasks: [tune('Angeline the Baker (melody)', 'angeline', 'melody', 8, 'at 80 BPM')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a tune through twice with the band (AABB AABB), then switch to boom-chuck backing for a round, as you would in a jam.' },
      ],
      tasks: [tune('Cripple Creek (melody)', 'cripple', 'melody', 8), tune('Old Joe Clark (melody)', 'joeclark', 'melody', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Eighth of January (melody)', 'eighthjan', 'melody', 4) },
        { skill: 'Play', ...tune('Soldier\'s Joy (melody)', 'soldier', 'melody', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "First fiddle tunes: down-up picking and the melody". Quiz me as my teacher, one question at a time: (1) how fiddle tunes are built, (2) the picking rule, (3) how to learn a new tune. Keep it short.',
        points: ['A and B parts, usually 8 bars each, played AABB', 'down on every beat, up on every and, even for long notes', 'hear it, two bars at a time, loop hard bars, then with the band slowly'],
      },
    },
  ],
}

// ---- Unit 3 · Crosspicking and licks ---------------------------------------------------------------------------

export const B5_CROSS: CourseLesson = {
  id: 'b5-cross', course: 'bluegrass', level: 3, n: 1, title: 'Crosspicking: rolls across three strings', minutes: 45,
  goal: 'Play rolling crosspicked patterns across three strings with a pick, so chords ring like a banjo or a mandolin roll.',
  builds: ['b4-fiddle1', 't1-cross'],
  topics: ['bluegrass', 'flatpicking', 'crosspicking', 'alternate-picking'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: '**Crosspicking** rolls through the notes of a chord across three strings with the pick, so they ring together like a banjo roll. It\'s the sound of Clarence White, Tony Rice and Doc Watson on slower songs, and a beautiful way to back a singer.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The 3-3-2 roll', blocks: [
        { p: 'Eight eighth notes in a bar, grouped **3 + 3 + 2**: low-middle-high, low-middle-high, low-middle. Because 3 doesn\'t divide 8, the pattern rolls across the beat. That\'s where the "rolling" sound comes from.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Picking it', blocks: [
        { p: 'Players pick crosspicking two ways: **strict alternate** (down-up all the way, with string changes in every direction, Unit 1 of the technique course) or **mixed** patterns like down-down-up. Use what your favourite teacher in the videos uses, and keep it the same every time so the hand learns it.' },
      ],
    },
    {
      kind: 'learn', title: '3 · Let it ring', blocks: [
        { p: 'Hold full chord shapes so each string rings into the next. Lift a finger only when the melody note changes.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Changing the picking pattern each time.', right: 'One pattern, always the same, until it\'s automatic.' },
        { wrong: 'Notes dying because the chord shape lifts.', right: 'Hold the shape and let the strings ring.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Slowly; listen for the ringing roll.',
      challenge: { ...tune('Will the Circle Be Unbroken: crosspicked', 'circle', 'cross', 8, 'the whole song crosspicked at 90 BPM'), why: 'Crosspicking backing for a song: the way it\'s really used.' },
      goals: [
        { focus: 'The roll', tasks: [x('Crosspicking (3-3-2 roll)', 'ST-4', 5, 'even at 80 BPM')] },
        { focus: 'Through chords', tasks: [x('Crosspicking: G – C – D', 'PK-36', 6, 'clean changes at 80 BPM')] },
        { focus: 'The banjo roll (hybrid)', tasks: [x('Hybrid banjo roll', 'PK-35', 5)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Crosspick behind a slow song: chords rolling while someone sings.' },
      ],
      tasks: [tune('Shady Grove: crosspicked', 'shady', 'cross', 8), FILLS('the crosspicking step')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play these with the mic.',
      tasks: [
        { skill: 'Play', ...x('Crosspicking (3-3-2 roll)', 'ST-4', 3) },
        { skill: 'Play', ...x('Crosspicking: G – C – D', 'PK-36', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Crosspicking: rolls across three strings". Quiz me as my teacher, one question at a time: (1) what crosspicking is, (2) the 3-3-2 roll, (3) two ways to pick it, (4) why chord shapes matter. Keep it short.',
        points: ['rolling through chord notes on three strings with a pick, like a banjo roll', 'eight eighths grouped 3+3+2, rolling across the beat', 'strict alternate, or a fixed mixed pattern like down-down-up', 'hold full shapes so the strings ring together'],
      },
    },
  ],
}

export const B6_LICKS: CourseLesson = {
  id: 'b6-licks', course: 'bluegrass', level: 3, n: 2, title: 'Bluegrass licks and fills between vocal lines', minutes: 40,
  goal: 'Know a handful of bluegrass licks well and drop them into the gaps between a singer\'s lines, Billy Strings style.',
  builds: ['b2-runs', 'b5-cross'],
  topics: ['bluegrass', 'flatpicking', 'licks', 'fills'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Bluegrass is a language of licks: short phrases everyone knows and twists. A few licks played well, in the right places, make your rhythm playing sing and give you the pieces for your own breaks.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Where licks go', blocks: [
        { p: 'Licks go in the **gaps**: the last bar of a singer\'s line, the turnaround at the end of a verse, the bar before a new section. When someone sings, go back to rhythm.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Licks over each chord', blocks: [
        { p: 'Learn one lick over G, one over C and one over D, and one ending lick (the G run). Then move them: the same lick a 4th up works over C, a 5th up over D.' },
      ],
    },
    {
      kind: 'learn', title: '3 · Modern flavour', blocks: [
        { p: 'Modern players like Billy Strings and Molly Tuttle add blues notes, chromatic passing notes and wider leaps. Start from the classic lick and change one note.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Playing licks over the singer.', right: 'Fill the gaps; rhythm under the voice.' },
        { wrong: 'Learning many licks badly.', right: 'Four licks you can play anywhere beat forty you half know.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'One lick per chord, clean, with the band.',
      challenge: { ...licks('Modern bluegrass flatpicking licks', 'billy', 8, 'two modern licks clean at 100 BPM'), why: 'The modern sound: blues notes and chromatic passing notes in a bluegrass lick.' },
      goals: [
        { focus: 'Classic licks', tasks: [licks('Bluegrass licks', 'bluegrass', 8, 'one lick each over G, C and D')] },
        { focus: 'Fills', tasks: [FILLS('hammer-ons from open strings and the blue-3rd run')] },
        { focus: 'With a band', tasks: [JAM('fill the last bar of every line')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Back a song: rhythm while the verse is sung, a lick in each gap.' },
      ],
      tasks: [tune('Little Maggie: backing', 'littlemaggie', 'boom', 8, 'a lick in the gap at the end of each line'), tune('Handsome Molly: backing', 'handsomemolly', 'boom', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Nine Pound Hammer: backing with fills', 'ninepound', 'boom', 4) },
        { skill: 'Play', ...licks('Bluegrass licks', 'bluegrass', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Bluegrass licks and fills between vocal lines". Quiz me as my teacher, one question at a time: (1) where licks go in a song, (2) how to move a lick to another chord, (3) what modern players add. Keep it short.',
        points: ['in the gaps: ends of lines, turnarounds, before a new section', 'the same lick a 4th up over C, a 5th up over D', 'blues notes, chromatic passing notes, wider leaps'],
      },
    },
  ],
}

// ---- Unit 4 · Tunes and breaks ---------------------------------------------------------------------------------

export const B7_FIDDLE2: CourseLesson = {
  id: 'b7-fiddle2', course: 'bluegrass', level: 4, n: 1, title: 'Fiddle tunes 2: faster tunes, more of the neck', minutes: 45,
  goal: 'Play harder fiddle tunes that cross strings on every note and reach up the neck, and learn standards from the teachers\' videos.',
  builds: ['b4-fiddle1'],
  topics: ['bluegrass', 'flatpicking', 'fiddle-tunes', 'speed'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'The jam standards (Blackberry Blossom, Whiskey Before Breakfast, Beaumont Rag, Salt Creek, Billy in the Lowground) ask more: constant string crossing, chromatic notes and positions above the 5th fret. They\'re the tunes that turn a rhythm player into a flatpicker.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Learning the standards', blocks: [
        { p: 'The public-domain tunes are in the songbook below. For the newer standards (Blackberry Blossom, Whiskey Before Breakfast, Beaumont Rag), learn them from the teachers\' videos and add the tab from Songsterr under **Songs for this lesson**: KGuitar finds the hardest bars for you to loop.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Up the neck', blocks: [
        { p: 'Harder tunes move out of open position. Shift on a long note or an open string, using a guide finger (technique Unit 2), and keep down-up picking through the shift.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Practising the easy bars and skipping the hard ones.', right: 'Loop the hard bars at 70%; the rest comes free.' },
        { wrong: 'Breaking the down-up pattern when crossing strings.', right: 'Keep it: down on the beat, whatever the string.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Loop the hard bars first.',
      challenge: { ...tune('Devil\'s Dream (melody)', 'devilsdream', 'melody', 10, 'both parts at 100 BPM'), why: 'String crossing on every beat at a real tempo.' },
      goals: [
        { focus: 'Salt Creek', tasks: [tune('Salt Creek (melody)', 'saltcreek', 'melody', 10, 'both parts at 90 BPM')] },
        { focus: 'Billy in the Lowground', tasks: [tune('Billy in the Lowground (melody)', 'lowground', 'melody', 10, 'at 90 BPM')] },
        { focus: 'Red Haired Boy', tasks: [tune('Red Haired Boy (melody)', 'redhaired', 'melody', 10, 'at 90 BPM')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Add a standard from Songsterr in Songs for this lesson below and practise its hardest bars.' },
      ],
      tasks: [tune('Bill Cheatham (melody)', 'cheatham', 'melody', 8), tune('Sally Goodin (melody)', 'sallygoodin', 'melody', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Salt Creek (melody)', 'saltcreek', 'melody', 4) },
        { skill: 'Play', ...tune('Billy in the Lowground (melody)', 'lowground', 'melody', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Fiddle tunes 2: faster tunes, more of the neck". Quiz me as my teacher, one question at a time: (1) how to learn a standard that isn\'t in the songbook, (2) how to shift up the neck in a tune, (3) how to practise the hard bars. Keep it short.',
        points: ['from the teachers\' videos, plus a Songsterr tab added under Songs for this lesson', 'on a long note or open string with a guide finger, keeping down-up picking', 'loop them at 70%'],
      },
    },
  ],
}

export const B8_BREAK: CourseLesson = {
  id: 'b8-break', course: 'bluegrass', level: 4, n: 2, title: 'Taking a break: a solo from the melody', minutes: 45,
  goal: 'Build a guitar break from a song\'s melody: melody first, then fills, runs and double stops, ending with a G run.',
  builds: ['b6-licks', 'b7-fiddle2'],
  topics: ['bluegrass', 'flatpicking', 'soloing', 'melody'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'In a jam, each player takes a **break** (a solo) on the song in turn. A bluegrass break isn\'t random notes: it\'s the **melody**, decorated. Listeners should still recognise the song.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Melody first', blocks: [
        { p: 'Find the melody on the guitar, in open position, using the notes of each chord. Play it plainly in rhythm. This is already a break.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Fill the long notes', blocks: [
        { p: 'Where the melody holds a note, fill with eighth notes: scale notes around it, a hammer-on from an open string, a little run into the next melody note. Keep the melody notes on the strong beats.' },
      ],
    },
    {
      kind: 'learn', title: '3 · End with a run', blocks: [
        { p: 'Finish on a G run (or its version in the song\'s key) so the band hears the break end, then go straight back to rhythm.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Licks that lose the melody.', right: 'Melody notes on the strong beats, decoration between.' },
        { wrong: 'Stopping when you miss a note.', right: 'Keep the time going; the band doesn\'t stop.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Sing the melody, then play it, then decorate.',
      challenge: { ...tune('Nine Pound Hammer: backing', 'ninepound', 'boom', 10, 'your own break over the band, melody recognisable'), why: 'Your first break on a real bluegrass song.' },
      goals: [
        { focus: 'Plain melody', tasks: [tune('Boil Them Cabbage Down (words and melody)', 'cabbage', 'words', 8, 'find the melody under the words')] },
        { focus: 'Decorate', tasks: [tune('Cripple Creek: full arrangement', 'cripple', 'full', 8, 'hear how the melody is filled')] },
        { focus: 'Endings', tasks: [licks('Bluegrass licks', 'bluegrass', 6, 'two ending runs')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Take turns with yourself: one round of rhythm (record it in the looper), then your break over it.' },
      ],
      tasks: [go('Loop your rhythm, then break over it', { jam: 'loop' }, 10, 'the looper', 'one full break over your own rhythm')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Cripple Creek: full arrangement', 'cripple', 'full', 4) },
        { skill: 'Play', ...tune('Nine Pound Hammer: your break', 'ninepound', 'boom', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Taking a break: a solo from the melody". Quiz me as my teacher, one question at a time: (1) what a break is in a jam, (2) how to build one from the melody, (3) how to end it. Keep it short.',
        points: ['each player\'s solo turn on the song', 'play the melody plainly, then fill the long notes keeping melody notes on strong beats', 'a G run (in the song\'s key), then back to rhythm'],
      },
    },
  ],
}

// ---- Unit 5 · The masters and speed ----------------------------------------------------------------------------

export const B9_DOC: CourseLesson = {
  id: 'b9-doc', course: 'bluegrass', level: 5, n: 1, title: 'Doc Watson and Tony Rice: tone, timing and classic breaks', minutes: 45,
  goal: 'Hear and copy what makes Doc Watson\'s and Tony Rice\'s playing so strong: tone from the pick, rock-solid time and melodic breaks.',
  builds: ['b8-break'],
  topics: ['bluegrass', 'flatpicking', 'tone', 'timing'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Doc Watson brought flatpicked fiddle tunes to the guitar, and Tony Rice brought power, tone and jazz-tinged ideas. Almost every flatpicker since learned from them. Studying how they play teaches you what to aim for.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Tone', blocks: [
        { p: 'Both get a big, clear tone: a heavy pick, picking with conviction near the soundhole, and fretting firmly. Tony Rice in particular plays loud and lets the guitar ring.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Time', blocks: [
        { p: 'Their timing is relaxed but exact: the downstrokes land squarely on the beat. Record yourself with the band and compare: is every beat as solid?' },
      ],
    },
    {
      kind: 'learn', title: '3 · Learning from recordings', blocks: [
        { p: 'Pick one of their breaks from the videos, slow it down, and learn four bars at a time. Copying the masters note for note is how bluegrass has always been learned.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Playing timidly with a thin pick.', right: 'A heavy pick and confident strokes.' },
        { wrong: 'Copying the notes but not the time.', right: 'Copy the feel: where the accents fall.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Use the teachers\' video parts as your listening; slow them down.',
      challenge: { ...tune('Devil\'s Dream (melody)', 'devilsdream', 'melody', 10, 'with big tone and exact time at 100 BPM'), why: 'A Doc Watson favourite: play it with his tone and time.' },
      goals: [
        { focus: 'Tone', tasks: [tune('Soldier\'s Joy (melody)', 'soldier', 'melody', 8, 'loud, clear, every note ringing')] },
        { focus: 'Time', tasks: [go('Record yourself and listen', { tool: 'recordings' }, 6, 'My recordings', 'one run where every downbeat is solid')] },
        { focus: 'Crosspicking', tasks: [x('Crosspicking: G – C – D', 'PK-36', 5, 'Tony Rice style, ringing')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Add one of their famous tunes from Songsterr under Songs for this lesson and learn its first part.' },
      ],
      tasks: [licks('Modern bluegrass flatpicking licks', 'billy', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Soldier\'s Joy (melody)', 'soldier', 'melody', 4) },
        { skill: 'Play', ...x('Crosspicking: G – C – D', 'PK-36', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Doc Watson and Tony Rice: tone, timing and classic breaks". Quiz me as my teacher, one question at a time: (1) what each brought to bluegrass guitar, (2) how they get their tone, (3) how to learn from their recordings. Keep it short.',
        points: ['Doc: fiddle tunes on guitar; Tony Rice: power, tone, jazz-tinged ideas', 'heavy pick, confident strokes, firm fretting, letting it ring', 'slow it down, four bars at a time, copy the feel too'],
      },
    },
  ],
}

export const B10_SPEED: CourseLesson = {
  id: 'b10-speed', course: 'bluegrass', level: 5, n: 2, title: 'Up to speed: tempo ladders and jam tunes', minutes: 45,
  goal: 'Take your tunes from practice tempo to jam tempo, and know how a bluegrass jam works.',
  builds: ['b9-doc', 't10-speed'],
  topics: ['bluegrass', 'flatpicking', 'speed', 'fiddle-tunes'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Jams play fiddle tunes fast (often 110–130 BPM and up). Getting there is about method, not luck: a tempo ladder and lots of relaxed repetition.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The tempo ladder', blocks: [
        { p: 'Play the tune at a tempo where it\'s clean, then add 4 BPM and play it again; after three clean runs, add 4 more. When it breaks, drop 10 BPM and finish the session there. Next day, start a little higher.' },
      ],
    },
    {
      kind: 'learn', title: '2 · How a jam works', blocks: [
        { list: [
          'Someone calls a tune and its key, then **kicks it off** (plays it once through).',
          'Breaks go round the circle; when it\'s not your turn, play rhythm (quietly while someone sings).',
          'Watch the person leading for the ending (often a raised foot or a nod).',
        ] },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Practising at jam speed before it\'s clean slowly.', right: 'Climb the ladder; clean before fast.' },
        { wrong: 'Playing lead under someone else\'s break.', right: 'Rhythm when it\'s not your turn.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Pick three tunes and climb the ladder with each this week.',
      challenge: { ...tune('Devil\'s Dream (melody)', 'devilsdream', 'melody', 10, 'at 120 BPM, clean'), why: 'A jam tempo on a hard tune.' },
      goals: [
        { focus: 'Ladder 1', tasks: [tune('Soldier\'s Joy (melody)', 'soldier', 'melody', 8, 'up to 110 BPM')] },
        { focus: 'Ladder 2', tasks: [tune('Salt Creek (melody)', 'saltcreek', 'melody', 8, 'up to 110 BPM')] },
        { focus: 'Ladder 3', tasks: [tune('Eighth of January (melody)', 'eighthjan', 'melody', 8, 'up to 110 BPM')] },
        { focus: 'The log', tasks: [go('Speed Builder Lab: log your clean tempo', { learn: 'exercises' }, 5, 'on the Exercises page', 'a clean tempo for each tune')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a pretend jam: kick off a tune, take a break, play rhythm for a round, take another break.' },
      ],
      tasks: [JAM('a full round: kick-off, break, rhythm, break'), tune('Arkansas Traveler (melody)', 'arkansas', 'melody', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Soldier\'s Joy (melody)', 'soldier', 'melody', 4) },
        { skill: 'Play', ...tune('Salt Creek (melody)', 'saltcreek', 'melody', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Up to speed: tempo ladders and jam tunes". Quiz me as my teacher, one question at a time: (1) how a tempo ladder works, (2) how a bluegrass jam runs, (3) what to play when it\'s not your break. Keep it short.',
        points: ['clean tempo, +4 BPM after three clean runs, drop 10 when it breaks', 'a tune is called and kicked off, breaks go round, watch the leader for the ending', 'rhythm, quietly under singing'],
      },
    },
  ],
}

export const BLUEGRASS: CourseLesson[] = [B1_RHYTHM, B2_RUNS, B3_CARTER, B4_FIDDLE1, B5_CROSS, B6_LICKS, B7_FIDDLE2, B8_BREAK, B9_DOC, B10_SPEED]
