// Learn: today's goal and streak, the away-from-guitar switch, today's plan, quests, the practice course,
// the path to mastery, and the tools (ear training, theory, CAGED, circle of fifths, chord changes, rhythm).
import { openRecipe } from '../course/beatRecipes'
import { transposeSong } from '../tabs/transpose'
import { Win, WinArea } from '../components/Win'
import { ChromeBar } from '../components/ChromeBar'
import { Ico } from '../components/Icon'
import { ZeroToHero } from './ZeroToHero'
import { CoursesHub } from './CoursesHub'
import { PHASES as Z2H_PHASES, PATHS as Z2H_PATHS, z2h } from './zeroHero'
import { launch as launchTarget } from '../search/launch'
import { MyRecordings } from './MyRecordings'
import { LICK_STYLES } from '../licks/styles'
import { MySessions } from '../sessions/MySessions'
import { CoachToday } from '../coach/CoachToday'
import { ArtThumb } from '../components/Art'
import { useEffect, useRef, useState } from 'react'
import { IconGear } from '../components/Icons'
import { ExercisesPage } from '../exercises/ExercisesPage'
import { SubTabs, useSubTab } from '../components/SubTabs'
import { countUse } from '../usage'
import { playAction, openFlowCoach, openGear, openStrumGrid } from '../nav'
import { PsyArt, PsyDog, PsyPic } from '../components/PsyArt'
import type { DogId } from '../art/samurai'
import { useInstrument } from '../instrument'
import { buildExercise, ESSENTIALS } from '../tabs/exercises'
import { exerciseCatalog } from '../exercises/catalog'
import { VideoLessons } from '../lessons/VideoLessons'
import { lessonsAvailable } from '../lessons/folders'
import { getSong, refreshBuiltIn, type SongDoc, saveSong } from '../tabs/library'
import { loadSongbookDoc } from '../tabs/songbookDocs'
import { profile, profileSkipped, skipProfile } from './profile'
import { ProfileForm } from '../components/ProfileForm'
import { BendTrainer } from './BendTrainer'
import { FretboardGameView } from './FretboardGameView'
import { TargetNotes } from './TargetNotes'
import { CallResponse } from './CallResponse'
import { EarPath } from './EarPath'
import { BeatEar } from './BeatEarGames'
import type { BeatGame } from './beatEar'
import { FillsWorkshop } from '../fills/FillsWorkshop'
import { TechniqueList, TechniqueView } from './TechniqueLessons'
import { TECHNIQUES, drillSong, techniquesDone, type Technique } from './techniques'
import { lessonTab, type LessonEx } from './lessonExtras'
import { exampleDoc } from '../tabs/examples'
import type { Song } from '../tabs/model'
import { useBack } from '../back'
import { stopAllSounds } from '../audio/stopAll'
import { go as goTab, openInPlay, openSongs, openJam, setSubPage, onLearnGo, takeLearnGo, openExercise as showExercise } from '../nav'
import { allLogs, dailyGoalMin, dayCounts, dayKey, isAway, setAway, stars, streak, todayLog, useProgress, COUNTS_AFTER_SEC } from './progress'
import { freezes, levelInfo, questProgress, todaysQuests } from './game'
import { course, findQuiz } from './quiz'
import { currentStage, masteryPath, type Go } from './path'
import { todaysPlan, nextQuiz } from './plan'
import { QuizRunner } from './QuizRunner'
import { EarTrainer } from './EarTrainer'
import { CagedExplorer } from './CagedExplorer'
import { LessonList, LessonView, lessonsRead } from './LessonReader'
import { ChordChanges, CircleTool, RhythmTrainer } from './Tools'
import { ProgressView } from './ProgressView'
import { GuideScreen } from './GuideScreen'
import { LickLibrary } from './LickLibrary'
import { LickChainer } from '../components/LickChainer'
import { JumpBackIn } from '../components/JumpBackIn'
import { LESSONS, REPLACED, lessonsFor } from './lessons'
import { courseLesson } from '../course'
import { DeepLessonView } from '../course/DeepLessonView'
import { compose } from '../compose'
import { BooksPage } from '../books/BooksPage'
import { useBooks } from '../books/useBooks'
import { lastBackup } from '../backup'
import { ago } from '../components/BackupPanel'

