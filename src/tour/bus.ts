// Event bus for launching or stopping the Live Interactive Guided Walkthrough from anywhere
// (Settings → Manual, Welcome screen, / Ask search).
export interface TourRequest {
  chapterId?: string
  stepIndex?: number
}

const startListeners = new Set<(req: TourRequest) => void>()
const stopListeners = new Set<() => void>()

export function startTour(chapterId?: string, stepIndex = 0) {
  const req: TourRequest = { chapterId, stepIndex }
  startListeners.forEach(f => f(req))
}

export function stopTour() {
  stopListeners.forEach(f => f())
}

export function onStartTour(f: (req: TourRequest) => void) {
  startListeners.add(f)
  return () => { startListeners.delete(f) }
}

export function onStopTour(f: () => void) {
  stopListeners.add(f)
  return () => { stopListeners.delete(f) }
}
