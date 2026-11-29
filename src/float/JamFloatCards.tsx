// Lazy-loaded Floating Popup Bodies for Universal "Open in..." / "Send to..." Windows:
// - StrumFloatBody   : AI Strum Machine (47 styles, Backing Vol, Band Sliders, Intro/Verse/Chorus/Solo)
// - BeatsFloatBody   : AI Beat Maker (Jam Stage + Beat Studio, 47 styles, Backing Vol, Record Guitar/Pads)
// - LooperFloatBody  : 4-Track Guitar Looper
// - FlowFloatBody    : Harmonic Flow Coach
// - ScannerFloatBody : Riff Scanner (YouTube / audio)
// - PlayTabFloatBody : Floating Tab Preview (for the "⧉ Float" button beside "Open in Play")
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { TabView } from '../components/TabView'
import { clearFloat, getFloatTabDoc, onFloatTabDoc, publishFloat } from './bus'
import { stringName, useInstrument } from '../instrument'
import { openInPlay } from '../nav'
import { saveCourseReturn } from '../link/sessionContext'
import { TabPlayer } from '../audio/tabPlayer'
import { activeSound, playNote, soundForProgram } from '../audio/pluck'
import { audio } from '../audio/engine'
import { flatten } from '../tabs/model'
import { handGroups, liveHandState } from '../play/handShape'
import type { SongDoc } from '../tabs/library'

const LazyStrumGrid = lazy(() => import('../components/StrumGrid').then(m => ({ default: m.StrumGrid })))
const LazyStudioScreen = lazy(() => import('../studio/StudioScreen').then(m => ({ default: m.StudioScreen })))
const LazyLooperPanel = lazy(() => import('../looper/LooperPanel').then(m => ({ default: m.LooperPanel })))
const LazyFlowCoach = lazy(() => import('../components/HarmonicFlowCoach').then(m => ({ default: m.HarmonicFlowCoach })))
const LazyRiffScanner = lazy(() => import('../scan/RiffScanner').then(m => ({ default: m.RiffScanner })))
const LazyImprovGym = lazy(() => import('../improv/MelodicImprovGym').then(m => ({ default: m.MelodicImprovGym })))
const LazyVoiceStudio = lazy(() => import('../studio/VoiceSynthStudio').then(m => ({ default: m.VoiceSynthStudio })))
const LazyFretGame = lazy(() => import('../learn/FretboardGameView').then(m => ({ default: m.FretboardGameView })))
const LazySpeedLab = lazy(() => import('../exercises/SpeedBuilderLab').then(m => ({ default: m.SpeedBuilderLab })))

const loading = (name: string) => <p className="small muted" style={{ padding: 12 }}>Loading {name}…</p>

export function FretGameFloatBody({ onClose }: { onClose?: () => void }) {
  const inst = useInstrument()
  return (
    <div className="fc-page-wrap" data-testid="fc-fretgame">
      <Suspense fallback={loading('Fretboard Game')}>
        <LazyFretGame inst={inst} onExit={() => onClose?.()} />
      </Suspense>
    </div>
  )
}

export function SpeedLabFloatBody() {
  return (
    <div className="fc-page-wrap" data-testid="fc-speedlab">
      <Suspense fallback={loading('Speed Builder Lab')}>
        <LazySpeedLab onOpen={doc => { saveCourseReturn(); openInPlay(doc) }} />
      </Suspense>
    </div>
  )
}

export function VoiceStudioFloatBody() {
  return (
    <div className="fc-page-wrap" data-testid="fc-voice-studio">
      <Suspense fallback={loading('Voice Studio')}>
        <LazyVoiceStudio compact />
      </Suspense>
    </div>
  )
}

export function ImprovGymFloatBody() {
  return (
    <div className="fc-page-wrap" data-testid="fc-improv-gym">
      <Suspense fallback={loading('Melodic Improv Gym')}>
        <LazyImprovGym compact />
      </Suspense>
    </div>
  )
}

export function StrumFloatBody() {
  return (
    <div className="fc-page-wrap" data-testid="fc-strum">
      <Suspense fallback={loading('AI Strum Machine')}>
        <LazyStrumGrid compact />
      </Suspense>
    </div>
  )
}

export function BeatsFloatBody() {
  return (
    <div className="fc-page-wrap" data-testid="fc-beats">
      <Suspense fallback={loading('AI Beat Maker')}>
        <LazyStudioScreen active compact />
      </Suspense>
    </div>
  )
}

export function LooperFloatBody() {
  return (
    <div className="fc-page-wrap" data-testid="fc-looper">
      <Suspense fallback={loading('4-Track Looper')}>
        <LazyLooperPanel />
      </Suspense>
    </div>
  )
}

export function FlowFloatBody() {
  return (
    <div className="fc-page-wrap" data-testid="fc-flow">
      <Suspense fallback={loading('Harmonic Flow')}>
        <LazyFlowCoach />
      </Suspense>
    </div>
  )
}

export function ScannerFloatBody() {
  return (
    <div className="fc-page-wrap" data-testid="fc-scanner">
      <Suspense fallback={loading('Riff Scanner')}>
        <LazyRiffScanner listen={<p className="small muted">Tap ↗ in the corner for full audio transcription &amp; mic chord listening.</p>} />
      </Suspense>
    </div>
  )
}

