// Fingerstyle Mastery Course — Levels 1 & 2 (Beginner -> Early Intermediate)
// Built on KGuitar's 9-step deep lesson engine: Why -> Learn -> Worked Examples -> Hear It -> Common Mistakes
// -> Practice Goals (+ Challenge) -> Use It -> Check -> Go Deeper (YouTube video) + "Practice in Create" bridge.
import type { CourseLesson } from './types'

export const FS_LEVEL1: CourseLesson[] = [
  {
    id: 'fs1-pima',
    level: 1,
    n: 1,
    track: 'fingerstyle',
    title: 'Right-hand foundations: p-i-m-a home strings & clean tone',
    goal: 'Assign thumb (p) to the bass strings and index/middle/ring (i-m-a) to strings G, B, and high e with relaxed, even tone.',
    minutes: 20,
    topics: ['fingerstyle', 'pima', 'technique'],
    createPractice: { style: 'fingerstyle', tonic: 'G', difficulty: 'beginner', label: 'Generate p-i-m-a warm-up in Create' },
    steps: [
      {
        kind: 'why',
        title: 'Why right-hand home strings change everything',
        blocks: [
          { p: 'In fingerstyle guitar, **your right hand is the entire band**. Your thumb (**p**, *pulgar*) is the bass player, while your index (**i**), middle (**m**), and ring (**a**) fingers are the singer and chord players.' },
          { p: 'If every finger grabs random strings, your hand jumps around and you have to stare at it. Give each finger a **home string** and within days your hand finds strings by feel—freeing your eyes for the fretboard and the Floating Hand.' },
          { play: { label: 'Hear a clean p-i-m-a roll on open Em (E–G–B–e)', seq: [40, 55, 59, 64, 59, 55], gap: 0.28 } },
        ],
      },
      {
        kind: 'learn',
        title: 'The p-i-m-a home rule & relaxed hand shape',
        blocks: [
          { list: [
            '**p (thumb)** owns the three wound bass strings: **low E (6), A (5), and D (4)**.',
            '**i (index)** rests on the **G string (3)**.',
            '**m (middle)** rests on the **B string (2)**.',
            '**a (ring)** rests on the **high e string (1)**.',
          ] },
          { p: 'Keep your **thumb slightly in front of your index finger** (toward the fretboard), forming an X-shape rather than colliding behind it. Curl your fingers naturally as if holding a tennis ball—pull *into* your palm from the big knuckle, not upward away from the top of the guitar.' },
          { tip: 'Watch the little p-i-m-a letters under every fingerstyle tab in KGuitar—they match this exact home-string rule so both hands stay synced.' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked examples: which finger plucks which string?',
        examples: [
          {
            q: 'You play an open C chord: A string fret 3, then G open, B fret 1, high e open. What is the right-hand pattern?',
            steps: ['A string (5th string) belongs to thumb → p', 'G string (3rd) → i, B string (2nd) → m, high e (1st) → a'],
            answer: 'p – i – m – a',
          },
          {
            q: 'A melody hits the high e string twice in a row (two eighth notes). Should you use "a" twice?',
            steps: ['Repeating the same treble finger twice fast feels stiff and choppy.', 'Alternate with your neighbor finger (a then m, or m then a) just like walking with two feet.'],
            answer: 'Alternate a → m (or m → a) on repeated treble notes',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear tone: warm flesh vs. thin upward snap',
        blocks: [
          { p: 'Plucking *parallel* to the soundboard (toward your palm) gives a warm, full acoustic note. Pulling straight *up* away from the guitar makes the string snap against the frets.' },
          { play: { label: 'Listen to steady, even dynamic spacing across all 4 fingers', seq: [45, 55, 60, 64, 60, 55, 45], gap: 0.26 } },
        ],
        drills: [
          { label: 'Play: Open-string p-i-m-a roll', ex: { label: 'Open strings p-i-m-a', drill: 'openstrings' }, minutes: 3, goal: 'Even volume on every string at 70 BPM' },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes (and quick fixes)',
        items: [
          { wrong: 'Anchoring your pinky stiffly on the pickguard and pulling upward.', right: 'Let your hand float gently from the forearm on the guitar rim; curl fingers smoothly toward your palm.' },
          { wrong: 'Thumb tucked behind the index finger so they bump into each other.', right: 'Keep the thumb 2 cm ahead (toward the neck) so p sweeps down cleanly outside i.' },
          { wrong: 'Playing the thumb twice as loud as the melody fingers.', right: 'Let the thumb stay warm and supportive while i, m, and a sing slightly brighter.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Keep the speed slow and relaxed—clean tone now saves months of unlearning later.',
        goals: [
          {
            focus: 'Lock in the home strings without looking down',
            tasks: [
              { label: 'Drill 1: Beginner melodic p-i-m-a in G (Wait for me)', ex: { label: 'Beginner p-i-m-a in G', compose: { style: 'fingerstyle', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 101, title: 'Lesson 1: p-i-m-a Foundations in G' } }, minutes: 5, goal: '90%+ in Wait for me' },
            ],
          },
          {
            focus: 'Steady timing at 75% speed',
            tasks: [
              { label: 'Drill 2: Open arpeggio flow in Em', ex: { label: 'Beginner p-i-m-a in Em', compose: { style: 'fingerstyle', tonic: 'E', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 102, title: 'Lesson 1: Open Arpeggio Flow in Em' } }, minutes: 5, goal: 'Clean run at 75% In time' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 8-bar continuous p-i-m-a flow', ex: { label: '8-bar p-i-m-a challenge', compose: { style: 'fingerstyle', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 8, seed: 103, title: 'Lesson 1 Challenge: 8-Bar Flow in C' } }, why: 'Keeps right-hand endurance relaxed over two chord cycles.' },
      },
      {
        kind: 'use',
        title: 'Use it in real music',
        blocks: [
          { p: 'Pick any open chord progression you love—G, Em, C, D—and run `p–i–m–a–m–i` over each bar. Just switching the bass string (`p`) from 6th (G/Em) to 5th (C) to 4th (D) makes a plain chord progression sound like a finished intro.' },
        ],
        tasks: [
          { label: 'Play: Beginner Ballad in G', ex: { label: 'Beginner Ballad in G', compose: { style: 'ballad', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 104, title: 'Use It: Open Chord Intro in G' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Quick check before Level 1, Lesson 2',
        intro: 'Verify the p-i-m-a map is automatic.',
        tasks: [
          { label: 'Play the G foundations drill at 80%+ speed', skill: 'Play', ex: { label: 'Check: p-i-m-a in G', compose: { style: 'fingerstyle', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 101, title: 'Check: p-i-m-a Foundations' } } },
        ],
        explain: {
          prompt: 'In your own words, which strings belong to p, i, m, and a—and where should your thumb sit relative to your index finger?',
          points: ['p = low E, A, D strings', 'i = G, m = B, a = high e', 'Thumb sits slightly toward the fretboard ahead of index so they never collide'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'qzreNu9FWec', title: 'Fingerstyle Technique for Beginners (Marco Cirillo)' },
        books: [],
        blocks: [
          { p: 'Watch Marco Cirillo demonstrate relaxed right-hand posture and how p-i-m-a unlocks effortless tone. Then jump into **Create** to generate fresh 4-bar warm-ups in any key.' },
        ],
      },
    ],
  },

  {
    id: 'fs1-arpeggios',
    level: 1,
    n: 2,
    track: 'fingerstyle',
    title: 'Open-chord arpeggios & keeping bass and treble separate',
    goal: 'Let bass notes ring cleanly across the whole bar while treble strings shimmer above them.',
    builds: ['Right-hand foundations (p-i-m-a)'],
    minutes: 25,
    topics: ['fingerstyle', 'arpeggios', 'sustain'],
    createPractice: { style: 'classical', tonic: 'A', difficulty: 'beginner', label: 'Generate Arpeggio Etude in Create' },
    steps: [
      {
        kind: 'why',
        title: 'Why sustain is the secret to lush fingerstyle',
        blocks: [
          { p: 'A beginner fingerpicker often lifts their left-hand bass finger the instant they move to a melody note. The bass vanishes, and the guitar suddenly sounds thin.' },
          { p: 'Great fingerstyle sounds like two guitars because the **bass note rings underneath** while the upper notes move. Holding your left-hand chord shape like a "campanella" (little bell) turns simple notes into harp-like harmony.' },
          { prog: { label: 'Hear how a held bass note transforms the same melody', chords: [[45, 64], [45, 60], [45, 57], [43, 62], [43, 59], [43, 55]], gap: 0.36 } },
        ],
      },
      {
        kind: 'learn',
        title: 'Planting, ring-through & bass-root tracking',
        blocks: [
          { list: [
            '**Rule 1 — Bass lands first:** Always place your left-hand bass finger *before* or *with* beat 1—it sets the harmonic floor for the whole bar.',
            '**Rule 2 — Arch your knuckles:** Keep your left-hand fingertips standing up near the fret wire so open treble strings ring freely underneath them.',
            '**Rule 3 — Track the root with p:** G & Em use the 6th string; C, Am & A use the 5th string; D & Dm use the 4th string.',
          ] },
          { tip: 'Check the Floating Hand card in Play: notice how KGuitar groups notes into one stationary hand shape so you can hold the chord and let every string ring.' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked examples: bass roots & ring-through',
        examples: [
          {
            q: 'You move from G → Em → C → D. Which bass string does your thumb pluck on beat 1 of each bar?',
            steps: ['G major root = G on 6th string fret 3', 'E minor root = open 6th string', 'C major root = C on 5th string fret 3', 'D major root = open 4th string'],
            answer: '6th → 6th → 5th → 4th string',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear the bass line independently',
        blocks: [
          { p: 'Play the progression below once listening only to the bottom note, then once listening to the top note.' },
          { prog: { label: 'C → G → Am → F bass + treble separation', chords: [[48, 64], [43, 62], [45, 60], [41, 57]], gap: 0.55 } },
        ],
        drills: [
          { label: 'Play: Beginner arpeggio flow in Am', ex: { label: 'Arpeggio flow in Am', compose: { style: 'classical', tonic: 'A', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 201, title: 'Lesson 2: Voice Separation in Am' } }, minutes: 5 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Lifting the bass finger early before the bar is over.', right: 'Glue the bass finger down for the whole bar unless the chord actually changes.' },
          { wrong: 'Flat index finger accidentally muting the high e string.', right: 'Drop your left thumb slightly lower behind the neck so your knuckles arch cleanly over the treble strings.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Focus on zero buzz and uninterrupted bass sustain.',
        goals: [
          {
            focus: 'Hold every bass note until the next chord arrives',
            tasks: [
              { label: 'Drill 1: Beginner arpeggio in C', ex: { label: 'Arpeggio in C', compose: { style: 'classical', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 202, title: 'Lesson 2: Open Arpeggios in C' } }, minutes: 5, goal: '90%+ Wait for me' },
              { label: 'Drill 2: Beginner arpeggio in G', ex: { label: 'Arpeggio in G', compose: { style: 'fingerstyle', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 203, title: 'Lesson 2: Ringing Voicings in G' } }, minutes: 5, goal: 'Smooth at 80% In time' },
            ],
          },
        ],
        challenge: { label: 'Challenge: Regular Classical arpeggio with inner ripples', ex: { label: 'Classical inner ripples', compose: { style: 'classical', tonic: 'A', difficulty: 'regular', chordLayer: true, bars: 4, seed: 204, title: 'Lesson 2 Challenge: Inner Ripples in Am' } }, why: 'Adds off-beat inner chord notes between melody tones.' },
      },
      {
        kind: 'use',
        title: 'Use it in music',
        blocks: [
          { p: 'Notice how toggling **Melody only** vs. **+ Chord layer** in Create lets you hear the exact difference a ringing bass voice adds underneath any tune.' },
        ],
        tasks: [
          { label: 'Play: Beginner Folk arpeggio in D', ex: { label: 'Folk arpeggio in D', compose: { style: 'folkfinger', tonic: 'D', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 205, title: 'Use It: Ringing Folk Arpeggio in D' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Check your voice separation',
        intro: 'Make sure every bass note rings through the whole bar.',
        tasks: [
          { label: 'Play the Am arpeggio drill cleanly in time', skill: 'Play', ex: { label: 'Check: Voice Separation in Am', compose: { style: 'classical', tonic: 'A', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 201, title: 'Check: Voice Separation in Am' } } },
        ],
        explain: {
          prompt: 'Why should your left-hand bass finger stay planted while your treble fingers play melody notes?',
          points: ['It keeps the harmonic foundation ringing underneath the melody', 'Prevents thin, choppy gaps between chords'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'rcBTxDUvtDs', title: 'Guitar Fingerpicking for Beginners: First Lesson' },
        books: [],
        blocks: [
          { p: 'Pair this lesson with **Create → Write** set to **Beginner** and toggle **Melody only** vs. **+ Chord layer** to hear voice separation on any progression.' },
        ],
      },
    ],
  },

  {
    id: 'fs1-ballad',
    level: 1,
    n: 3,
    track: 'fingerstyle',
    title: 'Ballad chord melody: singing melody over a beat-1 bass',
    goal: 'Play your first true chord-melody etude: a slow, lyrical melody on top of a warm beat-1 bass pinch.',
    builds: ['Open-chord arpeggios'],
    minutes: 25,
    topics: ['ballad', 'chord-melody', 'pinch'],
    createPractice: { style: 'ballad', tonic: 'G', difficulty: 'beginner', label: 'Generate Ballad Chord Melody in Create' },
    steps: [
      {
        kind: 'why',
        title: 'The easiest doorway into chord melody',
        blocks: [
          { p: 'You don\'t need fast Travis picking to play real solo guitar. A **ballad chord melody** simply pinches the bass root + first melody note together on beat 1, then lets the melody sing freely across beats 2, 3, and 4 while the bass rings.' },
          { p: 'Because ballads breathe slowly (~60–72 BPM), your hands get plenty of time to prepare every chord change cleanly.' },
          { prog: { label: 'Hear a ballad pinch on beat 1 followed by singing melody notes', chords: [[43, 67], [66], [64], [40, 62], [64], [59]], gap: 0.45 } },
        ],
      },
      {
        kind: 'learn',
        title: 'How to execute a clean pinch & let the melody sing',
        blocks: [
          { list: [
            '**The Pinch (p + m or p + a):** Touch both strings first, then squeeze thumb down and finger inward at the exact same instant.',
            '**Space is musical:** In a ballad, half notes and dotted quarters are your best friends—don\'t rush the long notes.',
            '**Melody slightly louder:** Lean just 10% more weight into the top melody note so the listener hears the tune immediately.',
          ] },
          { tip: 'In Create → Write, turn on **Melody only** first to learn the tune by itself, then flip **+ Chord layer** ON to add the beat-1 bass underneath the exact same melody!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: building a 2-bar ballad phrase',
        examples: [
          {
            q: 'Bar 1 is G major and the melody plays B–D–E. How do you turn it into a beginner ballad chord melody?',
            steps: ['Beat 1: Pinch low G (6th string fret 3, thumb p) + open B string (m) together.', 'Beat 2–3: Hold low G down while playing D (B string fret 3) and open high e.', 'Let the low G ring underneath the entire bar!'],
            answer: 'Pinch G+B on beat 1, hold bass, sing D and E above it.',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear melody-only vs. ballad chord melody',
        blocks: [
          { play: { label: '1. Melody only (G–A–B–D)', seq: [67, 69, 71, 74], gap: 0.45 } },
          { prog: { label: '2. Same melody + ballad bass pinch underneath', chords: [[43, 67], [69], [40, 71], [48, 74]], gap: 0.45 } },
        ],
        drills: [
          { label: 'Play: Melody-only warmup in G', ex: { label: 'Ballad melody only', compose: { style: 'ballad', tonic: 'G', difficulty: 'beginner', chordLayer: false, bars: 4, seed: 301, title: 'Lesson 3: Ballad Melody Only in G' } }, minutes: 3 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Flamming the pinch (thumb hits noticeably before the melody finger).', right: 'Rest both p and m/a lightly on their strings for a split second before releasing together.' },
          { wrong: 'Rushing long half-notes because of silence.', right: 'Count "1 – 2 – 3 – 4" aloud and enjoy the guitar sustaining.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Learn the melody first, then add the bass layer.',
        goals: [
          {
            focus: 'Play your first complete Beginner Ballad chord melody',
            tasks: [
              { label: 'Drill 1: Beginner Ballad in G (+ Chord layer)', ex: { label: 'Beginner Ballad in G', compose: { style: 'ballad', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 301, title: 'Lesson 3: Beginner Ballad Etude in G' } }, minutes: 6, goal: '90%+ Wait for me' },
              { label: 'Drill 2: Beginner Ballad in C (+ Chord layer)', ex: { label: 'Beginner Ballad in C', compose: { style: 'ballad', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 302, title: 'Lesson 3: Beginner Ballad Etude in C' } }, minutes: 6, goal: 'Clean run at 80% In time' },
            ],
          },
        ],
        challenge: { label: 'Challenge: Regular Ballad with lush inner chord swells', ex: { label: 'Regular Ballad swells', compose: { style: 'ballad', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 4, seed: 303, title: 'Lesson 3 Challenge: Full Ballad in G' } }, why: 'Adds warm inner chord notes on beat 1 and expressive slides.' },
      },
      {
        kind: 'use',
        title: 'Use it on real songs',
        blocks: [
          { p: 'Any slow song you search in **Create → Song → Tab** can be arranged in **Ballad · Beginner** mode first—giving you an instantly recognizable solo guitar version in minutes.' },
        ],
        tasks: [
          { label: 'Play: 8-bar lyrical Ballad in D', ex: { label: '8-bar Ballad in D', compose: { style: 'ballad', tonic: 'D', difficulty: 'beginner', chordLayer: true, bars: 8, seed: 304, title: 'Use It: 8-Bar Ballad in D' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Level 1 Ballad check',
        intro: 'Play your G ballad smoothly from start to finish.',
        tasks: [
          { label: 'Play the G Ballad chord melody at 90%+', skill: 'Play', ex: { label: 'Check: Beginner Ballad in G', compose: { style: 'ballad', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 301, title: 'Check: Ballad Chord Melody in G' } } },
        ],
        explain: {
          prompt: 'How do you make a ballad chord melody sound full instead of empty?',
          points: ['Clean simultaneous pinch on beat 1', 'Keep the bass ringing across the bar', 'Let long notes breathe and voice the top melody slightly brighter'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: '9JJwbdAT5vU', title: 'Simple Fingerpicking Pattern, Amazing Chords (Marco Cirillo)' },
        books: [],
        blocks: [
          { p: 'See how simple open chord colors + slow space create a deeply emotional sound.' },
        ],
      },
    ],
  },

  {
    id: 'fs1-folk',
    level: 1,
    n: 4,
    track: 'fingerstyle',
    title: 'Folk fingerpicking: rolling patterns, drones & chordal hammer-ons',
    goal: 'Combine rolling open-chord patterns with ringing drone strings and expressive hammer-ons inside chords (Paul Simon / Nick Drake feel).',
    builds: ['Ballad chord melody'],
    minutes: 25,
    topics: ['folk', 'hammer-on', 'drones'],
    createPractice: { style: 'folkfinger', tonic: 'G', difficulty: 'beginner', label: 'Generate Folk Fingerpicking in Create' },
    steps: [
      {
        kind: 'why',
        title: 'The warm, hypnotic folk sound',
        blocks: [
          { p: 'Listen to *The Boxer*, *Pink Moon*, or *Blackbird*—what makes folk fingerpicking so warm is **continuous rolling motion** mixed with **hammer-ons inside open chords** (like hammering 0 → 2 on the D or G string while the rest of the chord rings).' },
          { play: { label: 'Hear a classic folk chordal hammer-on embellishment inside C major', seq: [48, 52, 55, 60, 50, 52, 55, 60], gap: 0.24 } },
        ],
      },
      {
        kind: 'learn',
        title: 'Rolling patterns & inside-the-chord hammer-ons',
        blocks: [
          { list: [
            '**The Folk Roll:** Thumb alternates beats 1 and 3 (root–5th) while `i` and `m` roll steadily on the off-beats (`1 & 2 & 3 & 4 &`).',
            '**Open Drone Strings:** Leave open G, B, or high e ringing across chord changes (C → Fmaj7 → G6) to bind the progression together like glue.',
            '**Chordal Hammer-Ons:** Keep your anchor fingers planted and snap just *one* finger down (e.g., middle finger 0h2 on D string inside C, or index 0h1 on B string inside Am).',
          ] },
          { tip: 'On acoustic guitar, hammer down *fast and squarely* right behind the fret wire so the hammered note matches the volume of a plucked note.' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: dressing up an open C → G change',
        examples: [
          {
            q: 'How do you add folk motion to a static 1-bar C chord without losing the groove?',
            steps: ['Hold your ring finger on A string fret 3 (root C) the entire bar.', 'Lift your middle finger off D string fret 2 on beat 2, pluck open D, and hammer back onto fret 2 (`0h2`) while rolling G and B strings.'],
            answer: 'Anchor the C bass and hammer `0h2` on the D string mid-roll.',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear the drone string binding chords together',
        blocks: [
          { prog: { label: 'C → Fmaj7 → G6 all sharing the ringing open high e / B shimmer', chords: [[48, 55, 64], [41, 57, 64], [43, 59, 64]], gap: 0.55 } },
        ],
        drills: [
          { label: 'Play: Folk hammer-on groove in C', ex: { label: 'Folk groove in C', compose: { style: 'folkfinger', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 401, title: 'Lesson 4: Folk Rolling Pattern in C' } }, minutes: 5 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Lifting the entire chord shape to do a single hammer-on.', right: 'Keep the other two chord fingers glued down so the chord never stops ringing.' },
          { wrong: 'Hammer-on sounds faint or muffled.', right: 'Strike quickly from ~1 cm above the string directly behind the fret wire.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Build a hypnotic, steady folk roll before speeding up.',
        goals: [
          {
            focus: 'Steady rolling folk feel in G and C',
            tasks: [
              { label: 'Drill 1: Beginner Folk fingerpicking in G', ex: { label: 'Folk in G', compose: { style: 'folkfinger', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 402, title: 'Lesson 4: Folk Fingerpicking in G' } }, minutes: 5, goal: '90%+ Wait for me' },
              { label: 'Drill 2: Beginner Folk fingerpicking in C', ex: { label: 'Folk in C', compose: { style: 'folkfinger', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 401, title: 'Lesson 4: Folk Fingerpicking in C' } }, minutes: 5, goal: '85%+ In time' },
            ],
          },
        ],
        challenge: { label: 'Challenge: Regular Folk arrangement with full rolling ripples', ex: { label: 'Regular Folk in G', compose: { style: 'folkfinger', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 8, seed: 403, title: 'Lesson 4 Challenge: Full Folk Piece in G' } }, why: 'Weaves alternating thumb bass and rolling off-beat arpeggios seamlessly.' },
      },
      {
        kind: 'use',
        title: 'Use it in music',
        blocks: [
          { p: 'You\'ve finished **Level 1**! You can now play clean `p-i-m-a` arpeggios, ringing Ballads, and rolling Folk pieces. Next up in Level 2: unlocking true **thumb independence** for Travis picking, Marco Cirillo, and Pop covers.' },
        ],
        tasks: [
          { label: 'Play: Folk Song in D', ex: { label: 'Folk in D', compose: { style: 'folkfinger', tonic: 'D', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 404, title: 'Level 1 Finale: Folk Piece in D' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Level 1 mastery check',
        intro: 'Play cleanly in time with uninterrupted bass sustain.',
        tasks: [
          { label: 'Play Folk in G at 85%+ In time', skill: 'Play', ex: { label: 'Check: Folk in G', compose: { style: 'folkfinger', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 402, title: 'Level 1 Check: Folk in G' } } },
        ],
        explain: {
          prompt: 'What gives folk fingerpicking its warm, hypnotic glue across chord changes?',
          points: ['Continuous rolling off-beat arpeggios', 'Open drone strings ringing across chords', 'Hammer-ons executed while holding the rest of the chord'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'CCy7o76cv60', title: 'Acoustic Hammer-Ons and Pull-Offs Inside Chords' },
        books: [],
        blocks: [
          { p: 'Watch how subtle hammer-ons inside open chords breathe life into simple folk progressions.' },
        ],
      },
    ],
  },
]

export const FS_LEVEL2: CourseLesson[] = [
  {
    id: 'fs2-travis',
    level: 2,
    n: 1,
    track: 'fingerstyle',
    title: 'Travis / Chet Atkins: locking the alternating thumb engine',
    goal: 'Run a rock-solid alternating thumb bass (beats 1–2–3–4) on autopilot while melody notes land smoothly above it.',
    builds: ['Folk fingerpicking'],
    minutes: 30,
    topics: ['travis', 'thumb-independence', 'chet-atkins'],
    createPractice: { style: 'travis', tonic: 'C', difficulty: 'beginner', label: 'Generate Travis Picking Etude in Create' },
    steps: [
      {
        kind: 'why',
        title: 'The engine behind Chet Atkins, Merle Travis & acoustic greats',
        blocks: [
          { p: 'Travis picking is the single biggest turning point for every fingerstyle guitarist. Once your thumb automatically pumps **root – 5th – root – 5th** on beats **1 – 2 – 3 – 4**, you sound like a full rhythm section and lead player at the same time.' },
          { play: { label: 'Hear the steady alternating thumb bass on C (C–G–C–G)', seq: [48, 43, 48, 43, 48, 43, 48, 43], gap: 0.3 } },
        ],
      },
      {
        kind: 'learn',
        title: 'Step 1: Train the thumb until you can talk over it',
        blocks: [
          { list: [
            '**On C major:** Thumb alternates **5th string (fret 3) → 4th string (fret 2) → 5th → 4th** (or 6th-3rd fret for deeper G).',
            '**On G major:** Thumb alternates **6th string (fret 3) → 4th string (open D) → 6th → 4th**.',
            '**On Am / E:** Thumb alternates **5th → 4th** (Am) or **6th → 4th** (Em/E).',
            '**Light palm mute:** Rest the meaty side of your right palm gently right where the strings meet the bridge saddle—this gives the bass a crisp, woody thump while leaving the treble strings ringing bright!',
          ] },
          { tip: 'The secret test: if you can hold a casual conversation while your thumb keeps alternating 1–2–3–4, your thumb is ready for melody on top!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked examples: which two bass strings alternate?',
        examples: [
          {
            q: 'You play an open D chord in Travis picking. Which two strings does your thumb alternate?',
            steps: ['D root is open 4th string (D).', 'The 5th of D is A — which is the open 5th string (or 3rd string fret 2).'],
            answer: '4th string (open D) ↔ 5th string (open A) (or 4th ↔ 3rd fret 2 for tighter sound)',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear thumb alone vs. thumb + melody',
        blocks: [
          { prog: { label: 'Travis thumb + melody pinches in C major', chords: [[48, 64], [52], [48, 60], [52, 62]], gap: 0.3 } },
        ],
        drills: [
          { label: 'Play: Beginner Travis in C', ex: { label: 'Travis in C', compose: { style: 'travis', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 501, title: 'Lesson 5: Travis Picking Engine in C' } }, minutes: 5 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Thumb hesitates whenever a treble finger plucks a melody note.', right: 'Drop speed to 60% in Play ("In time") and treat the thumb as an unstoppable clock.' },
          { wrong: 'Muting the treble strings along with the bass.', right: 'Tilt your right wrist slightly so only the lower edge of the palm kisses strings 6–4.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Start in Wait for me to map every pinch, then lock into In time at 70% speed.',
        goals: [
          {
            focus: 'Steady Travis groove in C and G',
            tasks: [
              { label: 'Drill 1: Beginner Travis / Chet in C', ex: { label: 'Travis in C', compose: { style: 'travis', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 501, title: 'Lesson 5: Travis in C' } }, minutes: 6, goal: '90%+ at 75% speed' },
              { label: 'Drill 2: Beginner Travis / Chet in G', ex: { label: 'Travis in G', compose: { style: 'travis', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 502, title: 'Lesson 5: Travis in G' } }, minutes: 6, goal: '90%+ at 75% speed' },
            ],
          },
        ],
        challenge: { label: 'Challenge: Regular Travis / Chet Atkins with syncopated melody', ex: { label: 'Regular Travis in C', compose: { style: 'travis', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 503, title: 'Lesson 5 Challenge: Chet Atkins Style in C' } }, why: 'Adds off-beat syncopation and fuller inner voices.' },
      },
      {
        kind: 'use',
        title: 'Use it in music',
        blocks: [
          { p: 'Try taking any 4-chord Jam progression (like `C – Am – F – G`), tapping **Arrange in Create →**, and picking **Travis / Chet Atkins** to hear it immediately come alive!' },
        ],
        tasks: [
          { label: 'Play: 8-bar Travis progression in A', ex: { label: '8-bar Travis in A', compose: { style: 'travis', tonic: 'A', difficulty: 'beginner', chordLayer: true, bars: 8, seed: 504, title: 'Use It: 8-Bar Travis in A' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Check your Travis thumb',
        intro: 'Verify the thumb never stumbles across chord changes.',
        tasks: [
          { label: 'Play Travis in G cleanly in time', skill: 'Play', ex: { label: 'Check: Travis in G', compose: { style: 'travis', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 502, title: 'Check: Travis Engine in G' } } },
        ],
        explain: {
          prompt: 'How do you keep your bass punchy while keeping the melody bright in Travis picking?',
          points: ['Alternating root–5th thumb on beats 1–2–3–4', 'Light palm mute near the bridge on bass strings only', 'Unmuted treble fingers ringing freely'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'fNjcSiM4Ckk', title: "A Beginner's Lesson in Travis Fingerpicking (Happy Traum)" },
        books: [],
        blocks: [
          { p: 'Happy Traum breaks down classic Travis picking step by step so your thumb builds true muscle memory.' },
        ],
      },
    ],
  },

  {
    id: 'fs2-syncopation',
    level: 2,
    n: 2,
    track: 'fingerstyle',
    title: 'Pinches vs. off-beat syncopation (melody between thumb beats)',
    goal: 'Place melody notes cleanly on the "&" off-beats between steady thumb beats without breaking the bass pulse.',
    builds: ['Travis / Chet Atkins alternating thumb'],
    minutes: 30,
    topics: ['syncopation', 'thumb-independence', 'rhythm'],
    createPractice: { style: 'travis', tonic: 'G', difficulty: 'regular', label: 'Generate Syncopated Etude in Create' },
    steps: [
      {
        kind: 'why',
        title: 'Why off-beat melody notes make fingerstyle bounce',
        blocks: [
          { p: 'If every melody note only hits *with* your thumb on beats 1, 2, 3, and 4, it sounds like a march. The magic bounce of Chet Atkins, Tommy Emmanuel, and pop fingerstyle happens when a melody note sneaks in on the **"&" (halfway between two thumb hits)**.' },
          { prog: { label: 'Hear on-beat march vs. bouncy off-beat syncopation', chords: [[48, 64], [52], [62], [48], [60], [52]], gap: 0.22 } },
        ],
      },
      {
        kind: 'learn',
        title: 'The 2-movement vocabulary: Pinch vs. Between',
        blocks: [
          { p: 'Every single eighth-note fingerstyle groove in the world is just a sequence of two micro-motions:' },
          { list: [
            '**PINCH (together):** Thumb + melody finger land at the exact same moment on a numbered beat (`1`, `2`, `3`, or `4`).',
            '**BETWEEN (alternating):** Thumb hits the beat, then melody finger hits the `&` right after (`thumb – finger – thumb – finger`).',
          ] },
          { tip: 'Say it out loud while playing slowly: **"TO-geth-er, thumb, fin-ger, thumb, fin-ger"** — your hands will lock onto the syncopation in 5 minutes!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: reading a syncopated bar',
        examples: [
          {
            q: 'Beat 1 has bass + melody together, beat 2 has bass alone, the "&" of 2 has a melody note, beat 3 has bass alone. What is the right-hand sequence?',
            steps: ['Beat 1 → Pinch (p+m)', 'Beat 2 → Thumb alone (p)', '"&" of 2 → Melody finger alone (m)', 'Beat 3 → Thumb alone (p)'],
            answer: 'Pinch (1) → p (2) → m (&) → p (3)',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Feel the bounce on the "&" of 2',
        blocks: [
          { p: 'The "&" of beat 2 (anticipating beat 3) is the single most infectious syncopation in acoustic guitar.' },
        ],
        drills: [
          { label: 'Play: Syncopation drill in G', ex: { label: 'Syncopation in G', compose: { style: 'travis', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 4, seed: 601, title: 'Lesson 6: Pinches & Off-Beat Syncopation' } }, minutes: 5 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Anticipated melody note drags the next thumb beat early.', right: 'Keep the thumb anchored to the metronome click—let the melody float *around* the thumb.' },
          { wrong: 'Trying to read syncopation at 100% tempo immediately.', right: 'Drop Play speed to 60% and use the Rhythm counts toggle so you see every "&" clearly.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Turn on Play\'s Rhythm counts to see every beat & off-beat aligned.',
        goals: [
          {
            focus: 'Nail the pinch-vs-between coordination',
            tasks: [
              { label: 'Drill 1: Syncopated Travis in G (Regular)', ex: { label: 'Syncopated Travis G', compose: { style: 'travis', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 4, seed: 601, title: 'Lesson 6: Syncopation Drill in G' } }, minutes: 6, goal: '85%+ at 70% speed' },
              { label: 'Drill 2: Syncopated Pop groove in C', ex: { label: 'Syncopated Pop C', compose: { style: 'popfinger', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 602, title: 'Lesson 6: Off-Beat Pop Groove in C' } }, minutes: 6, goal: '85%+ at 75% speed' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 8-bar syncopated Chet Atkins groove', ex: { label: '8-bar syncopated Travis', compose: { style: 'travis', tonic: 'A', difficulty: 'regular', chordLayer: true, bars: 8, seed: 603, title: 'Lesson 6 Challenge: Syncopated 8-Bar in A' } }, why: 'Tests unbroken thumb independence across 8 bars.' },
      },
      {
        kind: 'use',
        title: 'Use it in music',
        blocks: [
          { p: 'Real vocal melodies are full of off-beat phrases. Mastering this lesson is what makes **Create → Song → Tab** in **Regular** mode feel effortless.' },
        ],
        tasks: [
          { label: 'Play: Syncopated Ballad in D', ex: { label: 'Syncopated Ballad D', compose: { style: 'ballad', tonic: 'D', difficulty: 'regular', chordLayer: true, bars: 4, seed: 604, title: 'Use It: Expressive Syncopation in D' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Syncopation check',
        intro: 'Verify steady bass + crisp off-beat melody.',
        tasks: [
          { label: 'Play Syncopated Travis in G at 75%+ speed', skill: 'Play', ex: { label: 'Check: Syncopation G', compose: { style: 'travis', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 4, seed: 601, title: 'Check: Syncopation in G' } } },
        ],
        explain: {
          prompt: 'What are the only two right-hand relationships between thumb and melody in an eighth-note groove?',
          points: ['Pinch (simultaneously on a beat)', 'Between (melody lands cleanly on the "&" off-beat while thumb keeps steady time)'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'WZtC7xWnF5U', title: 'Developing Thumb Independence on Guitar' },
        books: [],
        blocks: [
          { p: 'Watch these targeted thumb-independence drills—5 minutes a day unlocks every advanced style in Levels 3 and 4.' },
        ],
      },
    ],
  },

  {
    id: 'fs2-cirillo',
    level: 2,
    n: 3,
    track: 'fingerstyle',
    title: 'Marco Cirillo melodic style: cascading add9/sus2 & harmonics',
    goal: 'Create shimmering, harp-like melodic fingerstyle using open add9/sus2 colors, cascading inner ripples, and 12th-fret natural harmonics.',
    builds: ['Pinches & off-beat syncopation'],
    minutes: 30,
    topics: ['marco-cirillo', 'harmonics', 'add9', 'melodic-fingerstyle'],
    createPractice: { style: 'fingerstyle', tonic: 'G', difficulty: 'regular', label: 'Generate Marco Cirillo Etude in Create' },
    steps: [
      {
        kind: 'why',
        title: 'What gives Marco Cirillo that breathtaking acoustic shimmer?',
        blocks: [
          { p: 'Marco Cirillo\'s signature sound doesn\'t come from shredding—it comes from **chord color, resonance, and touch**. Swapping plain triads for **Cadd9, Em7, Gsus2, and Dsus4** lets open strings chime like a harp around a lyrical melody, finished with bell-like **natural harmonics**.' },
          { prog: { label: 'Hear the Cirillo sound: G – Cadd9 – Em7 – Dsus4 cascading shimmer', chords: [[43, 55, 62, 67], [48, 55, 62, 64], [40, 55, 62, 67], [50, 57, 62, 67]], gap: 0.55 } },
        ],
      },
      {
        kind: 'learn',
        title: 'The 4 ingredients of Marco Cirillo melodic fingerstyle',
        blocks: [
          { list: [
            '**1. Anchor fingers on B & e (3rd fret):** In key of G, park your ring finger on B fret 3 (D) and pinky on e fret 3 (G) while your index & middle shift bass notes—instant Cadd9, G, Em7, and Dsus4!',
            '**2. Cascading off-beat inner ripples:** Fill empty beats between melody notes with quiet open G and B strings so the music flows like water.',
            '**3. Open-string pull-offs & hammer-ons:** Snap to open strings (`3p0`, `2h3`, `0h2`) for liquid legato phrasing.',
            '**4. 12th-fret & 7th-fret natural harmonics:** Touch a fingertip *directly over the 12th fret wire* without pressing down, pluck crisply, and lift right away for a bell chime ending.',
          ] },
          { tip: 'Use a capo (e.g. Capo 2 or Capo 4) with these exact G-family shapes—Create\'s Capo Auto-Optimizer does this for you automatically!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: 12th-fret natural harmonic',
        examples: [
          {
            q: 'The tab shows `12` with `harm` on the high e string. Where exactly does your left finger touch?',
            steps: ['Do NOT press in the middle of the 12th fret space.', 'Rest your finger feather-lightly directly *above the metal 12th fret wire*.', 'Pluck firmly near the bridge with ring finger (a) and lift your left finger just after plucking so the bell rings out.'],
            answer: 'Feather-light touch directly over the 12th fret wire, pluck crisply, then lift.',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear plain triads vs. lush add9/sus2 Cirillo voicings',
        blocks: [
          { prog: { label: 'Plain G – C – Em – D', chords: [[43, 59, 62], [48, 60, 64], [40, 59, 64], [50, 57, 62]], gap: 0.45 } },
          { prog: { label: 'Lush Cirillo G – Cadd9 – Em7 – Dsus4', chords: [[43, 59, 62, 67], [48, 55, 62, 64], [40, 55, 62, 67], [50, 57, 62, 67]], gap: 0.45 } },
        ],
        drills: [
          { label: 'Play: Beginner Cirillo melodic shimmer in G', ex: { label: 'Beginner Cirillo G', compose: { style: 'fingerstyle', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 701, title: 'Lesson 7: Marco Cirillo Shimmer (Beginner)' } }, minutes: 5 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Pressing the string down to the wood on harmonics (produces a dull normal note).', right: 'Touch the string feather-lightly right over the metal fret wire—zero pressure.' },
          { wrong: 'Playing inner ripple notes as loud as the melody.', right: 'Keep inner off-beat arpeggio notes whisper-soft so the melody floats clearly on top.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Slow down and let every single string bloom into the next.',
        goals: [
          {
            focus: 'Cascading open shapes + bell harmonics',
            tasks: [
              { label: 'Drill 1: Beginner Marco Cirillo etude in G', ex: { label: 'Beginner Cirillo G', compose: { style: 'fingerstyle', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 701, title: 'Lesson 7: Marco Cirillo Etude (Beginner)' } }, minutes: 6, goal: '90%+ Wait for me' },
              { label: 'Drill 2: Regular Marco Cirillo with harmonics in G', ex: { label: 'Regular Cirillo G', compose: { style: 'fingerstyle', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 4, seed: 702, title: 'Lesson 7: Marco Cirillo Cascade & Harmonics' } }, minutes: 6, goal: 'Smooth at 80% In time' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 8-bar Marco Cirillo concert piece in D', ex: { label: '8-bar Cirillo D', compose: { style: 'fingerstyle', tonic: 'D', difficulty: 'regular', chordLayer: true, bars: 8, seed: 703, title: 'Lesson 7 Challenge: 8-Bar Cirillo Piece in D' } }, why: 'Full cascading ripples, hammer-ons, and harmonic chime finish.' },
      },
      {
        kind: 'use',
        title: 'Use it in music',
        blocks: [
          { p: 'Open **Create → Song → Tab**, search any acoustic ballad on YouTube, and choose **Melodic fingerstyle (Marco Cirillo)** to hear it re-imagined with shimmering open strings!' },
        ],
        tasks: [
          { label: 'Play: Melodic fingerstyle in Em', ex: { label: 'Cirillo in Em', compose: { style: 'fingerstyle', tonic: 'E', difficulty: 'regular', chordLayer: true, bars: 4, seed: 704, title: 'Use It: Cirillo Progression in Em' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Marco Cirillo style check',
        intro: 'Play cleanly with quiet inner ripples and clear harmonics.',
        tasks: [
          { label: 'Play the Regular Cirillo cascade drill', skill: 'Play', ex: { label: 'Check: Cirillo Cascade', compose: { style: 'fingerstyle', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 4, seed: 702, title: 'Check: Marco Cirillo Cascade' } } },
        ],
        explain: {
          prompt: 'Name three things that give Marco Cirillo\'s fingerstyle its harp-like shimmer.',
          points: ['Open add9/sus2 voicings with ringing anchor strings', 'Soft cascading inner off-beat arpeggios', '12th/7th-fret natural harmonics'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: '4SeYqzRaFQE', title: 'A Beautiful Melodic Fingerstyle Progression (Marco Cirillo)' },
        books: [],
        blocks: [
          { p: 'Watch Marco play this lush melodic progression, then generate fresh variations in **Create → Write**.' },
        ],
      },
    ],
  },

  {
    id: 'fs2-pop',
    level: 2,
    n: 4,
    track: 'fingerstyle',
    title: 'Pop fingerstyle covers: vocal hooks on top strings',
    goal: 'Arrange modern pop vocal hooks on the top two strings over clean open chords and a steady groove (Sungha Jung style).',
    builds: ['Marco Cirillo melodic style'],
    minutes: 25,
    topics: ['pop-fingerstyle', 'song-covers', 'capo'],
    createPractice: { style: 'popfinger', tonic: 'C', difficulty: 'beginner', label: 'Generate Pop Fingerstyle Cover in Create' },
    steps: [
      {
        kind: 'why',
        title: 'How YouTube fingerstyle arrangers make any pop song recognizable in 2 seconds',
        blocks: [
          { p: 'Modern pop fingerstyle (Sungha Jung, Eddie van der Meer) is all about **clarity and groove**: keep the vocal melody unmistakably clear on the B and high e strings, anchor beats 1 and 3 with solid bass notes, and use a **capo** so every chord sits in easy open C or G shapes.' },
          { prog: { label: 'Hear a classic I–V–vi–IV pop fingerstyle hook', chords: [[48, 64], [43, 62], [45, 60], [41, 60]], gap: 0.4 } },
        ],
      },
      {
        kind: 'learn',
        title: 'The 3-step Pop Cover blueprint',
        blocks: [
          { list: [
            '**1. Capo into C or G shapes:** If the pop song is in E♭, put **Capo 3 and play C shapes** (or Capo 8 / G). Open chords leave fingers free to grab vocal melody notes!',
            '**2. Melody owns strings 1 & 2:** Keep the vocal tune on the high e and B strings so it never gets buried inside muddy mid-range chord notes.',
            '**3. Repeat the hook rhythm faithfully:** Pop listeners recognize a song by its *rhythm* even more than its chords—keep chorus syncopations crisp and repeating.',
          ] },
          { tip: 'In **Create → Song → Tab**, search any pop song on YouTube—KGuitar automatically computes the best open-key capo and lets you switch Beginner ↔ Regular!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: picking the right capo for a pop song',
        examples: [
          {
            q: 'A pop song is in B♭ major (B♭ – F – Gm – E♭). Why is Capo 3 (playing G shapes) way easier than no capo?',
            steps: ['Without a capo, B♭ and E♭ require full barre chords, locking all 4 fingers.', 'With Capo 3: B♭ becomes open G, F becomes D, Gm becomes Em, E♭ becomes C!'],
            answer: 'Capo 3 turns B♭–F–Gm–E♭ into effortless open G–D–Em–C shapes.',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear Beginner vs. Regular pop fingerstyle',
        blocks: [
          { p: 'Beginner mode keeps bass on 1 & 3 with clean open chords; Regular mode adds syncopated inner harmonies and melodic slides.' },
        ],
        drills: [
          { label: 'Play: Beginner Pop fingerstyle in C', ex: { label: 'Beginner Pop C', compose: { style: 'popfinger', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 801, title: 'Lesson 8: Pop Fingerstyle Cover (Beginner)' } }, minutes: 5 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Forcing full barre chords for a pop song in a flat key.', right: 'Always check for a Capo that converts the key into C, G, D, A, or E shapes.' },
          { wrong: 'Over-stuffing chords so the vocal melody gets lost.', right: 'Bass + melody + just 1 inner chord note on beat 1 is often cleaner than 4-note chords everywhere.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Lock in the groove so someone listening could sing along.',
        goals: [
          {
            focus: 'Clean vocal hook clarity in Beginner & Regular',
            tasks: [
              { label: 'Drill 1: Beginner Pop cover in G', ex: { label: 'Beginner Pop G', compose: { style: 'popfinger', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 802, title: 'Lesson 8: Pop Cover Hook in G' } }, minutes: 5, goal: '90%+ In time' },
              { label: 'Drill 2: Regular Pop cover in C', ex: { label: 'Regular Pop C', compose: { style: 'popfinger', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 803, title: 'Lesson 8: Regular Pop Fingerstyle in C' } }, minutes: 6, goal: '85%+ In time' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 8-bar Verse→Chorus Pop arrangement', ex: { label: '8-bar Pop cover', compose: { style: 'popfinger', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 8, seed: 804, title: 'Lesson 8 Challenge: 8-Bar Pop Arrangement' } }, why: 'Lifts the melody higher in the second half just like a real pop chorus.' },
      },
      {
        kind: 'use',
        title: 'Use it on a YouTube song right now',
        blocks: [
          { p: 'You\'ve finished **Level 2**! Try opening **Create → Song → Tab**, searching your favorite pop song on YouTube, and arranging the chorus in **Pop fingerstyle**.' },
        ],
        tasks: [
          { label: 'Play: Pop hook in D', ex: { label: 'Pop in D', compose: { style: 'popfinger', tonic: 'D', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 805, title: 'Level 2 Finale: Pop Hook in D' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Level 2 mastery check',
        intro: 'Verify clean vocal hook clarity and steady groove.',
        tasks: [
          { label: 'Play Regular Pop fingerstyle in C at 85%+', skill: 'Play', ex: { label: 'Check: Regular Pop C', compose: { style: 'popfinger', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 803, title: 'Level 2 Check: Pop Fingerstyle' } } },
        ],
        explain: {
          prompt: 'Why is a capo the best friend of a pop fingerstyle arranger?',
          points: ['Converts hard flat/sharp keys into open C, G, D, A, or E shapes', 'Frees up left-hand fingers to grab vocal melody notes on the top two strings'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'rJSA0T848ns', title: 'How Pop Progressions & Melodies Fit Together' },
        books: [],
        blocks: [
          { p: 'Next in Level 3: **dynamics**, **Celtic in standard tuning**, **Tommy Emmanuel Boom-Chuck**, and **movable CAGED shapes**!' },
        ],
      },
    ],
  },
]
