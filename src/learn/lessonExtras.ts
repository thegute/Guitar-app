// For every theory lesson: a YouTube video that explains the same idea (found for KGuitar; the videos belong to
// their makers and play from YouTube), and exercises to play in Play, where the mic follows you.
import type { ExerciseSpec } from '../tabs/exercises'
import { fingerMelody } from '../tabs/fingering'
import type { Song, SongBar } from '../tabs/model'
import { altTab, augDimTab, bassLineTab, drop2Tab, extTab, guideTonesTab, key7Tab, ninthVampTab, powerTab, sevenShellsTab, slashTab, susAddTab, twoFiveOneTab, voiceLead7Tab } from '../course/l5Tabs'
import { approachTab, arp7ChangesTab, arp7PositionTab, cagedArpTab, hearPlayTab, mixPentTab, phrasingTab, soulStopsTab, targetsMinorTab, targetsTab } from '../course/l6Tabs'
import { analysisTab, borrowedTab, cadencesTab, keyChangeTab, minorScalesTab, minorVTab, reharmTab, secDomTab, tritoneTab } from '../course/l7Tabs'
import { chordScaleTab, dorianTab, lydPhryTab, melMinorTab, mixoTab, modesParallelTab, phrygDomTab, symmetricTab, triadPairTab, vampsTab } from '../course/l8Tabs'
import { dsOverChordsTab, majorArpScaleTab, majorLinkTab, majorPositionsTab, pairsTab, setInversionsTab, setLeadTab, setsWalkTab, sixteenthsTab, spreadTab, syncopationTab } from '../course/l4bTabs'
import { boxLinkTab, boxWithChordTab, pentDiagonalTab, pentLickBoxesTab, pentTargetsTab, triadEmbTab, triadInversionsTab, triadKeyTab, triadLeadTab } from '../course/pentTriadTabs'
import { cagedChordTab, cagedEmbTab, cagedMinorZoneTab, cagedOneShapeTab, cagedZoneTab } from '../course/cagedTabs'

export interface LessonVideo { id: string; title: string }
export type LessonEx = { label: string } & (
  | { spec: ExerciseSpec }
  | { songbook: { song: string; part: string } }
  | { drill: string }
  | { tab: 'alphabetA' | 'alphabetE' | 'octaves' | 'durations' | 'intervals' | 'counting' | 'shuffle' | 'octaveWalk' | 'octaveDyads' | 'octaveCross' | 'keyTriads' | 'keyTriadsEmb' | 'cagedC' | 'cagedG' | 'cagedAm' | 'cagedZone' | 'cagedZoneE' | 'cagedZones' | 'cagedEmb' | 'caged4thsE' | 'caged4thsA' | 'cagedZoneMinor' | 'pentBoxChord' | 'pentBoxChordMaj' | 'pentLink' | 'pentDiag' | 'pentTargets' | 'pentTargets3' | 'pentLickBoxes' | 'triInvC' | 'triInvAm' | 'triInvF' | 'triLead' | 'triLeadMinor' | 'triKey' | 'triEmb' | 'majPos' | 'majPosG' | 'majArpScale' | 'majLink' | 'setInvDGB' | 'setInvADG' | 'setInvEAD' | 'setInvDGBm' | 'setsWalk' | 'setLead' | 'spread' | 'thirdsGB' | 'thirdsBE' | 'sixthsGE' | 'sixthsDB' | 'ds3rds' | 'ds6ths' | 'sixteenths' | 'syncopation' | 'augDim' | 'shells7' | 'drop2' | 'key7' | 'iiVI' | 'susAdd' | 'power' | 'ext' | 'ninthVamp' | 'alt' | 'slash' | 'bassLine' | 'guide' | 'vl7' | 'arpCaged' | 'arpCagedAm' | 'arp7Pos' | 'arp7Changes' | 'targets' | 'targetsMinor' | 'mixPent' | 'approach' | 'phrasing' | 'soulStops' | 'hearPlay' | 'cadences' | 'minorV' | 'minorScales' | 'secDom' | 'borrowed' | 'keyChange' | 'reharm' | 'tritone' | 'analysis' | 'modesParallel' | 'dorian' | 'mixo' | 'lydPhry' | 'vamps' | 'phrygDom' | 'melMinor' | 'symmetric' | 'chordScale' | 'triadPair' }
  | { tool: 'ear' | 'circle' | 'caged' | 'changes' | 'bends' | 'jam' }
  | { example: string }
  | { compose: { style: string; tonic?: string; mode?: string; difficulty?: 'beginner' | 'regular'; chordLayer?: boolean; bars?: number; seed?: number; title?: string } }
)
/** video = the guitar one; uke = for tenor ukulele (GCEA); bari = for baritone (DGBE), else the guitar one (same top 4 strings) */
export interface LessonExtra { video?: LessonVideo; uke?: LessonVideo; bari?: LessonVideo; exercises: LessonEx[] }

const v = (id: string, title: string): LessonVideo => ({ id, title })
const scale = (label: string, root: string, type: string, position = 0): LessonEx => ({ label, spec: { kind: 'scale', root, type, position } })
const arp = (label: string, root: string, type: string, position = 0): LessonEx => ({ label, spec: { kind: 'arpeggio', root, type, position } })
const sb = (label: string, song: string, part: string): LessonEx => ({ label, songbook: { song, part } })

