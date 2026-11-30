// Skill map, week plan, review cards, teacher playlists.
import './test-env'
import { PATHS } from '../src/course'
import { skillMap, weekPlan, reviewCards, teacherPlaylists, dueLessons, nextLessons } from '../src/course/study'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('FAIL', m) } }
const DAY = 864e5, now = Date.UTC(2026, 10, 30, 12)
const fake: Record<string, { done?: number; steps: string[]; reviews: number[] }> = {
  't1-grip': { done: now - 3.5 * DAY, steps: ['0'], reviews: [now - 2 * DAY] },       // done 3.5 days ago, 1-day review done → 3-day review due
  't1-alt1': { steps: ['0', '1'], reviews: [] },                                       // started
  'b1-rhythm': { done: now - 10 * DAY, steps: [], reviews: [1, 2, 3, 4] },              // all reviews done
}
const prog = (id: string) => fake[id] ?? { steps: [], reviews: [] }
const map = skillMap(prog)
ok(map.length === 12 && map[0].id === 'theory', 'theory + 11 courses (Making beats too)')
const tech = map.find(c => c.id === 'technique')!
ok(tech.units.length === 10 && tech.units[0].name === 'Picking' && tech.done === 1, 'technique units named, 1 done')
ok(tech.units[0].lessons.find(l => l.id === 't1-alt1')!.started, 'started lesson marked')
ok(nextLessons('technique', prog)[0].id !== 't1-grip', 'next lessons skip finished')
const plan = weekPlan(['technique', 'bluegrass'], now, prog)
ok(plan.length === 7 && plan[0].label === 'Today', '7 days from today')
ok(plan[0].items[0]?.kind === 'review' && plan[0].items[0].lessonId === 't1-grip', 'due review comes first today')
ok(plan[0].items.some(i => i.kind === 'lesson' && i.lessonId === 't1-alt1'), 'the started lesson is today\'s lesson')
ok(plan[1].items.some(i => i.course === 'bluegrass'), 'courses take turns')
ok(plan.flatMap(d => d.items).filter(i => i.kind === 'review' && i.lessonId === 't1-grip').length === 1, 'a review is planned once')
ok(new Set(plan.flatMap(d => d.items).filter(i => i.kind === 'lesson').map(i => i.lessonId)).size === 7, 'no lesson planned twice')
ok(weekPlan([], now, prog)[0].items.length > 0, 'no chosen course → technique')
ok(dueLessons(now, prog).map(l => l.id).join() === 't1-grip', 'due lessons')
let withCards = 0
for (const l of PATHS.technique) { const cs = reviewCards(l); if (cs.length) withCards++; ok(cs.every(c => c.point.length > 5 && c.to > c.from), `${l.id}: cards have a point and a clip`); ok(new Set(cs.map(c => c.teacher)).size === cs.length, `${l.id}: one card per teacher`) }
ok(withCards >= 25, `technique lessons with review cards (${withCards})`)
const pl = teacherPlaylists('bluegrass')
ok(pl.length >= 1 && pl[0].items.length >= 3, `bluegrass has a teacher playlist (${pl[0]?.teacher} ${pl[0]?.items.length})`)
for (const t of pl) { const order = t.items.map(i => PATHS.bluegrass.findIndex(l => l.id === i.lessonId)); ok(order.every((x, i) => i === 0 || x > order[i - 1]), `${t.teacher}: lesson order`) }
console.log(`study logic: ${checks} checks, ${failed} failed`)
if (failed) process.exit(1)
