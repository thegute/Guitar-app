// Layered Guitar Looping Mastery Course — Levels 1 & 2 (Beginner → Layering Full Bands)
// 8 deep lessons with YouTube lessons, worked examples, common mistakes, practice checks, and
// 1-tap Interactive Guided Loop Coach drills (works with a real guitar OR Away-From-Guitar Practice Kit!).
import type { CourseLesson } from './types'

function mkLesson(spec: {
  id: string
  level: 1 | 2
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
    'lp-1-1': '23qiThX93bE',
    'lp-1-2': 'iaXp19vp_6Q',
    'lp-1-3': '1s1eFLGkOOw',
    'lp-1-4': 'OnhcRnQHsIg',
    'lp-2-1': '2JnaEZ9Z6a8',
    'lp-2-2': 'qy7OHHjbBEs',
    'lp-2-3': 'MISOo6Nt6U0',
    'lp-2-4': 'xeWaObx2qHk',
  }
  return {
    id: spec.id,
    level: spec.level,
    n: spec.n,
    track: 'looping',
    title: spec.title,
    goal: spec.goal,
    minutes: spec.minutes,
    topics: ['looping', 'rhythm', 'arrangement'],
    loopPractice: { drillId: spec.drillId, label: spec.drillLabel },
    steps: [
      {
        kind: 'why',
        title: 'Why this transforms your looping',
        blocks: spec.why.map(p => ({ p })),
      },
      {
        kind: 'learn',
        title: 'The core looping technique',
        blocks: [
          { list: spec.learn.bullets },
          { p: spec.learn.body },
          { tip: spec.learn.tip },
        ],
      },
      {
        kind: 'examples',
        title: 'Worked examples',
        examples: spec.examples,
      },
      {
        kind: 'mistakes',
        title: 'Common mistakes (and instant fixes)',
        items: spec.mistakes,
      },
      {
        kind: 'practice',
        title: 'Hands-on looping drill (Guitar or Away-From-Guitar Kit)',
        intro: spec.practiceIntro,
        goals: spec.goals.map(g => ({
          focus: g.focus,
          tasks: [{ label: g.taskLabel, tool: 'jam' as const, minutes: 5 }],
        })),
      },
      {
        kind: 'use',
        title: 'Use it in a real jam',
        blocks: [{ p: spec.useText }],
        tasks: [{ label: 'Open Jam → 4-Track Looper', tool: 'jam', minutes: 8 }],
      },
      {
        kind: 'check',
        title: 'Mastery check',
        intro: 'Explain the core concept back in your own words before moving to the next lesson.',
        tasks: [],
        explain: { prompt: spec.explainPrompt, points: spec.explainPoints },
      },
      {
        kind: 'deeper',
        title: 'Watch a pro guitarist break this down',
        video: { id: spec.video.ytId ?? VID_IDS[spec.id] ?? '23qiThX93bE', title: `${spec.video.title} (${spec.video.channel})` },
        books: [],
        blocks: [
          { p: `**What to watch for:** ${spec.video.why}` },
          { p: 'Tap the **Practice This Loop With Me** button above to run this lesson inside KGuitar’s Guided Loop Coach — switch to **🎧 Practice Kit (No Guitar)** whenever you are practicing on headphones away from your guitar!' },
        ],
      },
    ],
  }
}

