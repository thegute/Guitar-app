# KGuitar: project brief

A personal guitar practice app for its owner (one user, sideloaded), built as an Android app (Capacitor) plus web version.
Main phone: **Samsung Galaxy Z Fold 8** (cover screen ~412 dp wide, inner screen ~840 × 757 dp); also a **Galaxy Tab S10+**
(12.4", 2800 × 1752, Android 14+; check ~800–1400 dp portrait/landscape).
Electric guitar goes through a **Sonicake Pocket Master** multi-FX pedal (since 2026-11-06; replaced the Amphonix 2): USB audio
interface over USB-C/OTG, stereo, 44.1 kHz / 16-bit, runs the community "PocketMaster CFW" firmware; it has its own tones and tuner.
Acoustic guitar uses the phone mic. Keep both working. Footswitch: **M-Vave Chocolate Plus** (4 buttons A–D, short + long press;
BLE-MIDI / USB-MIDI or keyboard / page-turner mode). The Android web view has no Web MIDI, so in the phone app it works in
keyboard/page-turner mode until a native MIDI plugin exists.

## What matters most
The **Play** screen (play-along) is the heart of the app. Everything else supports it:
- Load a tab (Guitar Pro file, pasted/uploaded text tab or chord sheet, shared from another app, examples), saved on the phone with its YouTube link and chord edits.
- YouTube mini player beside the tab (speed, A–B loop, Sync with tab). Error 101/150/152/153 means the owner blocks embedding: offer "Open in YouTube".
- The mic (or USB amp) listens; each correct note lights up green and the cursor moves to the next one. Wrong notes say what was played and what the tab wants.
- Two modes: Wait for me (follow) and In time (tab scrolls at tempo or with the synced video; perfect ≤45 ms, good ≤90 ms, else early/late; speed trainer).
  Chord-sheet steps (3+ pitch classes) are judged by chroma (strum-along).
- Tab numbers can show the note name too (fret / note / both). Tapping a note plays it and names it.
- "Hear it" plays the tab back (recorded samples, Karplus–Strong fallback) while the playhead moves.
- Scales & chords panel: detected key, solo scales, chord progression (from the tab, guessed, or edited),
  and the fretboard in Scale / Arpeggio / Triads / Connect (voice leading + a numbered walk into the next chord) modes.

## Stack and layout
- Vite + React 19 + TypeScript, Capacitor 8 (`app.kguitar`), fonts Barlow Condensed / Semi Condensed.
- Five tabs: Play, Songs, Learn, Jam, Tools (`ToolsScreen.tsx` switches Tuner / Tempo / Chords / Scales). `src/nav.ts`: `go(Destination)` takes a tab or a tool page;
  `openSongs(page)` opens a Songs page. Screens split into pages with `components/SubTabs.tsx` (`useSubTab`, remembered in `kg:sub:<screen>`).
- `src/screens/PlayScreen.tsx` (main; follow-along, play in time, section loop with pass scores, Hear it, split/tabletop layout, tab zoom, pedals),
  `SongsScreen.tsx` (Songs tab: My songs / Songbook / Practice / Add a song; per-song progress), `JamScreen.tsx` (progression generator with chord diagrams, strum + drum backing,
  looper recording, circle of fifths), Chords, Scales, Tempo (metronome), Tuner.
- `src/play/`: `inTime.ts` (timeline, judge, scoreRun, nextSpeed, InternalClock, VideoClock, matchTimed), `useInTime.ts` (also tells the listener which
  notes are due: `onExpect`), `songStats.ts` (runs, trouble bars, learned at a 90%+ full run at ≥0.75 speed, reviews after 3/7/14/30/60 days),
  `fold.ts` (Viewport Segments → tabletop), `handShape.ts` (hand positions, one finger per fret / first position, finger numbers).
- Play layout (`PlayLayout` in PlayScreen, `kg:playLayout`): drag handles (`components/Splitter.tsx`) for side width (wide), Scales & chords height,
  phone video panel height; panels tuck away; Full tab (`focus`) hides side/solo and the menu (`src/ui.ts` playFocus). Mini readout when the side is hidden.
  `components/HandShape.tsx` in the readout + HarmonyPanel 'hand' mode. TabView splits bars wider than the box (dashed `tab-cont` edges).
- Menu: slimmer rail (74 px), hide button / swipe → `kg:navHidden`; pull tab opens a drawer; poster thumbnail (`components/Art.tsx`, `kg:showArt`).
- Jam engine: `src/theory/progressions.ts` (22 styles, chord colours, endings, spice incl. secondary dominants / tritone subs / passing dim / chromatic mediants),
  `src/audio/jam.ts` (JamTransport: one clock for chords, drums, click and loop layers), `strums.ts`, `drums.ts` (synth kit + grooves),
  `looper.ts` (AudioWorklet recorder stamped with context frames, latency compensation + timing check). Recordings are exactly one loop long and start on the loop's first beat.
- Note detection: `src/audio/noteDetect.ts` (pure: spectral-flux onsets, harmonic salience with whitening + true-peak check, expected-note check
  with "what the pick added" diff, re-pick rule, overtone guard, double-listen before "wrong note"). `NoteListener` (follow.ts) feeds it from an
  AudioWorklet and exposes `expect(now, next)`. Bench: `npm run test:detect` (recorded samples × noise/phone/distortion; needs ffmpeg).
- Generators: `tabs/picking.ts` (Travis/arpeggio/strum patterns → tab), `tabs/chordMelody.ts` (melody over chords + arrangement, 7 styles, 3 levels),
  `tabs/licks.ts` (6 genres), `tabs/fromProgression.ts` (glue, starter progressions, Jam progression from storage), UI `components/ProgressionTabs.tsx`
  (Jam "Make it a tab" + Songs) and `components/LickMaker.tsx`. Generated songs are saved with `source: 'jam'`.
- `src/tabs/`: `model.ts` (Song model: strings 0 = lowest, midi includes capo), `textTab.ts` (ASCII tab parser incl. chord lines, techniques, rhythm from spacing),
  `gpImport.ts` (alphaTab importer only, lazy-loaded), `follow.ts` (NoteListener onset + pitch, matchNote), `harmony.ts` (chord parsing/guessing, timeline, voice leading, triads, walks, chord scales),
  `keyDetect.ts` (Krumhansl–Kessler), `library.ts` (IndexedDB + YouTube link parsing), `examples.ts`, `chordSheet.ts` (chords over lyrics → one chord per bar
  with shape + lyric + section), `importer.ts` (text → tab or chord sheet; files incl. GP).
- `src/audio/`: `engine.ts` (shared AudioContext), `pluck.ts` (sample banks in `public/samples/<id>/` from `tools/make-samples.py`, Karplus–Strong fallback),
  `tabPlayer.ts`, `metronome.ts`, `pitch.ts` (tuner), `input.ts` (input device choice: auto / phone mic / USB), `gear.ts` (per-input profile: gate + latency,
  set by `components/GearSetup.tsx`), `chroma.ts`.
- `src/controls/pedals.ts` (keyboard / Bluetooth page-turner and Web MIDI → actions; the top-most screen gets them), `src/backup.ts` (JSON of `kg:*` storage + songs;
  Filesystem + Share on Android, download on the web), `src/shareIn.ts` + native `ShareInPlugin.java` (Android SEND intents: text, files, YouTube links).
- `src/components/`: `TabView.tsx` (SVG tab renderer), `Fretboard.tsx` (roles root/chord/scale/next/common/pass/target/live), `HarmonyPanel.tsx`, `YouTubePlayer.tsx`, `InputPicker.tsx`.
- Design tokens in `src/styles.css`: theme roles `--bg --surface --ink --accent --gold --mint --coral --hero` for day / night / psy / auto (`src/theme.ts`);
  old names (rosewood / pearl / amber / jewel / strobe) are aliases. Fretboard colours are `--fb-*` (wood `--wood-1/2/3`, `--inlay`; changed only by Psychedelic). Bottom nav (5 tabs) under 760 px, side rail above.
- Works on any Android 7+ phone or tablet; check small phone 360 px, Fold cover/inner and 12" tablet portrait/landscape.

## Build and release
- Every push to `main` runs `.github/workflows/android.yml`: builds a signed release APK and publishes GitHub release `build-N` (`KGuitar-N.apk`).
- The signing keystore is committed on purpose (`android/app/kguitar-personal.keystore`, personal sideloaded app) so updates install over each other. Never commit any other secrets.
- `gh` GraphQL may be blocked in Claude's sandbox: use `gh api` REST calls to check runs and releases.

## Testing
- `npm test`: logic tests (tab parsing, GP import round trip, chords, follow matching, Jam engine, practice tabs, Learn, build 6: chord sheets, in time,
  song stats, gear, pedals, backup). `tests/test-env.ts` stubs browser globals for tests that import app modules.
- Browser tests (play, jam, learn, build6) with a synthesized guitar as the fake mic: see `tests/README.md`. Check cover and inner sizes, day and night, no horizontal overflow, no page errors.
- Never give two files names that differ only by case (breaks macOS and esbuild).

## Learn tab (src/learn/)
- `LearnScreen.tsx` hub: Today card (pick-shaped goal ring, streak + freezes, week strip, level/XP, "I'm away from my guitar" switch),
  today's plan (`plan.ts`, guitar vs away), daily quests, practice course, path to mastery (`path.ts`, 7 stages of self-checking goals), tools.
- `progress.ts` (day logs, streak: any 5 minutes counts, with or without the guitar; away mode auto-off after 30 h; Leitner spaced repetition; stars;
  `usePracticeTimer`, `bump`/`bumpCounts`), `game.ts` (XP/levels, freezes every 7 days, quests, badges, celebrations), `reminders.ts` (local notifications,
  14 days ahead + optional streak saver, skipped once today counts; icon `drawable/ic_stat_kguitar.xml`).
- `quiz.ts` + `QuizRunner.tsx` (tap or play mode), `EarTrainer.tsx` + `audio/drone.ts` (Sonofield-style drone degrees), `caged.ts` + `CagedExplorer.tsx`
  (shapes adjusted per string for non-standard tunings), `lessons.ts` + `LessonReader.tsx` (original text following Offtonic Theory's chapters, with links;
  never copy Offtonic's text), `Tools.tsx` (chord changes with optional chroma counting, rhythm trainer, circle of fifths), `ProgressView.tsx`, `Settings.tsx`
  (instrument switch always asks "Are you sure…"), `Celebration.tsx`.
- Counters other screens feed: notesHit, songNotes, exerciseNotes, songsFinished, loop90 (Play), loopsRecorded (Jam), plus timers in Play/Jam/Tuner.
- `src/nav.ts`: `go(tab)` and `openInPlay(doc)` for cross-screen links.
- `guide.ts` + `GuideScreen.tsx` ("How to use KGuitar", every feature with Show me links) and `components/Welcome.tsx` (first launch: instrument, input setup,
  goal, reminders; skipped for existing users; `kg:welcomed`). Keep the guide up to date when features change: the owner's brother learns the app from it.
- Songs are kept in per-instrument banks (`SongDoc.inst`, `docInstrument()` sorts older songs by tuning); Play remembers the last song per instrument.
- App art: the owner's own illustration `art/kguitar-art.jpg` (ukiyo-e psychedelic chocolate-lab samurai with a neon Strat and katana).
  `node art/from-image.cjs art/kguitar-art.jpg 0.483 0.27 1.85` makes the launcher icons (picture as the adaptive background), Android 12+ `splash_icon`,
  WebP splash screens, web icons and `public/art.jpg` (welcome screen, guide). Previews in `art/preview/`.

## Sounds (build 10)
- `audio/pluck.ts`: SOUNDS registry (acoustic, j45, nylon, clean, electric = jazz, crunch, metal, synth). Banks are
  `public/samples/<id>/index.json`: flat `{midi: file}` or groups `{notes, pm, power, powerpm}` (amp tones). Onsets are trimmed
  at load (MP3 padding). `strum()` plays power chords (R-5 or R-5-8) as one recorded chord on amp tones; `pm` = palm mute.
  `soundForProgram()` maps a Guitar Pro track's GM program (SongTrack.program) to a sound; Play's Sound picker (global
  `kg:sound`, Auto = song's sound or instrument default). Jam has its own `kg:jamTone` (Auto = STYLE_DEFAULTS[style].tone).
- Rendering (offline, owner's gear NOT in the repo): `tools/guitar_di.py` (modelled string → pickup DI), `tools/nam_render.py`
  (numpy NAM WaveNet player), `tools/render_tones.py --gear <folder with "Amp Models & Presets" and "IR">` (5150 captures +
  York MES 412 / Calypso V30 / '66 Deluxe / J-45 IRs). Gear was staged from the Mac's ~/Downloads.
- `tools/make-samples.py` (tonejs acoustic/electric/nylon/bass; static gain, no loudnorm), `tools/make-kit.py <avl-drumkits>`
  (github.com/studiorack/avl-drumkits, CC BY-SA 3.0, credited in Settings).
- `audio/drums.ts`: recorded kit with velocity layers, hi-hat choke, per-groove kit/level, fills (`FILLS`) and crash on the
  loop restart. `audio/bass.ts`: BASSLINES + `bassMidi` (walking, approach notes). JamTransport has bass bus + sound; a new
  strum stops the last one. `engine.ts` master: compressor + soft ceiling.
- Check the mix: `node tests/browser/sound-capture.cjs Metal,Reggae` (PARTS=guitar|bass|drums) then
  `python3 tools/analyse-capture.py tests/browser/out/sound-metal.wav 140`. Live guitar input is never processed; it is played back only in the opt-in "interface" audio setup (rig.ts).

## Build 11 (review pass)
- Metronome: recorded cross-stick / cowbell / hi-hat clicks and `Metronome.groove` (a GROOVES drum beat in 4/4, fill every 8 bars).
- Tuner: octave guard (a low string reading an octave high must hold ~20 readings before the needle follows).
- Play: video link box opens only from the Video button when the song has no link (`videoAsk`); Hear it on amp tones
  mutes the last note when the next single note is picked. Jam: "Loading sounds…" waits for banks; 'S' chops keep bass ringing.
- noteDetect: re-picked current note accepted when it is the loudest plain note and ≥1.08× louder than before; diff-view
  candidates next to a much louder note are pick noise (`shadowed`). Bench now includes metal / clean / J-45 banks.
- Chord strum-along (chroma) bench (scratch only): right chords 18/18 accepted on acoustic and clean; major/minor mix-ups
  rejected; a triad is accepted where a 7th chord is expected (3rd harmonics) — left lenient on purpose.

## Build 12 (owner: "a little cluttered", distorted "fake, like a keyboard" and "thin" in Jam)
- Tones: `guitar_di.pluck(human=1)` (attack pitch settle, detune/wander, pick click, varied pick spot/strength);
  render_tones `variants` (pm 2, power 2, powerpm 3 takes; index values may be lists), `weight` EQ, 112 kbps. pluck.ts
  `take()` rotates takes; `double` = two takes hard L/R (+ tiny detune if one take) — Jam rhythm on amp tones only.
  SoundInfo.band = Jam mix level (metal 2.0, crunch 1.45); BassLine.drive feeds JamTransport's driven bass path.
- Declutter (owner said keep the Play toolbar as is): `components/Fold.tsx` (Fold = folding section with summary +
  remembered state `kg:fold:<id>`, useHint/HintHead = ⓘ explanations). Jam: Band line + editor, Make it a tab
  segmented (pick | melody | licks; ProgressionTabs `part`), Looper/Scales/Circle/Famous as folds. Learn: quests,
  course (Continue button, units start closed), path as folds. Songs sheet: your songs first, generators folded.
  Settings explanations behind ⓘ. `.panel .panel` drops its frame.

## Build 13 (songbook, coaching, Find the chords, pinch zoom)
- Songbook: `tabs/songbook.ts` (~30 folk / bluegrass / reggae songs; ABC melodies via `tabs/abc.ts`, chord charts, parts
  words / melody / rhythm / octaves at levels 1–4; reggae = originals + public-domain tunes; lyrics only pre-1929),
  `tabs/fingering.ts` (Viterbi fingering), `components/Songbook.tsx` (Songs sheet fold `songsBook`), ids `sb:song:part:inst:tuning`.
  Open built-ins through `refreshBuiltIn` (library.ts) / `loadSongbookDoc`: made fresh, keeping the owner's video, chords, loop.
- Song model: `meter`, `strum`, `drums` (GP percussion), `backing` ({groove, bass}); `trackPickup`/`pickupShift` (model.ts)
  is the one pickup rule (a first bar shorter than the bars after it). Examples carry their real rhythm (`EXAMPLES[].rhythm`).
- Play: song check (`play/songCheck.ts`, `SongCheckCard.tsx`, opens once per new song, `kg:checked`), retune notice,
  🥁 Band (`audio/band.ts`: GP drums/bass/other tracks or songbook backing; `kg:playBand`), ⏺ Record (`audio/takeRecorder.ts`),
  1 & 2 & counts (`kg:tabCounts`), strum coach for chord sheets (`play/strumCoach.ts`, `kg:strumBySong`, In time judges each
  strum), chord help (`play/chordHelp.ts`), clean-run nudge to In time, rest blocks (`restRuns`), tap-to-sync in the video.
- Learn: About you (`learn/profile.ts`, Welcome step + Settings) drives the plan and songbook picks; lessons are Read / Watch /
  Play (`learn/lessonExtras.ts`: a YouTube video per lesson, checked with oEmbed, and exercises incl. `lessonTab` tabs);
  Technique (`learn/techniques.ts`, `TechniqueLessons.tsx`), Bends & vibrato (`BendTrainer.tsx`), skill trends (`learn/trends.ts`).
  Quiz necks: every string/fret is a tap target (`fb-hit`); a tap on the wrong string says which string to use.
- Jam: Find the chords (`components/SongFinder.tsx`, `audio/chordFinder.ts`, `audio/voiceGate.ts`): mic only (never YouTube
  audio), chords (chroma templates) or a melody (NoteSegmenter), talking always and singing optionally left out.
- Amp tones: whole recorded chords (`maj`/`min` groups, bass 40–52) for strums on crunch/metal.
- Pinch zoom (`components/Zoomable.tsx`: `usePinch`, `Zoomable`, `useZoomBox`, `kg:zoom:<id>`): tab, fretboards (edge arrows when
  wider than the screen), chord shapes, circle, hand shape, calendar, Jam cards. Tapping the current menu tab goes back to its start.
- Tests: `tests/build13-logic.test.ts`; browser `tests/browser/build13-test.cjs` (lessons, technique, songbook, plan, play,
  intime, finder, melody, learnmisc, sizes) and `tests/browser/quiz-test.cjs` (every quiz answered by tapping on screen, right
  and wrong). Fake mics: `gen-chords.cjs` (chords.wav), `gen-ode.cjs` (ode.wav); `make-gp.mjs <out> late` for rest blocks.
  Lesson videos were checked with YouTube oEmbed (title back = exists and embeddable); WebFetch reaches it, the shell can't.

## Build 14 (owner: "still a little cluttered", "more intuitive", plus a Psychedelic look)
- Menu: Play · Songs · Learn · Jam · Tools. Songs is its own tab (`SongsScreen.tsx`, the old Songs sheet is gone): My songs (only the
  owner's own: not examples, lessons or songbook), Songbook, Practice (practice tabs, build-your-own, picking, licks, examples), Add a song.
- Play: one row under the readout: Wait for me / In time, ⟲ Loop, Hear it, (recording timer), Options (sliders; label hidden < 440 px).
  Everything else is in the Options sheet (`.play-opts`): Speed, Sound, band, Click / Hear the tab too / Speed trainer (In time), Record
  yourself, Numbers, Count it or Strum, hand shape, Size, Split, Exact octave, Sensitivity, Set up input, Start over. The input button
  has a yellow dot until input is set up (`needsSetup`).
- Learn: Today (today card, About you, plan, quests, backup nudge) / Course (Continue + units, path) / Explore (tools in groups).
  Jam: Jam (generator, Looper, Famous) / Solo over it (mini transport, scales, neck, circle) / Make a tab / Find chords.
  Settings: You / Sound / Look / Backup. Tools keeps its switch (now `.subtabs`).
- Psychedelic (`data-theme="psy"`, `data-motion` on/off from `kg:psyMotion`): tokens block after the dark media block; `PsyBackdrop`
  (fixed, z-index −1: tiled `public/psy/liquid.webp` drifting + hue-rotating under a dark veil); `PsyArt` (renders only in psy):
  face (Songs empty state, menu/Learn thumb, celebrations), pop (Songs header, Look swatch), melt (Jam header, pulses with the beat while Jam plays,
  `--beat`), shrooms (oni mask + mushrooms, Tools header), kaleido (today card), tunnel (celebrations), Mandala (SVG round
  the goal ring). Art made by `python3 tools/make-psy-art.py` from `art/kguitar-art.jpg` (+ original procedural pieces). Words stay on
  near-opaque dark cards; rainbow only on big headings; dark text on bright buttons. Reduced motion and the switch stop all movement.
- Day `--ink-3` and `--mint-text`, Night `--ink-3` and `--hero-mute` were lifted to pass 4.5:1.
- Tests: `tests/browser/build14-test.cjs` (tour: every screen and sub-tab in day/night/psy at cover + inner, psy at phone + tablet;
  no sideways overflow, no errors, and a pixel contrast check of visible text against what's really behind it; play options; songs;
  psy art/motion/beat). Older browser tests were moved to the new layout.

## Build 15 → 16 (owner: Psychedelic the default; then "I don't like those dogs, use these", "use these images, take snippets")
- Psychedelic is the default (`themeChoice()` falls back to 'psy'); `kg:psyDefault` makes every install switch to it once
  (browser tests seed `kg:psyDefault` so a seeded theme sticks). theme-color and the Android background are #14002b.
- ALL Psychedelic pictures come from the owner's own artwork in `art/` (samurai-dogs.jpg, samurai-dogs-2.jpg, psy-scenes.jpg,
  concert.jpg, ninja.jpg, princess.jpg, story.jpg, kguitar-art.jpg). `python3 tools/make-samurai.py` cuts them into
  `public/samurai/`: faces `<dog>.webp` (12 dogs: lab = Brandy, the owner's chocolate lab (samurai poster, ninja, festival
  show), princess = Brandy as a princess (her story panels too), shiba, husky, shepherd, boxer, golden, rottweiler,
  frenchie, akita, doberman, muscle = pit bull), `card-*` (900 px whole pictures), `wide-*` (banners dragon / vortex / torii / waves,
  story rise / march / attack / peace, the concert `stage`), `float-*` (soft-edged round snippets), `strip.webp` (all heads),
  `thumb-*` (gallery). Crop boxes and panel edges are in the script. My drawn SVG dogs/scenes were removed (owner didn't like them).
- `src/art/samurai.ts` (DOGS: `name` only for Brandy, `breed` for screen readers, cards; GALLERY without titles, src helpers, STRIP_ORDER, hashStr); `components/PsyArt.tsx`: PsyDog
  (face; your samurai `kg:psyDog`, 'mix' = by place and day; `breedOf(id)` for songs), PsyDogCard, PsyPic (header picture,
  object-position), PsyStrip, Mandala, PsyBackdrop (liquid + floating snippets). `make-psy-art.py` now only makes face / tunnel / liquid.
- Where it shows: Songs header = strip; My songs rows = a face each; Learn header = the march, today card = peace; Explore tool
  stickers = faces; Jam header = the concert stage (pulses with the beat); Tools: Tuner dragon guitar, Tempo amp vortex, Chords
  mushroom guitar, Scales waves; Settings header = torii volcanoes; Finished / quiz end = your samurai's face; empty pages and big
  celebrations = one of its whole cards; Settings → Look: Your samurai (Mix + 12) and The art (gallery, `ArtViewer` with ‹ ›).
- Only whole pictures move (cheap for the phone), in synced steps 4 times a second (liquid 120s steps(480), floaters 12s steps(24),
  mandala 60s steps(240)). While any input is open, `openInput()` (audio/input.ts) sets `data-listening` on <html> and the
  background pauses: Find chords polls the mic on the page's thread, and under load the motion made it miss a re-picked note
  (build13 melody). Loose field labels get a dark chip in psy so they read over the art.

## Builds 19–21 (exercises, video lessons, drums, beat maker, Ask, sessions, Zero to Hero)
- Exercises: `src/exercises/` (catalog ~800, `build.ts` builders, `fingerstyle.ts` Marco-Cirillo-style melodic fingerstyle, ExerciseBrowser on Songs → Exercises; `openExercise(code | 'type:<id>')`).
- Video lessons (phone only): `src/lessons/` + native `LessonFoldersPlugin.java`, `MediaWebViewClient.java` (SAF folder, byte-range `/_kg_media_/`). Never copy, convert or index the owner's course files; nothing of them in the repo.
- Drums: 8 kits incl. 808/909 synth, perc voices, 41 grooves. Instruments: `tools/make-instruments.py` → `public/samples/inst/` (Salamander CC BY, VSCO 2 CE CC0, MusyngKite CC BY-SA; credited in Settings).
- Beat maker (Jam → Beat maker, `src/studio/`): `StudioScreen.tsx` (all sections are `Win` windows: Controls, Drum pads with big kick/snare/hat, Drum layers,
  Keyboard with chord helper + lit chord notes + hidable guitar neck, Looper, Step grid, Piano roll, Mix, Practise over it), `beat.ts` (Beat, `layers` = DrumLayer,
  PATTERNS one-tap layers, STARTERS, `applyBeatChange`), `transport.ts` (one clock; `allRows`; custom pad samples), `loops.ts` (WSOLA, gridOffset, fitToBars, IndexedDB),
  `practice.ts` (chords per bar, beatFromJam), `mySounds.ts` (phone folder of pad samples). ● recording makes one drum layer per pass. Pedal: right = record next loop,
  left = undo, hold = stop (`pedals.ts` hold support).
- Windows: `components/Win.tsx` (`WinArea area=… defaultHidden`, `Win id title`): ☰ drag to reorder, – tuck into the tray, ⇕ resize, Reset layout; `kg:win:<area>`.
  Since build 33 every screen uses them (Tools, Songs, Learn pages and tools, Jam pages, Settings); `Win hint` = ⓘ on the bar, `extra` = bar controls.
  Play keeps its grid + splitters but ☰ Move on a bar moves a panel (`PlayLayout.order` on phones, `sideLeft`/`soloTop` wide; `tests/browser/windows-test.cjs`).
- Hand guide: `components/HandGuide.tsx` (handGroups → one card per hand position) under ProgressionTabs Preview, ExerciseBrowser, the studio lick.
- Ask (menu button "Ask" = search + assistant): `components/SearchSheet.tsx`, `assistant/plan.ts` (AI picks only from building blocks: search results, places,
  exercise types, licks, techniques, beat changes; falls back to the built-in planner `sessions/recipes.ts`), `assistant/providers.ts` (Gemini, Groq, OpenRouter free;
  Claude/ChatGPT paid; keys in `kgx:ai`, never in backups), `assistant/AiSetup.tsx` (Settings → You → AI helper), `assistant/bus.ts` (`askAssistant`).
- Tab from a screenshot: `assistant/TabFromPicture.tsx` (vision AI → ASCII tab → songFromText), in Jam → Find chords and Songs → Add a song. Mic Notes mode is
  labelled a rough guess (full mixes can't be transcribed reliably).
- Sessions: `sessions/session.ts` (timed steps, each opens a Target; `kg:session`), `SessionBar.tsx` (top bar), `MySessions.tsx` (Learn → Today).
- Zero to Hero (guitar): `learn/zeroHero.ts` + `ZeroToHero.tsx` on Learn → Course (ukes keep the path to mastery): the owner's plan doc
  (https://claude.ai/artifact/LQjDVM8yCNx2WmGrkT9Xnm), phases + gates (auto-checked where measurable), start check, daily routine as a session. Videos: the best teacher for each spot (owner 2026-11-02: not JustinGuitar-only; style paths use teachers who play that style).
- Tests: `tests/browser/build20-test.cjs`, build19, build14 tour (Songs tab "Exercises"), search-test.

## Builds 22–24 (shipped as build-24)
- Beat maker: typed tempo + hold −/+, `fitToBars` stretch ≤12% else trim, on-screen notes recorded as notes while looping, 🎚 Volumes (`voiceVol`), keys volume.
- Songbook: `arrangeSong` full arrangements (Carter style / chord-melody), genres country, pop, bluesrock, reggaerock, prog with original songs. Jam: 9 new styles.
- Licks: billy, acoustic, reggaerock (Jawaiian merged in), popsoul, progclean; first 25 per style have breakdowns (`autoBreakdown`). Back steps inside licks.
- AskBubble (✨, draggable, `kg:askBubble`), chat history (`assistant/chat.ts`), read aloud (`assistant/speak.ts`, SpeakPlugin.java). Full screen (ImmersivePlugin.java, `kg:fullScreen`), `--sab` padding.
- Win: tap title folds, ☰ Move / – Hide / ⇕ resize, LayoutHint. Exercises and Songs → Practice are WinAreas. `audio/stopAll.ts` stops sound on page change (`kg:keepMetronome`).
- Rhythm trainer count-in bar. My recordings (`audio/recordings.ts`, `learn/MyRecordings.tsx`, Play "Keep it"). Zero to Hero style PATHS (`pathSteps` in the routine).
- `notes/next-build.md` = the owner's change list between builds (he tests before "ship it").

## Build 25 (owner's UX pass)
- Play: chord peek (`components/ChordPeek.tsx`, hold `[data-chord]` on the tab or chord strip; gone 1.5 s after release), music stand (`stand`, `standZoom`, `.stand-bar`), tidy while playing (`kg:playTidy`), big count-in (`useInTime` countIn) + loop flash (`wraps`), Hear it "Loading sounds…".
- Jump back in (`components/JumpBackIn.tsx`, Learn → Today, Songs → My songs; `routine(v, 15)`), Suggested for you (`exercises/suggest.ts`), lick chainer (`licks/chain.ts`, `components/LickChainer.tsx`, `kg:lickChain`).
- Helper: screen awareness (`assistant/screen.ts` `useScreenInfo` in Play, Exercises, licks, Jam, lessons, Tuner/Tempo/Chords/Scales), compact manual from guide.ts at the top of the prompt (screen state last), quick Play commands (`playCommand`, spoken numbers),
  🎤 hands-free talk (`assistant/listen.ts`, native `ListenPlugin.java`; Play ignores the mic while `talkingNow()`), Gemini retries/fallbacks + streaming (`streamGenerateContent`), thinking off on 2.5 Flash / "low" on 3+, Gemini TTS voice (`speak.ts`, `kg:geminiVoice`); built-in helper keeps the phone voice.
- Tests: `tests/build25-logic.test.ts`, `tests/browser/build25-test.cjs`.

## Build 30 (owner: "think of high quality UX, a million dollar app"; all 8 ideas, each its own checkpoint so any can be undone)
- Practice button (`sessions/practice.ts` `practicePlan(inst, 10|20|30)`, UI in `components/JumpBackIn.tsx`): warm-up → Zero to Hero focus →
  trouble bars (`troubleBars`, Go `{ song, loop, speed: 0.7 }`; `loop: null` clears a loop) → a song (due review / current / songbook). Runs as a session.
- Report card (`play/report.ts` `barMistakes`, `makeReport`; `ReportCard` in PlayScreen): after a whole run (wait: `showReport` from hitAt; In time:
  onFinish, no loop). TabView `marks` = dashed coral trouble bars (`.tab-markband`).
- "I played it right" (`play/taught.ts`, `kg:taught` per input kind): `taughtAlias` before `matchNote`, `chordMatch(chroma, tones, ease)`; pedal action `accept`.
- Then vs now (`audio/thenNow.ts`, IndexedDB `kg-thennow`, `decide()`; `components/ThenVsNow.tsx`): a quiet TakeRecorder on the listener's stream for
  whole runs from the top (`kg:thenNow`, default on); first kept, "now" when ≥10 points better. Report card button + My recordings.
- Music stand big view (`.remote` in PlayScreen): auto on ≤480 px (Fold cover), "Big" in the stand bar, "Show the tab" back (per stand session).
- Icons: `components/Icon.tsx` (`Ico n=…`, `Glyph e=emoji` for badge/celebration data, `instIcon`), lucide-react 0.468.0. No colour emoji in screens.
- Tidy-up: tokens `--r-sm/md/lg/pill`, `--h-xs/sm/md/lg`, `--sp-1..5` in styles.css; use them for new styles.
- What you use (`src/usage.ts`, `kg:usage`, `components/UsagePanel.tsx` in Settings → You): counts screens, sub-pages, Learn routes, Play features,
  and every button press by label (one capture listener). Use it with the owner after a month to trim.
- Tests: `tests/build30-logic.test.ts`, `tests/browser/build30-test.cjs [report,practice,right,tvn,remote,usage]`.

## Builds 32–33 (shipped in build-43; change list with checkpoints in notes/next-build.md items 16–35)
- Beat maker (Koala-style): `studio/pads.ts` (PadDef: kit / rec / file / note / chord, pitch, vol, reverse, mode, fades, choke; `u1..u16` Your pads),
  `padSamples.ts` (IndexedDB kg-pad-samples), `padPlay.ts`, `PadEditor.tsx` (hold a pad to record = Sample mode), `ChopSheet.tsx` (riff → pads),
  `fx.ts` (PerformFx XY: filter/echo/reverb/stutter/crush/gate), parts A–D + song chain (beat.ts), `BounceSave.tsx` + `audio/tap.ts`
  (TapRecorder, encodeWav), redo, looper layers rev/half/fx. Tests `tests/build32-logic.test.ts`, `tests/browser/beatmaker-test.cjs`.
- Helper: `speak.ts` tidySpeech/firstSentence (no pause, no hiss), `plan.ts` AskHow voice (short) / typed (up to 4 paragraphs, stays open),
  `assistant/talkCard.ts` (`kg:talkCardSecs`). Haptics: `audio/tapFeel.ts` (`kg:haptics`, never while the mic records; @capacitor/haptics 8.0.2).
- Android: Psychedelic background never moves on the phone (`motionAllowed()` in theme.ts; web keeps Moving colours). Music stand:
  slim one-row `.stand-bar`, `holdFullScreen()` hides the phone's bars while the stand is open (swipe up brings them back).
- THE COMPOSER (`src/compose/`): `styles.ts` (21 StyleDefs built from the owner's artists: palette, colours, rhythm cells per level, space,
  arpeggio/sequence, doubles, techniques, zone + moves box/roam/open, ending, riff kind, melody backing, pick patterns, program, tuning
  for slack key = open G), `harmony.ts` (timeline, pools), `line.ts` (motif → repeat over the next chord → development → style ending,
  chord tones on strong beats, approach notes, taps, ghost notes, swing; `scoreLine`), `fret.ts` (Viterbi placement + techniques),
  `arrange.ts` (chord melody / fingerstyle: melody + thumb bass + inner notes per backing kind, placed together), `riff.ts` (djent,
  gallop, power, funk16, skank, dub), `voicing.ts` (chord shapes in any tuning), `index.ts` `compose({style, part: lead|riff|melody, …})`:
  best of 24 tries, never empty, capo for open styles. UI `components/TabMaker.tsx` (Jam → Make a tab: Fingerpicking | Licks & solos |
  Chord melody | Riffs; Songs → Exercises → Tab maker). Old LickMaker / chordMelody.ts removed (Must-know licks library stays).
  Fingerpicking: slack, cirillo, percussive (X = slap), pima (3/4), giuliani, arp-maj7. Jam styles: bossa → classical, + slackkey.
- Songbook: originals are `piece`s (sections composed with fixed seeds, `pieceSong`, part kind 'piece', capo 0), genres hawaiian /
  fingerstyle / classical; Romanza uses `texture: 'triplets'` (`tripletSong`). Classical PD: Romanza, Greensleeves, Für Elise, Minuet in G, Canon.
- Slack key: `techniques.ts` slack-tuning/-thumb/-hammer/-vamp + `slackthumb` drill (open G); TUNINGS openg (taro patch) + cwahine;
  Z2H PATHS slackkey + classical. Z2H `Focus.watch` (66 YouTube lessons, `w:<id>` ticks, a watch step every other day).
- Theory videos per instrument: `lessonExtras.ts` `uke` / `bari` + `lessonVideo(id, inst)`.
- Tabs in: `tabs/pdfTab.ts` (pdf.js legacy 4.10.38: text layout, drawn staves → numbers on strings, scanned → `pdfPictures` for the AI
  reader), `tabs/siteImport.ts` (Android only, CapacitorHttp: Songsterr search/meta/CDN track JSON → Song; UG js-store → text; shared
  links import too; untested against the live sites), `components/SiteSearch.tsx`. `audio/transcribe.ts` + `components/Transcriber.tsx`
  (Basic Pitch 1.0.1, model in public/models/basic-pitch, tfjs lazy chunk): Jam → Find chords → Notes from a recording.
- Tests: `tests/build33-logic.test.ts`, `tests/pdf-tab.test.ts` (+ fixtures), `tests/browser/build33-test.cjs [pdf, maketab, transcribe, z2h]`.

## Big update, Steps 2–3 (shipped in build-43 on 2026-11-11; items 47–71 in notes/next-build.md)
- **New chat? Read `notes/HANDOFF.md` first**: state, owner rules, the agreed work queue (Riff Scanner accuracy, Game Mode upgrades with
  YouTube backing minus the guitar, floating finger diagrams everywhere, looper "start when I play", the two courses, brainstorm).
- Riff Scanner sound path: `scan/soundScan.ts` (passes), `audio/transcribe.ts` (Basic Pitch through ONNX Runtime, `ml/models.ts`
  `basicPitchRunner`, tfjs fallback), `ml/run.ts` (guitar-note model + Beat This, downloaded on request), `scan/useSoundScan.tsx`,
  `scan/ScanPlayer.tsx`; `scan/VoiceOut.tsx` "Take the voice out first" (HT-Demucs vocals out before scanning, ≤150 s).
- Shorts: `scan/shorts.ts` + `scan/ShortsFeed.tsx` (YouTube Data API v3 with the owner's key `kgx:youtube`, quota counter, RSS for followed
  channels). Auto video sync: `play/autoSync.ts`, `audio/tempo.ts` `alignAnywhere` (SyncPanel "Sync automatically").
- Get a sound: `studio/GetSound.tsx` (files, YouTube grab, ClipEditor with parts via `ml/voice.ts` `isolate` → `ml/demucs.ts` own STFT/iSTFT
  around `htdemucs_fwd.onnx`; phone runs it natively `MlPlugin.runStems`, half floats), `studio/pitchShift.ts` (Signalsmith Stretch 1.3.2),
  `components/Dial.tsx` pitch dial, `studio/micFx.ts` + `MicFxPicker.tsx`, `studio/analyse.ts` (sample tempo/key), banks A/B (`pads.ts` BANKS).
- Game Mode: `play/game.ts` (sections, highway, Scorer 3×→5×, stars, best per part `kg:gameBest`), `components/GameHighway.tsx` (canvas,
  ball), `components/GameView.tsx` (HUD, end card, Perfect it, Auto speed 25–125 %, Play for me); PlayScreen `gameView` ('playView').
- Step 1 gaps: `theory/layers.ts` `doubleStops`, LayerNeck Double-stops + "Licks over X" (`lickWantKey`), `theory/tuningInfo.ts` +
  `components/TuningExplain.tsx` (Tuner, CAGED explorer).
- **4-track looper** (`src/looper/`): `station.ts` (LoopStation on the shared beat clock `studio/shared.ts`; tracks × parts A/B, takes in
  IndexedDB `kg-looper`, session `kg:looper`; armed commands land on the next bar with a 120 ms grace; Auto or fixed lengths `logic.ts`
  `lengths` = 1 bar … 8× the beat; overdubs fold; bass octave / backwards / half speed rendered once and cached; lead ducks the others;
  free first loop sets the tempo `tempoFromLoop` + `transport.startFrom`; tempo changes stretch takes), `LooperPanel.tsx` (Jam → Looper,
  `LooperBar` strip, NowNeck chord tones + embellishments), `LazyBar.tsx` (strip on Play / Scales only when loops exist), `bridges.ts` (chop onto
  pads, resample to pad / track, save mix to My recordings, send to Riff Scanner via `scan/pending.ts`), `commands.ts` (helper commands
  through `assistant/screen.ts` `useScreenCommands`), `TimingCheck.tsx`. Transport gained `beatBus`, `livePart`, `startFrom`, `keep`
  (stopAll leaves the beat running while the looper has loops). Jam → "Loop over this progression" (`beatFromJam`) replaced the old Jam
  looper; the beat maker's Looper window is the strip. `nav.ts` `setSubPage` now also switches an open screen (`kg-subpage` event).
- Tests: `tests/looper-logic.test.ts`, `tests/browser/looper-test.cjs [basic,free,bass,pedal,bridges,jam,sizes]`, game-test,
  getsound-test, step1-test gaps, build33-test voiceout (+ `gen-ode-voice.py`).

## Next up — pick up here
**The current queue is in `notes/HANDOFF.md` (2026-11-07); the items below are older context.**
0. Build 30 shipped as build-31: after the owner tries it, ASK HIM ABOUT EACH of the 8 items in notes/next-build.md
   (8–15, each with its checkpoint) and revert any he doesn't want (`git revert <checkpoint>`). In a month: go through What you use together.
   Builds 32–33 wait on `big-update` for "ship it" (items 16–35, ask about each after he tries them).
0b. The owner sent a MASTER BLUEPRINT (3 steps: fretboard brain + hand box + 5-layer geometry + voice leading; auto-BPM + Riff Scanner +
   Shorts feed + Yousician game mode; 4-track looper workstation, Progressive Melodic Metal + Dylan Gossett courses, export doc).
   Approved 2026-11-06 and in progress on `big-update` (full text notes/blueprint-part1.txt + part2.txt, answers in
   notes/blueprint-decisions.md; Game Mode spec is complete in part2).
0c. Next work cycle: the DEEP DIVE course (10 units, spec in notes/next-build.md "Saved for the next work cycle"); the owner
   asked for real depth in CAGED, modes, intervals, ear training, voicings, soloing, improvising, voice leading.
1. Owner tries build 29 (his Gemini choice 3.5 Flash Lite answers in 0.7 s; 3.8/3.7 Flash hang or 503 on the free tier; Groq key added = first backup); fix what he finds. Untested on a real phone: 🎤 talk with the USB amp plugged in / while Play listens, Gemini voice, streaming in the Android web view.
2. Note follower accuracy (fewer misreads, accept bends; GP test files in the scratchpad testdata) and a better note detector for Notes mode (own guitar only).
3. Hand position accuracy in Play, Jam looper loud/reliable, ukulele theory, more badges, chord-tone lessons, deep CAGED, a simplicity pass.
4. Keep the brother's Docs guide (https://claude.ai/artifact/7Cuc18hXrt23FDQ1PniqV5) in step with the in-app guide. The owner should switch on GitHub Pages
   (Settings → Pages → Source: GitHub Actions) for the web version.
   Owner rules still hold: only "Brandy" is named on screen; never invent names or titles for the art or the dogs.

## Stage 2 finish + theory course + books (2026-11-11, shipped in build-43)
- **Every item promised, with status: `notes/MASTER-CHECKLIST.md`** (the owner's Master Game Plan PDF line by line + later asks).
- Theory course (`notes/THEORY-COURSE.md`: 8 levels beginner → expert, No Bull = spine of L1–3, Kolb + Alexander + his other books
  for depth, ear training and rhythm in every level, CAGED woven in from L1, optional notation track; lesson standard = MORE depth,
  few quiz links + 3 checks + Explain it back). `src/course/`: `types.ts` (steps why/learn/examples/hear/mistakes/practice/use/
  check/deeper; practice = GOALS not days + optional `challenge`), `progress.ts` (`kg:course`, reviews 1/3/7/30 days → Today plan),
  `level1.ts` / `level2.ts` / `level3.ts` (26 lessons: Levels 1–3 = all of No Bull), `DeepLessonView.tsx` (PracticeStep: warm-up from
  the lesson before, goals, challenge round). Ear drills `learn/theoryQuizzes.ts` (l1-*, l2-*, l3-*; quiz audio can play `chords`
  and `rhythm` with a count-in). Daniel Seriff's 5-fret triad window (owner likes his teaching): `lessonExtras.ts` `keyTriadShapes`,
  tabs keyTriads / keyTriadsEmb; use his approach for L4–L6 triads, voice leading, rhythm parts. Lesson steps can hold a `video` block.
  Old lessons the course covers are gone (`REPLACED` in `learn/lessons.ts` sends old links to the course lesson; the 12 essentials
  file was deleted); the rest stay under "Earlier lessons" until their level is written. `tests/course-logic.test.ts` checks every
  lesson (complete steps, links, tabs on every tuning, neck pictures on drawn frets with true note labels).
- My books (`src/books/`): private book pack from `tools/make_book_pack.py` (cover titles, no authors; NEVER in the repo; the
  owner imports it on the phone), `store.ts` (IndexedDB kg-books: meta, page text, PDFs, topic index; searchBooks, topicPages,
  findRef, matchPdf), `BooksPage.tsx` (Learn → Explore → My books), `InYourBooks.tsx` / `BooksWin.tsx` (lessons, course, CAGED,
  techniques, Scales), helper grounding in `assistant/plan.ts`, books in search. Tests use the made-up `tests/fixtures/book-pack.json`.
- Library chips Practice plan / Scanned / Backing tracks + Style and Tuning pickers (`SongDoc.origin` scan|recording|book).
- Manual PDF: `node tools/make-manual.cjs` (preview server running) → `public/manual/KGuitar-manual.pdf` (Quick Start with Day Mode
  screenshots + every guide section with why/when/how); "Save the manual (PDF)" in How to use KGuitar (`learn/manualFile.ts`).
  Re-run it whenever the guide changes. Guide sections have `why` / `when`.

## Stage 3 harvest + Inspire me (2026-11-12, on big-update)
- Real instruments from the owner's Mac: role-by-role picks and quality rules in `notes/HARVEST-PLAN.md` (private packs only;
  Mac tools in ~/KGuitar-harvest/tools, copied from `tools/harvest/`; he runs Terminal commands himself, Terminal is
  click-only for computer use). Nylon (Orange Tree Modern Nylon), Ample Guitar M and Session Guitarist Strummed Acoustic 2
  arrive later: do the steps that need them last, switch to other work while waiting.
- Jam → Inspire me (`components/InspireMe.tsx`, `theory/chordSets.ts`): chord palettes (Playbox idea: 8 chords, any order),
  mood / colour, lock, shuffle, your order → Jam. Playbox's 224 chord sets come from `tools/harvest/playbox_chords.py`
  (reads Playbox's plain-text .nka arrays; MODES 1 = major) as a PRIVATE chordsets.json, imported on the phone
  (Inspire me "Bring it in…" or the sound-pack folder); stored as `kgx:chordsets` (never backed up). Built-in sets from TEMPLATES.
- Chord names anywhere: `data-chord` (or `components/ChordName.tsx` ChordName / ChordList) → `GlobalChordPeek` (App) pops up the
  finger diagram; Play keeps its own peek (`data-peek-own`). Tests `tests/chordsets-logic.test.ts`, `tests/browser/inspire-test.cjs`.
- engine.ts loads the master worklet with `new URL(…, import.meta.url)` (a `?url` import broke the Node test bundles).

## Audio setups (rig.ts, 2026-11-06)
- Pocket Master over USB + Spark NEO wireless in its 1/4" out (TS plug = LEFT only). `audio/rig.ts`: 'pedal' (auto when the pedal is in
  the device list: everything mono via the `fold` node at the end of engine.ts, `double` takes skipped, no playback of the guitar),
  'stereo' (default; "Switch to stereo" for wired headphones on the pedal lasts until unplugged), 'interface' (opt-in "Hear my guitar
  through KGuitar", input.ts plays the newest open input into `finalOut()`; never the mic or the pedal). Generic USB names: "Yes, that's
  my pedal" (`kg:rig.pedals`). gear.ts kind 'pedal' = USB sensitivity + its own timing (the wireless adds delay). Voice filters incl.
  voiceIsolation are asked off and read back (`filtersStillOn`). UI `components/AudioSetup.tsx` (AudioSetup in the input sheet and
  Settings → Sound, RigChip in the beat maker, RigNotice when it switches). Tests `tests/rig-logic.test.ts`, step2-test `rig`.

## Audio engine (Stage 3, planned)
- `notes/AUDIO-ENGINE.md` is the contract for the new engine every feature will use (parts, packs, buses, one clock). New sound code
  follows its "rules for code written before Stage 3" and adds itself to its checklist.

## Ideas not done yet
Left-handed mode, automatic tempo detection from the video, per-note polyphonic transcription (chords are judged by chroma only), cloud sync between devices.

## Working with the owner
Explain things plainly: a guitarist, not a developer. Ask before deleting anything on their computer.
Tab search: in the phone app, Songsterr and Ultimate Guitar results open straight in KGuitar (siteImport.ts); on the web they open in the browser, then the GP file is uploaded or the text pasted.

## Owner's bug pass + packs as sounds (2026-11-12 evening, test-44+)
- Play readout keeps one shape (no per-note jumping; `.fb-empty` placeholder, mini readout grid); In time shows a steady tally
  (`useInTime` `tally`) + a coloured dot; the music-stand big view no longer flashes per note. Probe: `tests/browser/flicker-probe.cjs`.
- In time cursor walks through rests (`beatOf` of every step). `components/PlayMix.tsx`: Click on/off + volume (`setCatLevel('click')`,
  `kg:cat:<cat>` in engine.ts), Band, your part ↔ band; Wait mode runs a Metronome at the song's tempo. Not shown in Game view.
- Books: `books/pageText.ts` (junk OCR lines → figure markers, picture pages), real page first when the PDF is in (`kg:bookReal`),
  add the PDF from the reader; "Read this page's tab" reads in place (`ScanVideo autoRead`). AskBubble slides off controls (nudge).
- PDF: `staffScan` ignores time signatures (big digits); staves with no text numbers = drawn (Songsterr prints) → ScannedPdf with
  `songsterr` "Artist - Song" → Songs → Add offers "Find it on Songsterr". Stage 4: read drawn digits ourselves.
- Sound packs are sounds: `audio/packSounds.ts` (`pack:<id>` SoundIds, `baseOf` stand-in, `allSounds()` in every picker,
  `refreshPackSounds` at start-up / import / delete, `FIRST_CHOICE` agsj → acoustic; several .kgpack at once). Basses:
  `BASS_PACK` (studiobass-session / -sixties / -modern; no upright, owner), `STYLE_BASS`, Jam "Bass sound" picker, Play's band
  (`setBandBass`). Bass bus compressor in engine/console.ts.
- Harvest state + rules: `notes/HARVEST-PLAN.md` "RESUME HERE" (latest at the end).

## AI coach + fills workshop + looper upgrades (2026-11-14, big-update, test-51)
- Coach (`src/coach/`): trouble.ts (worst bar + why), advice.ts (rules; `fillAdvice` for fills docs), listen.ts (Gemini clip),
  useCoach.ts, CoachCard.tsx (acts: drill / shift / easier / loop / compare "Hear it, then you" / keep), drill.ts (micro-drills,
  coach ramp), lens.ts (style paths), memory.ts (`kg:coachMemory`), endurance.ts, checkup.ts (weekly 5-min check-up),
  backing.ts (coach-made backing tracks → Jam), CoachToday.tsx (Learn → Today), teachGrade.ts + TeachBack.tsx (Explain it back,
  built-in grading), improv.ts + ImprovCoach.tsx (Jam → Improv coach). Helper grounding: `assistant/ground.ts` (course lessons +
  fills ideas into the AI prompt, lesson link). Persona: female, near-neutral, friendly, no name/picture; suggests, he chooses.
- Learn → Explore: Target notes (`learn/targets.ts`, TargetNotes.tsx; levels roots→voice leading, `kg:tnBest`), Ear training path
  (`learn/earSteps.ts`, EarPath.tsx), Call and response (`learn/callPhrases.ts`, CallResponse.tsx).
- Fills between chords (`src/fills/`): shells.ts (top-string triads, free notes, shellPath), make.ts (Mayer 9 steps, Asato 9 steps
  incl. connected part, melodicPart, connectedPart, FILL_LEARN ideas, fillStepOf), metal.ts (chug riffs with lead fills),
  styles2.ts (bluegrass, Atkins Travis, Plini, Mancuso, spread triads & 10ths), FillsWorkshop / MetalWorkshop / Style2Workshop,
  FillIdea.tsx (The idea + links + Explain it back), current.ts (current workshop → Practice button, Today, 10-min routine),
  loop.ts (Loop your own rhythm → looper). Doc ids `fills:<style>:<key>:<prog>:<step>`. Original material only.
- Looper: start mode 'play' (PlayTrigger, findAttack, wrapPreRoll in logic.ts), BarLights (two-colour count-in, beat lamps,
  `data-pulse` edge flash), FloatingLooper + FloatingCard (every page, `kg:looperBubble`, Settings → You). Tests hide the bubble.
- Tests: coach-logic, fills-logic (all styles × keys), looper-logic; browser coach-test, targets-test, ear-test, fills-test, looper float.
- Owner wants everything interconnected (shared progression/key/style across features). Next: owner tests test-51, then brainstorm
  the next phase (Stage 3 engine, Strum Machine, beat maker, Deep Dive course).

## Making beats course + guided tours (2026-11-30, gemini-week; log in notes/RESUME-beats.md)
- `src/course/beats.ts` (28 lessons bt1-start … bt9-pro, course 'beats'), `watchBeats.ts` + `teacherBeatsData.ts` are GENERATED by
  `tools/video-notes/beats-to-ts.py` (review/grids JSON from the Mac's run-mac.js; Claude's edits in `beats-edits.json`: drops,
  rewrites, `_copy`, `_names`, `_whole`). `TeacherBeats.tsx` / `teacherBeat.ts` (votes `kg:teacherBeatVotes`), `beatRecipes.ts` `openRecipe`
  opens the floating beat maker (FloatLayer card 'beats', compact StudioScreen).
- Tours ("Do it with me"): `src/tour/` tour.ts (engine), TourLayer.tsx (ring + coach card, checks the real beat), beatKit.ts (helpers),
  beatTours.ts (21 tours); a lesson Block `{ tour: id }`. Test: `tests/browser/beats-lesson-test.cjs [float] [tour] [tours id…]` (vite
  dev server on :4173; `SIZES=all|tablet`). Don't edit src while it runs (HMR reloads break it).
- Beat features: beat.ts `time` (TIMES 4/4, 4/4t, 3/4, 6/8, 5/4, 7/8), `nudge`, `strip`, `duck`, `tune`, `stack`; transport.ts autoGain/
  autoFilt + `queueAtLoop`; DrumMix.tsx, RefTrack.tsx + refStore.ts, songTimeline.ts + SongTimelineWin.tsx, beatMidi.ts, beatCommands.ts;
  learn/beatEar.ts + BeatEarGames.tsx; link/beatLinks.ts (jamOntoBeat, beatToJam, beatForSong, beatForChords, openBeat).
