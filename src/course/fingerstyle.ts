// The fingerstyle course (notes/COURSES-PLAN.md): 10 lessons in 5 units, after Marco Cirillo, Paul Davids (Acoustic Adventure,
// his own course), Fingerstyle Guitar School and JustinGuitar, with videos from the Mac's review-4-paths. Uses the FS exercise
// family, the classical public-domain pieces and KGuitar's own fingerstyle pieces in the songbook.
import type { Go } from '../learn/path'
import type { CourseLesson, Task } from './types'

const x = (label: string, exercise: string, minutes: number, goal?: string): Task => ({ label, exercise, minutes, goal })
const go = (label: string, to: Go, minutes: number, note: string, goal?: string): Task => ({ label, go: to, minutes, note, goal })
const tune = (label: string, song: string, part: string, minutes = 8, goal?: string): Task => ({ label, go: { songbook: { song, part } }, minutes, note: 'songbook, opens in Play', goal })
const licks = (label: string, style: string, minutes: number, goal?: string): Task => ({ label, go: { licks: style }, minutes, note: 'the must-know licks', goal })
const MAKE = (goal: string) => go('Tab maker: Fingerpicking', { jam: 'tab' }, 8, 'Jam → Make a tab → Fingerpicking', goal)
const REC = (goal: string) => go('Record yourself and listen', { tool: 'recordings' }, 5, 'My recordings', goal)

