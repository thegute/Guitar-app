// Layered Guitar Looping Mastery Course — Levels 3 & 4 (Songcraft, Soloing & Pro Stage Mastery)
// 8 deep lessons covering Verse/Chorus Copy A→B, Live Jam Scenes, Smart Key + 3D Hand Soloing, Poly-Loops,
// Ambient Shimmer/Reverse/Half-Speed, Footswitch Choreography + Fade-Outs, 4-Bar Solo Dashcam, and WAV Mastering.
import type { CourseLesson } from './types'

function mkProLesson(spec: {
  id: string
  level: 3 | 4
  n: number
  title: string
  goal: string
  minutes: number
  drillId: string
  drillLabel: string
  why: string[]
  learn: { bullets: string[]; body: string; tip: string }
  examples: { q: string; steps: string[]; answer: string }[]
  mistakes: { wrong: string; right: string }[]
  practiceIntro: string
  goals: { focus: string; taskLabel: string }[]
  useText: string
  explainPrompt: string
  explainPoints: string[]
  video: { title: string; channel: string; url: string; why: string; ytId?: string }
}): CourseLesson {
  const VID_IDS: Record<string, string> = {
    'lp-3-1': 'KGVjwHMUjIk',
    'lp-3-2': 'LoAX_G0RjJI',
    'lp-3-3': 'KmVJZf92RtE',
    'lp-3-4': '4_Sc8guLunY',
    'lp-4-1': 'Ky7jN8QmxDo',
    'lp-4-2': 'tB1B8vOZxRM',
    'lp-4-3': 'wT9TFgx7Ju8',
    'lp-4-4': '9vmCuJBCs-c',
  }
  return {
    id: spec.id,
    level: spec.level,
    n: spec.n,
    track: 'looping',
    title: spec.title,
    goal: spec.goal,
    minutes: spec.minutes,
    topics: ['looping', 'arrangement', 'improvisation'],
    loopPractice: { drillId: spec.drillId, label: spec.drillLabel },
    steps: [
      { kind: 'why', title: 'Why pros use this technique', blocks: spec.why.map(p => ({ p })) },
      {
        kind: 'learn',
        title: 'Mastering the workflow',
        blocks: [{ list: spec.learn.bullets }, { p: spec.learn.body }, { tip: spec.learn.tip }],
      },
      { kind: 'examples', title: 'Worked examples', examples: spec.examples },
      { kind: 'mistakes', title: 'Common mistakes (and fixes)', items: spec.mistakes },
      {
        kind: 'practice',
        title: 'Hands-on looping drill (Guitar or Away-From-Guitar Kit)',
        intro: spec.practiceIntro,
        goals: spec.goals.map(g => ({
          focus: g.focus,
          tasks: [{ label: g.taskLabel, tool: 'jam' as const, minutes: 6 }],
        })),
      },
      {
        kind: 'use',
        title: 'Take it to the stage',
        blocks: [{ p: spec.useText }],
        tasks: [{ label: 'Open Jam → 4-Track Looper', tool: 'jam', minutes: 10 }],
      },
      {
        kind: 'check',
        title: 'Mastery check',
        intro: 'Verify you can recall and apply the arrangement moves without looking.',
        tasks: [],
        explain: { prompt: spec.explainPrompt, points: spec.explainPoints },
      },
      {
        kind: 'deeper',
        title: 'Pro stage breakdown (video)',
        video: { id: spec.video.ytId ?? VID_IDS[spec.id] ?? 'KGVjwHMUjIk', title: `${spec.video.title} (${spec.video.channel})` },
        books: [],
        blocks: [
          { p: `**What to watch for:** ${spec.video.why}` },
          { p: 'Tap **Practice This Loop With Me** above to drill this right inside KGuitar’s Looper — works seamlessly with a real guitar OR headphones-only via **🎧 Practice Kit**!' },
        ],
      },
    ],
  }
}

