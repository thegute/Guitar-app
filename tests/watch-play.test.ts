// Watch, then play + teacher's tempo goals + video levels.
import './test-env'
import { PATHS } from '../src/course'
import { practiceTasks, bestTaskFor } from '../src/course/WatchThenPlay'
import { setTempoGoal, tempoGoalFor, startFor } from '../src/course/tempoGoals'
import { WATCH_EXTRAS } from '../src/course/watchExtras'
import { WATCH_TECH } from '../src/course/watchTechnique'
import { WATCH_PATHS } from '../src/course/watchPaths'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('FAIL', m) } }
// every course lesson has practice tasks to play after a drill clip, and a match is always found
for (const list of Object.values(PATHS)) for (const l of list) {
  const ts = practiceTasks(l)
  ok(ts.length >= 2, `${l.id}: practice tasks`)
  ok(!!bestTaskFor(ts, 'alternate picking on one string'), `${l.id}: a task is always picked`)
}
const t1 = PATHS.technique[0]
const ts = practiceTasks(t1)
ok(ts.every(t => !('quiz' in t)), 'quizzes are left out')
ok(startFor({ goal: 100 }) === 70 && startFor({ goal: 50 }) === 40 && startFor({ start: 60, goal: 110 }) === 60, 'start tempo')
const s = setTempoGoal('PK-2', { goal: 120 }, 'Teacher', 'abcdefghijk', 30)
ok(s === 85 && tempoGoalFor('PK-2')?.goal === 120, 'goal saved')
ok(JSON.parse(localStorage.getItem('kg:exBpm') ?? '{}')['PK-2'] === 85, 'exercise tempo set to the start')
// extras belong to picked videos and their tempos sit on real part starts
const parts = new Map<string, Set<string>>()
for (const src of [WATCH_TECH, WATCH_PATHS]) for (const vs of Object.values(src)) for (const v of vs) {
  const set = parts.get(v.id) ?? new Set<string>(); v.parts.forEach(p => set.add(String(p.from))); parts.set(v.id, set)
}
let onPart = 0, total = 0
for (const [id, e] of Object.entries(WATCH_EXTRAS)) {
  ok(parts.has(id), `${id}: extra for a picked video`)
  for (const [from, t] of Object.entries(e.tempo)) { total++; if (parts.get(id)?.has(from)) onPart++; ok(t.goal >= 30 && t.goal <= 260 && (!t.start || t.start < t.goal), `${id}@${from}: sane tempo`) }
  ok(e.mistakes.every(m => m.length <= 91), `${id}: short warnings`)
}
ok(onPart >= 20, `teacher tempos on shown drill parts (${onPart}/${total})`)
ok(Object.values(WATCH_EXTRAS).some(e => e.level === 'beginner') && Object.values(WATCH_EXTRAS).some(e => e.level === 'advanced'), 'easier and going-further videos exist')
console.log(`watch then play: ${checks} checks, ${failed} failed`)
if (failed) process.exit(1)
