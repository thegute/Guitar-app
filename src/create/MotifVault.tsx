// Create → Motif Vault: your personal library of 1-2 bar melodic ideas saved from Write, Sketchpad, or Song → Tab.
// Tap "Use in Write" to weave any saved motif into a brand-new chord progression & fingerstyle arrangement.
import { useEffect, useState } from 'react'
import { style as styleOf } from '../compose/styles'
import { deleteMotif, loadMotifs, onMotifs, type MotifItem } from './store'

export function MotifVault({ onUse }: { onUse: (m: MotifItem) => void }) {
  const [items, setItems] = useState(loadMotifs)
  useEffect(() => onMotifs(() => setItems(loadMotifs())), [])

  if (!items.length) {
    return (
      <div className="panel stack" style={{ gap: 8 }} data-tour="create-vault">
        <b>Your Motif Vault is empty</b>
        <p className="small muted" style={{ margin: 0 }}>
          Whenever you hear a phrase you love in <b>Write</b>, <b>Song → Tab</b>, or <b>Sketchpad</b>, tap <b>Save Motif</b>.
          Your motifs show up here so you can weave your own musical DNA into any new chord progression.
        </p>
      </div>
    )
  }

  return (
    <div className="stack" style={{ gap: 8 }} data-tour="create-vault">
      <div className="small muted">{items.length} saved motif{items.length === 1 ? '' : 's'} — tap <b>Use in Write</b> to develop any phrase over new chords.</div>
      {items.map(m => (
        <div key={m.id} className="panel row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div className="stack" style={{ gap: 2 }}>
            <b>{m.name}</b>
            <span className="small muted">
              {styleOf(m.style).label} · {m.key} · {m.seed.durs.length} notes
            </span>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn primary sm" onClick={() => onUse(m)}>Use in Write →</button>
            <button className="btn sm ghost" onClick={() => deleteMotif(m.id)} aria-label="Delete motif">Delete</button>
          </div>
        </div>
      ))}
    </div>
  )
}
