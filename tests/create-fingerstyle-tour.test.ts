// Comprehensive tests for Create Studio, all 8 fingerstyle styles (incl. Boom-Chuck Tommy Emmanuel),
// Beginner/Regular & Melody/+Chord layer toggles, Floating Hand playability, p-i-m-a cues,
// Song -> Tab analysis/chord-sheet lock/auto-harmonizer, 4-level Fingerstyle Mastery Course, and Live Guided Tour.
import './test-env'
import { strict as assert } from 'node:assert'
import { compose, arrangeMelodyToSong, extractMelodyFromSong, rerollBarMelody, simplifyChordSymbol } from '../src/compose'
import { FINGERSTYLE_IDS, style } from '../src/compose/styles'
import { extractSeedMotif } from '../src/compose/line'
import { parseAnalysisReply, applyChordSheetLock, autoHarmonizeMelody, arrangeDraftToTab } from '../src/create/songArrange'
import { parseIsoDuration, formatDuration } from '../src/create/youtubeSearch'
import { coursePrepForSong, recordTaste, resetTaste, saveMotif, loadMotifs, deleteMotif, whyLessonFor } from '../src/create/store'
import { FINGERSTYLE_COURSE, FS_LEVEL_NAMES, courseLesson } from '../src/course'
import { TOUR_CHAPTERS } from '../src/tour/chapters'

const STD = [40, 45, 50, 55, 59, 64]

// 1. All 8 dedicated fingerstyle styles (+ classical) in Beginner & Regular + Melody-only / +Chord layer + p-i-m-a
{
  const EIGHT = ['fingerstyle', 'travis', 'emmanuel', 'popfinger', 'folkfinger', 'celtic', 'jazzcm', 'ballad'] as const
  for (const id of EIGHT) {
    assert.ok(FINGERSTYLE_IDS.includes(id), `style ${id} in FINGERSTYLE_IDS`)
    const beg = compose({ style: id, part: 'melody', tonic: 'G', bars: 4, level: 1, difficulty: 'beginner', chordLayer: true, seed: 11, tuning: STD })
    const reg = compose({ style: id, part: 'melody', tonic: 'G', bars: 4, level: 2, difficulty: 'regular', chordLayer: true, seed: 11, tuning: STD })
    const melOnly = compose({ style: id, part: 'melody', tonic: 'G', bars: 4, level: 1, difficulty: 'beginner', chordLayer: false, lockedMelody: beg.melody, seed: 11, tuning: STD })

    const begSteps = beg.song.tracks[0].bars.flatMap(b => b.steps)
    const regSteps = reg.song.tracks[0].bars.flatMap(b => b.steps)
    const melSteps = melOnly.song.tracks[0].bars.flatMap(b => b.steps)

    assert.ok(beg.playability.comfortable, `${id} beginner playability comfortable (stretch=${beg.playability.maxStretch})`)
    assert.ok(reg.playability.comfortable, `${id} regular playability comfortable (stretch=${reg.playability.maxStretch})`)
    assert.ok(begSteps.some(s => s.notes.length >= 2), `${id} beginner +Chord layer has bass+melody`)
    assert.ok(regSteps.some(s => s.notes.length >= 2), `${id} regular +Chord layer has bass+melody`)
    assert.ok(melSteps.every(s => s.notes.length <= 1), `${id} Melody-only has at most 1 note per step`)
    // Right-hand p-i-m-a assigned on every note
    assert.ok(regSteps.every(s => s.notes.every(n => n.pima && ['p', 'i', 'm', 'a'].includes(n.pima))), `${id} assigns p-i-m-a`)
  }
  // Boom-Chuck (Tommy Emmanuel) specific checks
  const bc = style('emmanuel')
  assert.ok(/boom.?chuck/i.test(bc.label), `emmanuel label is Boom-Chuck: ${bc.label}`)
  const bcRes = compose({ style: 'emmanuel', part: 'melody', tonic: 'E', bars: 4, level: 2, difficulty: 'regular', chordLayer: true, seed: 7, tuning: STD })
  const bcNotes = bcRes.song.tracks[0].bars.flatMap(b => b.steps).flatMap(s => s.notes)
  assert.ok(bcNotes.some(n => n.tech === 'pm'), 'Boom-Chuck marks palm-muted thumb bass')
  console.log('create: all 8 fingerstyle styles (incl. Boom-Chuck), Beginner/Regular, Melody/+Chord, p-i-m-a: ok')
}

