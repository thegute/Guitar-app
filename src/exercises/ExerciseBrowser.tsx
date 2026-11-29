// The exercise library on screen: filter by difficulty, type and technique, step through with ‹ ›, star favourites,
// pick a key, sound and tempo, and hear it with a count-in, a click and a loop. The neck shows every note in the order
// you play it (roots in red), the tab follows the playhead, and "Play along" opens it in Play so the app listens.
import { tempoGoalFor } from '../course/tempoGoals'
import { FingerBox } from '../components/FingerBox'
import { handGroups, liveHandState } from '../play/handShape'
import { clearFloat, publishFloat, toggleCard, useShownCards } from '../float/bus'
import { pcName } from '../theory/notes'
import { Ico } from '../components/Icon'
import { Win, WinArea } from '../components/Win'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useInstrument } from '../instrument'
import { usePersist } from '../components/Controls'
import { Fretboard, type Mark } from '../components/Fretboard'
import { ProgressionDiagrams, progressionFromTrack } from '../components/ProgressionDiagrams'
import { TabView } from '../components/TabView'
import { TabPlayer } from '../audio/tabPlayer'
import { audio } from '../audio/engine'
import { allSounds, activeSound, loadSound, playNote, soundForProgram, type SoundId } from '../audio/pluck'
import { flatten, type FlatStep, type Song, type SongNote, type SongTrack } from '../tabs/model'
import { saveSong, type SongDoc } from '../tabs/library'
import { learnGo, onOpenExercise, openInPlay, openLicksInKey, openSongsInKey, playAction, takePendingExercise } from '../nav'
import { keyPrefersFlats, pc } from '../theory/notes'
import { LICKS, lickById } from '../licks/library'
import { keyOptionId, shiftKeyName, transposeSong } from '../tabs/transpose'
import { EX_TYPES, LEVELS, TECHS, exerciseCatalog, keyName, keysFor, type Exercise, type Level } from './catalog'
import { spell } from './build'
import { useScreenInfo } from '../assistant/screen'
import { suggestExercises } from './suggest'
import { bestBpmFor, planBurstSteps, recordBestBpm, type BurstConfig, type BurstStep } from './drillLab'
import { rig } from '../audio/rig'
import { WORKS_OVER_TAGS, currentJamProfile, exerciseMatchesWorksOver, worksOverForExercise, worksOverForLick, worksOverSummary, type JamProfile, type WorksOverId } from '../licks/worksOver'

interface Filters { level: 'all' | Level; type: string; tech: string; worksOver?: 'all' | 'jam' | WorksOverId; fav: boolean }
const NO_FILTER: Filters = { level: 'all', type: 'all', tech: 'all', worksOver: 'all', fav: false }
const r12 = (n: number) => ((n % 12) + 12) % 12

