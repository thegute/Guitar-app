# Review of Gemini's work (Claude, 2026-11-29) — report only, nothing of Gemini's changed (owner: "don't change anything it did")
Checked: tsc, full npm test (pass), a crawl of every menu tab + sub-page at 360 / 412 / 840 / 1180 px (no page errors anywhere),
17 feature browser tests, static scans. Waiting on the owner's yes before any fix.
1. Learn too wide on phone + Fold cover: `.learn` grid column grows to a window bar's min width (−, +, ◐, ❐, Hide can't shrink)
   → sub-tabs, Practice card and header cut off at the right. Fix: `.learn { grid-template-columns: minmax(0,1fr) }` + window
   bars wrap (or size/opacity under one ⋯ button) below ~480 px.
2. Songs → Your songs window bar runs off the right edge on phone/cover (Riff Scanner + Add a song + size controls); "Move" wraps.
3. Bottom menu (7 buttons) on phones: "Settings" cut; ◐ / ⌄ (opacity, hide) pushed half below the screen.
4. SECURITY: GitHub sync token (kg:sync:cfg) is written into every manual backup file (backup.ts takes all kg: keys). Fix: skip
   kg:sync:* (and isDeviceLocalKey keys) in makeBackup and on restore.
5. Owner rule "no colour emoji in screens": 462 colour emoji in 46 of Gemini's screen files (FretboardGameView 98, SingScreen 49 …).
6. Start-up weight: main bundle 5.5 MB incl. three.js (3D hand) loaded at every launch → lazy-load Hand3DView.
7. Owner rule "no copyrighted tabs": classicLicks.ts has riffs of copyrighted songs by name (Smoke on the Water, Back in Black,
   Enter Sandman, Hotel California, Layla …). Owner asked for them (2026-11-18) → his call.
8. (Claude's code) Looper "Make it a tab" opens the Riff Scanner on its last page (often Scan a video), so the loop isn't scanned:
   set kg:scanMode 'listen' + dispatch kg-open-scanner before openJam('find').
9. Small: Play "Level" text 3.93:1 contrast in Day; tabfit: dragging the game highway doesn't look ahead; batch-h1: no "saved"
   confirmation on Save to My Songs (both from Gemini's own tests; need a manual check).
10. Out-of-date browser tests (screens moved: Learn Course tab merged into Today, beat maker cockpit, circle levels, lesson tab
    drawer, Ask bubble): windows, cockpit, vibe, circle-link, lessontab, batch-h2-h3, tips, course-studio, game, build14 tour,
    ui-scan. They need updating so they catch real bugs again.

## Done 2026-11-29 (owner: "fix 1, 2, 3, 8, 9, 10 ONLY")
- 1–3 fixed in styles.css (window bars wrap ≤560 px, `.learn` minmax(0,1fr), 7-column bottom menu with ◐/⌄ stacked).
- 8 fixed (looper → Riff Scanner on Listen, full page). 9: Day --gold-text #8a5400; the other two were test timing (no app bug).
- 10: tests updated (commit b0d48c3). Now they run to the end and show REAL problems, reported to the owner, NOT fixed:
  a. "Practise this on the Circle (Ch 5)" opens the small Circle card in G: not chapter 5, not the lesson's key
     (openCircleMastery now defaults to a floating card; links.ts openCircleForLesson needs { fullPage: true }).
  b. Lesson tab floating window opens taller than the screen: "Scan this page" sits below the bottom edge (cover + inner).
  c. On Play, a floating window (3D Hand Coach / tip) can cover the ✨ Ask button.
  d. Fretboard Game mode buttons run off the right edge (cover + inner); Jam choice cards' text cut on the cover screen.
  e. 21 low-contrast labels, mostly Gemini's new beat maker / Jam (4-Count, On, Jam Stage, Flow chips), Chords "Open · C", Play "Hand".
  f. Play toolbar now has 7 buttons (owner wanted it kept as it was; Gemini added Hand).
  g. Floating Licks card "↗ full page" opens the library on All keys (loses the song's key).
  h. Game Mode In time right after a finished run can end at once / score 0 (maybe starts from the end) — needs a phone check.
  i. Lick chainer / Chords: a few long lick names squashed into 3–4 lines.
