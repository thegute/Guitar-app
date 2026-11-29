// The Practice button: one tap and the app decides what today's practice is, from what it knows about you.
//   1. a warm-up at your level
//   2. what your Zero to Hero plan is working on now (guitar, once the plan is set up)
//   3. your trouble spot: the bars that go wrong most in a song you've played lately, looped at 70% speed
//   4. a song: one that's due for review, else the one you were on, else a pick from the songbook
// It runs as a session, so the bar at the top counts each step down and moves you on.
import type { Instrument } from '../instrument'
import type { Session, Step } from './session'
import { exerciseCatalog } from '../exercises/catalog'
import { suggestExercises } from '../exercises/suggest'
import { currentFocus, pathSteps, z2h } from '../learn/zeroHero'
import { allSongStats, dueReviews, troubleBars, ago } from '../play/songStats'
import { getSong, type SongDoc } from '../tabs/library'
import { kindWords, loadMemory, openSpots } from '../coach/memory'
import { nextFills } from '../fills/current'
import { bestBpmFor, savedLabDrills } from '../exercises/drillLab'
import { rig } from '../audio/rig'
import { loadPracticeQueue } from '../link/sessionContext'
import { hasChosenActiveCourses, nextCourseLessonForActive } from '../link/courseLinks'

export type PracticeLen = 10 | 20 | 30
/** One line of the plan, for the card: what and why. */
export interface PracticePart { kind: 'warm' | 'plan' | 'course' | 'queue' | 'fix' | 'fills' | 'drill' | 'song'; title: string; why: string; minutes: number; queueId?: string }
export interface PracticePlan { session: Session; parts: PracticePart[] }

const DAY = 864e5
const SHARE: Record<PracticePart['kind'], number> = { warm: 3, plan: 5, course: 5, queue: 4, fix: 5, fills: 5, drill: 4, song: 7 }
const readJSON = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d } catch { return d } }
const barsText = (l: { from: number; to: number }) => (l.from === l.to ? `bar ${l.from + 1}` : `bars ${l.from + 1}–${l.to + 1}`)

/** Split `total` minutes over the parts by their usual share (at least 2 minutes each). */
export function spread(kinds: PracticePart['kind'][], total: number): number[] {
  const sum = kinds.reduce((a, k) => a + SHARE[k], 0)
  const raw = kinds.map(k => Math.max(2, Math.round((SHARE[k] * total) / sum)))
  // nudge the last one so it adds up
  const diff = total - raw.reduce((a, b) => a + b, 0)
  raw[raw.length - 1] = Math.max(2, raw[raw.length - 1] + diff)
  return raw
}