/** A chord name moved from one key to another (A7 written in A, played in C → C7). */
function moveChord(name: string, from: string, to: string) {
  const d = r12(pc(to) - pc(from))
  return name.replace(/([A-G][#b]?)/g, (m: string) => spell(pc(m) + d, to))
}

/** The exercise library. `group` keeps it to one section (Technique, Theory on the neck, …); `suggest` shows today's picks on top. */
export function ExerciseBrowser({ group, suggest = true }: { group?: string; suggest?: boolean } = {}) {
  const inst = useInstrument()
  const all = useMemo(() => exerciseCatalog(inst), [inst])
  const [f, setF] = usePersist<Filters>('exFilter', NO_FILTER)
  const [favs, setFavs] = usePersist<string[]>('exFav', [])
  const [code, setCode] = usePersist<string>('exCode', all.find(e => e.start)?.code ?? all[0].code)
  const [keys, setKeys] = usePersist<Record<string, string>>('exKeys', {})
  const [semis, setSemis] = usePersist<Record<string, number>>('exSemi', {})
  const [tempos, setTempos] = usePersist<Record<string, number>>('exBpm', {})
  const [soundPick, setSoundPick] = usePersist<'auto' | SoundId>('exSound', 'auto')
  const [countIn, setCountIn] = usePersist('exCountIn', true)
  const [metro, setMetro] = usePersist('exClick', true)
  const [loop, setLoop] = usePersist('exLoop', false)
  const [burst, setBurst] = usePersist<BurstConfig>('exBurst', { on: false, stepBpm: 5, steps: 4, reps: 1, restBars: 1 })
  useEffect(() => {
    const f = (e: Event) => {
      const next = (e as CustomEvent<Filters>).detail
      if (next) setF({ ...NO_FILTER, ...next })
    }
    addEventListener('kg-exfilter', f)
    return () => removeEventListener('kg-exfilter', f)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // a link (search, Learn) can ask for one exercise: show it even if the filters would hide it
  useEffect(() => {
    const show = (c: string) => {
      if (c.startsWith('type:')) {
        const type = c.slice(5)
        const first = all.find(e => e.type === type && e.start) ?? all.find(e => e.type === type)
        if (first) { setF({ ...NO_FILTER, type }); setCode(first.code) }
      } else if (all.some(e => e.code === c)) { setF(NO_FILTER); setCode(c) }
    }
    const c = takePendingExercise()
    if (c) show(c)
    return onOpenExercise(show)
  }, [all]) // eslint-disable-line react-hooks/exhaustive-deps

  const jam = useMemo(() => currentJamProfile(), [])
  const inGroup = (type: string) => !group || EX_TYPES.find(t => t.id === type)?.group === group
  // a type picked in another section doesn't empty this one
  const type = f.type !== 'all' && f.type !== 'start' && !inGroup(f.type) ? 'all' : f.type
  const worksOver = f.worksOver ?? 'all'
  const list = useMemo(() => all.filter(e =>
    inGroup(e.type) &&
    (f.level === 'all' || e.level === f.level) &&
    (type === 'all' || (type === 'start' ? !!e.start : e.type === type)) &&
    (f.tech === 'all' || e.tech.includes(f.tech)) &&
    exerciseMatchesWorksOver(e, worksOver, jam) &&
    (!f.fav || favs.includes(e.code))), [all, f, favs, group, type, worksOver, jam]) // eslint-disable-line react-hooks/exhaustive-deps
  const idx = Math.max(0, list.findIndex(e => e.code === code))
  const ex: Exercise | undefined = list[idx]
  useEffect(() => { if (ex && ex.code !== code) setCode(ex.code) }, [ex, code, setCode])

  const typeCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of all) m.set(e.type, (m.get(e.type) ?? 0) + 1)
    return m
  }, [all])
  const techsHere = useMemo(() => TECHS.filter(t => all.some(e => e.tech.includes(t.id))), [all])
  const groups = useMemo(() => [...new Set(EX_TYPES.map(t => t.group))].filter(g => !group || g === group).map(g => ({ g, types: EX_TYPES.filter(t => t.group === g && typeCounts.has(t.id)) })), [typeCounts, group])

  const sugg = useMemo(() => suggestExercises(all, inst.id === 'guitar'), [all, inst.id])
  const showSugg = (c: string) => {
    setF(NO_FILTER); setCode(c)
    setTimeout(() => document.querySelector('[data-win="ex-pick"]')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60)
  }
  const suggWin = (
    <Win id="ex-sugg" title="Suggested for you" className="panel">
      <div className="ex-sugg">
        {sugg.map(s => (
          <button key={s.ex.code} className={`ex-sugg-card${s.ex.code === code ? ' on' : ''}`} onClick={() => showSugg(s.ex.code)}>
            <span className="small muted">{s.why}</span>
            <b>{s.ex.name}</b>
            <span className="small muted">{LEVELS[s.ex.level]} · {EX_TYPES.find(t => t.id === s.ex.type)?.label ?? s.ex.type}</span>
          </button>
        ))}
      </div>
      <span className="small muted">Or pick a section above, or find any of the {all.length} exercises below.</span>
    </Win>
  )
  if (!ex) {
    return (
      <div className="stack ex-browser">
        <WinArea area="exercises">
          <Win id="ex-find" title="Filter" className="panel" bodyClass="stack ex-controls">
            <FilterBar f={f} setF={setF} groups={groups} techs={techsHere} typeCounts={typeCounts} jam={jam} />
            <p className="notice" style={{ margin: 0 }}>No exercises match those filters{f.fav ? ' (favourites only is on)' : ''}.</p>
            <button className="btn" onClick={() => setF(NO_FILTER)}>Show all exercises</button>
          </Win>
        </WinArea>
      </div>
    )
  }
  const go = (d: number) => setCode(list[(idx + d + list.length) % list.length].code)
  const random = () => { if (list.length > 1) { let j = idx; while (j === idx) j = Math.floor(Math.random() * list.length); setCode(list[j].code) } }
  const fav = favs.includes(ex.code)
  const isDefaultFilter = f.level === 'all' && f.type === 'all' && f.tech === 'all' && worksOver === 'all' && !f.fav
  const filters = (
    <>
      <FilterBar f={f} setF={setF} groups={groups} techs={techsHere} typeCounts={typeCounts} jam={jam} />
      <div className="ex-count row">
        <span><b>Exercise {idx + 1}</b> of {list.length}</span>
        <button className="btn sm" onClick={random} disabled={list.length < 2}><Ico n="dice" /> Random</button>
        <button className="btn sm ghost" onClick={() => setF(NO_FILTER)} disabled={isDefaultFilter} aria-label="Clear the filters">↺ Clear</button>
        <label className="ex-check"><input type="checkbox" checked={f.fav} onChange={e => setF({ ...f, fav: e.target.checked })} /> Favourites only</label>
      </div>
    </>
  )
  const controls = (
    <>
      <div className="ex-pick">
        <button className="btn" onClick={() => go(-1)} aria-label="Previous exercise">‹</button>
        <select className="select" value={ex.code} onChange={e => setCode(e.target.value)} aria-label="Exercise">
          {list.map(e => <option key={e.code} value={e.code}>{e.code} · {e.name}</option>)}
        </select>
        <button className="btn" onClick={() => go(1)} aria-label="Next exercise">›</button>
        <button className={`btn ex-star${fav ? ' on' : ''}`} aria-pressed={fav} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}
          onClick={() => setFavs(fav ? favs.filter(c => c !== ex.code) : [...favs, ex.code])}>{fav ? '★' : '☆'}</button>
      </div>
    </>
  )
  return (
    <div className="stack ex-browser" style={{ gap: 10 }}>
      <ExerciseView key={ex.code + inst.id + inst.tuning.id} ex={ex} controls={controls} filters={filters} top={suggest ? suggWin : null}
        root={keys[ex.code] ?? ex.key ?? 'C'} setRoot={k => { setKeys({ ...keys, [ex.code]: k }); setSemis({ ...semis, [ex.code]: 0 }) }}
        semi={semis[ex.code] ?? 0} setSemi={n => setSemis({ ...semis, [ex.code]: n })} jam={jam}
        bpm={tempos[ex.code] ?? ex.bpm} setBpm={b => setTempos({ ...tempos, [ex.code]: b })}
        soundPick={soundPick} setSoundPick={setSoundPick}
        countIn={countIn} setCountIn={setCountIn} metro={metro} setMetro={setMetro} loop={loop} setLoop={setLoop}
        burst={burst} setBurst={setBurst} />
    </div>
  )
}

function FilterBar({ f, setF, groups, techs, typeCounts, jam }: { f: Filters; setF: (f: Filters) => void; groups: { g: string; types: typeof EX_TYPES }[]; techs: typeof TECHS; typeCounts: Map<string, number>; jam: JamProfile | null }) {
  return (
    <div className="ex-filters">
      <label className="field">
        <span>Difficulty</span>
        <select className="select" value={String(f.level)} onChange={e => setF({ ...f, level: e.target.value === 'all' ? 'all' : (Number(e.target.value) as Level) })}>
          <option value="all">All levels</option>
          {[1, 2, 3, 4].map(l => <option key={l} value={l}>{LEVELS[l]}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Type</span>
        <select className="select" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>
          <option value="all">Everything</option>
          <option value="start">Start here (the essentials)</option>
          {groups.map(({ g, types }) => (
            <optgroup key={g} label={g}>{types.map(t => <option key={t.id} value={t.id}>{t.label} ({typeCounts.get(t.id)})</option>)}</optgroup>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Technique</span>
        <select className="select" value={f.tech} onChange={e => setF({ ...f, tech: e.target.value })}>
          <option value="all">Any technique</option>
          {techs.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Works over</span>
        <select className="select" value={f.worksOver ?? 'all'} onChange={e => setF({ ...f, worksOver: e.target.value as 'all' | 'jam' | WorksOverId })} data-testid="ex-works-over">
          <option value="all">Any groove</option>
          {jam && jam.chordSymbols.length > 0 && (
            <option value="jam">Fits my Jam ({jam.chordSymbols.slice(0, 3).join('–')} in {jam.tonic}{jam.minor ? 'm' : ''})</option>
          )}
          {WORKS_OVER_TAGS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </label>
    </div>
  )
}

interface ViewProps {
  ex: Exercise; controls: ReactNode; filters: ReactNode; top?: ReactNode; root: string; setRoot: (k: string) => void
  semi: number; setSemi: (n: number) => void; jam: JamProfile | null
  bpm: number; setBpm: (b: number) => void
  soundPick: 'auto' | SoundId; setSoundPick: (s: 'auto' | SoundId) => void
  countIn: boolean; setCountIn: (v: boolean) => void; metro: boolean; setMetro: (v: boolean) => void; loop: boolean; setLoop: (v: boolean) => void
  burst: BurstConfig; setBurst: (b: BurstConfig) => void
}

function ExerciseView({ ex, controls, filters, top, root: rootPref, setRoot, semi, setSemi, jam, bpm, setBpm, soundPick, setSoundPick, countIn, setCountIn, metro, setMetro, loop, setLoop, burst, setBurst }: ViewProps) {
  const inst = useInstrument()
  const keyList = useMemo(() => keysFor(ex, inst), [ex, inst])
  const root = ex.key ? (keyList.includes(rootPref) ? rootPref : keyList.includes(ex.key) ? ex.key : keyList[0] ?? ex.key) : 'C'
  const effectiveRoot = ex.key ? shiftKeyName(root, semi, !!ex.minor) : undefined
  const rawSong: Song | null = useMemo(() => { try { return ex.make({ root, inst, bpm }) } catch { return null } }, [ex, root, inst, bpm])
  const song: Song | null = useMemo(() => (rawSong && semi !== 0 ? transposeSong(rawSong, semi, { inst }) : rawSong), [rawSong, semi, inst])
  useScreenInfo('exercise', { label: `Exercise ${ex.code} "${ex.name}"${effectiveRoot ? ` in ${keyName(effectiveRoot, ex.minor)}` : ''} at ${bpm} BPM`, summary: `In Exercises, looking at ${ex.code} "${ex.name}" (${LEVELS[ex.level]}, ${EX_TYPES.find(t => t.id === ex.type)?.label ?? ex.type}): ${ex.about}${effectiveRoot ? ` Key ${keyName(effectiveRoot, ex.minor)}.` : ''} Tempo ${bpm} BPM (suggested ${ex.bpm}).` })
  const track = song?.tracks[0]
  const flat = useMemo(() => (track ? flatten(track) : []), [track])
  const states = useMemo(() => new Uint8Array(flat.length), [flat])
  const meter = song?.meter ?? ex.meter ?? 4
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [count, setCount] = useState(0)
  const [status, setStatus] = useState('')
  const [liveBpm, setLiveBpm] = useState<number | null>(null)
  const player = useRef<TabPlayer | null>(null)
  const burstRef = useRef<{ steps: BurstStep[]; idx: number } | null>(null)
  const inputKind = rig() === 'pedal' ? 'pedal' : 'mic'
  const [bestBpm, setBestBpm] = useState<number | null>(() => bestBpmFor(ex.code, inputKind))
  const teacherGoal = tempoGoalFor(ex.code)
  useEffect(() => { setBestBpm(bestBpmFor(ex.code, inputKind)) }, [ex.code, inputKind])
  const sound: SoundId = soundPick === 'auto' ? activeSound(soundForProgram(track?.program)) : soundPick
  useEffect(() => () => { burstRef.current = null; player.current?.stop() }, [])
  useEffect(() => { burstRef.current = null; player.current?.stop(); setPlaying(false); setCount(0); setAt(0); setLiveBpm(null); setStatus('') }, [song])
  useEffect(() => { void loadSound(sound) }, [sound])

  const start = (from = at >= flat.length - 1 ? 0 : at) => {
    if (!flat.length) return
    const p = (player.current ??= new TabPlayer())
    if (burst.on) {
      const steps = planBurstSteps(bpm, burst)
      const launch = (stepIdx: number, startFrom: number) => {
        const step = steps[stepIdx]
        burstRef.current = { steps, idx: stepIdx }
        p.stop()
        p.sound = sound
        p.meter = meter
        p.click = metro
        p.countIn = stepIdx === 0 ? (countIn ? meter : 0) : step.restBeforeBars * meter
        const label = `Burst ${stepIdx + 1}/${steps.length} (${step.bpm} BPM)`
        p.onCount = n => {
          setCount(n)
          setStatus(n ? (stepIdx > 0 ? `${label} · rest bar (${n})` : `Count-in: ${n}`) : label)
        }
        p.onStep = i => setAt(i)
        p.onEnd = () => {
          const cur = burstRef.current
          if (cur && cur.idx + 1 < cur.steps.length) {
            setAt(0)
            launch(cur.idx + 1, 0)
          } else {
            const top = steps[steps.length - 1].bpm
            const isPb = recordBestBpm(ex.code, top, inputKind)
            setBestBpm(bestBpmFor(ex.code, inputKind))
            burstRef.current = null
            setLiveBpm(null)
            setPlaying(false)
            setStatus(`Burst finished (reached ${top} BPM${isPb ? ' · new personal best!' : ''}). Tap Play to go again.`)
            setAt(0)
          }
        }
        setLiveBpm(step.bpm)
        setPlaying(true)
        setStatus(p.countIn ? (stepIdx > 0 ? `${label} · rest bar…` : 'Count-in…') : label)
        p.play(flat, startFrom, step.bpm, flat.length, undefined)
      }
      launch(0, from)
      return
    }
    burstRef.current = null
    setLiveBpm(null)
    p.stop()
    p.sound = sound
    p.meter = meter
    p.click = metro
    p.countIn = countIn ? meter : 0
    p.onCount = n => { setCount(n); setStatus(n ? `Count-in: ${n}` : 'Playing') }
    p.onStep = i => setAt(i)
    p.onEnd = () => { setPlaying(false); setStatus('Finished. Tap Play to hear it again, or play along so the app listens.'); setAt(0) }
    p.play(flat, from, bpm, flat.length, loop ? 0 : undefined)
    setPlaying(true)
    setStatus(countIn ? 'Count-in…' : 'Playing')
  }
  const stop = () => { burstRef.current = null; setLiveBpm(null); player.current?.stop(); setPlaying(false); setCount(0); setStatus('Stopped') }
  const restart = () => { setAt(0); if (playing) start(0) }
  const seek = (i: number) => { setAt(i); if (playing) start(i) }
  const tapNote = (i: number, n: SongNote | null) => {
    const ns = n ? [n] : flat[i]?.step.notes ?? []
    const ctx = audio(); void ctx.resume()
    ns.forEach((x, k) => playNote(x.midi, ctx.currentTime + 0.02 + k * 0.015, 0.75, undefined, { sound }))
    seek(i)
  }

  const activeRoot = effectiveRoot ?? root
  // chord shown on the card: the last chord at or before the playhead, else the exercise's chord in this key
  const chordNow = useMemo(() => {
    for (let i = Math.min(at, flat.length - 1); i >= 0; i--) if (flat[i].step.chord) return flat[i].step.chord!
    if (ex.chord && ex.key) return moveChord(ex.chord, ex.key, activeRoot)
    return ex.key ? keyName(activeRoot, ex.minor) : ''
  }, [at, flat, ex, activeRoot])
  const bar = flat[Math.min(at, flat.length - 1)]?.bar ?? 0
  const flats = keyPrefersFlats(activeRoot, !!ex.minor)
  const lick = ex.lick ? lickById(ex.lick) : undefined

  // the neck: every note numbered in the order it's first played; for chords, the shape under the playhead
  const neck = useMemo(() => {
    const order = new Map<string, number>()
    // chords, double stops and picked chord patterns show the shape under the playhead instead of numbered notes
    const chordy = flat.some(fs => fs.step.notes.length >= 2) || ['fingerstyle', 'melodic', 'strumming', 'chords', 'barre', 'power'].includes(ex.type)
    for (const fs of flat) for (const n of fs.step.notes) { const k = `${n.string}:${n.fret}`; if (!order.has(k)) order.set(k, order.size + 1) }
    const frets = flat.flatMap(fs => fs.step.notes.map(n => n.fret))
    const hi = Math.max(4, ...frets)
    const fretted = frets.filter(x => x > 0)
    const lo = fretted.length ? Math.min(...fretted) : 0
    let from = Math.max(0, lo - 1), to = Math.min(22, hi + 1)
    if (to - from < 5) to = Math.min(22, from + 5)
    if (from <= 2) from = 0
    // where each shape starts: at each chord name, or at each bar when there are none
    const named = flat.some(fs => fs.step.chord)
    const starts = flat.map((fs, i) => (named ? !!fs.step.chord || i === 0 : i === 0 || fs.bar !== flat[i - 1].bar))
    return { order, chordy, from, to, starts }
  }, [flat, ex.type])
  const rootPc = ex.key ? pc(activeRoot) : -1
  const capo = track?.capo ?? 0
  const live = new Set((flat[at]?.step.notes ?? []).map(n => `${n.string}:${n.fret}`))
  const shapeAt = useMemo(() => {
    if (!neck.chordy || !flat.length) return null
    let i = Math.min(at, flat.length - 1)
    while (i > 0 && !neck.starts[i]) i--
    const out = new Set<string>()
    for (let j = i; j < flat.length && (j === i || !neck.starts[j]); j++) flat[j].step.notes.forEach(n => out.add(`${n.string}:${n.fret}`))
    return out
  }, [at, flat, neck])
  const markFor = (midi: number, s: number, fret: number): Mark | null => {
    const k = `${s}:${fret}`
    if (shapeAt) {
      if (!shapeAt.has(k)) return null
      return { label: '', role: live.has(k) && playing ? 'live' : r12(midi + capo) === rootPc ? 'root' : 'chord' }
    }
    const n = neck.order.get(k)
    if (!n) return null
    return { label: String(n), role: live.has(k) && playing ? 'live' : r12(midi + capo) === rootPc ? 'root' : 'scale' }
  }

  const buildDoc = (withLoop = false): SongDoc | null => {
    if (!song || !track) return null
    const lastBar = Math.max(0, track.bars.length - 1)
    return {
      id: `ex:${ex.code}:${activeRoot}:${semi}:${inst.id}:${inst.tuning.id}`,
      title: `${ex.code} · ${song.title}`,
      source: 'lesson',
      inst: inst.id,
      ...(ex.key ? { key: { root: activeRoot, minor: !!ex.minor } } : {}),
      song: { ...song, tempo: bpm },
      ...(withLoop ? { loop: { from: 0, to: lastBar } } : {}),
      updated: Date.now(),
    }
  }

  const playAlong = async () => {
    const doc = buildDoc(false)
    if (!doc) return
    player.current?.stop()
    try { await saveSong(doc) } catch { /* it still opens */ }
    openInPlay(doc)
  }

  const loopSpeedRamp = async () => {
    const doc = buildDoc(true)
    if (!doc || !track) return
    player.current?.stop()
    const lastBar = Math.max(0, track.bars.length - 1)
    const startSpeed = burst.on
      ? Math.max(0.45, Math.min(0.9, Math.round(((bpm - burst.stepBpm) / Math.max(40, bpm)) * 20) / 20))
      : 0.7
    const stepAmt = burst.on && burst.stepBpm >= 10 ? 0.1 : 0.05
    try { await saveSong(doc) } catch { /* it still opens */ }
    openInPlay(doc)
    playAction({
      mode: 'time',
      loop: { from: 0, to: lastBar },
      speed: startSpeed,
      trainer: { on: true, start: startSpeed, step: stepAmt, target: 1, pass: 90, ramp: true },
    })
  }

  const progDiagrams = useMemo(() => (track ? progressionFromTrack(track, inst) : []), [track, inst])
  const activeProgIdx = progDiagrams.findIndex(d => d.stepIndices?.includes(at))
  const worksTags = useMemo(() => worksOverForExercise(ex), [ex])
  const matchingLick = useMemo(() => {
    if (lick) return lick
    return LICKS.find(l => l.must && worksOverForLick(l).some(t => worksTags.includes(t)) && (!ex.key || (l.minor ?? false) === !!ex.minor))
      ?? LICKS.find(l => l.must && worksOverForLick(l).some(t => worksTags.includes(t)))
  }, [lick, worksTags, ex.key, ex.minor])
  const stepTranspose = (delta: number) => {
    const nextSemi = Math.max(-11, Math.min(11, semi + delta))
    if (ex.key) {
      const target = shiftKeyName(root, nextSemi, !!ex.minor)
      if (keyList.includes(target)) { setRoot(target); return }
    }
    setSemi(nextSemi)
  }
  const matchJam = () => {
    if (!jam) return
    if (ex.key && keyList.includes(jam.tonic)) { setRoot(jam.tonic); return }
    const d = r12(pc(jam.tonic) - pc(root))
    setSemi(d > 6 ? d - 12 : d)
  }
  const shownBpm = liveBpm ?? bpm
  const keyTag = ex.key ? `${keyName(activeRoot, ex.minor)}${capo ? ` · Capo ${capo}` : ''}` : semi !== 0 ? `${semi > 0 ? `+${semi}` : semi} st` : ''
  const head = (
    <div className="ex-card-head">
      <span className={`ex-chord${!chordNow && !count ? ' ex-name' : ''}`}>{count > 0 ? <span className="ex-count-in">{count}</span> : chordNow || ex.name}</span>
      <span className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        {keyTag && <span className="key-tag">{keyTag}</span>}
        <span className="small muted">{ex.kind} <b>{ex.code}</b> · {shownBpm} BPM{bestBpm ? ` · Best ${bestBpm}` : ''}{capo && !keyTag ? ` · Capo ${capo}` : ''}</span>
      </span>
    </div>
  )
  const misfit = <p className="notice">This one doesn't fit your {inst.noun} in this key. Try another key, or the next exercise.</p>
  return (
    <>
      {top}
      <Win id="ex-find" title="Find an exercise" className="panel ex-controls" bodyClass="stack">
      {filters}
      </Win>
      <Win id="ex-pick" title="Play it" className="panel ex-controls" bodyClass="stack">
      {controls}
      <p className="ex-desc"><b>{LEVELS[ex.level]}</b> · {EX_TYPES.find(t => t.id === ex.type)?.label} · {ex.about}</p>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="lick-works small">Works over: {worksOverSummary(worksTags, 3)}</span>
      </div>
      <div className="ex-settings">
        {ex.key ? (
          <label className="field">
            <span>Key</span>
            <select className="select" value={semi === 0 ? root : activeRoot} onChange={e => {
              const target = e.target.value
              if (keyList.includes(target)) setRoot(target)
              else { const d = r12(pc(target) - pc(root)); setSemi(d > 6 ? d - 12 : d) }
            }}>
              {keyList.map(k => <option key={k} value={k}>{keyName(k, ex.minor)}</option>)}
              {!keyList.includes(activeRoot) && <option value={activeRoot}>{keyName(activeRoot, ex.minor)}</option>}
            </select>
          </label>
        ) : <div className="field"><span>Key</span><span className="ex-nokey">{semi !== 0 ? `Shifted ${semi > 0 ? `+${semi}` : semi} st` : 'Any (no key)'}</span></div>}
        <div className="field">
          <span>Transpose</span>
          <span className="zoom-btns" role="group" aria-label="Transpose exercise">
            <button className="btn sm" data-testid="ex-transpose-down" onClick={() => stepTranspose(-1)} aria-label="Transpose down">−</button>
            <span className="small tabular" style={{ minWidth: 34, textAlign: 'center' }}>{ex.key ? keyName(activeRoot, ex.minor) : `${semi > 0 ? `+${semi}` : semi} st`}</span>
            <button className="btn sm" data-testid="ex-transpose-up" onClick={() => stepTranspose(1)} aria-label="Transpose up">+</button>
            {semi !== 0 && <button className="btn sm ghost" data-testid="ex-transpose-reset" onClick={() => setSemi(0)} aria-label="Reset transpose">↺</button>}
            {jam && ex.key && pc(activeRoot) !== pc(jam.tonic) && (
              <button className="btn sm" data-testid="ex-match-jam" onClick={matchJam} title={`Transpose to Jam key (${jam.tonic}${jam.minor ? 'm' : ''})`}>Jam: {jam.tonic}{ex.minor ? 'm' : ''}</button>
            )}
          </span>
        </div>
        <label className="field">
          <span>Guitar sound</span>
          <select className="select" value={soundPick} onChange={e => setSoundPick(e.target.value as 'auto' | SoundId)}>
            <option value="auto">Auto</option>
            {allSounds().map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <label className="field ex-tempo">
          <span>Tempo: <b>{bpm}</b> BPM{bpm !== ex.bpm ? <button className="link-btn" onClick={e => { e.preventDefault(); setBpm(ex.bpm) }}> (reset to {ex.bpm})</button> : null}</span>
          <input type="range" min={30} max={240} step={1} value={bpm} onChange={e => setBpm(Number(e.target.value))} aria-label="Tempo" />
          {teacherGoal && (
            <span className="small ex-teacher-goal" data-testid="ex-teacher-goal">
              {teacherGoal.teacher}'s goal: {teacherGoal.goal} BPM (start {teacherGoal.start}){bestBpm ? ` · your clean best ${bestBpm}` : ''}
              {bestBpm && bestBpm >= teacherGoal.goal ? ' · goal reached' : ''}
            </span>
          )}
        </label>
      </div>
      <div className="ex-transport">
        <button className={`btn primary${playing ? ' on' : ''}`} onClick={() => (playing ? stop() : start())} disabled={!song}>{playing ? '■ Stop' : '▶ Play'}</button>
        <button className="btn" onClick={restart} aria-label="Back to the start"><Ico n="back" /></button>
        <label className="ex-check"><input type="checkbox" checked={countIn} onChange={e => setCountIn(e.target.checked)} /> Count-in</label>
        <label className="ex-check"><input type="checkbox" checked={metro} onChange={e => setMetro(e.target.checked)} /> Metronome</label>
        <label className="ex-check"><input type="checkbox" checked={!burst.on && loop} disabled={burst.on} onChange={e => setLoop(e.target.checked)} /> Loop</label>
        <label className="ex-check" title="Step the tempo up automatically each pass with optional rest bars"><input type="checkbox" checked={burst.on} onChange={e => setBurst({ ...burst, on: e.target.checked })} /> Burst</label>
      </div>
      {burst.on && (
        <div className="ex-burst" role="group" aria-label="Burst mode settings">
          <label className="field">
            <span>Step</span>
            <select className="select" value={burst.stepBpm} onChange={e => setBurst({ ...burst, stepBpm: Number(e.target.value) })}>
              {[5, 10, 15].map(n => <option key={n} value={n}>+{n} BPM</option>)}
            </select>
          </label>
          <label className="field">
            <span>Steps</span>
            <select className="select" value={burst.steps} onChange={e => setBurst({ ...burst, steps: Number(e.target.value) })}>
              {[3, 4, 5, 6].map(n => <option key={n} value={n}>{n} steps</option>)}
            </select>
          </label>
          <label className="field">
            <span>Reps/step</span>
            <select className="select" value={burst.reps} onChange={e => setBurst({ ...burst, reps: Number(e.target.value) })}>
              {[1, 2, 3].map(n => <option key={n} value={n}>{n}×</option>)}
            </select>
          </label>
          <label className="field">
            <span>Rest between</span>
            <select className="select" value={burst.restBars} onChange={e => setBurst({ ...burst, restBars: Number(e.target.value) })}>
              <option value={0}>None</option>
              <option value={1}>1 bar</option>
              <option value={2}>2 bars</option>
            </select>
          </label>
          <span className="small muted ex-burst-summary">{bpm} → {Math.min(240, bpm + (burst.steps - 1) * burst.stepBpm)} BPM</span>
        </div>
      )}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn primary" onClick={() => void playAlong()} disabled={!song}>Play along (it listens)</button>
        <button className="btn" onClick={() => void loopSpeedRamp()} disabled={!song} data-testid="ex-loop-ramp" title="Opens in Play on a full loop in In time with Speed trainer starting slow and ramping up as you score 90%+">⟲ Loop + Speed ramp</button>
        {(!bestBpm || bpm > bestBpm) && (
          <button className="btn" onClick={() => { if (recordBestBpm(ex.code, bpm, inputKind)) { setBestBpm(bestBpmFor(ex.code, inputKind)); setStatus(`Logged clean best: ${bpm} BPM`) } }} data-testid="ex-log-bpm">✓ Log {bpm} BPM</button>
        )}
        {lick?.must ? (
          <button className="btn" data-testid="ex-to-licks" onClick={() => learnGo({ licks: lick.id })}><Ico n="book" /> How to play it, step by step</button>
        ) : matchingLick ? (
          <button className="btn" data-testid="ex-to-licks" onClick={() => openLicksInKey(ex.key ? activeRoot : 'all', !!ex.minor, { worksOver: worksTags[0] })}>Must-know licks →</button>
        ) : null}
        <button className="btn ghost" data-testid="ex-to-songs" onClick={() => openSongsInKey(ex.key ? keyOptionId(activeRoot, !!ex.minor) : 'all')}>
          Songs{ex.key ? ` in ${keyName(activeRoot, ex.minor)}` : ''} →
        </button>
      </div>
      </Win>
      <Win id="ex-neck" title="On the neck" className="panel ex-card" bodyClass="stack">
        {head}
        {song && track ? (
          <>
            {progDiagrams.length > 0 && (
              <ProgressionDiagrams
                items={progDiagrams}
                activeIndex={activeProgIdx}
                tuning={track.tuning}
                capo={capo}
                size={0.78}
                onSelect={it => { if (it.stepIndices?.length) seek(it.stepIndices[0]) }}
              />
            )}
            <Fretboard tuning={track.tuning} fromFret={neck.from} toFret={neck.to} markFor={markFor} zoomId="exercise" compact
              onTap={m => { const ctx = audio(); void ctx.resume(); playNote(m + capo, ctx.currentTime + 0.01, 0.75, undefined, { sound }) }} />
          </>
        ) : misfit}
      </Win>
      <Win id="ex-tab" title="Tab" className="panel ex-card">
        {song && track ? (
          <>
            <TabView track={track} mode="fret" flats={flats} cursor={at} playing={playing} states={states} version={0} spans={[]}
              onTap={tapNote} counts meter={meter} />
            <input className="ex-seek" type="range" min={0} max={Math.max(0, flat.length - 1)} value={Math.min(at, flat.length - 1)} onChange={e => seek(Number(e.target.value))} aria-label="Where to start" />
            <div className="row small muted" style={{ justifyContent: 'space-between' }}>
              <span>Tap to hear & seek · {meter}/4</span>
              <span>Bar {bar + 1} / {track.bars.length}</span>
            </div>
            <p className="small ex-status" role="status">{status || (capo ? `Capo on fret ${capo}: fret numbers count from the capo.` : 'Ready')}</p>
          </>
        ) : misfit}
      </Win>
      {song && track && (
        <ExerciseHand
          track={track}
          flat={flat}
          at={at}
          playing={playing}
          onTogglePlay={() => (playing ? stop() : start(at))}
          onStep={i => tapNote(i, flat[i]?.step.notes[0] ?? null)}
        />
      )}
    </>
  )
}

/** The floating hand card over an exercise (Learn → Exercises): where your fingers go for the note you're on, and the next shift. */
function ExerciseHand({
  track,
  flat,
  at,
  playing,
  onTogglePlay,
  onStep,
}: {
  track: SongTrack
  flat: FlatStep[]
  at: number
  playing: boolean
  onTogglePlay: () => void
  onStep: (idx: number) => void
}) {
  const inst = useInstrument()
  const shown = useShownCards('learn')
  const names = useMemo(() => track.tuning.map((t, i) => {
    const n = pcName(t % 12, false)
    return i === track.tuning.length - 1 && track.tuning.filter(x => x % 12 === t % 12).length > 1 ? n.toLowerCase() : n
  }), [track.tuning])
  const playableIdx = useMemo(
    () => flat.map((f, i) => (f.step.notes.some(n => n.tech !== 'x') ? i : -1)).filter(i => i >= 0),
    [flat],
  )
  const hands = useMemo(() => handGroups(flat, { inst: inst.id, stringNames: names }), [flat, inst.id, names])
  const live = useMemo(() => liveHandState(flat, hands, Math.max(0, at), names), [flat, hands, at, names])
  const active = shown.includes('hand') && !!live

  useEffect(() => {
    if (!active) {
      clearFloat('exercise-hand')
      return
    }
    publishFloat('exercise-hand', { ownsHandCard: true })
    return () => clearFloat('exercise-hand')
  }, [active])

  if (!active || !live) return null
  const curPos = Math.max(0, playableIdx.findIndex(i => i >= at))
  const stepBy = (delta: number) => {
    if (!playableIdx.length) return
    const nextPos = Math.max(0, Math.min(playableIdx.length - 1, curPos + delta))
    onStep(playableIdx[nextPos])
  }
  return (
    <FingerBox
      where="learn"
      group={live.group}
      next={live.nextGroup}
      beatsToShift={live.beatsToShift}
      expected={flat[at]?.step.notes ?? []}
      nowNotes={live.nowNotes}
      nextNotes={live.nextNotes}
      holdNotes={live.holdNotes}
      prePosition={live.prePosition}
      cue={live.cue}
      nStr={track.tuning.length}
      stringNames={names}
      stepControls={playableIdx.length > 0 ? {
        onPrev: () => stepBy(-1),
        onNext: () => stepBy(1),
        onTogglePlay,
        playing,
        canPrev: curPos > 0,
        canNext: curPos < playableIdx.length - 1,
        label: `${curPos + 1}/${playableIdx.length}`,
      } : undefined}
      onHide={() => toggleCard('learn', 'hand')}
    />
  )
}
