// Unit tests for Cross-App & Cross-Course Linking Engine:
// - All 11 courses pre-tuned lesson tool generation (popup-first + full-screen Go)
// - Cross-course skill web & shared skill credit across Theory, Technique, Improv & all style pathways
// - Coach trouble kind -> exact Course Lesson & fixing trainer
// - Skills in This Song detector (bends, legato, slides, muting, double stops, chords, speed)
// - Shared "Now" Session Context (Ask-First default), Exact Course Return Stack, Practice Queue & 6 Guitar Journey Combos
// - Unified Today's Practice (Practice Queue + Active Course Combo + zero duplicates)
// - Smart Pre-Set Search (slow/fast tempo cues, mode-only backing, bluegrass/slackkey styles, Improv Gym)
// - Cloud Sync merge for activeCourses, practiceQueue, and device-local session return state
import './test-env'
import assert from 'node:assert/strict'
import { COURSE, PATHS, courseLesson } from '../src/course'
import { current as currentInst } from '../src/instrument'
import {
  COURSE_COMBOS,
  allCourseLessons,
  coachLinksForTrouble,
  lessonGrooveDefaults,
  nextCourseLessonForActive,
  relatedLessonsFor,
  selectCourseCombo,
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
import { practicePlan } from '../src/sessions/practice'
import { intents } from '../src/search/intents'
import { isDeviceLocalKey, mergeBackups } from '../src/sync/cloudSync'
import type { SongDoc } from '../src/tabs/library'

let passed = 0
async function test(name: string, fn: () => void | Promise<void>) {
  await fn()
  passed++
}

await test('Every single lesson across all 11 courses gets pre-tuned hands-on tools & valid groove defaults', () => {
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

await test('Cross-course skill web links related lessons across different courses', () => {
  const i7 = courseLesson('i7-modal')!
  const rel = relatedLessonsFor(i7, 5)
  assert.ok(rel.length >= 1, 'expected modal soloing to link to other courses (Theory L8 / Prog)')
  assert.ok(rel.every(r => (r.lesson.course ?? 'theory') !== 'improv'))

  const t4 = courseLesson('t4-bend')!
  const relBends = relatedLessonsFor(t4, 5)
  assert.ok(relBends.some(r => r.lesson.id === 'i3-expr'), 'Technique bends should link to Soloing expression')
})

await test('Coach trouble kinds map to real Claude course lessons & fixing trainers', () => {
  for (const kind of ['bend', 'legato', 'shift', 'stretch', 'jump', 'rush', 'drag', 'chord', 'notes'] as const) {
    const link = coachLinksForTrouble(kind)
    assert.ok(courseLesson(link.lessonId), `Coach kind ${kind} mapped to missing lesson ${link.lessonId}`)
    assert.ok(link.trainerLabel.length > 0)
  }
})

await test('Skills in This Song detects techniques & maps them to real course lessons + Where This Shows Up matches', () => {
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

await test('Shared Session Context defaults to Ask-First, Exact Course Return preserves step+scroll, and Practice Queue works', () => {
  localStorage.clear()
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

await test('Unified Today\'s Practice integrates Active Course Combo + Practice Queue with zero duplicates', async () => {
  localStorage.clear()
  const inst = currentInst()

  // Untouched state stays clean: warm + song only
  const basePlan = await practicePlan(inst, 20)
  assert.deepEqual(basePlan.parts.map(p => p.kind), ['warm', 'song'])

  // Picking a Guitar Journey Combo surfaces its next ready unfinished lesson (improv is now live!)
  selectCourseCombo('melodic-lead')
  const next = nextCourseLessonForActive()
  assert.ok(next && next.course === 'improv', `melodic-lead picks newly live improv course, got ${next?.course}`)
  const comboPlan = await practicePlan(inst, 20)
  assert.ok(comboPlan.parts.some(p => p.kind === 'course' && p.title === next.lesson.title))
  assert.equal(comboPlan.session.steps.reduce((a, s) => a + s.minutes, 0), 20)

  // Pinning that exact same lesson to Practice Queue deduplicates cleanly (only appears once as queue, not duplicated in course)
  addToPracticeQueue({
    id: `lesson:${next.lesson.id}`,
    title: next.lesson.title,
    kind: 'lesson',
    go: { lesson: next.lesson.id },
  })
  const dedupPlan = await practicePlan(inst, 20)
  const matching = dedupPlan.parts.filter(p => p.title === next.lesson.title)
  assert.equal(matching.length, 1, 'same lesson must never appear twice in Today\'s Practice')
  assert.equal(matching[0].kind, 'queue')
  assert.equal(matching[0].queueId, `lesson:${next.lesson.id}`)
})

await test('Smart Pre-Set Search parses guitarist tempo cues, mode-only jams, course styles, and Improv Gym', () => {
  const inst = currentInst()

  const slowBlues = intents('slow a minor blues jam', inst).find(r => r.kind === 'jam')
  assert.ok(slowBlues && 'jam' in slowBlues.target)
  assert.equal(slowBlues.target.jam.key, 'A')
  assert.equal(slowBlues.target.jam.mode, 'minor')
  assert.equal(slowBlues.target.jam.style, 'blues')
  assert.ok((slowBlues.target.jam.bpm ?? 999) < 85, `expected slow blues BPM < 85, got ${slowBlues.target.jam.bpm}`)

  const dorian95 = intents('dorian backing at 95', inst).find(r => r.kind === 'jam')
  assert.ok(dorian95 && 'jam' in dorian95.target)
  assert.equal(dorian95.target.jam.mode, 'dorian')
  assert.equal(dorian95.target.jam.key, 'D')
  assert.equal(dorian95.target.jam.bpm, 95)

  const bluegrass = intents('g bluegrass jam', inst).find(r => r.kind === 'jam')
  assert.ok(bluegrass && 'jam' in bluegrass.target)
  assert.equal(bluegrass.target.jam.key, 'G')
  assert.equal(bluegrass.target.jam.style, 'bluegrass')

  const gym = intents('improv gym in d dorian', inst).find(r => r.kind === 'jam')
  assert.ok(gym && 'jam' in gym.target)
  assert.equal(gym.target.jam.page, 'improv')
  assert.equal(gym.target.jam.key, 'D')
  assert.equal(gym.target.jam.mode, 'dorian')
})

await test('Cloud Sync smart-merges activeCourses & practiceQueue while keeping live return/now/clip context device-local', () => {
  assert.equal(isDeviceLocalKey('kg:courseReturn'), true)
  assert.equal(isDeviceLocalKey('kg:nowContext'), true)
  assert.equal(isDeviceLocalKey('kg:activeWatchClip'), true)
  assert.equal(isDeviceLocalKey('kg:activeCourses'), false)
  assert.equal(isDeviceLocalKey('kg:practiceQueue'), false)

  const local = {
    app: 'KGuitar' as const,
    version: 1 as const,
    createdAt: 1000,
    storage: {
      'kg:activeCourses': JSON.stringify(['theory', 'technique']),
      'kg:practiceQueue': JSON.stringify([
        { id: 'lesson:t4-bend', title: 'Bends', addedAt: 100 },
        { id: 'clip:1', title: 'Old Clip', addedAt: 50 },
      ]),
      'kg:courseReturn': JSON.stringify({ lessonId: 't4-bend' }),
    },
    songs: [],
  }
  const remote = {
    app: 'KGuitar' as const,
    version: 1 as const,
    createdAt: 2000,
    storage: {
      'kg:activeCourses': JSON.stringify(['improv', 'technique']),
      'kg:practiceQueue': JSON.stringify([
        { id: 'clip:1', title: 'Updated Clip', addedAt: 200 },
        { id: 'lesson:i6-changes', title: 'Changes', addedAt: 150 },
      ]),
    },
    songs: [],
  }

  const { merged } = mergeBackups(local, remote)
  const mergedCourses = JSON.parse(merged.storage['kg:activeCourses']) as string[]
  assert.deepEqual(mergedCourses.sort(), ['improv', 'technique', 'theory'])

  const mergedQueue = JSON.parse(merged.storage['kg:practiceQueue']) as { id: string; title: string; addedAt: number }[]
  assert.equal(mergedQueue.length, 3)
  assert.equal(mergedQueue[0].id, 'clip:1')
  assert.equal(mergedQueue[0].title, 'Updated Clip')
  assert.equal(merged.storage['kg:courseReturn'], undefined)
})

await test('Biomechanical Full Hand + Wrist pose solver handles open chords, barre drop, stretches, and smooth interpolation', async () => {
  const { computeHandPose, lerpHandPose } = await import('../src/hand/handPose')

  // Open C major: relaxed wrist, fingers 1-3 pressed, pinky resting
  const openC = computeHandPose({
    group: {
      from: 0, to: 1, base: 1, open: true,
      notes: [
        { string: 1, fret: 3, finger: 3 },
        { string: 2, fret: 2, finger: 2 },
        { string: 3, fret: 0, finger: 0 },
        { string: 4, fret: 1, finger: 1 },
        { string: 5, fret: 0, finger: 0 },
      ],
    },
    activeNow: [
      { string: 1, fret: 3, finger: 3 },
      { string: 2, fret: 2, finger: 2 },
      { string: 3, fret: 0, finger: 0 },
      { string: 4, fret: 1, finger: 1 },
      { string: 5, fret: 0, finger: 0 },
    ],
    nStr: 6,
  })
  assert.equal(openC.wristPosture, 'relaxed')
  assert.equal(openC.fingers[0].state, 'pressed')
  assert.equal(openC.fingers[3].state, 'rest')

  // F major barre on fret 1: barre posture drops wrist lower than open C, index lays flat across strings 0..5, thumb centered behind neck
  const barreF = computeHandPose({
    group: {
      from: 0, to: 1, base: 1, open: true,
      barre: { finger: 1, fret: 1, strings: [0, 1, 2, 3, 4, 5] },
      notes: [
        { string: 0, fret: 1, finger: 1 },
        { string: 1, fret: 3, finger: 3 },
        { string: 2, fret: 3, finger: 4 },
        { string: 3, fret: 2, finger: 2 },
        { string: 4, fret: 1, finger: 1 },
        { string: 5, fret: 1, finger: 1 },
      ],
    },
    activeNow: [
      { string: 0, fret: 1, finger: 1 },
      { string: 1, fret: 3, finger: 3 },
      { string: 2, fret: 3, finger: 4 },
      { string: 3, fret: 2, finger: 2 },
      { string: 4, fret: 1, finger: 1 },
      { string: 5, fret: 1, finger: 1 },
    ],
    nStr: 6,
  })
  assert.equal(barreF.wristPosture, 'barre')
  assert.equal(barreF.fingers[0].state, 'barre')
  assert.ok(barreF.fingers[0].barreStart && barreF.fingers[0].barreEnd)
  assert.ok(barreF.wristCenter.y > openC.wristCenter.y, 'barre chord must drop wrist lower than relaxed open chord')
  assert.equal(barreF.thumb.mode, 'behind-center')

  // Mid-transition interpolation lifts moving fingers cleanly without NaN
  const mid = lerpHandPose(openC, barreF, 0.5)
  assert.ok(Number.isFinite(mid.wristCenter.y) && mid.wristCenter.y > openC.wristCenter.y && mid.wristCenter.y < barreF.wristCenter.y)
})

await test('Teacher Video Moments index auto-detects live courses, powers Search Inside Videos, and maps Coach trouble kinds', async () => {
  const { allTeacherMoments, bestMomentForTrouble, liveCourseKeys, searchTeacherMoments } = await import('../src/link/videoMoments')

  const live = liveCourseKeys()
  for (const k of ['theory', 'technique', 'bluegrass', 'acoustic', 'improv'] as const) {
    assert.ok(live.includes(k), `expected ${k} to be auto-detected as live`)
  }
  const all = allTeacherMoments()
  assert.ok(all.length >= 250, `expected >=250 reviewed teacher video moments, got ${all.length}`)

  const boom = searchTeacherMoments('Bryan Sutton boom chuck', 3)
  assert.ok(boom.length >= 1 && boom[0].lessonId === 'b1-rhythm', `expected b1-rhythm for Bryan Sutton boom chuck, got ${boom[0]?.lessonId}`)

  const searchVideo = intents('bryan sutton boom chuck', currentInst()).find(r => r.kind === 'video')
  assert.ok(searchVideo && 'watch' in searchVideo.target && searchVideo.target.watch.lessonId === 'b1-rhythm')

  for (const kind of ['bend', 'legato', 'shift', 'stretch', 'jump', 'rush', 'drag', 'chord', 'notes'] as const) {
    const m = bestMomentForTrouble(kind)
    assert.ok(m && m.videoId.length > 0 && m.from >= 0, `expected teacher clip for Coach trouble ${kind}`)
  }
})

console.log(`linking-engine: ${passed}/${passed} passed`)