type Route =
  | { k: 'home' } | { k: 'quiz'; id: string } | { k: 'lesson'; id: string } | { k: 'deep'; id: string } | { k: 'books'; id?: string; page?: number; q?: string } | { k: 'lessons' } | { k: 'ear' } | { k: 'caged' }
  | { k: 'changes' } | { k: 'rhythm' } | { k: 'circle' } | { k: 'progress' } | { k: 'settings'; n?: number } | { k: 'guide'; sec?: string }
  | { k: 'techniques' } | { k: 'technique'; id: string } | { k: 'bends' } | { k: 'targets' } | { k: 'cr' } | { k: 'earpath' } | { k: 'beatear'; game?: BeatGame } | { k: 'fills' } | { k: 'licks'; sel?: string } | { k: 'videos' } | { k: 'recordings' } | { k: 'chainer' } | { k: 'fretgame' }

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** The daily goal as a guitar pick that fills up, then turns into a check. */
function PickRing({ value, goal }: { value: number; goal: number }) {
  const p = Math.min(1, value / goal)
  const done = p >= 1
  const path = 'M50 104 C38 92 6 62 6 34 C6 13 27 5 50 5 C73 5 94 13 94 34 C94 62 62 92 50 104 Z'
  return (
    <div className={`pick-ring${done ? ' done' : ''}`} role="img" aria-label={done ? `Daily goal done: ${value} minutes` : `${value} of ${goal} minutes today`}>
      <svg viewBox="0 0 100 110">
        <path d={path} className="pick-track" />
        <path d={path} className="pick-fill" pathLength={100} strokeDasharray={`${p * 100} 100`} />
        {done && <path d="M31 52 L45 66 L71 38" className="pick-check" />}
      </svg>
      {!done && (
        <span className="pick-num">
          <b>{value}</b>
          <span>of {goal} min</span>
        </span>
      )}
    </div>
  )
}

function Stars({ n }: { n: number }) {
  return <span className="stars" aria-label={`${n} of 3 stars`}>{[1, 2, 3].map(i => <i key={i} className={i <= n ? 'on' : ''}>★</i>)}</span>
}

