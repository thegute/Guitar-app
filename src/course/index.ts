// The theory course (notes/THEORY-COURSE.md) + Fingerstyle Mastery Course (4 levels, Beginner -> Advanced).
import { LEVEL1 } from './level1'
import { LEVEL2 } from './level2'
import { LEVEL3 } from './level3'
import { FINGERSTYLE_COURSE, FS_LEVEL_NAMES } from './fingerstyle'
import type { CourseLesson } from './types'

export const COURSE: CourseLesson[] = [...LEVEL1, ...LEVEL2, ...LEVEL3]
export { FINGERSTYLE_COURSE, FS_LEVEL_NAMES }
export const ALL_COURSES: CourseLesson[] = [...COURSE, ...FINGERSTYLE_COURSE]
export const courseLesson = (id: string) => ALL_COURSES.find(l => l.id === id)
