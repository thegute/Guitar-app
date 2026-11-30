// Draws the running guided tour (tour.ts) over everything: a glowing ring round the real button to tap, and a small coach
// card with what to do, step n of N, Back / Next / Stop. The card sits clear of the lit button, you can drag it by its bar,
// and shrink it to a pill. Tapping the lit button (or doing the thing) moves on by itself; tapping something else in the
// beat maker shows the step's hint. Mounted once in App.
import { useEffect, useRef, useState, type PointerEvent as RPE } from 'react'
import { createPortal } from 'react-dom'
import { Ico } from '../components/Icon'
import { backStep, endTour, nextStep, onTour, setHint, targetOf, tourState, type TourState } from './tour'

const WATCH = '.gb-shell, .gb-tool-body, [data-testid=gb-tool-modal], .float-card, .studio, [data-tour-zone]'

const bold = (t: string) => t.split(/(\*\*[^*]+\*\*)/).map((s, i) => (s.startsWith('**') ? <b key={i}>{s.slice(2, -2)}</b> : <span key={i}>{s}</span>))

export function TourLayer() {
  const [st, setSt] = useState<TourState | null>(tourState)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const [small, setSmall] = useState(false)
  const [covered, setCovered] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  const scrolledFor = useRef('')
  const revealedAt = useRef(0)
  useEffect(() => onTour(() => setSt(tourState())), [])
  const step = st && !st.finished ? st.tour.steps[st.at] : undefined
  const key = st ? `${st.tour.id}:${st.at}` : ''

  // follow the target, check the step, move on when it's done
  useEffect(() => {
    if (!step) { setRect(null); return }
    let alive = true
    let doneOnce = false
    const tick = () => {
      if (!alive) return
      const el = targetOf(step)
      if (el) {
        const r = el.getBoundingClientRect()
        const off = r.top < 8 || r.bottom > innerHeight - (innerWidth < 600 ? 76 : 8)
        // hidden inside a scrolled box (a floating window's body): scroll that box to it
        let clipped = false
        for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
          const cs = getComputedStyle(a)
          if (!/(auto|scroll|hidden)/.test(cs.overflowY + cs.overflowX)) continue
          const b = a.getBoundingClientRect()
          if (r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.left < b.left - 1 || r.right > b.right + 1) { clipped = true; break }
        }
        if (clipped && !off && Date.now() - revealedAt.current > 900) {
          revealedAt.current = Date.now()
          try { el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }) } catch { /* old browsers */ }
        }
        if (scrolledFor.current !== key || off) {
          if (off && Date.now() - revealedAt.current > 900) {
            revealedAt.current = Date.now()
            // inside a floating window: move the window so it shows; on the page: scroll to it
            if (el.closest('.float-card')) dispatchEvent(new CustomEvent('kg-float-reveal', { detail: { el } }))
            else try { el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }) } catch { /* old browsers */ }
          }
          scrolledFor.current = key
        }
      }
      if (!doneOnce && step.check) {
        let ok = false
        try { ok = step.check() } catch { ok = false }
        if (ok) { doneOnce = true; setTimeout(nextStep, 350) }
      }
    }
    tick()
    const id = setInterval(tick, 250)
    // the ring follows its button every frame (windows get moved, scrolled and resized while you look)
    let raf = 0
    let raisedAt = 0
    const follow = () => {
      if (!alive) return
      const tel = targetOf(step)
      const r = tel?.getBoundingClientRect()
      if (tel && r && r.width > 0) {
        // something else on top of its middle (another floating window)?
        const top = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find(e => !e.closest('.tour-layer'))
        const c = !!top && !tel.contains(top) && !top.contains(tel)
        setCovered(prev => (prev === c ? prev : c))
        // covered by another floating window: bring its own window to the front (once a second at most)
        if (c && tel.closest('.float-card') && Date.now() - raisedAt > 1000) { raisedAt = Date.now(); dispatchEvent(new CustomEvent('kg-float-reveal', { detail: { el: tel } })) }
      } else setCovered(false)
      setRect(prev => (r && r.width > 0 && r.height > 0 ? (prev && prev.x === r.x && prev.y === r.y && prev.width === r.width && prev.height === r.height ? prev : r) : null))
      raf = requestAnimationFrame(follow)
    }
    raf = requestAnimationFrame(follow)
    return () => { alive = false; clearInterval(id); cancelAnimationFrame(raf) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  // taps: the lit button moves on; anything else in the beat maker gets the hint
  useEffect(() => {
    if (!step) return
    const onClick = (e: Event) => {
      const t = e.target as Element | null
      if (!t || card.current?.contains(t)) return
      const el = targetOf(step)
      if (el && (el === t || el.contains(t))) {
        if (step.tap) setTimeout(nextStep, 120)
        return
      }
      if ((step.tap || step.check) && t.closest(WATCH)) setHint(step.hint ?? 'Not that one: tap the glowing one.')
    }
    // pads play on pointerdown and some never send a click: count a press on the target too
    const onDown = (e: Event) => {
      const t = e.target as Element | null
      const el = targetOf(step)
      if (step.tap && el && t && (el === t || el.contains(t)) && el.matches('.gb-pad, .st-cell, [data-tour-press]')) setTimeout(nextStep, 150)
    }
    document.addEventListener('click', onClick, true)
    document.addEventListener('pointerdown', onDown, true)
    return () => { document.removeEventListener('click', onClick, true); document.removeEventListener('pointerdown', onDown, true) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setDrag(null) }, [st?.tour.id])
  if (!st) return null
  const W = typeof innerWidth === 'number' ? innerWidth : 800, H = typeof innerHeight === 'number' ? innerHeight : 800
  const cw = Math.min(360, W - 16)
  // the card's place: dragged, else under the lit thing when there's room, else above it, else the bottom
  let left = 8, top = H - 220
  if (drag) { left = drag.x; top = drag.y }
  else if (rect) {
    left = Math.max(8, Math.min(W - cw - 8, rect.left + rect.width / 2 - cw / 2))
    const below = rect.bottom + 12, above = rect.top - 12 - (card.current?.offsetHeight ?? 170)
    top = below + 170 < H - 70 ? below : above > 8 ? above : Math.max(8, H - (card.current?.offsetHeight ?? 170) - 76)
  }
  const startDrag = (e: RPE) => {
    const r = card.current?.getBoundingClientRect()
    if (!r) return
    const dx = e.clientX - r.left, dy = e.clientY - r.top
    const move = (ev: PointerEvent) => setDrag({ x: Math.max(0, Math.min(W - 60, ev.clientX - dx)), y: Math.max(0, Math.min(H - 40, ev.clientY - dy)) })
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up) }
    addEventListener('pointermove', move); addEventListener('pointerup', up)
  }
  const n = st.tour.steps.length
  return createPortal(
    <div className="tour-layer" data-testid="tour-layer" data-self>
      {rect && !st.finished && (
        <div className="tour-ring" aria-hidden="true" data-testid="tour-ring"
          style={{ left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12 }} />
      )}
      {small ? (
        <button className="tour-pill" style={{ left: Math.min(W - 150, left), top }} onClick={() => setSmall(false)} data-testid="tour-pill">
          <Ico n="hand" /> Step {st.at + 1} of {n}
        </button>
      ) : (
        <div className="tour-card" ref={card} style={{ left, top, width: cw }} role="dialog" aria-label={`Guided tour: ${st.tour.title}`} data-testid="tour-card">
          <div className="tour-bar" onPointerDown={startDrag}>
            <span className="tour-grip" aria-hidden="true">⠿</span>
            <b className="small">{st.tour.title}</b>
            <span className="tour-spacer" />
            {!st.finished && <span className="small muted">{st.at + 1}/{n}</span>}
            <button className="tour-x" onClick={() => setSmall(true)} aria-label="Shrink the guide" onPointerDown={e => e.stopPropagation()}><Ico n="minus" /></button>
            <button className="tour-x" onClick={endTour} aria-label="Stop the guide" data-testid="tour-stop" onPointerDown={e => e.stopPropagation()}><Ico n="x" /></button>
          </div>
          {st.finished ? (
            <div className="tour-body" data-testid="tour-finished">
              <p className="tour-say"><Ico n="check" /> {bold(st.tour.done)}</p>
              <div className="tour-btns"><button className="btn sm primary" onClick={endTour} data-testid="tour-close">Done</button></div>
            </div>
          ) : (
            <div className="tour-body">
              <div className="tour-dots" aria-hidden="true">{st.tour.steps.map((_, i) => <i key={i} className={i < st.at ? 'done' : i === st.at ? 'on' : ''} />)}</div>
              <p className="tour-say" data-testid="tour-say">{bold(step?.say ?? '')}</p>
              {st.hint && <p className="tour-hint" role="status" data-testid="tour-hint"><Ico n="hand" /> {st.hint}</p>}
              {covered && <p className="small muted" style={{ margin: 0 }} data-testid="tour-covered">It's under another window: drag that window out of the way, or tap its – to shrink it.</p>}
              {!rect && step?.target && !step.next && <p className="small muted" style={{ margin: 0 }}>Can't see it? Scroll the beat maker a little, or make its window bigger.</p>}
              <div className="tour-btns">
                <button className="btn sm ghost" onClick={backStep} disabled={st.at === 0}>Back</button>
                <span className="tour-spacer" />
                {step?.next
                  ? <button className="btn sm primary" onClick={nextStep} data-testid="tour-next">Next</button>
                  : <span className="small muted">{step?.tap ? 'Tap the glowing one' : 'Do it, and I\'ll see it'}</span>}
                {!step?.next && <button className="btn sm ghost" onClick={nextStep} title="Skip this step" data-testid="tour-skip">Skip</button>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>,
    document.body,
  )
}
