// Unit tests for Cross-App & Cross-Course Linking Engine:
// - All 11 courses pre-tuned lesson tool generation (popup-first + full-screen Go)
// - Cross-course skill web & shared skill credit across Theory, Technique, Improv & all style pathways
// - Coach trouble kind -> exact Course Lesson & fixing trainer
// - Skills in This Song detector (bends, legato, slides, muting, double stops, chords, speed)
// - Shared "Now" Session Context (Ask-First default), Exact Course Return Stack, Practice Queue & 6 Guitar Journey Combos
import assert from 'node:assert/strict'
import { COURSE, PATHS, courseLesson } from '../src/course'
import {
  COURSE_COMBOS,
  allCourseLessons,
  coachLinksForTrouble,
  lessonGrooveDefaults,
  relatedLessonsFor,
  skillsInSong,
  toolsForLesson,
  whereThisShowsUp,
} from '../src/link/courseLinks'
import {
  formatNowSummary,
  getAutoSync,
  loadCourseReturn,
  loadNowContext,
  loadPracticeQueue,
  publishNowContext,
  saveCourseReturn,
  setAutoSync,
  addToPracticeQueue,
  removeFromPracticeQueue,
  clearCourseReturn,
} from '../src/link/sessionContext'
import type { SongDoc } from '../src/tabs/library'

// Simple in-memory localStorage mock for Node test environment
const store = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  get length() { return store.size },
  clear() { store.clear() },
  getItem(k: string) { return store.get(k) ?? null },
  key(i: number) { return [...store.keys()][i] ?? null },
  removeItem(k: string) { store.delete(k) },
  setItem(k: string, v: string) { store.set(k, String(v)) },
}

let passed = 0
function test(name: string, fn: () => void) {
  fn()
  passed++
}

test('Every single lesson across all 11 courses gets pre-tuned hands-on tools & valid groove defaults', () => {
  const all = allCourseLessons()
  assert.ok(all.length >= 140, `expected >=140 lessons across all 11 courses, got ${all.length}`)
  assert.equal(COURSE_COMBOS.length, 6)

  for (const lesson of all) {
    const tools = toolsForLesson(lesson)
    assert.ok(tools.length >= 2 && tools.length <= 5, `${lesson.id} got ${tools.length} tools`)
    assert.ok(tools.some(t => !!t.cardId), `${lesson.id} should have at least one popup-first tool card`)
    const g = lessonGrooveDefaults(lesson)
    assert.ok(g.bpm >= 60 && g.bpm <= 160 && g.chords.length >= 2)
  }

  // Spot-check Soloing & Improvising course exact pre-tuned games!
  const i6 = courseLesson('i6-changes')!
  const i6Tools = toolsForLesson(i6)
  assert.ok(i6Tools.some(t => t.id === 'improv-gym' && t.preset?.improvGame === 'sniper'))

  const i9 = courseLesson('i9-ear')!
  assert.ok(toolsForLesson(i9).some(t => t.id === 'voice-studio'))

  const s1 = courseLesson('s1-taro') ?? PATHS.slackkey[0]
  assert.ok(toolsForLesson(s1).some(t => t.id === 'tuner'))
})

test('Cross-course skill web links related lessons across different courses', () => {
  const i7 = courseLesson('i7-modal')!
  const rel = relatedLessonsFor(i7, 5)
  assert.ok(rel.length >= 1, 'expected modal soloing to link to other courses (Theory L8 / Prog)')
  assert.ok(rel.every(r => (r.lesson.course ?? 'theory') !== 'improv'))

  const t4 = courseLesson('t4-bend')!
  const relBends = relatedLessonsFor(t4, 5)
  assert.ok(relBends.some(r => r.lesson.id === 'i3-expr'), 'Technique bends should link to Soloing expression')
})