export const LESSON_EXTRAS: Record<string, LessonExtra> = {
  intro: { video: v('ZIcHA2furG0', 'Music Theory (for Guitarists) in 2 Minutes & 15 Minutes'), exercises: [sb('Strum along: Down in the Valley', 'valley', 'words'), scale('G major scale, first shape', 'G', 'major')] },
  rules: { video: v('SnIrmTuSSl0', 'The FIRST Music Theory Lesson Every Guitar Player Needs'), exercises: [sb('Melody: Oh! Susanna', 'susanna', 'melody')] },
  reading: { video: v('pQC3JsbgaTw', 'Learn How To Read TAB in 5 Minutes'), bari: v('gADlway3GVA', 'How to Play All the Notes on a Baritone Ukulele'), uke: v('tk7N8pfhtnA', 'How to Read and Write Ukulele TAB'), exercises: [{ label: 'Open strings, one at a time', drill: 'openstrings' }, sb('Read a melody tab: Clementine', 'clementine', 'melody')] },
  alphabet: { video: v('Ky-55ybil3k', 'The Guitar Notes Of The Musical Alphabet on The Guitar Fretboard'), bari: v('gADlway3GVA', 'How to Play All the Notes on a Baritone Ukulele'), uke: v('7SdV6-IU3Vg', 'The Musical Alphabet and the Ukulele Fretboard'), exercises: [{ label: 'The alphabet along the A string', tab: 'alphabetA' }, { label: 'The alphabet along the low E string', tab: 'alphabetE' }] },
  pitch: { video: v('lJYF_Bm7g_w', 'Memorize Guitar Notes - Octave Shapes'), bari: v('LYjdse9x8Ko', 'Notes on the Baritone Ukulele Fretboard'), uke: v('a2kfrxnf5js', 'The Ukulele Fretboard: Find Notes and Play Chords Anywhere'), exercises: [{ label: 'Octaves: the same note, higher and lower', tab: 'octaves' }] },
  durations: { video: v('zV2zH-ewY-M', 'Guitar Rhythm Theory: Rests, Whole, Half, Quarter and Eighth Notes'), uke: v('K-V4bE8ANzY', 'Counting and Strumming Exercises for Ukulele Rhythm'), exercises: [{ label: 'One note: whole, half, quarter, eighth', tab: 'durations' }] },
  counting: { video: v('SxNh6gKD3aU', 'How To Count Rhythm on Guitar for Beginners'), uke: v('sRiast1M7HY', 'Beginner Strumming: Understanding Quarters and Eighths (Ukulele)'), exercises: [{ label: 'Count it: quarters and eighths', tab: 'counting' }, sb('Melody with counts: Oh! Susanna', 'susanna', 'melody')] },
  singing: { video: v('iGu8WLHnfrQ', 'Ear Training For Guitar Players: Singing Melodies'), exercises: [sb('Play and sing: Michael, Row the Boat Ashore', 'michael', 'melody')] },
  meter: { video: v('iJ1AHjEvtQo', 'Time Signatures Made Easy (Beginner Guitar)'), exercises: [sb('In 3: Down in the Valley (waltz)', 'valley', 'waltz'), sb('In 4: Red River Valley', 'redriver', 'words')] },
  tuplets: { video: v('QKTveq6RMK0', 'Rhythm Workout #4: Triplet Strumming Basics for Guitar'), exercises: [{ label: 'Triplet rolls in A minor pentatonic', spec: { kind: 'sequence', root: 'A', type: 'triplets', position: 0, scale: 'minor pentatonic' } }, sb('Triplets in a tune: Turkey in the Straw', 'turkey', 'melody')] },
  syncopation: { video: v('dy0_MMA1Dfo', 'Syncopated Strums Guitar Lesson with Tom Butwin'), exercises: [sb('Off-beat chops: First Skank', 'firstskank', 'rockers'), sb('Strum D DU UDU: Keep on the Sunny Side', 'sunny', 'words')] },
  'metric-mod': { video: v('oMGHilWtuoE', 'The Simplest Metric Modulation!! (Music Theory Lesson)'), exercises: [sb('Half-time feel: Steppers double chops', 'steppers', 'double')] },
  swing: { video: v('Uue04UD0r84', 'Shuffle and Swing Rhythms - Guitar Lesson 46'), uke: v('7ThisuoXIrQ', 'Ukulele Shuffle Strum: How to Make It Swing'), exercises: [{ label: 'Shuffle riff: play the eighths long-short', tab: 'shuffle' }] },
  dynamics: { video: v('w91N93UX830', 'Fingerstyle Guitar Dynamics: Play Soft, Play Loud, Play Better'), exercises: [sb('Soft and loud: Wayfaring Stranger (Travis)', 'stranger', 'travis')] },
  roadmaps: { video: v('PWZ0wyOnc5A', 'Repeat Signs: Beginning Guitar Lesson'), exercises: [sb('AABB form: Soldier\'s Joy', 'soldier', 'melody')] },
  articulation: { video: v('cHIQ1NxzxFU', 'How to Read Every Symbol in Guitar Tab'), exercises: [{ label: 'Hammer-ons and pull-offs', drill: 'legato' }, { label: 'Slides', drill: 'slides' }, { label: 'Palm muting', drill: 'palmmute' }] },
  ornaments: { video: v('UH6VN7SobTE', 'Lead Effects: Vibrato, Bend, Slide, Hammer-on, Pull-off'), exercises: [{ label: 'Bend trainer', tool: 'bends' }, { label: 'Lick: bend, release, resolve', spec: { kind: 'lick', root: 'A', type: 'bend-release', position: 0 } }] },
  'tempo-words': { video: v('s3bcrk2_Rr4', 'Largo, Andante, Moderato, Allegro, & Presto'), exercises: [sb('Slow then fast: Angeline the Baker', 'angeline', 'melody')] },
  diatonic: { video: v('5MzePySWc6w', 'Fretboard Mapping: The Major Scale Formula'), bari: v('VzwFn2jtOSs', 'Baritone Ukulele Lesson: C Major Scale, Chords in C, Strums'), uke: v('EWby8_JABos', 'Ukulele Major Scales Lesson'), exercises: [scale('G major scale', 'G', 'major'), scale('C major scale', 'C', 'major'), { label: 'G major in 3rds', spec: { kind: 'sequence', root: 'G', type: 'thirds', position: 0, scale: 'major' } }] },
  intervals: { video: v('ACFxPUEoBVc', 'What Are Intervals on Guitar, in 4 Minutes'), uke: v('fab90AjfYzc', 'Intervals: Ukulele Music Theory'), exercises: [{ label: 'Every interval from A', tab: 'intervals' }, arp('A major arpeggio (root, 3rd, 5th)', 'A', 'maj')] },
  keys: { video: v('-Sx_WHHOvKE', 'Using and Understanding Scale Degrees for Bass and Guitar'), bari: v('50CR29AUcZE', 'Baritone Ukulele Chord Building in C Major'), uke: v('LB4TRAFJyEM', 'Ukulele Music Theory Part 2: Keys and Chord Families'), exercises: [scale('D major scale', 'D', 'major'), sb('I, IV and V in G: Will the Circle Be Unbroken', 'circle', 'words')] },
  circle: { video: v('YFe7Jchras0', 'The Circle of Fifths Explained for Guitar'), uke: v('qtSV1dsce5Q', 'Circle of Fifths: Basics for Ukulele Players'), exercises: [{ label: 'Circle of fifths tool', tool: 'circle' }, sb('Neighbours on the circle (C, F, G): Oh! Susanna', 'susanna', 'words')] },
  'pitch-space': { video: v('Or2C1w3HfQA', 'Why Guitar Frets Are Exactly Where They Are: The Physics of Sound'), exercises: [{ label: 'Octaves: the same note, higher and lower', tab: 'octaves' }] },
  'interval-sounds': { video: v('0K8zU6RKLBQ', 'Interval Ear Training for Guitar, Stage 1'), uke: v('fab90AjfYzc', 'Intervals: Ukulele Music Theory'), exercises: [{ label: 'Every interval from A', tab: 'intervals' }, { label: 'Ear training', tool: 'ear' }] },
  'ear-together': { video: v('l1moc6n1sRk', 'Ear training for guitar that actually works (to play what you hear)'), exercises: [{ label: 'Drone ear training', tool: 'ear' }, sb('Find the melody: When the Saints', 'saints', 'melody')] },
  'harmony-intro': { video: v('vlQP1FwQ6ZA', 'Guitar Triads for Beginners: How They Work in Simple English'), bari: v('6I7CtXUff7I', 'Baritone Ukulele Lesson: Chord Theory'), uke: v('49RxcSN6dhE', 'Ukulele: Triad Chords, Basic Chord Theory'), exercises: [arp('C major triad', 'C', 'maj'), arp('A minor triad', 'A', 'min')] },
  triads: { video: v('i22MvZ8GHqM', 'Music Theory for Guitar: Diatonic Triads'), bari: v('50CR29AUcZE', 'Baritone Ukulele Chord Building in C Major'), uke: v('4mfCNjb4Vrw', 'Easy Chord Theory for Ukulele: The Diatonic Chords'), exercises: [arp('G major triad', 'G', 'maj'), arp('E minor triad', 'E', 'min'), sb('The chords of a key: Red River Valley', 'redriver', 'words')] },
  sevenths: { video: v('Fqc2AySOcKQ', 'Seventh Chords on Guitar'), bari: v('AUPn7bIjj_w', 'A Guide to Playing 7th Chords on the Baritone Ukulele'), uke: v('Q2kkKI7wX_g', 'The 5 Types of Seventh Chords for Ukulele'), exercises: [arp('G7 (dominant 7th)', 'G', 'dom7'), arp('Cmaj7', 'C', 'maj7'), arp('Am7', 'A', 'm7')] },
  'pop-chords': { video: v('Qftt4IyV9V8', 'Finally Understanding sus2, sus4, 9, add9, 6 & 13 Chords'), exercises: [{ label: 'Try them in Jam', tool: 'jam' }, arp('Fmaj7', 'F', 'maj7')] },
  'jazz-chords': { video: v('AjnrjSavuVc', 'Understanding the II-V-I Progression: Introduction to Jazz Guitar'), exercises: [arp('ii: Dm7', 'D', 'm7'), arp('V: G7', 'G', 'dom7'), arp('I: Cmaj7', 'C', 'maj7')] },
  slash: { video: v('_HaEzRNmI9I', 'Slash Chords - What They Are And How To Use Them In Your Guitar Playing'), exercises: [sb('Bass runs between chords: Will the Circle', 'circle', 'boom')] },
  'scales-def': { video: v('sWU-YCz6Q4E', 'Guitar Scales for Beginners (Music Theory)'), uke: v('i3CCbQuV42Y', 'One Major Scale Pattern to Play Ukulele Melodies'), exercises: [scale('C major', 'C', 'major'), scale('A natural minor', 'A', 'aeolian')] },
  principal: { video: v('V9HxLG544ZA', 'How to Find the Relative Minor of Any Major Key on Guitar'), exercises: [scale('G major', 'G', 'major'), scale('E natural minor (same notes)', 'E', 'aeolian')] },
  modes: { video: v('oF9TYm0Ck9U', 'Guitar Lesson: A Guide to the Seven Modes of the Major Scale'), uke: v('kkyUEUKVflw', 'Ukulele Scales and Modes'), exercises: [scale('A Dorian', 'A', 'dorian'), scale('G Mixolydian', 'G', 'mixolydian'), sb('Mixolydian tune: Old Joe Clark', 'joeclark', 'melody')] },
  pentatonic: { video: v('FONKenvjCN4', 'Guitar Scales Explained: MAJOR vs MINOR PENTATONIC vs BLUES'), bari: v('lzbkxgWeCWM', 'Baritone for Beginners: The Pentatonic Scale'), uke: v('6ehtXuK9dY8', 'Solo to Any Song with One Scale: Pentatonic Scale on Ukulele'), exercises: [scale('A minor pentatonic, box 1', 'A', 'minor pentatonic'), scale('A blues scale', 'A', 'minor blues'), scale('G major pentatonic', 'G', 'major pentatonic')] },
  'harmonic-modes': { video: v('h-vidjPJZg0', '3-Minute Theory #39: Harmonic Minor Scale'), exercises: [scale('A harmonic minor', 'A', 'harmonic minor'), arp('E7: the V chord it makes', 'E', 'dom7')] },
  'melodic-modes': { video: v('Ekml3enKF-E', '3-Minute Theory #41: Melodic Minor Scale'), exercises: [scale('Compare: A harmonic minor', 'A', 'harmonic minor'), scale('Compare: A Dorian', 'A', 'dorian')] },
  symmetric: { video: v('pgs8ySdPWi8', 'How to Use the Half-Whole Diminished Scale in the Blues (Guitar)'), exercises: [arp('Diminished 7th arpeggio', 'B', 'dim7')] },
  world: { video: v('SlM-xEAiAJc', 'Exotic Scales Guitar Lesson - Spanish Egyptian Scales Phrygian Dominant Harmonic Minor'), exercises: [scale('A harmonic minor (start on E for the Spanish sound)', 'A', 'harmonic minor')] },
  'using-scales': { video: v('CsoB2o8PHfI', 'Chord Scale Relationships: What\'s the Best Scale to Play With Each Chord?'), exercises: [sb('Lead over Am, Dm, Em: Roots Melody', 'roots', 'melody'), { label: 'Solo over a Jam progression', tool: 'jam' }] },
  'compose-layers': { video: v('b-iww0ayTuQ', 'Solo Guitar Arranging: Adding a Bass Line'), exercises: [sb('The bass layer: Rockers Riddim', 'rockers', 'melody'), sb('The rhythm layer: First Skank', 'firstskank', 'chops')] },
  'compose-how': { video: v('RG9yFzVvwXE', 'How to write your first song on guitar - Songwriting for beginners'), exercises: [{ label: 'Make a progression in Jam', tool: 'jam' }] },
  nht: { video: v('InuaRCIN-h0', 'Blues Soloing for Beginners: Passing Tones'), exercises: [{ label: 'Lick: blue-note walk', spec: { kind: 'lick', root: 'A', type: 'blue-note', position: 0 } }, sb('Passing notes in a fiddle tune: Soldier\'s Joy', 'soldier', 'melody')] },
  inversions: { video: v('dV9Q5F6HX-8', 'What Are Chord Inversions? • Guitar Theory'), uke: v('TV2SPxWhJvQ', 'Ukulele Chord Inversions: Am, C, F and G'), exercises: [arp('C major triad up the neck', 'C', 'maj', -1), sb('Bass walks: Will the Circle', 'circle', 'boom')] },
  roman: { video: v('eOZnf-_9Rjk', 'How 1-4-5 Progressions Unlock Music Theory for Guitar'), bari: v('CqdoZagAi7w', 'Baritone Ukulele Play-Along: I IV V Progressions'), uke: v('-wHdkvW40BA', 'I IV V: Common Chord Progressions for Ukulele Players'), exercises: [sb('I–IV–V: Oh! Susanna', 'susanna', 'words'), sb('I–IV–V–IV: Sunshine Skank', 'sunshine', 'chops')] },
  secondary: { video: v('FdyOMwXxJYU', 'What Are Secondary Dominants & How to Use Them - Guitar Lesson'), exercises: [sb('G7 leading to C: Red River Valley', 'redriver', 'words'), sb('E7 leading to A: Soldier\'s Joy', 'soldier', 'boom')] },
  interchange: { video: v('MoCxq-Ttuz8', 'Modal Interchange: Guitar Lesson, Part 1'), exercises: [{ label: 'Add "spice" chords in Jam', tool: 'jam' }] },
  beyond: { video: v('RzTMvpUExh8', 'Jazz Guitar: Negative Harmony Is Simple'), exercises: [{ label: 'Try IV–I endings in Jam', tool: 'jam' }] },
  harmonize: { video: v('PBIwFvmR5DA', 'How to Harmonize Melodies on Guitar with Chords 1, 4, 5'), exercises: [sb('Melody and chords: Clementine', 'clementine', 'melody'), sb('Now strum it: Clementine', 'clementine', 'words')] },
  cadences: { video: v('EknaUvmYB4k', 'Musical Cadences: Explained!'), uke: v('sPzcNdWk9js', 'Ukulele Music Theory Part 4: Intervals, Cadences and Key Recognition'), exercises: [sb('V to I at every line end: Will the Circle', 'circle', 'words')] },
  caged: { video: v('93RDnOs7QHM', 'CAGED System Explained (1 of 4) • Converting Open Chords to Moveable Chords'), bari: v('7Bv_ZYdCb_0', 'How to Play Chords on Baritone Ukulele with the CAGED System'), uke: v('D-3xTtnyUME', 'Introduction to the CAGED System on Ukulele'), exercises: [{ label: 'CAGED explorer', tool: 'caged' }, arp('G major in all five shapes', 'G', 'maj', -1)] },
  'fretboard-plan': { video: v('LxfME_pBOgA', 'How to Identify ANY Note on the Guitar Fretboard (Simple System for Beginners & Beyond)'), bari: v('LYjdse9x8Ko', 'Notes on the Baritone Ukulele Fretboard'), uke: v('xw2ODwnNcc0', 'Memorize the Ukulele Fretboard'), exercises: [{ label: 'Natural notes on the low E string', tab: 'alphabetE' }, { label: 'Natural notes on the A string', tab: 'alphabetA' }, { label: 'Octave shapes', tab: 'octaves' }] },
  'practice-how': { video: v('rMrlCm8uLws', 'Deliberate Practice Will Supercharge Your Guitar Progress'), exercises: [{ label: 'The spider warm-up', spec: { kind: 'warmup', root: 'A', type: 'spider', position: 0 } }, { label: 'One-minute chord changes', tool: 'changes' }] },
  technique: { video: v('LO24XNc39bk', 'Every Guitar Tab Symbol Explained (with Demos!)'), exercises: [{ label: 'Hammer-ons and pull-offs', drill: 'legato' }, { label: 'Alternate picking', drill: 'alternate' }] },
  'uke-notes': { video: v('_M7PTTnU22Q', 'Baritone Ukulele vs Guitar: Same Chords, Same Tuning (Explained)'), exercises: [sb('Strum along: Down in the Valley', 'valley', 'words')] },
}

