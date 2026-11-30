// "Do it with me": a guided tour's card inside a lesson (what you'll do, how long, done or not), and its start button.
import { useEffect, useState } from 'react'
import { Ico } from '../components/Icon'
import { beatTour } from './beatTours'
import { startTour, toursDone } from './tour'

export function TourButton({ id }: { id: string }) {
  const t = beatTour(id)
  const [done, setDone] = useState(() => !!toursDone()[id])
  useEffect(() => { const f = () => setDone(!!toursDone()[id]); addEventListener('kg-tours', f); return () => removeEventListener('kg-tours', f) }, [id])
  if (!t) return null
  return (
    <div className={`tour-start${done ? ' done' : ''}`} data-testid={`tour-start-${id}`}>
      <div className="stack" style={{ gap: 2, minWidth: 0 }}>
        <b>{done ? <><Ico n="check" /> </> : null}Do it with me: {t.title}</b>
        <span className="small muted">{t.goal} About {t.minutes} min. The beat maker opens over this page and I'll show you each tap.</span>
      </div>
      <button className="btn primary" onClick={() => void startTour(t)} data-testid="tour-go"><Ico n="hand" /> {done ? 'Again' : 'Start'}</button>
    </div>
  )
}

// browser tests start any tour directly
if (typeof window !== 'undefined' && (window as unknown as { __kgTest?: boolean }).__kgTest) {
  (window as unknown as { __kgStartTour?: (id: string) => void }).__kgStartTour = id => { const t = beatTour(id); if (t) void startTour(t) }
}