// 2. Capo Auto-Optimizer, Chord Simplification, Bar Reroll, Motif Vault, Taste Memory, Cross-Style Remix
{
  assert.equal(simplifyChordSymbol('Cmaj7'), 'C')
  assert.equal(simplifyChordSymbol('Am9'), 'Am')
  assert.equal(simplifyChordSymbol('G13'), 'G7')
  const eb = compose({ style: 'popfinger', part: 'melody', tonic: 'Eb', bars: 4, level: 1, difficulty: 'beginner', chordLayer: true, seed: 5, tuning: STD })
  assert.ok(eb.capo > 0 && eb.capoHint.includes(`Capo ${eb.capo}`), `Eb beginner auto-capos cleanly (${eb.capoHint})`)

  const base = compose({ style: 'fingerstyle', part: 'melody', tonic: 'G', bars: 4, level: 2, difficulty: 'regular', chordLayer: true, seed: 21, tuning: STD })
  const rerolled = rerollBarMelody(base.melody, 1, { style: 'fingerstyle', part: 'melody', tonic: 'G', bars: 4, level: 2, difficulty: 'regular', chordLayer: true, seed: 21, tuning: STD })
  assert.ok(rerolled.length >= 4, 'rerollBarMelody produces valid melody')

  // Motif Vault round-trip + injection
  const seedMotif = extractSeedMotif(base.melody, 4)
  assert.ok(seedMotif && seedMotif.durs.length >= 2, 'extractSeedMotif captures bar 1 phrase')
  const saved = saveMotif({ name: 'Test hook', style: 'fingerstyle', key: 'G', seed: seedMotif! })
  assert.ok(loadMotifs().some(m => m.id === saved.id), 'Motif saved to vault')
  const woven = compose({ style: 'travis', part: 'melody', tonic: 'C', bars: 4, level: 2, difficulty: 'regular', chordLayer: true, seedMotif: seedMotif!, seed: 3, tuning: STD })
  assert.ok(woven.song.tracks[0].bars.length === 4, 'Motif Vault seed weaves into new style/key')
  deleteMotif(saved.id)

  // Taste memory
  resetTaste()
  const t1 = recordTaste(true, base.melody, 4)
  assert.equal(t1.likes, 1)
  resetTaste()

  // Cross-style Remix
  const ext = extractMelodyFromSong(base.song)
  assert.ok(ext.melody.length >= 4 && ext.chords.length === 4, 'extractMelodyFromSong extracts melody & chords')
  const remixed = arrangeMelodyToSong({ title: 'Remixed', melody: ext.melody, chords: ext.chords, tonic: 'G', styleId: 'celtic', difficulty: 'regular', chordLayer: true, tuning: STD, bpm: 92 })
  assert.ok(remixed.song.tracks[0].bars.length === 4 && remixed.playability.comfortable, 'Cross-style remix produces playable tab')
  console.log('create: Capo optimizer, bar reroll, Motif Vault, Taste memory, Cross-Style Remix: ok')
}

