// "Your video courses, start to finish": every chapter and video of the owner's paid courses with what he's watched
// and practised, the next video in order (so none gets skipped) and the next one to practise. Sits under the course
// list in Learn; shows nothing until a course folder is connected on this device.
import { useEffect, useMemo, useState } from 'react'
import { Ico } from '../components/Icon'
import { useInstrument } from '../instrument'
import { openFloatingCard } from '../float/bus'
import { learnGo, openInPlay } from '../nav'
import { indexConnectedCourses, onCourseIndexChange, setActiveCourseVideo, type IndexedLesson } from '../lessons/courseIndex'
import { localVideoLink, parseLocalVideo, progress, readLessonBytes } from '../lessons/folders'
import { listSongs, newId, saveSong, type SongDoc } from '../tabs/library'
import { songStats } from '../play/songStats'
import { courseLesson } from '.'
import { lessonProgress } from './progress'
import { buildPaidMap, loadMarked, pct, setMarked, type MapCourse, type MapVideo } from './paidMap'

function usePaidMap(): MapCourse[] {
  const [items, setItems] = useState<IndexedLesson[]>([])
  const [played, setPlayed] = useState<Set<string>>(new Set())
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    const load = () => { void indexConnectedCourses().then(r => { if (alive) setItems(r) }).catch(() => { /* none */ }) }
    const loadPlayed = () => {
      void listSongs().then(docs => {
        const s = new Set<string>()
        for (const d of docs) {
          const v = parseLocalVideo(d.youtube)
          if (v && (songStats(d.id)?.runs.length ?? 0) > 0) s.add(v.uri)
        }
        if (alive) setPlayed(s)
      }).catch(() => { /* none */ })
    }
    load(); loadPlayed()
    const off = onCourseIndexChange(load)
    const f = () => { setTick(n => n + 1); loadPlayed() }
    addEventListener('kg-paid-map', f); addEventListener('kg-course', f); addEventListener('focus', f)
    return () => { alive = false; off(); removeEventListener('kg-paid-map', f); removeEventListener('kg-course', f); removeEventListener('focus', f) }
  }, [])
  return useMemo(() => buildPaidMap(items, progress(), {
    tabPlayed: played, marked: loadMarked(), lessonDone: id => !!lessonProgress(id).done,
  }), [items, played, tick])
}

function watch(v: MapVideo) {
  setActiveCourseVideo({ folder: v.item.folder, courseTitle: v.item.courseTitle, instructor: v.item.instructor, lesson: v.item.lesson })
  openFloatingCard('course-video')
}

export function PaidCourseMap({ onOpenLesson }: { onOpenLesson: (id: string) => void }) {
  const courses = usePaidMap()
  if (!courses.length) return null
  return (
    <section className="panel stack paid-map" style={{ gap: 10 }} data-testid="paid-map">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }}>
        <b>Your video courses, start to finish</b>
        <button className="btn sm ghost" onClick={() => learnGo({ tool: 'videos' })}>Open Video lessons</button>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        Every video in order, so none gets skipped. A video counts as practised when you play its tab, finish a lesson it's
        linked to, or tick it.
      </p>
      {courses.map(c => <CourseBlock key={c.title} c={c} onOpenLesson={onOpenLesson} />)}
    </section>
  )
}