/** The lesson's video for this instrument: a ukulele teacher on tenor uke, a baritone one on baritone where there's a good one. */
export function lessonVideo(id: string, inst: 'guitar' | 'tenor' | 'baritone'): LessonVideo | undefined {
  const x = LESSON_EXTRAS[id]
  if (!x) return undefined
  if (inst === 'tenor') return x.uke ?? x.video
  if (inst === 'baritone') return x.bari ?? x.video
  return x.video
}

export const videoUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`
export const videoThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`

// ---- small tabs for the lessons ----
/** Notes (MIDI) on one string where they fit, otherwise wherever the fingering puts them. */
function line(title: string, tuning: number[], midis: (number | null)[], durs: number[] | number, bpm: number, string?: number, perBar = 4): Song {
  const placed = fingerMelody(midis, tuning)
  const steps = midis.map((m, i) => {
    const dur = Array.isArray(durs) ? durs[i % durs.length] : durs
    if (m === null) return { notes: [], dur }
    const f = string !== undefined ? m - tuning[string] : -1
    const p = string !== undefined && f >= 0 && f <= 15 ? { string, fret: f } : placed[i]
    return { notes: p ? [{ string: p.string, fret: p.fret, midi: tuning[p.string] + p.fret }] : [], dur }
  })
  const bars: SongBar[] = []
  let cur: SongBar = { steps: [] }, used = 0
  for (const s of steps) {
    cur.steps.push(s)
    used += s.dur
    if (used >= perBar - 1e-6) { bars.push(cur); cur = { steps: [] }; used = 0 }
  }
  if (cur.steps.length) bars.push(cur)
  return { title, tempo: bpm, tracks: [{ name: title, tuning, capo: 0, bars, program: 25 }] }
}