export async function practicePlan(inst: Instrument, total: PracticeLen = 20, now = Date.now()): Promise<PracticePlan> {
  const guitar = inst.id === 'guitar'
  const inputKind = rig() === 'pedal' ? 'pedal' : 'mic'
  const picks: { part: Omit<PracticePart, 'minutes'>; step: Omit<Step, 'minutes'> }[] = []
  const seenKeys = new Set<string>()
  const markSeen = (key: string) => {
    if (seenKeys.has(key)) return false
    seenKeys.add(key)
    return true
  }

  // 1. warm-up (use Burst personal best if recorded)
  const warm = suggestExercises(exerciseCatalog(inst), guitar).find(s => s.why.startsWith('Warm'))?.ex
  const warmBest = warm ? bestBpmFor(warm.code, inputKind) : null
  if (warm) markSeen(`ex:${warm.code}`)
  picks.push({
    part: {
      kind: 'warm',
      title: warm ? `Warm up: ${warm.name}` : 'Warm up',
      why: warmBest ? `Burst best ${warmBest} BPM · start clean around ${Math.max(40, Math.round(warmBest * 0.75))} BPM` : 'Slow and clean wakes your hands up',
    },
    step: {
      title: warm ? `Warm up: ${warm.name}` : 'Warm up',
      target: { exercise: warm ? warm.code : 'type:warmup' },
      tip: warmBest
        ? `Turn on Burst (+5 BPM) around ${Math.max(40, Math.round(warmBest * 0.75))} BPM to push past your ${warmBest} BPM best.`
        : 'Slow and clean with the metronome. Three clean times (or use Burst), then add 5 BPM.',
    },
  })

  // 1b. pinned Practice Queue item (added explicitly from a course lesson, video clip, or "Use this in...")
  const queued = loadPracticeQueue()[0]
  if (queued) {
    const qGo = (queued.go && Object.keys(queued.go).length ? queued.go : { learn: 'today' }) as unknown as import('../learn/path').Go
    const qLessonId = typeof queued.go?.lesson === 'string'
      ? queued.go.lesson
      : queued.id.startsWith('lesson:')
        ? queued.id.slice('lesson:'.length)
        : undefined
    const qSig = `q:${qLessonId ?? queued.id}`
    if (markSeen(qSig)) {
      if (qLessonId) markSeen(`lesson:${qLessonId}`)
      picks.push({
        part: {
          kind: 'queue',
          title: queued.title,
          why: `Pinned in your practice queue (${queued.kind})`,
          queueId: queued.id,
        },
        step: {
          title: queued.title,
          target: { go: qGo },
          tip: 'You pinned this to your practice queue. Focus on clean tone and steady timing.',
        },
      })
    }
  }

  // 2. your plan (not in a 10-minute practice)
  const v = z2h()
  if (guitar && v.placed && total > 10) {
    const f = [...pathSteps(v), ...currentFocus(v)].find(x => x.target)
    if (f?.target) picks.push({ part: { kind: 'plan', title: f.label, why: 'What your Zero to Hero plan is on now' }, step: { title: f.label, target: f.target, tip: 'Your plan\'s current skill. Slow is fine: clean beats fast.' } })
  }

  // 2b. next unfinished lesson from your chosen Guitar Journey Combo (when explicitly selected, >10 min)
  if (guitar && total > 10 && hasChosenActiveCourses()) {
    const nextCourse = nextCourseLessonForActive()
    if (nextCourse && markSeen(`lesson:${nextCourse.lesson.id}`)) {
      picks.push({
        part: {
          kind: 'course',
          title: nextCourse.lesson.title,
          why: nextCourse.inProgress
            ? `Continue ${nextCourse.courseName}`
            : `Next up in ${nextCourse.courseName}`,
        },
        step: {
          title: nextCourse.lesson.title,
          target: { go: { lesson: nextCourse.lesson.id } },
          tip: `Open the lesson's practice tools right from the bar below the video.`,
        },
      })
    }
  }

  // 3a. what the coach flagged in the last couple of days and isn't fixed yet comes first (yesterday's trouble)
  const spot = openSpots(loadMemory(), inst.id, now, 3)[0]
  if (spot) {
    const where = barsText(spot.loop)
    markSeen(`fix:${spot.song}`)
    picks.push({
      part: { kind: 'fix', title: `Fix ${where} of ${spot.title}`, why: `Your coach flagged it ${ago(spot.at, now)}: ${kindWords(spot.kind)}` },
      step: { title: `Fix ${where} of ${spot.title}`, target: { go: { song: spot.song, loop: spot.loop, speed: 0.7 } }, tip: `Loop ${where} at 70%. Two clean passes, then speed it up a little.` },
    })
  }
  // 3. trouble spot: a song played in the last two weeks with bars that keep going wrong
  const stats = allSongStats()
  const recent = Object.entries(stats).filter(([, s]) => s.inst === inst.id && now - s.lastAt < 14 * DAY).sort((a, b) => b[1].lastAt - a[1].lastAt)
  let fixId = spot?.song ?? ''
  for (const [id, s] of spot ? [] : recent) {
    const t = troubleBars(s)
    if (!t) continue
    fixId = id
    markSeen(`fix:${id}`)
    const where = barsText(t)
    picks.push({
      part: { kind: 'fix', title: `Fix ${where} of ${s.title}`, why: 'Where most of your mistakes are, looped at 70% speed' },
      step: { title: `Fix ${where} of ${s.title}`, target: { go: { song: id, loop: { from: t.from, to: t.to }, speed: 0.7 } }, tip: `Loop ${where} at 70% until you get it right 3 times in a row, then speed up.` },
    })
    break
  }

  // 3b. the fills workshop you're working through (once you've started one)
  const fl = guitar ? nextFills() : null
  if (fl?.started && (total > 10 || !picks.some(p => p.part.kind === 'fix'))) {
    picks.push({ part: { kind: 'fills', title: fl.title, why: fl.why }, step: { title: fl.title, target: fl.target, tip: 'With the band. Slow first: land every chord on the 1, then let the speed trainer take it up.' } })
  }

  // 3c. saved custom Drill Lab preset (when you starred one in Drill Lab)
  const lab = total > 10 ? savedLabDrills()[0] : undefined
  if (lab) {
    const labBest = bestBpmFor(lab.docId, inputKind)
    picks.push({
      part: { kind: 'drill', title: lab.title, why: labBest ? `Your saved Drill Lab preset · best ${labBest} BPM` : 'Your saved Drill Lab preset' },
      step: { title: lab.title, target: { go: { song: lab.docId, speed: 0.8 } }, tip: 'Use Speed trainer in In time to step the tempo up cleanly.' },
    })
  }

  // 4. a song: due for review, else the one you were on, else the songbook
  const due = dueReviews(inst.id, now)[0]
  const curId = readJSON<string>(`kg:playSong:${inst.id}`, '')
  let cur: SongDoc | undefined
  if (!due && curId) cur = await getSong(curId).catch(() => undefined)
  if (cur && cur.source === 'lesson') cur = undefined
  if (due) {
    picks.push({
      part: { kind: 'song', title: `Play ${due.title} all the way`, why: `Keep it fresh: you learned it ${due.learnedAt ? ago(due.learnedAt, now) : 'a while ago'}` },
      step: { title: `Review: ${due.title}`, target: { go: { song: due.id, loop: null, speed: 1 } }, tip: 'Play it all the way through. A 90% run pushes the next review further out.' },
    })
  } else if (cur) {
    const whole = fixId === cur.id
    picks.push({
      part: { kind: 'song', title: whole ? `Now play ${cur.title} all the way` : `Carry on with ${cur.title}`, why: whole ? 'Put the fixed bars back into the song' : 'Pick up where you left off' },
      step: { title: whole ? `${cur.title}, all the way` : cur.title, target: { go: { song: cur.id, ...(whole ? { loop: null, speed: 1 } : {}) } }, tip: whole ? 'From the top, with the fixed bars in place.' : 'Pick up where you left off. Loop a bar that keeps going wrong.' },
    })
  } else {
    picks.push({
      part: { kind: 'song', title: 'Pick a song from the songbook', why: 'Songs are what it\'s all for' },
      step: { title: 'A song from the songbook', target: { go: { songs: 'songbook' } }, tip: 'Pick one at your level and play it in Play: the mic follows you.' },
    })
  }

  const mins = spread(picks.map(p => p.part.kind), total)
  const parts = picks.map((p, i) => ({ ...p.part, minutes: mins[i] }))
  const steps = picks.map((p, i) => ({ ...p.step, minutes: mins[i] }))
  return { parts, session: { id: `practice-${now.toString(36)}`, title: `Today's practice · ${total} min`, steps } }
}
