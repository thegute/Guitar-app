// Interactive Guided Looping Drills ("Hold My Hand" Coach) for all 16 lessons of the
// Layered Guitar Looping Mastery Course — works BOTH with a real guitar AND away from a guitar
// using synthesized practice clips from practiceKit.ts!
import type { PracticeClipSpec } from './practiceKit'
import type { LoopStation } from './station'

export interface LoopDrillStep {
  id: string
  title: string
  guitarHint: string
  kitHint: string
  /** Optional Away-From-Guitar practice clip to drop with 1 tap */
  clip?: PracticeClipSpec
  /** Optional live check that auto-ticks the step when done in the Looper */
  check?: (st: LoopStation) => boolean
}

export interface LoopDrill {
  id: string
  lessonId: string
  level: 1 | 2 | 3 | 4
  title: string
  goal: string
  bpm: number
  steps: LoopDrillStep[]
}

export const LOOP_DRILLS: LoopDrill[] = [
  // Level 1: Seamless Loops & Timing Foundations
  {
    id: 'lp-d1',
    lessonId: 'lp-1-1',
    level: 1,
    title: 'Zero-Gap Seamless 2-Bar Loop',
    goal: 'Record a tight 2-bar power chord riff with zero awkward pause at the seam.',
    bpm: 96,
    steps: [
      {
        id: 'rec',
        title: 'Lay down Track 1 (2-bar rhythm riff)',
        guitarHint: 'Pick Count-in or Free tempo and record 2 clean bars on Track 1. Keep playing THROUGH beat 1 when closing!',
        kitHint: 'Tap "Drop Practice Clip" to drop a 2-bar Em power-chord riff (with a realistic trailing pause!) onto Track 1.',
        clip: { id: 'c1', label: 'Em Power Riff (with gap)', kind: 'power-riff', track: 0, bars: 2, bpm: 96, rootMidi: 40, minor: true, extraDeadSec: 0.7 },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'trim',
        title: 'Kill the trailing dead gap with ✂ Trim',
        guitarHint: 'Tap "✂ Trim" right on Track 1 to snap the seam razor-tight.',
        kitHint: 'Notice the pause at the end? Tap "✂ Trim" on Track 1 to automatically snip the dead space!',
        check: st => /snipped|trimmed|already tight/i.test(st.note),
      },
      {
        id: 'slow',
        title: 'Practice locking in at 75% Speed',
        guitarHint: 'Tap 75% in the Speed bar and feel how cleanly the loop cycles without changing pitch.',
        kitHint: 'Tap 75% in the Speed bar — listen to the pitch stay identical while the groove slows down.',
        check: st => (st.s.speed ?? 1) < 0.95,
      },
    ],
  },
  {
    id: 'lp-d2',
    lessonId: 'lp-1-2',
    level: 1,
    title: 'Body Percussion Groove Foundation',
    goal: 'Layer a percussive acoustic kick-chuck groove under chords.',
    bpm: 92,
    steps: [
      {
        id: 'perc',
        title: 'Record a 2-bar percussive beat on Track 1',
        guitarHint: 'Thump the guitar bridge on beats 1 & 3 and muted string chuck on beats 2 & 4.',
        kitHint: 'Drop the Body Percussion clip onto Track 1.',
        clip: { id: 'c2a', label: 'Guitar Body Percussion', kind: 'body-perc', track: 0, bars: 2, bpm: 92 },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'chords',
        title: 'Layer warm chords on Track 2',
        guitarHint: 'Record open chords on Track 2 leaving room for the snare chucks on beats 2 & 4.',
        kitHint: 'Drop the Acoustic Strum clip onto Track 2 and notice how they lock in!',
        clip: { id: 'c2b', label: 'Acoustic Strum Layer', kind: 'acoustic-strum', track: 1, bars: 2, bpm: 92, rootMidi: 43, minor: false },
        check: st => !!st.loopOf(1),
      },
    ],
  },
  {
    id: 'lp-d3',
    lessonId: 'lp-1-3',
    level: 1,
    title: 'Smart Auto-Start & Count-In Control',
    goal: 'Dial in finger-click-proof "When I play" sensitivity and count-in discipline.',
    bpm: 100,
    steps: [
      {
        id: 'mode',
        title: 'Switch Start mode to "When I play" + Firm sensitivity',
        guitarHint: 'Tap "When I play", then pick Normal or Firm so placing your fingers never triggers early.',
        kitHint: 'Tap "When I play" and try toggling Light · Normal · Firm sensitivity.',
        check: st => st.s.start === 'play',
      },
      {
        id: 'lay',
        title: 'Record Track 1 cleanly on beat 1',
        guitarHint: 'Arm Track 1, rest your fingers quietly, then hit a confident beat-1 strum.',
        kitHint: 'Drop a 2-bar Funk Chops clip onto Track 1 to audition tight beat-1 alignment.',
        clip: { id: 'c3', label: 'Clean Beat-1 Funk Chops', kind: 'funk-chops', track: 0, bars: 2, bpm: 100, rootMidi: 45, minor: true },
        check: st => !!st.loopOf(0),
      },
    ],
  },
  {
    id: 'lp-d4',
    lessonId: 'lp-1-4',
    level: 1,
    title: 'Adding Drums & Pocket Editing',
    goal: 'Lock a drum beat to your riff using either the Floating Drum Pads or 1-tap AI Beat.',
    bpm: 104,
    steps: [
      {
        id: 'riff',
        title: 'Lay down a 2-bar guitar riff on Track 1',
        guitarHint: 'Record your riff on Track 1.',
        kitHint: 'Drop the Power Chord Riff clip onto Track 1.',
        clip: { id: 'c4', label: 'Rock Power Riff (104 BPM)', kind: 'power-riff', track: 0, bars: 2, bpm: 104, rootMidi: 40, minor: true },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'drums',
        title: 'Open 🥁 Drum Kit and add an AI Beat or tap pads',
        guitarHint: 'Tap "🥁 Drum Kit" in the top bar → tap ✨ AI Beat (or ● Record Pads) and tweak a snare or hi-hat step!',
        kitHint: 'Tap "🥁 Drum Kit" → tap ✨ AI Beat, then toggle Kick/Snare steps on the grid while the riff loops!',
        check: st => st.s.beatOn && st.beat.rows.some(r => r.steps.some(v => v > 0)),
      },
    ],
  },

  // Level 2: Building Full-Band Layered Arrangements
  {
    id: 'lp-d5',
    lessonId: 'lp-2-1',
    level: 2,
    title: 'Register Separation & Mixing Without Mud',
    goal: 'Stack Rhythm, Bass, and High Embellishments in distinct registers with Auto-Mix.',
    bpm: 98,
    steps: [
      {
        id: 'rhy',
        title: 'Track 1: Mid-register chord riff',
        guitarHint: 'Record clean triads or power chords on strings 4–2.',
        kitHint: 'Drop the Acoustic Strum clip on Track 1.',
        clip: { id: 'c5a', label: 'Mid-Register Strum', kind: 'acoustic-strum', track: 0, bars: 2, bpm: 98, rootMidi: 45, minor: true },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'bass',
        title: 'Track 3: Punchy low bassline',
        guitarHint: 'Record root notes on Track 3 (Bass octave ON) or tap 🎸 Auto-Bass.',
        kitHint: 'Drop the Bass Groove clip onto Track 3 — notice the warm bass presence!',
        clip: { id: 'c5b', label: 'Warm Bass Groove', kind: 'bass-groove', track: 2, bars: 2, bpm: 98, rootMidi: 45, minor: true },
        check: st => !!st.loopOf(2) || st.beat.tracks.some(t => t.id === 'loop-auto-bass'),
      },
      {
        id: 'mix',
        title: 'Balance the band with Auto-Mix',
        guitarHint: 'Tap Auto-Mix in the top mixer bar and adjust Pan/Vol if needed.',
        kitHint: 'Tap Auto-Mix to hear instant pro stereo separation & punch.',
        check: st => /auto-mix/i.test(st.note),
      },
    ],
  },
  {
    id: 'lp-d6',
    lessonId: 'lp-2-2',
    level: 2,
    title: 'Guitar-to-Bass Octave & Auto-Bass Groove',
    goal: 'Create a tight, loud bassline that punches cleanly on any speaker.',
    bpm: 102,
    steps: [
      {
        id: 'riff',
        title: 'Lay down Track 1 rhythm guitar',
        guitarHint: 'Record a 2-bar chord groove on Track 1.',
        kitHint: 'Drop the Funk Chops clip onto Track 1.',
        clip: { id: 'c6', label: 'Funk Rhythm Riff', kind: 'funk-chops', track: 0, bars: 2, bpm: 102, rootMidi: 40, minor: true },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'autobass',
        title: 'Add a locked bassline (Track 3 or 🎸 Auto-Bass)',
        guitarHint: 'Record simple root-5th notes on Track 3 (or tap 🎸 Auto-Bass for an instant AI groove).',
        kitHint: 'Tap "🎸 Auto-Bass" in the toolbar and hear a tight bassline lock straight onto your riff!',
        check: st => !!st.loopOf(2) || st.beat.tracks.some(t => t.id === 'loop-auto-bass'),
      },
    ],
  },
  {
    id: 'lp-d7',
    lessonId: 'lp-2-3',
    level: 2,
    title: 'Adding Synths, Piano & Strings Layers',
    goal: 'Enrich your guitar loop with Lush Pads, Rhodes, Organ, or Strings.',
    bpm: 88,
    steps: [
      {
        id: 'base',
        title: 'Lay down an acoustic or clean guitar foundation',
        guitarHint: 'Record 2 bars of fingerpicked or strummed chords on Track 1.',
        kitHint: 'Drop the Fingerstyle Arpeggio clip onto Track 1.',
        clip: { id: 'c7', label: 'Fingerstyle Arpeggio', kind: 'fingerstyle-arp', track: 0, bars: 2, bpm: 88, rootMidi: 43, minor: false },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'synth',
        title: 'Open 🎹 Synths & Strings and add a Pad or Piano layer',
        guitarHint: 'Tap "🎹 Synths & Strings" → pick Strings or Juno 106 Pad → tap ✨ Lush Pad (or play Chord Pads live!).',
        kitHint: 'Tap "🎹 Synths & Strings" → pick String Section or Shimmer Pad → tap ✨ AI & Convert → ✨ Lush Pad!',
        check: st => st.beat.tracks.some(t => t.id.startsWith('loop-layer-') || t.id.startsWith('loop-keys-')),
      },
    ],
  },
  {
    id: 'lp-d8',
    lessonId: 'lp-2-4',
    level: 2,
    title: 'Per-Track Pedalboard Tone Sculpting',
    goal: 'Use independent per-track FX so every layer has its own unmistakable color.',
    bpm: 95,
    steps: [
      {
        id: 't1',
        title: 'Load Track 1 rhythm + Track 2 high shimmer layer',
        guitarHint: 'Record rhythm on Track 1 and high triad picks on Track 2.',
        kitHint: 'Drop the Ambient Swell clip onto Track 2 (and Strum on Track 1).',
        clip: { id: 'c8', label: 'High Ambient Chords', kind: 'ambient-swell', track: 1, bars: 2, bpm: 95, rootMidi: 45, minor: true },
        check: st => !!st.loopOf(1),
      },
      {
        id: 'fx',
        title: 'Open 🎛 FX on Track 2 and apply Ambient Shimmer or Chorus + Dotted-8th',
        guitarHint: 'Tap "🎛 FX" on Track 2 → try the "Ambient Shimmer" preset or stack Chorus + Dotted-8th Delay!',
        kitHint: 'Tap "🎛 FX" on Track 2 → tap the "Ambient Shimmer" preset and slide intensity up/down live!',
        check: st => (st.s.tracks[1].fx?.length ?? 0) > 0,
      },
    ],
  },

  // Level 3: Songcraft, Dynamic Scenes & Soloing Over Your Loop
  {
    id: 'lp-d9',
    lessonId: 'lp-3-1',
    level: 3,
    title: 'Verse → Chorus Songcraft (Copy A → B)',
    goal: 'Clone Part A into Part B and transform Part B into a lifting Chorus.',
    bpm: 100,
    steps: [
      {
        id: 'partA',
        title: 'Build your Part A (Verse) groove on Track 1',
        guitarHint: 'Record a relaxed 2-bar verse riff in Part A.',
        kitHint: 'Drop the Acoustic Strum Verse clip onto Track 1 in Part A.',
        clip: { id: 'c9', label: 'Part A Verse Groove', kind: 'acoustic-strum', track: 0, bars: 2, bpm: 100, rootMidi: 43, minor: false },
        check: st => !!st.loopOf(0, 'A'),
      },
      {
        id: 'copy',
        title: 'Tap "Copy A→B" to clone your Verse into Part B',
        guitarHint: 'Tap "Copy A→B" next to the Part A/B switch — you are now editing Part B!',
        kitHint: 'Tap "Copy A→B" in the top bar — now add crunch FX or a lead layer in Part B for a huge Chorus lift!',
        check: st => !!st.loopOf(0, 'B'),
      },
    ],
  },
  {
    id: 'lp-d10',
    lessonId: 'lp-3-2',
    level: 3,
    title: 'Live Jam Scenes & Dramatic Breakdowns',
    goal: 'Drop the band down to Drums & Bass and explode back into Full Band on beat 1.',
    bpm: 106,
    steps: [
      {
        id: 'layers',
        title: 'Have Track 1 (Rhythm) + Track 3 (Bass) playing',
        guitarHint: 'Record Rhythm on Track 1 and Bass on Track 3.',
        kitHint: 'Drop the Power Riff on Track 1 and tap 🎸 Auto-Bass.',
        clip: { id: 'c10', label: 'Driving Rock Riff', kind: 'power-riff', track: 0, bars: 2, bpm: 106, rootMidi: 40, minor: true },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'breakdown',
        title: 'Hit the "Breakdown" Scene, then slam back to "Full Band"',
        guitarHint: 'Tap Breakdown in the Scenes bar for 2 bars, then tap Full Band right on beat 1!',
        kitHint: 'Tap "Breakdown" in the Scenes bar, feel the tension, then tap "Full Band"!',
        check: st => st.s.scene === 'breakdown' || st.s.scene === 'solo' || st.s.scene === 'guitarOnly',
      },
    ],
  },
  {
    id: 'lp-d11',
    lessonId: 'lp-3-3',
    level: 3,
    title: 'Smart Key Soloing & Floating 3D Hand Licks',
    goal: 'Detect your loop key, load a legendary lick into the muted 3D Hand, and solo over your riff.',
    bpm: 96,
    steps: [
      {
        id: 'riff',
        title: 'Have a riff looping on Track 1',
        guitarHint: 'Record your jam riff on Track 1.',
        kitHint: 'Drop the Em Power Riff onto Track 1.',
        clip: { id: 'c11', label: 'Em Jam Backing Riff', kind: 'power-riff', track: 0, bars: 2, bpm: 96, rootMidi: 40, minor: true },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'detect',
        title: 'Tap 🎯 Detect Key & Style and load a lick into the 3D Hand',
        guitarHint: 'Scroll to Smart Solo & Licks → tap "✋ 3D Hand" on any suggested lick! It stays muted so you follow visually.',
        kitHint: 'Tap "🎯 Detect Key & Style" → tap "✋ 3D Hand" on a suggested lick, and toggle 🔊 Lick Audio if you want to hear it!',
        check: st => !!st.s.detected,
      },
    ],
  },
  {
    id: 'lp-d12',
    lessonId: 'lp-3-4',
    level: 3,
    title: 'Multi-Length Poly-Loops (2-Bar + 4-Bar + 8-Bar)',
    goal: 'Layer a hypnotic 2-bar groove under a sweeping 4-bar melody.',
    bpm: 92,
    steps: [
      {
        id: 'short',
        title: 'Lay down a 2-bar foundation on Track 1',
        guitarHint: 'Record a 2-bar groove on Track 1.',
        kitHint: 'Drop a 2-bar Fingerstyle clip on Track 1.',
        clip: { id: 'c12a', label: '2-Bar Foundation', kind: 'fingerstyle-arp', track: 0, bars: 2, bpm: 92, rootMidi: 45, minor: true },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'long',
        title: 'Layer a 4-bar melody on Track 4',
        guitarHint: 'Pick "4 bars" on Track 4 and record a sweeping counter-melody across twice the cycle.',
        kitHint: 'Drop the 4-bar Lead Melody clip onto Track 4 and watch Track 1 cycle twice per Track 4 pass!',
        clip: { id: 'c12b', label: '4-Bar Lead Melody', kind: 'lead-melody', track: 3, bars: 4, bpm: 92, rootMidi: 45, minor: true },
        check: st => !!st.loopOf(3),
      },
    ],
  },

  // Level 4: Pro Live Performance, Soundscapes & Mastering
  {
    id: 'lp-d13',
    lessonId: 'lp-4-1',
    level: 4,
    title: 'Ambient Shimmer Swells & Reverse/Half-Speed Soundscapes',
    goal: 'Create cinematic film-score textures with Shimmer Reverb, Half-Speed, and Reverse.',
    bpm: 76,
    steps: [
      {
        id: 'swell',
        title: 'Lay down sustained ambient chords on Track 1',
        guitarHint: 'Swell slow major7 or minor9 chords with your guitar volume knob on Track 1.',
        kitHint: 'Drop the Ambient Swell clip onto Track 1.',
        clip: { id: 'c13', label: 'Ambient Chord Swells', kind: 'ambient-swell', track: 0, bars: 2, bpm: 76, rootMidi: 40, minor: true },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'tex',
        title: 'Engage Ambient Shimmer FX + Reverse or Half-Speed',
        guitarHint: 'Open 🎛 FX → Ambient Shimmer, then open More → tap Backwards or Half speed!',
        kitHint: 'Open 🎛 FX on Track 1 → Ambient Shimmer, then open More → try Backwards or Half speed!',
        check: st => st.s.tracks[0].rev || st.s.tracks[0].half || (st.s.tracks[0].fx?.some(f => f.id === 'shimmer') ?? false),
      },
    ],
  },
  {
    id: 'lp-d14',
    lessonId: 'lp-4-2',
    level: 4,
    title: 'Hands-Free Footswitch & Live Stutter Choreography',
    goal: 'Practice seamless hands-free recording, undo, A/B switching, and Fade-Out endings.',
    bpm: 100,
    steps: [
      {
        id: 'jam',
        title: 'Start a groove on Track 1',
        guitarHint: 'Record Track 1 with your pedal or Record button.',
        kitHint: 'Drop the Rock Riff clip onto Track 1.',
        clip: { id: 'c14', label: 'Stage Jam Riff', kind: 'power-riff', track: 0, bars: 2, bpm: 100, rootMidi: 45, minor: true },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'fade',
        title: 'Finish like a record with 2-bar Studio Fade-Out',
        guitarHint: 'While playing, tap "Fade 2b" in the top transport bar to fade the entire band out smoothly.',
        kitHint: 'Tap "Fade 2b" in the top bar and hear the full mix glide cleanly to silence!',
        check: st => /fading out/i.test(st.note) || st.fadeAt !== null,
      },
    ],
  },
  {
    id: 'lp-d15',
    lessonId: 'lp-4-3',
    level: 4,
    title: '4-Bar Solo Dashcam & Improvising Catch-All',
    goal: 'Never lose a magic improvised take — capture your best 4 bars onto Track 4.',
    bpm: 96,
    steps: [
      {
        id: 'bed',
        title: 'Start a looping jam bed on Track 1',
        guitarHint: 'Record your jam bed on Track 1.',
        kitHint: 'Drop the Funk Chops bed onto Track 1.',
        clip: { id: 'c15a', label: 'Improvisation Backing Bed', kind: 'funk-chops', track: 0, bars: 2, bpm: 96, rootMidi: 40, minor: true },
        check: st => !!st.loopOf(0),
      },
      {
        id: 'solo',
        title: 'Improvise freely, then keep your favorite take on Track 4',
        guitarHint: 'Jam over the loop, then tap "🎬 Keep Last 4 Bars" whenever you nail a great phrase!',
        kitHint: 'Drop the Lead Melody onto Track 4 (or tap 🎲 Solo Idea for a fresh improv challenge).',
        clip: { id: 'c15b', label: 'Captured 4-Bar Solo Take', kind: 'lead-melody', track: 3, bars: 4, bpm: 96, rootMidi: 40, minor: true },
        check: st => !!st.loopOf(3),
      },
    ],
  },
  {
    id: 'lp-d16',
    lessonId: 'lp-4-4',
    level: 4,
    title: 'Complete 4-Track Live Production & WAV Release',
    goal: 'Assemble Rhythm, Harmony, Bass, Lead + Drums, save to My Loops, and export a WAV mix.',
    bpm: 102,
    steps: [
      {
        id: 't1',
        title: 'Layer Track 1 (Rhythm) + Track 3 (Bass)',
        guitarHint: 'Record Rhythm on Track 1 and Bass on Track 3.',
        kitHint: 'Drop the Acoustic Strum clip on Track 1 and tap 🎸 Auto-Bass.',
        clip: { id: 'c16a', label: 'Full Song Rhythm', kind: 'acoustic-strum', track: 0, bars: 2, bpm: 102, rootMidi: 43, minor: false },
        check: st => !!st.loopOf(0),
      },
      {
        id: 't4',
        title: 'Add a melodic hook on Track 4',
        guitarHint: 'Record a lead melody hook on Track 4.',
        kitHint: 'Drop the Lead Melody clip onto Track 4.',
        clip: { id: 'c16b', label: 'Song Lead Hook', kind: 'lead-melody', track: 3, bars: 2, bpm: 102, rootMidi: 43, minor: false },
        check: st => !!st.loopOf(3),
      },
      {
        id: 'save',
        title: 'Save your finished loop to 💾 My Loops',
        guitarHint: 'Tap "💾 My Loops" in the top bar → Save Session (and optionally Export WAV Mix!).',
        kitHint: 'Tap "💾 My Loops" → Save Session to keep your masterpiece permanently!',
        check: st => /saved|exported/i.test(st.note),
      },
    ],
  },
]

export const drillById = (id: string) => LOOP_DRILLS.find(d => d.id === id)

let activeId: string | null = null
const listeners = new Set<() => void>()

export function activeLoopDrill(): LoopDrill | null {
  return activeId ? drillById(activeId) ?? null : null
}

export function setActiveLoopDrill(id: string | null) {
  activeId = id
  listeners.forEach(f => f())
}

export function onLoopDrill(f: () => void) {
  listeners.add(f)
  return () => { listeners.delete(f) }
}