const NATURAL = [0, 2, 4, 5, 7, 9, 11]

type Pos = { s: number; f: number }
/** A tab from exact places (a step can be one note, notes played together, or a rest). */
function posLine(title: string, tuning: number[], steps: (Pos | Pos[] | null)[], dur: number, bpm: number, perBar = 4): Song {
  const bars: SongBar[] = []
  let cur: SongBar = { steps: [] }, used = 0
  for (const st of steps) {
    const ps = st === null ? [] : Array.isArray(st) ? st : [st]
    cur.steps.push({ dur, notes: ps.map(p => ({ string: p.s, fret: p.f, midi: tuning[p.s] + p.f })) })
    used += dur
    if (used >= perBar - 1e-6) { bars.push(cur); cur = { steps: [] }; used = 0 }
  }
  if (cur.steps.length) bars.push(cur)
  return { title, tempo: bpm, tracks: [{ name: title, tuning, capo: 0, bars, program: 25 }] }
}
/** Octave shapes this tuning has: from string s to a higher-sounding string t, the fret moves by `move` (12 − the gap). */
export function octaveShapes(tuning: number[]): { s: number; t: number; move: number }[] {
  const out: { s: number; t: number; move: number }[] = []
  for (let s = 0; s < tuning.length; s++) for (let t = 0; t < tuning.length; t++) {
    if (t === s) continue
    const move = 12 - (tuning[t] - tuning[s])
    if (move >= -4 && move <= 5) out.push({ s, t, move })
  }
  return out
}
/** Where the note at (s, f) sounds an octave higher, frets 0–15 (12 frets up on the same string included). */
export function octaveAbove(tuning: number[], s: number, f: number): Pos[] {
  const m = tuning[s] + f + 12
  return tuning.map((o, t) => ({ s: t, f: m - o })).filter(p => p.f >= 0 && p.f <= 15)
}

