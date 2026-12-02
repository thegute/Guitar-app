// Fingerstyle Mastery Course — Levels 3 & 4 (Intermediate -> Advanced)
// Covers dynamics/voicing balance, Celtic in standard tuning, Boom-Chuck (Tommy Emmanuel),
// movable CAGED chord-melody shapes, Jazz Chord Melody (shells -> drop-2 + walking bass),
// Boom-Chuck virtuoso polish, and Arranging Any Song By Ear.
import type { CourseLesson } from './types'

export const FS_LEVEL3: CourseLesson[] = [
  {
    id: 'fs3-dynamics',
    level: 3,
    n: 1,
    track: 'fingerstyle',
    title: 'Bringing out the melody: right-hand dynamics & voicing balance',
    goal: 'Make the top melody note sing clearly above the bass and inner harmony notes—even when plucking three strings at once.',
    builds: ['Pop fingerstyle covers'],
    minutes: 25,
    topics: ['dynamics', 'voicing', 'tone'],
    createPractice: { style: 'ballad', tonic: 'C', difficulty: 'regular', label: 'Generate Voicing Balance Etude in Create' },
    steps: [
      {
        kind: 'why',
        title: 'The difference between "correct notes" and "pro sound"',
        blocks: [
          { p: 'Two guitarists can play the *exact same tab* and one sounds mechanical while the other gives you goosebumps. The secret is **melody voicing**: your ear needs the top melody note to be **~25% louder and brighter** than the accompanying inner chord notes.' },
          { prog: { label: 'Listen to the top voice floating gently over warm inner harmony', chords: [[48, 55, 64], [45, 55, 67], [41, 57, 65], [43, 59, 62]], gap: 0.55 } },
        ],
      },
      {
        kind: 'learn',
        title: 'Three physical ways to make the melody pop',
        blocks: [
          { list: [
            '**1. Lean weight into the melody finger:** On a 3-note pinch (`p + i + a`), consciously pull slightly deeper with `a` while letting `i` brush lightly.',
            '**2. Rest stroke (apoyando) on key melody peaks:** On a climax melody note, follow through so your fingertip comes to rest gently on the neighboring string—instant fat, singing tone!',
            '**3. Tone color placement:** Moving your right hand 3 cm toward the bridge makes the melody bright and bell-like; moving over the soundhole makes inner chords warm and mellow.',
          ] },
          { tip: 'Practice tip: play a chord-melody bar once **whisper-quiet on everything except the melody**, exaggerating the balance 10x. When you relax back to normal, your fingers remember the balance!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: balancing a 3-note pinch',
        examples: [
          {
            q: 'You pinch low C (thumb p), G string open (i), and high e fret 3 (a). Which finger carries the spotlight?',
            steps: ['High e fret 3 (G4) is the top melody voice → ring finger (a) plays loudest & clearest.', 'Low C (p) plays warm & medium-solid to hold the floor.', 'Open G string (i) is inner filler → keep it the quietest of the three.'],
            answer: 'Loudest: a (melody) > Medium: p (bass) > Softest: i (inner harmony)',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Train your ear to separate 3 voices',
        blocks: [
          { p: 'Use **Create → Write** with **A/B Compare** (Melody only vs. + Chord layer): hum the melody aloud while the full chord layer plays so your ear locks onto the top line.' },
        ],
        drills: [
          { label: 'Play: Expressive Regular Ballad in C', ex: { label: 'Dynamics Ballad C', compose: { style: 'ballad', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 901, title: 'Lesson 9: Voicing & Dynamics in C' } }, minutes: 5 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Plucking every string in a pinch with identical stiffness.', right: 'Imagine painting the melody in bold ink and the inner notes in soft watercolor.' },
          { wrong: 'Playing every bar at the exact same medium volume.', right: 'Swell slightly as the melody climbs toward bar 3, then taper gently into bar 4.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Record yourself in Play and listen back—can you clearly hum the top melody on the recording?',
        goals: [
          {
            focus: 'Clear top-voice projection on multi-note chords',
            tasks: [
              { label: 'Drill 1: Regular Ballad dynamics in C', ex: { label: 'Ballad dynamics C', compose: { style: 'ballad', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 901, title: 'Lesson 9: Melody Projection in C' } }, minutes: 6, goal: 'Clear top voice on every pinch' },
              { label: 'Drill 2: Regular Cirillo melody over ripples in G', ex: { label: 'Cirillo balance G', compose: { style: 'fingerstyle', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 4, seed: 902, title: 'Lesson 9: Cirillo Melody Balance in G' } }, minutes: 6, goal: 'Whisper-soft ripples under clear melody' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 8-bar dynamic arc (soft verse → bold chorus)', ex: { label: '8-bar dynamic arc', compose: { style: 'ballad', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 8, seed: 903, title: 'Lesson 9 Challenge: 8-Bar Dynamic Arc' } }, why: 'Builds musical phrasing across an entire section.' },
      },
      {
        kind: 'use',
        title: 'Use it everywhere',
        blocks: [
          { p: 'From now on, treat *every* chord-melody piece in KGuitar as a three-piece band where you are the mixing engineer on your own right hand.' },
        ],
        tasks: [
          { label: 'Play: Folk melody projection in D', ex: { label: 'Folk dynamics D', compose: { style: 'folkfinger', tonic: 'D', difficulty: 'regular', chordLayer: true, bars: 4, seed: 904, title: 'Use It: Folk Melody Balance in D' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Voicing balance check',
        intro: 'Record a take in Play and confirm the top voice sings clearly.',
        tasks: [
          { label: 'Play Ballad in C with clear melody dynamics', skill: 'Play', ex: { label: 'Check: Voicing C', compose: { style: 'ballad', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 901, title: 'Check: Voicing Balance' } } },
        ],
        explain: {
          prompt: 'When you pluck a 3-note chord (bass + inner + melody), which voice should be loudest and which should be softest?',
          points: ['Top melody voice = loudest & clearest', 'Bass root = warm and solid', 'Inner chord filler = softest'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'qpR6mzN45kk', title: 'Control, Dynamics & Timing with a Metronome' },
        books: [],
        blocks: [
          { p: 'Consistent timing + dynamic contrast is what separates good practice from performance-ready guitar.' },
        ],
      },
    ],
  },

  {
    id: 'fs3-celtic',
    level: 3,
    n: 2,
    track: 'fingerstyle',
    title: 'Celtic fingerstyle in standard tuning: drones & grace ornaments',
    goal: 'Capture the haunting sound of Irish & Scottish guitar in standard tuning using Dorian/Mixolydian modes, open E/A/D bass drones, and crisp legato ornaments.',
    builds: ['Right-hand dynamics & voicing balance'],
    minutes: 30,
    topics: ['celtic', 'drones', 'ornaments', 'dorian'],
    createPractice: { style: 'celtic', tonic: 'E', difficulty: 'regular', label: 'Generate Celtic Standard-Tuning Air in Create' },
    steps: [
      {
        kind: 'why',
        title: 'You don\'t have to retune to DADGAD to sound unmistakably Celtic',
        blocks: [
          { p: 'Many guitarists think Celtic guitar requires retuning to DADGAD. In standard tuning, the keys of **Em, Am, D, and G** already give you massive ringing open bass drones (low E, A, D) and shimmering fifths/fourths—leaving your guitar ready to jump straight back to any other style.' },
          { prog: { label: 'Hear Celtic open E drone + Dorian modal melody', chords: [[40, 59, 64], [40, 62], [40, 64], [40, 66], [40, 64], [40, 62], [40, 59]], gap: 0.34 } },
        ],
      },
      {
        kind: 'learn',
        title: 'The 3 Celtic signatures in standard tuning',
        blocks: [
          { list: [
            '**1. Open Bass Drones (E, A, D):** Let the open 6th (Em), 5th (Am/A), or 4th (Dm/D) string ring underneath modal shifts (`Em – D – C – Em` or `Am – G – F – Am`).',
            '**2. Open 5ths & Sus2 chords (no 3rd!):** Celtic harmony loves ambiguous power-fifths and `sus2` shapes (`D5`, `Asus2`, `Em9`) that sound ancient like bagpipes or a Celtic harp.',
            '**3. Crisp Ornaments (cuts & triplets):** Decorate melody notes with lightning-fast hammer-on/pull-off flicks (`0h2p0`, `2h3p2`) right before or on the beat.',
          ] },
          { tip: 'Try a **Capo 2** in Em shapes (sounding F#m) or **Capo 5** in Am shapes (sounding Dm)—the brighter tension makes Celtic ornaments sparkle!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: playing a Celtic hammer-pull triplet ("cut")',
        examples: [
          {
            q: 'You see `2h3p2` on the high e string over an open E bass drone. How do you make it sound authentic?',
            steps: ['Pluck fret 2 cleanly once with ring finger (a) while open low E rings.', 'Snap finger 3 down onto fret 3 immediately and flick slightly sideways off to fret 2—all three notes come from ONE right-hand pluck!'],
            answer: 'One pluck, fast hammer to 3, crisp sideways pull-off back to 2 while open bass drones.',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear plain minor vs. Celtic Dorian with open drones',
        blocks: [
          { play: { label: 'E Dorian scale flavor (note the bright C# on the 6th degree!)', seq: [64, 66, 67, 69, 71, 73, 74, 76], gap: 0.28 } },
        ],
        drills: [
          { label: 'Play: Beginner Celtic air in Em (standard tuning)', ex: { label: 'Beginner Celtic Em', compose: { style: 'celtic', tonic: 'E', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 1001, title: 'Lesson 10: Celtic Slow Air in Em' } }, minutes: 5 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Pulling straight UP off the string during an ornament (makes a weak note).', right: 'Flick slightly downward across the string like a tiny left-hand pluck.' },
          { wrong: 'Accidentally damping the open drone string with your fretting palm.', right: 'Arch your left hand cleanly so the open low E, A, or D rings uninterrupted.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Start with slow lyrical airs before speeding into lively ornaments.',
        goals: [
          {
            focus: 'Ringing open drones + crisp ornaments in standard tuning',
            tasks: [
              { label: 'Drill 1: Beginner Celtic Air in Em', ex: { label: 'Beginner Celtic Em', compose: { style: 'celtic', tonic: 'E', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 1001, title: 'Lesson 10: Celtic Air in Em (Beginner)' } }, minutes: 5, goal: '90%+ Wait for me' },
              { label: 'Drill 2: Regular Celtic with ornaments & 5th drones in Em', ex: { label: 'Regular Celtic Em', compose: { style: 'celtic', tonic: 'E', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1002, title: 'Lesson 10: Celtic Ornaments in Em' } }, minutes: 6, goal: 'Clean ornaments at 80% In time' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 8-bar Celtic Reel/Air in Am (standard tuning)', ex: { label: '8-bar Celtic Am', compose: { style: 'celtic', tonic: 'A', difficulty: 'regular', chordLayer: true, bars: 8, seed: 1003, title: 'Lesson 10 Challenge: 8-Bar Celtic Piece in Am' } }, why: 'Blends ringing A/E drones with triplet grace ornaments.' },
      },
      {
        kind: 'use',
        title: 'Use it in music',
        blocks: [
          { p: 'Try taking *any* folk or pop song in **Create → My Creations**, tapping **Remix style**, and switching to **Celtic (standard tuning)** to hear it transformed into an Irish air!' },
        ],
        tasks: [
          { label: 'Play: Celtic Mixolydian tune in D', ex: { label: 'Celtic in D', compose: { style: 'celtic', tonic: 'D', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1004, title: 'Use It: Celtic Mixolydian in D' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Celtic standard-tuning check',
        intro: 'Verify unbroken drone sustain and crisp hammer-on/pull-off flicks.',
        tasks: [
          { label: 'Play Regular Celtic in Em cleanly', skill: 'Play', ex: { label: 'Check: Celtic Em', compose: { style: 'celtic', tonic: 'E', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1002, title: 'Check: Celtic in Standard Tuning' } } },
        ],
        explain: {
          prompt: 'How do you get an authentic Celtic sound without retuning out of standard tuning?',
          points: ['Use open E, A, or D bass drones', 'Favor modal Dorian/Mixolydian harmonies & open 5th/sus2 shapes', 'Decorate melodies with fast hammer-on/pull-off grace ornaments'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'To7vDfgzSJE', title: 'Crisp Hammer-Ons and Pull-Offs for Acoustic Guitar' },
        books: [],
        blocks: [
          { p: 'Clean left-hand legato is the heart of Tony McManus and John Renbourn\'s Celtic phrasing.' },
        ],
      },
    ],
  },

  {
    id: 'fs3-boomchuck',
    level: 3,
    n: 3,
    track: 'fingerstyle',
    title: 'Boom-Chuck grooves (Tommy Emmanuel): palm-muted thumb & walking bass',
    goal: 'Drive an infectious Tommy Emmanuel boom-chuck groove: punchy palm-muted alternating bass, crisp backbeat chucks on 2 & 4, and walking bass transitions into the next chord.',
    builds: ['Travis / Chet Atkins alternating thumb', 'Pinches & off-beat syncopation'],
    minutes: 35,
    topics: ['boom-chuck', 'tommy-emmanuel', 'walking-bass', 'palm-mute'],
    createPractice: { style: 'emmanuel', tonic: 'E', difficulty: 'regular', label: 'Generate Boom-Chuck Groove in Create' },
    steps: [
      {
        kind: 'why',
        title: 'Why Tommy Emmanuel sounds like an entire band by himself',
        blocks: [
          { p: 'When Tommy Emmanuel plays *Windy & Warm*, *Freight Train*, or *Guitar Boogie*, your foot starts tapping in half a second. The secret is his **Boom-Chuck engine**:' },
          { list: [
            '**BOOM (beats 1 & 3):** Deep, palm-muted root bass note driven by the thumb.',
            '**CHUCK (beats 2 & 4):** Crisp alternating 5th bass + snapped inner chord note acting like a snare drum backbeat!',
            '**WALK (beat 4 into bar 2):** A chromatic or scale bass step leading irresistibly into the next chord\'s root.',
          ] },
          { prog: { label: 'Hear the Boom-Chuck pulse (E6 → C#7 → F#7 → B7 feel)', chords: [[40, 64], [47, 56], [40, 67], [44, 56], [45, 64]], gap: 0.28 } },
        ],
      },
      {
        kind: 'learn',
        title: 'Building the Boom-Chuck pocket & beat-4 bass walk',
        blocks: [
          { p: 'Unlike delicate classical guitar, Boom-Chuck wants **attitude, pocket, and percussive palm muting** on the bass strings:' },
          { list: [
            '**Right-hand mute zone:** Rest the heel of your palm lightly on the bridge saddle over strings 6–5–4. Listen for a warm upright-bass "thump" (too far forward = dead click; too far back = muddy ring).',
            '**Accent beats 2 & 4:** Imagine a drummer hitting the snare on 2 and 4—make beats 2 and 4 snap crisply!',
            '**Walking beat 4:** Moving from G to C? On beat 4 play A or B in the bass walking smoothly up to C. Moving from E to A? Walk F# → G# → A!',
          ] },
          { tip: 'Notice the `pm` marks on the bass notes in Create\'s **Boom-Chuck (Tommy Emmanuel)** style—those mark exactly where your right palm mutes the thumb bass while the top melody rings out bright!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: connecting G → C with a Boom-Chuck walk',
        examples: [
          {
            q: 'Bar 1 is G major and Bar 2 is C major. How does a Tommy Emmanuel bass line walk into C on beat 4?',
            steps: ['Beat 1 (Boom): low G (6th string fret 3, pm)', 'Beat 2 (Chuck): open D (4th string, pm) + short B/G inner snap', 'Beat 3 (Boom): low G (6th string fret 3, pm)', 'Beat 4 (Walk): B (5th string fret 2) walking a half-step straight into C (5th string fret 3) on beat 1 of Bar 2!'],
            answer: 'G (1) – D+chuck (2) – G (3) – B walk (4) → lands on C (Bar 2, beat 1)!',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Feel the boom-chuck backbeat pocket',
        blocks: [
          { p: 'Play the Beginner Boom-Chuck drill first to lock the thumb pulse, then switch to Regular to add the beat-4 walking bass and crisp 2 & 4 chucks.' },
        ],
        drills: [
          { label: 'Play: Beginner Boom-Chuck in E', ex: { label: 'Beginner Boom-Chuck E', compose: { style: 'emmanuel', tonic: 'E', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 1101, title: 'Lesson 11: Boom-Chuck Foundation in E' } }, minutes: 5 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Playing Boom-Chuck too stiff and straight with zero swing.', right: 'Add a tiny bit of bounce (just a hint of swing) and lean into beats 2 & 4 like a snare drum.' },
          { wrong: 'Palm mute creeps up onto the G, B, and high e strings, killing the melody.', right: 'Angle your wrist slightly outward so the bass thumps tight while the melody rings bell-clear.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Start at 70% speed in Play until the boom-chuck pocket feels effortless, then nudge up to 100%!',
        goals: [
          {
            focus: 'Lock the Boom-Chuck thumb + walking bass transitions',
            tasks: [
              { label: 'Drill 1: Beginner Boom-Chuck in E', ex: { label: 'Beginner Boom-Chuck E', compose: { style: 'emmanuel', tonic: 'E', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 1101, title: 'Lesson 11: Boom-Chuck Foundation in E' } }, minutes: 6, goal: '90%+ at 80% speed' },
              { label: 'Drill 2: Regular Boom-Chuck (Tommy Emmanuel) in A', ex: { label: 'Regular Boom-Chuck A', compose: { style: 'emmanuel', tonic: 'A', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1102, title: 'Lesson 11: Tommy Emmanuel Boom-Chuck in A' } }, minutes: 7, goal: 'Clean walking bass at 75%+ speed' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 8-bar full-speed Boom-Chuck ragtime progression in E', ex: { label: '8-bar Boom-Chuck E', compose: { style: 'emmanuel', tonic: 'E', difficulty: 'regular', chordLayer: true, bars: 8, seed: 1103, title: 'Lesson 11 Challenge: 8-Bar Boom-Chuck in E' } }, why: 'Full walking bass, syncopated 6th double-stops, and harmonic turnaround.' },
      },
      {
        kind: 'use',
        title: 'Use it on classic songs',
        blocks: [
          { p: 'Boom-Chuck turns *any* blues, country, or upbeat pop song into a showstopper. Try **Create → Write** with **Boom-Chuck (Tommy Emmanuel)** in E, A, or G!' },
        ],
        tasks: [
          { label: 'Play: Boom-Chuck groove in G', ex: { label: 'Boom-Chuck G', compose: { style: 'emmanuel', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1104, title: 'Use It: Boom-Chuck Groove in G' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Boom-Chuck groove check',
        intro: 'Verify crisp palm-muted thumb + ringing melody + beat-4 bass walk.',
        tasks: [
          { label: 'Play Regular Boom-Chuck in A cleanly in time', skill: 'Play', ex: { label: 'Check: Boom-Chuck A', compose: { style: 'emmanuel', tonic: 'A', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1102, title: 'Check: Boom-Chuck Groove' } } },
        ],
        explain: {
          prompt: 'What happens on beats 1, 2, 3, and 4 of a Tommy Emmanuel Boom-Chuck bar?',
          points: ['Beats 1 & 3 = palm-muted root bass (Boom)', 'Beats 2 & 4 = alternating 5th + snappy inner chord accent (Chuck)', 'Beat 4 often walks chromatically or stepwise into the next chord root'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'O9_HLJ7NYBI', title: 'Bass Walks Connecting Acoustic Chords' },
        books: [],
        blocks: [
          { p: 'You\'ll take Boom-Chuck all the way to virtuoso cascade harmonics and turnarounds in Level 4!' },
        ],
      },
    ],
  },

  {
    id: 'fs3-caged',
    level: 3,
    n: 4,
    track: 'fingerstyle',
    title: 'Movable CAGED chord-melody shapes up the neck',
    goal: 'Carry a melody past fret 5 smoothly by grabbing compact 3- and 4-string CAGED chord shapes directly beneath high melody notes.',
    builds: ['Boom-Chuck grooves (Tommy Emmanuel)'],
    minutes: 30,
    topics: ['caged', 'chord-melody', 'fretboard'],
    createPractice: { style: 'fingerstyle', tonic: 'D', difficulty: 'regular', label: 'Generate Up-the-Neck Etude in Create' },
    steps: [
      {
        kind: 'why',
        title: 'Breaking free from frets 0–4',
        blocks: [
          { p: 'When a chorus soars up to fret 7, 9, or 12, you can\'t stay in open position anymore. **CAGED partial shapes** let you grab the bass + 1 or 2 chord tones right under *any* high melody note without contorting your hand into giant 6-string barres.' },
          { prog: { label: 'Hear G major climbing cleanly up the neck (open → fret 5 → fret 7 → fret 10)', chords: [[43, 59, 67], [50, 59, 71], [55, 62, 74], [55, 67, 79]], gap: 0.48 } },
        ],
      },
      {
        kind: 'learn',
        title: 'The 3 most useful chord-melody shapes up the neck',
        blocks: [
          { list: [
            '**D-shape triad on strings 3–2–1:** Slide an open D chord up! Fret 7 = G major, fret 9 = A major, fret 12 = C major—leaves your open low E/A/D strings available as ringing bass drones!',
            '**Compact E-shape top 4 strings (F-shape):** Only fret strings 4–3–2–1 (or thumb over the 6th string)—frees your pinky to reach melody notes 2 frets higher.',
            '**C-shape partial:** Beautiful for lush major 7th and add9 chord melodies around frets 5–10.',
          ] },
          { tip: 'Watch KGuitar\'s **Floating Hand** in Play: it tells you *before* a shift exactly which fret your index finger moves to next ("next: fret 5 →"), making neck jumps feel effortless!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: harmonizing a high D5 (high e fret 10) over G major',
        examples: [
          {
            q: 'The chord is G major and the melody hits D on the high e string, fret 10. How do you harmonize it smoothly?',
            steps: ['Look right below high e fret 10 for G-shape / A-shape chord tones.', 'B string fret 8 = G, G string fret 7 = D, D string fret 9 = B — or simply pinch open G (3rd) / low bass + B fret 8 + e fret 10!'],
            answer: 'Compact G chord voicing around frets 7–10 puts the melody cleanly on top.',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear the Floating Hand shift smoothly between neck boxes',
        blocks: [
          { p: 'Use KGuitar\'s **CAGED Explorer** tool to see all 5 shapes light up across the fretboard for any chord.' },
        ],
        drills: [
          { label: 'Open: CAGED Explorer tool', tool: 'caged', minutes: 4 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Trying to clamp down full 6-string barre chords for every melody note up the neck.', right: 'Use 3- or 4-note partial shapes—easier on your hand, cleaner tone, and your pinky stays free for melody.' },
          { wrong: 'Looking at your hand *after* the beat has arrived.', right: 'Glance at the target fret one beat early (follow the Floating Hand\'s "next: fret X →" cue!).' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Use Play\'s Floating Hand card to anticipate every position shift smoothly.',
        goals: [
          {
            focus: 'Smooth transitions above fret 5',
            tasks: [
              { label: 'Drill 1: Regular Melodic Fingerstyle climbing in D', ex: { label: 'Up-neck D', compose: { style: 'fingerstyle', tonic: 'D', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1201, title: 'Lesson 12: Movable Shapes in D' } }, minutes: 6, goal: 'Clean shifts at 75%+ speed' },
              { label: 'Drill 2: Regular Pop Fingerstyle up the neck in A', ex: { label: 'Up-neck Pop A', compose: { style: 'popfinger', tonic: 'A', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1202, title: 'Lesson 12: Chorus Lift Up the Neck in A' } }, minutes: 6, goal: 'Zero hesitation on shifts' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 8-bar up-the-neck melody in E', ex: { label: '8-bar up-neck E', compose: { style: 'emmanuel', tonic: 'E', difficulty: 'regular', chordLayer: true, bars: 8, seed: 1203, title: 'Lesson 12 Challenge: Full Neck Boom-Chuck in E' } }, why: 'Connects open position to frets 5–9 smoothly.' },
      },
      {
        kind: 'use',
        title: 'Ready for Level 4!',
        blocks: [
          { p: 'You\'ve mastered **Level 3**! You can now project melody dynamics, play authentic Celtic in standard tuning, drive a Tommy Emmanuel Boom-Chuck groove, and climb up the neck with CAGED shapes. Level 4 unlocks **Jazz Chord Melody** and **Arranging Any Song By Ear**!' },
        ],
        tasks: [
          { label: 'Play: Movable shapes in G', ex: { label: 'CAGED in G', compose: { style: 'ballad', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1204, title: 'Level 3 Finale: Up-the-Neck Ballad in G' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Level 3 mastery check',
        intro: 'Verify smooth shifts up the neck using partial shapes.',
        tasks: [
          { label: 'Play Movable Shapes in D at 80%+', skill: 'Play', ex: { label: 'Check: Movable D', compose: { style: 'fingerstyle', tonic: 'D', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1201, title: 'Level 3 Check: Movable Shapes' } } },
        ],
        explain: {
          prompt: 'Why are 3- and 4-note partial CAGED shapes better for chord melody than full 6-string barres?',
          points: ['Less hand fatigue and cleaner sustain', 'Keeps your pinky and ring finger free to reach moving melody notes on top'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'JR1TgDAiCFU', title: 'How to Actually Use the CAGED System on Guitar' },
        books: [],
        blocks: [
          { p: 'See how all five CAGED shapes interlock so you always have a chord voicing right beneath your melody.' },
        ],
      },
    ],
  },
]

export const FS_LEVEL4: CourseLesson[] = [
  {
    id: 'fs4-jazz1',
    level: 4,
    n: 1,
    track: 'fingerstyle',
    title: 'Jazz chord melody (Part 1): shell voicings under the melody',
    goal: 'Harmonize jazz standards cleanly using 3-note shell voicings (Root + 3rd + 7th) directly underneath the melody line.',
    builds: ['Movable CAGED chord-melody shapes'],
    minutes: 30,
    topics: ['jazz-chord-melody', 'shell-voicings', 'guide-tones'],
    createPractice: { style: 'jazzcm', tonic: 'C', difficulty: 'beginner', label: 'Generate Jazz Shell Chord Melody in Create' },
    steps: [
      {
        kind: 'why',
        title: 'Why 3 notes sound more "jazz" than 6-string chords',
        blocks: [
          { p: 'Joe Pass and Martin Taylor rarely play thick 6-string jazz chords in chord melody. Instead they lean on **shell voicings**: **Root + 3rd + 7th** (the "guide tones"). Those three notes tell the ear 100% of the jazz harmony while leaving your top strings completely wide open for the melody!' },
          { prog: { label: 'Hear a lush ii–V–I (Dm9 – G13 – Cmaj7) built on shell guide tones', chords: [[50, 53, 60, 64], [43, 53, 59, 64], [48, 52, 59, 62]], gap: 0.6 } },
        ],
      },
      {
        kind: 'learn',
        title: 'Guide tones: how 7ths fall by a half-step into 3rds',
        blocks: [
          { list: [
            '**The 3rd** defines major vs. minor.',
            '**The 7th** defines maj7 (dreamy) vs. dominant 7 (bluesy pull) vs. m7 (mellow).',
            '**Magic voice-leading in ii–V–I (Dm7 → G7 → Cmaj7):** The 7th of Dm7 (**C**) drops just **1 fret** to become the 3rd of G7 (**B**). Then the 7th of G7 (**F**) drops just **1 fret** to become the 3rd of Cmaj7 (**E**)!',
          ] },
          { tip: 'In Create → Write, pick **Jazz chord melody** + **Beginner** to practice clean shell voicings first before turning on Regular\'s walking bass!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: Dm7 → G7 → Cmaj7 shell transition',
        examples: [
          {
            q: 'Which two notes create the silky jazz pull from Dm7 to G7?',
            steps: ['Dm7 guide tones: F (3rd) and C (7th).', 'Move C down 1 fret to B while holding F steady → instant G7 (B = 3rd, F = 7th)!'],
            answer: 'C drops 1 fret to B while F stays put — one finger moves and the whole chord transforms.',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear major 7th vs. dominant 7th vs. minor 7th color',
        blocks: [
          { prog: { label: 'Cmaj7 (warm) → C7 (bluesy pull) → Cm7 (smooth)', chords: [[48, 52, 59], [48, 52, 58], [48, 51, 58]], gap: 0.65 } },
        ],
        drills: [
          { label: 'Play: Beginner Jazz Shell Chord Melody in C', ex: { label: 'Jazz Shells C', compose: { style: 'jazzcm', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 1301, title: 'Lesson 13: Jazz Shell Voicings in C' } }, minutes: 6 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Including the 5th while dropping the 3rd or 7th (sounds plain, not jazzy).', right: 'Always keep the 3rd and 7th—the 5th is the first note jazz players happily drop.' },
          { wrong: 'Playing jazz eighth notes robotic and straight.', right: 'Let eighth-note pairs swing gently (long–short triplet feel).' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Focus on velvety, zero-buzz shell voicings with relaxed swing feel.',
        goals: [
          {
            focus: 'Clean shell chord melodies in C and F',
            tasks: [
              { label: 'Drill 1: Beginner Jazz Chord Melody in C (ii–V–I)', ex: { label: 'Jazz Shells C', compose: { style: 'jazzcm', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 1301, title: 'Lesson 13: Jazz Shells in C' } }, minutes: 6, goal: '90%+ Wait for me' },
              { label: 'Drill 2: Beginner Jazz Chord Melody in F', ex: { label: 'Jazz Shells F', compose: { style: 'jazzcm', tonic: 'F', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 1302, title: 'Lesson 13: Jazz Shells in F' } }, minutes: 6, goal: 'Smooth swing at 80% In time' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 8-bar Jazz Shell standard in G', ex: { label: '8-bar Jazz Shells G', compose: { style: 'jazzcm', tonic: 'G', difficulty: 'beginner', chordLayer: true, bars: 8, seed: 1303, title: 'Lesson 13 Challenge: 8-Bar Jazz Standard in G' } }, why: 'Sustains relaxed swing and clean guide-tone changes over 8 bars.' },
      },
      {
        kind: 'use',
        title: 'Use it in music',
        blocks: [
          { p: 'Open **Create → Song → Tab**, search *Autumn Leaves* or *Fly Me to the Moon* on YouTube, and pick **Jazz chord melody · Beginner** to get an instant shell-voicing solo arrangement!' },
        ],
        tasks: [
          { label: 'Play: Jazz Shell Ballad in Bb', ex: { label: 'Jazz Shells Bb', compose: { style: 'jazzcm', tonic: 'Bb', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 1304, title: 'Use It: Jazz Shells in Bb' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Jazz shell voicings check',
        intro: 'Verify clean 3rd/7th guide tones under every strong melody note.',
        tasks: [
          { label: 'Play Jazz Shells in C cleanly', skill: 'Play', ex: { label: 'Check: Jazz Shells C', compose: { style: 'jazzcm', tonic: 'C', difficulty: 'beginner', chordLayer: true, bars: 4, seed: 1301, title: 'Check: Jazz Shell Voicings' } } },
        ],
        explain: {
          prompt: 'Which two chord tones are the "guide tones" that define a jazz chord\'s sound, and which tone can you safely leave out?',
          points: ['3rd and 7th are the essential guide tones', 'The 5th can be omitted to keep voicings compact and playable'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'YCdV-VXh8Ns', title: 'Major, Minor and Dominant 7th Chords Explained' },
        books: [],
        blocks: [
          { p: 'Next up in Lesson 14: adding **walking bass** and **drop-2 voicings** in Regular Jazz Chord Melody!' },
        ],
      },
    ],
  },

  {
    id: 'fs4-jazz2',
    level: 4,
    n: 2,
    track: 'fingerstyle',
    title: 'Jazz chord melody (Part 2): drop-2 voicings & walking bass',
    goal: 'Combine a 4-beat walking bass line with lush drop-2 / 9th / 13th chord voicings and swinging melody lines (Joe Pass style).',
    builds: ['Jazz chord melody: shell voicings'],
    minutes: 35,
    topics: ['jazz-chord-melody', 'walking-bass', 'drop-2'],
    createPractice: { style: 'jazzcm', tonic: 'C', difficulty: 'regular', label: 'Generate Full Jazz Chord Melody in Create' },
    steps: [
      {
        kind: 'why',
        title: 'The pinnacle of solo guitar: bass player, pianist & soloist at once',
        blocks: [
          { p: 'In **Regular** Jazz Chord Melody, your thumb walks a jazz bass line (`root → 3rd → 5th → chromatic approach`) on beats 1–2–3–4 while your fingers drop rich 9th and 13th voicings right under strong melody notes. It sounds like a jazz trio coming out of one guitar.' },
          { prog: { label: 'Hear walking bass + jazz chord hits on ii–V–I in C', chords: [[50, 60, 64], [53], [57, 62], [44], [43, 59, 64], [47], [50, 62], [49], [48, 59, 64]], gap: 0.34 } },
        ],
      },
      {
        kind: 'learn',
        title: 'Drop-2 voicings & the 4-beat walking bass recipe',
        blocks: [
          { list: [
            '**Drop-2 voicings:** Compact 4-string chord shapes on strings 4–3–2–1 (or 5–4–3–2) where the melody note always sits on the highest string—zero awkward jumps.',
            '**Beat 1:** Root of the current chord.',
            '**Beat 2:** 3rd (or scale step) moving smoothly.',
            '**Beat 3:** 5th (or chord tone).',
            '**Beat 4:** **Chromatic approach** — 1 fret below or above the *next* chord\'s root! That half-step pull makes the groove swing immediately.',
          ] },
          { tip: 'Use **A/B Compare** in Create → Write on **Jazz chord melody** to hear Beginner (shells) vs. Regular (walking bass + extensions) back-to-back on the exact same melody!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: walking bass from Dm7 to G7 to Cmaj7',
        examples: [
          {
            q: 'Write a 4-beat walking bass over 1 bar of Dm7 leading into G7 on the 6th string fret 3.',
            steps: ['Beat 1: D (root, 5th string fret 5)', 'Beat 2: F (3rd, 5th string fret 8 or 4th string fret 3)', 'Beat 3: A (5th, 6th string fret 5)', 'Beat 4: G# or F# (1 fret away from G on 6th string fret 3) → resolves right onto G!'],
            answer: 'D (1) → F (2) → A (3) → F#/Ab chromatic approach (4) → G (Bar 2)',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear the chromatic beat-4 approach pull',
        blocks: [
          { play: { label: 'Walking bass line Dm7 → G7 → Cmaj7', seq: [50, 53, 57, 44, 43, 47, 50, 49, 48], gap: 0.34 } },
        ],
        drills: [
          { label: 'Play: Regular Jazz Chord Melody in C', ex: { label: 'Regular Jazz CM C', compose: { style: 'jazzcm', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1401, title: 'Lesson 14: Jazz Walking Bass & Chords in C' } }, minutes: 6 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Trying to play a full 4-note chord on *every* single beat while walking bass.', right: 'Play chords on strong melody beats (1 & 3, or syncopated off-beats) and let the walking bass breathe solo on the beats between.' },
          { wrong: 'Breaking the 4-beat pulse during hard chord shifts.', right: 'Loop just 2 bars at 65% speed in Play until the beat-4 approach lands on beat 1 effortlessly.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Slow, swinging, and relaxed—never rush a jazz chord melody.',
        goals: [
          {
            focus: 'Walking bass + upper chord voicings together',
            tasks: [
              { label: 'Drill 1: Regular Jazz Chord Melody in C', ex: { label: 'Regular Jazz C', compose: { style: 'jazzcm', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1401, title: 'Lesson 14: Walking Bass + Melody in C' } }, minutes: 7, goal: '85%+ at 75% speed' },
              { label: 'Drill 2: Regular Jazz Chord Melody in G', ex: { label: 'Regular Jazz G', compose: { style: 'jazzcm', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1402, title: 'Lesson 14: Jazz Chord Melody in G' } }, minutes: 7, goal: '85%+ at 75% speed' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 8-bar Joe Pass style jazz standard in F', ex: { label: '8-bar Jazz F', compose: { style: 'jazzcm', tonic: 'F', difficulty: 'regular', chordLayer: true, bars: 8, seed: 1403, title: 'Lesson 14 Challenge: 8-Bar Jazz Standard in F' } }, why: 'Full walking bass, chromatic enclosures, and extended voicings.' },
      },
      {
        kind: 'use',
        title: 'Use it in music',
        blocks: [
          { p: 'Try remixing a pop ballad in **Create → My Creations** into **Jazz chord melody (Regular)**—you\'ll immediately hear how walking bass & 9th voicings transform familiar songs!' },
        ],
        tasks: [
          { label: 'Play: Jazz Chord Melody in D', ex: { label: 'Jazz CM D', compose: { style: 'jazzcm', tonic: 'D', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1404, title: 'Use It: Jazz Chord Melody in D' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Advanced Jazz Chord Melody check',
        intro: 'Verify steady walking bass pulse and smooth voicings.',
        tasks: [
          { label: 'Play Regular Jazz Chord Melody in C at 75%+ speed', skill: 'Play', ex: { label: 'Check: Regular Jazz C', compose: { style: 'jazzcm', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1401, title: 'Check: Jazz Walking Bass & Chords' } } },
        ],
        explain: {
          prompt: 'What note makes beat 4 of a walking bass line pull smoothly into the next chord?',
          points: ['A chromatic approach note 1 fret below or above the next chord\'s root'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'yPy9UjTS49w', title: 'The Easiest Way to Walking Bass With Chords' },
        books: [],
        blocks: [
          { p: 'Watch how walking bass + sparse chord punctuations create huge jazz groove without overloading your left hand.' },
        ],
      },
    ],
  },

  {
    id: 'fs4-emmanuel-polish',
    level: 4,
    n: 3,
    track: 'fingerstyle',
    title: 'Boom-Chuck mastery: cascade harmonics, double-stops & turnarounds',
    goal: 'Add Tommy Emmanuel\'s showstopping acoustic fireworks—ringing 6th double-stops, syncopated runs, turnaround endings, and harp-like harmonic chimes—on top of an unshakeable Boom-Chuck groove.',
    builds: ['Boom-Chuck grooves (Tommy Emmanuel)', 'Jazz chord melody (Part 2)'],
    minutes: 35,
    topics: ['boom-chuck', 'tommy-emmanuel', 'harmonics', 'turnarounds'],
    createPractice: { style: 'emmanuel', tonic: 'A', difficulty: 'regular', label: 'Generate Virtuoso Boom-Chuck in Create' },
    steps: [
      {
        kind: 'why',
        title: 'Turning a great Boom-Chuck groove into a concert showstopper',
        blocks: [
          { p: 'Once your Boom-Chuck thumb runs effortlessly on autopilot, you can stack pure ear-candy on top: **sweet 6th double-stops** sliding up the neck, snappy blues curls, and **sparkling harmonic cascade endings** that leave audiences smiling.' },
          { prog: { label: 'Hear sliding 6th double-stops + harmonic sparkle over an E groove', chords: [[40, 56, 64], [47, 59, 68], [40, 61, 69], [47, 64, 73], [64, 76]], gap: 0.3 } },
        ],
      },
      {
        kind: 'learn',
        title: 'Three Tommy Emmanuel signature fireworks',
        blocks: [
          { list: [
            '**1. Sliding 6th double-stops:** Pair a note on the high e string with a 6th below on the G string (`i + a`)—slide them smoothly up in parallel while your thumb keeps pumping boom-chuck below!',
            '**2. Turnaround endings (I – VI7 – II7 – V7):** Walk down the classic ragtime/Chet cycle into a ringing tonic chord.',
            '**3. Harmonic cascade chimes:** End your final bar with 12th- and 7th-fret harmonics ringing like harp bells over the final bass root.',
          ] },
          { tip: 'Keep your speed trainer in Play starting at 75% and climbing in 5% steps—clarity at 85% always beats sloppy speed at 100%!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: playing parallel 6ths on G and high e strings',
        examples: [
          {
            q: 'In the key of E major, what frets on the G and high e strings give sweet parallel 6ths?',
            steps: ['Start at G fret 1 (G#) + high e open (E) — major 6th!', 'Slide up to G fret 2 (A) + high e fret 2 (F#).', 'Slide up to G fret 4 (B) + high e fret 4 (G#) — instant Tommy Emmanuel sheen!'],
            answer: '(G:1, e:0) → (G:2, e:2) → (G:4, e:4) plucked with i + a.',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Hear the fireworks lock onto the Boom-Chuck pocket',
        blocks: [
          { p: 'Notice how even during flashy harmonic endings, the underlying 1–2–3–4 groove never wavers.' },
        ],
        drills: [
          { label: 'Play: Virtuoso Boom-Chuck in A', ex: { label: 'Virtuoso Boom-Chuck A', compose: { style: 'emmanuel', tonic: 'A', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1501, title: 'Lesson 15: Boom-Chuck Fireworks in A' } }, minutes: 7 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Dropping the boom-chuck thumb the moment a flashy double-stop arrives.', right: 'Loop just the 1 bar containing the double-stop in Play until thumb and double-stop lock together.' },
          { wrong: 'Rushing the final harmonic chime.', right: 'Broaden the tempo slightly (ritardando) on the last 2 beats so the harmonics ring like a bell.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Practice goals',
        intro: 'Use Play\'s A–B section loop on tricky bars and let the Speed Trainer bring you up to concert tempo.',
        goals: [
          {
            focus: 'Clean double-stops, walking bass & harmonic endings',
            tasks: [
              { label: 'Drill 1: Regular Boom-Chuck Fireworks in A', ex: { label: 'Boom-Chuck Fireworks A', compose: { style: 'emmanuel', tonic: 'A', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1501, title: 'Lesson 15: Boom-Chuck Fireworks in A' } }, minutes: 7, goal: '85%+ at 85% speed' },
              { label: 'Drill 2: Regular Boom-Chuck Showcase in E', ex: { label: 'Boom-Chuck Showcase E', compose: { style: 'emmanuel', tonic: 'E', difficulty: 'regular', chordLayer: true, bars: 8, seed: 1502, title: 'Lesson 15: 8-Bar Boom-Chuck Showcase in E' } }, minutes: 8, goal: 'Clean run at 80%+ speed' },
            ],
          },
        ],
        challenge: { label: 'Challenge: 16-bar Verse→Chorus Boom-Chuck concert etude in G', ex: { label: '16-bar Boom-Chuck G', compose: { style: 'emmanuel', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 16, seed: 1503, title: 'Lesson 15 Challenge: 16-Bar Concert Boom-Chuck' } }, why: 'Full-length stamina, walking bass, double-stops, and harmonic finish.' },
      },
      {
        kind: 'use',
        title: 'Use it on stage or in Jam',
        blocks: [
          { p: 'Tap **Jam over chords** on any Boom-Chuck piece in Create to improvise your own melodies over the ragtime turnaround!' },
        ],
        tasks: [
          { label: 'Play: Boom-Chuck Turnaround in C', ex: { label: 'Boom-Chuck C', compose: { style: 'emmanuel', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1504, title: 'Use It: Boom-Chuck Turnaround in C' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Boom-Chuck mastery check',
        intro: 'Deliver a tight, swinging, high-energy run.',
        tasks: [
          { label: 'Play Boom-Chuck Fireworks in A at 85%+ speed', skill: 'Play', ex: { label: 'Check: Boom-Chuck Fireworks', compose: { style: 'emmanuel', tonic: 'A', difficulty: 'regular', chordLayer: true, bars: 4, seed: 1501, title: 'Check: Boom-Chuck Mastery' } } },
        ],
        explain: {
          prompt: 'How do you keep a Tommy Emmanuel arrangement exciting from bar 1 to the final chord?',
          points: ['Rock-solid palm-muted boom-chuck pocket', 'Walking beat-4 bass + sliding 6th double-stops', 'Shimmering natural harmonics on the final turnaround'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: 'BXrByHNokiE', title: 'Landing on Chord Tones & Musical Phrasing' },
        books: [],
        blocks: [
          { p: 'One final lesson left: putting everything together to **arrange any song you love by ear**!' },
        ],
      },
    ],
  },

  {
    id: 'fs4-arrange',
    level: 4,
    n: 4,
    track: 'fingerstyle',
    title: 'Capstone: arranging any song by ear (key, capo, melody, bass & style)',
    goal: 'Take any song in your head or on YouTube and turn it into a playable, musical solo fingerstyle arrangement from scratch.',
    builds: ['Boom-Chuck mastery', 'Jazz chord melody (Part 2)'],
    minutes: 35,
    topics: ['arranging', 'ear-training', 'chord-melody', 'capo'],
    createPractice: { style: 'fingerstyle', tonic: 'G', difficulty: 'regular', label: 'Open Create Studio to Arrange Your Song' },
    steps: [
      {
        kind: 'why',
        title: 'From playing other people\'s tabs to creating your own',
        blocks: [
          { p: 'This is the ultimate superpower of a fingerstyle guitarist: hearing *any* melody—a pop chorus, a movie theme, a hymn, a classic rock ballad—and knowing step-by-step how to turn it into your own solo guitar piece.' },
          { p: 'And now KGuitar\'s **Create** tab mirrors this exact 5-step workflow so you can sketch, compare Beginner vs. Regular, and refine any song in minutes!' },
        ],
      },
      {
        kind: 'learn',
        title: 'The 5-step Master Arranger Blueprint',
        blocks: [
          { list: [
            '**Step 1 — Pick the guitar-friendliest key & capo:** Aim for open **C, G, D, A, E, Am, or Em** shapes so open strings do half the work for you.',
            '**Step 2 — Map the melody on strings 1 & 2 first:** Get the melody singing cleanly all by itself before touching a single chord (just like Create\'s **Melody only** mode!).',
            '**Step 3 — Add the bass line underneath:** Start with beat-1 roots (Beginner), then graduate to alternating Travis/Boom-Chuck or walking bass (Regular).',
            '**Step 4 — Fill empty melody rests with inner chord notes:** Where the singer holds a long note, ripple 1 or 2 quiet inner chord tones—never fight the melody while it\'s moving fast!',
            '**Step 5 — Choose the style & polish the ending:** Ballad for space, Marco Cirillo for harp shimmer, Boom-Chuck for groove, Celtic for drones, Jazz CM for rich extensions—and finish with a harmonic or clean cadence.',
          ] },
          { tip: 'Use **Create → Song → Tab** to search YouTube, lock chords from a chord sheet if needed, tweak any note in Quick Fix-Up, and compare your arrangement across all 8 fingerstyle styles!' },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked example: arranging a chorus in Eb major',
        examples: [
          {
            q: 'You want to arrange a song whose chorus is Eb – Bb – Cm – Ab with a soaring vocal melody. Walk through Steps 1–3.',
            steps: [
              'Step 1 (Capo): Put Capo 3 on → chords become super easy C – G – Am – F!',
              'Step 2 (Melody): Find the chorus melody on the B & high e strings in open C position.',
              'Step 3 (Bass): Add C (5th-3), G (6th-3), A (open 5th), F (6th-1 or 4th-3) under beat 1 (Beginner) or alternating thumb (Regular).',
            ],
            answer: 'Capo 3 (C shapes) → top-2-string melody → bass foundation → soft inner fills in rests.',
          },
        ],
      },
      {
        kind: 'hear',
        title: 'Use your ear to find melodies & chords',
        blocks: [
          { p: 'Combine KGuitar\'s **Ear Trainer** with **Create → Sketchpad** (hum a melody → auto-harmonize!) to sharpen your arranging ear every week.' },
        ],
        drills: [
          { label: 'Open: Ear Trainer', tool: 'ear', minutes: 5 },
        ],
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes',
        items: [
          { wrong: 'Arranging all 4 minutes of a song at once and getting overwhelmed.', right: 'Always arrange the **8-bar Chorus** first—get it sounding gorgeous, then add the Verse and Intro.' },
          { wrong: 'Cramming too many inner notes under fast melody lines.', right: 'Simple bass + crystal-clear melody beats cluttered chords every time.' },
        ],
      },
      {
        kind: 'practice',
        title: 'Capstone goals',
        intro: 'Bring all 4 levels together—from Beginner clarity to Regular virtuosity.',
        goals: [
          {
            focus: 'Arrange & perform a complete 8-bar solo piece',
            tasks: [
              { label: 'Capstone 1: 8-bar Marco Cirillo solo piece in G', ex: { label: 'Capstone Cirillo G', compose: { style: 'fingerstyle', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 8, seed: 1601, title: 'Capstone: 8-Bar Melodic Fingerstyle in G' } }, minutes: 8, goal: '90%+ In time' },
              { label: 'Capstone 2: 8-bar Jazz Chord Melody in C', ex: { label: 'Capstone Jazz C', compose: { style: 'jazzcm', tonic: 'C', difficulty: 'regular', chordLayer: true, bars: 8, seed: 1602, title: 'Capstone: 8-Bar Jazz Chord Melody in C' } }, minutes: 8, goal: '85%+ In time' },
            ],
          },
        ],
        challenge: { label: 'Grand Finale: Arrange your favorite YouTube song in Create → Song → Tab & perform it at 90%+', ex: { label: 'Grand Finale Boom-Chuck', compose: { style: 'emmanuel', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 8, seed: 1603, title: 'Grand Finale: Boom-Chuck Showcase' } }, why: 'Proves complete command of rhythm, melody, harmony, and fretboard.' },
      },
      {
        kind: 'use',
        title: 'Congratulations — you\'re a chord-melody guitarist!',
        blocks: [
          { p: 'You\'ve completed all 4 Levels of **Fingerstyle Mastery**! Keep saving phrases to your **Motif Vault**, remixing songs across all 8 styles in **Create**, and following KGuitar\'s spaced reviews to keep every technique razor sharp.' },
        ],
        tasks: [
          { label: 'Play: Grand Finale Ballad in D', ex: { label: 'Grand Finale Ballad', compose: { style: 'ballad', tonic: 'D', difficulty: 'regular', chordLayer: true, bars: 8, seed: 1604, title: 'Graduation Etude: Lyrical Ballad in D' } } },
        ],
      },
      {
        kind: 'check',
        title: 'Graduation check',
        intro: 'Review the 5-step arranging framework so you can arrange any tune on the spot.',
        tasks: [
          { label: 'Play the 8-bar Capstone Melodic Fingerstyle in G', skill: 'Play', ex: { label: 'Check: Capstone G', compose: { style: 'fingerstyle', tonic: 'G', difficulty: 'regular', chordLayer: true, bars: 8, seed: 1601, title: 'Graduation Check: Fingerstyle Mastery' } } },
        ],
        explain: {
          prompt: 'Walk through all 5 steps of turning a song into a solo fingerstyle chord-melody arrangement.',
          points: ['1. Pick guitar-friendly key/capo', '2. Map melody on top 2 strings first', '3. Add bass foundation underneath', '4. Fill only the melody rests with quiet inner chord notes', '5. Choose the style feel & polish the ending'],
        },
      },
      {
        kind: 'deeper',
        title: 'Watch & go deeper',
        video: { id: '2Jq4vEAqZq8', title: 'How To Figure Songs Out By Ear (Chords and Melodies)' },
        books: [],
        blocks: [
          { p: 'Head into **Create → Song → Tab** whenever inspiration strikes to turn any YouTube song into your next Beginner or Regular solo arrangement!' },
        ],
      },
    ],
  },
]