// 3. Song -> Tab analysis parser, Chord-Sheet Lock, Auto-Harmonizer, YouTube duration parser, Song-to-Course Coach
{
  assert.equal(parseIsoDuration('PT3M42S'), 222)
  assert.equal(formatDuration(222), '3:42')

  const sampleGemini = `
SONG: Autumn Breeze | Test Artist
KEY: G
TEMPO: 88
TIME: 4/4
CHORDS: G | D | Em | C
MELODY:
0 1 B4
1 1 A4
2 2 G4
4 1 A4
5 1 F#4
6 2 D4
8 1 G4
9 1 A4
10 2 B4
12 1 C5
13 1 B4
14 2 G4
`
  const draft = parseAnalysisReply(sampleGemini, 'Fallback', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
  assert.ok(draft && draft.title === 'Autumn Breeze' && draft.chords.length === 4 && draft.melody.length === 12)

  const locked = applyChordSheetLock(draft!, 'Em | C | G | D')
  assert.ok(locked && locked.chords[0] === 'Em' && locked.chords[3] === 'D', 'Chord-Sheet Lock overrides chords cleanly')

  const autoH = autoHarmonizeMelody(draft!.melody, 4, 4)
  assert.equal(autoH.chords.length, 4, 'Auto-harmonizer generates 1 chord per bar')

  const arrBeg = arrangeDraftToTab(draft!, { styleId: 'emmanuel', difficulty: 'beginner', chordLayer: true, tuning: STD })
  const arrReg = arrangeDraftToTab(draft!, { styleId: 'jazzcm', difficulty: 'regular', chordLayer: true, tuning: STD })
  assert.ok(arrBeg.playability.comfortable && arrReg.playability.comfortable, 'Song -> Tab Beginner & Regular both comfortable')

  const prep = coursePrepForSong(arrReg.song, 'jazzcm')
  assert.ok(prep.length >= 1 && !!courseLesson(prep[0].id), 'Song-to-Course Coach links to real Fingerstyle Mastery lessons')
  assert.ok(!!courseLesson(whyLessonFor('emmanuel').id), 'Why-does-this-work links to real Boom-Chuck lesson')
  console.log('song->tab: Gemini parser, Chord-Sheet Lock, Auto-Harmonizer, Song-to-Course Coach: ok')
}

// 4. 4-Level Fingerstyle Mastery Course integrity (16 deep lessons)
{
  assert.equal(FS_LEVEL_NAMES.length, 4)
  assert.equal(FINGERSTYLE_COURSE.length, 16)
  for (const lv of [1, 2, 3, 4]) {
    assert.equal(FINGERSTYLE_COURSE.filter(l => l.level === lv).length, 4, `Level ${lv} has 4 lessons`)
  }
  for (const lesson of FINGERSTYLE_COURSE) {
    assert.ok(courseLesson(lesson.id)?.id === lesson.id, `courseLesson finds ${lesson.id}`)
    assert.ok(lesson.createPractice, `${lesson.id} links to Create Studio`)
    const deeper = lesson.steps.find(s => s.kind === 'deeper')
    assert.ok(deeper && deeper.kind === 'deeper' && deeper.video?.id, `${lesson.id} has a curated YouTube lesson video`)
    const prac = lesson.steps.find(s => s.kind === 'practice')
    assert.ok(prac && prac.kind === 'practice' && prac.goals.length >= 1, `${lesson.id} has playable practice goals`)
    // Verify every compose drill inside the lesson compiles cleanly into a playable tab
    for (const g of prac.goals) {
      for (const t of g.tasks) {
        if ('ex' in t && 'compose' in t.ex) {
          const c = t.ex.compose
          const res = compose({ style: c.style, part: 'melody', tonic: c.tonic, bars: c.bars ?? 4, level: c.difficulty === 'beginner' ? 1 : 2, difficulty: c.difficulty, chordLayer: c.chordLayer ?? true, seed: c.seed ?? 7, tuning: STD })
          assert.ok(res.song.tracks[0].bars.length >= 4 && res.playability.comfortable, `${lesson.id} drill ${t.label} playable`)
        }
      }
    }
  }
  console.log('course: 4-level Fingerstyle Mastery (16 lessons, videos, Create links, playable drills): ok')
}

// 5. Live Interactive Guided Tour chapters integrity
{
  assert.ok(TOUR_CHAPTERS.length >= 8, `Expected >= 8 tour chapters, got ${TOUR_CHAPTERS.length}`)
  const totalSteps = TOUR_CHAPTERS.reduce((a, c) => a + c.steps.length, 0)
  assert.ok(totalSteps >= 20, `Guided tour has ${totalSteps} interactive steps`)
  for (const ch of TOUR_CHAPTERS) {
    assert.ok(ch.steps.length >= 2, `Chapter ${ch.id} has multiple steps`)
    for (const s of ch.steps) {
      assert.ok(s.title && s.script.length > 20 && s.selector && typeof s.open === 'function', `Tour step ${s.id} valid`)
    }
  }
  console.log(`tour: ${TOUR_CHAPTERS.length} chapters, ${totalSteps} live interactive steps: ok`)
}
