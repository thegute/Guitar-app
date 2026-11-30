// A teacher's beat from a Making-beats video: the groove the teacher shows on screen or plays, written out by Gemini three
// times from the clip alone and kept only where the tries agree and land on the hits it heard (tools/video-notes/beats-to-ts.py
// makes teacherBeatsData.ts). It plays and opens like the course's own beats (BeatBlock); you check it by ear and say
// "Sounds right" or "Sounds wrong" (kept on this phone: kg:teacherBeatVotes), and a beat you marked wrong folds away.
import type { BeatRecipe } from './beatRecipes'
import { TEACHER_BEATS } from './teacherBeatsData'

export interface TeacherBeat extends BeatRecipe {
  lesson: string
  video: string
  videoTitle: string
  teacher: string
  /** the groove in the video, seconds */
  from: number
  to: number
  style: string
  /** screen = read off a step grid / piano roll; played = a drummer played it slowly */
  source: string
  /** how much the tries agreed (0–1), Gemini's own sureness (1–5), and the share of heard hits that land on the grid */
  agree: number
  sure: number
  checked: number | null
  tries: number
}

export type BeatVote = 'right' | 'wrong'
const KEY = 'kg:teacherBeatVotes'

export const teacherBeatsFor = (lessonId: string): TeacherBeat[] => TEACHER_BEATS.filter(b => b.lesson === lessonId)
export const teacherBeat = (id: string): TeacherBeat | undefined => TEACHER_BEATS.find(b => b.id === id)

export function beatVotes(): Record<string, BeatVote> {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} }
}
export function setBeatVote(id: string, v: BeatVote | null) {
  const all = beatVotes()
  if (v) all[id] = v
  else delete all[id]
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* private window */ }
}
