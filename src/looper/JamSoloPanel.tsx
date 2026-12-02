// Smart Key & Style Recognition + Suggested Famous/Signature Licks + Floating 3D Ghost Hand Follow!
//   - Automatically detects Key, Mode, Bar-by-Bar Chords, and Style/Vibe from your recorded loop (editable any time)
//   - Shows a live Pentatonic / Chord-Tone Fretboard locked to your loop
//   - Suggests matching Must-Know & Legendary Guitarist Licks transposed right into your loop's key
//   - Tapping any lick loads it MUTED BY DEFAULT into the Floating 3D Ghost Hand stepping in sync with your loop
//     & Speed slider (with a 1-tap "🔊 Hear Lick" preview button + "Open in Play"!)
//   - Includes "🎲 Solo Idea" dice & "✨ Send to Create Studio"
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../audio/engine'
import { playNote } from '../audio/pluck'
import { Fretboard, type Mark } from '../components/Fretboard'
import { openFloatingCard, publishFloat } from '../float/bus'
import { singleStepToLiveHand } from '../hand/voicingHand'
import { lickSong, parseLick, type LickEvent } from '../licks/notation'
import type { LickDef } from '../licks/library'
import { openCreate, openInPlay } from '../nav'
import { KEYS, midiName, pc } from '../theory/notes'
import { scaleInfo } from '../theory/scales'
import { LOOP_VIBES, randomSoloIdea, suggestedLicksForLoop, type LoopVibeId } from './harmonyDetect'
import type { LoopStation } from './station'

const STD_TUNING = [40, 45, 50, 55, 59, 64]

