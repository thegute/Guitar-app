// The acoustic singer-songwriter course (notes/COURSES-PLAN.md): 10 lessons in 5 units in the Dylan Gossett / Zach Bryan /
// Noah Kahan direction, built around Paul Davids (Acoustic Adventure, his own course), Daniel Chavez and The Guitar Factory
// (videos from the Mac's review-3-acoustic into the watch data), with public-domain folk songs and KGuitar's own pieces.
// Their songs are never put in the app: he adds them from Songsterr under "Songs for this lesson".
import type { Go } from '../learn/path'
import type { CourseLesson, Task } from './types'

const x = (label: string, exercise: string, minutes: number, goal?: string): Task => ({ label, exercise, minutes, goal })
const go = (label: string, to: Go, minutes: number, note: string, goal?: string): Task => ({ label, go: to, minutes, note, goal })
const tune = (label: string, song: string, part: string, minutes = 8, goal?: string): Task => ({ label, go: { songbook: { song, part } }, minutes, note: 'songbook, opens in Play', goal })
const licks = (label: string, style: string, minutes: number, goal?: string): Task => ({ label, go: { licks: style }, minutes, note: 'the must-know licks', goal })
const STRUM = (goal: string) => go('Jam: strum with a band', { jam: 'strum' }, 8, 'your own progression and a drummer', goal)
const MY_SONG = go('Add a song you love', { songs: 'add' }, 5, 'Songs → Add a song (Songsterr in the phone app)')

// ---- Unit 1 · Chords and the capo ------------------------------------------------------------------------------