/** The lesson tab: built for this instrument's tuning. */
export function lessonTab(id: string, tuning: number[]): Song {
  const low = 0
  const aStr = tuning.length >= 6 ? 1 : 0
  const naturals = (from: number, n: number) => { const out: number[] = []; for (let m = from; out.length < n; m++) if (NATURAL.includes(m % 12)) out.push(m); return out }
  if (id === 'alphabetA' || id === 'alphabetE') {
    const s = id === 'alphabetA' ? aStr : low
    const up = naturals(tuning[s], 8)
    return line(`The musical alphabet on the ${id === 'alphabetA' ? (tuning.length >= 6 ? 'A' : 'lowest') : (tuning.length >= 6 ? 'low E' : 'lowest')} string`, tuning, [...up, ...up.slice(0, -1).reverse()], 1, 66, s)
  }
  if (id === 'octaves') {
    // the same note in every octave the instrument has, up and back down; then the next note name
    const lo = Math.min(...tuning), hi = Math.max(...tuning) + 12
    const seq: number[] = []
    for (const pcv of [lo % 12, (lo + 2) % 12]) {
      const ms: number[] = []
      for (let m = lo; m <= hi; m++) if (m % 12 === pcv) ms.push(m)
      seq.push(...ms, ...ms.slice(0, -1).reverse())
    }
    return line('Octaves: the same note, higher and lower', tuning, seq, 1, 70)
  }
  if (id === 'octaveWalk') {
    // one note on every string, low to high and back (the same pitch class wherever it first appears, frets 0–11)
    const pcv = (Math.min(...tuning) + 5) % 12
    const order = tuning.map((_, i) => i).sort((a, b) => tuning[a] - tuning[b])
    const up = order.map(s2 => ({ s: s2, f: ((pcv - tuning[s2]) % 12 + 12) % 12 }))
    return posLine('One note on every string, up and back', tuning, [...up, ...up.slice(0, -1).reverse(), null], 1, 60)
  }
  if (id === 'octaveDyads' || id === 'octaveCross') {
    // octave pairs played together, walking up the natural notes. Dyads: from the lowest strings (two strings up, two
    // frets up on guitar); Cross: the pairs that cross the B string (three frets up on guitar)
    const shapes = octaveShapes(tuning).filter(x => x.move >= 0)
    const cross = shapes.filter(x => x.move === 3 && x.t - x.s === 2)
    const plain = shapes.filter(x => x.move === 2 && x.t - x.s === 2)
    const use = (id === 'octaveCross' ? (cross.length ? cross : shapes) : (plain.length ? plain : shapes))
    const pick = use.length ? use.reduce((a, b) => (tuning[b.s] < tuning[a.s] ? b : a)) : null
    if (!pick) {
      // no two-string octave on this tuning: 12 frets up the same string
      const s2 = 0
      const steps = [0, 2, 3].flatMap(f => [{ s: s2, f }, { s: s2, f: f + 12 }])
      return posLine('Octaves: 12 frets up', tuning, steps, 1, 66)
    }
    const steps: (Pos | Pos[] | null)[] = []
    for (let f = 0; f <= 12 - pick.move && steps.length < 9; f++) {
      if (!NATURAL.includes((tuning[pick.s] + f) % 12) || f + pick.move < 0) continue
      steps.push([{ s: pick.s, f }, { s: pick.t, f: f + pick.move }])
    }
    return posLine(id === 'octaveCross' ? 'Octave pairs across the B string' : 'Octave pairs up the neck', tuning, [...steps, ...steps.slice(0, -1).reverse(), null], 1, 66)
  }
  if (id === 'durations') {
    const m = tuning[Math.min(2, tuning.length - 1)] + 2
    return line('Whole, half, quarter, eighth', tuning, [m, m, m, m, m, m, m, m, m, m, m, m, m, m, m], [4, 2, 2, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 72)
  }
  if (id === 'counting') {
    const base = tuning[Math.min(3, tuning.length - 1)]
    const ms = [base, base, base + 2, base + 2, base + 4, base + 4, base + 2, null, base, base + 2, base + 4, base + 2, base, null, base, null]
    return line('Count out loud: 1 2 3 4, 1 & 2 &', tuning, ms, [1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 1, 1], 72)
  }
  if (id === 'shuffle') {
    // a boogie shuffle on the two lowest strings: root + 5th, root + 6th, four times a bar; then the same a string up
    const pair = (r: number, base: number) => {
      const d = tuning[r + 1] - tuning[r]
      return [[{ string: r, fret: base }, { string: r + 1, fret: base + 7 - d }], [{ string: r, fret: base }, { string: r + 1, fret: base + 9 - d }]]
    }
    let r0 = 0
    while (r0 + 1 < tuning.length && !(tuning[r0 + 1] > tuning[r0] && tuning[r0 + 1] - tuning[r0] <= 7)) r0++
    const i = pair(r0, 0)
    // the IV chord: the same shape with its root a 4th up, on whichever pair of strings keeps it closest and in reach
    // (an open root, or fretted with the 6th at most four frets above the root)
    const want = tuning[r0] + 5
    let best: { r: number; b: number; cost: number } | null = null
    for (let r = 0; r + 1 < tuning.length; r++) {
      const d = tuning[r + 1] - tuning[r]
      if (d < 4 || d > 7) continue
      const b = (((want - tuning[r]) % 12) + 12) % 12
      if (b > 9 || (b > 0 && 9 - d > 4)) continue
      const cost = Math.abs(tuning[r] + b - want) * 10 + b
      if (!best || cost < best.cost) best = { r, b, cost }
    }
    const iv = best ? pair(best.r, best.b) : i
    const bar = (shape: { string: number; fret: number }[][]): SongBar => ({
      steps: [0, 0, 1, 1, 0, 0, 1, 1].map(k => ({ dur: 0.5, notes: shape[k].map(n => ({ ...n, midi: tuning[n.string] + n.fret })) })),
    })
    const bars = [i, i, i, i, iv, iv, i, i].map(bar)
    return { title: 'Shuffle riff (play the eighths long-short)', tempo: 84, tracks: [{ name: 'Shuffle', tuning, capo: 0, bars, program: 25 }] }
  }
  if (id === 'keyTriads' || id === 'keyTriadsEmb') return keyTriadTab(id === 'keyTriadsEmb', tuning)
  // the CAGED lesson (Level 4): one chord in every shape, a key in one zone or all of them, the free-finger hammer-ons
  if (id === 'cagedC') return cagedChordTab(0, false, tuning)
  if (id === 'cagedG') return cagedChordTab(7, false, tuning)
  if (id === 'cagedAm') return cagedChordTab(9, true, tuning)
  if (id === 'cagedZone') return cagedZoneTab(0, tuning, [0])
  if (id === 'cagedZoneE') return cagedZoneTab(0, tuning, [2])
  if (id === 'cagedZones') return cagedZoneTab(0, tuning, 'all')
  if (id === 'cagedEmb') return cagedEmbTab(0, tuning)
  if (id === 'caged4thsE') return cagedOneShapeTab('E', tuning)
  if (id === 'caged4thsA') return cagedOneShapeTab('A', tuning)
  if (id === 'cagedZoneMinor') return cagedMinorZoneTab(9, tuning)
  // Level 4 lesson 2: the five pentatonic boxes
  if (id === 'pentBoxChord') return boxWithChordTab(tuning, 9, true)
  if (id === 'pentBoxChordMaj') return boxWithChordTab(tuning, 0, false)
  if (id === 'pentLink') return boxLinkTab(tuning, 9, true)
  if (id === 'pentDiag') return pentDiagonalTab(tuning, 9, true)
  if (id === 'pentLickBoxes') return pentLickBoxesTab(tuning, 9)
  if (id === 'pentTargets') return pentTargetsTab(tuning, 0)
  if (id === 'pentTargets3') return { ...pentTargetsTab(tuning, 2), title: 'Am F C G: land on each chord in box 3' }
  // Level 4 lesson 3: triads on the top three strings
  if (id === 'triInvC') return triadInversionsTab(tuning, 0, false)
  if (id === 'triInvAm') return triadInversionsTab(tuning, 9, true)
  if (id === 'triInvF') return triadInversionsTab(tuning, 5, false)
  if (id === 'triLead') return triadLeadTab(tuning)
  if (id === 'triLeadMinor') return triadLeadTab(tuning, 0, [[9, true], [5, false], [0, false], [7, false], [9, true]], 'C: vi – IV – I – V – vi on the top strings, moving as little as possible')
  if (id === 'triKey') return triadKeyTab(tuning, 0)
  if (id === 'triEmb') return triadEmbTab(tuning, 0)
  // Level 4 lessons 4–8: the major scale in five positions, triads on every string set, 3rds and 6ths, sixteenths
  if (id === 'majPos') return majorPositionsTab(tuning, 0)
  if (id === 'majPosG') return majorPositionsTab(tuning, 7)
  if (id === 'majArpScale') return majorArpScaleTab(tuning, 0)
  if (id === 'majLink') return majorLinkTab(tuning, 0)
  if (id === 'setInvDGB') return setInversionsTab(tuning, 1, 0, false)
  if (id === 'setInvDGBm') return setInversionsTab(tuning, 1, 9, true)
  if (id === 'setInvADG') return setInversionsTab(tuning, 2, 0, false)
  if (id === 'setInvEAD') return setInversionsTab(tuning, 3, 0, false)
  if (id === 'setsWalk') return setsWalkTab(tuning, 0, false, 5)
  if (id === 'setLead') return setLeadTab(tuning, 1, 0)
  if (id === 'spread') return spreadTab(tuning, 0)
  if (id === 'thirdsGB') return pairsTab(tuning, 0, 'GB', 2)
  if (id === 'thirdsBE') return pairsTab(tuning, 7, 'BE', 2)
  if (id === 'sixthsGE') return pairsTab(tuning, 0, 'GE', 5)
  if (id === 'sixthsDB') return pairsTab(tuning, 7, 'DB', 5)
  if (id === 'ds3rds') return dsOverChordsTab(tuning, 0, 2)
  if (id === 'ds6ths') return dsOverChordsTab(tuning, 7, 5)
  if (id === 'sixteenths') return sixteenthsTab(tuning, 4)
  if (id === 'syncopation') return syncopationTab(tuning, 7)
  // Level 5: chords in depth
  if (id === 'augDim') return augDimTab(tuning)
  if (id === 'shells7') return sevenShellsTab(tuning)
  if (id === 'drop2') return drop2Tab(tuning)
  if (id === 'key7') return key7Tab(tuning)
  if (id === 'iiVI') return twoFiveOneTab(tuning)
  if (id === 'susAdd') return susAddTab(tuning)
  if (id === 'power') return powerTab(tuning)
  if (id === 'ext') return extTab(tuning)
  if (id === 'ninthVamp') return ninthVampTab(tuning)
  if (id === 'alt') return altTab(tuning)
  if (id === 'slash') return slashTab(tuning)
  if (id === 'bassLine') return bassLineTab(tuning)
  if (id === 'guide') return guideTonesTab(tuning)
  if (id === 'vl7') return voiceLead7Tab(tuning)
  if (id === 'arpCaged') return cagedArpTab(tuning, 0, false)
  if (id === 'arpCagedAm') return cagedArpTab(tuning, 9, true)
  if (id === 'arp7Pos') return arp7PositionTab(tuning, 0)
  if (id === 'arp7Changes') return arp7ChangesTab(tuning, 0)
  if (id === 'targets') return targetsTab(tuning)
  if (id === 'targetsMinor') return targetsMinorTab(tuning)
  if (id === 'mixPent') return mixPentTab(tuning)
  if (id === 'approach') return approachTab(tuning)
  if (id === 'phrasing') return phrasingTab(tuning)
  if (id === 'soulStops') return soulStopsTab(tuning)
  if (id === 'hearPlay') return hearPlayTab(tuning)
  if (id === 'cadences') return cadencesTab(tuning)
  if (id === 'minorV') return minorVTab(tuning)
  if (id === 'minorScales') return minorScalesTab(tuning)
  if (id === 'secDom') return secDomTab(tuning)
  if (id === 'borrowed') return borrowedTab(tuning)
  if (id === 'keyChange') return keyChangeTab(tuning)
  if (id === 'reharm') return reharmTab(tuning)
  if (id === 'tritone') return tritoneTab(tuning)
  if (id === 'analysis') return analysisTab(tuning)
  if (id === 'modesParallel') return modesParallelTab(tuning)
  if (id === 'dorian') return dorianTab(tuning)
  if (id === 'mixo') return mixoTab(tuning)
  if (id === 'lydPhry') return lydPhryTab(tuning)
  if (id === 'vamps') return vampsTab(tuning)
  if (id === 'phrygDom') return phrygDomTab(tuning)
  if (id === 'melMinor') return melMinorTab(tuning)
  if (id === 'symmetric') return symmetricTab(tuning)
  if (id === 'chordScale') return chordScaleTab(tuning)
  if (id === 'triadPair') return triadPairTab(tuning)
  // intervals: A up to each interval and back, an octave of steps
  let a = Math.min(...tuning)
  while (a % 12 !== 9) a++
  const ms: (number | null)[] = []
  for (let i = 1; i <= 12; i++) ms.push(a, a + i)
  return line('Intervals from A: minor 2nd to octave', tuning, ms, 1, 66)
}

// ---- the whole key in one 5-fret window (Daniel Seriff's triad system: C major on the D, G and B strings, frets 5–9) ----
const KEY_C = [0, 2, 4, 5, 7, 9, 11]
const TRIAD_NAMES = ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°']
/** Voice-led triads of C major on three neighbouring middle strings: each chord the closest shape to the one before,
 *  kept inside a 5-fret window where it can be (on guitar this gives xx555x xx776x xx998x xx756x xx978x xx755x xx976x). */
export function keyTriadShapes(tuning: number[]): { name: string; deg: number; frets: number[]; strings: number[] }[] {
  const strings = tuning.length >= 6 ? [2, 3, 4] : tuning.length >= 4 ? [1, 2, 3] : [0, 1, 2].filter(i => i < tuning.length)
  const tones = (d: number) => [0, 2, 4].map(k => KEY_C[(d + k) % 7])
  const voicings = (d: number) => {
    const want = tones(d), out: number[][] = []
    const opts = strings.map(st => Array.from({ length: 13 }, (_, f) => f).filter(f => want.includes((tuning[st] + f) % 12)))
    for (const a of opts[0]) for (const b of opts[1] ?? [0]) for (const c of opts[2] ?? [0]) {
      const fs = [a, b, c].slice(0, strings.length)
      const pcs = new Set(fs.map((f, i) => (tuning[strings[i]] + f) % 12))
      if (pcs.size === Math.min(3, strings.length) && Math.max(...fs) - Math.min(...fs) <= 4) out.push(fs)
    }
    return out
  }
  // the window: the highest start (≤ 5) where the I chord fits entirely
  let w = 5
  while (w > 0 && !voicings(0).some(v => v.every(f => f >= w && f <= w + 4))) w--
  const pen = (v: number[]) => v.reduce((a, f) => a + (f < w ? w - f : f > w + 4 ? f - w - 4 : 0) * 3, 0)
  const first = voicings(0).filter(v => v.every(f => f >= w && f <= w + 4)).sort((x, y) => Math.max(...x) - Math.max(...y))[0] ?? voicings(0)[0]
  const out = [{ name: TRIAD_NAMES[0], deg: 0, frets: first, strings }]
  for (let d = 1; d < 7; d++) {
    const prev = out[out.length - 1].frets
    const best = voicings(d).map(v => ({ v, cost: v.reduce((a, f, i) => a + Math.abs(f - prev[i]), 0) + pen(v) })).sort((x, y) => x.cost - y.cost)[0]
    out.push({ name: TRIAD_NAMES[d], deg: d, frets: best ? best.v : prev, strings })
  }
  return out
}
function keyTriadTab(emb: boolean, tuning: number[]): Song {
  const shapes = keyTriadShapes(tuning)
  const note = (st: number, f: number) => ({ string: st, fret: f, midi: tuning[st] + f })
  const chord = (i: number) => shapes[i].strings.map((st, k) => note(st, shapes[i].frets[k]))
  const bars: SongBar[] = []
  if (!emb) {
    // up the key and back, two beats a chord, then home
    const order = [0, 1, 2, 3, 4, 5, 6, 0, 6, 5, 4, 3, 2, 1, 0, 0]
    for (let b = 0; b < order.length; b += 2) bars.push({ steps: order.slice(b, b + 2).map(i => ({ dur: 2, notes: chord(i), chord: shapes[i].name })) })
    return { title: 'The key of C in one 5-fret window', tempo: 72, tracks: [{ name: 'Triads', tuning, capo: 0, bars, program: 25 }] }
  }
  // I – vi – IV – V with embellishments: the chord, then the scale note above its top note (a hammer-on), back down,
  // then the scale note above its middle note, twice round
  const top = (i: number) => {
    const sh = shapes[i], k = sh.strings.length - 1, st = sh.strings[k], f = sh.frets[k]
    const m = tuning[st] + f
    let up = 1
    while (!KEY_C.includes((m + up) % 12)) up++
    return { st, f, up }
  }
  const mid = (i: number) => {
    const sh = shapes[i], k = Math.max(0, sh.strings.length - 2), st = sh.strings[k], f = sh.frets[k]
    let up = 1
    while (!KEY_C.includes((tuning[st] + f + up) % 12)) up++
    return { st, f, up }
  }
  for (const i of [0, 5, 3, 4, 0, 5, 3, 4]) {
    const c = chord(i), t = top(i), m = mid(i)
    const withTop = c.map(n => (n.string === t.st ? note(t.st, t.f + t.up) : n))
    bars.push({ steps: [
      { dur: 1, notes: c, chord: shapes[i].name },
      { dur: 0.5, notes: [note(t.st, t.f)] },
      { dur: 0.5, notes: [note(t.st, t.f + t.up)] },
      { dur: 1, notes: withTop },
      { dur: 0.5, notes: [note(m.st, m.f + m.up)] },
      { dur: 0.5, notes: [note(m.st, m.f)] },
    ] })
  }
  return { title: 'I – vi – IV – V with embellishments (the note above)', tempo: 76, tracks: [{ name: 'Triads', tuning, capo: 0, bars, program: 25 }] }
}
