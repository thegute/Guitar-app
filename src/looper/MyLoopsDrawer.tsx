// "My Loops" Session Library Drawer:
//   - Save named multi-track sessions (all 4 tracks, Part A/B, FX, Key, & Beat) in IndexedDB
//   - Load or delete saved sessions anytime
//   - 1-tap Export Stereo WAV Mix
import { useEffect, useState } from 'react'
import { deleteLoopSession, listLoopSessions, type SavedLoopSessionMeta } from './sessions'
import type { LoopStation } from './station'

export function MyLoopsDrawer({
  st,
  onMsg,
  onClose,
}: {
  st: LoopStation
  onMsg: (m: string) => void
  onClose: () => void
}) {
  const [name, setName] = useState(() => {
    const det = st.s.detected
    return det ? `${det.key}${det.minor ? 'm' : ''} ${det.vibe} jam` : `Loop Jam ${Math.round(st.beat.bpm)} BPM`
  })
  const [items, setItems] = useState<SavedLoopSessionMeta[]>([])
  const [busy, setBusy] = useState(false)

  const refresh = async () => {
    setItems(await listLoopSessions())
  }
  useEffect(() => { void refresh() }, [])

  const save = async () => {
    setBusy(true)
    try {
      const m = await st.saveNamedSession(name)
      onMsg(m)
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  const load = async (id: string) => {
    setBusy(true)
    try {
      const m = await st.loadNamedSession(id)
      onMsg(m)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: string) => {
    await deleteLoopSession(id)
    await refresh()
  }

  const exportWav = async () => {
    setBusy(true)
    try { onMsg(await st.exportFullMixWav(name)) } finally { setBusy(false) }
  }

  return (
    <div
      className="panel stack"
      style={{ gap: 8, padding: 12, border: '1px solid var(--accent)' }}
      data-testid="my-loops-drawer"
    >
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <b>💾 My Saved Loops & WAV Export</b>
        <button className="btn sm ghost" onClick={onClose} aria-label="Close My Loops">✕</button>
      </div>

      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ flex: 1, minWidth: 160 }}
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Name your loop session…"
          data-testid="my-loops-name"
        />
        <button className="btn primary sm" disabled={busy} onClick={() => void save()} data-testid="my-loops-save">
          💾 Save Session
        </button>
        <button className="btn sm" disabled={busy || !st.hasAudio()} onClick={() => void exportWav()} data-testid="my-loops-wav">
          ⬇ Export WAV Mix
        </button>
      </div>

      {items.length === 0 ? (
        <p className="small muted" style={{ margin: 0 }}>No saved loops yet. Record a jam and tap Save Session so you can come back to it anytime!</p>
      ) : (
        <div className="stack" style={{ gap: 5, maxHeight: 220, overflowY: 'auto' }}>
          {items.map(it => (
            <div
              key={it.id}
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 6,
                padding: '6px 8px',
                borderRadius: 8,
                background: 'rgba(255,255,255,0.04)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <b className="small">{it.name}</b>
                <span className="small muted" style={{ fontSize: 11 }}>
                  {it.bpm} BPM{it.keyLabel ? ` · ${it.keyLabel}` : ''}{it.style ? ` · ${it.style}` : ''} · {it.tracksCount} track{it.tracksCount === 1 ? '' : 's'}
                </span>
              </div>
              <div className="row" style={{ gap: 4 }}>
                <button className="btn sm primary" disabled={busy} onClick={() => void load(it.id)}>Load</button>
                <button className="btn sm ghost" disabled={busy} onClick={() => void remove(it.id)} aria-label={`Delete ${it.name}`}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
