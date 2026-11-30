// Guided tours: "Do it with me" (owner 2026-11-29: "I've never made a beat in my life … it needs to walk me through it and
// teach me and guide me"). A tour is a list of steps. Each step says one thing to do, lights up the real button on screen
// (TourLayer.tsx draws a glowing ring round it) and waits until you have really done it: you tapped that button, or the
// app's state shows it (your beat has a kick on step 1, it's playing …). Tap something else in the beat maker and it points
// again. Read-only steps have a Next button. Pure logic + a tiny store; no React here.

export interface TourStep {
  /** what to do, in plain words (one or two short sentences; **bold** allowed) */
  say: string
  /** the thing to light up: a CSS selector, or a function that finds it (null = nothing to point at) */
  target?: string | (() => Element | null)
  /** done when the lit thing is tapped */
  tap?: boolean
  /** done when this is true (checked 4 times a second) */
  check?: () => boolean
  /** a read-only step: shows Next */
  next?: boolean
  /** said when you tap something else */
  hint?: string
  /** runs when the step starts (open a window, make sure something is showing) */
  enter?: () => void
}

export interface Tour {
  id: string
  title: string
  /** one line: what you'll be able to do after it */
  goal: string
  /** about how long, minutes */
  minutes: number
  /** runs before the first step (load a starting beat, open the beat maker) */
  setup?: () => void | Promise<void>
  steps: TourStep[]
  /** said at the end */
  done: string
  /** the lesson that teaches the why */
  lesson?: string
}

export interface TourState { tour: Tour; at: number; hint: string; finished: boolean }

let state: TourState | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
export const tourState = () => state
export function onTour(f: () => void) { subs.add(f); return () => { subs.delete(f) } }

const DONE_KEY = 'kg:toursDone'
export function toursDone(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(DONE_KEY) || '{}') || {} } catch { return {} }
}
function markDone(id: string) {
  const all = toursDone()
  all[id] = Date.now()
  try { localStorage.setItem(DONE_KEY, JSON.stringify(all)) } catch { /* private */ }
  try { dispatchEvent(new CustomEvent('kg-tours')) } catch { /* tests */ }
}

export async function startTour(t: Tour) {
  state = { tour: t, at: 0, hint: '', finished: false }
  emit()
  try { await t.setup?.() } catch { /* the steps still guide */ }
  enterStep()
}
function enterStep() {
  const s = state?.tour.steps[state.at]
  try { s?.enter?.() } catch { /* ignore */ }
  emit()
}
export function nextStep() {
  if (!state) return
  if (state.at >= state.tour.steps.length - 1) {
    state = { ...state, finished: true, hint: '' }
    markDone(state.tour.id)
    emit()
    return
  }
  state = { ...state, at: state.at + 1, hint: '' }
  enterStep()
}
export function backStep() {
  if (!state || state.at === 0) return
  state = { ...state, at: state.at - 1, hint: '', finished: false }
  enterStep()
}
export function setHint(h: string) { if (state && state.hint !== h) { state = { ...state, hint: h }; emit() } }
export function endTour() { state = null; emit() }

/** the element a step points at (visible ones first) */
export function targetOf(s: TourStep | undefined): Element | null {
  if (!s?.target) return null
  try {
    if (typeof s.target === 'function') return s.target()
    const all = [...document.querySelectorAll(s.target)]
    return all.find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }) ?? all[0] ?? null
  } catch { return null }
}

/** find a button (or anything) by its text inside a selector: byText('.gb-menu-item', 'Step Sequencer') */
export function byText(sel: string, text: string | RegExp): () => Element | null {
  return () => {
    const m = (e: Element) => (typeof text === 'string' ? (e.textContent ?? '').includes(text) : text.test(e.textContent ?? ''))
    const all = [...document.querySelectorAll(sel)].filter(m)
    return all.find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }) ?? all[0] ?? null
  }
}
