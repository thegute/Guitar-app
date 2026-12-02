// The theory course (notes/THEORY-COURSE.md): levels of deep lessons. A lesson is a unit you work through over a few
// days, step by step: why it matters → the idea from the ground up → worked examples → hear it (ear training for exactly
// this idea) → common mistakes → practice goals (plus a challenge round) → use it in music → check (recall, apply, hear, play, explain it back)
// → go deeper (video, the owner's books). Finished lessons come back for short reviews after 1, 3, 7 and 30 days.
import type { Block } from '../learn/lessons'
import type { LessonEx, LessonVideo } from '../learn/lessonExtras'
import type { Go } from '../learn/path'

/** Something to do: an exercise that opens in Play (the mic follows), a quiz, or a tool / song. */
export type Task =
  | { label: string; ex: LessonEx; minutes?: number; goal?: string }
  | { label: string; quiz: string; minutes?: number; goal?: string; how?: 'tap' | 'play' }
  | { label: string; tool: 'ear' | 'caged' | 'circle' | 'jam' | 'rhythm' | 'changes' | 'tuner' | 'fills' | 'targets' | 'cr' | 'techniques' | 'earpath'; minutes?: number; goal?: string }
  /** one exercise from the exercise library by its code ("PK-2"): opens it in Learn → Exercises (Speed Builder Lab and Drill Lab sit on that page) */
  | { label: string; exercise: string; minutes?: number; goal?: string }
  /** anywhere else in the app, as it is (Gemini's tools are opened, never changed): Exercises page, Improv Gym, a songbook tune … */
  | { label: string; go: Go; minutes?: number; goal?: string; note?: string }

export interface WorkedExample {
  /** the question, e.g. "Find C on the D string" */
  q: string
  /** the reasoning, one move per line (shown after "Show me how") */
  steps: string[]
  answer: string
  /** the answer on the neck */
  spots?: Extract<Block, { spots: unknown }>['spots']
}

export type Step =
  | { kind: 'why'; title: string; blocks: Block[] }
  | { kind: 'learn'; title: string; blocks: Block[] }
  | { kind: 'examples'; title: string; intro?: string; examples: WorkedExample[] }
  | { kind: 'hear'; title: string; blocks: Block[]; drills: Task[] }
  | { kind: 'mistakes'; title: string; items: { wrong: string; right: string }[] }
  /** goals, not days: hit them in one sitting or several, then move on; an optional harder challenge round on top */
  | { kind: 'practice'; title: string; intro: string; goals: { focus: string; tasks: Task[] }[]; challenge?: Task & { why: string } }
  | { kind: 'use'; title: string; blocks: Block[]; tasks: Task[] }
  | { kind: 'check'; title: string; intro: string; tasks: (Task & { skill: 'Recall' | 'Apply' | 'Hear' | 'Play' })[]; explain: { prompt: string; points: string[] } }
  | { kind: 'deeper'; title: string; video?: LessonVideo; books: { book: string; where: string; why: string }[]; blocks: Block[] }

export interface CourseLesson {
  id: string
  /** which course it belongs to: the theory course (no value) or a pathway course (technique, bluegrass, acoustic) */
  course?: 'technique' | 'bluegrass' | 'acoustic' | 'prog' | 'fingerstyle' | 'slackkey' | 'funk' | 'neosoul' | 'reggae' | 'improv' | 'beats'
  level: number
  /** number within the level */
  n: number
  title: string
  /** what you'll be able to do at the end (one sentence) */
  goal: string
  /** reading/listening time (the practice goals come on top) */
  minutes: number
  /** the key the lesson is written in (pitch class), when its first neck picture sits on another root (the Key menu's names) */
  key?: number
  /** earlier lessons this one builds on */
  builds?: string[]
  topics: string[]
  /** optional curriculum track tag for multi-track filtering */
  track?: 'theory' | 'fingerstyle' | 'looping'
  /** optional one-tap link into Create Studio to generate infinite custom etudes for this lesson */
  createPractice?: { style: string; tonic?: string; difficulty?: 'beginner' | 'regular'; label?: string }
  /** optional one-tap link into the Interactive Guided Looper Coach for this lesson */
  loopPractice?: { drillId: string; label?: string }
  steps: Step[]
}

export const STEP_LABEL: Record<Step['kind'], string> = {
  why: 'Why it matters', learn: 'Learn', examples: 'Worked examples', hear: 'Hear it', mistakes: 'Common mistakes',
  practice: 'Practice goals', use: 'Use it', check: 'Check', deeper: 'Go deeper',
}
