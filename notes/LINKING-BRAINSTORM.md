# Linking KGuitar Together — Brainstorm (for Owner Review)

You already have a huge set of tools inside KGuitar: Play + Game Mode, Jam, Strum Machine, AI Beat Maker, Voice Studio, 4-Track Looper, Melodic Improv Gym, Fretboard Game, Speed Builder Lab, Drill Lab, Target Notes, Call & Response, Fills Workshops, Riff Scanner, Theory & Pathway Courses (Technique, Bluegrass, Acoustic, Prog, Fingerstyle, Slack Key, Funk, Neo-Soul, Reggae, Soloing/Improv), your PDF books, and your paid video courses (Roy Ziv, Paul Davids, Mancuso).

Right now, most of those tools remember their own separate key, tempo, or progression. Below are **10 plain-English ways to link them together** so KGuitar feels like **one connected guitar studio** instead of separate rooms.

**Nothing has been built yet** — read through and tell me which numbers you want (or tweak any of them), and I'll build only what you pick, one clean checkpoint at a time.

---

## Top Priority (Owner Focus): Link Every Course Directly to Our Hands-On Integrations

### 0. Smart "Practice Lab & Tools" Bridge Inside Every Course Lesson (Without Changing Claude's Text/Videos)
- **What you'd see:** Inside every Theory & Pathway lesson (including **Soloing & Improvising**, **Technique**, **Bluegrass**, **Acoustic**, **Melodic Prog**, **Fingerstyle**, **Slack Key**, **Funk**, **Neo-Soul**, **Reggae**, and **Theory Levels 1–8**), a clean **Practice Tools for This Lesson** strip automatically matched to the lesson's topics — opening each tool **already pre-set** to that lesson's exact game, lens, scale, or style (full screen *or* floating popup):
  - **Soloing & Improvising** → *Phrasing* opens **Melodic Improv Gym (Play/Rest Space & Call-and-Response Duel)**; *Joining 5 Boxes* opens **Neck Teleporter** + **Fretboard Game**; *Playing the Changes* opens **Chord-Tone Sniper** + **Arpeggio Connector**; *Modal Soloing* opens **Scales + Modal Drone (Dorian/Mixolydian)** + **Modal Vamp Jam**; *Play What You Hear* opens **Voice Studio (Sing → Guitar Tab)** + **Call & Response**.
  - **Technique / Speed / Prog / Bluegrass** → launches **Speed Builder Lab** (Burst/Endurance pre-set to that scale/sequence), **Drill Lab**, **Bends Trainer**, and **Fretboard Game**.
  - **Acoustic / Funk / Neo-Soul / Reggae / Theory** → launches **Strum Machine**, **Harmonic Flow / Chord Path**, **AI Beat Maker**, **Fills Workshops**, and **Circle of Fifths Masterclass** pre-set to that exact style/concept.
- **Why it helps your practice:** Every single Claude course lesson becomes immediately playable inside your favorite hands-on games, labs, drones, and backing tracks — zero manual setup, zero changes to Claude's lesson wording or videos.
- **Which features it joins:** All 11 Courses (`src/course/*`) ↔ Melodic Improv Gym, Fretboard Game, Speed Builder Lab, Scales & Modal Drone, Harmonic Flow, Strum Machine, AI Beat Maker, Voice Studio, Looper, Target Notes, Fills, and Paid Course Clips.
- **Size:** Medium

---

## Top 5 Biggest App-Wide Linking Wins

### 1. One Shared "Now Playing / Practice Key" Bar ("Now" Context)
- **What you'd see:** A compact, unobtrusive pill at the top (e.g. `A Minor · Am–F–C–G · 95 BPM · Blues Rock`, hidable or lockable). Tap it anywhere to change key, scale, progression, style, or tempo once — or tap **Lock** if you want one tool to stay on its own key for a minute.
- **Why it helps your practice:** No more setting `A minor, 95 BPM` five separate times as you move from Jam → Scales → Target Notes → Melodic Improv Gym → Beat Maker → Voice Studio → Looper. Pick a key and progression once and your whole practice session stays musically locked together.
- **Which features it joins:** Jam, Scales & Modal Drone, Strum Machine, AI Beat Maker, Voice Studio, 4-Track Looper, Melodic Improv Gym, Target Notes, Fills Workshops, Chord Path / Harmonic Flow, and Speed Builder.
- **Size:** Medium

### 2. Universal "Use This In…" Menu on Anything Musical
- **What you'd see:** One clean **`Use this in…`** button on every progression, scale, lick, scanned riff, Voice Studio take, or song section. Tapping it pops open a short list of destinations already pre-filled with that exact music (open full screen *or* as a floating card):
  - *Jam / Strum Machine backing*
  - *4-Track Looper*
  - *Melodic Improv Gym (solo over it)*
  - *Target Notes / Fills Workshop*
  - *Speed Builder (loop & ramp tempo)*
  - *Play (auto-fingered tab)*
  - *Today's Practice Session*