export const A1_ANCHOR: CourseLesson = {
  id: 'a1-anchor', course: 'acoustic', level: 1, n: 1, title: 'The singer-songwriter chord palette: anchor fingers', minutes: 40,
  goal: 'Play G, Cadd9, D and Em7 with the ring and little fingers anchored, and change between them without a gap.',
  topics: ['acoustic', 'chords', 'singer-songwriter', 'chord-changes'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'A huge number of modern acoustic songs use four chords played a special way: **G, Cadd9, D and Em7** with the ring and little fingers left in the same place. The anchored fingers make the changes fast, and the shared high notes make the chords ring together into that big, open singer-songwriter sound.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The four shapes', blocks: [
        { list: [
          '**G**: low E fret 3 (middle finger), A fret 2 (index), and **B and high E at fret 3** (ring and little finger).',
          '**Cadd9**: move the index and middle fingers over one string (A fret 3, D fret 2); the ring and little fingers stay on B 3 and E 3.',
          '**Em7**: middle and index on A 2 and D 2 (or just lift to the A and D strings at fret 2); ring and little still on 3.',
          '**D** (or Dsus4): D string open, G fret 2, ring and little on B 3 and E 3 gives Dsus4; plain D moves the little finger to E fret 2.',
        ] },
      ],
    },
    {
      kind: 'learn', title: '2 · The anchor', blocks: [
        { p: 'The ring and little fingers never leave the B and E strings at fret 3. Only the other two fingers move. Think of the anchor as a pivot: the hand stays in one place and changes are tiny.' },
      ],
    },
    {
      kind: 'learn', title: '3 · Changing in time', blocks: [
        { p: 'Change on the last strum of the bar: let that strum be an open-string strum while the fingers move. Nobody hears the gap, and you arrive on the 1.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Lifting the whole hand between chords.', right: 'Leave the ring and little fingers anchored; move only two fingers.' },
        { wrong: 'Arriving late on the new chord.', right: 'Move during the last strum of the bar.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'One-minute changes: how many clean changes can you make?',
      challenge: { ...x('Down on every beat: I – V – vi – IV (G D Em C)', 'ST-10', 6, 'the four-chord song, no gaps, at 100 BPM'), why: 'The most common progression in pop and folk, with the anchored shapes.' },
      goals: [
        { focus: 'G to Em', tasks: [x('G to Em', 'CH-10', 4, '30 clean changes a minute')] },
        { focus: 'Em to C', tasks: [x('Em to C', 'CH-11', 4, 'with Cadd9: 30 a minute')] },
        { focus: 'C to D and D to G', tasks: [x('C to D', 'CH-12', 4), x('G to D', 'CH-15', 4)] },
        { focus: 'Count them', tasks: [go('Chord changes: one-minute count', { tool: 'changes' }, 4, 'counts your changes with the mic', 'a new best for G – Cadd9')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a song with these chords, and add one you love from Songsterr below: most singer-songwriter songs use this palette, often with a capo (next lesson).' },
      ],
      tasks: [tune('Gravel Road Home', 'gravel', 'boom', 8), MY_SONG],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('G D Em C on every beat', 'ST-10', 3) },
        { skill: 'Play', ...x('G to Em', 'CH-10', 2) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "The singer-songwriter chord palette: anchor fingers". Quiz me as my teacher, one question at a time: (1) the four chord shapes, (2) which fingers stay anchored and why, (3) how to change chords in time. Keep it short.',
        points: ['G, Cadd9, Em7 and D/Dsus4 with ring and little fingers on B 3 and E 3', 'ring and little fingers stay put: tiny changes and ringing shared notes', 'move during the last strum of the bar and land on the 1'],
      },
    },
  ],
}

export const A2_CAPO: CourseLesson = {
  id: 'a2-capo', course: 'acoustic', level: 1, n: 2, title: 'The capo: any key with the same shapes', minutes: 35,
  goal: 'Use a capo to put a song in the key that suits your voice, and work out which key you\'re really playing in.',
  builds: ['a1-anchor'],
  topics: ['acoustic', 'capo', 'keys', 'singer-songwriter'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Most singer-songwriters play the same open shapes and move the **capo** to change the key. It lets you sing comfortably, match a recording, and keep the ringing open-string sound in any key.' },
      ],
    },
    {
      kind: 'learn', title: '1 · How a capo works', blocks: [
        { p: 'The capo is a movable nut. With the capo on fret 2, a G **shape** sounds as A, two frets (a whole step) higher. Every fret is a half step: capo 1 raises everything a half step, capo 4 by four half steps.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Finding your key', blocks: [
        { p: 'Sing the highest line of the chorus. If it strains, move the capo **down** a fret; if it sits too low and mumbly, move it **up**. Note the fret and the shapes: "G shapes, capo 3" is a complete key description.' },
      ],
    },
    {
      kind: 'learn', title: '3 · Putting it on', blocks: [
        { p: 'Place it just behind the fret (like a finger), straight across, tight enough that nothing buzzes but not so tight that the strings go sharp. Retune quickly after.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Capo in the middle of the fret space.', right: 'Just behind the fret, straight.' },
        { wrong: 'Forcing your voice into the record\'s key.', right: 'Move the capo to your key.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Play the same four chords with the capo on 0, 2, 4 and 7: same shapes, new keys.',
      challenge: { ...x('Campfire strum: I – V – vi – IV (D A Bm G)', 'ST-24', 6, 'with G shapes and the capo where it suits your voice'), why: 'The same song in a new key: hear the capo do the work.' },
      goals: [
        { focus: 'Same shapes, new key', tasks: [x('Campfire strum: I – V – vi – IV (G D Em C)', 'ST-21', 5, 'capo 2, then capo 4')] },
        { focus: 'Your key', tasks: [tune('Red River Valley (words)', 'redriver', 'words', 6, 'find the capo fret that suits your voice')] },
        { focus: 'The tuner', tasks: [go('Tuner', { tab: 'tuner' }, 2, 'retune after the capo goes on', 'in tune with the capo on')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Add a song you love and play it with the capo where the recording has it, then where your voice likes it.' },
      ],
      tasks: [MY_SONG, tune('Down in the Valley (words)', 'valley', 'words', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Campfire strum: G D Em C', 'ST-21', 3) },
        { skill: 'Play', ...x('Campfire strum: D A Bm G', 'ST-24', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "The capo: any key with the same shapes". Quiz me as my teacher, one question at a time: (1) what a capo does, (2) how far a capo on fret 2 moves a G shape, (3) how to find the right key for your voice. Keep it short.',
        points: ['a movable nut: same shapes in a higher key', 'a whole step: G shape sounds as A', 'sing the highest chorus line and move the capo down if it strains, up if it\'s too low'],
      },
    },
  ],
}

// ---- Unit 2 · Strumming ----------------------------------------------------------------------------------------

export const A3_STRUM: CourseLesson = {
  id: 'a3-strum', course: 'acoustic', level: 2, n: 1, title: 'Strumming that drives: patterns, accents and dynamics', minutes: 40,
  goal: 'Strum with a hand that keeps moving down-up in eighths, choose which strums hit, accent beats 2 and 4, and play quiet and loud on purpose.',
  builds: ['a1-anchor'],
  topics: ['acoustic', 'strumming', 'rhythm', 'dynamics'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'In a singer-songwriter song, the strum **is** the band: drums, bass and energy. A steady, dynamic strum makes three chords sound like a record; a stiff one makes them sound like practice.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The hand never stops', blocks: [
        { p: 'Down on every beat, up on every "and", all the time. A pattern like **D, D U, U D U** is just this motion with some strokes missing the strings. Keep the arm swinging and the timing stays.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Accents', blocks: [
        { p: 'Hit beats **2 and 4** a little harder (where the snare drum would be). It instantly sounds like a groove instead of a list of strums.' },
      ],
    },
    {
      kind: 'learn', title: '3 · Dynamics', blocks: [
        { list: [
          '**Verse**: lighter, fewer strings, sometimes palm-muted near the bridge.',
          '**Chorus**: full strums, all strings, more volume.',
          'Build into the chorus over the last bar; drop back after it.',
        ] },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Stopping the arm to "place" each strum.', right: 'Constant down-up; miss the strings for the gaps.' },
        { wrong: 'Every strum the same volume.', right: 'Accents on 2 and 4; quieter verses, bigger choruses.' },
        { wrong: 'A tight wrist.', right: 'Loose wrist, the pick flexing slightly through the strings.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'With the metronome or the band, accents on 2 and 4.',
      challenge: { ...x('Pop push (D, D U, U, U): I – V – vi – IV', 'ST-33', 6, 'clean at 90 BPM'), why: 'The syncopated pop strum: the "push" ahead of beat 3.' },
      goals: [
        { focus: 'Constant motion', tasks: [x('Down-up eighths: I – V – vi – IV', 'ST-17', 5, 'even at 90 BPM')] },
        { focus: 'The campfire strum', tasks: [x('Campfire strum (D, D U, U D U): I – IV – V', 'ST-20', 5)] },
        { focus: 'The rock strum', tasks: [x('Rock strum (D, D U D U D U): I – V – vi – IV', 'ST-28', 5)] },
        { focus: 'With a band', tasks: [STRUM('one verse quiet, one chorus big')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a song with a quiet verse and a big chorus.' },
      ],
      tasks: [tune('Oh! Susanna (words)', 'susanna', 'words', 6), MY_SONG],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Campfire strum', 'ST-20', 3) },
        { skill: 'Play', ...x('Pop push', 'ST-33', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Strumming that drives: patterns, accents and dynamics". Quiz me as my teacher, one question at a time: (1) why the strumming hand never stops, (2) where to accent, (3) how to use dynamics in a song. Keep it short.',
        points: ['constant down-up keeps time; patterns are missed strokes', 'beats 2 and 4, where the snare is', 'lighter verses, full choruses, build into the chorus'],
      },
    },
  ],
}

export const A4_COUNTRY: CourseLesson = {
  id: 'a4-country', course: 'acoustic', level: 2, n: 2, title: 'Country and Americana strumming: boom-chuck and the raw drive', minutes: 40,
  goal: 'Mix bass notes into your strumming (boom-chuck), and play the raw, driving acoustic strum of modern Americana.',
  builds: ['a3-strum', 'b1-rhythm'],
  topics: ['acoustic', 'country', 'strumming', 'boom-chuck'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Country and Americana songs (Zach Bryan, Tyler Childers, Dylan Gossett) sit on two sounds: the **boom-chuck** of bass note and strum, and a **raw, driving** strum played hard with a capo. Both come straight from old-time and bluegrass rhythm.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Boom-chuck on a song', blocks: [
        { p: 'Bass note on 1, strum on 2, the other bass note on 3, strum on 4 (the bluegrass lesson goes deeper). Add a walk into each new chord to sound like a band.' },
      ],
    },
    {
      kind: 'learn', title: '2 · The raw drive', blocks: [
        { p: 'Steady eighth-note strums, played with conviction: a firm pick, the whole arm loose, accents on 2 and 4, little palm-muting. The edge comes from **energy and steady time**, not from fancy patterns.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Bass notes on the wrong string.', right: 'The root on 1, the 5th (or another chord note) on 3.' },
        { wrong: 'Drive turning into rushing.', right: 'Hard and steady: the metronome stays the boss.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Boom-chuck first, then the driving strum.',
      challenge: { ...x('Rock strum (D, D U D U D U): I – IV – V', 'ST-27', 6, 'hard and steady at 120 BPM'), why: 'Energy without rushing: the Americana drive.' },
      goals: [
        { focus: 'Boom-chuck', tasks: [x('Boom-chick (bass and strum)', 'ST-1', 5, 'G, C and D at 100 BPM')] },
        { focus: 'Boom-chicka', tasks: [x('Boom-chicka (bass, down-up)', 'ST-2', 5)] },
        { focus: 'Waltz', tasks: [x('Waltz strum (3/4): I – IV – V', 'ST-40', 5, 'many country songs are in 3')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a country song with boom-chuck in the verse and the driving strum in the chorus.' },
      ],
      tasks: [tune('Long Way From Here', 'longway', 'perc', 8), tune('Creek Bed Waltz', 'creekbed', 'waltz', 6), licks('Country licks', 'country', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Boom-chick', 'ST-1', 3) },
        { skill: 'Play', ...x('Rock strum: I – IV – V', 'ST-27', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Country and Americana strumming: boom-chuck and the raw drive". Quiz me as my teacher, one question at a time: (1) how boom-chuck works, (2) where the raw drive comes from, (3) how to use both in a song. Keep it short.',
        points: ['root on 1, strum on 2, other bass note on 3, strum on 4', 'steady eighths played with conviction and accents on 2 and 4, not fancy patterns', 'boom-chuck in the verse, driving strum in the chorus'],
      },
    },
  ],
}

// ---- Unit 3 · Inside the chords --------------------------------------------------------------------------------

export const A5_EMB: CourseLesson = {
  id: 'a5-emb', course: 'acoustic', level: 3, n: 1, title: 'Embellishments inside the strum: hammer-ons, sus and add9', minutes: 40,
  goal: 'Decorate chords while strumming with hammer-ons from open strings and sus2, sus4 and add9 moves, without breaking the strum.',
  builds: ['a3-strum'],
  topics: ['acoustic', 'embellishments', 'sus-chords', 'strumming'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'The difference between strumming chords and playing a **part** is in the little moves inside the chords: a finger lifted and put back, a hammer-on in the strum. It\'s what makes a single acoustic sound full and alive.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Sus moves', blocks: [
        { list: [
          '**D → Dsus4 → D**: add the little finger on the high E fret 3, then lift it.',
          '**D → Dsus2 → D**: lift the finger off the high E (open E).',
          '**A → Asus4 / Asus2**, **C → Cadd9**: the same idea on other chords.',
          'Do it on the off-beat strums, keep the strumming hand going.',
        ] },
      ],
    },
    {
      kind: 'learn', title: '2 · Hammer-ons in the strum', blocks: [
        { p: 'Strum the chord with one finger off, then hammer it on during the next strum: Em with the D-string note hammered on, or C hammering the D string from open to fret 2. Bass-note hammer-ons on the first beat are a classic folk sound.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Stopping the strum to do the move.', right: 'The strumming hand keeps going; the fretting hand decorates.' },
        { wrong: 'Decorating every bar.', right: 'Use them where the singer leaves space.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'One move per chord, in time.',
      challenge: { ...x('Campfire strum: 50s (C Am F G)', 'ST-25', 6, 'one sus move per bar, strum unbroken'), why: 'Decorating while the progression keeps moving.' },
      goals: [
        { focus: 'D chord moves', tasks: [x('Campfire strum: I – IV – V (A D E)', 'ST-23', 5, 'Dsus4 and Dsus2 on the D bars')] },
        { focus: 'Hammer-ons from open strings', tasks: [x('Pull-offs to the open string', 'LG-26', 4), x('Hammer-ons with fingers 1 and 3', 'LG-2', 4)] },
        { focus: 'Licks', tasks: [licks('Acoustic singer-songwriter licks', 'acoustic', 6)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Add decorations to a song you know: one per chord, where the singer breathes.' },
      ],
      tasks: [tune('Porch Light', 'porch', 'travis', 8), MY_SONG],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Campfire strum: A D E', 'ST-23', 3) },
        { skill: 'Play', ...x('Campfire strum: C Am F G', 'ST-25', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Embellishments inside the strum: hammer-ons, sus and add9". Quiz me as my teacher, one question at a time: (1) the Dsus4 and Dsus2 moves, (2) hammer-ons inside a strum, (3) when to decorate. Keep it short.',
        points: ['add the little finger on high E 3 for sus4, lift the high E finger for sus2, back to D', 'strum with a finger off, hammer it on during the next strum', 'where the singer leaves space, not every bar'],
      },
    },
  ],
}

export const A6_WALK: CourseLesson = {
  id: 'a6-walk', course: 'acoustic', level: 3, n: 2, title: 'Bass walk-ups and walk-downs', minutes: 35,
  goal: 'Walk the bass between chords (G to C, G to Em, C to G, D to G) in time with the strum.',
  builds: ['a5-emb'],
  topics: ['acoustic', 'bass-runs', 'walk-ups', 'chord-changes'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'A walking bass line between two chords is like a bass player joining the song. It leads the listener\'s ear to the next chord and makes simple progressions sound arranged.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The common walks', blocks: [
        { list: [
          '**G → C** (up): G (low E 3), A (open A), B (A 2), C.',
          '**G → Em** (down): G, F♯ (low E 2), E (open low E).',
          '**C → G** (down): C (A 3), B (A 2), A (open A), G (low E 3).',
          '**D → G**: D (open D), E (D 2), F♯ (D 4), G (low E 3 or D 5).',
        ] },
      ],
    },
    {
      kind: 'learn', title: '2 · In time', blocks: [
        { p: 'Usually one walk note per beat in the last bar before the change, single picked notes in place of strums. Arrive on the new chord on beat 1.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'A walk that lands late.', right: 'Count it: one note per beat, new chord on the 1.' },
        { wrong: 'Walking into every chord.', right: 'At the ends of lines or into a new section.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Slow, one note per beat.',
      challenge: { ...tune('Red River Valley: Travis', 'redriver', 'travis', 8, 'with a walk into every chorus'), why: 'Walks inside a fingerpicked song.' },
      goals: [
        { focus: 'Walks with strums', tasks: [x('Two strums a bar: I – IV – V (G C D)', 'ST-13', 5, 'a walk into each C and back to G')] },
        { focus: 'Walks in a progression', tasks: [x('Two strums a bar: I – V – vi – IV', 'ST-14', 5, 'walk G to Em')] },
        { focus: 'Fills', tasks: [go('Fills workshop', { tool: 'fills' }, 6, 'the bass walk-up steps', 'two walks you like')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Add walks into the chorus of a song you play.' },
      ],
      tasks: [tune('Home on the Range (words)', 'range', 'words', 6), MY_SONG],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Two strums a bar: G C D', 'ST-13', 3) },
        { skill: 'Play', ...x('Two strums a bar: G D Em C', 'ST-14', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Bass walk-ups and walk-downs". Quiz me as my teacher, one question at a time: (1) the walk from G to C, (2) the walk from G to Em, (3) how to fit a walk in time. Keep it short.',
        points: ['G, A, B, then C', 'G, F♯, then E', 'one note per beat in the last bar, new chord on the 1'],
      },
    },
  ],
}

// ---- Unit 4 · Fingers and colours ------------------------------------------------------------------------------

export const A7_PICK: CourseLesson = {
  id: 'a7-pick', course: 'acoustic', level: 4, n: 1, title: 'Fingerpicking for songs: patterns that carry a vocal', minutes: 45,
  goal: 'Play two or three fingerpicking patterns (alternating thumb, arpeggios) steadily enough to sing over.',
  builds: ['a6-walk'],
  topics: ['acoustic', 'fingerpicking', 'travis-picking', 'fingerstyle'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'A fingerpicked part turns a quiet song intimate: the thumb keeps the bass, the fingers make a soft rolling pattern, and there\'s room for the voice. Most singer-songwriters use just a few patterns, played very steadily.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The thumb', blocks: [
        { p: 'The thumb (p) plays the bass on every beat, alternating between two bass strings of the chord (the **alternating thumb**). It must be **automatic**: practise it alone until you could talk over it.' },
      ],
    },
    {
      kind: 'learn', title: '2 · The fingers', blocks: [
        { list: [
          'Index (i) on the G string, middle (m) on the B, ring (a) on the high E, roughly.',
          '**Arpeggio**: p-i-m-a, one note per eighth: soft and rolling.',
          '**Travis**: the fingers play between the thumb notes (off-beats), a pinch (thumb + finger together) on beat 1.',
        ] },
      ],
    },
    {
      kind: 'learn', title: '3 · Steady enough to sing', blocks: [
        { p: 'Pick one pattern for a song and keep it the same throughout. Variety comes later; steadiness is what lets you sing.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'The thumb following the fingers\' rhythm.', right: 'Thumb on every beat, like a metronome.' },
        { wrong: 'Changing patterns every bar.', right: 'One pattern per song.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Thumb alone first, then add fingers.',
      challenge: { ...x('Basic Travis: G – Em – C – D', 'FS-4', 8, 'steady at 80 BPM, then hum over it'), why: 'The Travis pattern under the four-chord song: the singer-songwriter\'s workhorse.' },
      goals: [
        { focus: 'Thumb', tasks: [x('Alternating thumb: G – Em – C – D', 'FS-2', 5, 'automatic at 80 BPM')] },
        { focus: 'Arpeggio', tasks: [x('Up and down (ballad): G – Em – C – D', 'FS-18', 5)] },
        { focus: 'Pinch', tasks: [x('Pinch on beat 1: G – Em – C – D', 'FS-6', 5)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a folk song fingerpicked, then hum the melody over it.' },
      ],
      tasks: [tune('Wayfaring Stranger: Travis', 'stranger', 'travis', 8), tune('Scarborough Fair: arpeggio', 'scarborough', 'arp', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Alternating thumb', 'FS-2', 3) },
        { skill: 'Play', ...x('Basic Travis', 'FS-4', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Fingerpicking for songs: patterns that carry a vocal". Quiz me as my teacher, one question at a time: (1) what the thumb does, (2) the arpeggio and Travis patterns, (3) how to make it steady enough to sing over. Keep it short.',
        points: ['bass on every beat, alternating between two strings', 'arpeggio p-i-m-a; Travis: fingers between thumb notes, a pinch on 1', 'one pattern per song, thumb automatic'],
      },
    },
  ],
}

export const A8_DRONE: CourseLesson = {
  id: 'a8-drone', course: 'acoustic', level: 4, n: 2, title: 'Open strings and drones: big voicings up the neck', minutes: 40,
  goal: 'Move chord shapes up the neck while open strings keep ringing, for the big, shimmering acoustic sound.',
  builds: ['a7-pick', 'a1-anchor'],
  topics: ['acoustic', 'open-strings', 'drones', 'voicings'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Slide a simple shape up the neck while the open G, B or E strings keep ringing and you get rich chords no one taught you: the shimmering sound of so much modern acoustic music. The open strings act as a **drone** that every chord shares.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Shapes with open strings', blocks: [
        { p: 'Take a two- or three-finger shape on the lower strings and move it up the neck, strumming the open top strings with it. Many positions sound beautiful; some clash. Your ear decides: keep the ones that ring.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Why it works', blocks: [
        { p: 'Open strings E, B and G belong to the keys of E, G and D. In those keys they fit (or add lovely colour to) most chords, which is why drone voicings sound best in G, D and E (and with a capo, anywhere).' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Muting the open strings by accident.', right: 'Arch the fingers so the open strings ring.' },
        { wrong: 'Keeping a position that clashes.', right: 'Listen: if it sounds sour, move on.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Strum slowly and let everything ring.',
      challenge: { ...x('Sixteenth-note roll: G – Em – C – D', 'FS-22', 6, 'all strings ringing'), why: 'A rolling pattern over ringing open strings.' },
      goals: [
        { focus: 'Shared notes', tasks: [x('Rising arpeggio: G – Em – C – D', 'FS-16', 5, 'let each note ring')] },
        { focus: 'Rolling 3-3-2', tasks: [x('Rolling 3-3-2: G – Em – C – D', 'FS-14', 5)] },
        { focus: 'Licks', tasks: [licks('Acoustic singer-songwriter licks', 'acoustic', 6, 'one with open strings ringing')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Replace one chord in a song with a drone voicing up the neck and hear how it opens up.' },
      ],
      tasks: [tune('Simple Gifts: arpeggio', 'gifts', 'arp', 6), MY_SONG],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Rising arpeggio', 'FS-16', 3) },
        { skill: 'Play', ...x('Rolling 3-3-2', 'FS-14', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Open strings and drones: big voicings up the neck". Quiz me as my teacher, one question at a time: (1) what a drone voicing is, (2) why it works best in G, D and E, (3) how to find good positions. Keep it short.',
        points: ['a shape moved up the neck with open strings ringing', 'the open E, B and G belong to those keys', 'by ear: keep the positions that ring, drop the ones that clash'],
      },
    },
  ],
}

// ---- Unit 5 · The song -----------------------------------------------------------------------------------------

export const A9_SING: CourseLesson = {
  id: 'a9-sing', course: 'acoustic', level: 5, n: 1, title: 'Singing while you play', minutes: 40,
  goal: 'Keep a strum or picking pattern going on autopilot while you sing, using a step-by-step method.',
  builds: ['a3-strum', 'a7-pick'],
  topics: ['acoustic', 'singing', 'coordination', 'singer-songwriter'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Your hands and your voice want to follow each other. The fix is a method: make the guitar part automatic, then add the voice in small steps.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Autopilot first', blocks: [
        { p: 'Simplify the guitar part (down-strums on every beat if needed) and play it until you could talk over it. Then speak the lyrics in rhythm over it, then hum the melody, then sing.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Find where words meet strums', blocks: [
        { p: 'Mark which word falls on which beat (usually the chord change lands on a stressed word). Practise just those meeting points slowly. Once they line up, the rest follows.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Singing with the full strum pattern from day one.', right: 'Simplify the guitar first, add the pattern back later.' },
        { wrong: 'Stopping the guitar when the voice slips.', right: 'Keep the hands going; let the voice rejoin.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Speak, hum, then sing: one step at a time.',
      challenge: { ...tune('Red River Valley (words)', 'redriver', 'words', 8, 'sing the whole song while strumming'), why: 'A whole song, sung and played.' },
      goals: [
        { focus: 'Autopilot', tasks: [x('Down on every beat: I – IV – V (G C D)', 'ST-9', 5, 'talk to someone while you play it')] },
        { focus: 'A simple song', tasks: [tune('Down in the Valley (words)', 'valley', 'words', 6, 'speak the words in rhythm, then sing')] },
        { focus: 'Add the pattern', tasks: [tune('Clementine (words)', 'clementine', 'words', 6, 'sing over the waltz strum')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Sing a song you love: add it below and work through the steps.' },
      ],
      tasks: [MY_SONG, go('Record yourself and listen', { tool: 'recordings' }, 5, 'My recordings', 'one take singing and playing')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Down in the Valley', 'valley', 'words', 4) },
        { skill: 'Play', ...x('Down on every beat: G C D', 'ST-9', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Singing while you play". Quiz me as my teacher, one question at a time: (1) the step-by-step method, (2) what meeting points are, (3) what to do when the voice slips. Keep it short.',
        points: ['simplify the guitar until automatic, then speak, hum, sing', 'where stressed words meet strums or chord changes', 'keep the hands going and let the voice rejoin'],
      },
    },
  ],
}

export const A10_SONG: CourseLesson = {
  id: 'a10-song', course: 'acoustic', level: 5, n: 2, title: 'Putting a song together: form, dynamics and a full song', minutes: 50,
  goal: 'Arrange a whole song on one guitar: an intro, quiet verses, bigger choruses, a bridge and an ending, using everything in this course.',
  builds: ['a9-sing', 'a8-drone'],
  topics: ['acoustic', 'arranging', 'song-form', 'dynamics', 'singer-songwriter'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'A song played the same way from start to finish gets flat, however good the chords are. Arranging means choosing, section by section, what the guitar does, so the song has a journey.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Song form', blocks: [
        { p: 'Most songs: **intro**, **verse**, **chorus**, verse, chorus, **bridge**, chorus, **outro**. Write the sections down with their chords first.' },
      ],
    },
    {
      kind: 'learn', title: '2 · A plan for each section', blocks: [
        { list: [
          '**Intro**: the chorus chords, fingerpicked or with a lick.',
          '**Verse**: quieter: fingerpicking or a light, muted strum.',
          '**Chorus**: full strums, open drones, walks into it.',
          '**Bridge**: something different: half-time strums, a new pattern.',
          '**Outro**: the intro again, slowing, ending on one ringing chord.',
        ] },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'The same strum all the way through.', right: 'A plan per section.' },
        { wrong: 'A sudden stop at the end.', right: 'An outro that slows and rings.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Pick one song and arrange it this week.',
      challenge: { ...tune('Porch Light', 'porch', 'travis', 10, 'the whole piece with dynamics'), why: 'A whole song arranged for one guitar.' },
      goals: [
        { focus: 'Plan', tasks: [MY_SONG] },
        { focus: 'Verse and chorus', tasks: [x('Campfire strum: I – V – vi – IV', 'ST-21', 5, 'quiet verse, big chorus')] },
        { focus: 'Record it', tasks: [go('Record yourself and listen', { tool: 'recordings' }, 6, 'My recordings', 'one full take of your arrangement')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Loop your own rhythm part, then play the song over it, or play it for someone.' },
      ],
      tasks: [go('Loop your rhythm and play over it', { jam: 'loop' }, 10, 'the looper'), tune('Salt and Static', 'lanterns', 'ballad', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Porch Light', 'porch', 'travis', 4) },
        { skill: 'Play', ...x('Campfire strum', 'ST-21', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Putting a song together: form, dynamics and a full song". Quiz me as my teacher, one question at a time: (1) the usual song form, (2) what the guitar does in each section, (3) how to end a song. Keep it short.',
        points: ['intro, verse, chorus, verse, chorus, bridge, chorus, outro', 'quiet verses, full choruses, something different in the bridge', 'an outro that slows and ends on a ringing chord'],
      },
    },
  ],
}

export const ACOUSTIC: CourseLesson[] = [A1_ANCHOR, A2_CAPO, A3_STRUM, A4_COUNTRY, A5_EMB, A6_WALK, A7_PICK, A8_DRONE, A9_SING, A10_SONG]
