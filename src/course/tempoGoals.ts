// The teacher's tempo for a drill (owner 2026-11-29: "the teacher's tempo goals"): when you go from a video's drill to the
// matching exercise, the exercise starts at the teacher's starting tempo and remembers the goal, so Exercises can show
// "Teacher's goal: 110 BPM" beside your logged clean best. Kept in kg:tempoGoals (part of backups); tempos in kg:exBpm.
export interface TempoGoal { goal: number; start: number; teacher: string; videoId: string; from: number; at: number }
const KEY = 'kg:tempoGoals'

export function tempoGoals(): Record<string, TempoGoal> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, TempoGoal> } catch { return {} }
}
export const tempoGoalFor = (code: string): TempoGoal | null => tempoGoals()[code] ?? null

/** where to start when the notes only give a goal: about 70 % of it, on a multiple of 5, never below 40 */
export const startFor = (t: { start?: number; goal: number }) => t.start ?? Math.max(40, Math.round((t.goal * 0.7) / 5) * 5)

/** remember the goal for an exercise and set its tempo slider to the starting tempo */
export function setTempoGoal(code: string, t: { start?: number; goal: number }, teacher: string, videoId: string, from: number) {
  const start = startFor(t)
  const all = tempoGoals()
  all[code] = { goal: t.goal, start, teacher, videoId, from, at: Date.now() }
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
    const bpm = JSON.parse(localStorage.getItem('kg:exBpm') ?? '{}') as Record<string, number>
    bpm[code] = start
    localStorage.setItem('kg:exBpm', JSON.stringify(bpm))
  } catch { /* storage unavailable */ }
  return start
}
