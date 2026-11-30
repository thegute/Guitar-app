// Beat ear training games (beatEar.ts): pick a game, 6 rounds, hear the beat as often as you like, answer, see the real
// grid. Learn → Explore → Ears and theory, and from the Making beats lessons.
import { useEffect, useRef, useState } from 'react'
import { Ico } from '../components/Icon'
import { playRecipe, type BeatRecipe } from '../course/beatRecipes'
import { BEAT_GAMES, ROUNDS, beatEarBest, makeRound, saveBeatEar, scoreRound, type BeatGame, type Round } from './beatEar'
import { bump, usePracticeTimer } from './progress'

const COUNT = ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a']

function Boxes({ on, set, label, show }: { on: number[]; set?: (s: number[]) => void; label: string; show?: number[] }) {
  return (
    <div className="be-row" role="group" aria-label={label}>
      <span className="small be-name">{label}</span>
      <div className="be-boxes">
        {COUNT.map((c, i) => {
          const sel = on.includes(i), right = show?.includes(i)
          return (
            <button key={i} className={`be-box${i % 4 === 0 ? ' beat' : ''}${sel ? ' on' : ''}${show ? (right && sel ? ' good' : right ? ' miss' : sel ? ' bad' : '') : ''}`}
              disabled={!set} onClick={() => set?.(sel ? on.filter(x => x !== i) : [...on, i].sort((a, b) => a - b))}
              aria-pressed={sel} aria-label={`${label} box ${i + 1} (${c})`} data-testid={`be-${label.toLowerCase()}-${i}`}>
              <span>{c}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function BeatEar({ onExit, start }: { onExit: () => void; start?: BeatGame }) {
  const [game, setGame] = useState<BeatGame | null>(start ?? null)
  const [n, setN] = useState(0)
  const [seed] = useState(() => Math.floor(Math.random() * 1e6))
  const [round, setRound] = useState<Round | null>(null)
  const [given, setGiven] = useState<string | null>(null)
  const [boxes, setBoxes] = useState<{ kick: number[]; snare: number[] }>({ kick: [], snare: [] })
  const [checked, setChecked] = useState<number | null>(null)
  const [total, setTotal] = useState(0)
  const [playingWhich, setPlaying] = useState<'' | 'a' | 'b'>('')
  const stopRef = useRef<(() => void) | null>(null)
  const [best, setBest] = useState(beatEarBest)
  usePracticeTimer('ear', !!game, false)
  useEffect(() => () => stopRef.current?.(), [])
  useEffect(() => {
    if (!game) return
    setRound(makeRound(game, seed + n * 7919))
    setGiven(null); setBoxes({ kick: [], snare: [] }); setChecked(null)
  }, [game, n]) // eslint-disable-line react-hooks/exhaustive-deps

  const stop = () => { stopRef.current?.(); stopRef.current = null; setPlaying('') }
  const hear = (rc: BeatRecipe, which: 'a' | 'b') => {
    stop()
    const h = playRecipe(rc, { loops: 2 })
    stopRef.current = h.stop
    setPlaying(which)
    const secs = (rc.bars * 16 * 2 * 60) / rc.bpm / 4
    setTimeout(() => setPlaying(p => (p === which ? '' : p)), secs * 1000 + 200)
  }

  if (!game) {
    return (
      <div className="stack beat-ear" style={{ gap: 10 }} data-testid="beat-ear">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>Beat ear training</h2>
          <button className="btn sm ghost" onClick={onExit}>← Back</button>
        </div>
        <p className="small muted" style={{ margin: 0 }}>Hear a groove and know what's in it: the skill that lets you copy any beat from a song. Use headphones or a good speaker.</p>
        {BEAT_GAMES.map(g => (
          <button key={g.id} className="tool" onClick={() => { setGame(g.id); setN(0); setTotal(0) }} data-testid={`be-game-${g.id}`}>
            <b>{g.title}</b>
            <span className="small muted">{g.sub}{best[g.id] !== undefined ? ` · best ${best[g.id]}%` : ''}</span>
          </button>
        ))}
      </div>
    )
  }
  const meta = BEAT_GAMES.find(g => g.id === game)!
  if (n >= ROUNDS) {
    const pct = Math.round((total / ROUNDS) * 100)
    return (
      <div className="stack beat-ear" style={{ gap: 10 }} data-testid="be-done">
        <h2 style={{ margin: 0 }}>{meta.title}: {pct}%</h2>
        <p style={{ margin: 0 }}>{pct >= 85 ? 'Great ears. Try the next game, or this one again to make it automatic.' : pct >= 60 ? 'Getting there. Play each beat a few more times and count along out loud.' : 'This one is hard at first. Count "1 e & a" out loud while it plays and tap your foot on the kick.'}</p>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn primary" onClick={() => { setN(0); setTotal(0) }}>Again</button>
          <button className="btn" onClick={() => { setGame(null); setBest(beatEarBest()) }}>Other games</button>
        </div>
      </div>
    )
  }
  if (!round) return null
  const check = () => {
    stop()
    const s = scoreRound(round, round.game === 'kick' ? boxes.kick : round.game === 'rebuild' ? boxes : given ?? '')
    setChecked(s)
    setTotal(t => t + s)
    bump('beatEar')
    if (n === ROUNDS - 1) saveBeatEar(game, Math.round(((total + s) / ROUNDS) * 100))
  }
  const ready = round.game === 'kick' ? boxes.kick.length > 0 : round.game === 'rebuild' ? boxes.kick.length + boxes.snare.length > 0 : !!given
  const ans = round.answer
  return (
    <div className="stack beat-ear" style={{ gap: 10 }} data-testid="be-round">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <b>{meta.title}</b>
        <span className="small muted">Round {n + 1} of {ROUNDS}</span>
        <button className="btn sm ghost" onClick={() => { stop(); setGame(null) }}>← Games</button>
      </div>
      <p className="small" style={{ margin: 0 }}>{meta.sub}</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className={`btn${playingWhich === 'a' ? ' on' : ' primary'}`} onClick={() => (playingWhich === 'a' ? stop() : hear(round.a, 'a'))} data-testid="be-play">
          <Ico n={playingWhich === 'a' ? 'stop' : 'play'} fill /> {round.b ? 'Play A' : 'Play it'}
        </button>
        {round.b && <button className={`btn${playingWhich === 'b' ? ' on' : ' primary'}`} onClick={() => (playingWhich === 'b' ? stop() : hear(round.b!, 'b'))} data-testid="be-play-b"><Ico n={playingWhich === 'b' ? 'stop' : 'play'} fill /> Play B</button>}
        <span className="small muted">{round.a.bpm} BPM</span>
      </div>
      {round.choices && (
        <div className="row be-choices" style={{ gap: 6, flexWrap: 'wrap' }}>
          {round.choices.map(c => (
            <button key={c} className={`btn${given === c ? ' on' : ''}${checked !== null ? (c === ans ? ' good' : given === c ? ' bad' : '') : ''}`} disabled={checked !== null}
              onClick={() => setGiven(c)} aria-pressed={given === c} data-testid={`be-choice-${c}`}>{c}</button>
          ))}
        </div>
      )}
      {(round.game === 'kick' || round.game === 'rebuild') && (
        <div className="stack" style={{ gap: 4 }}>
          <Boxes label="Kick" on={boxes.kick} set={checked === null ? k => setBoxes(b => ({ ...b, kick: k })) : undefined}
            show={checked !== null ? (Array.isArray(ans) ? ans : (ans as { kick: number[] }).kick) : undefined} />
          {round.game === 'rebuild' && <Boxes label="Snare" on={boxes.snare} set={checked === null ? s2 => setBoxes(b => ({ ...b, snare: s2 })) : undefined}
            show={checked !== null ? (ans as { snare: number[] }).snare : undefined} />}
        </div>
      )}
      {checked === null
        ? <button className="btn primary" disabled={!ready} onClick={check} data-testid="be-check">Check</button>
        : (
          <div className="stack" style={{ gap: 6 }} data-testid="be-result">
            <p style={{ margin: 0 }}><b>{checked >= 0.99 ? 'Right!' : checked > 0.5 ? 'Close.' : 'Not this time.'}</b> {typeof ans === 'string' ? `It's ${ans}.` : 'Green = right, red = extra, gold outline = missed.'} {round.game === 'style' ? `(${round.a.name})` : ''}</p>
            <button className="btn primary" onClick={() => setN(x => x + 1)} data-testid="be-next">{n === ROUNDS - 1 ? 'See your score' : 'Next'}</button>
          </div>
        )}
    </div>
  )
}
