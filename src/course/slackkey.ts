// The Hawaiian slack key course (notes/COURSES-PLAN.md): 10 lessons in 5 units, built around Harry's Guitar (free YouTube series)
// and Jeff Peterson's free videos (no paid course: owner), supplemented by his books (Keola Beamer's First Method, Masters of
// Hawaiian Slack Key Guitar: opened through My books, never copied). Videos from the Mac's review-4-paths. Uses the slack key
// technique pages (techniques.ts slack-*) and KGuitar's own Hawaiian pieces in open G.
import type { Go } from '../learn/path'
import type { CourseLesson, Task } from './types'

const go = (label: string, to: Go, minutes: number, note: string, goal?: string): Task => ({ label, go: to, minutes, note, goal })
const tune = (label: string, song: string, part: string, minutes = 8, goal?: string): Task => ({ label, go: { songbook: { song, part } }, minutes, note: 'songbook, in open G, opens in Play', goal })
const tech = (label: string, id: string, minutes: number, goal?: string): Task => ({ label, go: { technique: id }, minutes, note: 'slack key technique page: a drill that listens to you', goal })
const BOOKS = (q: string) => go('In your slack key books', { books: { q } }, 10, 'My books', 'the pages on it in your books')
const licks = (label: string, style: string, minutes: number, goal?: string): Task => ({ label, go: { licks: style }, minutes, note: 'the must-know licks', goal })
const REC = (goal: string) => go('Record yourself and listen', { tool: 'recordings' }, 5, 'My recordings', goal)