export const LOOP_LEVEL3: CourseLesson[] = [
  mkProLesson({
    id: 'lp-3-1',
    level: 3,
    n: 1,
    title: 'Escaping the 4-bar trap: Verse (Part A) → Chorus (Part B)',
    goal: 'Turn a single repeating loop into a real two-section song using Copy A→B and beat-1 synchronized section transitions.',
    minutes: 18,
    drillId: 'lp-d9',
    drillLabel: '▶ Practice This Loop With Me (Verse → Chorus)',
    why: [
      'Most loop jams die after 60 seconds because the exact same 4 bars repeat forever.',
      'Adding a **Part B (Chorus)** gives your jam instant songwriting drama — and with KGuitar’s **Copy A→B** button, you don’t have to rebuild your beat and bass from scratch!',
    ],
    learn: {
      bullets: [
        '**Build Part A (Verse) first**: keep it relaxed, spacious, and mid-energy (e.g. palm-muted riff or clean strum + tight bass).',
        '**Tap Copy A→B**: instantly clones every recorded track and your Beat Maker drums into Part B.',
        '**Elevate Part B (Chorus)**: overdub big open strums, add a Crunch or 12-String FX layer, or add a Crash cymbal / Lush Strings pad so Part B lifts off the floor!',
        '**Beat-1 Quantized Switching**: while playing, tap **B** (or footswitch D) anytime during bar 4 — it flashes ARMED and drops seamlessly into the Chorus right on beat 1.',
      ],
      body: 'Think contrast: if Part A is quiet and dry, Part B doesn’t need to be twice as loud — just adding wide high-register chords or strings makes it feel enormous.',
      tip: 'Want a totally different chord progression for your Chorus? Leave Part B empty instead of copying, switch to B, and record fresh chords!',
    },
    examples: [
      {
        q: 'You are jamming in Part A and tap Part B on beat 3 of bar 2. Does it cut off mid-bar?',
        steps: [
          'No! Part B arms immediately and waits for beat 1 of the next bar.',
          'Both the 4-track audio loops AND the Beat Maker drums switch together on the exact downbeat.',
        ],
        answer: 'It switches cleanly on beat 1 of the next bar — zero stumble.',
      },
    ],
    mistakes: [
      { wrong: 'Making Part A already 100% dense so Part B has nowhere left to grow.', right: 'Hold back your biggest strums, Crunch pedal, and Strings pad for Part B.' },
    ],
    practiceIntro: 'Build a clean Part A Verse on Track 1, tap Copy A→B, and lift Part B into a Chorus.',
    goals: [
      { focus: 'Record or drop Part A Verse on Track 1', taskLabel: 'Build Part A Verse' },
      { focus: 'Tap Copy A→B and switch cleanly A → B → A while playing', taskLabel: 'Master Part A/B Transitions' },
    ],
    useText: 'Practice a classic live song arc: 4 bars of Part A → arm Part B on beat 3 → ride the Chorus for 4 bars → drop back to Part A!',
    explainPrompt: 'How do you make Part B feel like a huge Chorus without starting from scratch?',
    explainPoints: [
      'Build a spacious Part A Verse first.',
      'Use Copy A→B to clone the groove, then elevate Part B with open voicings, FX, or Strings/Drums.',
      'Trigger the switch before beat 1 so it lands cleanly on the bar line.',
    ],
    video: {
      title: 'How to Build Verse & Chorus Sections With a Looper',
      channel: 'Tash Sultana / Looper Songcraft',
      url: 'https://www.youtube.com/results?search_query=how+to+loop+verse+and+chorus+sections+guitar',
      why: 'Shows how pro solo loop artists structure dynamic multi-section songs live.',
    },
  }),
  mkProLesson({
    id: 'lp-3-2',
    level: 3,
    n: 2,
    title: 'Dynamic Live Jam Scenes: drops, breakdowns & build-ups',
    goal: 'Shape your loop’s energy in real time using 1-tap Live Jam Scenes (Full Band, Rhythm+Bass, Guitar Only, Breakdown, Solo).',
    minutes: 15,
    drillId: 'lp-d10',
    drillLabel: '▶ Practice This Loop With Me (Live Breakdowns)',
    why: [
      'A real band doesn’t play at volume 10 for four minutes straight: the guitars drop out for a drum-and-bass breakdown, or the drums drop out for an intimate guitar-only chorus, before slamming back in.',
      'KGuitar’s **Live Jam Scenes** let you mute/unmute combinations of all 4 tracks + Drums with ONE tap instead of frantically poking 5 tiny mute buttons.',
    ],
    learn: {
      bullets: [
        '**Guitar Only**: mutes drums & bass for an intimate intro or hush-the-crowd pre-chorus.',
        '**Breakdown (Drums & Bass)**: mutes guitars so you can clap, build tension, or play stark single-note riffs over pure groove.',
        '**Rhythm + Bass**: tight pocket backing while you sing or trade licks.',
        '**Solo Spotlight**: drops extra embellishments and selects Track 4 ready to record your solo!',
        '**Full Band**: slams every layer back in at once for maximum goosebumps.',
      ],
      body: 'The most thrilling moment in any live loop show is **subtraction**, not addition: pulling everything away to Breakdown for 2 bars makes Full Band hit twice as hard.',
      tip: 'Combine a 2-bar Breakdown with a quick touch of the Master XY FX Pad (Filter Sweep or Tape Stop), then hit **Full Band** on beat 1!',
    },
    examples: [
      {
        q: 'Your 4-track jam has been rolling for 16 bars and starts feeling static. What 2-tap move resets the crowd’s ears immediately?',
        steps: [
          'Tap "Breakdown" right on beat 1 (drops to pure Drums & Bass for 2–4 bars).',
          'Play a sparse, dramatic lick over the bass, then slam "Full Band" on beat 1!',
        ],
        answer: 'Breakdown for 2–4 bars → Full Band drop on beat 1.',
      },
    ],
    mistakes: [
      { wrong: 'Only adding layers and never muting anything during a jam.', right: 'Alternate adding layers with dramatic subtractions (Guitar Only or Breakdown) every 8–16 bars.' },
    ],
    practiceIntro: 'Build a Track 1 + Bass groove, drop into Breakdown, and slam back into Full Band on beat 1.',
    goals: [
      { focus: 'Have Track 1 + Bass + Drums grooving together', taskLabel: 'Build Full Band Groove' },
      { focus: 'Switch Full Band → Breakdown → Guitar Only → Full Band cleanly on beat 1', taskLabel: 'Run Live Scene Transitions' },
    ],
    useText: 'Practice dropping into **Guitar Only** right before your final chorus, strumming lightly for 2 bars, then hitting **Full Band** on beat 1!',
    explainPrompt: 'Why does subtracting layers (Breakdown / Guitar Only) make a loop feel bigger?',
    explainPoints: [
      'Contrast resets the listener’s ears so when Full Band returns it feels explosive.',
      'Live Jam Scenes execute multi-track mute combinations with a single tap.',
    ],
    video: {
      title: 'Live Looping Dynamics: Breakdowns, Builds & Crowd Energy',
      channel: 'Elise Trouw / Live Loop Performance',
      url: 'https://www.youtube.com/results?search_query=live+looping+dynamics+breakdowns+guitar+performance',
      why: 'Illustrates how subtracting layers keeps an audience hooked from start to finish.',
    },
  }),
  mkProLesson({
    id: 'lp-3-3',
    level: 3,
    n: 3,
    title: 'Smart Key Soloing: Pentatonic targets, Famous Licks & 3D Hand Follow',
    goal: 'Use Smart Key & Style recognition to solo effortlessly over your own loops with muted Floating 3D Hand lick guidance.',
    minutes: 20,
    drillId: 'lp-d11',
    drillLabel: '▶ Practice This Loop With Me (Smart Solo & 3D Hand)',
    why: [
      'The ultimate payoff of looping your own power-chord riff is **soloing over it** — not getting stuck wandering up and down the same pentatonic box.',
      'KGuitar listens to your loop, detects its **Key, Chords & Style**, lights up the matching Pentatonic neck, and suggests legendary guitarist licks that animate on the **Floating 3D Hand** (muted by default so you only hear YOUR guitar!).',
    ],
    learn: {
      bullets: [
        '**🎯 Detect Key & Style**: analyzes Track 1 automatically (and lets you override Key, Minor/Major, or Vibe in 1 tap).',
        '**Gold Root + Scale Map**: the Pentatonic neck updates immediately to your loop’s key.',
        '**✋ 3D Hand Lick Guide (Muted by Default)**: tap any suggested legendary lick (Hendrix, Slash, Gilmour, SRV, Mayer, Page, Clapton…) and the Floating 3D Hand steps through every fret in exact sync with your loop AND your Speed slider!',
        '**Slow It Down Together**: set Speed to **75%** — your guitar riff, drums, bass, AND the 3D Hand lick guide all slow down in perfect lockstep!',
        '**🎲 Solo Idea Dice**: roll a quick creative constraint (3-note limit, call-and-response, double-stops) to spark fresh phrasing.',
      ],
      body: 'Land on the **root or 3rd of each chord** on beat 1, leave a full beat of silence after every phrase (breathe like a singer!), and repeat your favorite 3-note idea twice before answering it.',
      tip: 'Need to hear how a suggested lick sounds first? Tap **🔇 Muted → 🔊 Lick Audio ON** for one pass, then mute it again and make it your own!',
    },
    examples: [
      {
        q: 'You recorded a fast Em rock riff at 130 BPM and want to learn a Slash-style bend lick over it without losing your groove.',
        steps: [
          'Tap 🎯 Detect Key & Style (confirms Em · Rock).',
          'Tap 75% in the Speed bar (whole band slows cleanly to ~98 BPM, same pitch!).',
          'Tap "✋ 3D Hand" on a suggested rock lick — follow the muted 3D Ghost Hand right over your own riff!',
        ],
        answer: 'Detect Key → 75% Speed → tap ✋ 3D Hand on a suggested lick.',
      },
    ],
    mistakes: [
      { wrong: 'Playing nonstop 16th notes from bar 1 to bar 16 with zero space.', right: 'Play a 1-bar phrase, breathe for 1 bar, then answer it — phrasing beats speed every time.' },
    ],
    practiceIntro: 'Detect your loop’s key, drop Speed to 75%, and follow a legendary guitarist lick on the muted Floating 3D Hand.',
    goals: [
      { focus: 'Detect your loop’s Key & Style in the Smart Solo panel', taskLabel: 'Auto-Detect Key & Style' },
      { focus: 'Load a suggested lick onto the Floating 3D Hand and play along at 75% → 100% Speed', taskLabel: 'Follow Lick in 3D Hand' },
    ],
    useText: 'Roll the **🎲 Solo Idea** dice three times over your loop and record your favorite pass onto Track 4!',
    explainPrompt: 'How does slowing down a loop with the Floating 3D Hand speed up learning solos?',
    explainPoints: [
      'Your guitar riff, bass, drums, and the 3D Hand lick guide all stay locked at 75% speed and exact pitch.',
      'Muted-by-default guidance lets you hear your own phrasing cleanly against your loop.',
    ],
    video: {
      title: 'How to Practice Soloing Over Your Own Looper Backing Tracks',
      channel: 'JustinGuitar / Pentatonic Phrasing',
      url: 'https://www.youtube.com/results?search_query=how+to+practice+soloing+over+looper+pedal+phrasing',
      why: 'Practical phrasing rules (call-and-response, chord-tone landing, space) over self-made loops.',
    },
  }),
  mkProLesson({
    id: 'lp-3-4',
    level: 3,
    n: 4,
    title: 'Multi-Length Poly-Loops: 2-bar grooves under 4- & 8-bar melodies',
    goal: 'Combine short hypnotic 1- or 2-bar rhythmic tracks with sweeping 4- or 8-bar harmonic & melodic arcs.',
    minutes: 16,
    drillId: 'lp-d12',
    drillLabel: '▶ Practice This Loop With Me (Poly-Length Loops)',
    why: [
      'One of the secret superpowers of a 4-track looper is **independent loop lengths**: Track 1 can be a tight 2-bar groove while Track 2 is a 4-bar chord journey and Track 4 is an 8-bar soaring theme.',
      'Because every track stays locked to the same bar clock, your music feels expansive and evolved without forcing you to record 8 bars of drums first!',
    ],
    learn: {
      bullets: [
        '**2× & 4× Multipliers**: Track 1 = 1 or 2 bars (fast groove lock), Track 2 = 4 bars (full chord progression), Track 4 = 4 or 8 bars (melody hook).',
        '**Pick Length Before Recording**: tap `1 bar · 2 bars · 4 bars · 8 bars` right on an empty track card so it closes *automatically* on beat 1 with zero pedal press needed!',
        '**Half-Speed Trick**: open **More → Half speed** on a 2-bar track to stretch it into a dreamy, double-length 4-bar octave-feel bed at the same pitch!',
      ],
      body: 'Fixed-length recording (picking `4 bars` before pressing Record) frees your brain 100% for playing — you never have to worry about hitting Stop at the right second.',
      tip: 'Watch the circular progress rings on Tracks 1 and 4 when they have different lengths: Track 1 completes two full circles for every single circle on Track 4!',
    },
    examples: [
      {
        q: 'You laid down a 2-bar fingerstyle ostinato on Track 1 and want a 4-bar melody on Track 4 that stops recording automatically.',
        steps: [
          'Tap "4 bars" on Track 4’s length selector.',
          'Press Track 4 Record — play your 4-bar melody and keep riding; KGuitar closes Track 4 cleanly right on bar 5 beat 1!',
        ],
        answer: 'Select "4 bars" on Track 4 before hitting Record.',
      },
    ],
    mistakes: [
      { wrong: 'Recording 8 bars of simple percussion on Track 1 when 2 bars would cycle identically.', right: 'Keep rhythmic bases 1–2 bars and reserve 4–8 bar lengths for melodies and evolving chords.' },
    ],
    practiceIntro: 'Stack a 2-bar Track 1 foundation underneath a 4-bar Track 4 lead melody.',
    goals: [
      { focus: 'Have a 2-bar groove looping on Track 1', taskLabel: 'Set 2-Bar Foundation' },
      { focus: 'Layer a 4-bar melody on Track 4 and watch the dual progress rings sync', taskLabel: 'Layer 4-Bar Poly-Loop' },
    ],
    useText: 'Try an acoustic fingerstyle loop: 1 bar of percussive thump (Track 1), 4 bars of chords (Track 2), and 8 bars of lyrical melody (Track 4)!',
    explainPrompt: 'Why is picking a fixed bar length (e.g., 4 bars) on Tracks 2–4 so helpful during live looping?',
    explainPoints: [
      'It closes the loop automatically on beat 1 so you can focus 100% on playing.',
      'It lets longer melodies weave cleanly across shorter 1- or 2-bar grooves.',
    ],
    video: {
      title: 'Multi-Track Poly-Length Looping Explained (1, 2, 4 & 8 Bars)',
      channel: 'Boss RC-505 / Multi-Track Guitar Looping',
      url: 'https://www.youtube.com/results?search_query=multi+track+guitar+looping+different+loop+lengths+tutorial',
      why: 'Demonstrates stacking short rhythmic loops under long evolving chord and melody tracks.',
    },
  }),
]

