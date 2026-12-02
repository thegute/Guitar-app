// Live Interactive Guided Walkthrough chapters (narrated by Sulafat AI voice).
// Every step navigates to the real screen/sub-tab/popup and spotlights the live UI control so you can tap
// and try it while listening—then hit Next to continue. Because steps target live controls via data-tour
// tags, the walkthrough stays automatically up to date whenever features or styles change.
import { go, openGear, setSubPage, type Destination, type GearPage } from '../nav'

export interface TourStep {
  id: string
  title: string
  /** Plain-English narration read aloud by Sulafat and shown as clear captions */
  script: string
  /** Short hands-on cue telling you what you can tap right now */
  tryIt?: string
  /** CSS selector(s) to spotlight live on screen (first visible match wins) */
  selector: string
  /** Action that opens the right live screen, sub-tab, or popup before highlighting */
  open: () => void
}

export interface TourChapter {
  id: string
  title: string
  summary: string
  steps: TourStep[]
}

export const TOUR_CHAPTERS: TourChapter[] = [
  {
    id: 'welcome',
    title: '1. Getting Around & Setup',
    summary: 'The navigation bar, Pocket Master & mic input, Floating Cards, and themes.',
    steps: [
      {
        id: 'w-nav',
        title: 'Your five main sections',
        script: 'Welcome to KGuitar! Down here is your main navigation bar: Songs holds your library, Learn has your daily routine and courses, Jam gives you a backing band and looper, Create is your brand-new chord-melody studio, and Tools holds your tuner, metronome, chords, and scales.',
        tryIt: 'Look along the bar — you can tap any section at any time.',
        selector: '[data-tour="nav-bar"]',
        open: () => go('play'),
      },
      {
        id: 'w-settings',
        title: 'Settings, Gear & Floating Cards',
        script: 'Tap Settings whenever you want to change your guitar input, switch themes between Day, Night, and Psychedelic, turn Floating Cards on or off, or come right back to this Guided Tour.',
        tryIt: 'Settings opens right over whichever screen you are on.',
        selector: '[data-tour="nav-settings"]',
        open: () => go('play'),
      },
      {
        id: 'w-sound',
        title: 'Pocket Master USB & Phone Mic',
        script: 'Inside Settings under Sound, KGuitar automatically detects your Sonicake Pocket Master over USB-C for electric guitar, or switches to your phone microphone for acoustic guitar. You can set your noise gate and latency once and forget it.',
        tryIt: 'Try tapping Sound to peek at your input setup.',
        selector: '.subtabs, [data-testid="nav-gear"]',
        open: () => openGear('sound'),
      },
      {
        id: 'w-cards',
        title: 'Floating Cards & Your Voice',
        script: 'Under Cards you choose which floating helpers appear over each screen—like the Floating Hand, mini fretboard, chord up next, or quick tuner. And under You, you can swap my voice or manage your YouTube and Gemini keys.',
        tryIt: 'You can drag any floating card anywhere on screen.',
        selector: '.subtabs',
        open: () => openGear('cards' as GearPage),
      },
    ],
  },

  {
    id: 'play',
    title: '2. Play Screen (Practice Hub)',
    summary: 'Wait for me vs. In time, Hear it, Floating Hand, p-i-m-a cues, and YouTube sync.',
    steps: [
      {
        id: 'p-tab',
        title: 'Interactive Tab & Right-Hand p-i-m-a',
        script: 'This is the Play screen—the heart of KGuitar. Tap any fret number to hear that note and see its name. On fingerstyle tabs, you will also see p, i, m, and a right under the strings showing whether to pluck with your thumb or fingers.',
        tryIt: 'Tap any note on the tab right now to hear it!',
        selector: '.tab-view, .tab-wrap, .main-play',
        open: () => go('play'),
      },
      {
        id: 'p-listen',
        title: 'Wait for Me vs. In Time',
        script: 'KGuitar listens through your mic or Pocket Master. In Wait for me mode, the cursor waits patiently until you hit the right note green. Switch to In time to scroll at tempo with the speed trainer and get a full score report at the end.',
        tryIt: 'Try toggling between Wait for me and In time.',
        selector: '[data-find="mode"], [data-find="listen"], .play-bar',
        open: () => go('play'),
      },
      {
        id: 'p-hear',
        title: 'Hear It & Speed Control',
        script: 'Not sure how a bar should sound? Tap Hear it to listen to the guitar tab played back while the cursor moves along, and open Options anytime to slow down the speed or loop tricky bars.',
        tryIt: 'Tap Hear it to listen to the current tab.',
        selector: '[data-find="hear"], .hear, [data-find="opts"]',
        open: () => go('play'),
      },
      {
        id: 'p-hand',
        title: 'Your Floating Hand Guide',
        script: 'The Floating Hand shows exactly where your fretting fingers sit—fingers 1 through 4—and warns you right before your hand needs to shift up the neck. Every tab generated in Create is checked by this hand engine so it stays comfortable to play.',
        tryIt: 'Tap a note on the tab to see the hand guide update.',
        selector: '.hand-shape, [data-find="hand"], .play-side',
        open: () => go('play'),
      },
      {
        id: 'p-video',
        title: 'YouTube Player & Scales Panel',
        script: 'You can dock a YouTube video right beside your tab with speed and A-to-B loops, and open Scales and Chords to see the key, triads, and voice-leading right on the fretboard.',
        tryIt: 'Hit Next when you are ready to explore Songs.',
        selector: '[data-find="video"], .harmony-panel, [data-testid="game-toggle"]',
        open: () => go('play'),
      },
    ],
  },

  {
    id: 'songs',
    title: '3. Songs & Library',
    summary: 'Your saved songs, Songbook, importing Guitar Pro or chord sheets, and tracking progress.',
    steps: [
      {
        id: 's-lib',
        title: 'Your Song Library & Songbook',
        script: 'Songs keeps all your Guitar Pro files, pasted tabs, chord sheets, built-in Songbook pieces, and saved creations together. Each song tracks your best score, trouble bars, and when it is due for a quick review.',
        tryIt: 'Tap any song to open it immediately in Play.',
        selector: '[data-tour="nav-songs"]',
        open: () => { setSubPage('songs', 'library'); go('songs') },
      },
      {
        id: 's-add',
        title: 'Add a Song Any Way You Like',
        script: 'Under Add a song, you can import Guitar Pro files, paste ASCII tabs or chord sheets, scan a PDF book, or launch the Riff Scanner to pull tabs straight from videos and screenshots.',
        tryIt: 'Switch between Library and Add a song using the top tabs.',
        selector: '.subtabs',
        open: () => { setSubPage('songs', 'add'); go('songs') },
      },
    ],
  },

  {
    id: 'create',
    title: '4. The New Create Studio',
    summary: '8 fingerstyle styles, Beginner/Regular & Chord-layer toggles, YouTube Song-to-Tab, Sketchpad & Motif Vault.',
    steps: [
      {
        id: 'c-intro',
        title: 'Welcome to Your New Create Tab',
        script: 'Create brings every creative tool into one connected studio: Write composes fresh chord melodies, Song to Tab turns YouTube songs into fingerstyle arrangements, Sketchpad harmonizes melodies you hum or play, Motifs saves your favorite phrases, and Creations lets you remix anything you have made.',
        tryIt: 'Notice the five studio tabs right across the top.',
        selector: '[data-tour="create-subtabs"]',
        open: () => { setSubPage('create', 'write'); go('create') },
      },
      {
        id: 'c-styles',
        title: 'All 8 Dedicated Fingerstyle Styles',
        script: 'Here are all eight fingerstyle styles: Marco Cirillo melodic fingerstyle, Travis and Chet Atkins, Tommy Emmanuel Boom-Chuck, Pop fingerstyle, Folk fingerpicking, Celtic in standard tuning, Jazz chord melody, and Ballad—plus every other rock, blues, and prog style in the dropdown.',
        tryIt: 'Tap Boom-Chuck or Marco Cirillo right now to feel the style change!',
        selector: '[data-tour="create-styles"]',
        open: () => { setSubPage('create', 'write'); go('create') },
      },
      {
        id: 'c-diff',
        title: 'Beginner vs. Regular + Capo Auto-Optimizer',
        script: 'Flip between Beginner and Regular anytime while keeping the exact same melody. Beginner automatically picks the sweetest open-key capo, simplifies chord extensions, and keeps frets comfortable near the headstock. Regular unlocks full voicings, walking bass, and ornaments up the neck.',
        tryIt: 'Tap Beginner and Regular to watch the tab simplify and expand.',
        selector: '[data-tour="create-difficulty"]',
        open: () => { setSubPage('create', 'write'); go('create') },
      },
      {
        id: 'c-layer',
        title: 'Melody Only vs. + Chord Layer',
        script: 'Want to learn the tune by itself first? Switch to Melody only. Once your fingers know the melody, tap plus Chord layer to drop the style bass line and inner chord harmonies right underneath it.',
        tryIt: 'Toggle Melody only and + Chord layer right now.',
        selector: '[data-tour="create-chordlayer"]',
        open: () => { setSubPage('create', 'write'); go('create') },
      },
      {
        id: 'c-controls',
        title: 'Lock, Bar Reroll, A/B Compare & Taste Memory',
        script: 'Love the melody but want different chords? Hit Lock melody and re-roll! You can also re-roll a single bar, tap A B Compare to hear Beginner and Regular back to back, and tap thumbs up or thumbs down so KGuitar quietly learns your musical taste.',
        tryIt: 'Try tapping A/B Compare or Write another.',
        selector: '[data-tour="create-controls"]',
        open: () => { setSubPage('create', 'write'); go('create') },
      },
      {
        id: 'c-hand',
        title: 'Playability Check & Floating Hand Preview',
        script: 'Every arrangement is verified by the Floating Hand engine before you see it. Right here you can check the playability badge, step through each hand shape, see right-hand p-i-m-a cues, and tap Open in Play, Jam over chords, or Why does this work to jump straight to the matching lesson.',
        tryIt: 'Tap Next shape or Hear it to audition your creation.',
        selector: '[data-tour="create-hand"]',
        open: () => { setSubPage('create', 'write'); go('create') },
      },
      {
        id: 'c-yt',
        title: 'Song to Tab: Search YouTube Inside the App',
        script: 'Switch to Song to Tab to search YouTube directly using your saved YouTube key—or paste any link or audio file. Pick the chorus or verse times, optionally paste a chord sheet for 100 percent accuracy on jazzy songs, fix any note in Quick Fix-Up, and arrange it in Beginner or Regular fingerstyle!',
        tryIt: 'Try typing a favorite song title into the search box.',
        selector: '[data-tour="create-yt-search"]',
        open: () => { setSubPage('create', 'song'); go('create') },
      },
      {
        id: 'c-sketch',
        title: 'Sketchpad, Motif Vault & Cross-Style Remix',
        script: 'In Sketchpad, hum or play a melody into your phone mic or Pocket Master and KGuitar detects the key, writes fitting chords underneath, and arranges it into fingerstyle. Save favorite phrases to your Motif Vault, and visit Creations anytime to remix any song into a brand-new style.',
        tryIt: 'Try tapping a few quick notes in Sketchpad to see auto-harmonizing live!',
        selector: '[data-tour="create-sketchpad"]',
        open: () => { setSubPage('create', 'sketch'); go('create') },
      },
    ],
  },

  {
    id: 'jam',
    title: '5. Jam & 4-Track Looper',
    summary: 'Chord progressions, backing drums, sending chords to Create, and looping.',
    steps: [
      {
        id: 'j-prog',
        title: 'Build Progressions & Jam With a Band',
        script: 'Jam generates musical chord progressions in 22 styles with live drums and backing strums so you can practice rhythm or soloing over real grooves.',
        tryIt: 'Pick a style or roll a fresh progression.',
        selector: '[data-tour="nav-progressions"]',
        open: () => { setSubPage('jam', 'jam'); go('progressions') },
      },
      {
        id: 'j-create',
        title: 'One-Tap Bridge to Create Studio',
        script: 'Whenever you build a progression you love in Jam, tap Arrange in Create right here. KGuitar carries your exact chords, key, and tempo straight into Create so you can generate a fingerstyle chord melody over them.',
        tryIt: 'Look for the Arrange in Create button under your progression.',
        selector: '[data-tour="jam-to-create"], [data-testid="jam-make-tab"]',
        open: () => { setSubPage('jam', 'jam'); go('progressions') },
      },
      {
        id: 'j-loop',
        title: '4-Track Looper → Sketchpad Bridge',
        script: 'Switch to the Loop tab to layer up to four synced audio loops over a beat. If you record a melody or riff you love, tap Turn loop into tab to bring the idea straight into Create Sketchpad.',
        tryIt: 'Tap Turn loop into tab anytime you want to turn a jam into a written tab.',
        selector: '[data-tour="loop-to-sketch"], .subtabs',
        open: () => { setSubPage('jam', 'loop'); go('progressions') },
      },
    ],
  },

  {
    id: 'learn',
    title: '6. Learn & Fingerstyle Mastery',
    summary: 'Today’s routine, the 4-level Fingerstyle Mastery Course, Theory Course, and drills.',
    steps: [
      {
        id: 'l-today',
        title: 'Today’s Routine & Daily Goal',
        script: 'Learn opens on Today: your daily practice goal, streak, spaced reviews, and custom sessions—including anything you added from Create with Add to Today’s Routine.',
        tryIt: 'Check your daily minutes and quests at a glance.',
        selector: '.subtabs',
        open: () => { setSubPage('learn', 'today'); go('learn') },
      },
      {
        id: 'l-fs',
        title: 'Fingerstyle Mastery: Beginner to Advanced',
        script: 'Open the Course tab to find your brand-new four-level Fingerstyle Mastery course: sixteen deep lessons covering p-i-m-a tone, Ballad, Folk, Travis and Chet Atkins, Marco Cirillo melodic fingerstyle, Pop covers, Celtic in standard tuning, Tommy Emmanuel Boom-Chuck, Jazz chord melody, and arranging any song by ear.',
        tryIt: 'Tap Start Fingerstyle Mastery to explore Lesson 1—every drill opens in Play with the Floating Hand, and every lesson links straight to Create for infinite fresh etudes!',
        selector: '[data-tour="fingerstyle-course"], [data-testid="fs-course-continue"]',
        open: () => { setSubPage('learn', 'course'); go('learn') },
      },
    ],
  },

  {
    id: 'tools',
    title: '7. Tools, Footswitch & Ask Helper',
    summary: 'Tuner, Metronome, Chords & Scales, M-Vave Chocolate Plus pedal, and Ask KGuitar.',
    steps: [
      {
        id: 't-tools',
        title: 'Tuner, Metronome, Chords & Scales',
        script: 'Tools puts your chromatic tuner, smart metronome, full chord shape dictionary, and interactive fretboard scale explorer one tap away.',
        tryIt: 'Switch between Tuner, Tempo, Chords, and Scales using the top tabs.',
        selector: '[data-tour="nav-tools"]',
        open: () => go('tuner' as Destination),
      },
      {
        id: 't-ask',
        title: 'Ask KGuitar Anything & Footswitch Control',
        script: 'Tap Ask—or press slash on a keyboard—to search any feature, song, scale, or lesson, or ask Gemini a guitar question out loud. And remember: your M-Vave Chocolate Plus footswitch works hands-free in Play, Create, Looper, and right here inside this Guided Tour!',
        tryIt: 'Tap Ask anytime you forget where a feature lives.',
        selector: '[data-tour="nav-ask"]',
        open: () => go('create'),
      },
    ],
  },

  {
    id: 'looper-pro',
    title: '8. One-Stop Looper & Jam Rig',
    summary: 'Zero-gap loops, Floating Drum Kit, Synths & Strings, Per-Track FX, Smart Key + 3D Hand, and the Looping Mastery Course.',
    steps: [
      {
        id: 'lp-top-bar',
        title: 'Whole-Mix Speed, Studio Fade-Out & Copy A → B',
        script: 'Welcome to your upgraded One-Stop Looper! Up top you have smooth two-bar and four-bar Studio Fade-Outs, a Copy A to B button to turn any verse into a chorus in one tap, a live input level meter, and a whole-mix Speed bar from fifty to one hundred fifteen percent that slows your guitar, bass, drums, and Floating Hand all together at the exact same pitch.',
        tryIt: 'Try tapping 75% Speed or checking the live input meter.',
        selector: '[data-tour="looper-top"]',
        open: () => { setSubPage('jam', 'loop'); go('progressions') },
      },
      {
        id: 'lp-kits',
        title: 'Floating Drum Kit, Synths & Strings, Auto-Bass & Dashcam',
        script: 'Right here in the quick studio strip, tap Drum Kit and AI Beat to drum live on pads or generate an editable step beat. Tap Synths, Piano and Strings for key-locked chord pads and lush pads. Tap Auto-Bass for an instant locked bassline, Keep Last Four Bars to rescue your best improvised solo onto Track four, or open any floating card from the Float menu.',
        tryIt: 'Tap 🥁 Drum Kit & AI Beat or 🎹 Synths, Piano & Strings to float them right over the Looper.',
        selector: '[data-tour="looper-tools"]',
        open: () => { setSubPage('jam', 'loop'); go('progressions') },
      },
      {
        id: 'lp-track-fx',
        title: 'Front-and-Center Trim & 22-Pedal Track FX Rack',
        script: 'Every track now hits loud and punchy with warm bass presence, and features a one-tap Trim button to snip trailing dead gaps plus a full twenty-two-pedal FX rack with presets like Rock Rhythm, Funk Auto-Wah, and Ambient Shimmer—plus a non-destructive Guitar-to-Synth and Strings converter.',
        tryIt: 'Tap 🎛 FX on Track 1 to explore the stackable pedalboard presets.',
        selector: '[data-tour="looper-fx"]',
        open: () => { setSubPage('jam', 'loop'); go('progressions') },
      },
      {
        id: 'lp-scenes-step',
        title: 'Live Jam Scenes & Pin-Open Mini Loop Deck',
        script: 'Tap Live Jam Scenes—Full Band, Rhythm plus Bass, Guitar Only, Breakdown, and Solo—to shape your jam dynamics in one tap. And remember: tap the floating Looper bubble and hit the Pin icon so your Mini Loop Deck stays open across every page while your loop keeps grooving!',
        tryIt: 'Try tapping Breakdown and Full Band in the Scenes strip.',
        selector: '[data-tour="looper-scenes"]',
        open: () => { setSubPage('jam', 'loop'); go('progressions') },
      },
      {
        id: 'lp-harmony-course',
        title: 'Smart Key & Famous Licks in 3D Hand + Looping Mastery Course',
        script: 'Below your tracks, KGuitar detects your loop’s key and style, lights up the matching pentatonic neck, and suggests legendary guitarist licks—tap 3D Hand on any lick to follow it silently on the Floating 3D Ghost Hand in sync with your loop! Want to become a master looper? Open Learn, Courses, Layered Guitar Looping Mastery for sixteen interactive lessons that even work away from your guitar!',
        tryIt: 'Tap ✋ 3D Hand on any suggested lick, or tap 🎓 Loop Coach up top.',
        selector: '[data-tour="looper-harmony"]',
        open: () => { setSubPage('jam', 'loop'); go('progressions') },
      },
    ],
  },
]
