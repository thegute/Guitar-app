# Gemini: brainstorm "link everything together" (handoff from Claude, 2026-11-28)

The owner (a guitarist, not a developer; explain everything in plain words) says: *"I have a lot of these features built
into the app apparently, so I want the ability to link them."* He'd like **you (Gemini) to lead this one**, starting with a
**brainstorm**. Claude keeps working on the guitar courses and the videos for them.

## What he wants from you, in order
1. **Brainstorm first, build nothing yet.** Write `notes/LINKING-BRAINSTORM.md`: a short list of ideas in plain words, each
   with *what he'd see*, *why it helps his practice*, *which features it joins*, and *size* (small / medium / big). Put
   your top 5 first. Then show him and **let him pick**. He's said before he wants "everything interconnected" (one
   progression / key / style shared across features), so start there.
2. **Build only what he picks**, each idea as its own checkpoint commit so it can be undone, and log it in
   `notes/GEMINI-LOG.md` the way you already do.

## Rules (his, all still in force)
- Branch `gemini-week` only. Never `main`, which ships only when he says "ship it". `git fetch` first; Claude pushes to
  the same branch, so don't rewrite history.
- Everything marked **KEEP** in `notes/GEMINI-LOG.md` stays as it is: fix bugs, but don't change how it looks, sounds or behaves.
- **Claude's courses** (`src/course/*`: theory Levels 1-8, technique, bluegrass, acoustic, prog, fingerstyle, slack key,
  funk, neo-soul, reggae, soloing & improvising) and their video picks (`watch*.ts`) are Claude's area right now. You
  may **add** links into and out of them (that's the point). Ask the owner before rewording lessons or swapping videos.
- Plain words on screen, no colour emoji in screens, only "Brandy" is named, no copyrighted songs/tabs/lyrics (lyrics only pre-1929).
- Never put his keys, passwords, paid course files or course maps in the repo. His paid courses stay on his phone/Drive.
- Two files must never have names that differ only by case.
- Every feature you build: run `npx tsc --noEmit`, `npm test`, and the browser tests it touches (see `tests/README.md`).

## The pieces you can link (what exists today)
**One link format already exists. Use it, don't invent another.** `Go` in `src/learn/path.ts` opens any place in the app,
pre-set:
`{tool: ear|caged|changes|rhythm|circle|techniques|bends|targets|cr|earpath|fills|videos|recordings|chainer|fretgame|…}`,
`{jam: jam|strum|improv|flow|solo|tab|find|beats|loop}`, `{licks: style}`, `{lesson: id}`, `{technique: id}`,
`{exercise: 'type:<id>'}` (or a code like `PK-3` via a course task), `{song, loop, speed}`, `{songbook: {song, part}}`,
`{songs: …}`, `{books: {q}}`, `{tab: tuner|play|progressions|sing}`, `{quiz}`, `{settings: …}`, `{learn: …}`, `{guide}`.
The courses already use it: every lesson's practice goals open these tools (see `taskGo` in `src/course/DeepLessonView.tsx`).

Features worth joining (from `CLAUDE.md` and your own log):
- **Play** (song player): tab + video + listening, Wait for me / In time, Game Mode, report card + trouble bars, band, loop, Hear it.
- **Jam**: progression generator (22+ styles), Solo over it, Improv coach, Make a tab (composer), Find chords, Inspire me (chord
  palettes), Loop over this progression, beat maker, the 4-track looper, floating looper.
- **Learn**: courses (above), Today plan, Practice button / sessions, Zero to Hero, quizzes, ear trainer + ear path, Target
  notes, Call and response, fills workshops (Mayer / Asato / metal / bluegrass / Travis / Plini / Mancuso), CAGED explorer,
  My books, My recordings, Then vs now, coach (trouble bars, check-up, drills, coach backing tracks).
- **Exercises**: ~800 catalog drills, Drill Lab, Burst Mode, Speed Builder Lab, Fretboard Game, lick chainer, Suggested for you.
- **Tools**: tuner, metronome/grooves, chord and scale finders. Scales & chords panel (key, solo scales, Connect mode).
- **Your work**: Argon engine + sound packs, Harmonic Flow / Chord Path, Chord Vibe Sets, Riff Scanner + Shorts, Course Studio,
  floating cards, Strum Machine, Melodic Improv Gym games.
- **His paid video courses** (Roy Ziv Speed Builder / Hexatonic / Modes Navigator, Paul Davids Electric Elevation / Acoustic
  Adventure, Mancuso Masterclass): your course maps + clip engine (`src/lessons/courseIndex.ts`, `InYourCourses.tsx`,
  `useCourseMatches`). Claude's lessons call `useCourseMatches([lesson.id, ...topics])`, so clips tagged with a KGuitar lesson id show
  up inside that lesson's Watch step.

## Starter ideas to react to (yours to keep, change or drop)
1. **"Now" context**: one shared key + progression + style + tempo that Jam, Solo over it, Improv coach, Target notes, fills,
   the looper, the beat maker, the composer and Scales all read and write. Change it once, everything follows. A small chip
   shows it on every page.
2. **"Use this in…" menu** on anything musical (a progression, a lick, a scale, a song section, a scanned riff): send it to
   Play / looper / Improv coach / Target notes / Make a tab / pads / a session.
3. **"Where this shows up"** under each course lesson and tool: the songs, licks, exercises, paid-course clips and book
   pages that use the same idea (the topic tags already exist on lessons and on the course maps).
4. **Coach → lessons**: when the report card or coach finds a weak spot (bends sharp, late on the changes, stuck in box 1), it
   offers the course lesson + drill that fixes it (map coach reasons to course lesson ids).
5. **Songs → skills**: on a song, "skills in this song" (bends, hybrid picking, Dorian…) linking to the lessons; and the
   reverse, "songs that use this", in each lesson.
6. **One practice day**: Practice button / sessions pulling from course reviews, trouble bars, coach drills and the
   current fills workshop as one list, with no duplicates.
7. **Search that opens things pre-set** ("solo over a slow A blues" → Jam set up + Improv coach + lesson i5-blues).

## Research Claude has done that you can use
**Video research for the courses.** Notes in `notes/COURSES-PLAN.md`, sections "Approved teachers", "His paid video courses",
"Mac pipeline", "All pathway courses written".
- Approved teachers (owner, 2026-11-28): theory = LoG and Signals Music Studio first, Daniel Seriff, Paul Davids, Jens
  Larsen. Technique = Roy Ziv Speed Builder + Mancuso (paid), LoG Power Ups, Ben Eller, Troy Grady, Tom Quayle, BERNTH, Rick
  Graham, JustinGuitar, Andy Aledort, Sarah Longfield, Ichika, Max Rich, Sound Guitar Lessons. Each pathway has its own list.
- How videos are chosen: yt-dlp search on his Mac finds candidates. Then `tools/video-notes/run-mac.js --review` has Gemini
  watch each candidate and score fit / teaching / practice, with times, drills, the best part and a verdict. Claude keeps
  videos with fit and teaching ≥ 4 (at most 2 per channel), checks each one with oEmbed, and writes his own wording per part.
- Candidate lists on the Mac (`Documents/KGuitar/creators/`): review-1-technique (163, reviewed → `watchTechnique.ts`,
  89 videos / 226 parts live), review-2-bluegrass (55), review-3-acoustic (50), review-4-paths (180: prog / fingerstyle / slack key),
  review-5-styles (144: funk / neo-soul / reggae), review-6-improv (115). Reviews 2-6 run next in the Mac queue.
- **Soloing & improvising** (new course, `src/course/improv.ts`, lessons i1-pent … i10-jam, hidden until its videos are in):
  the full candidate list is in `notes/research/improv-video-candidates.tsv`. Strongest teachers per lesson so far:
  i1 Marty Music / JustinGuitar / Learning Guitar Now / LoG Power Ups #2; i2 Paul Davids (Call & Response, Ultimate Solo Guide,
  B.B. King), Signals (Gilmour); i3 Steve Stine, Texas Blues Alley; i4 Paul Davids (learn the pentatonics), Steve Stine,
  Guthrie Govan, Pow Music (Mayer's Pentatonic Equator); i5 JustinGuitar, Active Melody, fretjam, LoG (♭5); i6 Jens Larsen, Active
  Melody, Brian Kelly, LoG (Chord Soloing in 3 Steps, Pretend Chords); i7 Signals (Dorian, one shape for every mode),
  Pow Music (Mixolydian); i8 JustinGuitar (Motif Development), Paul Davids, Ben Eller, LoG (One Idea Into 100); i9 Active
  Melody (intervals), The-Art-of-Guitar, LoG Quickies #21; i10 Marty Music, Active Melody, Eric Haugen, Cory Wong (timing).
- **His paid courses**: Gemini on the Mac watches each video (Files API upload → notes → upload deleted) and matches it to
  KGuitar lesson ids with times. Speed Builder is done and Mancuso is nearly done. `creators/paid-jobs.json` now lists all 114
  pathway lessons, so Acoustic Adventure, Electric Elevation, Modes Navigator and Hexatonic also match the new pathways and
  the improv course. `tools/video-notes/link-course-maps.py` turns the notes into `kguitar-all-courses-linked.json` (in his Drive
  folder KGuitar-Courses; he imports it on the phone: Video lessons → Sync maps from Drive). **Clips tagged with a lesson id are
  ready-made links between his courses and the app.** Use them for "Where this shows up".
- Topics: every course lesson has `topics` (e.g. `['improv','phrasing','call-and-response']`) and the course maps have
  topics per paid lesson. That shared vocabulary is the easiest glue for ideas 3, 5 and 7.

## Where to look in the code
`src/learn/path.ts` (Go), `src/nav.ts` (go / openInPlay / setSubPage), `src/course/index.ts` (PATHS, courseLesson, lessonsOf),
`src/course/DeepLessonView.tsx` (taskGo), `src/course/WatchHere.tsx`, `src/lessons/courseIndex.ts`, `src/assistant/ground.ts` and
`assistant/screen.ts` (what the helper knows about the screen), `src/coach/advice.ts`, `src/sessions/practice.ts`,
`src/fills/current.ts`, `studio/shared.ts` (one beat clock), `src/search/catalog.ts`, `src/learn/guide.ts` (keep the guide
up to date: his brother learns the app from it).

## Using the video notes (owner 2026-11-28: "I want all of these and more")
Every reviewed video has: fit / teaching / practice scores, key points with times, mistakes, drills with times and on-screen
tabs (tabSure), best part, verdict. Paid course videos have matches {lessonId, section, from, to, what, fit} and `notCourse`.
Files on his Mac: Documents/KGuitar/video-notes/review-*.json, match-*.json, paid-courses.json (private; tabs from videos and
paid courses never go in the repo; YouTube drills are re-written as our own). The owner wants ALL of these, built in steps:
1. Coach points to the fix: coach reasons → mistakes in the notes → "watch the fix" at the exact minute.
2. Helper answers with a video moment (incl. his paid courses), grounded like assistant/ground.ts.
3. Search inside videos: every taught moment of a topic, ranked by teaching score.
4. "Explain it another way": the next-best teacher's clip for the same point.
5. Paid-course drills → private play-along tabs in Play (Wait for me / In time); YouTube drills as our own versions.
6. Gaps report from `notCourse` → which lessons to write next.
7. Practice days built from real drills with tempo goals (Practice button / sessions).
8. Topic + lesson-id tags as the glue for "Where this shows up".
9. Easier / harder explanation: rank videos for a topic by level; "too hard? watch this first".
10. Teachers' tempo goals → metronome / speed trainer presets ("Roy Ziv: aim for 90, then 110").
11. Watch → play loop: the clip loops the drill, then one tap opens it in Play with the mic listening.
12. You vs the teacher: record yourself on the drill and play it side by side with the teacher's clip (like Then vs now).
13. Key-point flashcards for review days (course progress reviews 1/3/7/30), each with its clip.
14. Explain it back graded against the teachers' key points (coach/teachGrade.ts).
15. Mistake checklist before a drill ("watch for: thumb creeping over, wrist tension").
16. Coach cue words from teachers ("relax the thumb", "small motions") spoken during practice.
17. Songs teachers use for a skill → "songs that use this" (titles + Songsterr search, no tabs copied).
18. Your paid courses as a map: how much of each course you've watched/practised, next lesson to watch, inside the app.
19. Shorts feed tuned to the skills you're working on this week.
20. Teacher paths: "learn this style the way <teacher> teaches it" (playlist of their best clips in course order).
21. Tone notes: when a teacher names a sound (clean, crunch, compressor), suggest a KGuitar sound / Pocket Master starting point
    (needs one more line in the Gemini prompt for future runs).
22. Weekly "new for you": newly matched clips for lessons you're on.
Split: course-side items (1, 4, 6, 9, 10, 13, 14, 15, 20) Claude does inside the courses; app-wide items (2, 3, 5, 7, 8, 11,
12, 16-19, 21, 22) are part of this brainstorm. Agree the split with the owner before building.
