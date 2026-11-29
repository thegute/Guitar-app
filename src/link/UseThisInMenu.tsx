// Universal "Use this in…" menu for any musical idea (key, scale, progression, riff, Voice Studio take, or song).
// Opens tools as floating popups by default (with ↗ Full Screen option) and shares the musical context cleanly.
import { useEffect, useRef, useState } from 'react'
import { openFloatingCard, type CardId } from '../float/bus'
import { learnGo } from '../nav'
import type { Go } from '../learn/path'
import { addToPracticeQueue, publishNowContext } from './sessionContext'
import { applyToolPreset } from './courseLinks'

export interface UseThisInProps {
  source: string
  label?: string
  keyRoot: string
  minor?: boolean
  scale?: string
  chords?: string[]
  style?: string
  bpm?: number
  queueId?: string
  queueGo?: Go
}

export function UseThisInMenu({
  source,
  label = 'Use this in…',
  keyRoot,
  minor = false,
  scale,
  chords = [],
  style = 'rock',
  bpm = 95,
  queueId,
  queueGo,
}: UseThisInProps) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false)
    }
    addEventListener('pointerdown', onDown)
    return () => removeEventListener('pointerdown', onDown)
  }, [open])

  const sc = scale ?? (minor ? 'minor pentatonic' : 'major')

  const share = () => {
    publishNowContext({ key: keyRoot, minor, scale: sc, chords, style, bpm, source })
    applyToolPreset({ keyRoot, minor, scaleId: sc, bpm, strumStyle: style, improvStyle: style })
  }

  const openTarget = (cardId: CardId | null, fullGo: Go, name: string, fullScreen = false) => {
    share()
    setOpen(false)
    if (!fullScreen && cardId) {
      openFloatingCard(cardId)
      setNote(`Opened ${name}`)
      window.setTimeout(() => setNote(''), 2200)
    } else {
      learnGo(fullGo)
    }
  }

  const items: { id: string; name: string; cardId: CardId | null; go: Go }[] = [
    { id: 'improv', name: 'Melodic Improv Gym', cardId: 'improv-gym', go: { jam: 'improv' } },
    { id: 'strum', name: 'AI Strum Machine', cardId: 'strum', go: { jam: 'strum' } },
    { id: 'beats', name: 'AI Beat Maker', cardId: 'beats', go: { jam: 'beats' } },
    { id: 'looper', name: '4-Track Looper', cardId: 'looper', go: { jam: 'loop' } },
    { id: 'voice', name: 'Voice Studio', cardId: 'voice-studio', go: { jam: 'beats' } },
    { id: 'fretgame', name: 'Fretboard Game', cardId: 'fretgame', go: { tool: 'fretgame' } },
    { id: 'speedlab', name: 'Speed Builder Lab', cardId: 'speedlab', go: { learn: 'exercises' } },
    { id: 'targets', name: 'Target Notes', cardId: null, go: { tool: 'targets' } },
    { id: 'fills', name: 'Fills Workshop', cardId: null, go: { tool: 'fills' } },
  ]

  return (
    <div className="use-in-wrap" ref={wrap}>
      <button
        type="button"
        className={`btn sm${open ? ' primary' : ''}`}
        onClick={() => setOpen(v => !v)}
        data-testid="use-this-in-btn"
      >
        {label}
      </button>
      {note && <span className="small muted" style={{ marginLeft: 6 }}>{note}</span>}
      {open && (
        <div className="use-in-pop" role="menu" data-testid="use-this-in-menu">
          <div className="small muted" style={{ padding: '4px 6px', borderBottom: '1px solid var(--hairline)' }}>
            {keyRoot} {minor ? 'minor' : 'major'} · {bpm} BPM (popup or ↗ full)
          </div>
          {items.map(it => (
            <div key={it.id} className="use-in-row">
              <button
                type="button"
                className="use-in-item"
                onClick={() => openTarget(it.cardId, it.go, it.name, false)}
                data-testid={`use-in-${it.id}`}
              >
                {it.name}
              </button>
              {it.cardId && (
                <button
                  type="button"
                  className="use-in-full"
                  onClick={() => openTarget(it.cardId, it.go, it.name, true)}
                  title={`Open ${it.name} full screen`}
                >
                  ↗
                </button>
              )}
            </div>
          ))}
          <div className="use-in-sep" />
          <button
            type="button"
            className="use-in-item"
            onClick={() => {
              share()
              addToPracticeQueue({
                id: queueId ?? `jam:${keyRoot}:${sc}:${bpm}`,
                title: `${source}: ${keyRoot} ${sc}`,
                kind: 'jam',
                go: queueGo ?? { jam: 'improv' },
              })
              setOpen(false)
              setNote("Added to Today's Practice")
              window.setTimeout(() => setNote(''), 2200)
            }}
            data-testid="use-in-queue"
          >
            + Add to Today&apos;s Practice
          </button>
        </div>
      )}
    </div>
  )
}
