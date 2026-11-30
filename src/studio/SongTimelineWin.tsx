// The Song timeline window (songTimeline.ts): your scenes in order, how many times each plays, its move, ▶ Play the song.
// "Keep my beat as…" stores what you've made in the beat maker into a scene first, so your own beat is in the song.
import { useEffect, useRef, useState } from 'react'
import { Ico } from '../components/Icon'
import type { Beat } from './beat'
import { NUM_SCENES, SCENE_LABELS, generateLaneClip, type GrooveDeckState, type GrooveLaneId } from './groovebox'
import { MOVES, loadSong, playSong, saveSong, sceneHasSound, songSeconds, type Move, type Song } from './songTimeline'
import type { StudioTransport } from './transport'

type SetBeat = (f: Beat | ((b: Beat) => Beat), remember?: boolean) => void
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

export function SongTimeline({ t, beat, setBeat, deck, setDeck, play, stop }: {
  t: StudioTransport; beat: Beat; setBeat: SetBeat; deck: GrooveDeckState; setDeck: (f: (d: GrooveDeckState) => GrooveDeckState) => void
  play: (countIn?: number) => void; stop: () => void
}) {
  const [song, setSongRaw] = useState<Song>(loadSong)
  const setSong = (s: Song) => { setSongRaw(s); saveSong(s) }
  const [now, setNow] = useState<{ i: number; pass: number } | null>(null)
  const [keepTo, setKeepTo] = useState(deck.activeScene)
  const [msg, setMsg] = useState('')
  const stopRef = useRef<(() => void) | null>(null)
  const base = useRef(beat)
  useEffect(() => () => { stopRef.current?.() }, [])

  const start = () => {
    // empty parts get made for you (drums, bass and chords in your key), the same as ▶ on an empty scene row
    const missing = [...new Set(song.sections.filter(s => !sceneHasSound(deck, s.scene)).map(s => s.scene))]
    let d = deck
    if (missing.length) {
      const clips = { ...deck.clips }
      for (const sc of missing) for (const lane of ['drums', 'bass', 'chords'] as GrooveLaneId[]) {
        const row = [...clips[lane]]; row[sc] = generateLaneClip(lane, beat, deck.scale, sc, lane === 'drums' ? beat.kit : deck.laneInst[lane]); clips[lane] = row
      }
      d = { ...deck, clips }
      setDeck(() => d)
      setMsg(`Made the empty parts for you: ${missing.map(sc => SCENE_LABELS[sc]).join(', ')}. Change them any time in Clips & Scenes.`)
    } else setMsg('')
    base.current = beat
    stopRef.current = playSong(t, song, beat, d, play, () => { stop(); setNow(null); setBeat(base.current, false) }, (i, pass) => setNow(i < 0 ? null : { i, pass }))
  }
  const halt = () => { stopRef.current?.(); stopRef.current = null; stop(); setNow(null); setBeat(base.current, false) }
  const keep = () => {
    // your beat (drums + each lane's notes) into one scene's four slots
    const lanes: GrooveLaneId[] = ['drums', 'bass', 'chords', 'lead']
    setDeck(d => {
      const clips = { ...d.clips }
      for (const lane of lanes) {
        const row = [...clips[lane]]
        if (lane === 'drums') row[keepTo] = beat.rows.some(r => r.steps.some(v => v > 0)) ? { id: `keep-${lane}-${keepTo}`, name: 'My beat', rows: beat.rows.map(r => ({ ...r, steps: [...r.steps] })) } : row[keepTo]
        else {
          const tr = beat.tracks.find(x => x.id === `gb-${lane}`)
          row[keepTo] = tr?.notes.length ? { id: `keep-${lane}-${keepTo}`, name: 'My part', notes: tr.notes.map(n => ({ ...n })), inst: tr.inst } : row[keepTo]
        }
        clips[lane] = row
      }
      return { ...d, clips }
    })
    setMsg(`Your beat is now the ${SCENE_LABELS[keepTo]} scene.`)
  }
  const edit = (i: number, p: Partial<(typeof song.sections)[number]>) => setSong({ sections: song.sections.map((s, k) => (k === i ? { ...s, ...p } : s)) })
  const move = (i: number, d: number) => { const a = [...song.sections]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setSong({ sections: a }) }

  return (
    <div className="stack song-tl" style={{ gap: 10 }} data-testid="song-timeline">
      <p className="small muted" style={{ margin: 0 }}>A song is parts in order: intro, verse, chorus… Each row is one part (a scene), how many times round it plays, and a move on it. The change between parts is what makes a beat a song.</p>
      <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        {now ? <button className="btn primary on" onClick={halt} data-testid="song-stop"><Ico n="stop" fill /> Stop</button>
          : <button className="btn primary" onClick={start} data-testid="song-play"><Ico n="play" fill /> Play the song</button>}
        <span className="small muted">{mmss(songSeconds(song, beat))} long</span>
      </div>
      {msg && <p className="small" role="status" style={{ margin: 0 }}>{msg}</p>}
      <ol className="song-sections">
        {song.sections.map((s, i) => (
          <li key={i} className={`song-sec${now?.i === i ? ' now' : ''}`} data-testid={`song-sec-${i}`}>
            <span className="song-num">{i + 1}</span>
            <select className="select" value={s.scene} onChange={e => edit(i, { scene: Number(e.target.value) })} aria-label={`Part ${i + 1}`} data-testid={`song-scene-${i}`}>
              {Array.from({ length: NUM_SCENES }, (_, k) => <option key={k} value={k}>{SCENE_LABELS[k]}{sceneHasSound(deck, k) ? '' : ' (empty)'}</option>)}
            </select>
            <span className="seg" role="group" aria-label="Times round">
              {[1, 2, 4].map(n => <button key={n} aria-pressed={s.times === n} onClick={() => edit(i, { times: n })}>×{n}</button>)}
            </span>
            <select className="select" value={s.move} onChange={e => edit(i, { move: e.target.value as Move })} aria-label={`Move on part ${i + 1}`} title={MOVES.find(m => m.id === s.move)?.hint} data-testid={`song-move-${i}`}>
              {MOVES.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <span className="song-btns">
              <button className="btn sm ghost" onClick={() => move(i, -1)} aria-label="Move up" disabled={i === 0}>↑</button>
              <button className="btn sm ghost" onClick={() => move(i, 1)} aria-label="Move down" disabled={i === song.sections.length - 1}>↓</button>
              <button className="btn sm ghost" onClick={() => setSong({ sections: song.sections.filter((_, k) => k !== i) })} aria-label="Take it out">✕</button>
            </span>
            {now?.i === i && <span className="small song-now">playing ({now.pass + 1}/{s.times})</span>}
          </li>
        ))}
      </ol>
      <button className="btn sm" onClick={() => setSong({ sections: [...song.sections, { scene: deck.activeScene, times: 2, move: 'none' }] })} data-testid="song-add"><Ico n="plus" /> Add a part</button>
      <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="small">Keep my beat as</span>
        <select className="select" value={keepTo} onChange={e => setKeepTo(Number(e.target.value))} aria-label="Which scene" data-testid="song-keep-to">
          {Array.from({ length: NUM_SCENES }, (_, k) => <option key={k} value={k}>{SCENE_LABELS[k]}</option>)}
        </select>
        <button className="btn sm" onClick={keep} data-testid="song-keep">Keep it there</button>
      </div>
      <p className="small muted" style={{ margin: 0 }}>Moves: {MOVES.filter(m => m.id !== 'none').map(m => `${m.label}: ${m.hint}`).join(' ')}</p>
    </div>
  )
}
