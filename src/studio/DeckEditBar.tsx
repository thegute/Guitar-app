// The beat maker's edit row (owner 2026-11-29): Undo that keeps undoing + Redo, Clear (pick pads → "Clear these" for this
// loop or the whole song, or "Clear all"), Erase (tap a pad = that sound gone; hold a pad while it plays = only the hits
// under the play line), Count-in and Click, and after you tap a beat in: Tighten (Straight / Swing / Human) + Undo last
// pass. Hold any button on the beat maker for a one-line explanation (useHoldTips).
// Logic lives in clearTools.ts; this file only wires it to the deck so Gemini's BeatMakerDeck stays as it was.
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { usePersist } from '../components/Controls'
import { haptic } from '../audio/tapFeel'
import { Ico } from '../components/Icon'
import { totalSteps, type Beat } from './beat'
import { clearEverything, clearTracks, clearVoices, eraseAt, tighten, TIGHTEN_LABEL, voicesWithHits, type ClearScope, type TightenMode } from './clearTools'
import { findLaneTrack, laneTrackId, type GrooveDeckState, type GrooveLaneId } from './groovebox'
import type { StudioTransport } from './transport'
import { VoiceInSheet } from './VoiceInSheet'
import { station, stationMade } from '../looper/station'

type SetBeat = (next: Beat | ((b: Beat) => Beat), remember?: boolean) => void
type MelodicLane = Exclude<GrooveLaneId, 'drums'>
export type EditTool = null | 'select' | 'erase'
const LANE_NAME: Record<MelodicLane, string> = { bass: 'Bass', chords: 'Chords', lead: 'Lead' }

/** clear the deck's clip slots too, so switching scenes doesn't bring cleared hits back */
function clearClips(d: GrooveDeckState, what: { voices?: string[]; lanes?: GrooveLaneId[]; all?: boolean }, scope: ClearScope): GrooveDeckState {
  const lanes: GrooveLaneId[] = what.all ? ['drums', 'bass', 'chords', 'lead'] : what.lanes ?? (what.voices ? ['drums'] : [])
  const clips = { ...d.clips }
  for (const lane of lanes) {
    const slot = d.playingClip[lane] >= 0 ? d.playingClip[lane] : d.activeScene
    clips[lane] = d.clips[lane].map((c, i) => {
      if (!c || (scope === 'loop' && i !== slot)) return c
      if (lane === 'drums') {
        const vs = what.voices && !what.all ? new Set(what.voices) : null
        return { ...c, rows: c.rows?.map(r => (!vs || vs.has(r.voice) ? { ...r, steps: r.steps.map(() => 0) } : r)) }
      }
      return { ...c, notes: [] }
    })
  }
  return { ...d, clips }
}

export interface DeckEdit {
  tool: EditTool
  selected: Set<string>
  /** drum pad pressed: true when the edit tools used the press (no sound, no recording) */
  drumDown: (voice: string, e: React.PointerEvent) => boolean
  /** a note / chord pad pressed on a melodic lane: true when Erase used it */
  notesDown: (lane: MelodicLane, midis: number[]) => boolean
  countIn: number
  bar: ReactNode
}