function CourseBlock({ c, onOpenLesson }: { c: MapCourse; onOpenLesson: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const [openCh, setOpenCh] = useState<string | null>(() => c.nextWatch?.item.lesson.chapterId ?? null)
  return (
    <div className="paid-course stack" style={{ gap: 6 }} data-testid="paid-course">
      <button className="paid-course-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="paid-course-name">{c.title}</span>
        <span className="small muted">{c.watched}/{c.total} watched · {c.practised} practised</span>
        <span className="paid-bars" aria-hidden="true">
          <span className="paid-bar watch"><i style={{ width: `${pct(c.watched, c.total)}%` }} /></span>
          <span className="paid-bar practise"><i style={{ width: `${pct(c.practised, c.total)}%` }} /></span>
        </span>
      </button>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {c.nextWatch
          ? <button className="btn sm primary" onClick={() => watch(c.nextWatch!)} data-testid="paid-next-watch"><Ico n="play" /> Next video: {c.nextWatch.title}</button>
          : <span className="small">Every video watched.</span>}
        {c.nextPractise && <PractiseButton v={c.nextPractise} label={`Practise: ${c.nextPractise.title}`} />}
      </div>
      {open && (
        <ul className="course-chapters">
          {c.chapters.map(ch => {
            const isOpen = openCh === ch.id
            return (
              <li key={ch.id}>
                <button className="course-ch" aria-expanded={isOpen} onClick={() => setOpenCh(isOpen ? null : ch.id)}>
                  <b>{ch.title}</b>
                  <span className="small muted">{ch.watched}/{ch.videos.length} watched · {ch.practised} practised</span>
                </button>
                {isOpen && (
                  <div className="stack" style={{ gap: 4, padding: '4px 0 8px' }}>
                    {ch.videos.map(v => <VideoRow key={v.uri} v={v} onOpenLesson={onOpenLesson} />)}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function VideoRow({ v, onOpenLesson }: { v: MapVideo; onOpenLesson: (id: string) => void }) {
  const lessons = v.links.map(id => courseLesson(id)).filter(Boolean).slice(0, 3)
  return (
    <div className={`paid-video${v.watched ? ' watched' : ''}${v.practised ? ' practised' : ''}`} data-testid="paid-video">
      <button className="paid-video-main" onClick={() => watch(v)}>
        <span className="paid-mark" aria-label={v.watched ? 'watched' : v.started ? 'started' : 'not watched'}>
          <Ico n={v.watched ? 'check' : 'play'} />
        </span>
        <span className="paid-video-name">{v.title}</span>
        {!v.watched && v.watchedPct > 1 && <span className="small muted">{v.watchedPct}%</span>}
      </button>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
        {lessons.map(l => (
          <button key={l!.id} className="chip sm" onClick={() => onOpenLesson(l!.id)} title="The KGuitar lesson this video fits">{l!.title}</button>
        ))}
        {v.practised
          ? <span className="small paid-done" title={v.how === 'tab' ? 'You played its tab' : v.how === 'lesson' ? 'You finished a linked lesson' : 'You ticked it'}>
              <Ico n="music" /> practised
            </span>
          : <PractiseButton v={v} label="Practise" small />}
        <label className="small row" style={{ gap: 4, alignItems: 'center' }}>
          <input type="checkbox" checked={v.how === 'mark' || v.practised} disabled={v.practised && v.how !== 'mark'}
            onChange={e => setMarked(v.uri, e.target.checked)} />
          I practised this
        </label>
      </div>
    </div>
  )
}

/** Practise a course video: its Guitar Pro tab goes straight into Play (linked to the video); otherwise the video opens
 *  with its tab pictures in the floating card. */
function PractiseButton({ v, label, small }: { v: MapVideo; label: string; small?: boolean }) {
  const inst = useInstrument()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function go() {
    const gp = v.item.lesson.gpTabs[0]
    if (!gp) { watch(v); return }
    setBusy(true); setErr('')
    try {
      const bytes = await readLessonBytes(gp.file.uri)
      const { importGuitarPro } = await import('../tabs/gpImport')
      const song = importGuitarPro(bytes, gp.file.name)
      const doc: SongDoc = {
        id: newId(), title: `${v.title} (${v.item.instructor || v.item.courseTitle})`, artist: v.item.instructor || v.item.courseTitle,
        source: 'gp', inst: inst.id, song, youtube: localVideoLink(v.item.lesson.video), updated: Date.now(),
      }
      await saveSong(doc)
      openInPlay(doc)
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)) }
    setBusy(false)
  }
  return (
    <>
      <button className="btn sm" onClick={() => void go()} disabled={busy} data-testid="paid-practise">
        <Ico n="guitar" /> {busy ? 'Opening…' : label}
      </button>
      {err && <span className="small" style={{ color: 'var(--coral)' }}>{err}</span>}
    </>
  )
}