export const LOOP_LEVEL1: CourseLesson[] = [
  mkLesson({
    id: 'lp-1-1',
    level: 1,
    n: 1,
    title: 'Zero-gap seamless loops: playing THROUGH beat 1',
    goal: 'Close every loop right on beat 1 with zero awkward dead pause at the seam — and use ✂ Trim to rescue free-tempo takes.',
    minutes: 15,
    drillId: 'lp-d1',
    drillLabel: '▶ Practice This Loop With Me (Zero-Gap Seam)',
    why: [
      'The #1 reason beginner guitar loops sound amateur is **the dead gap**: you finish your riff on beat 4, pause for half a second to reach for the Stop button, and suddenly your whole loop stumbles every time it comes around.',
      'Pro loopers like **Ed Sheeran, KT Tunstall, and Tash Sultana** never stop playing when they close a loop — they play straight **through beat 1 of the next bar** and close on the exact downbeat.',
    ],
    learn: {
      bullets: [
        '**Play through the seam**: keep strumming right onto beat 1 of bar 3 (for a 2-bar loop) and press Close *as* your pick hits that downbeat.',
        '**Tail overlap = invisible splice**: KGuitar keeps a tiny pre-roll and crossfades the last 12 ms into beat 1 so ringing chords never click.',
        '**Free Tempo Auto-Trim + ✂ Trim**: if your hand had to reach for the screen after finishing a riff, tap **✂ Trim** right on the Track Card to snip the trailing dead silence automatically.',
        '**Whole-Mix Speed (75% / 85%)**: slow your recorded riff down without changing pitch to inspect your seam and lock in tight overdubs.',
      ],
      body: 'Think of closing a loop like stepping onto a moving escalator: match its speed first, step right on beat 1, and let your arm keep swinging after you press Close.',
      tip: 'Turn on the visual Bar Lights (gold = beat 1) and tap your foot for a full bar BEFORE you even touch Record.',
    },
    examples: [
      {
        q: 'You play a 2-bar Em–G–D–A power chord riff in Free Tempo, stop strumming on beat 4 of bar 2, then take 0.6 seconds to reach your phone and tap Close. What happens and how do you fix it?',
        steps: [
          'The raw take contains 0.6 seconds of dead silence at the end.',
          'KGuitar auto-trims dead tails longer than 0.35 s when closing Free Tempo.',
          'If any gap remains, tap ✂ Trim right on Track 1 to snip the silent tail and lock the exact BPM.',
        ],
        answer: 'Auto-Trim on close + 1-tap ✂ Trim removes the gap completely.',
      },
      {
        q: 'Why does a chord strummed slightly early (before beat 1) sometimes disappear on standard pedals, but stay intact in KGuitar?',
        steps: [
          'Standard loopers slice hard at 0.000 s, chopping off early pick attacks.',
          'KGuitar captures a 120 ms pre-roll before beat 1 and wraps it seamlessly onto the very end of the loop.',
        ],
        answer: 'Pre-roll wrapping keeps early beat-1 strums intact.',
      },
    ],
    mistakes: [
      { wrong: 'Stopping your strumming hand BEFORE tapping Close Loop.', right: 'Strum straight through beat 1 of the next bar and tap Close right on the downbeat.' },
      { wrong: 'Recording a loop with 1 second of silence and trying to overdub over the stumble.', right: 'Always tap ✂ Trim (or re-record Track 1) until Track 1 cycles hypnotically before adding Layer 2.' },
    ],
    practiceIntro: 'Open the Guided Loop Coach and practice both tightening a gapped riff with ✂ Trim and inspecting it at 75% Speed.',
    goals: [
      { focus: 'Record (or drop) a 2-bar power riff on Track 1 with zero stumble at beat 1', taskLabel: 'Run Zero-Gap Seam Drill' },
      { focus: 'Slow the loop to 75% Speed and nod your head across 8 straight seamless cycles', taskLabel: 'Check seam at 75% Speed' },
    ],
    useText: 'Play your favorite 2-bar power chord riff on Track 1 in Free Tempo. Close it on beat 1, check the seam, and slow it to 85% to hear how clean your groove really is.',
    explainPrompt: 'What is the golden rule for closing a loop without a dead pause?',
    explainPoints: [
      'Keep playing straight through beat 1 of the next bar instead of stopping on beat 4.',
      'Press Close right on the downbeat (beat 1).',
      'Use ✂ Trim on Track 1 if reaching for the screen left any silent tail.',
    ],
    video: {
      title: 'How to Use a Looper Pedal — Timing & Seamless Loops',
      channel: 'Paul Davids',
      url: 'https://www.youtube.com/results?search_query=paul+davids+how+to+use+a+looper+pedal+timing',
      why: 'Crystal-clear demonstration of playing through beat 1 so your loop seam vanishes.',
    },
  }),
  mkLesson({
    id: 'lp-1-2',
    level: 1,
    n: 2,
    title: 'Guitar body percussion: turning your guitar into a drum kit',
    goal: 'Layer a convincing acoustic/electric kick thump, snare slap, and muted hi-hat chuck as your rhythmic Track 1 foundation.',
    minutes: 15,
    drillId: 'lp-d2',
    drillLabel: '▶ Practice This Loop With Me (Body Percussion)',
    why: [
      'Starting a live loop with **percussion first** locks the audience’s head nod immediately and gives every guitar layer after it an unshakeable pocket.',
      'Even on an electric guitar, muted palm chucks and low-E thumb thumps create a tight rhythmic bed before a single chord rings out.',
    ],
    learn: {
      bullets: [
        '**Kick (Beats 1 & 3)**: heel of your picking palm thumps the bridge/lower bout (or low E muted thumb thump on electric).',
        '**Snare (Beats 2 & 4)**: crisp muted string slap ("chuck") with fingernails/palm across strings 4–1.',
        '**Hi-Hat / Shaker (8ths or 16ths)**: feather-light muted up-down scratch on the top two strings (keep it half as loud as the snare!).',
        '**Two-pass trick**: record Kick + Snare on Pass 1, then overdub the 16th-note scratch on Pass 2 so both stay laser-tight.',
      ],
      body: 'Keep percussive loops **short (1 or 2 bars)** so the groove starts fast. Save 4- and 8-bar lengths for chords and melodies on Tracks 2–4!',
      tip: 'Use Track 1 for your percussive foundation, then put chords on Track 2 so you can mute the percussion cleanly for an acoustic breakdown.',
    },
    examples: [
      {
        q: 'You want a 4-bar chord progression over a 2-bar body-percussion beat. Do you have to record 4 bars of percussion?',
        steps: [
          'Record just 2 tight bars of percussion on Track 1.',
          'Select Track 2 and choose "4 bars" (or Auto for 4 bars) — Track 1 cycles twice cleanly under Track 2!',
        ],
        answer: 'No — 2-bar Track 1 automatically locks under 4-bar Track 2.',
      },
    ],
    mistakes: [
      { wrong: 'Slapping every beat at 100% volume so the groove has no bounce.', right: 'Accent beats 2 & 4 clearly and keep ghost hits soft for real drummer dynamics.' },
      { wrong: 'Recording chords and percussion on the same track right away.', right: 'Put percussion on Track 1 and chords on Track 2 so you can mute/EQ them independently.' },
    ],
    practiceIntro: 'Layer a 2-bar guitar body-percussion groove on Track 1, then stack warm strummed chords on Track 2.',
    goals: [
      { focus: 'Lay down Kick (1, 3) + Snare Chuck (2, 4) on Track 1', taskLabel: 'Run Body Percussion Drill' },
      { focus: 'Add clean chords on Track 2 leaving space on beats 2 & 4', taskLabel: 'Layer Track 2 Chords' },
    ],
    useText: 'Try building an Ed Sheeran-style intro: 2 bars of muted chucks on Track 1, open chords on Track 2, then mute Track 1 on bar 9 for an instant live drop!',
    explainPrompt: 'Why do pro loopers keep percussive foundations short (1–2 bars) on their own track?',
    explainPoints: [
      'Shorter loops establish the groove faster and stay tighter.',
      'Separate tracks let you mute percussion cleanly for dramatic breakdowns.',
    ],
    video: {
      title: 'Percussive Acoustic Looping Breakdown (Kick, Snare & Chuck)',
      channel: 'JustinGuitar / Loop Tutorials',
      url: 'https://www.youtube.com/results?search_query=acoustic+guitar+percussive+looping+tutorial+ed+sheeran',
      why: 'Shows exact hand placement for deep bridge kicks and crisp string-chuck snares.',
    },
  }),
  mkLesson({
    id: 'lp-1-3',
    level: 1,
    n: 3,
    title: 'Mastering Auto-Start ("When I play"), Count-In & Free Tempo',
    goal: 'Pick the right start mode for every situation and tune Auto-Start sensitivity so finger placement never fires early.',
    minutes: 12,
    drillId: 'lp-d3',
    drillLabel: '▶ Practice This Loop With Me (Start Modes)',
    why: [
      'Different musical moments call for different starts: jamming a sudden power-chord idea needs **Free Tempo**, locking to a preset drum beat loves **Count-In Bar**, and hands-free acoustic starts shine with **When I Play**.',
      'Knowing when to set Trigger Sensitivity to **Firm** eliminates accidental false starts when your fingers touch the strings.',
    ],
    learn: {
      bullets: [
        '**Free Tempo**: zero metronome pressure — just play your riff and close on beat 1. KGuitar calculates the exact BPM and aligns drums to YOU.',
        '**Count-In Bar**: 4 visual bar lights (gold on 1) before recording punches in — best when jamming with an existing AI Drum Beat.',
        '**When I Play**: listens patiently and starts recording on your first real strum, preserving the pick attack.',
        '**Light · Normal · Firm Sensitivity**: use **Light** for delicate fingerpicking, **Normal** for everyday strumming, and **Firm** for high-gain rock or noisy rooms so string-touch clicks are ignored.',
      ],
      body: 'Watch the live **In** signal meter in the top bar before arming: if your guitar hums near the middle while idle, lower amp gain slightly or pick **Firm**.',
      tip: 'Already have a loop playing? Every subsequent track automatically punches in cleanly on the next beat 1!',
    },
    examples: [
      {
        q: 'You are plugged into a crunchy amp and resting your fingers on the strings keeps triggering "When I play" early. What do you change?',
        steps: [
          'Check the Trigger toggle beside "When I play".',
          'Switch from Light/Normal to Firm — Firm requires a sustained real strum (~75 ms above floor) instead of a brief finger click.',
        ],
        answer: 'Set Auto-Start Trigger to Firm.',
      },
    ],
    mistakes: [
      { wrong: 'Using Light sensitivity with a noisy high-gain distortion amp.', right: 'Use Firm sensitivity (or Count-In Bar) for distorted electric rigs.' },
      { wrong: 'Forgetting you can speed up or slow down a Free Tempo riff afterwards.', right: 'Record comfortably in Free Tempo, then use the Speed bar (75%–115%) to lock in the exact feel.' },
    ],
    practiceIntro: 'Test When I Play with Light/Normal/Firm sensitivity and lay down a tight beat-1 funk chop.',
    goals: [
      { focus: 'Set Start to "When I play" and choose the sensitivity matching your rig', taskLabel: 'Configure Start Mode' },
      { focus: 'Record or drop a tight beat-1 funk groove on Track 1', taskLabel: 'Nail Beat-1 Attack' },
    ],
    useText: 'Next time a riff hits you out of nowhere, tap Free Tempo, play it naturally, and let KGuitar figure out the BPM and drums around your feel.',
    explainPrompt: 'When should you pick Free Tempo vs. Count-In Bar vs. When I Play (Firm)?',
    explainPoints: [
      'Free Tempo sets the tempo from your own natural riff.',
      'Count-In Bar locks cleanly to a pre-built beat or click.',
      'When I Play (Firm) gives hands-free starts while ignoring quiet finger-placement noise.',
    ],
    video: {
      title: 'Looper Pedal Setup: Gain Staging, Count-In & First-Note Timing',
      channel: 'That Pedal Show',
      url: 'https://www.youtube.com/results?search_query=that+pedal+show+looper+pedal+tips+timing',
      why: 'Deep dive into input levels, gain staging, and stress-free loop triggering.',
    },
  }),
  mkLesson({
    id: 'lp-1-4',
    level: 1,
    n: 4,
    title: 'Adding Drums to Your Guitar Loop: Live Pads & Editable AI Beats',
    goal: 'Lock a drum groove to any recorded guitar riff by tapping live quantized Drum Pads or generating an editable AI Beat.',
    minutes: 18,
    drillId: 'lp-d4',
    drillLabel: '▶ Practice This Loop With Me (Drums & AI Beat)',
    why: [
      'A sick guitar riff by itself feels like a sketch — drop a punchy Kick, Snare, and Hi-Hat under it and it instantly turns into a record.',
      'With KGuitar’s **Floating Drum Kit**, you never have to leave the Looper page: tap your own beat on pads (snapped tightly in time!) OR tap **✨ AI Beat** and tweak individual steps until the pocket matches your riff.',
    ],
    learn: {
      bullets: [
        '**Live Drum Pads + ● Record Pads**: tap Kick on 1 & 3, Snare on 2 & 4, then overdub Hi-Hat 8ths. Choose **Tight** (dead-on grid), **Swing** (blues/funk bounce), or **Human** (natural dynamics).',
        '**1-Tap ✨ AI Beat**: reads your loop’s tempo and vibe (Rock, Blues, Metal, Funk, Acoustic, Pop, Reggae) and writes a custom beat immediately.',
        '**Step Grid Sculpting**: open the AI Beat + Edit tab to add a double-kick hit under your power-chord accent or mute an extra snare.',
        '**+ Fill button**: drops an automatic snare-and-tom turnaround fill on the final bar so your loop breathes like a real drummer!',
      ],
      body: 'Match the **Kick drum** to your guitar riff’s low power-chord accents — when kick and low E hit together, the whole track feels twice as heavy.',
      tip: 'Use the **Loops vs. Beat** sliders in the top bar (or Auto-Mix) so your guitar stays front and center while drums drive underneath.',
    },
    examples: [
      {
        q: 'Your power-chord riff hits hard on beat 1, the "and" of 2, and beat 3. How do you make the drums lock tightly to it?',
        steps: [
          'Open 🥁 Drum Kit → ✨ AI Beat + Edit.',
          'Generate a Rock beat, then tap step 7 ("and" of 2) on the Kick row so the bass drum punches right with your guitar syncopation.',
        ],
        answer: 'Light up Kick on the exact syncopated steps your guitar accents.',
      },
    ],
    mistakes: [
      { wrong: 'Leaving drums at 150% volume drowning out your guitar loop.', right: 'Keep Beat around 80–90% and Loops around 120–130% (or tap ✨ Auto-Mix).' },
      { wrong: 'Never changing the drum kit sound.', right: 'Swap Acoustic, Rock, Metal, 808, or Lo-Fi kits in the Drum Kit dropdown to transform the genre instantly.' },
    ],
    practiceIntro: 'Put a power chord riff on Track 1, open the Floating Drum Kit, generate an AI Beat, and customize the Kick & Snare grid.',
    goals: [
      { focus: 'Record or drop a 2-bar rock riff on Track 1', taskLabel: 'Load Track 1 Riff' },
      { focus: 'Open 🥁 Drum Kit, generate an AI Beat, and add a Bar Fill', taskLabel: 'Build Custom Drum Groove' },
    ],
    useText: 'Try tapping your own Kick & Snare with ● Record Pads in Swing mode, then add a Hi-Hat pass and hit Undo if you want to retry a layer!',
    explainPrompt: 'What is the fastest musical trick to make a drum beat lock to a guitar riff?',
    explainPoints: [
      'Align Kick drum hits with your guitar’s accented downbeats and syncopations.',
      'Keep Snare steady on beats 2 & 4 and add a Bar-4 fill for momentum.',
    ],
    video: {
      title: 'How Guitarists Program Drums That Groove With Riffs',
      channel: 'Marty Music / Recording Revolution',
      url: 'https://www.youtube.com/results?search_query=how+guitarists+program+drums+that+groove+with+riffs',
      why: 'Explains the kick-guitar lock and snare backbeat that makes guitar loops feel massive.',
    },
  }),
]