export function useDeckEdit(o: {
  beat: Beat; setBeat: SetBeat; deck: GrooveDeckState; setDeck: (d: GrooveDeckState | ((d: GrooveDeckState) => GrooveDeckState)) => void
  t: StudioTransport; playing: boolean; recording: boolean
  undo: () => void; redo?: () => void; canUndo: boolean; canRedo: boolean
  play: (countIn?: number) => void; stop: () => void
}): DeckEdit {
  const { beat, setBeat, deck, setDeck, t, playing, recording } = o
  const [tool, setTool] = useState<EditTool>(null)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [scope, setScope] = useState<ClearScope>('loop')
  const [countIn, setCountIn] = usePersist<number>('deckCountIn', 4)
  const [click, setClick] = usePersist<boolean>('deckClick', false)
  const [justRec, setJustRec] = useState(false)
  const [msg, setMsg] = useState('')
  const [voiceIn, setVoiceIn] = useState<null | 'beatbox' | 'hum'>(null)
  /** recorded loops (the guitar / 4-track looper) that still play after Clear all: they're kept, but can be muted */
  const [loopsLeft, setLoopsLeft] = useState<number[]>([])
  useEffect(() => { t.click = click }, [t, click])
  // after a tap-in take: offer Tighten until something else happens
  const wasRec = useRef(recording)
  useEffect(() => {
    if (wasRec.current && !recording) setJustRec(true)
    if (recording) setJustRec(false)
    wasRec.current = recording
  }, [recording])
  useEffect(() => { if (!msg) return; const id = setTimeout(() => setMsg(''), 3200); return () => clearTimeout(id) }, [msg])

  // a clear that also changes the deck's clip slots is one undo step for both: the deck is remembered next to each beat
  const snaps = useRef(new WeakMap<Beat, GrooveDeckState>())
  const deckNow = useRef(deck)
  deckNow.current = deck
  useEffect(() => {
    const d = snaps.current.get(beat)
    if (d && d !== deckNow.current) setDeck(d)
  }, [beat, setDeck])
  const commit = useCallback((nb: Beat, nd: GrooveDeckState) => {
    snaps.current.set(beat, deck)
    snaps.current.set(nb, nd)
    setBeat(nb)
    setDeck(nd)
  }, [beat, deck, setBeat, setDeck])

  const clearSelected = () => {
    const voices = [...selected]
    if (!voices.length) return
    commit(clearVoices(beat, voices, scope), clearClips(deck, { voices }, scope))
    setMsg(`Cleared ${voices.length === 1 ? 'that pad' : `${voices.length} pads`} ${scope === 'song' ? 'in the whole song' : 'in this loop'}. Undo brings it back.`)
    setSelected(new Set())
  }
  const clearLane = (lane: MelodicLane) => {
    const id = findLaneTrack(beat, lane)?.id ?? laneTrackId(lane)
    commit(clearTracks(beat, [id], scope), clearClips(deck, { lanes: [lane] }, scope))
    setMsg(`Cleared the ${LANE_NAME[lane]} part ${scope === 'song' ? 'in the whole song' : 'in this loop'}.`)
  }
  const clearAll = () => {
    commit(clearEverything(beat, scope), clearClips(deck, { all: true }, scope))
    // owner 2026-11-29: after Clear all "a weird sound was still playing": cut the notes already ringing, and say
    // which recorded loops still play (they're recordings, so they're kept; one tap mutes them)
    t.hush()
    const st = stationMade() ? station() : null
    setLoopsLeft(st ? [0, 1, 2, 3].filter(i => st.loopOf(i) && !st.s.tracks[i].mute) : [])
    setMsg(scope === 'song' ? 'Cleared everything in every part. Undo brings it back.' : 'Cleared this loop. Undo brings it back.')
    setSelected(new Set())
  }
  const done = () => { setTool(null); setSelected(new Set()) }

  // Erase: hold a pad while it plays = rub out the hits under the play line (one undo step for the whole hold)
  const hold = useRef<{ timer: number; iv: number; pushed: boolean; voice: string; long: boolean } | null>(null)
  const endHold = useCallback(() => {
    const h = hold.current
    if (!h) return
    clearTimeout(h.timer); clearInterval(h.iv)
    hold.current = null
    if (!h.long) {
      // a tap: that sound gone from this loop
      setBeat(b => clearVoices(b, [h.voice], 'loop'))
      setMsg(`${h.voice} cleared from this loop.`)
    }
  }, [setBeat])
  useEffect(() => {
    if (tool !== 'erase') return
    addEventListener('pointerup', endHold); addEventListener('pointercancel', endHold)
    return () => { removeEventListener('pointerup', endHold); removeEventListener('pointercancel', endHold); endHold() }
  }, [tool, endHold])

  const drumDown = (voice: string, e: React.PointerEvent): boolean => {
    if (!tool) return false
    e.preventDefault()
    haptic('light')
    if (tool === 'select') {
      setSelected(s => { const n = new Set(s); if (n.has(voice)) n.delete(voice); else n.add(voice); return n })
      return true
    }
    const h = { timer: 0, iv: 0, pushed: false, voice, long: false }
    hold.current = h
    h.timer = window.setTimeout(() => {
      h.long = true
      if (!t.playing) { setMsg('Press Play first, then hold a pad to rub out just the hits under the line.'); return }
      const n = totalSteps(beat)
      h.iv = window.setInterval(() => {
        const step = ((t.step % n) + n) % n
        setBeat(b => { const nb = eraseAt(b, voice, step); if (nb !== b) h.pushed = true; return nb }, !h.pushed)
      }, 25)
    }, 320)
    return true
  }
  const notesDown = (lane: MelodicLane, midis: number[]): boolean => {
    if (tool !== 'erase') return tool === 'select'
    const id = findLaneTrack(beat, lane)?.id ?? laneTrackId(lane)
    setBeat(b => ({ ...b, tracks: b.tracks.map(tr => (tr.id === id ? { ...tr, notes: tr.notes.filter(nt => !midis.includes(nt.m)) } : tr)) }))
    setMsg('Those notes are gone from this loop.')
    return true
  }

  const lane = deck.activeLane
  const hits = voicesWithHits(beat)
  const bar = (
    <div className="gb-editbar" data-testid="gb-editbar">
      <div className="gb-edit-row">
        <button type="button" className="gb-hw-btn" onClick={o.undo} disabled={!o.canUndo} aria-label="Undo" data-testid="gb-undo"
          data-tip="Undo: takes back the last thing you did. Tap it again to keep going back.">
          <Ico n="undo" /> Undo
        </button>
        <button type="button" className="gb-hw-btn" onClick={() => o.redo?.()} disabled={!o.canRedo} aria-label="Redo" data-testid="gb-redo"
          data-tip="Redo: puts back what Undo took away.">
          <Ico n="redo" /> Redo
        </button>
        <button type="button" className={`gb-hw-btn${tool === 'select' ? ' accent-on' : ''}`} onClick={() => (tool === 'select' ? done() : (setTool('select'), setSelected(new Set())))}
          aria-pressed={tool === 'select'} data-testid="gb-clear"
          data-tip="Clear: tap the pads you want gone (they glow), then Clear these. Or Clear all.">
          <Ico n="trash" /> Clear
        </button>
        <button type="button" className={`gb-hw-btn${tool === 'erase' ? ' rec-on' : ''}`} onClick={() => (tool === 'erase' ? done() : setTool('erase'))}
          aria-pressed={tool === 'erase'} data-testid="gb-erase"
          data-tip="Erase: tap a pad to take that sound out. While it plays, hold a pad to rub out only the hits under the line.">
          <Ico n="x" /> Erase
        </button>
        <select className="gb-hw-btn gb-edit-sel" value={countIn} onChange={e => setCountIn(Number(e.target.value))} aria-label="Count-in" data-testid="gb-countin"
          data-tip="Count-in: clicks before Play starts, so you're ready.">
          <option value={0}>No count-in</option>
          <option value={4}>Count-in 4</option>
          <option value={8}>Count-in 8</option>
        </select>
        <button type="button" className={`gb-hw-btn${click ? ' accent-on' : ''}`} onClick={() => setClick(!click)} aria-pressed={click} data-testid="gb-click"
          data-tip="Click: a metronome tick on every beat while it plays.">
          <Ico n="timer" /> Click
        </button>
        <button type="button" className="gb-hw-btn" onClick={() => { o.stop(); setTool(null); setVoiceIn('beatbox') }} data-testid="gb-beatbox"
          data-tip="Beatbox it in: make Boom, Ka, Tss with your mouth for one loop; they become drum hits.">
          <Ico n="mic" /> Beatbox it
        </button>
        <button type="button" className="gb-hw-btn" onClick={() => { o.stop(); setTool(null); setVoiceIn('hum') }} data-testid="gb-hum"
          data-tip="Hum a bass line: hum over the beat for one loop; it becomes bass notes in the key.">
          <Ico n="music" /> Hum bass
        </button>
      </div>

      {voiceIn && (
        <VoiceInSheet kind={voiceIn} beat={beat} setBeat={b => setBeat(b)} t={t} play={o.play} stop={o.stop}
          bassInst={deck.laneInst.bass} onClose={said => { o.stop(); setVoiceIn(null); if (said) setMsg(said) }} />
      )}

      {tool === 'select' && (
        <div className="gb-edit-row gb-edit-panel" data-testid="gb-clear-panel">
          {lane === 'drums' ? (
            <span className="gb-edit-hint">{selected.size ? `${selected.size} pad${selected.size > 1 ? 's' : ''} picked` : hits.length ? 'Tap the pads to clear (they glow)' : 'Nothing to clear yet'}</span>
          ) : (
            <span className="gb-edit-hint">{LANE_NAME[lane]} part</span>
          )}
          <span className="gb-seg" role="group" aria-label="Clear where">
            <button type="button" aria-pressed={scope === 'loop'} onClick={() => setScope('loop')} data-testid="gb-scope-loop"
              data-tip="This loop: only the part you're working on.">This loop</button>
            <button type="button" aria-pressed={scope === 'song'} onClick={() => setScope('song')} data-testid="gb-scope-song"
              data-tip="Whole song: every part (A–D) and every scene slot.">Whole song</button>
          </span>
          {lane === 'drums'
            ? <button type="button" className="gb-hw-btn accent-on" disabled={!selected.size} onClick={clearSelected} data-testid="gb-clear-these">Clear these</button>
            : <button type="button" className="gb-hw-btn accent-on" onClick={() => clearLane(lane)} data-testid="gb-clear-lane">Clear {LANE_NAME[lane]}</button>}
          <button type="button" className="gb-hw-btn" onClick={clearAll} data-testid="gb-clear-all"
            data-tip="Clear all: drums and notes go; tempo, key and sounds stay. Undo brings it back.">Clear all</button>
          <button type="button" className="gb-hw-btn" onClick={done} data-testid="gb-clear-done">Done</button>
        </div>
      )}
      {loopsLeft.length > 0 && (
        <div className="gb-edit-row gb-edit-panel" data-testid="gb-loops-left">
          <span className="gb-edit-hint">Your recorded loop{loopsLeft.length > 1 ? 's' : ''} still play{loopsLeft.length > 1 ? '' : 's'} (track {loopsLeft.map(i => i + 1).join(', ')}). They're kept.</span>
          <button type="button" className="gb-hw-btn accent-on" data-testid="gb-mute-loops"
            onClick={() => { const st = station(); loopsLeft.forEach(i => st.setTrack(i, { mute: true })); setLoopsLeft([]); setMsg('Loops muted. Turn them back on in the Looper.') }}>Mute them</button>
          <button type="button" className="gb-hw-btn" onClick={() => setLoopsLeft([])}>Keep playing</button>
        </div>
      )}
      {tool === 'erase' && (
        <div className="gb-edit-row gb-edit-panel" data-testid="gb-erase-panel">
          <span className="gb-edit-hint">Tap a pad = that sound gone. {playing ? 'Hold a pad = rub out the hits under the line.' : 'Press Play, then hold a pad to rub out just some hits.'}</span>
          <button type="button" className="gb-hw-btn" onClick={done}>Done</button>
        </div>
      )}
      {(recording || justRec) && !tool && (
        <div className="gb-edit-row gb-edit-panel" data-testid="gb-tighten">
          <span className="gb-edit-hint">{recording ? 'Tap the pads. Each time round adds to the beat.' : 'How should it feel?'}</span>
          {(['straight', 'swing', 'human'] as TightenMode[]).map(m => (
            <button key={m} type="button" className="gb-hw-btn" onClick={() => { setBeat(b => tighten(b, m)); setMsg(`${TIGHTEN_LABEL[m]} feel.`) }} data-testid={`gb-tighten-${m}`}
              data-tip={m === 'straight' ? 'Straight: every hit even, no shuffle.' : m === 'swing' ? 'Swing: a shuffle feel on the in-between hits.' : 'Human: a touch of swing and natural loudness, so it doesn’t sound like a machine.'}>
              {TIGHTEN_LABEL[m]}
            </button>
          ))}
          <button type="button" className="gb-hw-btn" disabled={!o.canUndo} onClick={o.undo} data-testid="gb-undo-pass"
            data-tip="Undo last pass: takes out what you tapped the last time round.">Undo last pass</button>
        </div>
      )}
      {msg && <div className="gb-edit-msg" role="status" data-testid="gb-edit-msg">{msg}</div>}
    </div>
  )
  return { tool, selected, drumDown, notesDown, countIn, bar }
}

