// Legends Signature Must-Know Licks Pack (60 iconic guitarist-credited signature moves across Rock, Metal,
// Blues, Blues-Pop, Funk, Neo-Soul, Jazz, Fingerstyle, Acoustic, Bluegrass, Prog & Reggae).
// Written in KGuitar's compact parseLick notation (1=high E .. 6=low E) so every lick plays, transposes,
// and animates the Floating 3D Ghost Hand cleanly! Appended at the end of LICKS in library.ts.
import type { LickStyleId } from './styles'

export interface LegendLick {
  id: string
  style: LickStyleId
  name: string
  level: 1 | 2 | 3
  kind: 'lick' | 'arpeggio' | 'run' | 'riff' | 'ending' | 'double-stop' | 'turnaround'
  ref: string
  minor?: boolean
  chord?: string
  meter?: number
  bpm?: number
  tab: string
  must: {
    about: string
    steps: string[]
    tip: string
    use: string
    goal: number
  }
}

const L = (
  style: LickStyleId,
  ref: string,
  list: (Omit<LegendLick, 'style' | 'ref'> & { ref?: string })[],
  minor?: boolean,
): LegendLick[] =>
  list.map(x => ({
    ...x,
    style,
    ref: x.ref ?? ref,
    minor: x.minor ?? minor,
  }))