export const LOOP_LEVEL4: CourseLesson[] = [
  mkProLesson({
    id: 'lp-4-1',
    level: 4,
    n: 1,
    title: 'Ambient Soundscapes: Volume Swells, Shimmer Reverb, Reverse & Half-Speed',
    goal: 'Create hypnotic film-score ambient pads on guitar using Shimmer Reverb, Reverse, and Half-Speed textures.',
    minutes: 20,
    drillId: 'lp-d13',
    drillLabel: '▶ Practice This Loop With Me (Ambient Soundscapes)',
    why: [
      'Looping isn’t only for rock and funk — guitarists like **Bill Frisell, David Gilmour, Andy Othling, and Post-Rock bands** build entire orchestral clouds from a single guitar.',
      'Flipping one background track to **Backwards (Reverse)** or **Half Speed** with **Shimmer Reverb** creates ethereal textures no keyboard can imitate.',
    ],
    learn: {
      bullets: [
        '**Volume-Knob Swells**: roll guitar volume to 0, pluck a chord, swell smoothly up, then roll off before the seam — removes the pick attack so guitar sounds like a violin section!',
        '**Ambient Shimmer Preset**: open **🎛 FX → Ambient Shimmer** (Stereo Chorus + Dotted-8th Delay + Shimmer Reverb).',
        '**Reverse Magic**: open **More → Backwards** on an arpeggio or swell track to create psychedelic blooming crescendos.',
        '**Half-Speed Cloud**: open **More → Half speed** on a shimmering high track to create a lush, slow-motion harmonic bed.',
      ],
      body: 'Ambient looping thrives on **add9, maj7, and sus2 chords** — open strings ringing together create rich beating overtones inside Shimmer Reverb.',
      tip: 'Pair a reversed Track 2 swell with a dry, intimate acoustic fingerpicking pattern on Track 1 for instant movie-trailer magic!',
    },
    examples: [
      {
        q: 'You recorded a sparkling arpeggio on Track 2 and want it to bloom backwards like a dreamscape behind your clean rhythm.',
        steps: [
          'Tap 🎛 FX on Track 2 → select "Ambient Shimmer".',
          'Open More on Track 2 → tap "Backwards" (and lower Track 2 volume slightly to ~70%).',
        ],
        answer: 'Ambient Shimmer FX + Backwards on Track 2 tucked gently beneath Track 1.',
      },
    ],
    mistakes: [
      { wrong: 'Putting sharp percussive strums into Reverse without space.', right: 'Leave space between chords or swell notes in smoothly so reversed tails bloom musically.' },
    ],
    practiceIntro: 'Load an Ambient Chord Swell on Track 1, engage Ambient Shimmer FX, and experiment with Reverse and Half-Speed.',
    goals: [
      { focus: 'Load or swell slow ambient chords on Track 1', taskLabel: 'Create Ambient Swell Bed' },
      { focus: 'Engage Ambient Shimmer FX and toggle Backwards or Half Speed', taskLabel: 'Sculpt Dreamscape Texture' },
    ],
    useText: 'Build a 3-layer ambient piece: Track 1 = slow Shimmer swells, Track 2 = reversed high harmonics, Track 4 = warm melodic delay solo.',
    explainPrompt: 'Why do guitar volume swells + Shimmer Reverb + Reverse create orchestral pad textures?',
    explainPoints: [
      'Rolling up the volume knob removes the sharp pick attack.',
      'Shimmer Reverb and Reverse smear notes into blooming harmonic clouds.',
    ],
    video: {
      title: 'How to Create Ambient Guitar Soundscapes With a Looper',
      channel: 'Chords of Orion (Bill Vencil)',
      url: 'https://www.youtube.com/results?search_query=chords+of+orion+ambient+guitar+looping+tutorial',
      why: 'The gold standard tutorial for volume swells, shimmer reverb, and reverse ambient looping.',
    },
  }),
  mkProLesson({
    id: 'lp-4-2',
    level: 4,
    n: 2,
    title: 'Hands-Free Stage Mastery: M-VAVE Footswitch, Stutters & Studio Fade-Outs',
    goal: 'Perform entire multi-track sets without touching the screen — and end songs smoothly with 2- or 4-bar Studio Fade-Outs.',
    minutes: 16,
    drillId: 'lp-d14',
    drillLabel: '▶ Practice This Loop With Me (Stage Flow & Fade-Out)',
    why: [
      'When you’re standing up with a guitar strapped on, reaching for a screen breaks your flow. A 4-button Bluetooth pedal (like the **M-VAVE Chocolate** already supported in KGuitar!) lets your feet drive every track, undo, A/B switch, and stutter.',
      'And instead of an abrupt clunky stop at the end of a jam, **Studio Fade-Out (2b / 4b)** glides the entire band out smoothly like a mastered record.',
    ],
    learn: {
      bullets: [
        '**Pedal A (Record / Close / Overdub)**: drives the selected track — with Auto-Advance ON, it steps cleanly to the next empty track after each loop!',
        '**Pedal B (Stop / Hold: Clear)**: single tap stops cleanly on the bar line; double tap stops immediately; hold clears the track.',
        '**Pedal C (Undo / Hold: Redo)**: instant safety net if an overdub goes sideways live on stage!',
        '**Pedal D (Part A ↔ B / Hold: Live Stutter)**: switches Verse ↔ Chorus on beat 1, or hold for a glitchy DJ stutter fill!',
        '**Studio Fade-Out (Fade 2b / Fade 4b)**: smoothly ramps all 4 tracks + Drums down to silence and resets cleanly for your next song.',
      ],
      body: 'Practice your **Undo reflex** deliberately during rehearsal: intentionally play a goofy note on an overdub, hit Pedal C to erase it without stopping the band, and smile — once you trust Undo, stage nerves vanish!',
      tip: 'Pin the **Floating Mini Loop Deck (📌)** whenever you move over to Play, Scales, or Licks — your loop keeps grooving across pages until you press Stop or Fade!',
    },
    examples: [
      {
        q: 'You accidentally hit a clam on your Track 2 overdub while performing live. Should you stop the whole band?',
        steps: [
          'Never stop the groove!',
          'Press Pedal C (or Undo on Track 2) — the bad overdub disappears cleanly while Tracks 1, 3, 4 and Drums never miss a beat.',
        ],
        answer: 'Hit Undo (Pedal C) on the fly without stopping playback.',
      },
    ],
    mistakes: [
      { wrong: 'Ending every jam with a sudden mid-phrase cutoff.', right: 'Use Stop-at-end-of-bar (single tap Stop) OR Studio Fade-Out (Fade 2b / Fade 4b) for a polished finish.' },
    ],
    practiceIntro: 'Groove a full band loop and execute a smooth 2-bar Studio Fade-Out ending.',
    goals: [
      { focus: 'Start a live jam loop on Track 1', taskLabel: 'Run Stage Groove' },
      { focus: 'Finish cleanly with Fade 2b (and practice Undo mid-groove)', taskLabel: 'Execute Studio Fade-Out' },
    ],
    useText: 'Pair your M-VAVE Chocolate in **Settings → Sound → Hands-free** and practice building a 3-track loop + Part B switch + Undo without touching the screen once!',
    explainPrompt: 'How do Pedal A–D and Studio Fade-Out work together in a live looping performance?',
    explainPoints: [
      'Pedal A records/closes/overdubs; B stops/clears; C undoes/redoes safely mid-song; D switches A/B or triggers stutter.',
      'Fade 2b / 4b ends a full-band jam smoothly instead of cutting off abruptly.',
    ],
    video: {
      title: 'Hands-Free Live Looping Choreography & Footswitch Workflow',
      channel: 'Live Looping Pro Tips',
      url: 'https://www.youtube.com/results?search_query=live+looping+footswitch+workflow+guitar+tips',
      why: 'Practical footwork habits that keep live looping effortless and stress-free.',
    },
  }),
  mkProLesson({
    id: 'lp-4-3',
    level: 4,
    n: 3,
    title: '4-Bar Solo Dashcam & Fearless Improvisation',
    goal: 'Improvise freely over your loops without red-light fever — and capture magic takes AFTER you play them with Keep Last 4 Bars.',
    minutes: 16,
    drillId: 'lp-d15',
    drillLabel: '▶ Practice This Loop With Me (Solo Dashcam)',
    why: [
      'Every guitarist knows **"red-light fever"**: you play the most inspired solo of your life while warming up, hit Record, and instantly stiffen up.',
      'KGuitar’s **🎬 Keep Last 4 Bars (Solo Dashcam)** constantly buffers your live guitar input in the background — when you accidentally nail an incredible phrase, tap **Keep Last 4 Bars** and it drops that exact solo straight onto Track 4!',
    ],
    learn: {
      bullets: [
        '**Zero-Pressure Jamming**: just leave your loop playing and improvise freely for 5 minutes.',
        '**Instant Capture**: the second you play a phrase that gives you chills, tap **🎬 Keep Last 4 Bars** — it snips the last 4 bars aligned to the beat and puts them onto Track 4.',
        '**Stack Harmonies on Top**: once your favorite lead hook is captured on Track 4, drop Speed to 85% and harmonize it a 3rd higher on Track 2!',
        '**Pair with 🎲 Solo Idea**: roll a creative challenge (e.g. "3-note motif up an octave") to uncover phrases you’d never normally play.',
      ],
      body: 'Some of the greatest riffs in rock history were happy accidents caught by a rolling tape machine. Dashcam turns every practice session into a rolling studio tape!',
      tip: 'Use Track 4’s Lead Ducking toggle (More → "Others dip while it plays") so your newly captured solo sits proudly on top of the rhythm guitar.',
    },
    examples: [
      {
        q: 'You were just noodling over your Em loop and nailed a killer 4-bar blues-rock lick, even though Track 4 wasn’t recording. How do you save it?',
        steps: [
          'Keep your mic/amp input active while jamming.',
          'Immediately tap "🎬 Keep Last 4 Bars" in the Looper toolbar — KGuitar lifts the last 4 bars from its rolling ring buffer straight onto Track 4!',
        ],
        answer: 'Tap 🎬 Keep Last 4 Bars right after playing the phrase.',
      },
    ],
    mistakes: [
      { wrong: 'Waiting 20 seconds after playing a great lick before tapping Keep Last 4 Bars.', right: 'Tap Keep Last 4 Bars right at the end of the 4-bar phrase while it is the newest 4 bars in the buffer.' },
    ],
    practiceIntro: 'Set up a Funk Chops jam bed on Track 1, roll a Solo Idea, and capture a 4-bar lead take onto Track 4.',
    goals: [
      { focus: 'Start an inspiring 2-bar jam bed on Track 1', taskLabel: 'Build Improv Bed' },
      { focus: 'Capture a 4-bar solo onto Track 4 (via Dashcam or Practice Kit)', taskLabel: 'Capture 4-Bar Solo' },
    ],
    useText: 'Jam freely over your favorite loop for 3 minutes, capture your single best 4-bar phrase onto Track 4, and tap **Make it a tab** in More to see the notes you improvised!',
    explainPrompt: 'How does the 4-Bar Solo Dashcam cure "red-light fever"?',
    explainPoints: [
      'It continuously buffers your playing in the background without pressing Record.',
      'You can capture your best improvised 4 bars onto Track 4 AFTER you play them.',
    ],
    video: {
      title: 'How to Overcome Red Light Fever & Record Natural Guitar Solos',
      channel: 'Paul Davids / Studio Guitar',
      url: 'https://www.youtube.com/results?search_query=overcome+red+light+fever+recording+guitar+solos',
      why: 'Great mindset and practical habits for capturing loose, authentic solos.',
    },
  }),
  mkProLesson({
    id: 'lp-4-4',
    level: 4,
    n: 4,
    title: 'Capstone: Full 4-Track Live Production, Saving & WAV Export',
    goal: 'Assemble a complete multi-track song (Rhythm + Harmony/Synths + Bass + Lead + Drums), save it to My Loops, and export a studio WAV mix.',
    minutes: 25,
    drillId: 'lp-d16',
    drillLabel: '▶ Practice This Loop With Me (Full Production Capstone)',
    why: [
      'Now you combine every skill from Levels 1–4: razor-tight seam, register-separated layers, punchy bass, editable drums, lush synth/strings glue, per-track pedalboard FX, Verse/Chorus parts, and polished mix balance.',
      'With **💾 My Loops** and **⬇ Export WAV Mix**, your creations don’t vanish when you turn off your phone — you build a personal library of original jams ready to reopen or share anytime!',
    ],
    learn: {
      bullets: [
        '**Step 1 — Foundation**: tight 2- or 4-bar Rhythm on Track 1 (✂ Trim checked!) + editable Drums from 🥁 Drum Kit.',
        '**Step 2 — Low End**: locked Bass on Track 3 (Bass Octave / Real Bass) or 1-tap 🎸 Auto-Bass.',
        '**Step 3 — Color & Depth**: high triads on Track 2 with **🎛 FX** (Chorus / Shimmer) + optional **🎹 Strings/Pad**.',
        '**Step 4 — Hook & Contrast**: lead melody on Track 4 + **Copy A→B** for Chorus lift.',
        '**Step 5 — Polish & Archive**: tap **✨ Auto-Mix**, save to **💾 My Loops**, and tap **⬇ Export WAV Mix** (or **✨ Send to Create Studio** to expand into a full chart!).',
      ],
      body: 'Congratulations — you now have the complete mental toolkit of a modern solo loop producer. Every time you pick up your guitar, you have an entire band, studio pedalboard, and arranger right at your feet.',
      tip: 'Name your saved sessions with the key & vibe (e.g. "Em Late-Night Funk 98 BPM") so your My Loops library becomes an instant songwriting vault!',
    },
    examples: [
      {
        q: 'You finished a 4-track jam you love and want both to keep tweaking it tomorrow AND send an audio file to a friend.',
        steps: [
          'Tap "💾 My Loops" → name it → tap "💾 Save Session" (keeps all 4 editable tracks, Part A/B, FX & Drums).',
          'Tap "⬇ Export WAV Mix" to download a mastered stereo WAV file.',
        ],
        answer: 'Save Session in My Loops for future editing + Export WAV Mix to share.',
      },
    ],
    mistakes: [
      { wrong: 'Forgetting to save a great jam before tapping Clear Everything.', right: 'Always tap 💾 My Loops → Save Session before starting a new song!' },
    ],
    practiceIntro: 'Complete the full 4-layer production flow (Rhythm + Bass + Lead + Auto-Mix) and archive it in 💾 My Loops!',
    goals: [
      { focus: 'Build a multi-layer loop (Track 1 Rhythm + Bass + Track 4 Lead Hook)', taskLabel: 'Assemble 4-Track Production' },
      { focus: 'Balance with Auto-Mix and save to 💾 My Loops (or Export WAV)', taskLabel: 'Save & Export Masterpiece' },
    ],
    useText: 'You graduated from Layered Guitar Looping Mastery! Revisit any level anytime, or pin your Mini Loop Deck (📌) to jam your saved loops across every screen in KGuitar.',
    explainPrompt: 'Walk through the 5-step pro order for building, mixing, and archiving a 4-track guitar loop song.',
    explainPoints: [
      '1. Tight rhythm + drums foundation (zero gap).',
      '2. Locked punchy bassline.',
      '3. Register-separated upper embellishments + per-track FX / synths.',
      '4. Melodic lead hook + Verse/Chorus (Part A/B) contrast.',
      '5. Auto-Mix, save to My Loops, and Export WAV.',
    ],
    video: {
      title: 'Building a Complete 4-Track Live Loop Song From Scratch',
      channel: 'Tash Sultana / Complete Loop Arrangement',
      url: 'https://www.youtube.com/results?search_query=building+a+complete+guitar+loop+song+from+scratch+live',
      why: 'Brings timing, layering, tone contrast, and live arrangement together in one full performance.',
    },
  }),
]
