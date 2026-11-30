# Resume here: beat maker big job (owner 2026-11-29 evening)

Owner asked (all approved, "begin your work"): ONE test APK only when EVERYTHING below is done, incl. the Gemini video results.
He has never made a beat: lessons must walk him through every beat-maker function, step by step, and check he did it.

Layout he chose: option 2 = the beat maker opens as a FLOATING WINDOW over the lesson page (FloatCard 'beats', with move,
resize, opacity, bubble like his other floating widgets). `openRecipe(id)` now does pushBeat + openFloatingCard('beats');
`{page:true}` opens the full page.

Work queue (tasks 70-78):
1. Gemini video job on the Mac (Start video notes.command, started 2026-11-30 06:29 UTC): beats review (93 videos) then grids
   (Pro, 3 tries, $12 cap). When done: on the Mac VM run
   `cd ~/mnt/Documents/KGuitar/.tmpcheck && python3 beats-to-ts.py videos ../video-notes/review-review-7-beats.json video_lessons.md /tmp/watchBeats.ts`
   and `... grids ../video-notes/grids-7-beats.json ../video-notes/review-review-7-beats.json video_lessons.md /tmp/teacherBeatsData.ts`
   (device_stage_files refuses files there (hardlink error): print the TS with cat / gzip|base64 and write it into
   src/course/watchBeats.ts and src/course/teacherBeatsData.ts). Check the "left out" list; add tests (lesson ids exist, rows valid).
2. Floating beat maker for lessons (task 74) + guided tour engine "Do it with me" (task 75): spotlight the real button, bubble
   text, waits for the real action (checks the beat), wrong tap = hint. Tours for EVERY function.
3. Gaps 1-8 (all approved, each its own checkpoint): triplet grid + odd meters; push/pull per drum; mix strip per drum
   (pan, tone, punch) + duck to kick; tune kick/808 to key, glide, stack; reference track from a YouTube link (+ file):
   loop, My beat / The song flip, tempo + key; beat ear training games; song timeline + automation lanes; MIDI export.
4. "Start here" unit (first beat in 10 min, guided) + tour per function + lesson checks that read the beat.
5. Integrations: ideas 1-5 and 7-12 from the chat (NOT 6 = Practice button/Today plan).
6. Full test pass (cover 412, inner 840, tablet; day/night/psy), guide + manual + HANDOFF + Project doc, then test APK + rundown.
Don't change Gemini's KEEP work; push only to gemini-week.

## Progress log
- 2026-11-30 ~00:40 HST: done + pushed: floating beat maker from lessons (fixed StudioScreen compact switching float screen),
  tour engine (src/tour/: tour.ts, TourLayer.tsx, TourButton.tsx, beatKit.ts, beatTours.ts; lesson Block `{ tour: id }`),
  FloatCard `wide` + 'kg-float-reveal' event, tour "first-beat" in bt1-grid (tests/browser/beats-lesson-test.cjs float|tour pass
  on cover + inner). Teacher beats converter improved (align tries, pair agreement >= 0.75, hit check); partial run kept 44.
- Gemini Pro models are NOT available on his key ("no model"): grids ran on gemini-3-flash-preview (cheaper, less exact; the
  voting filters it). Grid run ~465 clips, ~$9-10 of his $12 monthly brake.
- Deck facts for the tours: swing is NOT in the deck (only the classic header): add a Swing slider to FX & Export → Settings &
  Quantize. The deck's sections are Clips & Scenes (8 scenes x 4 lanes), not Parts A–D: the song timeline (gap 7) should
  arrange scenes. The Grid tab's quick grid edits only the first drum row (beat.rows[0]); tours use Studio ▾ → Step Sequencer Grid.
- Next tours to write (src/tour/beatTours.ts), then put `{ tour: id }` blocks in each lesson's "In the beat maker" step and fix
  the lessons' "how" text to match the deck: loud-soft (Soft/Normal/Accent paint), tempo+key, undo/clear/erase, record pads
  (Rec, count-in, click, Tighten), swing, rolls + chance (Row tools?), bars + Copy Bar 1→All, scenes, bass/chord lanes,
  sounds/kits/layers, mixer, FX pad, export/save, beatbox, hum, Pocket Band.
- 2026-11-30 ~01:30 HST: gaps done + pushed: 2 push/pull (Beat.nudge), 3 Drum mix (Beat.strip, Beat.duck; DrumMix.tsx in the
  Mixer window), 4 tune (Beat.tune, drumPitch, Tune to the key) + stack (Beat.stack) + 808 legato glide, 5 Reference track
  (RefTrack.tsx, refStore.ts; AI & Band ▾ → Reference track), 6 Beat ear training (learn/beatEar.ts, BeatEar.tsx; Learn →
  Explore), 8 Save as MIDI (studio/beatMidi.ts). Swing slider + hold-a-box repeats/chance added to the deck. 17 tours.
  Video parts in 20 lessons (watchBeats.ts, beats-edits.json). LEFT: gap 1 triplets + meters, gap 7 song timeline + automation,
  teacher beats data when the grids run ends, guide/search/manual for all of it, the "Start here" unit, integrations,
  full test pass, then the APK. Tests: tests/browser/beats-lesson-test.cjs [float] [tour] [tours], beat-midi, beat-ear.
- 2026-11-30 ~06:00 HST: grids run finished (465 clips, ~$9.97 of $12): 70 teacher beats kept (teacherBeatsData.ts; renames +
  beatbox → bt1-backbeat in beats-edits.json `_names` / converter). The extra-videos run ("Start beat videos extra.command")
  STOPPED at once: Gemini billing limit / prepaid balance (HTTP 429). So the 8 lessons it was for got whole videos from
  beats-videos-extra.tsv instead (`_whole` in beats-edits.json: oEmbed author + length from the Mac VM's curl), 2 per lesson.
  When the owner adds credit: run the extra command again, then `beats-to-ts.py videos` with the merged reviews
  (the watched parts replace the whole videos automatically, since `_whole` only fills lessons with < 2).
  Also done: Start here lesson topics, beats course lessons get the beat maker as a lesson tool (courseLinks: c === 'beats'),
  Tempo → "Make my own beat at N", fills → "Make a beat for it" (beatLinks.beatForChords), tour guitar-loop (Guitar Loop strip).
