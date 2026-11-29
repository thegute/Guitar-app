// Paid course map: every video in course order, watched / practised, next to watch never skips one.
import './test-env'
import { buildPaidMap, linkedLessons } from '../src/course/paidMap'
import type { IndexedLesson } from '../src/lessons/courseIndex'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('FAIL', m) } }
const vid = (ch: string, n: number, extra: Partial<IndexedLesson['lesson']> = {}): IndexedLesson => ({
  folder: { tree: 't', name: 'C', files: [], scanned: 0 } as never, courseTitle: 'Course A', instructor: 'T',
  lesson: { id: `${ch}-${n}`, title: `Video ${ch}${n}`, chapterId: ch, chapterTitle: `Chapter ${ch}`, video: { uri: `u:${ch}${n}`, name: `${n}.mp4` } as never,
    extraPdfs: [], images: [], backings: [], gpTabs: [], chapterTabs: [], defaultView: 'video', ...extra },
  topics: [], searchText: '',
})
const items = [vid('a', 1), vid('a', 2, { clips: [{ label: 'x', startSec: 1, endSec: 9, topics: ['t2-alt'] }] }), vid('b', 1), vid('b', 2)]
const m = buildPaidMap(items, { 'u:a1': { t: 300, d: 300, done: true }, 'u:b1': { t: 100, d: 400, done: true }, 'u:a2': { t: 30, d: 300 } },
  { tabPlayed: new Set(['u:a1']), marked: new Set(), lessonDone: id => id === 't2-alt' })
ok(m.length === 1 && m[0].chapters.length === 2, 'one course, two chapters in order')
const c = m[0]
ok(c.total === 4 && c.watched === 2, 'counts watched')
ok(c.nextWatch?.uri === 'u:a2', 'next video = first unwatched in course order (a2 before b2)')
ok(c.practised === 2, 'practised: tab played (a1) + linked lesson done (a2)')
ok(c.nextPractise?.uri === 'u:b1', 'next to practise = watched but not practised')
ok(c.chapters[0].videos[1].how === 'lesson' && c.chapters[0].videos[0].how === 'tab', 'why it counts')
ok(c.chapters[0].videos[1].watchedPct === 10, 'watched percent')
ok(JSON.stringify(linkedLessons(items[1])) === '["t2-alt"]', 'links come from clip topics')
ok(linkedLessons(vid('c', 1, { topics: ['pentatonic', 'i1-pent', 'c3-minorpent'] })).length === 2, 'lesson ids only, not plain topics')
console.log(`paid map: ${checks} checks, ${failed} failed`)
if (failed) process.exit(1)