export function LearnScreen() {
  useProgress()
  const inst = useInstrument()
  const books = useBooks()
  const [stack, setStack] = useState<Route[]>(() => {
    // the welcome's "Show me around" opens the guide
    let guide = false
    try { guide = sessionStorage.getItem('kg:openGuide') === '1'; sessionStorage.removeItem('kg:openGuide') } catch { /* storage unavailable */ }
    return guide ? [{ k: 'home' }, { k: 'guide' }] : [{ k: 'home' }]
  })
  const [openUnit, setOpenUnit] = useState<string | null>(null)
  const [page, setPage] = useSubTab('learn', ['today', 'course', 'explore', 'exercises'] as const)
  const [hubTab, setHubTab] = useState<'plan' | 'z2h' | 'sessions' | 'browse'>('plan')
  const [z2hPhase, setZ2hPhase] = useState<number | undefined>(undefined)
  const [allStages, setAllStages] = useState(false)
  const [awayNote, setAwayNote] = useState('')
  const [, setTick] = useState(0)
  useEffect(() => {
    const f = () => setTick(t => t + 1)
    window.addEventListener('kg:profile', f)
    return () => window.removeEventListener('kg:profile', f)
  }, [])
  // the Learn button again: back to Learn's home
  useEffect(() => {
    const f = (e: Event) => { if ((e as CustomEvent).detail === 'learn') setStack([{ k: 'home' }]) }
    window.addEventListener('kg:navTop', f)
    return () => window.removeEventListener('kg:navTop', f)
  }, [])

  const route = stack[stack.length - 1]
  useEffect(() => { if (route.k !== 'home' && route.k !== 'lesson' && route.k !== 'technique') countUse(`learn:${route.k}`) }, [route])
  useBack(stack.length > 1, () => setStack(s => (s.length > 1 ? s.slice(0, -1) : s)))
  // moving between Learn pages (a lick, a tool, back) stops what the last page was playing
  const depth = useRef(stack.length)
  useEffect(() => { if (depth.current !== stack.length) stopAllSounds(); depth.current = stack.length }, [stack])
  const push = (r: Route) => { setStack(s => [...s, r]); document.getElementById('main')?.scrollTo({ top: 0 }) }
  const back = () => setStack(s => (s.length > 1 ? s.slice(0, -1) : s))
  const replace = (r: Route) => setStack(s => [...s.slice(0, -1), r])

  async function openExercise(which: 'spider' | 'penta1') {
    const spec = ESSENTIALS[which === 'spider' ? 0 : 1].spec
    const song = buildExercise(spec, inst.midis)
    const id = `lib:${inst.id}:${inst.tuning.id}:${spec.kind}:${spec.root}:${spec.type}:${spec.position}:${spec.scale ?? ''}`
    const doc: SongDoc = { id, title: song.title, source: 'lesson', inst: inst.id, song, updated: Date.now() }
    openInPlay(doc)
  }
  async function openSongbook(song: string, part: string) {
    const doc = await loadSongbookDoc(song, part, inst)
    if (doc) openInPlay(doc)
  }
  function runDrill(t: Technique) {
    const d = t.drill
    if ('tool' in d) push({ k: d.tool })
    else if ('exercise' in d) void openExercise(d.exercise)
    else if ('exName' in d) { const e = exerciseCatalog(inst).find(x => x.name === d.exName); if (e) showExercise(e.code) }
    else if ('songbook' in d) void openSongbook(d.songbook.song, d.songbook.part)
    else {
      const song = drillSong(d.tab, inst.midis)
      if (!song) return
      openInPlay({ id: `tech:${d.tab}:${inst.id}:${inst.tuning.id}`, title: song.title, source: 'lesson', inst: inst.id, song, updated: Date.now() })
    }
  }
  /** A lesson's "Play" exercise: a practice tab, a songbook part, a technique drill or a tool. */
  function runLessonEx(ex: LessonEx, shift = 0) {
    if ('tool' in ex) {
      if (ex.tool === 'jam') goTab('progressions')
      else push({ k: ex.tool })
      return
    }
    if ('songbook' in ex) { void openSongbook(ex.songbook.song, ex.songbook.part); return }
    if ('example' in ex) {
      void refreshBuiltIn(exampleDoc(ex.example, inst.tuning.notes)).then(openInPlay)
      return
    }
    if ('compose' in ex) {
      const c = ex.compose
      const made = compose({
        style: c.style,
        part: 'melody',
        tonic: c.tonic ?? 'G',
        bars: c.bars ?? 4,
        level: c.difficulty === 'beginner' ? 1 : 2,
        difficulty: c.difficulty,
        chordLayer: c.chordLayer ?? true,
        seed: c.seed ?? 7,
        tuning: inst.midis,
        instId: inst.id,
      })
      if (c.title) made.song.title = c.title
      openInPlay({
        id: `course:fs:${c.style}:${c.tonic}:${c.difficulty}:${c.seed ?? 7}`,
        title: made.song.title,
        source: 'lesson',
        inst: inst.id,
        song: made.song,
        key: { root: c.tonic ?? 'G', minor: made.minor },
        createMeta: { style: c.style, difficulty: c.difficulty ?? 'beginner', chordLayer: c.chordLayer ?? true, part: 'melody', seed: c.seed ?? 7, tonic: c.tonic, chords: made.chords },
        updated: Date.now(),
      })
      return
    }
    let song: Song | null = null
    let key = ''
    if ('spec' in ex) { song = buildExercise(ex.spec, inst.midis); key = `${ex.spec.kind}:${ex.spec.root}:${ex.spec.type}:${ex.spec.position}:${ex.spec.scale ?? ''}` }
    else if ('drill' in ex) { song = drillSong(ex.drill, inst.midis); key = `drill:${ex.drill}` }
    else { song = lessonTab(ex.tab, inst.midis); key = `tab:${ex.tab}` }
    if (!song || !song.tracks[0].bars.length) return
    if (shift) { song = transposeSong(song, shift, { inst }); key += `:k${shift}`; song = { ...song, title: `${song.title} (moved ${shift > 0 ? 'up' : 'down'} ${Math.abs(shift)})` } }
    openInPlay({ id: `lib:${inst.id}:${inst.tuning.id}:${key}`, title: song.title, source: 'lesson', inst: inst.id, song, updated: Date.now() })
  }
  function launch(g: Go) {
    if ('quiz' in g) push({ k: 'quiz', id: g.quiz })
    else if ('lesson' in g) { const id = REPLACED[g.lesson] ?? g.lesson; push(courseLesson(id) ? { k: 'deep', id } : { k: 'lesson', id }) }
    else if ('tool' in g) push({ k: g.tool })
    else if ('tab' in g) goTab(g.tab)
    else if ('song' in g) void getSong(g.song).then(doc => { if (doc) { openInPlay(g.loop === null ? { ...doc, loop: undefined } : g.loop ? { ...doc, loop: g.loop } : doc); if (g.speed) playAction({ speed: g.speed }) } else goTab('play') })
    else if ('songbook' in g) void openSongbook(g.songbook.song, g.songbook.part)
    else if ('songs' in g) openSongs(g.songs)
    else if ('settings' in g) openGear(g.settings)
    else if ('jam' in g) openJam(g.jam)
    else if ('learn' in g) {
      setPage(g.learn)
      setStack([{ k: 'home' }])
      document.getElementById('main')?.scrollTo({ top: 0 })
    }
    else if ('technique' in g) push({ k: 'technique', id: g.technique })
    else if ('books' in g) push({ k: 'books', ...g.books })
    else if ('guide' in g) push({ k: 'guide', sec: g.guide })
    else if ('licks' in g) push({ k: 'licks', sel: g.licks })
    else if ('beat' in g) void openRecipe(g.beat)
    else if (g.exercise === 'spider' || g.exercise === 'penta1') void openExercise(g.exercise)
    else showExercise(g.exercise)
  }
  // links from other screens (search): start from Learn's home so Back comes here
  const launchRef = useRef(launch)
  launchRef.current = launch
  useEffect(() => {
    const open = (g: Go) => {
      if (!('learn' in g)) setStack([{ k: 'home' }])
      launchRef.current(g)
    }
    const first = takeLearnGo()
    if (first) open(first)
    return onLearnGo(open)
  }, [])

  // ---------- sub-screens ----------
  if (route.k === 'quiz') {
    const q = findQuiz(route.id, inst)
    if (!q) return <div className="stack"><button className="btn sm" onClick={back}>← Back</button><p>That quiz isn't available for the {inst.label.toLowerCase()}.</p></div>
    return <QuizRunner key={route.id} quiz={q} inst={inst} onExit={back} />
  }
  if (route.k === 'ear') return <EarTrainer inst={inst} onExit={back} />
  if (route.k === 'caged') return <CagedExplorer inst={inst} onExit={back} onQuiz={id => push({ k: 'quiz', id })} />
  if (route.k === 'lessons') return <LessonList instId={inst.id} onOpen={id => push(courseLesson(id) ? { k: 'deep', id } : { k: 'lesson', id })} onExit={back} />
  if (route.k === 'books') return <BooksPage key={`${route.id ?? ''}:${route.page ?? ''}:${route.q ?? ''}`} openId={route.id} openPage={route.page} q={route.q} onExit={back} inst={inst} />
  if (route.k === 'deep') { const l = courseLesson(route.id); if (l) return <DeepLessonView key={l.id} lesson={l} inst={inst} onExit={back} onGo={launch} onExercise={runLessonEx} /> }
  if (route.k === 'lesson' && REPLACED[route.id]) { const l = courseLesson(REPLACED[route.id]); if (l) return <DeepLessonView key={l.id} lesson={l} inst={inst} onExit={back} onGo={launch} onExercise={runLessonEx} /> }
  if (route.k === 'lesson') return <LessonView id={route.id} inst={inst} onExit={back} onOpen={id => replace({ k: 'lesson', id })} onGo={launch} onExercise={runLessonEx} />
  if (route.k === 'changes') return <ChordChanges inst={inst} onExit={back} />
  if (route.k === 'bends') return <BendTrainer inst={inst} onExit={back} />
  if (route.k === 'fretgame') return <FretboardGameView inst={inst} onExit={back} />
  if (route.k === 'targets') return <TargetNotes inst={inst} onExit={back} />
  if (route.k === 'fills') return <FillsWorkshop inst={inst} onExit={back} />
  if (route.k === 'cr') return <CallResponse inst={inst} onExit={back} />
  if (route.k === 'beatear') return <BeatEar onExit={back} start={route.game} />
  if (route.k === 'earpath') return <EarPath onExit={back} onOpen={it => {
    if ('quiz' in it) push({ k: 'quiz', id: it.quiz })
    else if ('drone' in it) { try { localStorage.setItem('kg:earLevel', JSON.stringify(it.drone)) } catch { /* storage */ } push({ k: 'ear' }) }
    else if ('beat' in it) push({ k: 'beatear', game: it.beat })
    else { try { localStorage.setItem('kg:cr:level', JSON.stringify(it.cr)) } catch { /* storage */ } push({ k: 'cr' }) }
  }} />
  if (route.k === 'techniques') return <TechniqueList onExit={back} onOpen={id => push({ k: 'technique', id })} />
  if (route.k === 'technique') return <TechniqueView id={route.id} inst={inst} onExit={back} onDrill={t => runDrill(t)} />
  if (route.k === 'rhythm') return <RhythmTrainer onExit={back} />
  if (route.k === 'videos') return <VideoLessons onExit={back} />
  if (route.k === 'recordings') return <MyRecordings onExit={back} onRecord={() => launch({ tab: 'play' })} />
  if (route.k === 'chainer') return (
    <div className="stack">
      <div className="row"><button className="btn sm" onClick={back}>← Back</button></div>
      <h1 style={{ margin: 0 }}>Lick chainer</h1>
      <LickChainer onOpen={d => { void saveSong(d).then(() => openInPlay(d)) }} />
    </div>
  )
  if (route.k === 'licks') return <LickLibrary key={route.sel ?? ''} initial={route.sel} onExit={back} />
  if (route.k === 'circle') return <CircleTool onExit={back} onQuiz={id => push({ k: 'quiz', id })} />
  if (route.k === 'progress') return <ProgressView inst={inst} onExit={back} />
  if (route.k === 'guide') return <GuideScreen key={route.sec ?? ''} initial={route.sec} onExit={back} onGo={launch} />

  // ---------- home ----------
  const d = todayLog()
  const away = isAway()
  const goal = dailyGoalMin()
  const minutes = Math.floor((d.guitar + d.study) / 60)
  const counted = dayCounts(d)
  const st = streak()
  const lv = levelInfo()
  const fz = freezes()
  const logs = allLogs()
  const mon = new Date()
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7))
  const weekDays = Array.from({ length: 7 }, (_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return dayKey(x) })
  const today = dayKey()
  const toKeep = Math.max(0, Math.ceil((COUNTS_AFTER_SEC - d.guitar - d.study) / 60))
  const headline = !counted
    ? st.current > 0 ? `${toKeep} more minute${toKeep === 1 ? '' : 's'} keeps your ${st.current}-day streak alive.` : `${toKeep} minutes today starts a new streak.`
    : minutes < goal ? `Streak safe for today. ${goal - minutes} min to your goal.` : 'Goal done for today. Nice work!'
  const plan = todaysPlan(inst, away, d)
  const askAbout = !profile() && !profileSkipped()
  const planDone = plan.filter(p => p.done).length
  const quests = todaysQuests(away)
  const units = course(inst)
  const s = stars()
  const nq = nextQuiz(inst)
  const path = masteryPath(inst)
  const si = currentStage(path)
  const stage = path[si]
  const read = lessonsRead().length
  const changesBest = (() => { try { return Math.max(0, ...Object.entries(JSON.parse(localStorage.getItem('kg:changesBest') ?? '{}') as Record<string, number>).filter(([k]) => k.startsWith(inst.id + ':')).map(([, v]) => v)) } catch { return 0 } })()
  const unitOpen = openUnit ?? ''

  function toggleAway(on: boolean) {
    setAway(on)
    setAwayNote(on ? 'Away mode is on: your plan and quests are guitar-free. It switches itself off after 30 hours, or tap "With my guitar" when you\'re back.' : `Welcome back! Your plan has your ${inst.noun} in it again.`)
  }

  const groups: { title: string; tools: { id: Route['k']; title: string; sub: string; needs?: boolean }[] }[] = [
    { title: 'Play better', tools: [
      { id: 'fretgame', title: 'Fretboard game', sub: 'Notes, Intervals, Chord Tones, Scales & Triads · Study Primer, Endless Mode, Speed Blitz, Metronome Run & Build the Shape' },
      { id: 'techniques', title: 'Technique', sub: `${techniquesDone().size} of ${TECHNIQUES.length} skills practised` },
      { id: 'licks', title: 'Must-know licks', sub: `${LICK_STYLES.length} styles, explained step by step` },
      { id: 'chainer', title: 'Lick chainer', sub: 'Line up licks into a solo' },
      { id: 'bends', title: 'Bends & vibrato', sub: 'Bend to pitch with a needle', needs: true },
      { id: 'fills', title: 'Fills between chords', sub: 'Little melodies between chord shapes (John Mayer style), step by step' },
      { id: 'targets', title: 'Target notes', sub: 'Land on chord tones as the chords change', needs: true },
      { id: 'changes', title: 'Chord changes', sub: changesBest ? `Best: ${changesBest} a minute` : 'One-minute drill', needs: true },
      { id: 'rhythm', title: 'Rhythm trainer', sub: 'Listen, then tap it back' },
      { id: 'recordings', title: 'My recordings', sub: 'Hear how far you\'ve come' },
    ] },
    { title: 'Your lessons', tools: [
      lessonsAvailable()
        ? { id: 'videos' as const, title: 'Your video lessons', sub: 'Course videos, synced PDF books, tabs & backing tracks' }
        : { id: 'videos' as const, title: 'Course Studio', sub: 'Course videos, synced PDF books, tabs & backing tracks from a folder' },
    ] },
    { title: 'Your books', tools: [{ id: 'books' as const, title: 'My books', sub: books.length ? `${books.length} books: read, search, learn from them` : 'Import your book pack' }] },
    { title: 'Ears and theory', tools: [
      { id: 'lessons', title: 'Theory lessons', sub: `${read} of ${lessonsFor(inst.id).length} read` },
      { id: 'earpath', title: 'Ear training', sub: 'Step by step: degrees, intervals, chords, progressions, play it back' },
      { id: 'cr', title: 'Call and response', sub: 'Hear a phrase, play it back', needs: true },
      { id: 'beatear', title: 'Beat ear training', sub: 'Hear a drum groove and know what\'s in it' },
      { id: 'caged', title: `${inst.shapeSystem.join('')} explorer`, sub: 'Five shapes, whole neck' },
      { id: 'circle', title: 'Circle of fifths', sub: 'Keys and their chords' },
    ] },
    { title: 'You', tools: [
      { id: 'progress', title: 'Progress', sub: 'Calendar, trends, badges' },
      { id: 'guide', title: 'How to use KGuitar', sub: 'Every feature, explained' },
    ] },
  ]
  const questsDone = quests.filter(q => questProgress(q, d).done).length

  return (
    <div className="learn">
      <ChromeBar id="banner-learn" label="Learn banner" edge="top" pillAlign="right" minH={44} maxH={260}>
        <div className="learn-head screen-head">
          <PsyPic id="march" at="50% 30%" className="screen-art" />
          <ArtThumb className="learn-art" />
          <h1 style={{ margin: 0 }}>Learn</h1>
          <button className="btn sm inst-chip" onClick={() => openGear()} aria-label={`Instrument: ${inst.label}. Change in settings`}>
            {inst.short}{inst.isUke && inst.tuning.reentrant ? ' (re-entrant)' : ''}
          </button>
          <button className="btn sm icon" onClick={() => openGear()} aria-label="Settings"><IconGear /></button>
        </div>
      </ChromeBar>

      <SubTabs label="Learn" value={page} onChange={setPage} tabs={[
        { id: 'today', label: 'Today', badge: plan.length - planDone || null },
        { id: 'course', label: 'Courses' },
        { id: 'explore', label: 'Explore' },
        { id: 'exercises', label: 'Exercises' },
      ]} />

      {page === 'course' && (
        <CoursesHub
          instId={inst.id}
          onOpenLesson={id => push(courseLesson(id) ? { k: 'deep', id } : { k: 'lesson', id })}
          onOpenRecordings={() => push({ k: 'recordings' })}
        />
      )}
      {page === 'today' && <JumpBackIn />}
      {page === 'today' && <WinArea area="learnToday" className="win-cols">
        {/* 1. Compact Streak, Daily Goal & Mode Bar */}
        <Win id="today" title="Today" className="today-win" bodyClass={`today-card${counted ? ' counted' : ''}`}>
          <div className="pick-wrap">
            <PsyArt kind="mandala" className="pick-mandala" />
            <PickRing value={minutes} goal={goal} />
          </div>
          <div className="today-main">
            <div className="streak-line">
              <span className={`flame${counted ? ' lit' : ''}`} aria-hidden><Ico n="flame" fill={counted} /></span>
              <b className="readout">{st.current}</b>
              <span>day streak</span>
              {fz > 0 && <span className="freeze" title={`${fz} streak freeze${fz > 1 ? 's' : ''}: a missed day won't break your streak`}>{Array.from({ length: fz }, (_, i) => <Ico key={i} n="freeze" />)}</span>}
            </div>
            <p className="today-msg">{headline}</p>
            <div className="week-strip" aria-label="This week">
              {weekDays.map((k, i) => {
                const ld = logs[k]
                const cls = dayCounts(ld) ? 'done' : ld?.frozen ? 'frozen' : k === today ? 'today' : k > today ? 'future' : 'missed'
                return <span key={k} className={`wd ${cls}`} title={k}><i>{cls === 'done' ? '✓' : cls === 'frozen' ? <Ico n="freeze" /> : ''}</i>{DAY_LETTERS[i]}</span>
              })}
            </div>
            <div className="level-line">
              <span className="small"><b>Level {lv.level}</b> {lv.title}</span>
              <div className="xp-bar" title={`${lv.into} of ${lv.need} XP to level ${lv.level + 1}`}><div style={{ width: `${(lv.into / lv.need) * 100}%` }} /></div>
              <span className="small muted">{lv.need - lv.into} XP to go</span>
            </div>
          </div>
          <div className="away-switch" role="group" aria-label="Do you have your instrument?">
            <button aria-pressed={!away} onClick={() => away && toggleAway(false)}>With my {inst.noun}</button>
            <button aria-pressed={away} onClick={() => !away && toggleAway(true)}>I'm away from my {inst.noun}</button>
          </div>
          {awayNote && <p className="small away-note" role="status">{awayNote}</p>}
        </Win>

        {askAbout && (
          <Win id="aboutq" title="Make the plan yours" className="panel about-card" extra={<button className="btn sm ghost" onClick={skipProfile}>Not now</button>}>
            <p className="small muted" style={{ margin: 0 }}>Three quick questions, and today's plan picks songs and practice at your level.</p>
            <ProfileForm />
          </Win>
        )}

        {/* 2. Unified Practice Hub: Today's Plan + Coach | Zero to Hero | Sessions & Quests | Full Course Browser */}
        <Win id="hub" title="Practice Hub" className="panel hub-win" bodyClass="stack" bodyStyle={{ gap: 10 }}>
          <div className="seg hub-tabs" role="tablist" aria-label="Practice hub views" data-testid="learn-hub-tabs">
            <button type="button" role="tab" className="btn sm" aria-pressed={hubTab === 'plan'} onClick={() => setHubTab('plan')} data-testid="hub-tab-plan">
              Today's Plan{plan.length - planDone > 0 ? ` (${plan.length - planDone})` : ''}
            </button>
            <button type="button" role="tab" className="btn sm" aria-pressed={hubTab === 'z2h'} onClick={() => setHubTab('z2h')} data-testid="hub-tab-z2h">
              {inst.id === 'guitar' ? 'Zero to Hero' : `Path (${si + 1}/${path.length})`}
            </button>
            <button type="button" role="tab" className="btn sm" aria-pressed={hubTab === 'sessions'} onClick={() => setHubTab('sessions')} data-testid="hub-tab-sessions">
              Sessions &amp; Quests ({questsDone}/{quests.length})
            </button>
            <button type="button" role="tab" className="btn sm" aria-pressed={hubTab === 'browse'} onClick={() => setHubTab('browse')} data-testid="hub-tab-browse">
              📖 Full Course
            </button>
          </div>

          {hubTab === 'plan' && (
            <div className="stack" style={{ gap: 12 }} data-testid="hub-pane-plan">
              <div className="plan">
                <div className="sec-head">
                  <b>Today's plan</b>
                  <span className="small muted">{planDone}/{plan.length} done · about {plan.reduce((a, p) => a + p.minutes, 0)} min</span>
                </div>
                <ol className="plan-list">
                  {plan.map(p => (
                    <li key={p.id}>
                      <button className={p.done ? 'done' : ''} onClick={() => launch(p.go)}>
                        <span className="plan-check" aria-label={p.done ? 'done' : 'to do'}>{p.done ? '✓' : ''}</span>
                        <span className="plan-text"><b>{p.title}</b><span className="small muted">{p.detail}</span></span>
                        <span className="small muted plan-min">{p.minutes}′</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="hub-divider" />
              <div className="stack" style={{ gap: 6 }}>
                <b className="small muted" style={{ letterSpacing: '0.04em', textTransform: 'uppercase' }}>From your coach</b>
                <CoachToday />
              </div>
            </div>
          )}

          {hubTab === 'z2h' && (
            <div data-testid="hub-pane-z2h">
              {inst.id === 'guitar' ? (
                <ZeroToHero
                  key={z2hPhase ?? 'cur'}
                  initialPhase={z2hPhase}
                  onRecordings={() => push({ k: 'recordings' })}
                  onBrowseLessons={() => push({ k: 'lessons' })}
                />
              ) : (
                <div className="path stack" style={{ gap: 8 }}>
                  <div className="stage-dots" aria-hidden>{path.map((p, i) => <i key={p.id} className={i < si ? 'done' : i === si ? 'on' : ''} />)}</div>
                  <h3 style={{ margin: '4px 0 0' }}>{stage.title}</h3>
                  <p className="small muted" style={{ margin: 0 }}>{stage.why}</p>
                  <ul className="goal-list">
                    {stage.goals.map(g => (
                      <li key={g.label}>
                        <button className={g.done ? 'done' : ''} onClick={() => launch(g.go)} disabled={g.done}>
                          <span className="plan-check">{g.done ? '✓' : ''}</span>
                          <span>{g.label}{g.guitar && away && !g.done ? <span className="small muted"> (with your {inst.noun})</span> : null}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button className="btn sm ghost" onClick={() => setAllStages(!allStages)}>{allStages ? 'Hide stages' : 'See every stage'}</button>
                  {allStages && (
                    <ol className="stage-list small">
                      {path.map((p, i) => (
                        <li key={p.id} className={i < si ? 'done' : i === si ? 'on' : ''}>
                          <b>{p.title}</b> <span className="muted">{p.goals.filter(g => g.done).length}/{p.goals.length}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>
          )}

          {hubTab === 'sessions' && (
            <div className="stack" style={{ gap: 12 }} data-testid="hub-pane-sessions">
              <div className="stack" style={{ gap: 6 }}>
                <b>My practice sessions</b>
                <MySessions />
              </div>
              <div className="hub-divider" />
              <div className="quests stack" style={{ gap: 6 }}>
                <div className="sec-head">
                  <b>Daily quests</b>
                  <span className="small muted">{questsDone}/{quests.length} done · new ones tomorrow</span>
                </div>
                <ul className="quest-list">
                  {quests.map(q => {
                    const pr = questProgress(q, d)
                    return (
                      <li key={q.id} className={pr.done ? 'done' : ''}>
                        <span className="quest-label">{q.label}</span>
                        <div className="bar"><div style={{ width: `${(pr.value / q.target) * 100}%` }} /></div>
                        <span className="small muted">{pr.done ? '✓' : `${pr.value}/${q.target}`} · {q.xp} XP</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          )}

          {hubTab === 'browse' && (
            <div className="stack hub-browse" style={{ gap: 12 }} data-testid="hub-pane-browse">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div className="stack" style={{ gap: 2 }}>
                  <b>Full Guitar &amp; Theory Curriculum</b>
                  <span className="small muted">Look ahead at every lesson, phase, and style path — jump into anything anytime.</span>
                </div>
                <button type="button" className="btn sm primary" onClick={() => push({ k: 'lessons' })} data-testid="hub-open-lessons">
                  📖 Open Full Lesson Library ({read}/{lessonsFor(inst.id).length} read)
                </button>
              </div>

              {inst.id === 'guitar' && (() => {
                const curZ = z2h()
                return (
                  <div className="stack" style={{ gap: 8 }}>
                    <b className="small muted" style={{ letterSpacing: '0.04em', textTransform: 'uppercase' }}>Zero to Hero · All 5 Phases (Look Ahead)</b>
                    <div className="stack" style={{ gap: 6 }}>
                      {Z2H_PHASES.map(ph => {
                        const topics = ph.weeks ? ph.weeks.flatMap(w => w.focus) : ph.focus
                        const isCur = ph.n === curZ.phase
                        const isPast = ph.n < curZ.phase
                        return (
                          <div key={ph.n} className={`hub-phase-card${isCur ? ' cur' : isPast ? ' done' : ''}`}>
                            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span>
                                <b>Phase {ph.n}: {ph.title}</b>{' '}
                                <span className="small muted">({ph.when})</span>
                                {isCur && <span className="badge small" style={{ marginLeft: 6 }}>You are here</span>}
                              </span>
                              <button type="button" className="btn sm ghost" onClick={() => { setZ2hPhase(ph.n); setHubTab('z2h') }}>
                                {isCur ? 'Open current' : `Look ahead: Phase ${ph.n} ›`}
                              </button>
                            </div>
                            <p className="small muted" style={{ margin: '2px 0 4px' }}>{ph.why}</p>
                            <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                              {topics.map(t => (
                                <button
                                  key={t.label}
                                  type="button"
                                  className="btn sm ghost hub-topic-chip"
                                  disabled={!t.target}
                                  onClick={() => t.target && launchTarget(t.target)}
                                >
                                  {t.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    <b className="small muted" style={{ letterSpacing: '0.04em', textTransform: 'uppercase', marginTop: 4 }}>Style Paths ({Z2H_PATHS.length} Genres)</b>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      {Z2H_PATHS.map(pth => (
                        <button
                          key={pth.id}
                          type="button"
                          className="btn sm ghost"
                          onClick={() => setHubTab('z2h')}
                          title={`Listen to ${pth.who}`}
                        >
                          🎸 {pth.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })()}
            </div>
          )}
        </Win>

        {/* 3. Practice Course (Interactive Star Quizzes — Always Right Beside/Below!) */}
        <Win id="course" title="Practice course" className="panel course">
          <div className="sec-head" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="small muted">tap or play the answers · 3 stars each</span>
            <button type="button" className="btn sm ghost" onClick={() => push({ k: 'lessons' })} data-testid="course-browse-lessons">
              📖 All lessons
            </button>
          </div>
          <button className="btn primary course-next" onClick={() => push({ k: 'quiz', id: nq.id })}>Continue: {nq.title}</button>
          <div className="units">
            {units.map(u => {
              const earned = u.quizzes.reduce((a, q) => a + (s[q.id] ?? 0), 0)
              const open = unitOpen === u.unit
              return (
                <div key={u.unit} className={`unit${open ? ' open' : ''}`}>
                  <button className="unit-head" aria-expanded={open} onClick={() => setOpenUnit(open ? '' : u.unit)}>
                    <b>{u.unit}</b>
                    <span className="small muted">{earned}/{u.quizzes.length * 3} ★</span>
                    <div className="bar"><div style={{ width: `${(earned / (u.quizzes.length * 3)) * 100}%` }} /></div>
                  </button>
                  {open && (
                    <ul className="quiz-list">
                      {u.quizzes.map(q => (
                        <li key={q.id}>
                          <button onClick={() => push({ k: 'quiz', id: q.id })} className={q.id === nq.id ? 'next' : ''}>
                            <span className="quiz-text"><b>{q.title}</b><span className="small muted">{q.desc}</span></span>
                            <span className="quiz-meta">
                              <Stars n={s[q.id] ?? 0} />
                              <span className="small muted">{q.ear ? 'by ear' : q.mic ? 'tap or play' : 'tap'}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        </Win>

        {st.total >= 5 && (!lastBackup() || Date.now() - lastBackup()! > 14 * 864e5) && (
          <button className="backup-nudge" onClick={() => openGear()}>
            <b>Back up your progress</b>
            <span className="small muted">Last backup: {ago(lastBackup())}. Save your songs and {st.total} practice days to Google Drive in Settings.</span>
          </button>
        )}
      </WinArea>}

      {page === 'exercises' && <ExercisesPage />}
      {page === 'explore' && (
        <WinArea area="learnExplore" className="explore">
          {groups.map(g => (
            <Win key={g.title} id={`g:${g.title}`} title={g.title} className="panel tool-group">
              <div className="tool-grid">
                {g.tools.map(t => (
                  <button key={t.id} className="tool" onClick={() => push({ k: t.id } as Route)}>
                    <ToolBadge id={t.id} />
                    <b>{t.title}</b>
                    <span className="small muted">{t.needs && away ? `Needs your ${inst.noun}` : t.sub}</span>
                  </button>
                ))}
              </div>
            </Win>
          ))}
          <Win id="songs" title="In the Songs tab" className="panel tool-group">
          <div className="tool-grid">
          <button className="tool songbook-link" onClick={() => setPage('exercises')}>
            <ToolBadge id="exercises" />
            <b>Exercises</b>
            <span className="small muted">{exerciseCatalog(inst).length} practice pieces, beginner to expert, every technique: in the Songs tab</span>
          </button>
          <button className="tool songbook-link" onClick={() => openSongs('songbook')}>
            <ToolBadge id="songbook" />
            <b>Songbook</b>
            <span className="small muted">Folk, bluegrass and reggae songs to learn: in the Songs tab</span>
          </button>
          <button className="tool songbook-link" onClick={() => openFlowCoach({ mode: 'pathfinder', view: 'path' })} data-testid="learn-flow-pathfinder">
            <ToolBadge id="circle" />
            <b>Chord Path &amp; Pathfinder</b>
            <span className="small muted">Radial chord web, Chord Vibe Sets, Key Shifter &amp; 12 Pathfinder challenges</span>
          </button>
          <button className="tool songbook-link" onClick={() => openStrumGrid()} data-testid="learn-strum-grid">
            <ToolBadge id="changes" />
            <b>Strum Machine</b>
            <span className="small muted">18 realistic styles: acoustic, reggae skank, metal chugs &amp; orchestral strings</span>
          </button>
          </div>
          </Win>
        </WinArea>
      )}
    </div>
  )
}

// Psychedelic mode: a samurai dog sticker on each Learn tool.
const BADGES: Record<string, DogId> = {
  techniques: 'shepherd', licks: 'rottweiler', bends: 'doberman', changes: 'boxer', rhythm: 'shiba', lessons: 'akita', ear: 'husky',
  caged: 'frenchie', circle: 'golden', progress: 'muscle', guide: 'lab', songbook: 'princess', exercises: 'husky', videos: 'akita', chainer: 'golden', recordings: 'lab', targets: 'shepherd', earpath: 'husky', cr: 'boxer', fills: 'lab', fretgame: 'shiba',
}
function ToolBadge({ id }: { id: string }) {
  const b = BADGES[id]
  return b ? <PsyDog breed={b} className="tool-badge" /> : null
}