export function PlayTabFloatBody() {
  const inst = useInstrument()
  const [doc, setDoc] = useState<SongDoc | null>(() => getFloatTabDoc<SongDoc>())
  useEffect(() => onFloatTabDoc(() => setDoc(getFloatTabDoc<SongDoc>())), [])

  const track = doc?.song.tracks[0]
  const flat = useMemo(() => (track ? flatten(track) : []), [track])
  const states = useMemo(() => new Uint8Array(flat.length), [flat.length])
  const playableIdx = useMemo(
    () => flat.map((f, i) => (f.step.notes.some(n => n.tech !== 'x') ? i : -1)).filter(i => i >= 0),
    [flat],
  )
  const nStr = track?.tuning?.length ?? inst.midis.length
  const names = useMemo(() => Array.from({ length: nStr }, (_, s) => stringName(inst.midis, s)), [nStr, inst.midis])
  const groups = useMemo(() => (flat.length ? handGroups(flat, { inst: inst.id, stringNames: names }) : []), [flat, inst.id, names])

  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const player = useRef<TabPlayer | null>(null)
  useEffect(() => () => player.current?.stop(), [])
  useEffect(() => {
    player.current?.stop()
    setPlaying(false)
    setAt(playableIdx[0] ?? 0)
  }, [doc]) // eslint-disable-line react-hooks/exhaustive-deps

  const hear = () => {
    if (!doc || !track || !flat.length) return
    const p = (player.current ??= new TabPlayer())
    if (p.playing) { p.stop(); setPlaying(false); return }
    p.onStep = i => setAt(i)
    p.onEnd = () => { setPlaying(false); setAt(playableIdx[0] ?? 0) }
    p.onStop = () => setPlaying(false)
    p.sound = activeSound(soundForProgram(track.program))
    const startAt = at >= 0 && at < flat.length ? at : 0
    setPlaying(true)
    setAt(startAt)
    p.play(flat, startAt, doc.song.tempo ?? 80)
  }

  const auditionStep = (fi: number) => {
    const note = flat[fi]?.step.notes.find(n => n.tech !== 'x')
    if (!note || !track) return
    const ctx = audio()
    void ctx.resume()
    playNote(note.midi + (track.capo ?? 0), ctx.currentTime + 0.01, 0.7, undefined, { sound: activeSound(soundForProgram(track.program)) })
  }

  const curPos = Math.max(0, playableIdx.findIndex(i => i >= at))
  const stepBy = (delta: number) => {
    if (!playableIdx.length) return
    if (player.current?.playing) { player.current.stop(); setPlaying(false) }
    const nextPos = Math.max(0, Math.min(playableIdx.length - 1, curPos + delta))
    const fi = playableIdx[nextPos]
    setAt(fi)
    auditionStep(fi)
  }

  const live = useMemo(
    () => (groups.length ? liveHandState(flat, groups, Math.max(0, at), names) : null),
    [flat, groups, at, names],
  )

  useEffect(() => {
    if (!doc || !track || !live || !live.group.notes.some(n => n.fret > 0)) return
    const label = live.group.open ? `${doc.title.slice(0, 14)} · Open` : `${doc.title.slice(0, 14)} · Fr ${live.group.base}`
    publishFloat('float-tab', {
      title: doc.title,
      liveHand: {
        label,
        group: live.group,
        activeNow: live.nowNotes,
        holdNotes: live.holdNotes,
        nextNotes: live.nextNotes,
        cue: live.cue,
        nStr,
        stepControls: playableIdx.length > 0 ? {
          onPrev: () => stepBy(-1),
          onNext: () => stepBy(1),
          onTogglePlay: hear,
          playing,
          canPrev: curPos > 0,
          canNext: curPos < playableIdx.length - 1,
          label: `${curPos + 1}/${playableIdx.length}`,
        } : undefined,
      },
      tuning: track.tuning ?? inst.midis,
    })
  }, [doc, track, live, at, playing, nStr, curPos, playableIdx.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearFloat('float-tab'), [])

  if (!doc) {
    return (
      <div className="fc-empty" data-testid="fc-playtab">
        Tap <b>⧉ Float Tab</b> beside any “Open in Play” button to preview a tab right over your Jam or Scales screen.
      </div>
    )
  }

  return (
    <div className="fc-page-wrap stack" style={{ gap: 8 }} data-testid="fc-playtab">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <div>
          <strong style={{ fontSize: 13 }}>{doc.title}</strong>
          <span className="small muted" style={{ marginLeft: 6 }}>{doc.song.tempo} BPM · {track?.bars.length ?? 0} bars</span>
        </div>
        <div className="row" style={{ gap: 4 }}>
          <button className={`btn sm${playing ? ' primary' : ''}`} onClick={hear} data-testid="fc-playtab-hear">
            {playing ? '■ Stop' : '▶ Hear'}
          </button>
          <button className="btn sm ghost" onClick={() => stepBy(-1)} disabled={curPos <= 0} aria-label="Previous note">◀</button>
          <button className="btn sm ghost" onClick={() => stepBy(1)} disabled={curPos >= playableIdx.length - 1} aria-label="Next note">▶</button>
          <button className="btn sm primary" onClick={() => openInPlay(doc)}>
            ↗ Full Play
          </button>
        </div>
      </div>
      {track && (
        <div style={{ maxHeight: 340, overflow: 'auto' }}>
          <TabView
            track={track}
            mode="fret"
            flats={false}
            cursor={at}
            playing={playing}
            states={states}
            version={0}
            spans={[]}
            onTap={i => {
              if (player.current?.playing) { player.current.stop(); setPlaying(false) }
              setAt(i)
              auditionStep(i)
            }}
          />
        </div>
      )}
    </div>
  )
}
