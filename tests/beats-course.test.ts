// The Making beats course: every lesson complete, every beat it plays exists and is well-formed, every link opens something.
import './test-env'
import { BEATS } from '../src/course/beats'
import { RECIPES, recipe, rowSteps } from '../src/course/beatRecipes'
import { BEAT_TOURS, beatTour } from '../src/tour/beatTours'
import { TEACHER_BEATS } from '../src/course/teacherBeatsData'
import { WATCH_BEATS } from '../src/course/watchBeats'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('FAIL', m) } }
const VOICES = new Set('kick snare hat open rim ride ghost clap pedal bell crash tom1 tom2 tom3 tamb cowbell shaker roto1 roto2 roto3 conga congalo bongo bongolo cajon cajonslap clave guiro snap brush brushtap agogo china splash riser impact'.split(' '))
const ids = new Set<string>()
for (const r of RECIPES) {
  ok(!ids.has(r.id), `duplicate recipe ${r.id}`); ids.add(r.id)
  for (const row of r.rows) {
    ok(VOICES.has(row.v), `${r.id}: unknown voice ${row.v}`)
    ok(/^[.xXog234]+$/.test(row.g), `${r.id}/${row.v}: bad characters`)
    const n = r.bars * 16
    ok(row.len ? row.g.length === row.len : [16, 32, 64].includes(row.g.length) && n % row.g.length === 0, `${r.id}/${row.v}: length ${row.g.length} for ${r.bars} bars`)
    ok(rowSteps(row, r.bars).steps.some(v => v > 0), `${r.id}/${row.v}: empty row`)
  }
  ok(r.bpm >= 40 && r.bpm <= 220, `${r.id}: tempo`)
}
const lessonIds = new Set(BEATS.map(l => l.id))
const walk = (x: unknown, f: (o: Record<string, unknown>) => void) => { if (x && typeof x === 'object') { f(x as Record<string, unknown>); for (const v of Object.values(x)) walk(v, f) } }
for (const l of BEATS) {
  const kinds = new Set(l.steps.map(s => s.kind))
  for (const k of ['why', 'learn', 'hear', 'mistakes', 'practice', 'use', 'check', 'deeper']) ok(kinds.has(k as never), `${l.id}: missing ${k}`)
  walk(l, o => {
    if (o.beat && typeof o.beat === 'object') { const b = o.beat as { recipe: string; vs?: string }; ok(!!recipe(b.recipe), `${l.id}: no recipe ${b.recipe}`); if (b.vs) ok(!!recipe(b.vs), `${l.id}: no recipe ${b.vs}`) }
    if (typeof o.beat === 'string') ok(!!recipe(o.beat), `${l.id}: link to missing recipe ${o.beat}`)
    if (typeof o.lesson === 'string' && o.lesson.startsWith('bt')) ok(lessonIds.has(o.lesson), `${l.id}: link to missing lesson ${o.lesson}`)
    if (typeof o.tour === 'string') ok(!!beatTour(o.tour), `${l.id}: no tour ${o.tour}`)
    if (o.video && typeof o.video === 'object') ok(/^[\w-]{11}$/.test((o.video as { id: string }).id), `${l.id}: bad video id`)
  })
  for (const b of l.builds ?? []) ok(lessonIds.has(b), `${l.id}: builds on missing ${b}`)
}
// guided tours: unique ids, a real lesson, every step says something and has a way to finish
const tourIds = new Set<string>()
const used = new Set<string>()
walk(BEATS, o => { if (typeof o.tour === 'string') used.add(o.tour) })
for (const t of BEAT_TOURS) {
  ok(!tourIds.has(t.id), `duplicate tour ${t.id}`); tourIds.add(t.id)
  if (t.lesson) ok(lessonIds.has(t.lesson), `tour ${t.id}: missing lesson ${t.lesson}`)
  ok(used.has(t.id), `tour ${t.id} isn't in any lesson`)
  t.steps.forEach((st, i) => { ok(st.say.length > 10, `tour ${t.id} step ${i + 1}: says nothing`); ok(!!(st.next || st.tap || st.check), `tour ${t.id} step ${i + 1}: no way to finish it`) })
}
// teachers' beats + videos: real lessons, sane grids
for (const b of TEACHER_BEATS) {
  ok(lessonIds.has(b.lesson), `teacher beat ${b.id}: missing lesson ${b.lesson}`)
  ok(b.bpm >= 40 && b.bpm <= 220, `teacher beat ${b.id}: tempo ${b.bpm}`)
  for (const row of b.rows) { ok(VOICES.has(row.v), `teacher beat ${b.id}: voice ${row.v}`); ok(/^[.xXo234]+$/.test(row.g) && (row.g.length === 16 || row.g.length === 32), `teacher beat ${b.id}/${row.v}: grid`) }
  ok(/^[\w-]{11}$/.test(b.video), `teacher beat ${b.id}: video id`)
}
for (const [lid, vids] of Object.entries(WATCH_BEATS)) {
  ok(lessonIds.has(lid), `videos for missing lesson ${lid}`)
  for (const v of vids) { ok(/^[\w-]{11}$/.test(v.id), `${lid}: bad video id`); for (const p of v.parts) ok(p.to > p.from && (p.step === '' || BEATS.find(l => l.id === lid)!.steps.some(s => s.title === p.step)), `${lid} ${v.id}: part ${p.from}-${p.to} on step "${p.step}"`) }
}
ok(BEATS.length === 27, `27 lessons (${BEATS.length})`)
console.log(`beats course: ${checks - failed}/${checks} (${BEATS.length} lessons, ${RECIPES.length} beats)`)
if (failed) process.exit(1)
