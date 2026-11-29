// The melodic prog course (notes/COURSES-PLAN.md): 10 lessons in 5 units, after Plini, Sarah Longfield, Music Is Win, LoG,
// Mancuso and Roy Ziv (his Hexatonic MasterClass and Modes Navigator), with videos from the Mac's review-4-paths. Uses the
// technique and theory courses (linked with { lesson }), KGuitar's own prog pieces, the tab maker and the prog lick styles.
import type { Go } from '../learn/path'
import type { CourseLesson, Task } from './types'

const x = (label: string, exercise: string, minutes: number, goal?: string): Task => ({ label, exercise, minutes, goal })
const go = (label: string, to: Go, minutes: number, note: string, goal?: string): Task => ({ label, go: to, minutes, note, goal })
const tune = (label: string, song: string, part: string, minutes = 8, goal?: string): Task => ({ label, go: { songbook: { song, part } }, minutes, note: 'songbook, opens in Play', goal })
const licks = (label: string, style: string, minutes: number, goal?: string): Task => ({ label, go: { licks: style }, minutes, note: 'the must-know licks', goal })
const lesson = (label: string, id: string, minutes = 10): Task => ({ label, go: { lesson: id }, minutes, note: 'the course lesson on it' })
const MAKE = (goal: string) => go('Tab maker: Licks & solos in a prog style', { jam: 'tab' }, 8, 'Jam → Make a tab', goal)
const IMPROV = (goal: string) => go('Improv coach over a band', { jam: 'improv' }, 8, 'Jam → Improv coach', goal)

