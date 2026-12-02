// How to use KGuitar: every feature explained in plain words, with a button to jump to it.
import { useEffect, useState } from 'react'
import { GUIDE } from './guide'
import { lessonsAvailable } from '../lessons/folders'
import type { Go } from './path'
import { resetWelcome } from '../components/Welcome'
import { saveManual } from './manualFile'
import { startTour } from '../tour/bus'
import { TOUR_CHAPTERS } from '../tour/chapters'

export function GuideScreen({ onExit, onGo, initial, embedded }: { onExit: () => void; onGo: (g: Go) => void; initial?: string; /** inside Settings → Manual: no Back button of its own */ embedded?: boolean }) {
  const [saved, setSaved] = useState('')
  const [open, setOpen] = useState<string>(initial && GUIDE.some(s => s.id === initial) ? initial : 'start')
  // opened at a section (from search): bring it into view
  useEffect(() => {
    if (!initial) return
    const t = setTimeout(() => document.getElementById(`guide-${initial}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60)
    return () => clearTimeout(t)
  }, [initial])
  return (
    <div className="stack guide">
      <div className="row" style={{ justifyContent: embedded ? 'flex-end' : 'space-between' }}>
        {!embedded && <button className="btn sm" onClick={onExit}>← Back</button>}
        <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button className="btn sm primary" onClick={() => startTour()} data-testid="guide-start-tour">▶ Watch Interactive Guided Tour</button>
          <button className="btn sm" onClick={() => void saveManual().then(setSaved, () => setSaved('The manual file isn\'t in this build yet.'))} data-testid="save-manual">Save the manual (PDF)</button>
          <button className="btn sm ghost" onClick={() => { resetWelcome(); location.reload() }}>Replay the welcome</button>
        </span>
      </div>
      <div className="guide-title">
        <img src="art.jpg" alt="" />
        <h1>How to use KGuitar</h1>
      </div>
      <section className="panel stack" style={{ gap: 8 }} data-testid="guide-tour-card">
        <b>Live Interactive Walkthrough (with Sulafat AI Voice)</b>
        <p className="small muted" style={{ margin: 0 }}>
          Learn KGuitar by tapping the real live buttons while a warm voice guides you step by step. Always stays in sync with the latest features — hit Next whenever you're ready.
        </p>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button className="btn primary sm" onClick={() => startTour()}>Start from Chapter 1</button>
          {TOUR_CHAPTERS.map((c, idx) => (
            <button key={c.id} className="btn sm" onClick={() => startTour(c.id)}>
              {idx + 1}. {c.title}
            </button>
          ))}
        </div>
      </section>
      <p className="small muted" style={{ margin: 0 }}>Tap a section to open it. "Show me" takes you straight to that feature. The PDF manual (a 2-minute Quick Start with pictures, then all of this) is good to send to someone who's new.</p>
      {saved && <p className="small" role="status">{saved}</p>}
      {GUIDE.map((sec, n) => {
        const isOpen = open === sec.id
        return (
          <section key={sec.id} id={`guide-${sec.id}`} className={`guide-sec${isOpen ? ' open' : ''}`}>
            <button className="guide-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : sec.id)}>
              <span className="guide-num">{n + 1}</span>
              <span><b>{sec.title}</b><span className="small muted">{sec.intro}</span></span>
            </button>
            {isOpen && (
              <ul className="guide-items">
                {(sec.why || sec.when) && (
                  <li className="guide-ww">
                    {sec.why && <p className="small"><b>Why:</b> {sec.why}</p>}
                    {sec.when && <p className="small"><b>When:</b> {sec.when}</p>}
                  </li>
                )}
                {sec.items.filter(it => !it.phoneOnly || lessonsAvailable()).map(it => (
                  <li key={it.title}>
                    <b>{it.title}</b>
                    <p className="small">{it.text}</p>
                    {it.tip && <p className="small muted">{it.tip}</p>}
                    {it.steps && (
                      <ol className="guide-steps">
                        {it.steps.map((st, k) => (
                          <li key={k}>
                            <span className="small">{st.text}</span>
                            {st.pic && <img src={`./guide/${st.pic}.jpg`} alt="" loading="lazy" className="guide-pic" />}
                          </li>
                        ))}
                      </ol>
                    )}
                    {it.go && <button className="btn sm" onClick={() => onGo(it.go!)}>Show me</button>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
