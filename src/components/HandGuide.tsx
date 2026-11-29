// Where your fretting hand goes for a whole tab: one small neck per hand position, in order ("Bar 1: open
// position", "Bar 3: 1st finger at fret 5"), with the finger for every note. The one being played is lit and
// scrolled into view, so you can see the next move coming. Used under every generated tab and lick.
import { useEffect, useMemo, useRef, useState } from 'react'
import { flatten, type SongTrack } from '../tabs/model'
import { groupAt, handGroups, liveHandState } from '../play/handShape'
import { FingerNeck } from './FingerBox'
import { HandShape } from './HandShape'
import { usePersist } from './Controls'
import { stringName, useInstrument } from '../instrument'
import { clearFloat, publishFloat } from '../float/bus'

const ORD = ['', '1st', '2nd', '3rd', '4th']

export function HandGuide({ track, cursor = -1 }: { track: SongTrack; cursor?: number }) {
  const [show, setShow] = usePersist('handGuide', true)
  const [pickedGroup, setPickedGroup] = useState(0)
  const inst = useInstrument()
  const flat = useMemo(() => flatten(track), [track])
  const nStr = track.tuning?.length ?? inst.midis.length
  const names = useMemo(() => Array.from({ length: nStr }, (_, s) => stringName(inst.midis, s)), [nStr, inst.midis])
  const groups = useMemo(() => handGroups(flat, { inst: inst.id, stringNames: names }), [flat, inst.id, names])
  const cur = cursor >= 0 ? groupAt(groups, cursor) : Math.min(pickedGroup, Math.max(0, groups.length - 1))
  const effectiveCursor = cursor >= 0 ? cursor : (groups[cur]?.from ?? 0)
  const live = useMemo(
    () => (groups.length ? liveHandState(flat, groups, effectiveCursor, names) : null),
    [flat, groups, effectiveCursor, names],
  )

  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>('.hg-card.on')
    if (el && strip.current) strip.current.scrollTo({ left: el.offsetLeft - 8, behavior: 'smooth' })
  }, [cur])

  useEffect(() => {
    if (!show || !live) return
    const label = live.group.open ? 'Tab · Open' : `Tab · Fret ${live.group.base}`
    publishFloat('tab-preview', {
      title: label,
      liveHand: {
        label,
        group: live.group,
        activeNow: live.nowNotes,
        holdNotes: live.holdNotes,
        nextNotes: live.nextNotes,
        cue: live.cue,
        nStr,
      },
      tuning: track.tuning ?? inst.midis,
    })
  }, [show, live, nStr, track.tuning, inst.midis])
  useEffect(() => () => clearFloat('tab-preview'), [])

  if (!groups.length) return null
  const moves = groups.length - 1
  return (
    <div className="hand-guide stack" style={{ gap: 8 }}>
      <div className="row" style={{ gap: 8, justifyContent: 'space-between' }}>
        <span className="small"><b>Left hand</b> <span className="muted">{moves === 0 ? 'stays in one place the whole time' : `moves ${moves} time${moves > 1 ? 's' : ''}`}</span></span>
        <button className="btn sm ghost" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide hand' : 'Show hand position'}</button>
      </div>
      {show && (
        <>
          {live && live.group.notes.some(n => n.fret > 0) && (
            <FingerNeck
              group={live.group}
              next={live.nextGroup}
              shiftSoon={!!live.nextGroup && live.beatsToShift <= 2}
              expected={[]}
              nowNotes={live.nowNotes}
              holdNotes={live.holdNotes}
              nextNotes={live.nextNotes}
              prePosition={live.prePosition}
              cue={live.cue}
              nStr={nStr}
              stringNames={names}
              label={live.group.open ? 'Frets 1–4 · Open' : `Frets ${live.group.base}–${live.group.base + 3}`}
              chordLabel={live.group.open ? 'Open' : `Fret ${live.group.base}`}
              compact3d={false}
              height3d={250}
            />
          )}
          <div className="hg-strip" ref={strip}>
            {groups.map((g, i) => {
              const bar = flat[g.from]?.bar ?? 0
              const fing = new Set(g.notes.filter(n => n.fret > 0).map(n => n.finger))
              return (
                <div
                  key={i}
                  className={`hg-card${i === cur ? ' on' : ''}`}
                  onClick={() => setPickedGroup(i)}
                  style={{ cursor: 'pointer' }}
                >
                  <span className="small hg-when">Bar {bar + 1}{i > 0 ? ' · move' : ''}</span>
                  <HandShape group={g} next={groups[i + 1] ?? null} moveSoon={false} expected={[]} nStr={nStr} stringNames={names} compact />
                  <span className="small muted">{g.open ? 'Open strings + frets 1–4' : `${ORD[1]} finger on fret ${g.base}`}{fing.size ? ` · fingers ${[...fing].sort().join(' ')}` : ''}</span>
                  {g.why && <span className="small hg-why">{g.why}</span>}
                </div>
              )
            })}
          </div>
          <p className="small muted" style={{ margin: 0 }}>One finger per fret: <b className="fc fing-1">1 index</b>, <b className="fc fing-2">2 middle</b>, <b className="fc fing-3">3 ring</b>, <b className="fc fing-4">4 pinky</b>. Tap any note in the tab or card above to inspect that exact hand position.</p>
        </>
      )}
    </div>
  )
}