- **Why it helps your practice:** When you stumble on a cool chord progression in Chord Vibes, hum a groove in Voice Studio, or scan a riff from YouTube, you can turn it into a backing track, a soloing game, or a speed drill in one tap without losing momentum.
- **Which features it joins:** Jam, Chord Vibe Sets, Harmonic Flow, Strum Machine, Beat Maker, Voice Studio, Looper, Melodic Improv Gym, Target Notes, Fills, Play, Riff Scanner, Licks, and Practice Sessions.
- **Size:** Medium

### 3. Coach & Report Card → Exact Course Lesson + Fixing Drill
- **What you'd see:** When a song finishes in Play (or the Coach flags a trouble spot like *"bar 7 bend flat"*, *"late chord change"*, *"pinky stretch"*, *"string jump"*, *"rushing"*, or *"stuck in box 1"*), right underneath the usual *"Loop bars 5–8 at 70%"* button you see two smart links:
  - **Learn the fix** → opens the exact course lesson (e.g., *Technique: Bending in Tune*, *Technique: Hand Sync*, *Soloing: Chord-Tone Soloing*) with its teacher videos & your Roy Ziv / Mancuso clips ready.
  - **Train it now** → opens the matching hands-on trainer pre-set to that exact skill (Bends Trainer, Chord Changes, Rhythm Trainer, Fretboard Game, or Speed Builder).
- **Why it helps your practice:** Closes the loop between *noticing a mistake while playing a song* and *actually fixing the technique behind it*.
- **Which features it joins:** Play Report Card, Coach (`advice.ts` & memory), All Theory & Pathway Courses (`src/course/*`), Bends Trainer, Chord Changes, Rhythm Trainer, Speed Builder, and Fretboard Game.
- **Size:** Small

### 4. "Where This Shows Up" + "Skills in This Song"
- **What you'd see:**
  - **Inside any Course Lesson or Tool:** A clean collapsible **`Where this shows up`** strip showing matching songs in your library, classic licks, drills, PDF book pages, and your paid-course clips (Roy Ziv / Paul Davids / Mancuso) that use that exact skill — all matched automatically by the topic tags already in the app and in `kguitar-all-courses-linked.json`.
  - **Inside Play (on any song you open):** A small **`Skills in this song`** chip row (e.g. *Bends · Hammer-ons · Minor Pentatonic · Double Stops*) — tap any chip to jump straight to the course lesson or warm-up drill for that move before playing the song.
- **Why it helps your practice:** Every scale, technique, or theory idea immediately connects to *real songs you play* and *videos you already own*, so nothing feels like isolated homework.
- **Which features it joins:** All Theory & Pathway Courses, Play (My Songs + Songbook), Paid Video Courses (`courseIndex.ts`), My Books, Must-Know Licks, and Exercises Catalog.
- **Size:** Medium

### 5. One Unified "Today's Practice" Session (Zero Duplicates)
- **What you'd see:** Tapping the **Practice** button (10 / 20 / 30 min) builds one smart, balanced session that pulls automatically from *all* of your active areas — with no duplicate exercises:
  1. **Warm-up** (using your Speed Builder / Burst personal best BPM)
  2. **Your active Course lesson** (Theory or Pathway lesson due for practice/review)
  3. **Your real weak spot** (Coach trouble bars from a song you played recently, looped at 70%)
  4. **Musical application** (rotates cleanly between your active Fills Workshop, Melodic Improv Gym in your current key, or Fretboard Game weak spots)
  5. **Real song time** (due review song or pinned song for your current lesson)
- **Why it helps your practice:** On days when you pick up the guitar and don't want to think about what to practice, one tap ties your courses, songs, coach, fills, and games into one smooth guided workout.
- **Which features it joins:** Practice Button / Session Bar, Theory & Pathway Courses, Coach & Trouble Bars, Speed Builder / Drill Lab, Fills Workshops, Melodic Improv Gym, Fretboard Game, and Play.
- **Size:** Medium

---

## 5 More Ideas (Pick Any That Sound Good to You)

### 6. Smart Search That Opens Things Already Set Up
- **What you'd see:** Type a plain sentence into Search like *"slow A minor blues jam"*, *"Dorian backing at 95"*, *"G bluegrass licks"*, or *"practice bends"* — the top result offers ready-to-play actions (*"Open Jam in A minor blues at 75 BPM"*, *"Open Melodic Improv Gym in A Dorian"*, *"Open Bending in Tune lesson"*).
- **Why it helps your practice:** Turns Search into a fast voice/text remote control for the whole app without hunting through menus.
- **Which features it joins:** Global Search (`src/search/`), Jam, Melodic Improv Gym, Scales, Licks, Voice Studio, and all Courses.
- **Size:** Small

