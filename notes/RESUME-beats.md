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
