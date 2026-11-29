# Guitar courses plan (owner approved 2026-11-28)

Owner's rules for this work:
- Claude works ONLY on the guitar courses. Never fix or change anything Gemini built (Gemini handles its own bugs).
- VIDEOS ARE THE BACKBONE: his paid course videos (Roy Ziv Hexatonic / Modes Navigator / Speed Builder, Paul Davids Electric
  Elevation / Acoustic Adventure, Matteo Mancuso Masterclass; course maps in his Drive `kguitar-all-courses.json`, 567 tagged
  lessons) where they cover a topic, then the best free YouTube lessons. His PDF books SUPPLEMENT (extra drills, "In your
  books" pages, pieces). Each lesson is designed around the videos and uses the drills/tabs the videos teach.
- Tabs transcribed from videos and books stay in his private app only.
- Two levels/pathways per test APK.

## Approved teachers (owner 2026-11-28)
- Theory, neck: LoG Sounds and Signals Music Studio first (234 videos already matched to lessons on the Mac), Daniel Seriff
  (triads, 5-fret system), Paul Davids, Jens Larsen (voice leading, 7ths, chord-tone soloing).
- Technique: Roy Ziv Speed Builder + Mancuso (paid, his), LoG Power Ups series, Ben Eller, Troy Grady, Tom Quayle (legato),
  BERNTH, Rick Graham, JustinGuitar, Andy Aledort, Sarah Longfield + Ichika (tapping), Max Rich, Sound Guitar Lessons.
- Bluegrass: Lessons With Marcel (lead), Jason Carey, Brandon Johnson, Andy Wood; books Flatpicking Essentials 1-2, Teach
  Yourself Bluegrass Guitar, Tony Rice collection.
- Acoustic singer-songwriter: Paul Davids Acoustic Adventure (his), Daniel Chavez (Gossett), The Guitar Factory (Zach Bryan),
  Acoustic Guitar Magazine, Dave Milliken. Sing course "Sing and Play" module.
- Melodic prog: Plini's Guitar World lessons, Roy Ziv Hexatonic/Modes + Mancuso (his), Sarah Longfield, Music Is Win, LoG;
  book Progressive Metal Guitar.
- Fingerstyle: Marco Cirillo, Paul Davids Acoustic, Fingerstyle Guitar School, JustinGuitar; books Fingerpicking Country, Celtic.
- Slack key: Harry's Guitar (free YouTube series, lead) + Jeff Peterson's free page only (owner can't pay); books Keola
  Beamer's First Method + Masters of Hawaiian Slack Key Guitar supplement.
- Later: funk (Tomo Fujita, Cory Wong), neo-soul double stops (Mayer), reggae.

## His paid video courses (owner 2026-11-28: "don't forget my course video lessons like Roy Ziv and Paul Davids")
- Roy Ziv (Hexatonic, Modes Navigator, Speed Builder), Paul Davids (Electric Elevation, Acoustic Adventure), Matteo Mancuso
  (The Masterclass): on his phone (SAF folders) with Gemini's course maps (topics per lesson; `kguitar-all-courses.json` in his
  Drive). Never copied into the repo. Owner: NO separate panel, integrate naturally: his course lessons appear inside the lesson's own Watch section as more
  teachers (WatchHere CourseCard, matched by the lesson's topics via `useCourseMatches`, first Learn step). Every new course/pathway lesson will name its paid-course lessons explicitly (by course
  and lesson title from the maps) as a Watch source, ahead of YouTube where they cover the topic: Speed Builder → technique
  speed units; Mancuso → hybrid/legato/improv; Roy Ziv Hexatonic + Modes → Level 8 and melodic prog; Paul Davids Acoustic →
  acoustic pathway; Electric Elevation → technique/lead. Their drills: from the course's own tab PDFs (lesson tab card).
- Owner 2026-11-28: YES, the Mac + Gemini should watch his paid course videos too. The videos live in his Google Drive, folder
  KGuitar-Courses (id 12VzCPUsaEsryykVJTtz8xuSOevGY4pk7; subfolders Paul Davids - Acoustic Adventure, Roy Ziv - Guitar Modes
  Navigator, Roy Ziv - Guitar Speed Builder, Paul Davids - Electric Elevation, Roy Ziv - Hexatonic MasterClass, Mancuso).
  Course maps: kguitar-all-courses.json in that Drive (6 courses → chapters → lessons {id, title, video path relative to the
  course folder, images (tab pictures), backings, topics}; lessons: Mancuso 74, Electric Elevation 27, Acoustic Adventure 74,
  Hexatonic 171, Modes Navigator 122, Speed Builder 99). Not on the Mac's disk (only Documents is linked, no course folder there).
  Plan: Mac reads them through Google Drive for Desktop (streams files on demand) → run-mac.js `--course-review` uploads one
  video at a time to the Gemini Files API (resumable upload, wait ACTIVE, generateContent with file_data, DELETE the upload
  right after) → notes matched to our theory / technique / pathway lessons with times and drills → video-notes/paidcourse-*.json
  (stays on his Mac, never in the repo). Order: Speed Builder → Mancuso → Acoustic Adventure → Electric Elevation → Modes
  Navigator → Hexatonic. Tell him: on the free tier Google may use uploaded content to improve its products.
  BUILT 11-28: Google Drive for Desktop is on the Mac and signed in. `run-mac.js --paid creators/paid-jobs.json [--only gsb-]`
  (finds ~/Library/CloudStorage/GoogleDrive-*/*/KGuitar-Courses, uploads, waits ACTIVE, asks, DELETEs). `make-paid-jobs.py`
  made creators/paid-jobs.json on the Mac (567 videos; prompt = theory outline + 50 pathway lessons; never in the repo).
  Queue: … review-1-technique, paid:gsb-, paid:mm-, match:level8, review-2-bluegrass, paid:aa-, review-3-acoustic, paid:ee-,
  paid:mn-, paid:hex-. Untested live until the next run (Claude can't open the Drive folder from the Mac link; the Terminal
  run can). If macOS asks whether Terminal may open Google Drive files: Allow.
- Gemini free tier hit its daily limit on 2026-11-28 morning (HST); the Mac script waits 6 h and carries on by itself.

## Songs in the lessons (owner 2026-11-28)
- Every lesson ends with real music. Public-domain tunes go in the built-in songbook (check each title; skip anything uncertain).
  Bluegrass: Salt Creek, Soldier's Joy, Old Joe Clark, Blackberry Blossom, Billy in the Lowground, Red Haired Boy, Bill Cheatham,
  Forked Deer, Sally Goodin, Liberty, Big Sciota, Arkansas Traveler, Turkey in the Straw, Cripple Creek, Angeline the Baker;
  songs Nine Pound Hammer (traditional words, not Merle Travis's 1946 lyrics), John Henry, Shady Grove, Man of Constant Sorrow,
  Little Maggie, Cumberland Gap, In the Pines, Banks of the Ohio, Handsome Molly, Wildwood Flower, Will the Circle (1907 hymn).
  Whiskey Before Breakfast: NOT in the songbook (earliest dated source = Andy DeJarlis's 1957 book, credited to him); teach it
  from the video tutorials, tab only in his private library.
- Added 2026-11-28 (own guitar settings, checked against Traditional Tune Archive sources; `reach` = highest fret for tunes
  with a high B part): Salt Creek, Billy in the Lowground, Red Haired Boy, Bill Cheatham (melody + boom-chicka backing);
  Nine Pound Hammer, Little Maggie (chord charts + backing, no words). The bluegrass "Blackberry Blossom" is NOT the Irish
  reel of that name; it appears to come from Fiddlin' Arthur Smith (1930s): keep it out of the songbook, teach it from tutorials.
  Still to add (check each first): Forked Deer, Sally Goodin, Liberty, Big Sciota, John Henry, Cumberland Gap, In the Pines,
  Banks of the Ohio, Handsome Molly, Wildwood Flower.
- Copyrighted songs (Gossett, Zach Bryan …): taught from tutorials; his own Songsterr imports stay in his private library.
- "Songs for this lesson" (built 2026-11-28, `course/LessonSongs.tsx` + `course/songFocus.ts`, `kg:lessonSongs`): he pins any song
  (Songsterr / UG search in the phone app, or one of his songs) to a lesson; KGuitar finds the bars that use the lesson's skill
  (lessonFocus from the lesson's topics: legato, bends, slides, muting, double stops, triads, chords, scale lines in the key,
  bass runs, sixteenths) and "Practise bars x–y" opens Play looped at 70 %. Shown on every course lesson's Use-it step; the
  pathways get it too. The Songsterr import is still untested against the live site: test it with him on the phone first.
- Theory lessons have "Watch" (built 2026-11-28, `course/watch.ts` generated by `tools/video-notes/make-watch.py` from the Mac's
  match-*.json; `course/WatchHere.tsx`): 135 LoG / Signals videos in 51 lessons, parts placed in their steps. Re-run the script
  when more creators are matched (Level 8 still needs its match run).

## Order
1. Technique course (30 lessons, 10 units) — candidates under review on the Mac now.
2. Bluegrass flatpicking pathway. 3. Acoustic singer-songwriter pathway. Alongside: rebuild the theory lessons around
   LoG / Signals (Level 8 needs a match run first: its lessons didn't exist when the creators were scanned).
Then melodic prog, fingerstyle, slack key; later funk, neo-soul, reggae.

## Lesson shape
Warm-up (from the lesson before) → Watch (2-3 videos, jump-to parts; paid-course clips in the floating video card) →
Understand (own words, key-changeable necks) → Drills from the videos (tabs in Play: Wait for me, then In time with a tempo
ladder; goals not days) → Use it (style backing / looper / Strum Machine) → Check (mic-graded) → Explain it back; challenge round.

## Gemini's tools wired into lessons (open them pre-set; never change them)
From-your-courses clip engine + floating video card; lesson tab card ("Play this page") for course tab PDFs; Drill Lab, Burst
Mode, Speed Builder Lab (clean-BPM log, endurance); Fretboard Game (L1 + warm-ups); CAGED Warmup Studio + Arpeggio Connector
(L4/L6); hexatonic scales + modal drone (L8, prog); Harmonic Flow / Chord Path wheel + Circle masterclass (L2/3/5/7);
AI composer styles for style backings; Strum Machine (acoustic, rhythm); beat maker + looper; Melodic Improv Gym games
(Chord-Tone Sniper L6, Call & Response / Note-Limit phrasing, Neck Teleporter); pro/classic licks for style lick sets; left-hand
coach + mini grips; Game Mode stars for pieces; Sing "Sing and Play"; Practice button / sessions build the day; phone/tablet sync.

## Technique course outline (lesson ids → candidates in the Mac's creators/review-technique.tsv)
U1 Picking: t1-grip grip and motion · t1-alt1 one-string alternate picking · t1-cross string changes · t1-seq sequences
U2 Fretting hand: t2-indep finger independence · t2-stretch stretches and shifts · t2-sync hand synchronisation
U3 Legato: t3-hopo hammer-ons/pull-offs · t3-runs 3nps runs · t3-flow across strings, slides
U4 Bends: t4-bend in tune · t4-vib vibrato · t4-expr double-stop / unison bends
U5 Hybrid: t5-hyb1 basics · t5-hyb2 rhythm and chicken pickin · t5-hyb3 lead, wide intervals (Mayer, Mancuso)
U6 Economy and sweeps: t6-econ · t6-sweep3 · t6-sweep5
U7 Skipping: t7-skip · t7-wide
U8 Tapping: t8-tap1 basics · t8-tap2 two-hand (Ichika, Plini) · t8-tap3 tapped chords
U9 Rhythm hand: t9-mute muting · t9-funk 16ths and funk · t9-rud rudiments, selective picking, thumping
U10 Speed and time: t10-speed bursts and ramps · t10-odd odd meters · t10-etude putting it together

## Technique course: built so far (src/course/technique.ts, 2026-11-28)
- Units 1-4 written (13 lessons: t1-grip … t4-expr): why / learn / mistakes / practice goals (library exercise codes via Task
  `exercise`, opened with the card scrolled into view; Gemini's Speed Builder Lab / Drill Lab / bends trainer / must-know licks
  via Task `go`, never changed) / use it (songbook fiddle tunes, licks; Songs for this lesson) / check + Explain it back.
- Listed under the theory course in the Theory page (PathCourse in LessonReader.tsx) only when PATH_READY.technique is true or
  `kg:previewPaths` = '1' (tests). Flip PATH_READY when every lesson has its reviewed videos (owner rule).
- 11-28 afternoon: Units 1-4 have their videos (src/course/watchTechnique.ts, 39 videos, generated: Mac
  `.tmpcheck/pick-review-videos.py` (fit/teaching >= 4, max 2 per channel, oEmbed) -> `tools/video-notes/review-to-ts.py` with
  Claude's wording + step per main part in `tools/video-notes/watch-tech-edits.json`). Inside/outside picking was backwards in
  t1-cross and in Claude's PK-5/PK-6 loops: fixed (outside = pick strikes both strings from outside the pair; to a thinner string
  down then up). Gemini's PK-13 "switch" has the same mix-up: NOT changed (owner rule), just not used in the lesson.
- The Mac went to the paid level on 11-28 (owner + Gemini set it up; spend cap in AI Studio); reviews run ~2 a minute.
- 11-28 evening: Units 5-10 written; ALL 30 lessons now have 2-3 videos (89 videos, 226 parts; picked list in
  tools/video-notes/picked/watch-tech.json, wording in watch-tech-edits.json). t10-etude's 2nd video (BERNTH 25-min workout) was
  added by hand from the reviews. Next for technique: the paid Speed Builder / Mancuso notes (as CourseCards they already match by
  topic; once their notes are in, name the exact course lessons per step), then flip PATH_READY.technique.
- (older) Still to do: Units 5-10 (17 lessons); then, from the Mac's review-1-technique + paid Speed Builder / Mancuso notes: Watch
  videos per step (watch.ts via make-watch.py extended to review-*.json), each video's drills (tabs checked by Claude) as
  practice goals, and the named paid-course lessons. Tests: tests/technique-logic.test.ts, tests/browser/technique-test.cjs.

## Mac queue ("Start video notes.command", in order)
match singles / logsounds / signals (done) → course videos (jobs.json, now 126 jobs incl. Level 8) → review-1-technique →
match level8 (creators/level8.tsv: 57 modal LoG/Signals videos, so Level 8 gets Watch videos; re-run make-watch.py after) →
review-2-bluegrass → review-3-acoustic. The start file was swapped by rename, so a running window keeps its old copy.

## Mac pipeline
`run-mac.js --review --videos creators/review-<name>.tsv` (lines: id, title, secs, lessonId, lessonTitle, course) →
`video-notes/review-<name>.json`: fit / teaching / practice scores, key points, mistakes, drills with times and on-screen tabs
(tabSure), best part, verdict. "Start video notes.command" runs every creators/review-*.tsv after the course videos.
Candidates found with yt-dlp search on the Mac (titles/links only), checked to load; Claude picks 2-3 per lesson from the
reviews and checks every tab before it goes in.

## Bluegrass + acoustic courses (2026-11-28 evening)
- src/course/bluegrass.ts (10 lessons, units of 2: b1-rhythm … b10-speed) and src/course/acoustic.ts (a1-anchor … a10-song) are
  written and tested (tests/technique-logic.test.ts covers all three; browser bluegrass-test.cjs / acoustic-test.cjs). Both are
  hidden (PATH_READY false) until their videos are in: Mac queue now runs review-2-bluegrass and review-3-acoustic BEFORE the
  paid courses (start file swapped 11-28; takes effect when the owner restarts the window). Then: pick-review-videos.py on the
  Mac for b*/a* ids -> picked JSON -> review-to-ts.py (generalise WatchHere to WATCH_BLUEGRASS / WATCH_ACOUSTIC), own wording per
  main part, flip PATH_READY. Non-PD standards (Blackberry Blossom, Whiskey Before Breakfast, Beaumont Rag) only via videos +
  Songsterr pins, never the songbook.

## All pathway courses written (2026-11-28 night)
- Written + tested (tests/technique-logic.test.ts checks every lesson of every course; browser <course>-test.cjs walk each):
  technique (ON), bluegrass b1-b10, acoustic a1-a10, prog p1-p10 (src/course/prog.ts), fingerstyle f1-f10 (fingerstyle.ts),
  slack key s1-s10 (slackkey.ts), funk k1-k8 / neo-soul n1-n8 / reggae r1-r8 (grooves.ts, built with the `mk` helper).
  All but technique are hidden (PATH_READY in LessonReader.tsx) until their videos are in.
- Video candidates on the Mac: creators/review-2-bluegrass.tsv, review-3-acoustic.tsv, review-4-paths.tsv (prog / fingerstyle /
  slack key, 180), review-5-styles.tsv (funk / neo-soul / reggae, 144). Queue (start file, needs a restart of the window to take
  effect): … review-1 … review-5, match:level8, then the paid courses.
- When reviews land: on the Mac `.tmpcheck/mkwatch.py <ids,…> ../video-notes/review-review-N-….json` writes watch-N-….json;
  stage it, then `tools/video-notes/review-to-ts.py <picked.json> src/course/watchPaths.ts WATCH_PATHS <edits.json>` (merge all
  pathway picks into one picked file), write own wording per main part, flip PATH_READY per course.
- Paid courses: `tools/video-notes/link-course-maps.py` (on the Mac) turns video-notes/paid-courses.json into
  kguitar-all-courses-linked.json (clips tagged with KGuitar lesson ids). Uploaded to his Drive / KGuitar-Courses on 11-28
  (Speed Builder + part of Mancuso; re-run and replace the Drive file as more notes come). He imports it on the phone: Video
  lessons → Sync maps from Drive → pick the -linked file. WatchHere asks useCourseMatches([lesson.id, ...topics]) so linked
  clips come first, with their minutes.

## Soloing & improvising course (2026-11-28)
- src/course/improv.ts: i1-pent, i2-phrase, i3-expr, i4-neck, i5-blues, i6-changes, i7-modal, i8-motif, i9-ear, i10-jam
  (5 units of 2, built with grooves.ts `mk`), hidden (PATH_READY improv false). Tests: technique-logic (prefix i), browser improv-test.
- Video research: creators/review-6-improv.tsv on the Mac now 115 candidates (owner asked for deep research: 31 targeted
  searches added Jens Larsen, Active Melody, Brian Kelly, JustinGuitar, Steve Stine, Signals, Pow Music …). Copy in
  notes/research/improv-video-candidates.tsv. Weak spots in the first list (play-along songs for i9, songwriting for i6) are
  outscored by the new ones; the review decides.
- Paid courses: creators/paid-jobs.json regenerated with all 6 review lists (114 pathway lessons incl. improv; old copy
  .tmpcheck/paid-jobs-before-improv.json). Mancuso/Speed Builder notes done before this don't know i*/k*/n*/r*/p*/f*/s* ids;
  re-running Mancuso (~$1.20) would link it to improv: owner's call.
- Owner asked Gemini to lead "link the features together": handoff notes/GEMINI-BRAINSTORM-LINKING.md (brainstorm first).
- 11-28 night: bluegrass, acoustic, improv SWITCHED ON (PATH_READY true). Picks: Mac `.tmpcheck/mkwatch.py <ids> ../video-notes/review-review-N-x.json`
  → watch-N-x.json (copy with `cat > …-c.json` if staging says hardlinked) → merged into tools/video-notes/picked/watch-paths.json →
  `review-to-ts.py picked/watch-paths.json src/course/watchPaths.ts WATCH_PATHS tools/video-notes/watch-paths-edits.json`
  (edit keys `vid:from`, or `vid:from#a10` for one lesson). Dropped: Nirvana bridge (i2, off topic), Active Melody scale drill (i9).
  technique-logic now checks every switched-on course has 2+ videos per lesson on real steps. Next: review-4-paths, review-5-styles.
- 11-29: ALL pathway courses switched on (prog, fingerstyle, slack key, funk, neo-soul, reggae too): WATCH_PATHS = 237 videos,
  681 parts. Thin lessons topped up with teaching ≥3 (`.tmpcheck/mkwatch3.py`, writes over watch-<name>.json: copy first!):
  s10-style (Mark Nelson Hi'ilawe, Keola Beamer), n4-triads (Asato lessons); p8-djent borrows Sean Daniel's palm-muting video.
  Dropped: lap/steel-guitar videos (s4, s6), a bass lesson (r4), a jazz-tune lesson (k6). Edit keys are now lesson-scoped
  (`vid:from#p8`) whenever a video is used in more than one lesson.
- Paid courses: Speed Builder 99, Mancuso 74, Electric Elevation 24, Modes Navigator 120, Hexatonic 171 watched. Acoustic
  Adventure: 72 "video file not found" (folder/file names in Drive differ from the map) → fix paths, then `--retry-failed`.
- 11-29: linked course map re-made (490 paid lessons, 1387 clips tagged with KGuitar lesson ids) and uploaded to Drive
  KGuitar-Courses as kguitar-all-courses-linked.json (id 1FDTA70wF_8CSLcfl7qwZIIecUWjwGdZb; the 11-28 one was renamed "(old 11-28)").
  Acoustic Adventure (corrected): the videos ARE in Drive, in "Guitar Courses /Paul Davids Acoustic Adventure /" (trailing spaces),
  named "….mp4.mp4". KGuitar-Courses/Paul Davids - Acoustic Adventure has only empty folders. run-mac.js findVideo now tries
  `<stem>*.mp4/.mov/.m4v` in every copy; copy it to the Mac (Documents/KGuitar/tools/video-notes) and run paid:aa- --retry-failed.
  Lesson: search the WHOLE Drive (by a file name from the map) before saying something is missing.
- 11-29 owner "do it, I like it" (ideas list): BUILT, each its own commit on gemini-week:
  * Your video courses, start to finish (course/paidMap.ts + PaidCourseMap.tsx, kg:paidPracticed): every paid video in order,
    watched (Gemini's kg:lessonProgress) + practised (its GP tab played in Play / a linked lesson done / ticked), Next video, Practise.
  * Watch, then play (course/WatchThenPlay.tsx in WatchHere): drill clip loops 3×, Check before you play (review mistakes),
    teacher's tempo → exercise opens at the start tempo, goal shown in Exercises (course/tempoGoals.ts, kg:tempoGoals);
    You vs the teacher (TakeRecorder → My recordings). Easier / going-further labels + "Too hard?" line.
  * Study tools (course/study.ts + StudyTools.tsx): review cards (key points + clip on review days), Your week (Gemini's active
    courses, one lesson a day in turn, reviews first), skill map, teacher playlists per course. units.ts holds UNIT_NAMES.
  * src/course/watchExtras.ts from tools/video-notes/drill-extras.py (level, key points, mistakes, drill tempos) — ALL six reviews now (11-29: 268 videos, 118 tempos); was
    review-1/2/3/6 only: re-run with review-review-4-paths.json + -5-styles.json when the Mac is linked (rt1.json = review-1 gunzipped).
  * Not built (no data yet): tone tips (needs a new question in the review prompt), songs-that-use-this beyond Gemini's
    "Where this shows up". Paid PDF/picture tabs → Play stay Gemini's lesson tab card ("Play this page"); GP tabs via Practise.
  Tests: paid-map, watch-play, study-logic (npm test); browser watchplay-test, study-test.
