// The Create Studio tab:
//   - Write        generate melodies & chord melodies in all 8 fingerstyle styles (+ all 28 KGuitar styles)
//   - Song → Tab   search YouTube inside the app, analyze melody & chords, arrange Beginner/Regular fingerstyle tabs
//   - Sketchpad    hum/play a melody via mic or Pocket Master (or Jam Looper) → auto-harmonize → fingerstyle tab
//   - Motif Vault  personal phrase library to weave into new progressions
//   - Creations    all saved creations with Cross-Style Remix & Play mastery badges
import { useEffect, useState } from 'react'
import { SubTabs, useSubTab } from '../components/SubTabs'
import { WriteStudio } from './WriteStudio'
import { SongToTab } from './SongToTab'
import { Sketchpad } from './Sketchpad'
import { MotifVault } from './MotifVault'
import { MyCreations } from './MyCreations'
import { loadMotifs, onCreateIntent, onMotifs, takePendingCreateIntent, type CreateIntent, type CreateSubTab } from './store'

export function CreateScreen() {
  const [page, setPage] = useSubTab<CreateSubTab>('create', ['write', 'song', 'sketch', 'vault', 'creations'] as const)
  const [intent, setIntent] = useState<CreateIntent | null>(() => takePendingCreateIntent())
  const [refreshKey, setRefreshKey] = useState(0)
  const [motifCount, setMotifCount] = useState(() => loadMotifs().length)

  useEffect(() => onMotifs(() => setMotifCount(loadMotifs().length)), [])

  useEffect(() => {
    if (intent?.tab) setPage(intent.tab)
  }, [intent, setPage])

  useEffect(() => onCreateIntent(i => {
    setIntent(i)
    if (i.tab) setPage(i.tab)
  }), [setPage])

  return (
    <div className="stack create-screen" style={{ gap: 12 }} data-tour="create-screen">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }}>
        <h1 style={{ margin: 0 }}>Create</h1>
        <span className="small muted">Fingerstyle chord-melody studio · Beginner &amp; Regular · Floating Hand ready</span>
      </div>

      <div data-tour="create-subtabs">
        <SubTabs
          label="Create studio"
          value={page}
          onChange={setPage}
          tabs={[
            { id: 'write', label: 'Write' },
            { id: 'song', label: 'Song → Tab' },
            { id: 'sketch', label: 'Sketchpad' },
            { id: 'vault', label: 'Motifs', badge: motifCount > 0 ? motifCount : null },
            { id: 'creations', label: 'Creations' },
          ]}
        />
      </div>

      {page === 'write' && (
        <WriteStudio
          intent={intent}
          onClearIntent={() => setIntent(null)}
          onSaved={() => setRefreshKey(k => k + 1)}
        />
      )}
      {page === 'song' && (
        <SongToTab
          initialQuery={intent?.youtubeQuery}
          onSaved={() => setRefreshKey(k => k + 1)}
        />
      )}
      {page === 'sketch' && (
        <Sketchpad
          initialNotes={intent?.sketchNotes}
          banner={intent?.banner}
          onSaved={() => setRefreshKey(k => k + 1)}
        />
      )}
      {page === 'vault' && (
        <MotifVault
          onUse={m => {
            setIntent({
              tab: 'write',
              style: m.style,
              banner: `Motif "${m.name}" ready — select it from the Motif dropdown to weave it in!`,
            })
            setPage('write')
          }}
        />
      )}
      {page === 'creations' && (
        <MyCreations
          refreshKey={refreshKey}
          onRemix={i => {
            setIntent(i)
            setPage('write')
          }}
        />
      )}
    </div>
  )
}