export const F1_PIMA: CourseLesson = {
  id: 'f1-pima', course: 'fingerstyle', level: 1, n: 1, title: 'Fingerstyle basics: p-i-m-a and the free thumb', minutes: 40,
  goal: 'Pluck with thumb, index, middle and ring fingers from a relaxed hand position, each finger on its own string, with an even tone.',
  topics: ['fingerstyle', 'fingerpicking', 'technique'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Fingerstyle turns one guitar into a band: bass, chords and melody at once. It all rests on a relaxed picking hand where each finger knows its job.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The names and jobs', blocks: [
        { list: [
          '**p** (thumb): the bass strings E, A, D.',
          '**i** (index): the G string. **m** (middle): the B string. **a** (ring): the high E.',
          'The little finger can rest lightly on the top for support, or float.',
        ] },
      ],
    },
    {
      kind: 'learn', title: '2 · The stroke', blocks: [
        { p: 'Fingers pluck **up and into the palm** from the knuckle, not by pulling outwards. The thumb plucks **down and slightly forward**, staying outside the fingers. Pluck close to the string, with the fingertip (and nail, if you grow them).' },
      ],
    },
    {
      kind: 'learn', title: '3 · Even tone', blocks: [
        { p: 'Play p-i-m-a slowly on an open chord and listen: every note the same volume. The ring finger is usually the quiet one.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Plucking outward, so strings slap.', right: 'Up and into the palm, from the knuckle.' },
        { wrong: 'The thumb tangling with the index finger.', right: 'Thumb stays outside, forward of the fingers.' },
        { wrong: 'A weak ring finger.', right: 'Slow p-i-m-a, listening for even volume.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Slow and even.',
      challenge: { ...tune('Romanza: p-i-m-a arpeggios', 'romanza', 'pima', 8, 'the opening even at 60 BPM'), why: 'The classic piece built on a p-a-m-i triplet arpeggio.' },
      goals: [
        { focus: 'Rising', tasks: [x('Rising arpeggio: C – Am – Dm – G', 'FS-15', 5, 'even at 70 BPM')] },
        { focus: 'Up and down', tasks: [x('Up and down (ballad): C – Am – Dm – G', 'FS-17', 5)] },
        { focus: 'Falling', tasks: [x('Falling arpeggio (p-a-m-i): C – Am – Dm – G', 'FS-23', 5)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a folk song with a gentle arpeggio pattern.' },
      ],
      tasks: [tune('Scarborough Fair: arpeggio', 'scarborough', 'arp', 8), tune('Simple Gifts: arpeggio', 'gifts', 'arp', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Rising arpeggio', 'FS-15', 3) },
        { skill: 'Play', ...x('Falling arpeggio', 'FS-23', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Fingerstyle basics: p-i-m-a and the free thumb". Quiz me as my teacher, one question at a time: (1) which finger plays which strings, (2) how the fingers and the thumb pluck, (3) how to get an even tone. Keep it short.',
        points: ['p on the bass strings, i on G, m on B, a on high E', 'fingers up into the palm from the knuckle; thumb down and forward, outside the fingers', 'slow p-i-m-a listening for even volume, especially the ring finger'],
      },
    },
  ],
}

export const F2_TRAVIS: CourseLesson = {
  id: 'f2-travis', course: 'fingerstyle', level: 1, n: 2, title: 'Travis picking: the alternating thumb and the pinch', minutes: 45,
  goal: 'Keep an alternating thumb going on its own while the fingers play off-beats and pinches.',
  builds: ['f1-pima'],
  topics: ['fingerstyle', 'travis-picking', 'fingerpicking'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Travis picking (from Merle Travis and Chet Atkins) is the engine of folk, country and a lot of fingerstyle: a thumb that never stops, with the fingers dancing on top. Once the thumb is automatic, melodies become possible.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The thumb alone', blocks: [
        { p: 'The thumb alternates between two bass strings of the chord on every beat (root on 1 and 3, another chord note on 2 and 4). Practise it alone until you can talk over it.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Fingers between', blocks: [
        { p: 'Add the index and middle on the off-beats ("and"), then a **pinch** (thumb and a finger together) on beat 1. The fingers syncopate; the thumb stays square.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'The thumb changing rhythm when the fingers play.', right: 'Thumb on every beat, no matter what.' },
        { wrong: 'Rushing the finger notes.', right: 'Fingers exactly halfway between the thumb notes.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Thumb first, always.',
      challenge: { ...x('Syncopated Travis: G – Em – C – D', 'FS-12', 8, 'steady at 80 BPM'), why: 'Fingers pushing ahead of the beat over a square thumb.' },
      goals: [
        { focus: 'Thumb', tasks: [x('Alternating thumb: C – Am – Dm – G', 'FS-1', 5, 'automatic at 80 BPM')] },
        { focus: 'Basic Travis', tasks: [x('Basic Travis: C – Am – Dm – G', 'FS-3', 5)] },
        { focus: 'Pinches', tasks: [x('Pinches on 1 and 3: C – Am – Dm – G', 'FS-7', 5)] },
        { focus: 'Technique page', tasks: [go('Travis picking (technique)', { technique: 'travis' }, 5, 'the drill that listens to you')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a song in Travis style.' },
      ],
      tasks: [tune('Red River Valley: Travis', 'redriver', 'travis', 8), tune('Porch Light', 'porch', 'travis', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Basic Travis', 'FS-3', 3) },
        { skill: 'Play', ...x('Pinches on 1 and 3', 'FS-7', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Travis picking: the alternating thumb and the pinch". Quiz me as my teacher, one question at a time: (1) what the thumb does, (2) where the fingers play, (3) what a pinch is. Keep it short.',
        points: ['alternates between two bass strings on every beat', 'on the off-beats, between the thumb notes', 'thumb and a finger together, usually on beat 1'],
      },
    },
  ],
}

export const F3_MELODY: CourseLesson = {
  id: 'f3-melody', course: 'fingerstyle', level: 2, n: 1, title: 'Melody over a bass line', minutes: 45,
  goal: 'Play a melody on the top strings, louder than the bass, while the thumb keeps the bass going.',
  builds: ['f2-travis'],
  topics: ['fingerstyle', 'melody', 'independence'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Fingerstyle comes alive when the guitar sings a tune. The melody sits on top (usually played by m or a), the thumb holds the bass, and the listener hears two parts at once.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Melody on top', blocks: [
        { p: 'The melody note is usually the **highest** note of each beat. Play it a little louder (more weight from the finger), and keep the inner notes soft.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Independence', blocks: [
        { p: 'The melody\'s rhythm is free (long notes, short notes, syncopation) while the thumb stays steady. Learn the melody alone, then the bass alone, then put them together one beat at a time.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Melody and accompaniment at the same volume.', right: 'Melody louder, everything else soft.' },
        { wrong: 'The thumb following the melody\'s rhythm.', right: 'Thumb steady; slow down until it is.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Hands separately, then together, one beat at a time.',
      challenge: { ...tune('Paper Lanterns', 'lanterns2', 'cirillo', 10, 'the melody singing over the bass'), why: 'A KGuitar piece in the Cirillo style: melody over a moving bass.' },
      goals: [
        { focus: 'Classical melody', tasks: [tune('Greensleeves: melody', 'greensleeves', 'melody', 6, 'learn the tune first')] },
        { focus: 'With bass', tasks: [tune('Greensleeves: Giuliani pattern', 'greensleeves', 'giuliani', 8)] },
        { focus: 'Ripple', tasks: [x('Pinch and ripple: C – Am – Dm – G', 'FS-25', 5)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a melodic fingerstyle lick and bring out its top line.' },
      ],
      tasks: [licks('Melodic fingerstyle licks', 'fingerstyle', 8), tune('Wayfaring Stranger: ripple', 'stranger', 'ripple', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Greensleeves: Giuliani pattern', 'greensleeves', 'giuliani', 4) },
        { skill: 'Play', ...x('Pinch and ripple', 'FS-25', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Melody over a bass line". Quiz me as my teacher, one question at a time: (1) where the melody sits and how to bring it out, (2) how to learn melody and bass together. Keep it short.',
        points: ['the highest note, played louder than the inner notes', 'melody alone, bass alone, then together one beat at a time'],
      },
    },
  ],
}

export const F4_ARRANGE: CourseLesson = {
  id: 'f4-arrange', course: 'fingerstyle', level: 2, n: 2, title: 'Arranging a song for solo guitar', minutes: 50,
  goal: 'Turn a melody and its chords into a fingerstyle arrangement: melody on top, bass on the beat, chord notes in between.',
  builds: ['f3-melody'],
  topics: ['fingerstyle', 'arranging', 'chord-melody'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Paul Davids and Marco Cirillo arrange pop songs for one guitar. Once you can do it yourself, any song you love can become a solo piece.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The method', blocks: [
        { list: [
          'Find the melody in a key that suits the guitar (often C, G, D or with a capo).',
          'Find the chord under each melody note; pick a shape that has the melody note on top.',
          'Add the bass (root of the chord) on beat 1, then fill with chord notes only where there is space.',
          'Simplify: if a bar is too hard, drop the inner notes.',
        ] },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Too many notes, so the melody disappears.', right: 'Melody first; add only what fits.' },
        { wrong: 'A key where the melody sits too low.', right: 'Move the key (or capo) so the melody is on the top strings.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'One section at a time.',
      challenge: { ...MAKE('a chord-melody arrangement of a melody you know'), why: 'The tab maker builds a chord melody you can compare with your own.' },
      goals: [
        { focus: 'A full arrangement', tasks: [tune('Clementine: full arrangement', 'clementine', 'full', 8)] },
        { focus: 'Another', tasks: [tune('Oh! Susanna: full arrangement', 'susanna', 'full', 8)] },
        { focus: 'Classical', tasks: [tune('Minuet in G: full', 'minuet', 'full', 8)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Pick a song you love, add it below, and arrange its chorus for solo guitar.' },
      ],
      tasks: [go('Add a song you love', { songs: 'add' }, 5, 'Songs → Add a song'), REC('your arrangement')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Clementine: full', 'clementine', 'full', 4) },
        { skill: 'Play', ...tune('Minuet in G: full', 'minuet', 'full', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Arranging a song for solo guitar". Quiz me as my teacher, one question at a time: (1) the arranging method step by step, (2) how to choose the key, (3) what to do when a bar is too hard. Keep it short.',
        points: ['melody, a chord shape with the melody on top, bass on beat 1, fill where there is space', 'a key (or capo) that puts the melody on the top strings', 'drop the inner notes'],
      },
    },
  ],
}

export const F5_PERC: CourseLesson = {
  id: 'f5-perc', course: 'fingerstyle', level: 3, n: 1, title: 'Percussive fingerstyle: slaps and body hits', minutes: 40,
  goal: 'Add a thumb slap on the strings (snare) and a palm or thumb thump (kick) to fingerstyle patterns, in time.',
  builds: ['f2-travis'],
  topics: ['fingerstyle', 'percussive', 'rhythm'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Modern fingerstyle (Ed Sheeran\'s rhythm, Andy McKee, Mike Dawes) adds drums to the guitar: a slap on the strings for the snare and a thump for the kick. The guitar becomes a whole band.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The slap', blocks: [
        { p: 'Bring the side of the thumb (or the palm edge) down onto the strings near the soundhole so they hit the frets: a dry "chk". It goes on beats 2 and 4, like a snare.' },
      ],
    },
    {
      kind: 'learn', title: '2 · The thump', blocks: [
        { p: 'A low "boom": the thumb hitting the bass strings, or the palm\'s base on the body. Beats 1 and 3. Start with just slaps, then add the thump.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Slaps that ring a pitch.', right: 'Hit so the strings slap the frets and die: a dry click.' },
        { wrong: 'Drums out of time with the notes.', right: 'Practise the drum pattern alone first.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Drums alone, then with notes.',
      challenge: { ...tune('Harbor Lights: percussive', 'harbor', 'perc', 10, 'slaps on 2 and 4 all the way through'), why: 'A KGuitar piece with percussion built in.' },
      goals: [
        { focus: 'Slaps on 2 and 4', tasks: [x('Skank on every "and"', 'ST-6', 4, 'play it as slaps instead of chords')] },
        { focus: 'Travis with slaps', tasks: [x('Basic Travis: G – Em – C – D', 'FS-4', 6, 'slap on 2 and 4 instead of the thumb note')] },
        { focus: 'A percussive song', tasks: [tune('Long Way From Here: percussive', 'longway', 'perc', 8)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Make a fingerpicking pattern with slaps in the tab maker (Percussive style).' },
      ],
      tasks: [MAKE('the Percussive fingerpicking style')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Harbor Lights', 'harbor', 'perc', 4) },
        { skill: 'Play', ...x('Basic Travis with slaps', 'FS-4', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Percussive fingerstyle: slaps and body hits". Quiz me as my teacher, one question at a time: (1) how to slap, (2) how to thump, (3) where they go in the bar. Keep it short.',
        points: ['side of the thumb or palm onto the strings so they hit the frets', 'thumb on the bass strings or palm on the body', 'slaps on 2 and 4 (snare), thumps on 1 and 3 (kick)'],
      },
    },
  ],
}

export const F6_HARMONICS: CourseLesson = {
  id: 'f6-harmonics', course: 'fingerstyle', level: 3, n: 2, title: 'Harmonics: natural, artificial and harp harmonics', minutes: 40,
  goal: 'Play natural harmonics, artificial harmonics over fretted notes, and the harp-harmonic cascade.',
  builds: ['f1-pima', 't8-tap3'],
  topics: ['fingerstyle', 'harmonics'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Harmonics add bell-like notes to fingerstyle: a chime at the end of a phrase, or (with harp harmonics, Lenny Breau and Chet Atkins\' trick) a cascade where harmonics and plain notes alternate like a harp.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Artificial harmonics', blocks: [
        { p: 'Fret a note. With the picking hand, touch the string lightly with the index finger **12 frets higher**, right over the fret wire, and pluck behind it with the thumb (or ring finger). You get that note\'s harmonic.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Harp harmonics', blocks: [
        { p: 'Hold a chord. Alternate an artificial harmonic on one string (index touching 12 frets up, thumb plucking) with a plain note on the next string (ring finger). The two blend into a harp-like cascade.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Pressing the string for the harmonic.', right: 'Just touch it, exactly over the fret wire.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Slow and clear.',
      challenge: { ...x('Harmonic chime melody', 'TH-3', 6, 'every chime clear'), why: 'A melody made of harmonics.' },
      goals: [
        { focus: 'Natural', tasks: [x('Natural harmonics at the 12th fret', 'TH-1', 4), x('Harmonics at the 7th and 5th frets', 'TH-2', 4)] },
        { focus: 'In a piece', tasks: [tune('Kona Morning', 'kona', 'piece', 8, 'the harmonics clear')] },
        { focus: 'Arpeggios first', tasks: [x('Rising arpeggio: G – Em – C – D', 'FS-16', 4)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'End a fingerstyle piece on a chord of harmonics.' },
      ],
      tasks: [tune('Paper Lanterns', 'lanterns2', 'piece', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Harmonics at the 12th fret', 'TH-1', 3) },
        { skill: 'Play', ...x('Harmonic chime melody', 'TH-3', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Harmonics: natural, artificial and harp harmonics". Quiz me as my teacher, one question at a time: (1) how to play an artificial harmonic, (2) what harp harmonics are. Keep it short.',
        points: ['fret a note, touch 12 frets higher over the fret wire with the index, pluck with the thumb', 'harmonics alternating with plain notes on the next string, like a harp'],
      },
    },
  ],
}

export const F7_TUNINGS: CourseLesson = {
  id: 'f7-tunings', course: 'fingerstyle', level: 4, n: 1, title: 'Open and altered tunings: drop D and DADGAD', minutes: 40,
  goal: 'Retune to drop D and DADGAD, find the basic shapes in each, and use the open strings as drones.',
  builds: ['f3-melody'],
  topics: ['fingerstyle', 'tunings', 'dadgad', 'drop-d'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Changing the tuning changes the guitar\'s voice. **Drop D** gives a deep bass for songs in D; **DADGAD** (Celtic and modern fingerstyle) gives ringing open strings that make simple shapes sound huge.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Drop D', blocks: [
        { p: 'Tune the low E down a whole step to D (match the open D string an octave lower). D chords get a low D bass; the thumb can drone on the low strings.' },
      ],
    },
    {
      kind: 'learn', title: '2 · DADGAD', blocks: [
        { p: 'From standard: low E → D, B → A, high E → D. The open strings make a Dsus4 sound. Many shapes need only one or two fingers, with the open strings ringing.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Using standard shapes in a new tuning.', right: 'Find the shapes again; start from the open strings.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Use the tuner for each new tuning.',
      challenge: { ...MAKE('a fingerpicking piece; then try it in DADGAD by ear'), why: 'Hearing what the tuning does to the same idea.' },
      goals: [
        { focus: 'Tune', tasks: [go('Tuner', { tab: 'tuner' }, 3, 'the tuner explains each tuning', 'drop D, then DADGAD')] },
        { focus: 'Drones', tasks: [x('Rolling 3-3-2: G – Em – C – D', 'FS-14', 5, 'in drop D, a low D drone under the D chords')] },
        { focus: 'Open G cousin', tasks: [go('Slack key 1: open G', { technique: 'slack-tuning' }, 5, 'another open tuning (and the slack key course)')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Add a song in DADGAD or drop D from Songsterr and learn its intro.' },
      ],
      tasks: [go('Add a song', { songs: 'add' }, 5, 'Songs → Add a song'), licks('Melodic fingerstyle licks', 'fingerstyle', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Rolling 3-3-2', 'FS-14', 3) },
        { skill: 'Play', ...licks('Melodic fingerstyle licks', 'fingerstyle', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Open and altered tunings: drop D and DADGAD". Quiz me as my teacher, one question at a time: (1) how to tune to drop D, (2) how to tune to DADGAD, (3) why altered tunings help fingerstyle. Keep it short.',
        points: ['low E down a whole step to D', 'low E to D, B to A, high E to D', 'ringing open strings and drones make simple shapes sound big'],
      },
    },
  ],
}

export const F8_MELODIC: CourseLesson = {
  id: 'f8-melodic', course: 'fingerstyle', level: 4, n: 2, title: 'Melodic fingerstyle in the Marco Cirillo style', minutes: 45,
  goal: 'Play a singing melody with a moving bass and inner harmony, with dynamics and space, the way Marco Cirillo does.',
  builds: ['f4-arrange'],
  topics: ['fingerstyle', 'melody', 'cirillo', 'arranging'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Marco Cirillo\'s fingerstyle is all melody: simple chords, a bass that walks, and a top line that sings with dynamics and space. It\'s the most musical way to play solo guitar, and he teaches it step by step.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Simple harmony, singing top', blocks: [
        { p: 'Keep the chords simple and let the melody lead. Pinch the melody with the bass on strong beats; let inner notes fill quietly.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Dynamics and space', blocks: [
        { p: 'Let notes ring; leave rests. Play the melody\'s peaks louder and fade the ends of phrases. Fingerstyle has no drummer telling you when to breathe: you decide.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Filling every gap.', right: 'Space makes the melody sing.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Slow, with dynamics.',
      challenge: { ...tune('Paper Lanterns: Cirillo style', 'lanterns2', 'cirillo', 10, 'the whole piece with dynamics'), why: 'A KGuitar piece written in this style.' },
      goals: [
        { focus: 'Exercises', tasks: [go('Melodic fingerstyle exercises', { exercise: 'type:fingerstyle' }, 8, 'the Cirillo-style exercises')] },
        { focus: 'Tab maker', tasks: [MAKE('a Cirillo-style piece over your chords')] },
        { focus: 'Licks', tasks: [licks('Melodic fingerstyle licks', 'fingerstyle', 6)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Record a slow, melodic arrangement and listen for the space.' },
      ],
      tasks: [REC('one take with dynamics and space')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Paper Lanterns', 'lanterns2', 'cirillo', 4) },
        { skill: 'Play', ...licks('Melodic fingerstyle licks', 'fingerstyle', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Melodic fingerstyle in the Marco Cirillo style". Quiz me as my teacher, one question at a time: (1) how the harmony and the melody are balanced, (2) why space and dynamics matter. Keep it short.',
        points: ['simple chords, melody on top pinched with the bass, quiet inner notes', 'rests and dynamics let the melody sing; you decide where to breathe'],
      },
    },
  ],
}

export const F9_CELTIC: CourseLesson = {
  id: 'f9-celtic', course: 'fingerstyle', level: 5, n: 1, title: 'Celtic fingerstyle: ornaments, cuts and rolls', minutes: 40,
  goal: 'Add the Celtic ornaments (cuts, hammer-on/pull-off triplets and rolls) to a melody with an open-tuning drone.',
  builds: ['f7-tunings'],
  topics: ['fingerstyle', 'celtic', 'ornaments', 'dadgad'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Celtic guitar borrows the fiddle\'s and pipes\' ornaments: tiny grace notes that make a plain melody dance. Combined with DADGAD drones, it\'s one of the most beautiful fingerstyle sounds.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Cuts', blocks: [
        { p: 'A **cut** is a very short higher note flicked in just before the main note (a quick hammer-on and pull-off, or a fast tap). It separates two notes of the same pitch.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Rolls and triplets', blocks: [
        { p: 'A **roll** decorates one note with notes above and below it, all on the beat. Hammer-on/pull-off triplets are the guitar\'s easiest version.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Ornaments that take time from the beat.', right: 'Grace notes are tiny; the main note stays on the beat.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Ornaments on a melody you already know.',
      challenge: { ...tune('Soldier\'s Joy (melody)', 'soldier', 'melody', 8, 'with cuts and triplets, fingerpicked'), why: 'A tune shared by Irish, Scottish and American fiddlers.' },
      goals: [
        { focus: 'Triplets', tasks: [x('Hammer-pull triplets in box 1', 'LG-21', 5)] },
        { focus: 'Trills', tasks: [x('Trills with fingers 1 and 2', 'LG-13', 4)] },
        { focus: 'A Celtic-flavoured tune', tasks: [tune('Greensleeves: melody', 'greensleeves', 'melody', 6, 'add cuts on the repeated notes')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Fingerpick a fiddle tune with ornaments over a drone.' },
      ],
      tasks: [tune('Eighth of January (melody)', 'eighthjan', 'melody', 8, 'fingerpicked, with a D drone')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Hammer-pull triplets', 'LG-21', 3) },
        { skill: 'Play', ...tune('Greensleeves: melody', 'greensleeves', 'melody', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Celtic fingerstyle: ornaments, cuts and rolls". Quiz me as my teacher, one question at a time: (1) what a cut is, (2) what a roll is, (3) how ornaments fit the beat. Keep it short.',
        points: ['a tiny higher grace note flicked in before the main note', 'a note decorated with notes above and below, on the beat', 'they\'re tiny; the main note stays on the beat'],
      },
    },
  ],
}

export const F10_PIECE: CourseLesson = {
  id: 'f10-piece', course: 'fingerstyle', level: 5, n: 2, title: 'Learning a full fingerstyle piece', minutes: 50,
  goal: 'Learn a complete fingerstyle piece with a plan: sections, hard spots looped, memory, and a performance take.',
  builds: ['f8-melodic'],
  topics: ['fingerstyle', 'practice', 'performance'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'A finished piece you can play for someone is the goal of fingerstyle. Learning one well, from start to performance, teaches more than ten half-learned ones.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The plan', blocks: [
        { list: [
          'Split the piece into sections; learn one per session.',
          'Find the 2–3 hardest bars and loop them first, slowly.',
          'Join sections; play from memory as early as you can.',
          'Record a performance take, listen, fix one thing, record again.',
        ] },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Always starting from the top.', right: 'Start from the hard bars; the beginning will take care of itself.' },
        { wrong: 'Never performing it.', right: 'Record a take, or play it for someone.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Choose one piece and finish it.',
      challenge: { ...REC('a full performance take'), why: 'A finished piece, recorded.' },
      goals: [
        { focus: 'Classical', tasks: [tune('Romanza: full', 'romanza', 'full', 10)] },
        { focus: 'Or a KGuitar piece', tasks: [tune('Harbor Lights', 'harbor', 'piece', 10)] },
        { focus: 'Or a song you love', tasks: [go('Add a song you love', { songs: 'add' }, 5, 'Songs → Add a song')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play your piece for someone.' },
      ],
      tasks: [tune('Canon in D: theme', 'canon', 'full', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Romanza: full', 'romanza', 'full', 4) },
        { skill: 'Play', ...tune('Harbor Lights', 'harbor', 'piece', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Learning a full fingerstyle piece". Quiz me as my teacher, one question at a time: (1) how to plan learning a piece, (2) where to start practising, (3) how to finish it. Keep it short.',
        points: ['sections, hard bars first, join, memorise', 'the hardest bars, looped slowly', 'record a performance take, fix one thing, record again'],
      },
    },
  ],
}

export const FINGERSTYLE: CourseLesson[] = [F1_PIMA, F2_TRAVIS, F3_MELODY, F4_ARRANGE, F5_PERC, F6_HARMONICS, F7_TUNINGS, F8_MELODIC, F9_CELTIC, F10_PIECE]