/** Hold any button (or control with data-tip / title) for ~half a second: a one-line explanation pops up, and that
 *  press doesn't count as a tap. */
const clampX = (x: number) => { const w = typeof innerWidth === 'number' ? innerWidth : 400; const half = Math.min(160, w / 2 - 12); return Math.max(12 + half, Math.min(x, w - 12 - half)) }

export function useHoldTips(ref: RefObject<HTMLElement | null>) {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let timer = 0
    let swallow = false
    const down = (e: PointerEvent) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tip],button[title],select[title]')
      if (!b || !el.contains(b)) return
      const text = b.dataset.tip || b.getAttribute('title') || ''
      if (!text) return
      const r = b.getBoundingClientRect()
      clearTimeout(timer)
      timer = window.setTimeout(() => { swallow = true; setTip({ text, x: r.left + r.width / 2, y: r.top }); haptic('light') }, 550)
    }
    const up = () => { clearTimeout(timer) }
    const clickCap = (e: MouseEvent) => { if (swallow) { e.stopPropagation(); e.preventDefault(); swallow = false } }
    el.addEventListener('pointerdown', down)
    addEventListener('pointerup', up); addEventListener('pointercancel', up)
    el.addEventListener('click', clickCap, true)
    return () => {
      clearTimeout(timer)
      el.removeEventListener('pointerdown', down)
      removeEventListener('pointerup', up); removeEventListener('pointercancel', up)
      el.removeEventListener('click', clickCap, true)
    }
  }, [ref])
  useEffect(() => { if (!tip) return; const id = setTimeout(() => setTip(null), 3500); return () => clearTimeout(id) }, [tip])
  return tip
    ? <div className="gb-holdtip" role="tooltip" data-testid="gb-holdtip" onClick={() => setTip(null)}
        style={{ left: clampX(tip.x), top: Math.max(60, tip.y - 8) }}>{tip.text}</div>
    : null
}

export function DeckEditBar({ edit }: { edit: DeckEdit }) { return <>{edit.bar}</> }