export const LEGENDS_LICKS: LegendLick[] = [
  // ───────────────────────── Classic Rock & Arena Legends (12)
  ...L('rock', 'E', [
    {
      id: 'leg-rk-slash-bend', name: 'Slash minor-pentatonic vocal climb & bend', level: 2, kind: 'lick', chord: 'Em | C', bpm: 108, minor: true,
      tab: 'e 4:12 4:14 3:12 3:14 2:12 2:15 1:12 1:15b | e 1:15r 1:12 h 1:12~ q r',
      must: {
        about: 'Slash’s singing Les Paul lead voice: climbs straight up E minor pentatonic box 1 and leans into a dramatic whole-step bend on the high E.',
        steps: ['Walk up D 12–14 and G 12–14 with crisp alternate picking.', 'Cross to B 12–15 and high E 12.', 'Bend E 15 up a full step to A, release to 15, pull back to 12 with wide vibrato.'],
        tip: 'Support your ring finger with fingers 1 and 2 behind fret 15 so the bend stays dead in tune.',
        use: 'Over rock power-chord loops in Em or chorus solo peaks.', goal: 112,
      },
    },
    {
      id: 'leg-rk-slash-bluesy', name: 'Slash blues-scale double-bend turnaround', level: 2, kind: 'lick', chord: 'Am | G', ref: 'A', bpm: 100, minor: true,
      tab: 'q 3:7b e 2:5 3:7 q 2:8b 2:8b | e 2:8r 2:5 3:7 h 3:5~ e r',
      must: {
        about: 'Classic Slash blues-rock hook: pairs a G-string unison bend with a crying double bend on the B string.',
        steps: ['Bend G 7 up to A while barring B 5 with your index finger.', 'Grab B 8 and bend it twice up to A, releasing smoothly to 5.', 'Resolve on G 7 → 5 with thick vibrato.'],
        tip: 'Let the second bend hang a split second at the top before dropping down.',
        use: 'Over minor rock ballads and 4-chord power-chord vamps.', goal: 104,
      },
    },
    {
      id: 'leg-rk-gilmour-soar', name: 'David Gilmour lyrical double-stop & bloom bend', level: 2, kind: 'lick', chord: 'Em | G', bpm: 72, minor: true,
      tab: 'e 3:12 3:14 2:12 q. 2:15b q 1:12~ | q 2:15b e 2:15r h 2:12~ e r',
      must: {
        about: 'David Gilmour’s spacious phrasing: just a handful of notes with surgical pitch bends and vocal breathing room.',
        steps: ['Slide softly into G 12–14, then B 12.', 'Bend B 15 slowly up a whole step, then strike high E 12 to let it ring like a bell.', 'Re-bend B 15, slowly let it fall back to 15, and settle on B 12.'],
        tip: 'Play this with Delay + Hall Reverb on your track — space IS the melody.',
        use: 'Over slow rock ballads and atmospheric minor loops.', goal: 76,
      },
    },
    {
      id: 'leg-rk-gilmour-minor', name: 'David Gilmour aching 9th-degree cry', level: 2, kind: 'lick', chord: 'Dm | C', ref: 'D', bpm: 68, minor: true,
      tab: 'e 3:10 q 3:12b e 2:10 h 2:13b~ | e 2:13 2:12 h 2:10~ q r',
      must: {
        about: 'Gilmour’s signature trick: mixing the natural 9th (E) and natural 6th (B) into minor pentatonic for instant emotional lift.',
        steps: ['Start on G 10 and bend G 12 up a whole step.', 'Land on B 10 then bend B 13 up to the root D with slow vibrato.', 'Walk gently down 13 → 12 → 10 to melt into the chord.'],
        tip: 'Keep the vibrato slow and even — think of a singer holding a long note.',
        use: 'Over Dm, Am, or Em slow loops with reverb.', goal: 72,
      },
    },
    {
      id: 'leg-rk-evh-tap', name: 'Eddie Van Halen classic tapping triplet climb', level: 3, kind: 'run', chord: 'Am | G', ref: 'A', bpm: 126, minor: true,
      tab: 't 2:12t 2:5p 2:8h 2:12t 2:5p 2:8h 2:13t 2:5p 2:8h 2:13t 2:5p 2:8h | t 2:15t 2:5p 2:8h 2:15t 2:5p 2:8h h 2:15~',
      must: {
        about: 'EVH’s iconic right-hand tapping motif: keeps left fingers anchored on frets 5 and 8 while the tapping finger walks up the melody.',
        steps: ['Anchor index on B 5 and pinky/ring on B 8.', 'Tap fret 12 with your picking hand, pull off cleanly to 5, then hammer 8.', 'Move the tapped note up 12 → 13 → 15 while keeping the triplets dead even.'],
        tip: 'Pull your tapping finger slightly sideways off the string (like plucking) so every note is equally loud.',
        use: 'High-energy rock/metal solo climaxes.', goal: 132,
      },
    },
    {
      id: 'leg-rk-evh-legato', name: 'Eddie Van Halen fiery 3-note legato burst', level: 3, kind: 'run', chord: 'E5', bpm: 130, minor: true,
      tab: 's 1:12 1:15h 1:12p 2:15 2:12p 2:15h 2:12p 3:14 3:12p 3:14h 3:12p 4:14 q 4:12 | h 4:14~ h r',
      must: {
        about: 'Fluid Van Halen descending legato flurry that rockets down box 1 in one breath.',
        steps: ['Pick high E 12, hammer 15, pull back to 12.', 'Roll immediately onto B 15–12–15–12 with one pick stroke.', 'Finish on G 14–12–14–12 into D 14 with a snarling vibrato.'],
        tip: 'Keep your left hand relaxed and close to the frets for speed without tension.',
        use: 'Fast rock & hard-rock loops at 110–140 BPM.', goal: 136,
      },
    },
    {
      id: 'leg-rk-angus-stomp', name: 'Angus Young gritty major/minor rock punch', level: 1, kind: 'lick', chord: 'A5 | G5', ref: 'A', bpm: 120, minor: true,
      tab: 'q 3:7b e 1:5+2:5 2:8 2:5 3:7 3:5 3:6h | h 4:7~ h r',
      must: {
        about: 'Pure AC/DC bite: blends minor pentatonic grit with that cheeky major 3rd hammer (5→6 on G) right onto the root.',
        steps: ['Bend G 7 up to A, hit the high E/B 5 mini-barre.', 'Pop B 8 → 5, then G 7 → 5.', 'Hammer G 5 to 6 (C#!) and slam down onto D 7 (A).'],
        tip: 'Hit that G 5→6 hammer with attitude — it gives classic rock its swagger.',
        use: 'Over A5 / E5 / G5 power-chord riffs.', goal: 124,
      },
    },
    {
      id: 'leg-rk-page-triplets', name: 'Jimmy Page repeating pentatonic pull-off frenzy', level: 2, kind: 'run', chord: 'Am | G', ref: 'A', bpm: 118, minor: true,
      tab: 't 1:8 1:5p 2:8 1:8 1:5p 2:8 1:8 1:5p 2:8 1:8 1:5p 2:8 | h 2:8b~ h r',
      must: {
        about: 'Jimmy Page’s electrifying 3-note repeating cyclone that builds huge tension before exploding into a B-string bend.',
        steps: ['Pick E 8, pull off to 5, then pick B 8 (down-pull-up).', 'Loop that 3-note cell four times, building intensity.', 'Launch B 8 up a whole step to A and hold!'],
        tip: 'Keep your index finger glued across E 5 and B 5 so your hand never shifts.',
        use: 'Building intensity over driving 4-bar rock loops.', goal: 126,
      },
    },
    {
      id: 'leg-rk-hendrix-voicing', name: 'Jimi Hendrix soulful R&B chord-embellishment fill', level: 2, kind: 'double-stop', chord: 'G | Em', ref: 'G', bpm: 84, minor: false,
      tab: 'q 4:5 e 3:4+2:3 2:5h 2:3p 3:4 2:3 3:4 | e 3:2 3:4h 3:2p h 4:5~ e r',
      must: {
        about: 'Hendrix’s signature ballad magic (Little Wing / Wind Cries Mary spirit): wraps melodic hammer-ons right inside a movable chord grip.',
        steps: ['Anchor the G chord at fret 3–5 (D 5, G 4, B 3).', 'Hammer B 3→5→3 while G 4 keeps ringing underneath.', 'Walk down G 2→4→2 into D 5 for a warm landing.'],
        tip: 'Let the adjacent strings ring together like a tiny choir.',
        use: 'Over clean ballad loops and slow rock chord progressions.', goal: 88,
      },
    },
    {
      id: 'leg-rk-knopfler-triplets', name: 'Mark Knopfler fingerpicked arpeggio cascade', level: 2, kind: 'arpeggio', chord: 'Dm | C | Bb', ref: 'D', bpm: 118, minor: true,
      tab: 'e 1:13 1:10p 2:10 3:10 1:12 1:8p 2:8 3:9 | e 1:10 1:6p 2:6 h 3:7~ e r',
      must: {
        about: 'Mark Knopfler’s crisp fingerstyle-on-Strat triad cascade (Sultans spirit): dances down Dm → C → Bb triads with snappy pull-offs.',
        steps: ['Pluck high E 13 with your middle finger, pull off to 10, then roll B 10 and G 10.', 'Slide down two frets to the C major triad (12–8 / 8 / 9).', 'Slide down two more frets to the Bb major triad (10–6 / 6 / 7).'],
        tip: 'Try plucking with thumb & fingers (no pick!) for that glassy snap.',
        use: 'Over descending minor rock progressions (Dm–C–Bb or Am–G–F).', goal: 124,
      },
    },
    {
      id: 'leg-rk-santana-dorian', name: 'Carlos Santana singing Dorian sustain melody', level: 2, kind: 'lick', chord: 'Am7 | D7', ref: 'A', bpm: 98, minor: true,
      tab: 'e 3:7 3:9 2:8 q. 2:10b q 2:10 | e 2:8 2:7 2:8h 2:7p h 3:9~',
      must: {
        about: 'Carlos Santana’s unmistakable Latin-rock melody voice: leans right onto the sweet Dorian 6th (F# on B fret 7).',
        steps: ['Slide smoothly into G 7–9, then B 8.', 'Bend B 10 up a full step to B with rich, singing sustain.', 'Walk down 10 → 8 → 7 (the Dorian magic note!) and settle on G 9.'],
        tip: 'Use the neck pickup + warm overdrive and hold that B 10 bend like a horn.',
        use: 'Over Am–D7 or Em–A7 Latin/Dorian grooves.', goal: 102,
      },
    },
    {
      id: 'leg-rk-allman-harmony', name: 'Duane Allman soaring Southern-rock major pentatonic', level: 2, kind: 'lick', chord: 'G | C', ref: 'G', bpm: 108, minor: false,
      tab: 'e 3:7 3:9 2:8 2:10 h 2:12~ | e 2:10 2:12h 2:10p 2:8 3:9 q. 3:7~',
      must: {
        about: 'Joyful, singing Southern-rock major pentatonic phrase (Allman Brothers / Dickey Betts spirit) that glides up the neck effortlessly.',
        steps: ['Slide into G 7–9 and glide onto B 8–10–12.', 'Give B 12 a warm vibrato, then trill 10→12→10.', 'Step down B 8 → G 9 → G 7 (D) cleanly.'],
        tip: 'Works amazingly harmonized a 3rd higher on Track 2 of your looper!',
        use: 'Over upbeat major rock, country-rock, and jam-band loops.', goal: 112,
      },
    },
  ], true),

  // ───────────────────────── Metal & Shred Legends (12)
  ...L('metal', 'E', [
    {
      id: 'leg-mt-hetfield-gallop', name: 'James Hetfield surgical downpicked power-chord gallop', level: 2, kind: 'riff', chord: 'E5 | G5 | F#5', bpm: 142, minor: true,
      tab: 'e 6:0 6:0 6:0 6:0+5:2+4:2 6:0 6:0 6:3+5:5+4:5 6:0 | e 6:0 6:2+5:4+4:4 6:0 6:0 h 6:0+5:2+4:2',
      must: {
        about: 'Tight thrash rhythm riffing (Hetfield style): razor-sharp palm-muted open E chugs punctuated by snarling G5 and F#5 stabs.',
        steps: ['Palm-mute the low E open chugs tightly right near the bridge.', 'Lift your palm completely on the E5, G5, and F#5 power chords so they bark.', 'Keep your wrist loose and snappy for consistent downstrokes.'],
        tip: 'Lay this on Looper Track 1 with Crunch Amp FX, then jam E minor pentatonic over it!',
        use: 'Instant metal/rock Track 1 backing riff.', goal: 152,
      },
    },
    {
      id: 'leg-mt-hammett-climb', name: 'Kirk Hammett high-neck wah pentatonic sprint', level: 2, kind: 'run', chord: 'Em | D', bpm: 138, minor: true,
      tab: 's 1:12 1:15h 1:12p 2:15 1:12 1:15h 1:12p 2:15 q 1:15b~ q 1:12~',
      must: {
        about: 'High-octane Kirk Hammett 12th-position pentatonic burst — killer with Auto-Wah + Tube Overdrive on Track 4!',
        steps: ['Hammer-pull high E 12–15–12 fast and cleanly.', 'Catch B 15 with an upstroke, bounce back to E 12.', 'Launch E 15 up a full step with wild metal vibrato.'],
        tip: 'Turn on Auto-Wah + Overdrive on your looper lead track to make this scream.',
        use: 'Over fast E5 / D5 / C5 metal and hard-rock loops.', goal: 148,
      },
    },
    {
      id: 'leg-mt-rhoads-dim', name: 'Randy Rhoads neoclassical harmonic-minor climb', level: 3, kind: 'arpeggio', chord: 'Em | B7', bpm: 126, minor: true,
      tab: 'e 3:9 3:11 3:12 2:10 2:12 1:11 1:12 1:15 | e 1:14 1:12 h 1:12~ q r',
      must: {
        about: 'Randy Rhoads’ classical elegance meets metal fire: sneaks in the dramatic leading tone D# (fret 11 on high E) right before resolving to E.',
        steps: ['Walk up G 9–11–12 and B 10–12 with crisp alternate picking.', 'Hit that razor-sharp D# on E 11 → E 12.', 'Crown the top with E 15 → 14 → 12 and classical vibrato.'],
        tip: 'Accent E 11 (D#) right over the V chord (B5 or B7) for maximum chills.',
        use: 'Over Em–C–D–B5 metal & neoclassical loops.', goal: 134,
      },
    },
    {
      id: 'leg-mt-zakk-wide', name: 'Zakk Wylde wide-stretch pentatonic machine gun', level: 3, kind: 'run', chord: 'Em', bpm: 132, minor: true,
      tab: 's 3:12 3:14 3:16 3:14 3:12 4:14 4:12 5:14 5:12 6:15 q. 6:12~',
      must: {
        about: 'Zakk Wylde’s ferocious wide-interval pentatonic blitz: 3 notes on the G string followed by aggressive low-string pick attack.',
        steps: ['Stretch 1–2–4 across G 12–14–16–14–12.', 'Pick every single note hard down through D 14–12 and A 14–12.', 'Finish on low E 15 → 12 with a pinched growl.'],
        tip: 'Angle your pick slightly and dig in — this lick lives on raw right-hand attack.',
        use: 'Heavy rock and metal loops in Em.', goal: 140,
      },
    },
    {
      id: 'leg-mt-iommi-riff', name: 'Tony Iommi ominous low-E power groove', level: 1, kind: 'riff', chord: 'E5 | G5 | A5', bpm: 96, minor: true,
      tab: 'q 6:0+5:2 6:3+5:5 e 6:5+5:7 6:6+5:8 q 6:5+5:7 | e 6:3+5:5 6:5+5:7 6:3+5:5 q. 6:0+5:2~ q r',
      must: {
        about: 'Heavy doom-rock foundational riffing (Sabbath spirit): adds the dark b5 tritone (fret 6) between A5 and G5.',
        steps: ['Slide power chords solidly E5 → G5 → A5.', 'Jab quickly up to the dark Bb5 (fret 6) and back to A5.', 'Walk back down G5 → A5 → G5 → E5 with heavy vibrato.'],
        tip: 'Drop Vintage Fuzz + Hall Reverb on Track 1 for huge arena weight.',
        use: 'Slow, heavy 90–105 BPM rock/metal loops.', goal: 102,
      },
    },
    {
      id: 'leg-mt-satriani-lydian', name: 'Joe Satriani soaring Lydian legato glide', level: 3, kind: 'lick', chord: 'Gmaj7 | A/G', ref: 'G', bpm: 112, minor: false,
      tab: 'e 2:12 2:14h 2:15h 1:12 1:14h 1:15h 1:14p 1:12p | h 2:15~ h r',
      must: {
        about: 'Joe Satriani’s dreamy, sci-fi Lydian sound: uses the #4 (C# on B 14) for an uplifting floating feel.',
        steps: ['Hammer smoothly across B 12–14–15 with a single pick stroke.', 'Cross to high E 12–14–15–14–12 with liquid legato.', 'Land on B 15 with wide singing vibrato.'],
        tip: 'Add Dotted-8th Delay + Overdrive to make every legato note shimmer.',
        use: 'Over dreamy major rock loops (G – A/G or C – D/C).', goal: 120,
      },
    },
    {
      id: 'leg-mt-vai-slide', name: 'Steve Vai expressive octave slide & bloom', level: 3, kind: 'lick', chord: 'Em9', bpm: 100, minor: true,
      tab: 'e 2:12 2:15/ 1:12 1:15/~ 1:14 1:15h 1:14p 1:12 | e 2:15 h 2:12~ q. r',
      must: {
        about: 'Steve Vai’s vocal slide phrasing: scoops cleanly into upper chord extensions (9th & minor 3rd) with effortless grace.',
        steps: ['Slide B 12→15, then immediately jump to high E 12→15.', 'Flutter a quick 14–15–14 grace trill on the high E.', 'Glide back down E 12 → B 15 → B 12.'],
        tip: 'Let the slide itself sing — don’t rush from fret 12 to 15.',
        use: 'Over atmospheric minor rock/fusion loops.', goal: 108,
      },
    },
    {
      id: 'leg-mt-eric-johnson', name: 'Eric Johnson cascading pentatonic fives', level: 3, kind: 'run', chord: 'Em | D', bpm: 116, minor: true,
      tab: 's 1:15 1:12 2:15 2:12 3:14 2:15 2:12 3:14 3:12 4:14 3:14 3:12 4:14 4:12 5:14 5:12 | h 5:12~ h r',
      must: {
        about: 'Eric Johnson’s famous waterfall of 5-note pentatonic groupings that roll smoothly across the strings.',
        steps: ['Play high E 15–12, B 15–12, G 14 as one flowing 5-note wave.', 'Shift down a string and repeat the exact 5-note cascade.', 'Keep every note warm, round, and connected with zero harsh pick scrape.'],
        tip: 'Try rolling back your guitar tone knob slightly + 1/4 Tape Delay for violin-like smoothness.',
        use: 'Over melodic rock and blues-rock loops.', goal: 128,
      },
    },
    {
      id: 'leg-mt-dimebag-chug', name: 'Groove-metal chromatic stomp & bite', level: 2, kind: 'riff', chord: 'E5', bpm: 114, minor: true,
      tab: 's 6:0 6:0 6:0 6:0 e 5:5 5:7h s 6:0 6:0 6:0 6:0 e 5:6 5:5p | e 6:7 6:6 6:5 h 6:3~ e r',
      must: {
        about: 'Swaggering groove-metal riff built on tight triplets and a snarling chromatic walkdown on the low E.',
        steps: ['Hit three tight palm-muted open E chugs, then hammer A 5→7.', 'Repeat three chugs and snap A 6→5.', 'Stomp down E 7–6–5–3 with heavy vibrato on fret 3.'],
        tip: 'Keep the groove heavy and slightly laid-back — groove metal hits hardest when it swings.',
        use: 'Heavy 105–125 BPM groove-metal Track 1 loops.', goal: 122,
      },
    },
    {
      id: 'leg-mt-petrucci-arp', name: 'John Petrucci tight 3-string minor sweep arpeggio', level: 3, kind: 'arpeggio', chord: 'Em | C', bpm: 124, minor: true,
      tab: 's 3:12 2:12 1:12 1:15h 1:12p 2:12 3:12 2:12 1:12 1:15h 1:12p 2:12 q 3:12~',
      must: {
        about: 'Clean, controllable 3-string Em sweep arpeggio (Petrucci style) that sounds lightning-fast without needing a 6-string stretch.',
        steps: ['Sweep smoothly down across G 12 → B 12 → E 12 (rolling your index finger so notes don’t bleed).', 'Hammer E 15 with your pinky and pull back to 12.', 'Sweep back up B 12 → G 12 cleanly.'],
        tip: 'Start at 65% speed on the Looper Speed slider until every note rings like a separate pearl.',
        use: 'Prog-metal, melodic metal, and dramatic solo peaks.', goal: 136,
      },
    },
    {
      id: 'leg-mt-maiden-twin', name: 'Iron Maiden galloping twin-guitar harmony hook', level: 2, kind: 'lick', chord: 'Em | C | D', bpm: 146, minor: true,
      tab: 'q 2:12 e 2:12 2:13 2:12 2:10 q 2:12 | e 2:8 2:10 2:8 2:7 h 2:8~',
      must: {
        about: 'Classic NWOBHM melodic galloping hook — record this on Track 2, then overdub a 3rd higher on Track 4 for instant twin-lead glory!',
        steps: ['Play B 12–12–13–12–10–12 with crisp rhythmic energy.', 'Step down to B 8–10–8–7–8 and hold.', 'Bonus: turn on the +5th Harmony pedal or overdub the harmony line a 3rd above!'],
        tip: 'Lock your right hand tightly to the gallop beat.',
        use: 'Over galloping Em–C–D rock/metal loops.', goal: 156,
      },
    },
    {
      id: 'leg-mt-plini-shimmer', name: 'Plini / modern prog ringing add9 cascade', level: 2, kind: 'arpeggio', chord: 'Em9 | Cmaj9', bpm: 110, minor: true,
      tab: 'e 4:5 3:7 2:7 1:0 2:7 3:7 3:5 1:0 | e 2:5 3:5 h 3:4~ q r',
      must: {
        about: 'Modern melodic prog sparkle (Plini / Intervals vibe): lets the open high E string shimmer against fretted 9th voicings.',
        steps: ['Hold D 5, G 7, B 7 and let all three ring together with open high E.', 'Shift down two frets to G 5, B 5 + open high E.', 'Resolve warmly to G 4 (B) with stereo chorus & shimmer reverb.'],
        tip: 'Keep your fingers arched so the open high E rings clear as crystal.',
        use: 'Clean ambient rock & modern prog loops.', goal: 116,
      },
    },
  ], true),

  // ───────────────────────── Blues & Blues-Pop Legends (10)
  ...L('blues', 'A', [
    {
      id: 'leg-bl-mayer-slow', name: 'John Mayer slow-dancing double-stop glide', level: 2, kind: 'double-stop', chord: 'Am | F', bpm: 72, minor: true,
      tab: 'e 3:5 3:7h 3:5+2:5 3:7+2:8 q 3:9/+2:10/ 3:7+2:8 | e 3:5+2:5 3:6h h 4:7~ q r',
      must: {
        about: 'John Mayer’s velvety R&B/blues-pop phrasing: slides parallel 3rds smoothly up the neck and lands softly on the root.',
        steps: ['Hammer G 5→7, then pluck G+B 5 together.', 'Slide the two-note shape 7/8 up two frets to 9/10, then slide right back.', 'Tuck the sweet major-3rd hammer (G 5→6) right into D 7.'],
        tip: 'Pluck with thumb and fingers for extra warmth and dynamic control.',
        use: 'Slow 65–80 BPM blues-pop and ballad loops.', goal: 76,
      },
    },
    {
      id: 'leg-bl-mayer-thumb', name: 'John Mayer thumb-slap chord embellishment', level: 2, kind: 'lick', chord: 'G | Em', ref: 'G', bpm: 86, minor: false,
      tab: 'q 6:3 e 4:5+3:4+2:3 2:5h 2:3p 3:4 3:2 3:4h | e 3:2p h 4:5~ q. r',
      must: {
        about: 'Signature acoustic/electric Mayer rhythm-lead glue: holds the bass note with the thumb while the top fingers sing.',
        steps: ['Grab low E 3 (G) and brush D 5 / G 4 / B 3.', 'Flick a fast B 3→5→3 hammer-pull.', 'Answer with G 2→4→2 into D 5.'],
        tip: 'Keep the bass ringing while the melody dances on top.',
        use: 'Acoustic pop, John Mayer grooves, and singer-songwriter loops.', goal: 92,
      },
    },
    {
      id: 'leg-bl-srv-box', name: 'Stevie Ray Vaughan fiery blues-shuffle turnaround', level: 2, kind: 'turnaround', chord: 'E7 | B7', ref: 'E', bpm: 118, minor: true,
      tab: 'e 2:3+1:0 2:5/+1:0 2:3+1:0 2:5/+1:0 2:3 2:0 q 3:2b | e 3:2r 3:0 h 4:2~ q r',
      must: {
        about: 'Classic Texas shuffle fire (SRV style): bangs the open high E against sliding B-string notes before a snarling G-string bend.',
        steps: ['Slide B 3→5 while letting open high E ring right alongside it (twice!).', 'Drop to B 3 → open B, then bend G 2 up a full step and back.', 'Finish hard on D 2 (E).'],
        tip: 'Dig in with heavy pick attack — Texas blues rewards boldness.',
        use: 'Over 12-bar blues shuffles in E (or transposed to A/G).', goal: 124,
      },
    },
    {
      id: 'leg-bl-bb-box-bend', name: 'B.B. King high-box major/minor sweet spot', level: 2, kind: 'lick', chord: 'A7 | D7', bpm: 78, minor: false,
      tab: 'e 2:10 q 2:12b e 1:10 h 1:12b~ | e 1:12r 1:10 h 2:10~ q r',
      must: {
        about: 'The famous B.B. King Box (fret 10 in A): blends major 6th and major 2nd sweetness with stingingly vocal bends.',
        steps: ['Hit B 10 (A), then bend B 12 up a whole step.', 'Grab E 10, then bend E 12 up to F# and give it B.B.’s signature hummingbird vibrato.', 'Release cleanly E 12 → 10 → B 10.'],
        tip: 'Never overplay here — leave a full beat of space after the bend.',
        use: 'Over slow blues, soul, and R&B loops.', goal: 84,
      },
    },
    {
      id: 'leg-bl-clapton-cream', name: 'Eric Clapton woman-tone pentatonic sing', level: 2, kind: 'lick', chord: 'A7 | G', bpm: 96, minor: true,
      tab: 'q 3:7b e 2:5 2:8 2:5p q 3:7b e 3:7r | e 3:5 4:7 h 3:5~ q r',
      must: {
        about: 'Warm, creamy Clapton blues-rock vocabulary: smooth bends and vocal phrasing straight out of late-60s British blues.',
        steps: ['Bend G 7 up to A, hit B 5, then flick B 8→5.', 'Bend G 7 up and smoothly release back to 7 → 5.', 'Bounce off D 7 back to G 5 with warm vibrato.'],
        tip: 'Roll your guitar tone knob down to 4–5 with Tube Overdrive for instant woman tone.',
        use: 'Over classic rock & blues-rock loops.', goal: 102,
      },
    },
    {
      id: 'leg-bl-gary-sustain', name: 'Gary Moore passionate minor-blues climax', level: 3, kind: 'lick', chord: 'Am | Dm', bpm: 64, minor: true,
      tab: 'e 2:13 2:15 1:12 q. 1:15b~ q 1:15 | e 1:13 1:12 2:15 h 2:13~ e r',
      must: {
        about: 'Gary Moore’s tear-jerking minor ballad intensity: hits the natural minor 6th (F on E 13) over the iv chord for goosebumps.',
        steps: ['Walk firmly up B 13–15 → E 12.', 'Bend E 15 up to A and sustain it with passion.', 'Descend 15 → 13 → 12 → B 15 → B 13 (C).'],
        tip: 'Crank Tube Overdrive + Hall Reverb on Track 4 and hold that top bend!',
        use: 'Slow minor blues ballads (60–72 BPM).', goal: 68,
      },
    },
    {
      id: 'leg-bl-albert-king', name: 'Albert King stinging high-E wrench & drop', level: 2, kind: 'lick', chord: 'A7', bpm: 74, minor: true,
      tab: 'q 1:8b q 1:8b e 1:8r 1:5 2:8 2:5 | q 3:7b e 3:7r h 3:5~ e r',
      must: {
        about: 'Albert King’s iconic phrasing that shaped SRV, Clapton, and Hendrix: starts right at the top with a fierce bend and tumbles home.',
        steps: ['Hit E 8 and bend straight up a whole step (twice).', 'Release to 8 → 5, then step down B 8 → 5.', 'Finish with a bend-release on G 7 → 5.'],
        tip: 'Pull the bend slightly sharp on the first hit for authentic Albert King sting.',
        use: 'Slow & mid-tempo blues loops.', goal: 80,
      },
    },
    {
      id: 'leg-bl-kingfish-modern', name: 'Modern fiery blues-rock pentatonic flurry', level: 3, kind: 'run', chord: 'A7 | D7', bpm: 94, minor: true,
      tab: 's 1:5 1:8h 1:5p 2:8 2:5p 3:8 3:7p 3:5p 4:7 3:7 3:5p 4:7 q 4:5~',
      must: {
        about: 'Modern blues-rock heat (Kingfish / Bonamassa energy): whips down the blues scale (including the spicy b5 on G 8) in one explosive breath.',
        steps: ['Flick E 5–8–5 and roll straight onto B 8–5.', 'Zip down the chromatic blues-note pull-off G 8–7–5.', 'Land D 7 → G 7–5 → D 7–5 cleanly.'],
        tip: 'Keep the b5 (G 8) passing fast — it’s spice, not a resting note.',
        use: 'High-energy blues & rock solo peaks.', goal: 108,
      },
    },
    {
      id: 'leg-bl-trucks-slide', name: 'Derek Trucks vocal blues-gospel major-6th glide', level: 2, kind: 'lick', chord: 'E | A', ref: 'E', bpm: 80, minor: false,
      tab: 'e 3:9 3:11/ 2:9 q. 2:12/~ q 2:12 | e 2:10\\ 2:9 3:11 h 3:9~ e r',
      must: {
        about: 'Gospel-infused Southern slide/finger phrasing (Derek Trucks spirit): pure singing voice using major pentatonic slides.',
        steps: ['Slide smoothly G 9→11 (F#) and then B 9→12 (B).', 'Glide back down B 12→10→9.', 'Resolve G 11 → G 9 (E) with warm vibrato.'],
        tip: 'Try playing this with your bare fingers (no pick) for a singing tone.',
        use: 'Major blues, gospel, and uplifting jam loops.', goal: 84,
      },
    },
    {
      id: 'leg-bl-green-minor', name: 'Peter Green haunting minor-blues cry', level: 1, kind: 'lick', chord: 'Dm | Am', ref: 'D', bpm: 68, minor: true,
      tab: 'e 3:10 q 3:12b h 2:10~ e r | e 2:13 2:10p 3:12 h 3:10~ e r',
      must: {
        about: 'Timeless Peter Green / Fleetwood Mac restraint: five unforgettable notes that prove less is more.',
        steps: ['Start gently on G 10 and bend G 12 slowly to A.', 'Land on B 10 and let it hang for two full beats.', 'Answer softly with B 13→10 → G 12 → G 10.'],
        tip: 'Soft touch + Hall Reverb = instant chill-inducing blues tone.',
        use: 'Slow minor blues & lo-fi jam loops.', goal: 72,
      },
    },
  ], true),

  // ───────────────────────── Funk, Neo-Soul & Alt-Rock Legends (10)
  ...L('funk', 'E', [
    {
      id: 'leg-fk-cory-16th', name: 'Cory Wong razor-tight 16th-note funk scratch', level: 2, kind: 'riff', chord: 'Em9', bpm: 112, minor: true,
      tab: 's 3:12+2:12+1:12 3:x+2:x 3:12+2:12+1:12 3:x+2:x e 3:12+2:12+1:12 3:11+2:10+1:10 q 3:12+2:12+1:12~',
      must: {
        about: 'Cory Wong’s rubber-wrist 16th-note funk pocket: keeps the picking hand moving continuously while the left hand squeezes & mutes the chord.',
        steps: ['Bar G–B–E at fret 12 for a slick top-3 Em7 voicing.', 'Alternate crisp chord stabs with muted "x" scratches.', 'Dip down to fret 10/11 (D/E passing chord) and snap back to 12.'],
        tip: 'Keep your right wrist loose like shaking water off your fingers — never stop the 16th motion!',
        use: 'Funk, pop, and groove Track 1 or Track 2 loops.', goal: 118,
      },
    },
    {
      id: 'leg-fk-nile-chic', name: 'Nile Rodgers glistening 9th-chord disco/funk hook', level: 2, kind: 'riff', chord: 'Am7 | D9', ref: 'A', bpm: 116, minor: true,
      tab: 'e 3:9+2:8+1:8 3:x+2:x 3:9+2:8+1:8 r 3:11+2:10+1:10 3:x+2:x 3:11+2:10+1:10 r | e 3:9+2:8+1:8 3:x+2:x q 3:7+2:7+1:7 h r',
      must: {
        about: 'Nile Rodgers’ iconic Chic / Daft Punk small-triad funk comping: bright, bouncy 3-string voicings that leave massive room for the bass.',
        steps: ['Hit the bright top-3 Am7 voicing (9–8–8), mute, hit again.', 'Slide up two frets for the sparkling Bm7/D9 color (11–10–10).', 'Walk cleanly back down 8 → 7 on the upbeat.'],
        tip: 'Pair with Clean Boost + a touch of Stereo Chorus on Track 2!',
        use: 'Funk, disco, pop, and upbeat dance loops.', goal: 120,
      },
    },
    {
      id: 'leg-fk-frusciante-triad', name: 'John Frusciante funk-rock triad hammer groove', level: 2, kind: 'double-stop', chord: 'Am | G', ref: 'A', bpm: 100, minor: true,
      tab: 'e 4:7+3:5+2:5 2:7h 2:5p 3:7 4:7+3:5+2:5 r 4:5+3:4+2:3 2:5h | e 2:3p 3:5 h 4:5+3:4+2:3 q r',
      must: {
        about: 'Red Hot Chili Peppers signature clean funk-rock (Frusciante style): wraps lyrical hammer-ons right over bouncy Am and G triad grips.',
        steps: ['Hold Am (D 7, G 5, B 5) and flick B 5→7→5 while keeping the chord alive.', 'Catch G 7 with your pinky, then drop two frets to G major (5–4–3).', 'Flick B 3→5→3 and G 5 for instant California funk-rock magic.'],
        tip: 'Use neck/middle pickup slightly compressed for that glassy Strat pop.',
        use: 'Funk-rock, alt-rock, and clean rhythmic loops.', goal: 106,
      },
    },
    {
      id: 'leg-fk-prince-wah', name: 'Prince sharp single-note funk stabs & pop', level: 2, kind: 'lick', chord: 'E9', bpm: 112, minor: true,
      tab: 'e 3:12 3:13h 2:12 3:12 4:14 4:12 q 4:14~',
      must: {
        about: 'Tight, percussive Minneapolis funk lead (Prince style): snaps from minor 3rd to major 3rd (12→13 on G) right over a dominant 9th groove.',
        steps: ['Hammer G 12→13 crisp and fast, then pop B 12.', 'Jump back to G 12 and punch D 14–12–14 with staccato bite.'],
        tip: 'Turn on Auto-Wah on Track 4 and keep the notes short and punchy!',
        use: 'Over funky E9 / A9 loops.', goal: 118,
      },
    },
    {
      id: 'leg-fk-asato-slide', name: 'Mateus Asato silky neo-soul slide & 6th bloom', level: 3, kind: 'double-stop', chord: 'Cmaj7 | Am7', ref: 'C', bpm: 84, minor: false,
      tab: 'e 3:7+2:8 3:9/+2:10/ 1:8 1:10h 1:8p 2:10 2:8 3:9 | e 3:7 3:9h 3:7p h 3:5~ e r',
      must: {
        about: 'Mateus Asato’s lush modern gospel/neo-soul flow: glides in velvety double-stops and resolves with liquid legato.',
        steps: ['Slide the 3rd double-stop G7/B8 up to G9/B10 smoothly.', 'Flick a graceful E 8→10→8 ornament on top.', 'Walk down B 10–8 → G 9 → G 7–9–7 → 5 with gentle finger touch.'],
        tip: 'Try Stereo Chorus + Hall Reverb on Track 2 or Track 4.',
        use: 'Neo-soul, R&B, and lush modern pop loops.', goal: 88,
      },
    },
    {
      id: 'leg-fk-neosoul-9th', name: 'Neo-soul sliding 9th chord sparkle fill', level: 2, kind: 'lick', chord: 'Am9 | Dm9', ref: 'A', bpm: 82, minor: true,
      tab: 'q 4:5+3:5+2:5 q 4:5+3:7+2:8 e 1:7 1:8h 1:7p 2:8 | e 2:5 3:7 h 3:5~ q r',
      must: {
        about: 'Warm R&B / Lo-Fi neo-soul chord-melody move: moves effortlessly from Am7 into Am9 with a delicate top-string grace flick.',
        steps: ['Brush the warm Am7 shape across D–G–B fret 5.', 'Add pinky on B 8 and ring on G 7, then flick high E 7→8→7.', 'Resolve gently B 8 → 5 → G 7 → 5.'],
        tip: 'Sounds incredible layered over a Lo-Fi drum beat + Rhodes piano!',
        use: 'Chill Lo-Fi and neo-soul loops.', goal: 86,
      },
    },
    {
      id: 'leg-fk-curtis-soul', name: 'Curtis Mayfield sweet soul major-6th double-stops', level: 1, kind: 'double-stop', chord: 'G | Em', ref: 'G', bpm: 88, minor: false,
      tab: 'e 3:4+2:3 3:4+2:5h 3:4+2:3 r 3:4+2:3 3:4+2:5h 3:4+2:3 r | e 3:2 3:4h 3:2p h 4:5~ e r',
      must: {
        about: 'Classic 60s soul rhythm fills (Curtis Mayfield / Hendrix lineage): warm, uplifting double-stops that turn plain chords into pure gold.',
        steps: ['Hammer B 3→5 while G 4 rings underneath (twice with bounce).', 'Drop to G 2→4→2 and land warmly on D 5 (G).'],
        tip: 'Keep the groove gentle and swinging.',
        use: 'Soul, R&B, acoustic pop, and Gospel loops.', goal: 92,
      },
    },
    {
      id: 'leg-fk-khruangbin-dub', name: 'Khruangbin hypnotic spring-reverb funk hook', level: 1, kind: 'lick', chord: 'Em | Bm', bpm: 96, minor: true,
      tab: 'e 3:7 3:9 2:8 2:10 2:8 2:7 3:9 3:7 | q 4:9 h 3:9~ q r',
      must: {
        about: 'Hypnotic, minimal surf-funk melody (Mark Speer / Khruangbin vibe): crisp single notes swimming in lush Hall Reverb.',
        steps: ['Play G 7–9 → B 8–10–8–7 cleanly with zero rush.', 'Step back G 9–7 → D 9 → G 9 and let the reverb trail breathe.'],
        tip: 'Add Hall Reverb + 1/8 Tempo Delay on Track 4 for instant desert-funk ambiance.',
        use: 'Chill 90–105 BPM funk, dub, and psychedelic loops.', goal: 100,
      },
    },
    {
      id: 'leg-fk-reggae-marley', name: 'Wailers / Al Anderson roots-reggae melodic skank lead', level: 1, kind: 'lick', chord: 'Am | Dm', ref: 'A', bpm: 80, minor: true,
      tab: 'e r 4:7 3:5 3:7 2:5 2:8 2:5 3:7 | e 3:5 4:7 4:5 h 4:7~ e r',
      must: {
        about: 'Laid-back roots reggae lead phrasing (Bob Marley & The Wailers spirit): rides behind the beat with sweet minor pentatonic bounce.',
        steps: ['Come in softly on the upbeat: D 7 → G 5–7 → B 5–8–5.', 'Walk calmly down G 7–5 → D 7–5–7 right into the pocket.'],
        tip: 'Add Slapback Echo or 1/8 Tempo Delay for classic Kingston dub shimmer.',
        use: 'Reggae, island, and dub loops.', goal: 84,
      },
    },
    {
      id: 'leg-fk-edge-dot8', name: 'The Edge shimmering dotted-eighth arpeggio chime', level: 1, kind: 'arpeggio', chord: 'D | A', ref: 'D', bpm: 120, minor: false,
      tab: 'e 1:10 2:10 1:10 2:10 1:10 2:10 1:10 2:10 | e 1:9 2:10 1:9 2:10 1:9 2:10 1:9 2:10',
      must: {
        about: 'Arena-sized U2 chime (The Edge style): simple steady 8th notes that explode into a swirling wall of sound with Dotted-8th Delay!',
        steps: ['Turn on Dotted-8th Delay on your looper track first!', 'Pick steady, crisp palm-muted 8th notes alternating E 10 and B 10 (D).', 'Shift high E down one fret to 9 (A/C#) while keeping B 10 steady.'],
        tip: 'Let the delay pedal do half the work — keep your picking super steady and light.',
        use: 'Anthemic rock, ambient, and pop loops.', goal: 124,
      },
    },
  ], true),

  // ───────────────────────── Jazz & Fusion Legends (10)
  ...L('jazz', 'C', [
    {
      id: 'leg-jz-wes-octaves', name: 'Wes Montgomery warm thumb-octave sweep', level: 2, kind: 'lick', chord: 'Dm7 | G7 | Cmaj7', bpm: 112, minor: false,
      tab: 'q 4:3+2:6 4:5+2:8 4:7+2:10 4:5+2:8 | q 4:3+2:6 h 4:2+2:5~ q r',
      must: {
        about: 'Wes Montgomery’s unmistakable octave-melody signature: plays the same melody on D and B strings simultaneously with the side of the thumb.',
        steps: ['Fret D 3 with index and B 6 with pinky, lightly muting the G string in between.', 'Glide the octave shape cleanly up 3→5→7 and back down 5→3→2 (E).'],
        tip: 'Brush downward with the fleshy side of your thumb for that warm, fat Wes tone.',
        use: 'Jazz, neo-soul, and smooth ballad solo builds.', goal: 118,
      },
    },
    {
      id: 'leg-jz-joepass-251', name: 'Joe Pass silky ii–V–I bebop enclosure', level: 3, kind: 'lick', chord: 'Dm7 | G7 | Cmaj7', bpm: 118, minor: false,
      tab: 'e 3:5 3:7 2:6 2:5 3:7 3:6 3:5 3:4 | h 3:5~ h r',
      must: {
        about: 'Classic Joe Pass bebop voice-leading: outlines Dm7, sneaks chromatics through G7, and lands right on C / E of Cmaj7.',
        steps: ['Walk up G 5–7 → B 6–5 cleanly.', 'Glide chromatically down G 7–6–5–4, then resolve up a half step to G 5 (C).'],
        tip: 'Swing the 8th notes gently and accent the off-beats.',
        use: 'Over ii–V–I jazz and smooth chord-melody loops.', goal: 124,
      },
    },
    {
      id: 'leg-jz-benson-bounce', name: 'George Benson swinging blues-jazz pickup', level: 2, kind: 'lick', chord: 'Cmaj7 | Am7', bpm: 116, minor: false,
      tab: 'e 3:9 2:8 2:10 1:8 1:10 1:8 2:10 2:8 | e 3:9 3:7 h 3:5~ q r',
      must: {
        about: 'Joyful, infectious George Benson phrasing that bridges jazz sophistication and pure R&B soul.',
        steps: ['Lead in from G 9 → B 8–10 → E 8–10–8.', 'Swing back down B 10–8 → G 9–7–5 with buoyant feel.'],
        tip: 'Hum the line while you play it — that’s Benson’s real secret!',
        use: 'Smooth jazz, funk-jazz, and upbeat major loops.', goal: 122,
      },
    },
    {
      id: 'leg-jz-grantgreen-groove', name: 'Grant Green soulful Dorian pocket riff', level: 1, kind: 'lick', chord: 'Dm7 | G7', ref: 'D', bpm: 108, minor: true,
      tab: 'e 3:10 3:12 2:10 2:12 2:10 3:12 3:10 4:12 | e 4:10 h 4:12~ q. r',
      must: {
        about: 'Grant Green’s earthy, horn-like Blue Note swing: pure Dorian groove that locks right onto the ride cymbal.',
        steps: ['Hit G 10–12 → B 10–12 (the sweet Dorian 6th!) → B 10.', 'Drop back G 12–10 → D 12–10–12 with crisp swing articulation.'],
        tip: 'Leave space between phrases like a saxophone player taking a breath.',
        use: 'Jazz-funk, organ-trio, and Dorian jam loops.', goal: 116,
      },
    },
    {
      id: 'leg-jz-scofield-outside', name: 'John Scofield gritty blues-fusion side-slip', level: 3, kind: 'lick', chord: 'Am7', ref: 'A', bpm: 104, minor: true,
      tab: 'e 3:5 3:7 2:5 2:8 2:6 2:9 2:8 2:5 | e 3:7 h 3:5~ q. r',
      must: {
        about: 'John Scofield’s hip "side-slip" trick: shifts a pentatonic fragment up 1 fret outside the key for half a beat, then snaps right back inside!',
        steps: ['Play G 5–7 → B 5–8 (inside A minor).', 'Slip up 1 fret to B 6–9 (spicy tension!), then immediately snap back to B 8–5 → G 7–5!'],
        tip: 'Play the outside notes with total confidence — confidence sells the tension.',
        use: 'Funk-jazz, fusion, and modal jam loops.', goal: 112,
      },
    },
    {
      id: 'leg-jz-patmartino-minor', name: 'Pat Martino relentless minor-conversion stream', level: 3, kind: 'run', chord: 'Dm7', ref: 'D', bpm: 124, minor: true,
      tab: 'e 3:10 3:12 2:10 2:12 1:10 1:13 1:12 1:10 | e 2:13 h 2:10~ q. r',
      must: {
        about: 'Pat Martino’s silky minor-key conversion line: turns everything into fluid, unbroken Dorian 8th notes.',
        steps: ['Ascend G 10–12 → B 10–12 → E 10–13 cleanly.', 'Descend E 12–10 → B 13–10 with dark, buttery pick tone.'],
        tip: 'Keep all 8th notes super even and connected.',
        use: 'Minor jazz, fusion, and modal loops.', goal: 132,
      },
    },
    {
      id: 'leg-jz-robben-dim', name: 'Robben Ford altered-dominant blues sting', level: 3, kind: 'lick', chord: 'G7alt | Cm7', ref: 'G', bpm: 92, minor: true,
      tab: 'e 3:5 3:7 3:8 2:6 2:8 2:9 2:8 2:6 | e 3:8 3:7 h 3:5~ q r',
      must: {
        about: 'Robben Ford’s sophisticated blues-fusion voice: weaves the diminished/altered color smoothly into a minor landing.',
        steps: ['Climb G 5–7–8 → B 6–8–9 cleanly over the V7 chord.', 'Walk right back down 8–6 → G 8–7–5 (C) as the I chord arrives.'],
        tip: 'Try with Warm Tube Overdrive + Hall Reverb.',
        use: 'Jazz-blues and sophisticated rock-fusion loops.', goal: 98,
      },
    },
    {
      id: 'leg-jz-django-gypsy', name: 'Django Reinhardt fiery gypsy-jazz diminished arpeggio', level: 3, kind: 'arpeggio', chord: 'E7 | Am', ref: 'A', bpm: 132, minor: true,
      tab: 'e 4:6 3:7 2:6 1:7 1:10 1:7 2:6 3:7 | h 4:7~ h r',
      must: {
        about: 'Classic Django Reinhardt gypsy-swing magic: zips up a diminished 7th arpeggio over the V7 chord and lands squarely on the Am root.',
        steps: ['Sweep up D 6 → G 7 → B 6 → E 7 → E 10 cleanly.', 'Descend E 7 → B 6 → G 7 and resolve solidly onto D 7 (A).'],
        tip: 'Pick firmly near the bridge for acoustic gypsy snap.',
        use: 'Acoustic swing, minor jazz, and upbeat Django-style loops.', goal: 140,
      },
    },
    {
      id: 'leg-jz-metheny-wide', name: 'Pat Metheny open-interval singing motif', level: 2, kind: 'lick', chord: 'Gmaj7 | Em7', ref: 'G', bpm: 102, minor: false,
      tab: 'e 3:7 2:7 1:7 q. 1:10~ q 1:7 | e 2:10 2:8 2:7 3:9 h 3:7~',
      must: {
        about: 'Pat Metheny’s wide, cinematic Americana-jazz melody: stacks 4ths and 5ths cleanly for a soaring, optimistic sound.',
        steps: ['Roll smoothly up G 7 → B 7 → E 7 → E 10 (D).', 'Step gracefully down E 7 → B 10–8–7 → G 9–7.'],
        tip: 'Pair with Stereo Chorus + Hall Reverb on a clean electric tone.',
        use: 'Major jazz, acoustic fusion, and cinematic loops.', goal: 108,
      },
    },
    {
      id: 'leg-jz-jimhall-space', name: 'Jim Hall lyrical chord-tone motif & answer', level: 1, kind: 'lick', chord: 'Cmaj7 | Am7', bpm: 96, minor: false,
      tab: 'q 2:5 e 2:8 2:7 q 2:5 r | e 3:7 3:5 3:4 h 3:5~ e r',
      must: {
        about: 'Jim Hall’s masterclass in melodic economy: plays a tiny singing motif, breathes, and answers it cleanly.',
        steps: ['Play B 5 → B 8–7 → B 5 gently.', 'Answer with G 7–5 → G 4–5 (C) right on the resolution.'],
        tip: 'Every single note is a chord tone — zero wasted motion.',
        use: 'Gentle jazz, bossa, and ballad loops.', goal: 102,
      },
    },
  ], false),

  // ───────────────────────── Fingerstyle, Acoustic & Bluegrass Legends (16)
  ...L('fingerstyle', 'G', [
    {
      id: 'leg-fs-emmanuel-boom', name: 'Tommy Emmanuel boom-chuck syncopated thumb-pop', level: 2, kind: 'lick', chord: 'G | C', bpm: 108, minor: false,
      tab: 'e 6:3 3:0 4:0+1:3 2:0 5:3 3:0 4:2+1:0 2:1 | e 6:3 3:0 4:0+1:3 2:0 h 6:3+1:3',
      must: {
        about: 'Tommy Emmanuel’s infectious boom-chuck drive: palm-muted thumb alternates steady bass while the index/middle pop bright syncopated melody.',
        steps: ['Keep your thumb lightly palm-muted on the E–D–A–D bass bounce.', 'Pluck high E 3, B 0, E 0, B 1 cleanly between the thumb beats.', 'Keep the groove joyful and rock-steady!'],
        tip: 'Mute ONLY the bass strings with the heel of your palm — let the treble strings sparkle open.',
        use: 'Acoustic fingerstyle, country-blues, and solo-guitar loops.', goal: 116,
      },
    },
    {
      id: 'leg-fs-emmanuel-run', name: 'Tommy Emmanuel cascading open-string acoustic run', level: 3, kind: 'run', chord: 'G | D', bpm: 104, minor: false,
      tab: 's 1:3 1:0p 2:3 2:0p 3:2 3:0p 4:2 4:0p 5:2 5:0p q. 6:3~',
      must: {
        about: 'Classic acoustic cascading waterfall (Tommy Emmanuel / Chet Atkins style): tumbles down all 6 strings using ringing open strings.',
        steps: ['Pull off E 3→0, then immediately B 3→0.', 'Continue G 2→0, D 2→0, A 2→0.', 'Land triumphantly on low E 3 (G)!'],
        tip: 'Works as a killer 1-bar turnaround at the end of any 4-bar G major loop!',
        use: 'Acoustic, folk, country, and bluegrass endings.', goal: 118,
      },
    },
    {
      id: 'leg-fs-cirillo-bloom', name: 'Cirillo-style lush Cadd9 ringing melodic bloom', level: 1, kind: 'arpeggio', chord: 'Cadd9 | G', bpm: 84, minor: false,
      tab: 'e 5:3 2:3 3:0 1:0 2:3 3:0 5:3+1:3 1:0p | e 2:3 3:0 h 5:3+2:3~ q r',
      must: {
        about: 'Poetic modern acoustic fingerstyle: anchors Cadd9 while a gentle pull-off sings on the high E.',
        steps: ['Hold A 3 and B 3 down the entire bar so every note overlaps like a harp.', 'Roll p–m–i–a across A 3, B 3, G 0, E 0.', 'Add your pinky to E 3 and pull off cleanly to open E → B 3.'],
        tip: 'Add Acoustic Body + Hall Reverb on your looper track for instant concert-hall magic.',
        use: 'Melodic fingerstyle, ballad, and ambient acoustic loops.', goal: 90,
      },
    },
    {
      id: 'leg-fs-cirillo-harm', name: 'Cirillo-style shimmering Em9 open-string melody', level: 2, kind: 'lick', chord: 'Em9 | Cmaj7', bpm: 82, minor: true,
      tab: 'e 6:0 4:2 2:0 3:0 1:2 1:3h 1:2p 1:0p | e 2:3 2:0 3:0 q. 6:0+2:0~',
      must: {
        about: 'Dreamy modern melodic fingerstyle over Em9: mixes a deep ringing open low E with a singing hammer-pull on the high E.',
        steps: ['Pluck low E 0 + D 2 so the bass foundation blooms.', 'Brush B 0 and G 0 softly, then flick E 2→3→2→0.', 'Resolve peacefully to B 3 → B 0.'],
        tip: 'Keep the accompaniment whisper-soft so the top melody floats above it.',
        use: 'Emotional minor acoustic loops and solo intros.', goal: 88,
      },
    },
    {
      id: 'leg-fs-atkins-travis', name: 'Chet Atkins classic Travis-picking pinch & answer', level: 2, kind: 'lick', chord: 'C | G', ref: 'C', bpm: 102, minor: false,
      tab: 'e 5:3+2:1 3:0 4:2+1:0 2:1 5:3 3:0 4:2+1:3 1:0 | h 5:3+2:1~ h r',
      must: {
        about: 'Chet Atkins’ timeless Travis-picking thumb-and-finger groove: starts with a crisp pinch on beat 1 and dances smoothly up to the high G.',
        steps: ['Pinch A 3 and B 1 together on beat 1.', 'Keep the thumb rocking A 3 → D 2 → A 3 → D 2 steadily.', 'Weave E 0 and E 3 cleanly on the off-beats with your ring finger.'],
        tip: 'Your thumb is the drummer — never let it hesitate!',
        use: 'Country, folk, Travis-picking, and acoustic song loops.', goal: 112,
      },
    },
    {
      id: 'leg-fs-paulsimon-folk', name: 'Folk fingerpicking rolling inner-voice shimmer', level: 1, kind: 'arpeggio', chord: 'Am | C', ref: 'A', bpm: 94, minor: true,
      tab: 'e 5:0+2:1 3:2 4:2+1:0 2:1 5:0 3:2 4:2+1:0 2:1',
      must: {
        about: 'Warm, hypnotic 60s folk fingerpicking (Paul Simon / Nick Drake lineage) that builds a pillowy bed under vocals or lead guitar.',
        steps: ['Hold open Am cleanly.', 'Roll thumb A 0 → D 2 while fingers weave B 1, G 2, E 0 smoothly.', 'Keep every note flowing at even volume.'],
        tip: 'Record this on Track 1, then overdub a singing high melody on Track 4!',
        use: 'Folk, indie, and singer-songwriter loops.', goal: 104,
      },
    },
    {
      id: 'leg-fs-celtic-drone', name: 'Celtic standard-tuning open-D modal ornament', level: 2, kind: 'lick', chord: 'D5 | G', ref: 'D', bpm: 98, minor: false,
      tab: 'e 4:0 2:3 3:2 1:0 1:2h 1:0p 2:3 2:0 | h 4:0+3:2~ h r',
      must: {
        about: 'Haunting Celtic folk motif right in standard tuning: uses open D and high E drones with a crisp Irish cut (0→2→0).',
        steps: ['Let open D ring as your bagpipe drone.', 'Pluck B 3 and G 2, then flick a fast crisp E 0→2→0 ornament.', 'Fall gently B 3 → B 0 → G 2.'],
        tip: 'Keep the open D vibrating underneath the entire bar.',
        use: 'Celtic, folk, and atmospheric acoustic loops.', goal: 106,
      },
    },
    {
      id: 'leg-fs-sungha-pop', name: 'Modern pop-fingerstyle percussive thumb-slap hook', level: 2, kind: 'lick', chord: 'G | Em | C', bpm: 96, minor: false,
      tab: 'q 6:3+3:0+2:0+1:3 e 6:x+1:x 1:3 1:5h 1:3p 1:0 2:3 | h 6:3+2:3~ h r',
      must: {
        about: 'Modern pop-fingerstyle groove (Sungha Jung / Mike Dawes spirit): drops a crisp thumb slap ("x") right on beat 2 like a snare drum!',
        steps: ['Pinch E 3 + high E 3 on beat 1.', 'Drop your thumb down onto the low strings on beat 2 for a snappy snare click ("x").', 'Immediately flick high E 3→5→3→0 and land on B 3.'],
        tip: 'The slap is just a relaxed wrist drop — no force needed.',
        use: 'Pop acoustic and percussive solo-guitar loops.', goal: 102,
      },
    },
    {
      id: 'leg-fs-mckee-harmonics', name: 'Andy McKee glassy 12th-fret natural harmonics bloom', level: 1, kind: 'arpeggio', chord: 'Em7', ref: 'E', bpm: 78, minor: true,
      tab: 'q 6:0 q 3:12n q 2:12n q 1:12n | w 3:12n+2:12n+1:12n',
      must: {
        about: 'Bell-like natural harmonics at fret 12 over an open low E — instant ambient shimmer on Track 2 of any looper jam.',
        steps: ['Pluck open low E 0 and let it rumble.', 'Rest your ring finger lightly directly ABOVE the 12th fret wire (don’t press down!).', 'Pluck G 12, B 12, and high E 12 cleanly, lifting right after each chime.'],
        tip: 'Pair with Shimmer Reverb on Track 2 for an angelic background pad.',
        use: 'Ambient intros, breakdowns, and Em/G acoustic loops.', goal: 84,
      },
    },
    {
      id: 'leg-fs-doc-bluegrass', name: 'Doc Watson crisp flatpicking G-run turnaround', level: 1, kind: 'turnaround', chord: 'G | C | D', bpm: 120, minor: false,
      tab: 'q 6:3 e 5:0 5:2h 4:0 4:2 4:0 3:0~',
      must: {
        about: 'The single most famous acoustic turnaround in American music (Lester Flatt / Doc Watson G-run): locks any acoustic jam back to beat 1.',
        steps: ['Pick low E 3, hammer A 0→2 cleanly.', 'Roll across open D → D 2 → open D.', 'Finish crisply on open G!'],
        tip: 'Play it right in bar 4 to signal the loop is wrapping around.',
        use: 'Bluegrass, country, folk, and acoustic jams in G.', goal: 132,
      },
    },
    {
      id: 'leg-fs-billy-crosspick', name: 'Billy Strings blazing bluegrass pentatonic fire run', level: 3, kind: 'run', chord: 'G | D', bpm: 136, minor: false,
      tab: 's 3:0 3:2h 2:0 2:3 1:3 1:0 2:3 2:1 2:0 3:2 3:0 4:2 4:0 5:2 5:0 6:3 | h 6:3~ h r',
      must: {
        about: 'High-speed modern flatpicking fire (Billy Strings / Tony Rice energy): weaves the blue b3/b7 right into a blistering G major descent.',
        steps: ['Hammer G 0→2, climb B 0–3 → E 3–0.', 'Zip straight down B 3–1–0, G 2–0, D 2–0, A 2–0.', 'Slam home onto low E 3!'],
        tip: 'Practice at 65% speed with the Looper Speed slider, then crank it up!',
        use: 'Upbeat bluegrass, country, and acoustic jam loops.', goal: 152,
      },
    },
    {
      id: 'leg-fs-keith-openg-std', name: 'Keith Richards swaggering chord-riff hook', level: 1, kind: 'riff', chord: 'G | C', bpm: 118, minor: false,
      tab: 'q 4:5+3:4+2:3 e 4:5+3:5h+2:5h 4:5+3:5+2:5 4:5+3:4+2:3 q 4:5+3:4+2:3',
      must: {
        about: 'Classic Stones rhythm-guitar magic playable right in standard tuning: hammers a G triad up into C/G and back with effortless swagger.',
        steps: ['Fret D 5, G 4, B 3 cleanly.', 'Hammer G 4→5 and B 3→5 together (instant C/G!).', 'Pull back to 4/3 with loose right-hand bounce.'],
        tip: 'Works on both acoustic and crunchy electric Track 1 loops.',
        use: 'Classic rock, roots rock, and acoustic jam loops.', goal: 124,
      },
    },
    {
      id: 'leg-fs-country-chicken', name: 'Brad Paisley snappy chicken-pickin’ hybrid pop', level: 3, kind: 'lick', chord: 'A7 | D7', ref: 'A', bpm: 126, minor: false,
      tab: 'e 2:7b 1:5 2:7r 2:5p 1:5 2:5 3:7 3:5p | e 3:6h h 4:7~ q. r',
      must: {
        about: 'Bright, popping Nashville country lead (Brad Paisley / Brent Mason style): snaps high E with the middle finger right against a B-string bend.',
        steps: ['Pick and bend B 7 up a whole step, then snap high E 5 with your middle finger.', 'Pull B 7→5, snap E 5 again, then pull G 7→5 and hammer 6 (C#!).', 'Land solidly on D 7 (A).'],
        tip: 'Snap the high E slightly upward so it pops against the frets!',
        use: 'Country, rockabilly, and upbeat major loops.', goal: 134,
      },
    },
    {
      id: 'leg-fs-flamenco-rasg', name: 'Spanish / Phrygian dramatic acoustic flourish', level: 2, kind: 'lick', chord: 'Em | F', ref: 'E', bpm: 108, minor: true,
      tab: 's 1:0 1:1h 1:0p 2:3 2:1 2:0 e 3:2 3:1 q. 3:2~',
      must: {
        about: 'Fiery Spanish Phrygian-Dominant flair (Paco / Gipsy Kings spirit): highlights the exotic b2 (F on E 1) and major 3rd (G# on G 1).',
        steps: ['Flick a fast E 0→1→0 ornament.', 'Walk dramatically down B 3–1–0 → G 2–1–2.', 'Hold G 1→2 with passionate vibrato!'],
        tip: 'Sounds incredible over an Em → F → G → F Andalusian loop!',
        use: 'Spanish, nylon, and dramatic minor acoustic loops.', goal: 118,
      },
    },
    {
      id: 'leg-fs-slack-vamp', name: 'Hawaiian sweet-6ths sunny island cadence', level: 1, kind: 'double-stop', chord: 'G | D7 | G', bpm: 94, minor: false,
      tab: 'q 3:7+1:7 3:5+1:5 3:4+1:3 3:2+1:2 | h 3:4+1:3~ h r',
      must: {
        about: 'Sunny Hawaiian slack-key / island 6ths (playable right in standard tuning): plucks G and high E together for instant ocean breeze.',
        steps: ['Pinch G 7 + E 7 together, slide down to 5/5.', 'Drop to G 4 + E 3, dip to 2/2 (D7), and bloom back to 4/3 (G)!'],
        tip: 'Pluck both strings softly together with thumb & middle finger.',
        use: 'Island, reggae, acoustic, and happy major loops.', goal: 100,
      },
    },
    {
      id: 'leg-fs-ambient-swell', name: 'Ambient volume-swell floating triad cloud', level: 1, kind: 'arpeggio', chord: 'Em9 | Cmaj7', ref: 'E', bpm: 74, minor: true,
      tab: 'h 3:12+2:12+1:12~ h 3:12+2:12+1:10~ | w 3:9+2:8+1:7~',
      must: {
        about: 'Cinematic ambient looping texture (Sigur Rós / Andy Othling style): slow, drifting high triads bathed in Shimmer Reverb + Dotted-8th Delay.',
        steps: ['Turn on Shimmer Reverb + Stereo Chorus on Track 2.', 'Brush the high Em7 shape (12–12–12) softly and let it bloom for 2 beats.', 'Drift gently to 12–12–10 (Em9) and 9–8–7 (Em).'],
        tip: 'Try clicking Reverse on Track 2 after recording this — instant dreamscape!',
        use: 'Ambient loops, intros, and atmospheric guitar layering.', goal: 78,
      },
    },
  ], false),
]