### 7. Play Song → "Practice This Song's Key & Soloing" Bridge
- **What you'd see:** Inside Play's song menu, a **`Jam / Solo in this song's key`** button that reads the song's key, chords, and tempo and opens Jam, Strum Machine, Melodic Improv Gym, or Fretboard Game pre-set to that exact song's key, scale, and chord progression.
- **Why it helps your practice:** Lets you step out of reading tab, lock the song's key & chord tones into your ears and fingers, improvise over its changes, and then jump right back into Play feeling way freer.
- **Which features it joins:** Play, Jam, Strum Machine, Melodic Improv Gym, Scales, Target Notes, and Fretboard Game.
- **Size:** Small

### 8. Voice Studio ↔ Whole App Groove Loop
- **What you'd see:** Voice Studio automatically inherits your shared Key/Scale/BPM, and gets 1-tap bridges to send a beatboxed/Drumified groove + hummed chords straight into **Melodic Improv Gym** (to solo over your own voice-made backing track!), **4-Track Looper**, or **Speed Builder** (turn a hummed lick into a burst-speed guitar drill).
- **Why it helps your practice:** Turns ideas in your head into real guitar practice loops in seconds — hum the groove, then immediately solo or run drills over it with your guitar.
- **Which features it joins:** Voice Studio, Beat Maker, Looper, Strum Machine, Melodic Improv Gym, Speed Builder, and Play.
- **Size:** Small

### 9. Fretboard Game & Speed Builder Auto-Tuned to Your Current Lesson
- **What you'd see:** Whenever you launch **Fretboard Game** or **Speed Builder Lab** from inside a Course lesson (or a song), it automatically pre-selects that lesson's exact key, scale, fret box, and lens (e.g., *Level 6 Triads* → Fretboard Game on Triads in that key; *Technique Unit 1 Picking* → Speed Builder on 3-notes-per-string sequences), and shows your live personal best / heatmap score right back on the lesson card.
- **Why it helps your practice:** Makes your arcade games and speed drills directly reinforce the exact course lesson you're studying instead of starting on generic defaults.
- **Which features it joins:** Fretboard Game, Speed Builder Lab, Theory & Pathway Courses, and Play.
- **Size:** Medium

### 10. Riff Scanner & Paid Course Clips → "Pin to Lesson" & "Practice Queue"
- **What you'd see:** Right inside Riff Scanner (after scanning a YouTube Short or tab image) and inside the floating **Course Video** card (when watching a Roy Ziv / Paul Davids / Mancuso lesson), two quick buttons:
  - **`Pin to lesson`** (links that riff or clip straight onto any Theory/Pathway lesson's *Use it* step)
  - **`Add to Today's Practice`** (drops it into your next Practice session so you actually drill it tomorrow).
- **Why it helps your practice:** Stops great licks and course gems from getting scanned once and forgotten in a folder.
- **Which features it joins:** Riff Scanner + Shorts, Floating Course Video Card, Theory & Pathway Courses (`LessonSongs`), and Practice Sessions.
- **Size:** Small

---

## Owner UX Preferences (Locked 2026-11-28)
1. **Popup-First + Exact "Back to Lesson" Return Button:** Launching any linked tool from a Course lesson opens it as a **floating popup card** right over the lesson, with an **`↗` Full Screen** option. Whenever a tool opens full screen (Play, Jam, Exercises, Sing, etc.), a clear **`← Back to [Lesson]`** pill brings you right back to the **exact course, exact lesson, exact step, and exact scroll position** where you left off.
2. **Gentle "Ask First" Key / Progression / BPM Sync:** Changing key, progression, style, or BPM in one screen never silently overwrites another screen — instead, other tools show a clean 1-tap **`Sync to A Minor · Am–D · 95 BPM?`** chip (with a dismiss `×` or optional `Auto-sync` toggle).
3. **All 11 Courses Interconnected + Ready-Made Course Combos:** Users can pick a 2–3 course combo (or mix their own) that powers **Today's Practice**, cross-course links, and pre-tuned labs:
   - **Melodic Lead & Modern Soloist:** Soloing & Improvising + Technique + Melodic Prog *(Roy Ziv Hexatonic / Speed Builder / Mancuso · Melodic Improv Gym · Speed Builder · Modal Drone)*
   - **Campfire & Songwriter:** Acoustic Singer-Songwriter + Fingerstyle + Sing *(Paul Davids Acoustic Adventure · Strum Machine · Capo · Voice Studio)*
   - **Pocket & Groove Player:** Funk + Neo-Soul + Reggae *(AI Beat Maker · 4-Track Looper · Voice Studio Drumify/Stabs · Mayer & Asato Fills)*
   - **Roots, Flatpicking & Island:** Bluegrass Flatpicking + Hawaiian Slack Key + Technique Picking *(Songbook fiddle tunes · Open-G Tuner · Keola Beamer / Flatpicking books · Speed Builder)*
   - **Complete Fretboard Master:** Theory Levels 1–8 + Soloing & Improvising + Technique *(Fretboard Game · Circle of Fifths · CAGED / Arpeggio Connector · Harmonic Flow)*
   - **Song-First Player:** Songs in Play + Coach + Riff Scanner automatically pull in the exact mini-lessons across all 11 courses that match the songs you play.