test('Coach trouble kinds map to real Claude course lessons & fixing trainers', () => {
  for (const kind of ['bend', 'legato', 'shift', 'stretch', 'jump', 'rush', 'drag', 'chord', 'notes'] as const) {
    const link = coachLinksForTrouble(kind)
    assert.ok(courseLesson(link.lessonId), `Coach kind ${kind} mapped to missing lesson ${link.lessonId}`)
    assert.ok(link.trainerLabel.length > 0)
  }
})

test('Skills in This Song detects techniques & maps them to real course lessons + Where This Shows Up matches', () => {
  const doc: SongDoc = {
    id: 'test-blues-rock',
    title: 'A Minor Blues Rock Jam',
    artist: 'Test',
    created: 1,
    updated: 1,
    song: {
      title: 'A Minor Blues Rock Jam',
      tempo: 132,
      meter: 4,
      tuning: [40, 45, 50, 55, 59, 64],
      tracks: [{
        name: 'Guitar',
        bars: [{
          steps: [
            { dur: 0.5, notes: [{ string: 4, fret: 8, tech: 'b' }] },
            { dur: 0.5, notes: [{ string: 4, fret: 5, tech: 'h' }] },
            { dur: 0.5, notes: [{ string: 4, fret: 8, tech: 'p' }] },
            { dur: 0.5, notes: [{ string: 3, fret: 5 }, { string: 4, fret: 5 }] },
            { dur: 0.5, notes: [{ string: 3, fret: 7 }, { string: 4, fret: 7 }] },
            { dur: 0.5, notes: [{ string: 0, fret: 5 }, { string: 1, fret: 7 }, { string: 2, fret: 7 }] },
            { dur: 0.5, notes: [{ string: 0, fret: 3 }, { string: 1, fret: 5 }, { string: 2, fret: 5 }] },
            { dur: 0.5, notes: [{ string: 0, fret: 1 }, { string: 1, fret: 3 }, { string: 2, fret: 3 }] },
          ],
        }],
      }],
    },
  }
  const chips = skillsInSong(doc)
  assert.ok(chips.some(c => c.id === 'bends'))
  assert.ok(chips.some(c => c.id === 'legato'))
  assert.ok(chips.some(c => c.id === 'doublestops'))
  assert.ok(chips.some(c => c.id === 'chords'))
  assert.ok(chips.every(c => !!courseLesson(c.lessonId)))

  const where = whereThisShowsUp(courseLesson('t4-bend')!, [doc])
  assert.ok(where.songs.some(s => s.id === 'test-blues-rock'))
})

test('Shared Session Context defaults to Ask-First, Exact Course Return preserves step+scroll, and Practice Queue works', () => {
  assert.equal(getAutoSync(), false)
  setAutoSync(true)
  assert.equal(getAutoSync(), true)
  setAutoSync(false)

  const ctx = publishNowContext({ key: 'A', minor: true, scale: 'dorian', chords: ['Am7', 'D7'], style: 'funk', bpm: 104, source: 'Jam' })
  assert.equal(loadNowContext()?.key, 'A')
  assert.ok(formatNowSummary(ctx).includes('A minor') && formatNowSummary(ctx).includes('104 BPM'))

  saveCourseReturn({ lessonId: 'i6-changes', title: 'Playing the changes', place: 'Soloing · Unit 3 · Lesson 2', stepIndex: 4, scrollY: 320, at: 1000 })
  const ret = loadCourseReturn()
  assert.equal(ret?.lessonId, 'i6-changes')
  assert.equal(ret?.stepIndex, 4)
  assert.equal(ret?.scrollY, 320)
  clearCourseReturn()
  assert.equal(loadCourseReturn(), null)

  addToPracticeQueue({ id: 'lesson:i6-changes', title: 'Playing the changes', kind: 'lesson', go: { lesson: 'i6-changes' } })
  assert.equal(loadPracticeQueue().length, 1)
  removeFromPracticeQueue('lesson:i6-changes')
  assert.equal(loadPracticeQueue().length, 0)
  assert.ok(COURSE.length > 0)
})

console.log(`linking-engine: ${passed}/${passed} passed`)
