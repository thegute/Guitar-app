// Create → My Creations: all tabs created in Write, Song → Tab, Sketchpad, or Jam,
// with Beginner/Regular & style filters, one-tap Open in Play, Cross-Style Remix, and Jam over chords.
import { useEffect, useMemo, useState } from 'react'
import { useInstrument } from '../instrument'
import { deleteSong, listSongs, type SongDoc } from '../tabs/library'
import { extractMelodyFromSong } from '../compose'
import { style as styleOf } from '../compose/styles'
import { openInPlay, openJam } from '../nav'
import { Chips } from '../components/Controls'
import { songStats } from '../play/songStats'
import type { CreateIntent } from './store'

interface Props {
  refreshKey: number
  onRemix: (intent: CreateIntent) => void
}

export function MyCreations({ refreshKey, onRemix }: Props) {
  const inst = useInstrument()
  const [docs, setDocs] = useState<SongDoc[]>([])
  const [filterDiff, setFilterDiff] = useState<'all' | 'beginner' | 'regular'>('all')
  const [showAllSongs, setShowAllSongs] = useState(false)

  const reload = async () => {
    const all = await listSongs(inst.id)
    setDocs(all.sort((a, b) => b.updated - a.updated))
  }

  useEffect(() => { void reload() }, [inst.id, refreshKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(() => {
    const base = showAllSongs ? docs : docs.filter(d => d.source === 'jam' || d.id.startsWith('create:') || !!d.createMeta)
    if (filterDiff === 'all') return base
    return base.filter(d => d.createMeta?.difficulty === filterDiff)
  }, [docs, filterDiff, showAllSongs])

  const remixDoc = (doc: SongDoc) => {
    const ext = extractMelodyFromSong(doc.song)
    onRemix({
      tab: 'write',
      style: doc.createMeta?.style ?? 'fingerstyle',
      tonic: doc.key?.root ?? doc.createMeta?.tonic ?? 'G',
      mode: (doc.key?.minor ? 'minor' : 'major'),
      chords: ext.chords,
      bars: Math.min(16, Math.max(4, ext.bars)),
      lockedMelody: ext.melody,
      difficulty: doc.createMeta?.difficulty ?? 'beginner',
      chordLayer: true,
      title: `Remix: ${doc.title}`,
      banner: `Remixing "${doc.title}" — pick any of the 8 fingerstyle styles or toggle Beginner / Regular!`,
    })
  }

  const jamDoc = (doc: SongDoc) => {
    const ext = extractMelodyFromSong(doc.song)
    if (!ext.chords.length) return
    try {
      localStorage.setItem('kg:jamProg', JSON.stringify(ext.chords.slice(0, 8)))
      if (doc.key?.root) localStorage.setItem('kg:progKey', JSON.stringify(doc.key.root))
      localStorage.setItem('kg:progMode', JSON.stringify(doc.key?.minor ? 'minor' : 'major'))
      if (doc.song.tempo) localStorage.setItem('kg:progBpm', JSON.stringify(doc.song.tempo))
    } catch { /* ignore */ }
    openJam('jam')
  }

  return (
    <div className="stack" style={{ gap: 10 }} data-tour="create-creations">
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <Chips label="Filter" value={filterDiff} onChange={v => setFilterDiff(v as 'all' | 'beginner' | 'regular')} items={[
          { id: 'all', label: 'All' },
          { id: 'beginner', label: 'Beginner' },
          { id: 'regular', label: 'Regular' },
        ]} />
        <button className={`btn sm${showAllSongs ? ' primary' : ' ghost'}`} onClick={() => setShowAllSongs(v => !v)}>
          {showAllSongs ? 'Showing whole library (Remix any song)' : 'Show all songs to Remix'}
        </button>
      </div>

      {!items.length && (
        <div className="panel stack" style={{ gap: 6 }}>
          <b>No creations saved yet</b>
          <span className="small muted">Generate a chord melody in <b>Write</b>, analyze a song in <b>Song → Tab</b>, or hum an idea in <b>Sketchpad</b> — they&apos;ll appear here.</span>
        </div>
      )}

      {items.map(doc => {
        const st = songStats(doc.id)
        const learned = !!st?.learnedAt
        const meta = doc.createMeta
        return (
          <div key={doc.id} className="panel stack" style={{ gap: 6 }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <div className="stack" style={{ gap: 2 }}>
                <b>{doc.title}</b>
                <span className="small muted">
                  {meta ? `${styleOf(meta.style).label} · ${meta.difficulty === 'beginner' ? 'Beginner' : 'Regular'}${meta.chordLayer ? ' · +Chords' : ' · Melody only'}` : `${doc.song.tracks[0]?.bars.length ?? 0} bars`}
                  {doc.song.tempo ? ` · ${doc.song.tempo} BPM` : ''}
                  {learned ? ' · ✓ Mastered' : ''}
                </span>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button className="btn primary sm" onClick={() => openInPlay(doc)}>Play →</button>
                <button className="btn sm" onClick={() => remixDoc(doc)}>Remix style</button>
                <button className="btn sm" onClick={() => jamDoc(doc)}>Jam chords</button>
                <button className="btn sm ghost" onClick={() => void deleteSong(doc.id).then(reload)}>Delete</button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
