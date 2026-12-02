// Fingerstyle Mastery Course: 4 Levels (16 deep lessons) taking you from Beginner -> Advanced fingerstyle guitarist.
import { FS_LEVEL1, FS_LEVEL2 } from './fingerstyle12'
import { FS_LEVEL3, FS_LEVEL4 } from './fingerstyle34'
import type { CourseLesson } from './types'

export const FS_LEVEL_NAMES = [
  'Foundations (Beginner)',
  'Thumb Independence & Signature Grooves (Early Intermediate)',
  'Expression, Mobility & Style Depth (Intermediate)',
  'Arranging & Virtuoso Chord Melody (Advanced)',
] as const

export const FINGERSTYLE_COURSE: CourseLesson[] = [
  ...FS_LEVEL1,
  ...FS_LEVEL2,
  ...FS_LEVEL3,
  ...FS_LEVEL4,
]