export function JamSoloPanel({
  st,
  tuning = STD_TUNING,
  onMsg,
}: {
  st: LoopStation
  tuning?: number[]
  onMsg: (m: string) => void
}) {
  const det = st.s.detected
  const key = det?.key ?? st.beat.key ?? 'E'
  const minor = det?.minor ?? st.beat.minor ?? true
  const vibe: LoopVibeId = det?.vibe ?? 'rock'
  const chordsKey = det?.chords?.length ? det.chords.join('|') : `${key}${minor ? 'm' : ''}`
  const chords = useMemo(() => chordsKey.split('|'), [chordsKey])

  const [selectedLickId, setSelectedLickId] = useState<string | null>(null)
  const [hearLick, setHearLick] = useState(false)
  const [stepIdx, setStepIdx] = useState(0)
  const [soloIdea, setSoloIdea] = useState<string>(() => randomSoloIdea())
  const lastStepPlayed = useRef(-1)
  const lastPubRef = useRef('')

  const suggestions = useMemo(
    () => suggestedLicksForLoop({ key, minor, vibe }, 12),
    [key, minor, vibe],
  )

  const activeEntry = useMemo(
    () => suggestions.find(s => s.lick.id === selectedLickId) ?? suggestions[0] ?? null,
    [suggestions, selectedLickId],
  )

  const parsedEvents = useMemo<{ events: LickEvent[]; totalBeats: number; shift: number } | null>(() => {
    if (!activeEntry) return null
    try {
      const p = parseLick(activeEntry.lick.tab, tuning.length)
      const totalBeats = p.events.reduce((a, e) => a + e.dur, 0)
      return { events: p.events, totalBeats: Math.max(1, totalBeats), shift: activeEntry.shift }
    } catch {
      return null
    }
  }, [activeEntry, tuning.length])

  // Shift frets safely onto the neck (0..20)
  const shiftFret = (fret: number, shift: number) => {
    if (fret === 0 && shift === 0) return 0
    let f = fret + shift
    while (f < 0) f += 12
    while (f > 20) f -= 12
    return f
  }

  // Step the selected lick in exact sync with the Looper clock & Speed slider!
  useEffect(() => {
    if (!st.playing || !selectedLickId || !parsedEvents || !parsedEvents.events.length) return
    let raf = 0
    const tick = () => {
      if (st.playing && selectedLickId) {
        const beatNow = Math.max(0, st.barNow() * 4)
        const pos = beatNow % parsedEvents.totalBeats
        let acc = 0
        let idx = 0
        for (let k = 0; k < parsedEvents.events.length; k++) {
          if (pos >= acc && pos < acc + parsedEvents.events[k].dur) { idx = k; break }
          acc += parsedEvents.events[k].dur
        }
        setStepIdx(prev => (prev === idx ? prev : idx))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [st, st.playing, parsedEvents, selectedLickId])

  // Optional 1-tap "Hear Lick" audio preview (MUTED by default so player hears their own guitar!)
  useEffect(() => {
    if (!hearLick || !st.playing || !parsedEvents || !selectedLickId) { lastStepPlayed.current = -1; return }
    if (lastStepPlayed.current === stepIdx) return
    lastStepPlayed.current = stepIdx
    const ev = parsedEvents.events[stepIdx]
    if (!ev || !ev.notes.length) return
    const now = audio().currentTime
    for (const n of ev.notes) {
      if (n.tech === 'x') continue
      const f = shiftFret(n.fret, parsedEvents.shift)
      const midi = (tuning[n.string] ?? STD_TUNING[n.string] ?? 40) + f
      playNote(midi, now, 0.55)
    }
  }, [hearLick, st.playing, stepIdx, parsedEvents, selectedLickId, tuning])

  const scaleId = minor ? (vibe === 'blues' ? 'minor blues' : vibe === 'funk' || vibe === 'jazz' ? 'dorian' : 'minor pentatonic') : 'major pentatonic'
  const scaleSet = useMemo(() => new Set<number>(scaleInfo(key, scaleId).pcs), [key, scaleId])
  const keyPcs = useMemo(() => [...scaleSet], [scaleSet])
  const setSpeedCb = useCallback((s: number) => st.setSpeed(s), [st])
  const rootPc = pc(key)
  const bpmRounded = Math.round(st.beat.bpm)
  const curSpeed = st.s.speed ?? 1

  // Publish live Key, Tempo, Speed, and Floating 3D Ghost Hand pose onto the 'loop' float screen!
  useEffect(() => {
    const barIdx = Math.max(0, Math.floor(st.barNow())) % Math.max(1, chords.length)
    const sig = `${key}|${minor ? 1 : 0}|${chordsKey}|${bpmRounded}|${curSpeed}|${selectedLickId ?? ''}|${stepIdx}|${hearLick ? 1 : 0}|${barIdx}|${tuning.join(',')}`
    if (lastPubRef.current === sig) return
    lastPubRef.current = sig

    const evs = parsedEvents?.events ?? []
    const curEv = evs[stepIdx % Math.max(1, evs.length)]
    const nextEv = evs[(stepIdx + 1) % Math.max(1, evs.length)]
    const shift = parsedEvents?.shift ?? 0
    const allNotes = evs.flatMap(e => e.notes).filter(n => n.tech !== 'x').map(n => ({ string: n.string, fret: shiftFret(n.fret, shift) }))
    const active = (curEv?.notes ?? []).filter(n => n.tech !== 'x').map(n => ({ string: n.string, fret: shiftFret(n.fret, shift) }))
    const next = (nextEv?.notes ?? []).filter(n => n.tech !== 'x').map(n => ({ string: n.string, fret: shiftFret(n.fret, shift) }))

    const liveHand = selectedLickId && activeEntry && allNotes.length
      ? singleStepToLiveHand({
          label: `${activeEntry.lick.name} (${key}${minor ? 'm' : ''})`,
          boxNotes: allNotes,
          active: active.length ? active : allNotes.slice(0, 1),
          next,
          nStr: tuning.length,
          cue: hearLick ? '🔊 Playing lick audio — tap Mute to solo silently' : '🔇 Visual Hand Guide (muted) — follow along over your loop!',
        })
      : undefined

    publishFloat('loop', {
      title: `Looper · ${key}${minor ? 'm' : ''}`,
      tuning,
      chordNow: chords[barIdx] ?? chords[0],
      chordNext: chords.length > 1 ? chords[(barIdx + 1) % chords.length] : undefined,
      keyPcs,
      keyName: `${key} ${minor ? 'Minor Pentatonic' : 'Major Pentatonic'}`,
      bpm: bpmRounded,
      speed: curSpeed,
      setSpeed: setSpeedCb,
      liveHand,
    })
  }, [st, key, minor, chords, chordsKey, keyPcs, bpmRounded, curSpeed, setSpeedCb, tuning, parsedEvents, stepIdx, selectedLickId, activeEntry, hearLick])

  const followLickInHand = (lick: LickDef) => {
    setSelectedLickId(lick.id)
    setStepIdx(0)
    setHearLick(false) // muted by default!
    openFloatingCard('hand', 'loop')
    if (!st.playing && st.hasAudio()) st.start(0)
    onMsg(`Loaded "${lick.name}" in ${key}${minor ? 'm' : ''} onto the Floating 3D Hand (muted — follow visually over your loop!).`)
  }

  const openLickInPlayTab = (lick: LickDef, shift: number) => {
    const parsed = parseLick(lick.tab, tuning.length)
    const song = lickSong(parsed.events, {
      tuning,
      shift,
      title: `${lick.name} (${key}${minor ? 'm' : ''})`,
      tempo: Math.round(st.beat.bpm),
    })
    openInPlay({
      id: `loop-lick-${lick.id}`,
      title: song.title,
      artist: lick.style,
      source: 'jam',
      song,
      updated: Date.now(),
    })
  }

  const sendToCreate = () => {
    st.useBeat({ ...st.beat, key, minor })
    openCreate({ tab: 'write', tonic: key, bpm: Math.round(st.beat.bpm) })
  }

  const activeFrets = useMemo(() => {
    if (!selectedLickId || !parsedEvents) return new Set<string>()
    const ev = parsedEvents.events[stepIdx]
    return new Set((ev?.notes ?? []).filter(n => n.tech !== 'x').map(n => `${n.string}:${shiftFret(n.fret, parsedEvents.shift)}`))
  }, [selectedLickId, parsedEvents, stepIdx])

  const markFor = (midi: number, s: number, f: number): Mark | null => {
    const p = ((midi % 12) + 12) % 12
    if (activeFrets.has(`${s}:${f}`)) return { label: midiName(midi).replace(/\d+$/, ''), role: 'look' }
    if (p === rootPc) return { label: midiName(midi).replace(/\d+$/, ''), role: 'root' }
    if (scaleSet.has(p)) return { label: midiName(midi).replace(/\d+$/, ''), role: 'scale' }
    return null
  }

  return (
    <div className="stack" style={{ gap: 10 }} data-testid="lp-jam-solo" data-tour="looper-harmony">
      {/* Detected Key / Style / Chords Control Strip */}
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          className="btn sm primary"
          onClick={() => {
            const res = st.analyzeTrack()
            onMsg(res ? `Detected ${res.key}${res.minor ? 'm' : ''} (${res.vibe}) — licks & fretboard updated!` : 'Record Track 1 (or load a practice clip) to auto-detect key & style.')
          }}
          data-testid="lp-detect-btn"
        >
          🎯 Detect Key & Style
        </button>

        <select
          className="select sm"
          style={{ width: 'auto' }}
          value={key}
          onChange={e => st.setDetected({ key: e.target.value, chords: [`${e.target.value}${minor ? 'm' : ''}`] })}
          aria-label="Loop key"
          data-testid="lp-key-select"
        >
          {KEYS.map(k => <option key={k} value={k}>Key: {k}</option>)}
        </select>

        <div className="seg small" role="group" aria-label="Major or minor">
          <button aria-pressed={minor} onClick={() => st.setDetected({ minor: true, chords: [`${key}m`] })}>Minor</button>
          <button aria-pressed={!minor} onClick={() => st.setDetected({ minor: false, chords: [key] })}>Major</button>
        </div>

        <select
          className="select sm"
          style={{ width: 'auto' }}
          value={vibe}
          onChange={e => st.setDetected({ vibe: e.target.value as LoopVibeId })}
          aria-label="Loop style"
          data-testid="lp-vibe-select"
        >
          {LOOP_VIBES.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
        </select>

        <span className="small muted">Chords: <b>{chords.join(' → ')}</b></span>
      </div>

      {/* Live Pentatonic & Lick-Highlight Fretboard */}
      <Fretboard tuning={tuning} fromFret={0} toFret={15} compact markFor={markFor} />

      {/* Suggested Famous & Must-Know Licks for This Loop */}
      <div className="stack" style={{ gap: 6 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <b className="small">🎸 Suggested Licks in {key}{minor ? 'm' : ''} (tap any lick → Floating 3D Hand follows your loop)</b>
          {selectedLickId && activeEntry && (
            <div className="row" style={{ gap: 5 }}>
              <button
                className={`chip${hearLick ? ' on' : ''}`}
                style={{ fontSize: 11 }}
                onClick={() => setHearLick(h => !h)}
                data-testid="lp-lick-hear"
              >
                {hearLick ? '🔊 Lick Audio ON' : '🔇 Muted (Visual Only)'}
              </button>
              <button className="btn sm ghost" onClick={() => openLickInPlayTab(activeEntry.lick, activeEntry.shift)}>
                Open in Play ↗
              </button>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 6 }}>
          {suggestions.slice(0, 8).map(({ lick, shift }) => {
            const on = selectedLickId === lick.id
            return (
              <div
                key={lick.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: on ? '1.5px solid var(--accent)' : '1px solid var(--line)',
                  background: on ? 'rgba(245,158,11,0.12)' : 'rgba(255,255,255,0.03)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
                data-testid={`lp-lick-${lick.id}`}
              >
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 4 }}>
                  <b className="small" style={{ lineHeight: 1.25 }}>{lick.name}</b>
                  <span className="small muted" style={{ fontSize: 10, whiteSpace: 'nowrap' }}>Lv {lick.level}</span>
                </div>
                <span className="small muted" style={{ fontSize: 11 }}>{lick.style} · {lick.kind}</span>
                <div className="row" style={{ gap: 4, marginTop: 2 }}>
                  <button
                    className={`btn sm ${on ? 'primary' : ''}`}
                    style={{ flex: 1, fontSize: 11, padding: '4px 6px' }}
                    onClick={() => followLickInHand(lick)}
                    data-testid={`lp-lick-hand-${lick.id}`}
                  >
                    ✋ {on ? 'Following' : '3D Hand'}
                  </button>
                  <button
                    className="btn sm ghost"
                    style={{ fontSize: 11, padding: '4px 6px' }}
                    onClick={() => openLickInPlayTab(lick, shift)}
                    title="Open full interactive tab in Play"
                  >
                    Tab ↗
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Solo Idea Dice + Send to Create Studio */}
      <div
        className="row"
        style={{
          gap: 8,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 10px',
          borderRadius: 10,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid var(--line)',
        }}
      >
        <div className="row" style={{ gap: 8, alignItems: 'center', flex: 1, minWidth: 200 }}>
          <button
            className="btn sm"
            onClick={() => setSoloIdea(cur => randomSoloIdea(cur))}
            data-testid="lp-solo-dice"
          >
            🎲 Solo Idea
          </button>
          <span className="small" style={{ lineHeight: 1.35 }}>{soloIdea}</span>
        </div>
        <button className="btn sm primary" onClick={sendToCreate} data-testid="lp-send-create">
          ✨ Send to Create Studio
        </button>
      </div>
    </div>
  )
}