export const LOOP_LEVEL2: CourseLesson[] = [
  mkLesson({
    id: 'lp-2-1',
    level: 2,
    n: 1,
    title: 'Layered arranging: register separation & mixing without mud',
    goal: 'Stack 3–4 guitar tracks that sound wide, clear, and studio-mixed instead of a muddy wall of overlapping strums.',
    minutes: 18,
    drillId: 'lp-d5',
    drillLabel: '▶ Practice This Loop With Me (Register Separation)',
    why: [
      'If you strum big 6-string open chords on Track 1, Track 2, AND Track 3, the low-mid frequencies pile up into mud and everything sounds quieter.',
      'Great loopers think like a **4-piece band**: every track owns its own pitch register (Low, Mid, High) and its own stereo spot (Left, Center, Right).',
    ],
    learn: {
      bullets: [
        '**Track 1 (Rhythm — Center, Mid Register)**: strummed chords or tight riffs on strings 5–2.',
        '**Track 2 (Embellishments — Panned Right, High Register)**: tiny 3-note triads, double-stops, or clean arpeggios above fret 7 on strings 3–1.',
        '**Track 3 (Bass — Center, Low Register)**: single root/fifth notes an octave down (or Auto-Bass).',
        '**Track 4 (Lead — Slight Left, Forward Presence)**: vocal melodies & solos with Lead Ducking ON so the band gently makes space.',
      ],
      body: 'Less is more: a 2-note high triad on Track 2 cuts through a rock mix ten times better than another full barre chord.',
      tip: 'Tap **✨ Auto-Mix** in the Looper bar anytime to reset volumes, pans, and role EQ curves to studio balance.',
    },
    examples: [
      {
        q: 'You already recorded big open Em–C–G–D strums on Track 1. What should you play on Track 2?',
        steps: [
          'Avoid open strings — Track 1 already owns frets 0–3.',
          'Move up to frets 7–12 on the G, B, and high-E strings and pick sparkling high triads or chimey octaves.',
        ],
        answer: 'High-register triads or arpeggios on strings 3–1 above fret 7.',
      },
    ],
    mistakes: [
      { wrong: 'Playing full 6-string chords on two tracks in the exact same fret area.', right: 'Move Track 2 at least 5–7 frets higher and play only 2–3 strings.' },
      { wrong: 'Leaving every track panned dead center.', right: 'Keep Rhythm & Bass centered, pan Embellishments right (+25%) and Lead slightly left (−15%).' },
    ],
    practiceIntro: 'Stack Mid-Register Rhythm (Track 1) + Low Bass Groove (Track 3) and apply Auto-Mix to hear instant separation.',
    goals: [
      { focus: 'Layer Track 1 rhythm with Track 3 bass without frequency clash', taskLabel: 'Stack Rhythm + Bass' },
      { focus: 'Hit Auto-Mix and compare soloing each track', taskLabel: 'Balance with Auto-Mix' },
    ],
    useText: 'Next time you loop a progression, force yourself to play Track 2 using ONLY the top two strings (B and high E) — notice how huge and pro your mix sounds!',
    explainPrompt: 'How do you keep a 4-track guitar loop sounding wide and clear instead of muddy?',
    explainPoints: [
      'Assign each track its own pitch register (low bass, mid rhythm, high triads, singing lead).',
      'Use stereo panning and role tone EQ / Auto-Mix to carve space for each layer.',
    ],
    video: {
      title: 'How to Layer Guitars Without Mud (Register & Voicing Guide)',
      channel: 'Rhett Shull',
      url: 'https://www.youtube.com/results?search_query=rhett+shull+how+to+layer+guitars+without+mud',
      why: 'Shows why small high triads over big open chords make recorded loops sound like an album.',
    },
  }),
  mkLesson({
    id: 'lp-2-2',
    level: 2,
    n: 2,
    title: 'Guitar-to-Bass looping: octave-down, Real Bass & 1-tap Auto-Bass',
    goal: 'Lay down loud, punchy, speaker-friendly basslines that lock your chords and drums together.',
    minutes: 16,
    drillId: 'lp-d6',
    drillLabel: '▶ Practice This Loop With Me (Punchy Basslines)',
    why: [
      'A weak or missing bassline makes even the best riff feel thin. On phone and tablet speakers, pure sub-bass disappears unless it has warm low-mid harmonics.',
      'KGuitar gives you **three ways to nail bass**: play Track 3 with **Bass Octave (−12) + Warm Presence**, convert your Track 3 guitar take to **Real Bass**, or tap **🎸 Auto-Bass** to generate a groove locked to your chords!',
    ],
    learn: {
      bullets: [
        '**Play strictly single notes** when using Bass Octave (−12) — two ringing strings at once cause pitch-shifter wobble.',
        '**Mute with your fretting hand** between notes! Space between bass notes creates bounce and groove.',
        '**Root + 5th + Octave formula**: play the chord root on beat 1, jump up a 5th or octave on the "and" of 2, and walk chromatically into the next bar.',
        '**Auto-Bass shortcut**: when you just want to solo right now, tap **🎸 Auto-Bass** in the top bar for an instant locked electric bassline.',
      ],
      body: 'Think of the bass as the bridge between the Kick drum and your Guitar chords: play *with* the kick drum rhythm, using the root notes of your chords.',
      tip: 'Track 3 now automatically boosts warm 220 Hz & 800 Hz harmonics and raises bass loudness so you hear every note clearly even without big studio speakers.',
    },
    examples: [
      {
        q: 'You recorded a groovy bassline on Track 3 with Bass Octave ON, and one bar sounds warbly. Why?',
        steps: [
          'Check if an open string kept ringing while you played the next note.',
          'Octave-down shifters track single notes cleanly, while overlapping intervals confuse pitch tracking.',
        ],
        answer: 'Mute each bass note cleanly before plucking the next (or switch Track 3 to Real Bass).',
      },
    ],
    mistakes: [
      { wrong: 'Letting bass notes ring together like chords.', right: 'Play crisp, cleanly muted single notes on the low E and A strings.' },
      { wrong: 'Playing busy bass runs over a busy guitar riff.', right: 'Keep the bass simple and locked to the kick drum so the groove hits hard.' },
    ],
    practiceIntro: 'Lay down Track 1 rhythm guitar, then lock in a punchy bassline via Track 3 or 1-tap 🎸 Auto-Bass.',
    goals: [
      { focus: 'Create a tight rhythm riff on Track 1', taskLabel: 'Set Rhythm Foundation' },
      { focus: 'Add a locked bassline (Track 3 or 🎸 Auto-Bass) and check volume balance', taskLabel: 'Lock In Bassline' },
    ],
    useText: 'Try muting Track 1 while Drums + Bass keep playing — if you still nod your head to Drums + Bass alone, your pocket is gold!',
    explainPrompt: 'What two rules make a guitar-recorded bassline sound like a real bassist?',
    explainPoints: [
      'Play strictly single notes with clean muting between them.',
      'Lock the rhythm to the Kick drum using chord roots, fifths, and occasional octaves.',
    ],
    video: {
      title: 'How to Play Killer Basslines on Guitar With a Looper',
      channel: 'Gabe Miller / Guitar Looping',
      url: 'https://www.youtube.com/results?search_query=how+to+loop+bassline+on+guitar+octave+pedal',
      why: 'Great practical phrasing tricks for root-fifth bass grooves on guitar.',
    },
  }),
  mkLesson({
    id: 'lp-2-3',
    level: 2,
    n: 3,
    title: 'Adding Synths, Piano, Strings, Organ & Choir to your guitar loops',
    goal: 'Turn a solo guitar loop into a lush cinematic production using key-locked Chord Pads, AI Follow Chords, and Guitar→Synth conversion.',
    minutes: 18,
    drillId: 'lp-d7',
    drillLabel: '▶ Practice This Loop With Me (Synths & Strings)',
    why: [
      'Modern loop artists like **FKJ, Elise Trouw, and Tash Sultana** blend organic guitar with warm Juno pads, Rhodes electric piano, Hammond organ, and lush orchestral strings.',
      'You don’t need keyboard chops — KGuitar’s **🎹 Synths, Piano & Strings** floating card locks every pad directly to your loop’s exact key!',
    ],
    learn: {
      bullets: [
        '**Way 1 — Key-Locked Chord & Scale Pads**: open **🎹 Synths & Strings**, pick *Juno 106 Pad*, *Grand Piano*, *String Section*, *Hammond Organ*, or *Choir*, and tap chords in time with **● Record Layer**.',
        '**Way 2 — 1-Tap ✨ AI Follow My Chords**: tap *Lush Pad*, *Piano Comp*, *8th Arp*, or *Funk Stabs* to automatically weave voice-led keys/strings right behind your guitar chords.',
        '**Way 3 — Convert Guitar Track → Instrument**: record a melody on Track 2 with your guitar, then convert it non-destructively into **Strings, Piano, Organ, Synth, or Choir**!',
        '**Arpeggiator magic**: turn **Arp ON** on the Chord Pads with *Shimmer Pad* or *Electric Piano* for instant pulsing synthwave/indie sparkle.',
      ],
      body: 'Use sustained sounds (*Strings, Juno Pad, Choir*) sparingly — hold one chord per bar at 40–60% volume underneath your guitar so it feels like warm studio glue rather than competing with your strings.',
      tip: 'Acoustic fingerpicking + *Warm Cellos* or *Shimmer Pad* is an instant tear-jerker combo; funky guitar chops + *Wurlitzer EP* or *Hammond Organ* grooves like a soul band!',
    },
    examples: [
      {
        q: 'You looped an Am–F–C–G acoustic progression and want subtle movie-score warmth behind your solo without learning piano.',
        steps: [
          'Open 🎹 Synths, Piano & Strings from the Looper top bar.',
          'Select "String Section" or "Juno 106 Pad", switch to ✨ AI & Convert, and tap "✨ Lush Pad".',
        ],
        answer: 'AI Follow Chords generates smooth voice-led strings/pads automatically locked to Am–F–C–G.',
      },
    ],
    mistakes: [
      { wrong: 'Stacking busy piano stabs AND busy synth arps over a busy guitar riff.', right: 'Pick ONE texture role: sustained pad for warmth, OR rhythmic piano/organ stabs when the guitar plays sparse lines.' },
    ],
    practiceIntro: 'Lay down an acoustic/fingerstyle foundation on Track 1, then open 🎹 Synths & Strings to weave in a lush Strings or Juno Pad layer.',
    goals: [
      { focus: 'Have a clean chord loop playing on Track 1', taskLabel: 'Load Chord Bed' },
      { focus: 'Add a String Section, Piano, or Juno Pad via 🎹 Synths & Strings', taskLabel: 'Add Synth/Strings Texture' },
    ],
    useText: 'Experiment with recording a simple 4-note guitar arpeggio on Track 2, then open 🎛 FX → Transform Track 2 into **Choir "Aah"** or **Grand Piano**!',
    explainPrompt: 'What are the three ways to add Synths, Piano, or Strings to a guitar loop in KGuitar?',
    explainPoints: [
      'Tap key-locked Chord or Scale Pads live (with optional Arp & Record).',
      'Use 1-tap AI Follow My Chords (Lush Pad, Piano Comp, 8th Arp, Funk Stabs).',
      'Convert any recorded guitar track non-destructively into Piano, Strings, Organ, Synth, or Choir.',
    ],
    video: {
      title: 'How FKJ & Tash Sultana Blend Guitar Loops With Synths & Keys',
      channel: 'Music is Win / Synth + Guitar Looping',
      url: 'https://www.youtube.com/results?search_query=blending+guitar+loops+with+synth+pads+and+keys+tutorial',
      why: 'Shows how subtle pads and Rhodes layers elevate solo guitar loops to full-record depth.',
    },
  }),
  mkLesson({
    id: 'lp-2-4',
    level: 2,
    n: 4,
    title: 'Per-Track Pedalboard FX: sculpting distinct tones per layer',
    goal: 'Apply stackable Drive, Modulation, Tempo-Synced Delay, and Shimmer Reverb individually to Tracks 1–4 so every layer pops.',
    minutes: 18,
    drillId: 'lp-d8',
    drillLabel: '▶ Practice This Loop With Me (Track Pedalboard FX)',
    why: [
      'A classic mistake with simple loopers is putting the same reverb/delay on everything: suddenly your rhythm, bass, and lead wash together into soup.',
      'With KGuitar’s **Per-Track 🎛 FX Pedalboard**, Track 1 can stay tight dry Crunch, Track 2 can float in Stereo Chorus + Dotted-8th Delay + Shimmer, Track 3 stays punchy dry Bass, and Track 4 gets Tube Overdrive + 1/4 Tape Delay!',
    ],
    learn: {
      bullets: [
        '**Dry foundation, wet accents**: keep Bass and core Rhythm relatively dry so the groove hits tight; put big Delays & Shimmer on Track 2 embellishments and Track 4 leads.',
        '**Tempo-Locked Delays**: 1/8, Dotted-8th (U2/ambient cascade), and 1/4 Tape Delay automatically lock to your loop BPM — even when you change Speed!',
        '**1-Tap Presets**: try *Rock Rhythm*, *Funk Auto-Wah*, *Warm Acoustic*, *Ambient Shimmer*, *Soaring Lead*, *Lo-Fi Tape*, and *12-String Sparkle* right on any track.',
        '**Non-Destructive + Bake FX**: tweak pedals live while the loop plays — zero re-recording needed! Tap **Bake FX** only if you want to permanently print pitch/synth effects.',
      ],
      body: 'Contrast is what creates 3D depth in headphones: a crisp, dry rhythm guitar right in your face makes a drenched Shimmer Reverb pad behind it feel ten miles wide.',
      tip: 'Try the **12-String Sparkle** preset (Octave Up + Stereo Chorus) on a simple picked chord layer — it sounds like an instant double-tracked studio acoustic!',
    },
    examples: [
      {
        q: 'Your Track 2 high arpeggios feel thin and dry compared to Track 1 rhythm. Which 2-pedal combo turns Track 2 into a wide ambient halo?',
        steps: [
          'Tap 🎛 FX right on Track 2.',
          'Stack Stereo Chorus (width) + Dotted-8th Delay or Shimmer Reverb (depth) — or tap the 1-tap "Ambient Shimmer" preset.',
        ],
        answer: 'Stereo Chorus + Dotted-8th Delay / Shimmer Reverb (or the Ambient Shimmer preset).',
      },
    ],
    mistakes: [
      { wrong: 'Putting heavy Hall/Shimmer reverb on the Bass track.', right: 'Keep Bass dry and tight (Punchy Bass preset) so low frequencies stay focused.' },
      { wrong: 'Re-recording a track just because you wanted a different distortion or chorus.', right: 'Record clean/natural and dial in live 🎛 FX pedals non-destructively while looping.' },
    ],
    practiceIntro: 'Load Track 2 with high chords, open its 🎛 FX drawer, apply Ambient Shimmer, and sweep pedal intensities live.',
    goals: [
      { focus: 'Open 🎛 FX on Track 2 and engage Ambient Shimmer or Chorus + Dotted-8th Delay', taskLabel: 'Sculpt Track 2 FX' },
      { focus: 'Try contrasting dry Track 1 against wet Track 2', taskLabel: 'Compare Dry vs. Wet Contrast' },
    ],
    useText: 'Try putting **Lo-Fi Tape** on Track 1 for a nostalgic intro, then unmuting crisp **Rock Rhythm** or **Soaring Lead** on Track 4 when the drums kick in!',
    explainPrompt: 'Why should Rhythm and Bass tracks stay drier while Embellishments and Leads get bigger Delays and Reverbs?',
    explainPoints: [
      'Dry rhythm & bass keep the groove punchy and prevent low-end wash.',
      'Wet delays & shimmer on upper layers create 3D contrast and studio depth.',
    ],
    video: {
      title: 'Best Guitar Effects Order & Tone Contrast for Looping',
      channel: 'JHS Pedals / Guitar Effects Guide',
      url: 'https://www.youtube.com/results?search_query=best+guitar+effects+for+looping+pedalboard+order',
      why: 'Covers drive, modulation, and tempo-synced delay contrast across loop layers.',
    },
  }),
]
