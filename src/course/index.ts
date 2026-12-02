// The theory course (notes/THEORY-COURSE.md). Levels are added as they're written.
import { LEVEL1 } from './level1'
import { LEVEL2 } from './level2'
import { LEVEL3 } from './level3'
import { LEVEL4 } from './level4'
import { LEVEL5_A } from './level5'
import { LEVEL5_B } from './level5b'
import { LEVEL6_A } from './level6'
import { LEVEL6_B } from './level6b'
import { LEVEL7_A } from './level7'
import { LEVEL7_B } from './level7b'
import { LEVEL8_A } from './level8'
import { LEVEL8_B } from './level8b'
import { ACOUSTIC } from './acoustic'
import { BLUEGRASS } from './bluegrass'
import { PROG } from './prog'
import { FINGERSTYLE } from './fingerstyle'
import { FINGERSTYLE_COURSE, FS_LEVEL_NAMES } from './fingerstyleMastery'
import { LOOPING_COURSE, LOOP_LEVEL_NAMES } from './loopingMastery'
import { SLACKKEY } from './slackkey'
import { FUNK, NEOSOUL, REGGAE } from './grooves'
import { IMPROV } from './improv'
import { BEATS } from './beats'
import { TECHNIQUE } from './technique'
import type { CourseLesson } from './types'

export { FINGERSTYLE_COURSE, FS_LEVEL_NAMES, LOOPING_COURSE, LOOP_LEVEL_NAMES }
export const COURSE: CourseLesson[] = [...LEVEL1, ...LEVEL2, ...LEVEL3, ...LEVEL4, ...LEVEL5_A, ...LEVEL5_B, ...LEVEL6_A, ...LEVEL6_B, ...LEVEL7_A, ...LEVEL7_B, ...LEVEL8_A, ...LEVEL8_B]
/** the pathway courses (technique; bluegrass and acoustic next), each built around its teachers' videos */
export const PATHS: Record<NonNullable<CourseLesson['course']>, CourseLesson[]> = { technique: TECHNIQUE, bluegrass: BLUEGRASS, acoustic: ACOUSTIC, prog: PROG, fingerstyle: FINGERSTYLE, slackkey: SLACKKEY, funk: FUNK, neosoul: NEOSOUL, reggae: REGGAE, improv: IMPROV, beats: BEATS }
export const PATH_NAMES: Record<NonNullable<CourseLesson['course']>, string> = { technique: 'The technique course', bluegrass: 'Bluegrass flatpicking', acoustic: 'Acoustic singer-songwriter', prog: 'Melodic prog', fingerstyle: 'Fingerstyle', slackkey: 'Hawaiian slack key', funk: 'Funk', neosoul: 'Neo-soul', reggae: 'Reggae and island reggae', improv: 'Soloing and improvising', beats: 'Making beats' }
const ALL = (): CourseLesson[] => [...COURSE, ...FINGERSTYLE_COURSE, ...LOOPING_COURSE, ...Object.values(PATHS).flat()]
export const courseLesson = (id: string) => ALL().find(l => l.id === id)
/** the course a lesson belongs to (for previous / next and the warm-up from the lesson before) */
export const lessonsOf = (l: CourseLesson): CourseLesson[] => (l.track === 'fingerstyle' ? FINGERSTYLE_COURSE : l.track === 'looping' ? LOOPING_COURSE : l.course ? PATHS[l.course] : COURSE)
/** "Level 3 · Lesson 2" or "Technique · Unit 1 · Lesson 2" */
const PATH_SHORT: Record<NonNullable<CourseLesson['course']>, string> = { technique: 'Technique', bluegrass: 'Bluegrass', acoustic: 'Acoustic', prog: 'Prog', fingerstyle: 'Fingerstyle', slackkey: 'Slack key', funk: 'Funk', neosoul: 'Neo-soul', reggae: 'Reggae', improv: 'Soloing', beats: 'Beats' }
export const lessonPlace = (l: CourseLesson) => (l.track === 'fingerstyle' ? `Fingerstyle Mastery · Level ${l.level} · Lesson ${l.n}` : l.track === 'looping' ? `Layered Looping Mastery · Level ${l.level} · Lesson ${l.n}` : l.course ? `${PATH_SHORT[l.course]} · Unit ${l.level} · Lesson ${l.n}` : `Level ${l.level} · Lesson ${l.n}`)
