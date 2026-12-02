// Layered Guitar Looping Mastery Course: 4 Levels (16 deep lessons) taking you from Beginner -> Pro Live Looper.
import { LOOP_LEVEL1, LOOP_LEVEL2 } from './looping12'
import { LOOP_LEVEL3, LOOP_LEVEL4 } from './looping34'
import type { CourseLesson } from './types'

export const LOOP_LEVEL_NAMES = [
  'Seamless Timing, Body Percussion & Drums (Beginner)',
  'Full-Band Layering: Bass, Synths, Strings & Track FX (Intermediate)',
  'Songcraft, Live Jam Scenes & Smart 3D-Hand Soloing (Advanced)',
  'Ambient Soundscapes, Footswitch Stagecraft & Mastering (Pro)',
] as const

export const LOOPING_COURSE: CourseLesson[] = [
  ...LOOP_LEVEL1,
  ...LOOP_LEVEL2,
  ...LOOP_LEVEL3,
  ...LOOP_LEVEL4,
]
