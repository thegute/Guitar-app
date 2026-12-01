// The floating card shell every card uses (the hand, chord now & next, mini neck, tuner, mini video …): drag its bar to
// move it anywhere, drag the corner to resize it, – shrinks it to a small bubble, × hides it. It's drawn on the page
// itself above everything else (a portal, z-index 65), so no window or panel can cover it, and the card touched last
// comes to the front. When it sits over the note you're on it fades a little, but it still takes taps: tapping it
// makes it solid again. Its place and size are remembered per card for narrow screens (the Fold's cover) and wide ones.
import { useEffect, useRef, useState, type PointerEvent as RPE, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { bringToFront } from '../float/bus'
import { Ico, type IconName } from './Icon'
import { pinchTargetAt } from './Zoomable'

/** what a card must not sit on: anything you tap or drag */
const CONTROLS = 'button, [role=tab], [role=separator], .split, .win-size, input, select, textarea, a'

interface Place { x: number; y: number; w: number; h?: number; min: boolean; opacity?: number; zoom?: number }
export const clampCardZoom = (z: number) => Math.round(Math.max(0.75, Math.min(1.5, z)) * 100) / 100
const sizeClass = (): 'narrow' | 'tablet' | 'full' => {
  const w = typeof innerWidth === 'number' ? innerWidth : 800
  return w < 600 ? 'narrow' : w < 960 ? 'tablet' : 'full'
}
// the hand card keeps the finger box's old remembered places
const KEY = (id: string, where: string, cls: string = sizeClass()) => (id === 'hand' ? `kg:fingerBox:${where}:${cls}` : `kg:floatPlace:${id}:${where}:${cls}`)
function stored(id: string, where: string): Place | null {
  try {
    const cls = sizeClass()
    const raw = localStorage.getItem(KEY(id, where, cls)) ?? (cls !== 'narrow' ? localStorage.getItem(KEY(id, where, 'wide')) : null)
    const v = JSON.parse(raw ?? 'null') as Place | null
    if (v && typeof v.x === 'number') {
      return {
        ...v,
        opacity: typeof v.opacity === 'number' ? Math.max(0.2, Math.min(1, v.opacity)) : 1,
        zoom: typeof v.zoom === 'number' ? clampCardZoom(v.zoom) : 1,
      }
    }
  } catch { /* default */ }
  return null
}

/** Until you move it yourself: the corner of the tab or highway (or of the screen) that covers the fewest buttons and notes. */
export function autoPlace(w: number, h: number, skip: number, self?: Element | null): { x: number; y: number } | null {
  if (typeof document === 'undefined') return null
  const tab = document.querySelector('.play-tab, .tab-view, .game-highway')?.getBoundingClientRect()
  const W = innerWidth, H = innerHeight
  const spots: { left: number; top: number }[] = []
  if (tab && tab.width > 0) spots.push({ left: tab.right - w - 6, top: tab.top + 6 }, { left: tab.right - w - 6, top: tab.bottom - h - 6 }, { left: tab.left + 6, top: tab.bottom - h - 6 }, { left: tab.left + 6, top: tab.top + 6 })
  spots.push({ left: W - w - 4, top: H * 0.68 }, { left: W - w - 4, top: H * 0.3 }, { left: 4, top: H * 0.5 })
  // then every spot down both edges, so with several cards there's always a free one
  for (let f = 0.04; f < 0.9; f += 0.06) spots.push({ left: W - w - 4, top: H * f }, { left: 4, top: H * f })
  // and anywhere on the screen, for when the edges are full
  for (let fy = 0.04; fy < 0.9; fy += 0.1) for (let fx = 0.1; fx < 0.9; fx += 0.15) spots.push({ left: W * fx, top: H * fy })
  // what it shouldn't cover: buttons, the notes, and (much more) the other floating cards
  // a control under a card can't be tapped, so it counts far more than a note of the tab
  // controls include the panels' resize bars (Play's splitters, windows' handles): a card on one blocks it
  const things = [...document.querySelectorAll(`${CONTROLS}, .tab-note, .tab-cursor`)]
    .filter(el => !el.closest('[data-self]'))
    .map(el => ({ r: el.getBoundingClientRect(), wt: el.matches('.tab-note, .tab-cursor') ? 1 : 6 }))
  for (const el of document.querySelectorAll('.float-card, .float-bubble')) if (el !== self) things.push({ r: el.getBoundingClientRect(), wt: 60 })
  const cur = document.querySelector('.tab-cursor')
  if (cur) things.push({ r: cur.getBoundingClientRect(), wt: 25 })
  let best: { left: number; top: number; c: number } | null = null
  // a second card starts at a different spot from the first
  const order = spots.map((_, i) => (i + skip) % spots.length)
  const bottomSafe = W < 600 ? 68 : 4
  for (const i of order) {
    const sp = spots[i]
    const l = Math.max(4, Math.min(W - w - 4, sp.left)), t = Math.max(4, Math.min(H - h - bottomSafe, sp.top))
    let c = 0
    for (const { r, wt } of things) {
      if (r.width <= 0 || r.height <= 0) continue
      const ix = Math.min(l + w, r.right) - Math.max(l, r.left), iy = Math.min(t + h, r.bottom) - Math.max(t, r.top)
      if (ix > 0 && iy > 0) c += (wt * ix * iy) / Math.max(1, Math.min(r.width * r.height, w * h))
    }
    if (!best || c < best.c - 0.05) best = { left: l, top: t, c }
  }
  return best ? { x: (best.left + w) / W, y: best.top / H } : null
}

interface Props {
  id: string
  /** the screen it lives on (its remembered place) */
  where: string
  title: ReactNode
  /** short words on the bubble when it's shrunk */
  bubble: ReactNode
  icon: IconName
  children: ReactNode
  /** × : hide this card (it can come back from the card picker) */
  onHide?: () => void
  /** width it starts at */
  width?: number
  minW?: number
  /** a gold edge (something is about to happen: a shift, a chord change) */
  alert?: boolean
  /** fade when it covers the note you're on */
  dodgeCursor?: boolean
  label?: string
  testId?: string
  bubbleTestId?: string
  /** the nth card shown (so they don't all start in one corner) */
  order?: number
  /** start open even on a narrow screen (a card you asked for by tapping something) */
  openNarrow?: boolean
  /** optional extra compact controls placed in the card's title bar (e.g. feature dropdown menu) */
  headerExtra?: ReactNode
  /** controls that sit next to the shrunk bubble (Pocket Band: Play/Stop and App / Google AI) */
  bubbleExtra?: ReactNode
  /** hide the opacity button if a card manages its own */
  noOpacity?: boolean
  /** hide content zoom controls on pure menu/tool bars */
  noZoom?: boolean
  /** start nearly as wide as the screen on a phone (a tool window with a grid, not a small helper card) */
  wide?: boolean
  /** ultra-slim single-line header + tight body padding (maximizes canvas space for 3D Hand) */
  slim?: boolean
  /** replaces the default title on the drag bar with custom single-line dropdown controls */
  barContent?: ReactNode
  /** adds a 1-tap Pure View button (▴) that hides the bar into a tiny translucent corner pill */
  pureToggle?: boolean
  /** compact label shown on the corner restore pill in Pure View */
  pureLabel?: ReactNode
}

export function FloatCard(p: Props) {
  return createPortal(<FloatCardIn {...p} />, document.body)
}

function FloatCardIn({ id, where, title, bubble, icon, children, onHide, width = 240, minW = 160, alert, dodgeCursor, label, testId, bubbleTestId, order = 0, openNarrow, headerExtra, bubbleExtra, noOpacity, noZoom, wide, slim, barContent, pureToggle, pureLabel }: Props) {
  // on a narrow screen (the Fold's cover, a phone) a card you haven't opened yourself starts as a small bubble, so it never covers the tab
  const fresh = (): Place => stored(id, where) ?? { x: 0.98, y: Math.min(0.85, 0.3 + order * 0.14), w: Math.min(width, Math.round((typeof innerWidth === 'number' ? innerWidth : 400) * (wide ? 0.97 : 0.6))), min: sizeClass() === 'narrow' && !openNarrow, opacity: 1 }
  const [place, setPlace] = useState<Place>(fresh)
  const [opacityOpen, setOpacityOpen] = useState(false)
  const [pureMode, setPureMode] = useState(false)
  const [z, setZ] = useState(() => bringToFront())
  const cls = useRef(sizeClass())
  useEffect(() => {
    const f = () => { if (sizeClass() !== cls.current) { cls.current = sizeClass(); setPlace(fresh()) } else setPlace(p => ({ ...p })) }
    addEventListener('resize', f)
    return () => removeEventListener('resize', f)
  }, [id, where]) // eslint-disable-line react-hooks/exhaustive-deps
  const box = useRef<HTMLDivElement>(null)
  const moves = useRef(0)
  useEffect(() => { const f = () => { moves.current = 0 }; addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  useEffect(() => {
    if (stored(id, where)) return
    const t = setTimeout(() => {
      const el = box.current
      const sp = autoPlace(el?.offsetWidth ?? 220, el?.offsetHeight ?? 150, order, el)
      if (sp && !stored(id, where)) setPlace(p => ({ ...p, ...sp }))
    }, 350 + order * 160)
    return () => clearTimeout(t)
  }, [id, where, place.min, cls.current]) // eslint-disable-line react-hooks/exhaustive-deps
  // a card you haven't moved yourself keeps clear: if it grows into another card (its chord shape appears) or the page shifts
  // under it so a button ends up beneath it (a report card closes, a panel opens), it finds a free spot again
  useEffect(() => {
    const el = box.current
    if (!el) return
    const covers = (a: DOMRect, b: DOMRect) => b.width > 0 && b.height > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    const check = () => {
      const me = box.current
      if (!me || stored(id, where) || getComputedStyle(me).visibility === 'hidden') return
      const a = me.getBoundingClientRect()
      const onCard = [...document.querySelectorAll('.float-card, .float-bubble')].some(o => o !== me && covers(a, o.getBoundingClientRect()))
      // a control a third or more under the card is hard to tap
      const onControl = [...document.querySelectorAll(CONTROLS)].some(c => {
        if (c.closest('[data-self]')) return false
        const b = c.getBoundingClientRect()
        if (!covers(a, b)) return false
        const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        return ix * iy >= 0.33 * b.width * b.height
      })
      if (!onCard && !onControl) return
      // no free spot on a crowded screen (a tool window over the beat maker on a tablet): moving again and again only makes
      // the window jump about, so it moves at most 3 times, then stays put until the screen size changes
      if (moves.current >= 3) return
      const sp = autoPlace(me.offsetWidth, me.offsetHeight, order, me)
      if (sp) setPlace(p => { if (Math.abs(p.x - sp.x) < 0.005 && Math.abs(p.y - sp.y) < 0.005) return p; moves.current++; return { ...p, ...sp } })
    }
    // at most one look every quarter second, however busy the page is (a playing tab changes it constantly)
    let t = 0
    const soon = () => { if (!t) t = window.setTimeout(() => { t = 0; check() }, 250) }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(soon) : null
    ro?.observe(el)
    const main = document.getElementById('main')
    if (main && ro) ro.observe(main)
    // panels rearranged, opened or closed (Play's ☰ Move, a report card closing): the layout's style or classes change
    // (changes inside the tab, the game highway, drawings or the cards themselves happen every note while playing: ignored)
    const busy = '.tab-view, .game-highway, svg, canvas, .float-card, .float-bubble, .readout'
    const mo = typeof MutationObserver !== 'undefined' && main ? new MutationObserver(recs => {
      if (recs.some(r => !(r.target instanceof Element) || !r.target.closest(busy))) soon()
    }) : null
    mo?.observe(main!, { attributes: true, attributeFilter: ['style', 'class'], subtree: true, childList: true })
    // and a slow look in case something moved without either
    const iv = window.setInterval(check, 1500)
    return () => { ro?.disconnect(); mo?.disconnect(); clearTimeout(t); clearInterval(iv) }
  }, [id, where, order, place.min])
  const save = (pl: Place) => { setPlace(pl); try { localStorage.setItem(KEY(id, where), JSON.stringify(pl)) } catch { /* full */ } }
  // Arrange (⊞) neatly tiles open floating cards without overlapping; Minimize All shrinks/restores them
  useEffect(() => {
    const onArrange = () => {
      const W0 = typeof innerWidth === 'number' ? innerWidth : 800
      const H0 = typeof innerHeight === 'number' ? innerHeight : 900
      const cols = W0 >= 680 ? 2 : 1
      const idx = Math.max(0, order - 1)
      const col = idx % cols
      const row = Math.floor(idx / cols)
      const cardW = Math.min(Math.max(minW, width), Math.floor((W0 - 24) / cols))
      const leftPx = col === 0 ? 10 : Math.max(10, W0 - cardW - 10)
      const topPx = Math.min(H0 - 180, 56 + row * 240)
      save({ ...place, min: false, w: cardW, x: Math.min(1, (leftPx + cardW) / W0), y: Math.max(0.05, topPx / H0) })
    }
    const onMinAll = (e: Event) => {
      const min = !!(e as CustomEvent<{ min?: boolean }>).detail?.min
      save({ ...place, min })
    }
    addEventListener('kg-float-arrange', onArrange)
    addEventListener('kg-float-minall', onMinAll)
    // a guided tour points at something inside this card that's off the screen (or the card is a bubble): open it and move
    // it so that thing shows (tour/TourLayer.tsx)
    const onReveal = (e: Event) => {
      const target = (e as CustomEvent<{ el?: Element }>).detail?.el
      const me = box.current
      if (!target || !me || !me.contains(target)) return
      // another window on top of it: bring this one to the front
      setZ(bringToFront())
      const H0 = innerHeight, a = me.getBoundingClientRect(), t = target.getBoundingClientRect()
      const bottomSafe0 = innerWidth < 600 ? 72 : 8
      if (t.top >= 8 && t.bottom <= H0 - bottomSafe0) return
      // move the card up (or down) so the target sits in the middle of what's left of the screen
      const want = Math.max(8, Math.min(H0 - bottomSafe0 - t.height, H0 * 0.35))
      const newTop = Math.max(4, Math.min(H0 - 80, a.top + (want - t.top)))
      save({ ...place, min: false, y: newTop / H0 })
      // still off the bottom (a tall card): scroll inside it
      setTimeout(() => { try { target.scrollIntoView({ block: 'center', behavior: 'smooth' }) } catch { /* old browsers */ } }, 60)
    }
    addEventListener('kg-float-reveal', onReveal)
    return () => { removeEventListener('kg-float-arrange', onArrange); removeEventListener('kg-float-minall', onMinAll); removeEventListener('kg-float-reveal', onReveal) }
  }, [id, where, order, width, minW, place]) // eslint-disable-line react-hooks/exhaustive-deps
  // a two-finger pinch on the card zooms what's under it (the tab, a neck): one finger still moves and taps the card
  useEffect(() => {
    const el = box.current
    if (!el) return
    let target: ReturnType<typeof pinchTargetAt> = null
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2) return
      if ((e.target as HTMLElement | null)?.closest('[data-no-drag]')) return
      target = pinchTargetAt((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2)
      target?.start(e)
    }
    const move = (e: TouchEvent) => { if (target) target.move(e) }
    const end = (e: TouchEvent) => { if (target) { target.end(e); if (e.touches.length < 2) target = null } }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end) }
  }, [place.min])
  // fade (but keep taking taps) while it sits over the note you're on; a tap makes it solid for a while
  const [dodge, setDodge] = useState(false)
  const awake = useRef(0)
  useEffect(() => {
    if (!dodgeCursor) return
    const t = setInterval(() => {
      const el = box.current, cur = document.querySelector('.tab-cursor')
      if (!el || !cur || Date.now() < awake.current) { setDodge(false); return }
      const a = el.getBoundingClientRect(), c = cur.getBoundingClientRect()
      setDodge(c.width > 0 && a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top)
    }, 250)
    return () => clearInterval(t)
  }, [dodgeCursor])
  const touch = () => { setZ(bringToFront()); awake.current = Date.now() + 4000; setDodge(false) }

  const W = Math.max(minW, Math.min(place.w, innerWidth - 16))
  const bottomSafe = innerWidth < 600 ? 68 : 4
  const estCardH = id === 'hand' || id.startsWith('hand-') ? 330 : 150
  const left = (bw: number) => Math.max(4, Math.min(innerWidth - bw - 4, place.x * innerWidth - bw))
  const top = (bh: number) => Math.max(4, Math.min(innerHeight - bh - bottomSafe, place.y * innerHeight))
  const drag = (e: RPE, mode: 'move' | 'size') => {
    if ((e.target as HTMLElement).closest('button, input, select, [data-no-drag]') && mode === 'move') return
    e.preventDefault()
    touch()
    const el = box.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const sx = e.clientX, sy = e.clientY
    const p0 = { ...place }
    let last = p0
    const mv = (ev: PointerEvent) => {
      if (mode === 'move') {
        let rightPx = r.right + ev.clientX - sx
        let topPx = r.top + ev.clientY - sy
        // gentle magnetic edge-snap within 16 px of screen edges
        if (rightPx - r.width < 16) rightPx = r.width + 6
        else if (innerWidth - rightPx < 16) rightPx = innerWidth - 6
        if (topPx < 16) topPx = 6
        else if (innerHeight - (topPx + r.height) < 16) topPx = Math.max(6, innerHeight - r.height - 6)
        last = { ...p0, x: Math.min(1, Math.max(0, rightPx / innerWidth)), y: Math.min(0.97, Math.max(0, topPx / innerHeight)) }
      } else {
        const dy = ev.clientY - sy
        const nextW = Math.max(minW, Math.min(innerWidth - 16, r.width + ev.clientX - sx))
        const nextH = (p0.h !== undefined || Math.abs(dy) > 16)
          ? Math.max(120, Math.min(innerHeight - 32, Math.round(r.height + dy)))
          : p0.h
        last = { ...p0, w: nextW, h: nextH, x: Math.min(1, (r.right + ev.clientX - sx) / innerWidth) }
      }
      setPlace(last)
    }
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); save(last) }
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up)
  }

  const cardOpacity = place.opacity ?? 1
  const cardZoom = clampCardZoom(place.zoom ?? 1)
  const setCardZoom = (next: number) => save({ ...place, zoom: clampCardZoom(next) })

  if (place.min) {
    const btn = (
      <button className="float-bubble" data-self style={bubbleExtra ? undefined : { left: left(130), top: top(40), zIndex: 65 + z }} onClick={() => { touch(); save({ ...place, min: false }) }}
        aria-label={`Show ${typeof title === 'string' ? title : 'the card'}`} data-testid={bubbleTestId ?? `float-bubble-${id}`}>
        <Ico n={icon} /> {bubble}
      </button>
    )
    if (!bubbleExtra) return btn
    return (
      <span className="float-bubble-group" data-self style={{ left: left(260), top: top(40), zIndex: 65 + z }} data-testid={`float-bubble-group-${id}`}>
        {btn}{bubbleExtra}
      </span>
    )
  }
  return (
    <div className={`float-card${alert ? ' alert' : ''}${dodge ? ' dodge' : ''}${slim ? ' fc-slim' : ''}${pureMode ? ' fc-pure' : ''}`} data-self ref={box}
      style={{ width: W, left: left(W), top: top(estCardH), zIndex: 65 + z, ...(dodge ? {} : { opacity: cardOpacity }) }}
      onPointerDownCapture={touch} data-testid={testId ?? `float-${id}`} role="region" aria-label={label ?? (typeof title === 'string' ? title : undefined)}>
      {pureMode ? (
        <div
          className="fc-pure-pill"
          onPointerDown={e => drag(e, 'move')}
          title="Drag to move · tap ☰ to show controls"
          data-testid={`fc-pure-pill-${id}`}
        >
          <span className="fc-grip" aria-hidden>⠿</span>
          {pureLabel && <span className="fc-pure-lbl">{pureLabel}</span>}
          <button
            type="button"
            className="fc-btn"
            data-no-drag
            onClick={() => setPureMode(false)}
            aria-label="Show hand controls"
            title="Show controls"
            data-testid={`fc-pure-restore-${id}`}
          >
            ☰
          </button>
        </div>
      ) : (
      <div className="fc-bar" onPointerDown={e => drag(e, 'move')} title="Drag to move">
        <span className="fc-grip" aria-hidden>⠿</span>
        {barContent ? <div className="fc-bar-custom">{barContent}</div> : <b>{title}</b>}
        {headerExtra}
        {!noOpacity && (
          <button
            className={`fc-btn fc-op-btn${opacityOpen || cardOpacity < 0.98 || (!noZoom && cardZoom !== 1) || place.h !== undefined ? ' on' : ''}`}
            onClick={() => setOpacityOpen(o => !o)}
            aria-label={noZoom ? 'Card opacity' : 'Card opacity and zoom'}
            aria-pressed={opacityOpen}
            title={noZoom ? `Opacity ${Math.round(cardOpacity * 100)}%` : `Opacity ${Math.round(cardOpacity * 100)}% · Zoom ${Math.round(cardZoom * 100)}%`}
            data-testid={`fc-opacity-btn-${id}`}
          >
            ◐
          </button>
        )}
        {pureToggle && (
          <button
            type="button"
            className="fc-btn"
            onClick={() => { setPureMode(true); setOpacityOpen(false) }}
            aria-label="Pure view (hide menu bar)"
            title="Pure view: hide bar so the whole window is hand & neck"
            data-testid={`fc-pure-btn-${id}`}
          >
            ▴
          </button>
        )}
        <button className="fc-btn" onClick={() => save({ ...place, min: true })} aria-label="Shrink to a bubble" title="Shrink">–</button>
        {onHide && <button className="fc-btn" onClick={onHide} aria-label="Hide this card" title="Hide (bring it back from Cards)">×</button>}
      </div>
      )}
      {!pureMode && !noOpacity && opacityOpen && (
        <div className="fc-opacity-bar stack small" data-no-drag data-testid={`fc-opacity-bar-${id}`}>
          <div className="row" style={{ gap: 6, alignItems: 'center' }}>
            <span className="muted" style={{ fontSize: 11, minWidth: 42 }}>Opacity</span>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={Math.round(cardOpacity * 100)}
              onChange={e => save({ ...place, opacity: Number(e.target.value) / 100 })}
              aria-label="Card opacity slider"
              data-testid={`fc-opacity-slider-${id}`}
              style={{ flex: 1, minWidth: 60 }}
            />
            <span className="tabular" style={{ fontSize: 11, minWidth: 32, textAlign: 'right' }}>{Math.round(cardOpacity * 100)}%</span>
            {[0.45, 0.75, 1].map(v => (
              <button key={v} className={`fc-op-chip${Math.abs(cardOpacity - v) < 0.04 ? ' on' : ''}`} onClick={() => save({ ...place, opacity: v })}>
                {Math.round(v * 100)}%
              </button>
            ))}
          </div>
          {(!noZoom || place.h !== undefined) && (
            <div className="row" style={{ gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
              {!noZoom && (
                <>
                  <span className="muted" style={{ fontSize: 11, minWidth: 42 }}>Zoom</span>
                  <button className="fc-op-chip" data-testid={`fc-zoom-out-${id}`} onClick={() => setCardZoom(cardZoom - 0.1)} aria-label="Zoom out">−</button>
                  <button className={`fc-op-chip tabular${cardZoom === 1 ? ' on' : ''}`} data-testid={`fc-zoom-val-${id}`} onClick={() => setCardZoom(1)} title="Reset zoom to 100%">{Math.round(cardZoom * 100)}%</button>
                  <button className="fc-op-chip" data-testid={`fc-zoom-in-${id}`} onClick={() => setCardZoom(cardZoom + 0.1)} aria-label="Zoom in">+</button>
                </>
              )}
              {place.h !== undefined && (
                <button className="fc-op-chip" style={{ marginLeft: 'auto' }} onClick={() => save({ ...place, h: undefined })} title="Auto-fit height">Auto height</button>
              )}
            </div>
          )}
        </div>
      )}
      <div
        className="fc-body"
        style={{
          ...(!noZoom && cardZoom !== 1 ? { zoom: cardZoom } : {}),
          ...(place.h !== undefined ? { maxHeight: Math.max(80, place.h - (pureMode ? 8 : 34)), overflowY: 'auto' }
            // owner 2026-11-29: a tall card never runs off the screen; it scrolls inside instead (drag ◢ to make it smaller still)
            : { maxHeight: `max(120px, calc(100dvh - ${Math.round(top(estCardH)) + bottomSafe + 96}px))`, overflowY: 'auto' }),
          overscrollBehavior: 'contain',
        }}
      >
        {children}
      </div>
      <div className="fc-size" onPointerDown={e => drag(e, 'size')} title="Drag to resize width & height" aria-label="Drag to resize" role="separator">◢</div>
    </div>
  )
}