export const P1_TONE: CourseLesson = {
  id: 'p1-tone', course: 'prog', level: 1, n: 1, title: 'The ambient clean sound: delay, reverb and dynamics', minutes: 35,
  goal: 'Set up a clean, wide prog tone with compression, delay and reverb, and use your picking dynamics and the volume knob as part of the sound.',
  topics: ['prog', 'tone', 'clean', 'dynamics'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Melodic prog (Plini, Intervals, Polyphia\'s clean side, Sarah Longfield) lives on a **shimmering clean tone**: notes that ring, echo and overlap. Half of the style is the sound; the other half is how gently or hard you play into it.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The chain', blocks: [
        { list: [
          '**Compressor** first: evens out the notes so soft legato and picked notes match.',
          '**Clean amp** with plenty of headroom (no breakup), mids slightly scooped or flat.',
          '**Delay**: a dotted-eighth or quarter delay, 2–4 repeats, mixed low, so notes echo behind you.',
          '**Reverb** last: a big hall or shimmer, mixed so the dry note stays clear.',
          'Your Pocket Master has all of these: build one patch for this course.',
        ] },
      ],
    },
    {
      kind: 'learn', title: '2 · Dynamics and swells', blocks: [
        { p: 'Pick softly for verses, harder for climaxes. **Volume swells**: turn the guitar\'s volume down, pick a note or chord, roll the volume up so the attack disappears and it fades in like a pad. With delay and reverb, swells become ambient textures.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'So much delay and reverb that the notes smear.', right: 'Mix effects behind the dry note: you should still hear every attack.' },
        { wrong: 'Playing everything at one volume.', right: 'Use the picking hand and the volume knob as instruments.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Use your new patch for everything in this course.',
      challenge: { ...tune('Glass Staircase: arpeggios', 'staircase', 'arps', 8, 'with your ambient patch, dynamics from soft to loud'), why: 'A KGuitar prog piece made for this sound.' },
      goals: [
        { focus: 'Even notes', tasks: [x('Legato run: major scale', 'LG-28', 5, 'compressed so picked and legato notes match')] },
        { focus: 'Swells', tasks: [x('Natural harmonics at the 12th fret', 'TH-1', 4, 'swell each harmonic in with the volume knob')] },
        { focus: 'Arpeggios that ring', tasks: [tune('Aurora Steps: arpeggios', 'aurora', 'arps', 6)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play a melodic prog lick with your patch, once quietly and once hard, and hear the difference.' },
      ],
      tasks: [licks('Melodic prog licks', 'progclean', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Aurora Steps', 'aurora', 'piece', 4) },
        { skill: 'Play', ...x('Legato run: major scale', 'LG-28', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "The ambient clean sound: delay, reverb and dynamics". Quiz me as my teacher, one question at a time: (1) the effects chain and what each does, (2) how to mix delay and reverb, (3) what a volume swell is. Keep it short.',
        points: ['compressor, clean amp, delay, reverb', 'behind the dry note so every attack is clear', 'pick with the volume down and roll it up so the note fades in'],
      },
    },
  ],
}

export const P2_CHORDS: CourseLesson = {
  id: 'p2-chords', course: 'prog', level: 1, n: 2, title: 'Extended and open chords: the Plini sound', minutes: 40,
  goal: 'Play add9, maj7, sus2 and maj7♯11 voicings with open strings ringing, and move them through a progression.',
  builds: ['p1-tone'],
  topics: ['prog', 'chords', 'extended-chords', 'voicings'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Melodic prog avoids plain triads. Its chords add 9ths, 7ths and sus notes and let open strings ring against fretted notes, so even a simple progression sounds bright, wide and a little bittersweet.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The colours', blocks: [
        { list: [
          '**add9**: a major chord plus the 9th (the 2nd an octave up): bright and open.',
          '**maj7**: dreamy and soft.',
          '**sus2**: neither major nor minor: floating.',
          '**maj7♯11**: the Lydian chord (theory Level 8): the most "prog" colour of all.',
        ] },
      ],
    },
    {
      kind: 'learn', title: '2 · Open strings', blocks: [
        { p: 'Fret a shape on the lower strings and let the open B and E ring above it. Move the shape and the open strings become different chord tones in each position: instant extended chords. Keys like E, B, A and D work best.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Fingers muting the open strings.', right: 'Arch the fingers so the open strings ring.' },
        { wrong: 'Strumming dense voicings hard.', right: 'Pick them as arpeggios, or strum lightly, so each note is heard.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Arpeggiate each chord slowly with your ambient patch.',
      challenge: { ...tune('Aurora Steps: arpeggios', 'aurora', 'arps', 8, 'every chord ringing'), why: 'Extended chords arpeggiated through a whole piece.' },
      goals: [
        { focus: 'The theory', tasks: [lesson('sus, add, 6 and power chords', 'c5-colours', 10)] },
        { focus: '9ths and beyond', tasks: [lesson('9ths, 11ths and 13ths', 'c5-ext', 10)] },
        { focus: 'Arpeggios', tasks: [x('Arpeggio on every chord: I – V – vi – IV', 'CT-5', 5)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Make a progression of four extended chords and loop it, then play a melody over it in the next lesson.' },
      ],
      tasks: [go('Inspire me: chord palettes', { jam: 'jam' }, 8, 'Jam → Inspire me, pick a dreamy palette'), MAKE('a melodic prog part over your chords')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Aurora Steps: arpeggios', 'aurora', 'arps', 4) },
        { skill: 'Play', ...x('Arpeggio on every chord', 'CT-5', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Extended and open chords: the Plini sound". Quiz me as my teacher, one question at a time: (1) the sound of add9, maj7, sus2 and maj7♯11, (2) how open strings make extended chords, (3) how to play dense voicings. Keep it short.',
        points: ['bright and open; dreamy; floating; Lydian', 'a fretted shape with open B and E ringing becomes a new chord in each position', 'arpeggiated or lightly strummed so every note is heard'],
      },
    },
  ],
}

export const P3_LEGATO: CourseLesson = {
  id: 'p3-legato', course: 'prog', level: 2, n: 1, title: 'Melodic legato phrasing', minutes: 40,
  goal: 'Turn legato technique into singing phrases: slides, hammers from nowhere and long held notes, the way Plini, Mancuso and Holdsworth phrase.',
  builds: ['t3-flow'],
  topics: ['prog', 'legato', 'phrasing', 'melody'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Prog legato is not about speed. Plini and Mancuso use it to make the guitar sound like a voice: notes slide and flow into each other, fast runs lead into long notes, and nothing sounds picked.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Runs into long notes', blocks: [
        { p: 'A phrase is a short legato run that **lands** on a long note (a chord tone) with vibrato. The run is the approach; the long note is the point. Breathe between phrases.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Horizontal lines', blocks: [
        { p: 'Play along the neck on one or two strings with slides between positions. Lines that travel horizontally sound more vocal than ones that stay in a box.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Endless runs with no destination.', right: 'Every run lands on a long note.' },
        { wrong: 'Uneven legato volume.', right: 'Compression helps, but practise even hammers first (technique Unit 3).' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Short phrases, long landing notes.',
      challenge: { ...x('3NPS rolling legato (1-2-3-2-3-4)', 'LG-35', 8, 'as a phrase that lands on a long note'), why: 'A fast legato shape turned into a melody.' },
      goals: [
        { focus: 'Horizontal', tasks: [x('Horizontal one-string legato + slide loop', 'LG-39', 6)] },
        { focus: 'Landing', tasks: [lesson('Landing on chord tones', 'c6-targets', 10)] },
        { focus: 'Licks', tasks: [licks('Melodic prog licks', 'progclean', 8, 'two licks, each landing with vibrato')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Improvise over a band with legato phrases only: no picking after the first note of each phrase.' },
      ],
      tasks: [IMPROV('legato phrases that land on chord tones')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Horizontal legato loop', 'LG-39', 3) },
        { skill: 'Play', ...x('3NPS rolling legato', 'LG-35', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Melodic legato phrasing". Quiz me as my teacher, one question at a time: (1) what makes legato melodic rather than fast, (2) how a phrase is built, (3) why horizontal lines sound vocal. Keep it short.',
        points: ['runs lead to long notes; it sounds like a voice', 'a short run landing on a chord tone with vibrato, then a breath', 'sliding along the neck connects positions like a singer moving between notes'],
      },
    },
  ],
}

export const P4_HEXATONIC: CourseLesson = {
  id: 'p4-hexatonic', course: 'prog', level: 2, n: 2, title: 'Hexatonic and pentatonic shapes over modes', minutes: 45,
  goal: 'Use six-note (hexatonic) scales and pentatonics as clean, modern-sounding shapes over modal chords.',
  builds: ['p3-legato'],
  topics: ['prog', 'hexatonic', 'modes', 'pentatonic', 'skipping-shapes'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'A seven-note mode has one or two notes that can clash. Leave one out and you get a **hexatonic** (six-note) scale that sounds clean and modern over almost anything, and fits neat two- and three-note-per-string shapes. Roy Ziv built a whole course on this (it\'s in your course videos).' },
      ],
    },
    {
      kind: 'learn', title: '1 · Six-note scales', blocks: [
        { p: 'Take the minor pentatonic and add the 9th (the 2nd): a minor hexatonic that fits Dorian and Aeolian. Take the major pentatonic and add the 4th or 7th for major sounds. Each keeps the safe pentatonic shape with one colour note added.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Shapes across the neck', blocks: [
        { p: 'Hexatonic scales fall into patterns with two notes on some strings and three on others, which suit legato and string skipping and connect diagonally across the neck.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Running the shape up and down.', right: 'Use it for phrases: start on the colour note, land on chord tones.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Over a drone or a vamp, so you hear the colour.',
      challenge: { ...lesson('Triad pairs and upper structures', 'c8-triadpairs', 12), why: 'Two triads together make a hexatonic scale: the modern-jazz and prog way to play over a chord.' },
      goals: [
        { focus: 'Pentatonics first', tasks: [lesson('Mixing major and minor pentatonic', 'c6-mixpent', 10)] },
        { focus: 'Over modes', tasks: [lesson('Dorian and Mixolydian', 'c8-dormix', 12)] },
        { focus: 'Sequences', tasks: [x('Minor pentatonic in 3s, position 1', 'SQ-1', 5, 'then add the 9th')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Improvise over a modal vamp using only a hexatonic shape.' },
      ],
      tasks: [lesson('Modal vamps and their colour chords', 'c8-vamps', 10), IMPROV('one hexatonic shape only')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Minor pentatonic in 3s', 'SQ-1', 3) },
        { skill: 'Play', ...x('Legato run: dorian', 'LG-29', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Hexatonic and pentatonic shapes over modes". Quiz me as my teacher, one question at a time: (1) what a hexatonic scale is, (2) how to build one from a pentatonic, (3) why they sound modern. Keep it short.',
        points: ['a six-note scale: a mode with one note left out', 'pentatonic plus one colour note (e.g. minor pentatonic + 9th)', 'no clashing notes, neat shapes, open intervals'],
      },
    },
  ],
}

export const P5_MODES: CourseLesson = {
  id: 'p5-modes', course: 'prog', level: 3, n: 1, title: 'Lydian and Dorian colours in prog solos', minutes: 40,
  goal: 'Hear and use the Lydian ♯4 and the Dorian 6 as the colour notes of a prog solo.',
  builds: ['p4-hexatonic'],
  topics: ['prog', 'modes', 'lydian', 'dorian'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Prog loves two modes: **Lydian** (bright, floating, the ♯4) and **Dorian** (minor but hopeful, the natural 6). Their colour notes are what make a prog melody sound uplifting rather than plain major or sad minor.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The colour notes', blocks: [
        { p: 'Over a major chord, the **♯4** makes it Lydian; over a minor chord, the **natural 6** makes it Dorian. Put the colour note on a strong beat or a long note, then resolve to a chord tone.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Chords that call for them', blocks: [
        { p: 'A maj7♯11 chord or a I–II major vamp asks for Lydian; a minor chord going to IV major (Im–IV) asks for Dorian. The theory course\'s Level 8 has the full story.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Playing the mode like a scale exercise.', right: 'Feature the colour note; everything else is the frame.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Over a drone first, then a vamp.',
      challenge: { ...IMPROV('a Lydian solo where the ♯4 is the hero'), why: 'Making the colour note the centre of a solo.' },
      goals: [
        { focus: 'Lydian', tasks: [lesson('Lydian, Phrygian and Locrian', 'c8-outer', 12)] },
        { focus: 'Dorian', tasks: [lesson('Dorian and Mixolydian', 'c8-dormix', 12)] },
        { focus: 'Runs', tasks: [x('Legato run: dorian', 'LG-29', 5)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Generate a prog lick in Lydian with the tab maker and learn it.' },
      ],
      tasks: [MAKE('a Lydian lick'), licks('Melodic prog licks', 'progclean', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Legato run: dorian', 'LG-29', 3) },
        { skill: 'Play', ...licks('Melodic prog licks', 'progclean', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Lydian and Dorian colours in prog solos". Quiz me as my teacher, one question at a time: (1) the colour note of Lydian and of Dorian, (2) which chords call for each, (3) how to feature a colour note. Keep it short.',
        points: ['Lydian ♯4 over major; Dorian natural 6 over minor', 'maj7♯11 or I–II for Lydian; Im–IV for Dorian', 'on a strong beat or long note, then resolve to a chord tone'],
      },
    },
  ],
}

export const P6_TAPPING: CourseLesson = {
  id: 'p6-tapping', course: 'prog', level: 3, n: 2, title: 'Tapped chords, harmonics and flourishes', minutes: 40,
  goal: 'Use tapped chord tones, tapped harmonics and short tapped flourishes as part of melodic prog parts.',
  builds: ['t8-tap2'],
  topics: ['prog', 'tapping', 'harmonics', 'arpeggios'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Sarah Longfield, Polyphia, Ichika and Plini use tapping for colour, not speed: tapped chord tones that ring over a held chord, harmonics, and quick flourishes at the end of a phrase.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Tap the chord tones', blocks: [
        { p: 'Hold an extended chord with the fretting hand and tap its chord tones higher up the neck on the same strings. With delay and reverb they ring into a cascade.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Flourishes', blocks: [
        { p: 'End a phrase with a short tapped arpeggio or a tapped harmonic. One flourish per phrase is plenty.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Tapping everything.', right: 'Tapping is a colour: use it for moments.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Ambient patch on; slow.',
      challenge: { ...x('Double-tap eight-finger loop', 'TH-8', 8, 'even at 60 BPM'), why: 'The two-hand loop at the heart of modern tapping parts.' },
      goals: [
        { focus: 'Tapped arpeggios', tasks: [x('Tapped arpeggios: Am – F – C – G', 'TH-5', 6)] },
        { focus: 'Across strings', tasks: [x('String-crossing tapped arpeggios', 'TH-9', 6)] },
        { focus: 'Harmonics', tasks: [x('Harmonic chime melody', 'TH-3', 5)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Add one tapped flourish at the end of each phrase of a math-rock or prog lick.' },
      ],
      tasks: [licks('Math rock licks', 'mathrock', 8), tune('Glass Staircase', 'staircase', 'piece', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Tapped arpeggios', 'TH-5', 3) },
        { skill: 'Play', ...x('String-crossing tapped arpeggios', 'TH-9', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Tapped chords, harmonics and flourishes". Quiz me as my teacher, one question at a time: (1) how to tap chord tones over a held chord, (2) what a flourish is, (3) when to use tapping. Keep it short.',
        points: ['hold the chord and tap its chord tones higher on the same strings', 'a short tapped arpeggio or harmonic ending a phrase', 'for colour and moments, not all the time'],
      },
    },
  ],
}

export const P7_ODD: CourseLesson = {
  id: 'p7-odd', course: 'prog', level: 4, n: 1, title: 'Odd meters and polymeter riffs', minutes: 40,
  goal: 'Play riffs in 5, 7 and 9, and play a riff of one length over a beat of another (polymeter) without losing the one.',
  builds: ['t10-odd'],
  topics: ['prog', 'odd-meters', 'polymeter', 'rhythm'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Prog riffs often feel like they "turn over" in surprising places. Sometimes that\'s an odd meter (7/8); often it\'s **polymeter**: a riff of, say, 7 sixteenths repeated over a steady 4/4 beat, so the riff shifts against the drums until they meet again.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Odd meters as groups', blocks: [
        { p: 'As in technique Unit 10: 7 = 2+2+3, 9 = 2+2+2+3. The riff\'s accents mark the groups.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Polymeter', blocks: [
        { p: 'Loop a 7-note figure over a 4/4 beat. Keep counting the beat, not the riff; the riff starts on a different beat each time and lines up again after 7 bars of 16ths. Meshuggah and many djent bands live here.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Following the riff instead of the beat.', right: 'Count the beat out loud; let the riff move.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Count out loud.',
      challenge: { ...x('Six-over-four polyrhythm accents', 'RH-27', 6, 'four bars steady'), why: 'Accents of one grouping over a beat of another.' },
      goals: [
        { focus: '7', tasks: [x('Seven beats a bar (7/4: 2+2+3)', 'RH-23', 5)] },
        { focus: '5 against 4', tasks: [x('Five-over-four accent displacement', 'RH-26', 5)] },
        { focus: 'Grid', tasks: [x('Prog palm-mute & accent grid', 'RH-29', 5)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Learn a prog metal riff and count where it lines up with the beat.' },
      ],
      tasks: [licks('Prog metal licks', 'progmetal', 8), tune('Iron Monsoon', 'monsoon', 'chug', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('7/4: 2+2+3', 'RH-23', 3) },
        { skill: 'Play', ...x('Five-over-four accents', 'RH-26', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Odd meters and polymeter riffs". Quiz me as my teacher, one question at a time: (1) odd meters as groups, (2) what polymeter is, (3) how to keep your place. Keep it short.',
        points: ['groups of 2 and 3, e.g. 7 = 2+2+3', 'a riff of one length repeated over a beat of another until they line up', 'count the beat, not the riff'],
      },
    },
  ],
}

export const P8_DJENT: CourseLesson = {
  id: 'p8-djent', course: 'prog', level: 4, n: 2, title: 'Djent and syncopated palm-muted riffs', minutes: 40,
  goal: 'Play tight, syncopated palm-muted riffs on the low string with silence between hits, locked to a drum groove.',
  builds: ['p7-odd', 't9-mute'],
  topics: ['prog', 'djent', 'palm-muting', 'rhythm', 'metal'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'The heavy side of melodic prog (Periphery, Animals as Leaders, Plini\'s heavy moments) uses short, percussive palm-muted hits on the low string in syncopated rhythms. The groove is in the **gaps**.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Tight hits', blocks: [
        { p: 'Palm mute firmly, pick hard, and stop each note immediately (fretting hand releases, palm stays). The silence between hits must be total.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Syncopation', blocks: [
        { p: 'Riffs land on the "e" and "a" sixteenths and leave beats empty. Lock to the kick drum: djent guitar usually plays exactly with the kick.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Notes ringing into the gaps.', right: 'Stop every note dead; mute with both hands.' },
        { wrong: 'Rushing the syncopations.', right: 'Count sixteenths; play with the kick.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Distortion on, metronome or band.',
      challenge: { ...x('Prog palm-mute & accent grid', 'RH-29', 6, 'tight at 100 BPM'), why: 'Syncopated palm mutes and accents in one grid.' },
      goals: [
        { focus: 'Sixteenth syncopation', tasks: [x('Sixteenth syncopation', 'RH-15', 5)] },
        { focus: 'Rests', tasks: [x('Sixteenth rests', 'RH-21', 5)] },
        { focus: 'Gallops', tasks: [x('Gallop', 'RH-11', 4)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Learn a heavy riff and play it locked to the drums.' },
      ],
      tasks: [tune('Iron Monsoon: chug', 'monsoon', 'chug', 8), licks('Prog metal licks', 'progmetal', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...x('Sixteenth syncopation', 'RH-15', 3) },
        { skill: 'Play', ...tune('Iron Monsoon', 'monsoon', 'chug', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Djent and syncopated palm-muted riffs". Quiz me as my teacher, one question at a time: (1) how to make palm-muted hits tight, (2) where djent riffs land, (3) what to lock to. Keep it short.',
        points: ['firm palm mute, hard pick, stop each note dead', 'on syncopated sixteenths, leaving gaps', 'the kick drum'],
      },
    },
  ],
}

export const P9_MELODY: CourseLesson = {
  id: 'p9-melody', course: 'prog', level: 5, n: 1, title: 'Melodic leads over changing chords', minutes: 45,
  goal: 'Write and play a lead melody that follows the chords: chord tones on the changes, colour notes in between, a motif that develops.',
  builds: ['p5-modes', 'c6-targets'],
  topics: ['prog', 'melody', 'chord-tones', 'phrasing', 'target-notes'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'What people remember from Plini or Intervals is the **melody**. Great prog leads are composed: they target the chords, repeat and develop a motif, and build to a peak.' },
      ],
    },
    {
      kind: 'learn', title: '1 · A motif', blocks: [
        { p: 'Start with a short idea (3–5 notes, a clear rhythm). Repeat it over the next chord, adjusting notes to fit, then change it: higher, longer, inverted.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Chord tones on the changes', blocks: [
        { p: 'On each chord change, land on a chord tone (often the 3rd or the colour note). Between changes, move freely. This makes the melody "follow" the harmony.' },
      ],
    },
    {
      kind: 'learn', title: '3 · The arc', blocks: [
        { p: 'Low and simple at the start, higher and busier towards the peak, then a release. Plan where the highest note goes.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'A new idea every bar.', right: 'One motif, developed.' },
        { wrong: 'Ignoring the chord changes.', right: 'Chord tones as the chords arrive.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Over a looped progression of extended chords.',
      challenge: { ...IMPROV('a melody that lands on a chord tone at every change'), why: 'The coach tells you how often you landed on the chords.' },
      goals: [
        { focus: 'Targets', tasks: [go('Target notes', { tool: 'targets' }, 8, 'lands on chord tones as the chords change', 'the 3rds level clean')] },
        { focus: 'Phrasing', tasks: [lesson('Phrasing: motifs, space, call and response', 'c6-phrasing', 12)] },
        { focus: 'Call and response', tasks: [go('Call and response', { tool: 'cr' }, 6, 'answer a phrase by ear')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Compose an 8-bar melody over the progression you made in lesson 2, and record it.' },
      ],
      tasks: [MAKE('a melody part over your chords'), go('Record it', { tool: 'recordings' }, 5, 'My recordings')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Skyline Run', 'skyline', 'piece', 4) },
        { skill: 'Play', ...licks('Melodic prog licks', 'progclean', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Melodic leads over changing chords". Quiz me as my teacher, one question at a time: (1) what a motif is and how to develop it, (2) what to play on chord changes, (3) how to shape the arc of a lead. Keep it short.',
        points: ['a short idea repeated and changed: higher, longer, inverted', 'a chord tone (often the 3rd or colour note) as each chord arrives', 'simple and low first, building to a planned peak, then release'],
      },
    },
  ],
}

export const P10_COMPOSE: CourseLesson = {
  id: 'p10-compose', course: 'prog', level: 5, n: 2, title: 'Composing a prog instrumental', minutes: 50,
  goal: 'Put together a short instrumental: an ambient intro, a riff section, a melodic lead section, a climax and an ending, using everything in this course.',
  builds: ['p9-melody', 'p8-djent'],
  topics: ['prog', 'composing', 'arranging', 'song-form'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Instrumental prog is composed music: sections that contrast, a theme that returns, a journey. Writing one pulls every skill together and gives you something of your own to play.' },
      ],
    },
    {
      kind: 'learn', title: '1 · A simple plan', blocks: [
        { list: [
          '**Intro**: extended chords with swells or tapped arpeggios (lessons 1, 2, 6).',
          '**A**: a riff (lessons 7, 8).',
          '**B**: the melody over chords (lesson 9).',
          '**Climax**: the melody higher, with the riff underneath, or a key change.',
          '**Outro**: back to the intro, fading.',
        ] },
      ],
    },
    {
      kind: 'learn', title: '2 · Building it', blocks: [
        { p: 'Loop each section in the looper as you write it. Record ideas the moment they come. Keep what you\'d want to hear again.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Every section at full intensity.', right: 'Contrast: quiet, heavy, melodic, quiet.' },
        { wrong: 'Trying to finish in one sitting.', right: 'One section per session.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'One section per session.',
      challenge: { ...go('Record the whole piece', { tool: 'recordings' }, 15, 'My recordings', 'one take, start to finish'), why: 'Your own prog instrumental, played through.' },
      goals: [
        { focus: 'Sections', tasks: [go('Loop each section', { jam: 'loop' }, 10, 'the looper')] },
        { focus: 'Ideas', tasks: [MAKE('generate ideas when you\'re stuck')] },
        { focus: 'A model', tasks: [tune('Skyline Run', 'skyline', 'piece', 8, 'notice its sections')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play your piece for someone, or post it for yourself in My recordings and listen next week.' },
      ],
      tasks: [go('Beat maker: drums for your piece', { jam: 'beats' }, 10, 'Jam → Make a beat')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Skyline Run', 'skyline', 'piece', 4) },
        { skill: 'Play', ...tune('Glass Staircase', 'staircase', 'piece', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Composing a prog instrumental". Quiz me as my teacher, one question at a time: (1) a simple plan for the sections, (2) how to build it, (3) why contrast matters. Keep it short.',
        points: ['intro, riff, melody, climax, outro', 'loop each section as you write it, record ideas', 'contrast in loudness and texture makes the journey'],
      },
    },
  ],
}

export const PROG: CourseLesson[] = [P1_TONE, P2_CHORDS, P3_LEGATO, P4_HEXATONIC, P5_MODES, P6_TAPPING, P7_ODD, P8_DJENT, P9_MELODY, P10_COMPOSE]