export const S1_TUNING: CourseLesson = {
  id: 's1-tuning', course: 'slackkey', level: 1, n: 1, title: 'Taro Patch: open G and the slack key sound', minutes: 35,
  goal: 'Tune to Taro Patch (open G), know what each open string is, and play the main chord shapes in the tuning.',
  topics: ['slack-key', 'tunings', 'open-g', 'hawaiian'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: '**Ki hō\'alu**, slack key, means "loosen the key": the strings are slackened to an open chord so they ring together while the thumb keeps a bass going. **Taro Patch** (open G) is the most common slack key tuning and the place to start.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Tuning down', blocks: [
        { list: [
          'From standard: low E down to **D**, A down to **G**, high E down to **D**.',
          'The open strings, low to high: **D G D G B D**: a G major chord.',
          'Use the tuner; retune often at first, slackened strings drift.',
        ] },
      ],
    },
    {
      kind: 'learn', title: '2 · Chords in open G', blocks: [
        { p: 'Open strings = **G**. A one-finger barre at fret 5 = **C**, at fret 7 = **D**. A few fingers make the 7th chords for the vamp (lesson 4). The tuning does most of the work.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Tuning up instead of down.', right: 'Slack (loosen) the strings: always down.' },
        { wrong: 'Forgetting to retune.', right: 'Check the tuner every few minutes at first.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Tune, then let the open strings ring.',
      challenge: { ...tune('Kona Morning', 'kona', 'piece', 8, 'the first section'), why: 'A KGuitar piece in Taro Patch.' },
      goals: [
        { focus: 'Tune', tasks: [go('Tuner', { tab: 'tuner' }, 3, 'explains open G', 'D G D G B D')] },
        { focus: 'The tuning page', tasks: [tech('Slack key 1: open G (Taro Patch)', 'slack-tuning', 6)] },
        { focus: 'Your books', tasks: [BOOKS('taro patch')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play the G, C and D barres with a simple thumb bass.' },
      ],
      tasks: [tune('Island Sway', 'islandsway', 'piece', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tech('Slack key 1: open G', 'slack-tuning', 3) },
        { skill: 'Play', ...tune('Island Sway', 'islandsway', 'piece', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Taro Patch: open G and the slack key sound". Quiz me as my teacher, one question at a time: (1) what slack key means, (2) how to tune to Taro Patch, (3) where G, C and D are. Keep it short.',
        points: ['loosened keys: strings slackened to an open chord', 'low E to D, A to G, high E to D: D G D G B D', 'open = G, fret 5 barre = C, fret 7 barre = D'],
      },
    },
  ],
}

export const S2_THUMB: CourseLesson = {
  id: 's2-thumb', course: 'slackkey', level: 1, n: 2, title: 'The thumb: the alternating bass of slack key', minutes: 40,
  goal: 'Keep a steady alternating thumb bass on the open strings that never stops, the foundation of every slack key piece.',
  builds: ['s1-tuning', 'f2-travis'],
  topics: ['slack-key', 'alternating-bass', 'fingerstyle', 'hawaiian'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'In slack key the thumb is the heartbeat: root and fifth on the low open strings, on every beat, under everything. Players say the thumb should be so steady you forget it\'s there.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The pattern', blocks: [
        { p: 'In open G, the thumb alternates between the 5th string (G, the root) and the 4th string (D, the fifth), one note per beat. When the chord changes, the thumb moves to that chord\'s root and fifth (barre at 5 for C, 7 for D).' },
      ],
    },
    {
      kind: 'learn', title: '2 · A soft, round sound', blocks: [
        { p: 'Slack key bass is gentle and round, not percussive: pluck with the flesh of the thumb and let the notes ring.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'The thumb stopping when the fingers play.', right: 'Thumb alone until automatic, then add fingers.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'The thumb alone first.',
      challenge: { ...tune('Island Sway: pinch', 'islandsway', 'pinch', 8, 'thumb steady through the whole piece'), why: 'Pinches on top of the steady thumb.' },
      goals: [
        { focus: 'The thumb page', tasks: [tech('Slack key 2: the thumb and the melody', 'slack-thumb', 8)] },
        { focus: 'A piece', tasks: [tune('Kona Morning', 'kona', 'piece', 8)] },
        { focus: 'Your books', tasks: [BOOKS('alternating bass')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play the Trade Wind Vamp with a steady thumb.' },
      ],
      tasks: [tune('Trade Wind Vamp', 'tradewind', 'piece', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tech('Slack key 2', 'slack-thumb', 3) },
        { skill: 'Play', ...tune('Island Sway: pinch', 'islandsway', 'pinch', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "The thumb: the alternating bass of slack key". Quiz me as my teacher, one question at a time: (1) which strings the thumb plays in open G, (2) what changes when the chord changes, (3) what the bass should sound like. Keep it short.',
        points: ['root on the 5th string (G) and fifth on the 4th (D), on every beat', 'the thumb moves to the new chord\'s root and fifth (barre at 5 or 7)', 'soft and round, ringing'],
      },
    },
  ],
}

export const S3_HAMMER: CourseLesson = {
  id: 's3-hammer', course: 'slackkey', level: 2, n: 1, title: 'Hammer-ons, pull-offs and sweet 6ths', minutes: 40,
  goal: 'Use hammer-ons and pull-offs to the open strings, and melodies doubled in 6ths and 3rds, the ornaments that make slack key sing.',
  builds: ['s2-thumb'],
  topics: ['slack-key', 'hammer-ons', 'pull-offs', 'double-stops', 'hawaiian'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Slack key melodies are full of quick hammer-ons and pull-offs to open strings, and of melodies played in **6ths** (two notes a 6th apart), the sweet sound of Hawaiian guitar.' },
      ],
    },
    {
      kind: 'learn', title: '1 · To and from the open strings', blocks: [
        { p: 'Pluck an open string and hammer on at fret 2 or 4; pull back off to the open string. With the strings tuned to a chord, almost every hammer and pull sounds good.' },
      ],
    },
    {
      kind: 'learn', title: '2 · 6ths', blocks: [
        { p: 'Two notes with one string between them, moving together up and down the neck. In open G, many 6ths are simple two-finger shapes on the 3rd and 1st strings.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Ornaments louder than the melody.', right: 'They decorate; the melody note is the point.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Keep the thumb going under every ornament.',
      challenge: { ...tune('Kona Morning', 'kona', 'piece', 10, 'with its hammer-ons clear and the thumb steady'), why: 'Ornaments over the steady thumb.' },
      goals: [
        { focus: 'The page', tasks: [tech('Slack key 3: hammer-ons, pull-offs and sweet 6ths', 'slack-hammer', 8)] },
        { focus: '6ths in standard', tasks: [{ label: 'Double stops: 6ths with a string between', exercise: 'IV-8', minutes: 5 }] },
        { focus: 'Your books', tasks: [BOOKS('hammer')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Hawaiian licks use these sounds everywhere. Learn two.' },
      ],
      tasks: [licks('Hawaiian licks', 'hawaiian', 8)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tech('Slack key 3', 'slack-hammer', 3) },
        { skill: 'Play', ...licks('Hawaiian licks', 'hawaiian', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Hammer-ons, pull-offs and sweet 6ths". Quiz me as my teacher, one question at a time: (1) why hammer-ons to open strings work so well in open G, (2) what 6ths are. Keep it short.',
        points: ['the open strings are a chord, so almost every hammer and pull fits', 'two notes with a string between, moving together'],
      },
    },
  ],
}

export const S4_VAMP: CourseLesson = {
  id: 's4-vamp', course: 'slackkey', level: 2, n: 2, title: 'The Hawaiian vamp and turnarounds', minutes: 35,
  goal: 'Play the Hawaiian vamp (II7 – V7 – I) that links verses and ends songs, with a few variations.',
  builds: ['s3-hammer'],
  topics: ['slack-key', 'vamp', 'turnarounds', 'hawaiian'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Almost every Hawaiian song uses the **vamp**: a short II7 – V7 – I phrase between verses and at the end. Know it and you can join in with any Hawaiian song.' },
      ],
    },
    {
      kind: 'learn', title: '1 · The chords', blocks: [
        { p: 'In G: **A7 – D7 – G**, usually two beats each, repeated before the next verse. The A7 is the "II7", a bright dominant chord that pulls to D7, which pulls home to G.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Turnarounds', blocks: [
        { p: 'Players dress the vamp up with a bass run, 6ths or a harmonic at the end. Learn the plain vamp first, then one fancy version from the videos.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Rushing the vamp.', right: 'Same steady thumb as the rest of the song.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Vamp, then vamp with harmonics at the end.',
      challenge: { ...tune('Trade Wind Vamp', 'tradewind', 'piece', 8, 'the whole piece'), why: 'A piece built on the vamp.' },
      goals: [
        { focus: 'The page', tasks: [tech('Slack key 4: harmonics and the Hawaiian vamp', 'slack-vamp', 8)] },
        { focus: 'Secondary dominants', tasks: [go('Secondary dominants (theory)', { lesson: 'c7-secdom' }, 10, 'why II7 works')] },
        { focus: 'Your books', tasks: [BOOKS('vamp')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'End every piece you play in open G with the vamp.' },
      ],
      tasks: [tune('Kona Morning', 'kona', 'piece', 6, 'end with the vamp')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tech('Slack key 4', 'slack-vamp', 3) },
        { skill: 'Play', ...tune('Trade Wind Vamp', 'tradewind', 'piece', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "The Hawaiian vamp and turnarounds". Quiz me as my teacher, one question at a time: (1) the vamp chords in G, (2) why II7 pulls to V7, (3) where the vamp goes in a song. Keep it short.',
        points: ['A7 – D7 – G', 'II7 is the dominant of V, so it pulls to it', 'between verses and at the end'],
      },
    },
  ],
}

export const S5_MELODY: CourseLesson = {
  id: 's5-melody', course: 'slackkey', level: 3, n: 1, title: 'Melody on top: playing a tune over the thumb', minutes: 45,
  goal: 'Play a melody with the fingers on the top strings while the thumb keeps the bass, as a slack key solo.',
  builds: ['s4-vamp', 'f3-melody'],
  topics: ['slack-key', 'melody', 'fingerstyle', 'hawaiian'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'A slack key solo is a song\'s melody played over the thumb, with ornaments and the vamp. It\'s what Gabby Pahinui, Ray Kane and Keola Beamer play.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Melody in open G', blocks: [
        { p: 'The melody lives on the top three strings (G, B, D). Find it near the open strings first; a melody note on an open string rings beautifully.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Putting it together', blocks: [
        { p: 'Melody alone, then thumb alone, then together, one bar at a time, exactly as in fingerstyle.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Melody too quiet over the bass.', right: 'Melody louder; thumb soft and round.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'One bar at a time.',
      challenge: { ...tune('Kona Morning', 'kona', 'piece', 10, 'the whole piece, melody singing'), why: 'A complete slack key piece.' },
      goals: [
        { focus: 'Thumb and melody', tasks: [tech('Slack key 2: the thumb and the melody', 'slack-thumb', 6)] },
        { focus: 'A melody you know', tasks: [tune('Red River Valley (melody in the words part)', 'redriver', 'words', 6, 'find it in open G by ear')] },
        { focus: 'Your books', tasks: [BOOKS('melody')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Record a slow slack key melody over the thumb.' },
      ],
      tasks: [REC('a slack key melody'), tune('Island Sway', 'islandsway', 'piece', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Kona Morning', 'kona', 'piece', 4) },
        { skill: 'Play', ...tech('Slack key 2', 'slack-thumb', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Melody on top: playing a tune over the thumb". Quiz me as my teacher, one question at a time: (1) where the melody lives in open G, (2) how to put melody and thumb together. Keep it short.',
        points: ['on the top three strings, near the open strings', 'melody alone, thumb alone, then together one bar at a time'],
      },
    },
  ],
}

export const S6_CHIMES: CourseLesson = {
  id: 's6-harmonics', course: 'slackkey', level: 3, n: 2, title: 'Chimes: harmonics in slack key', minutes: 35,
  goal: 'Play natural harmonics ("chimes") at frets 12, 7 and 5 in open G, and end phrases and songs with them.',
  builds: ['s5-melody', 'f6-harmonics'],
  topics: ['slack-key', 'harmonics', 'hawaiian'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: '**Chimes** (harmonics) are a signature of slack key: in an open tuning, harmonics at the 12th, 7th and 5th frets all belong to the chord, so they ring like bells at the end of a phrase or song.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Chimes in open G', blocks: [
        { p: 'Touch lightly over the 12th fret wire across the strings and pluck: a G chord of bells. At the 7th and 5th frets you get more chord notes. Pluck with the thumb and fingers like a normal chord.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Pressing down.', right: 'Just touch, right over the fret wire.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Clear, ringing chimes.',
      challenge: { ...tune('Trade Wind Vamp', 'tradewind', 'piece', 8, 'ending on chimes'), why: 'The classic slack key ending.' },
      goals: [
        { focus: 'Harmonics', tasks: [{ label: 'Natural harmonics at the 12th fret', exercise: 'TH-1', minutes: 4 }, { label: 'Harmonics at the 7th and 5th frets', exercise: 'TH-2', minutes: 4 }] },
        { focus: 'The vamp with chimes', tasks: [tech('Slack key 4: harmonics and the vamp', 'slack-vamp', 6)] },
        { focus: 'Your books', tasks: [BOOKS('harmonics')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'End each piece with a chime chord.' },
      ],
      tasks: [tune('Kona Morning', 'kona', 'piece', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tech('Slack key 4', 'slack-vamp', 3) },
        { skill: 'Play', ...tune('Trade Wind Vamp', 'tradewind', 'piece', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Chimes: harmonics in slack key". Quiz me as my teacher, one question at a time: (1) why harmonics sound so good in open tunings, (2) where they are. Keep it short.',
        points: ['the harmonics belong to the open chord', 'over the 12th, 7th and 5th fret wires'],
      },
    },
  ],
}

export const S7_SLIDES: CourseLesson = {
  id: 's7-slides', course: 'slackkey', level: 4, n: 1, title: 'Slides and the singing slack key sound', minutes: 35,
  goal: 'Use slides into notes and between 6ths and 3rds to make the melody sing like a voice.',
  builds: ['s6-harmonics'],
  topics: ['slack-key', 'slides', 'phrasing', 'hawaiian'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Hawaiian music is vocal. Slides into melody notes and between double stops give slack key its gentle, singing quality.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Slides into notes', blocks: [
        { p: 'Start a fret or two below a melody note and slide up into it as you pluck. Use it on important notes, not every note.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Sliding double stops', blocks: [
        { p: 'Slide a 6th or 3rd shape from one position to the next. With the thumb steady underneath, it sounds like two voices moving together.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Sliding into every note.', right: 'Save slides for the notes that matter.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Slides with the thumb steady.',
      challenge: { ...tune('Island Sway', 'islandsway', 'piece', 8, 'add slides into the long melody notes'), why: 'Making a piece sing.' },
      goals: [
        { focus: 'Slides', tasks: [{ label: 'Slides up and down one string', exercise: 'LG-23', minutes: 5 }] },
        { focus: '6ths', tasks: [{ label: 'Double stops: 6ths with a string between', exercise: 'IV-8', minutes: 5, goal: 'slide between them' }] },
        { focus: 'Licks', tasks: [licks('Hawaiian licks', 'hawaiian', 6)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Record a melody with slides on the long notes.' },
      ],
      tasks: [REC('a singing melody')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Island Sway', 'islandsway', 'piece', 4) },
        { skill: 'Play', ...licks('Hawaiian licks', 'hawaiian', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Slides and the singing slack key sound". Quiz me as my teacher, one question at a time: (1) how to slide into a note, (2) how to slide double stops, (3) when to slide. Keep it short.',
        points: ['start a fret or two below and slide up as you pluck', 'move a 6th or 3rd shape between positions', 'on the notes that matter, not every note'],
      },
    },
  ],
}

export const S8_WAHINE: CourseLesson = {
  id: 's8-wahine', course: 'slackkey', level: 4, n: 2, title: 'Wahine tunings: C Wahine and major 7th sounds', minutes: 35,
  goal: 'Tune to C Wahine (C G D G B D), hear its major 7th colour, and play the basic shapes.',
  builds: ['s7-slides'],
  topics: ['slack-key', 'tunings', 'wahine', 'hawaiian'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: '**Wahine** tunings include a major 7th in the open strings, a softer, dreamier sound than Taro Patch. **C Wahine** is one of the most loved; many classic slack key pieces use it.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Tuning C Wahine', blocks: [
        { p: 'From Taro Patch: lower the low D to **C**. Open strings: **C G D G B D**. Over the C bass, the open B is a major 7th: that\'s the Wahine colour.' },
      ],
    },
    {
      kind: 'learn', title: '2 · New shapes', blocks: [
        { p: 'Shapes change: the open chord is Cmaj7-ish, and the thumb bass now uses C and G. Learn the shapes from the videos and your books.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Using Taro Patch shapes unchanged.', right: 'Relearn the bass: C on the 6th string now.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'Tune and explore by ear.',
      challenge: { ...REC('a short improvisation in C Wahine'), why: 'Getting to know a new tuning by ear.' },
      goals: [
        { focus: 'Tune', tasks: [go('Tuner', { tab: 'tuner' }, 3, 'explains C Wahine', 'C G D G B D')] },
        { focus: 'Your books', tasks: [BOOKS('wahine')] },
        { focus: 'Thumb', tasks: [tech('Slack key 2: the thumb', 'slack-thumb', 5, 'adapt the thumb to C and G')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Learn a piece in C Wahine from the videos or add one from Songsterr.' },
      ],
      tasks: [go('Add a song', { songs: 'add' }, 5, 'Songs → Add a song')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tech('Slack key 2', 'slack-thumb', 3) },
        { skill: 'Play', ...licks('Hawaiian licks', 'hawaiian', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Wahine tunings: C Wahine and major 7th sounds". Quiz me as my teacher, one question at a time: (1) how to tune C Wahine, (2) what makes Wahine tunings sound different. Keep it short.',
        points: ['from Taro Patch, low D down to C: C G D G B D', 'a major 7th in the open strings (B over C)'],
      },
    },
  ],
}

export const S9_SONGS: CourseLesson = {
  id: 's9-songs', course: 'slackkey', level: 5, n: 1, title: 'Old Hawaiian songs on slack key', minutes: 45,
  goal: 'Learn a traditional Hawaiian song (like Queen Lili\'uokalani\'s Aloha \'Oe, 1878) on slack key: melody, thumb, vamp and chimes.',
  builds: ['s5-melody', 's4-vamp'],
  topics: ['slack-key', 'songs', 'hawaiian', 'melody'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Slack key grew from Hawaiian songs. Playing an old song (Aloha \'Oe, written by Queen Lili\'uokalani in 1878, is the most famous) ties together everything in this course and connects you to the tradition.' },
      ],
    },
    {
      kind: 'learn', title: '1 · From song to slack key', blocks: [
        { list: [
          'Learn the melody by ear or from the videos.',
          'Find it in open G on the top strings.',
          'Add the thumb, then ornaments, then the vamp between verses and chimes at the end.',
        ] },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Ornamenting before the melody is solid.', right: 'Melody and thumb first, decoration last.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'One section per session.',
      challenge: { ...REC('the whole song, start to chimes'), why: 'A traditional song played your way.' },
      goals: [
        { focus: 'The song', tasks: [go('Add the song', { songs: 'add' }, 5, 'Songs → Add a song (Songsterr in the phone app), or learn it from the videos')] },
        { focus: 'Your books', tasks: [BOOKS('aloha')] },
        { focus: 'The vamp', tasks: [tech('Slack key 4: the vamp', 'slack-vamp', 5)] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play the song for someone, or with the looper underneath.' },
      ],
      tasks: [go('Loop the thumb and play the melody over it', { jam: 'loop' }, 10, 'the looper')],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Kona Morning', 'kona', 'piece', 4) },
        { skill: 'Play', ...tech('Slack key 4', 'slack-vamp', 3) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "Old Hawaiian songs on slack key". Quiz me as my teacher, one question at a time: (1) the steps from a song to a slack key arrangement, (2) what comes first. Keep it short.',
        points: ['melody by ear, find it in open G, add thumb, ornaments, vamp and chimes', 'melody and thumb before decoration'],
      },
    },
  ],
}

export const S10_STYLE: CourseLesson = {
  id: 's10-style', course: 'slackkey', level: 5, n: 2, title: 'The masters: Gabby Pahinui, Ledward Kaʻapana, Keola Beamer', minutes: 45,
  goal: 'Hear what makes the great slack key players different, copy one idea from each, and start your own style.',
  builds: ['s9-songs'],
  topics: ['slack-key', 'masters', 'hawaiian', 'style'],
  steps: [
    {
      kind: 'why', title: 'Why this matters', blocks: [
        { p: 'Slack key was passed down in families, each with its own tunings and tricks. Gabby Pahinui (the father of modern slack key), Ledward Kaʻapana (dazzling technique) and Keola Beamer (lyrical, and the author of your First Method book) each sound different. Learning from them is how the tradition works.' },
      ],
    },
    {
      kind: 'learn', title: '1 · Listening', blocks: [
        { p: 'Watch the videos above and listen for: the tuning, how busy the thumb is, the ornaments, the tempo, and how they end. Write down one thing you\'d like to steal from each.' },
      ],
    },
    {
      kind: 'learn', title: '2 · Your style', blocks: [
        { p: 'Combine your favourite ideas into one piece of your own: a melody you like, your favourite tuning, your favourite ending.' },
      ],
    },
    {
      kind: 'mistakes', title: 'Common mistakes', items: [
        { wrong: 'Copying only the fast parts.', right: 'Copy the feel: tempo, touch, space.' },
      ],
    },
    {
      kind: 'practice', title: 'Practice goals', intro: 'One idea from each master.',
      challenge: { ...REC('your own slack key piece'), why: 'Your own voice in the tradition.' },
      goals: [
        { focus: 'Your books', tasks: [BOOKS('masters')] },
        { focus: 'Licks', tasks: [licks('Hawaiian licks', 'hawaiian', 8)] },
        { focus: 'A piece', tasks: [tune('Kona Morning', 'kona', 'piece', 8, 'with one master\'s idea added')] },
      ],
    },
    {
      kind: 'use', title: 'Use it in music', blocks: [
        { p: 'Play your piece with the vamp and chimes.' },
      ],
      tasks: [tune('Trade Wind Vamp', 'tradewind', 'piece', 6)],
    },
    {
      kind: 'check', title: 'Check', intro: 'Play with the mic.',
      tasks: [
        { skill: 'Play', ...tune('Kona Morning', 'kona', 'piece', 4) },
        { skill: 'Play', ...tune('Island Sway', 'islandsway', 'piece', 4) },
      ],
      explain: {
        prompt: 'I just finished the KGuitar lesson "The masters: Gabby Pahinui, Ledward Kaʻapana, Keola Beamer". Quiz me as my teacher, one question at a time: (1) what each master is known for, (2) what to listen for, (3) how to build your own style. Keep it short.',
        points: ['Gabby: father of modern slack key; Ledward: dazzling technique; Keola Beamer: lyrical', 'tuning, thumb, ornaments, tempo, endings', 'combine favourite ideas into your own piece'],
      },
    },
  ],
}

export const SLACKKEY: CourseLesson[] = [S1_TUNING, S2_THUMB, S3_HAMMER, S4_VAMP, S5_MELODY, S6_CHIMES, S7_SLIDES, S8_WAHINE, S9_SONGS, S10_STYLE]
