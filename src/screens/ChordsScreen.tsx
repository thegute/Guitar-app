import { useEffect, useMemo, useRef, useState } from 'react'
import { Chord } from 'tonal'
import { CHORD_GROUPS, SUFFIX_FORMULA, chordSymbol } from '../theory/chords'
import { useInstrument } from '../instrument'
import { ChordDiagram } from '../components/ChordDiagram'
import { Fretboard } from '../components/Fretboard'
import { Chips, KeyPicker, usePersist } from '../components/Controls'
import { strum } from '../audio/pluck'
import { pc, pcName, friendly, INTERVAL_LABELS } from '../theory/notes'
import { ChordExtras } from '../components/ChordExtras'
import { useScreenInfo } from '../assistant/screen'
import { Win, WinArea } from '../components/Win'
import { LayerNeck } from '../components/LayerNeck'
import { VoiceLeadNeck } from '../components/VoiceLeadNeck'
import { HarmonicFlowCoach } from '../components/HarmonicFlowCoach'
import { useStrumState } from '../audio/strumMachine'
import { openFlowCoach, openStrumGrid } from '../nav'
import { InYourCourses } from '../lessons/InYourCourses'
import { Hand3DView } from '../components/Hand3DView'
import { FingerNeck, useFullHandPrefs } from '../components/FingerBox'
import { voicingToLiveHand } from '../hand/voicingHand'
import { clearFloat, publishFloat } from '../float/bus'
import { allChordVersions, filterChordVersions, type ChordVersionFilter } from '../theory/chordVersions'

const TONAL_SUFFIX: Record<string, string> = {
  major: '', minor: 'm', '5': '5', aug7: '7#5', mmaj7: 'mMaj7', alt: '7alt', '69': '6/9', m69: 'm6/9', '9#11': '9#11',
}

export function ChordsScreen() {
  const [subTab, setSubTab] = usePersist<'library' | 'flow'>('chordsSubTab', 'library')
  const strumState = useStrumState()
  useEffect(() => {
    const onSub = (e: Event) => {
      const next = (e as CustomEvent<string>).detail
      if (next === 'library' || next === 'flow') setSubTab(next)
    }
    window.addEventListener('kg-chords-subtab', onSub)
    return () => window.removeEventListener('kg-chords-subtab', onSub)
  }, [setSubTab])
  const [root, setRoot] = usePersist('chordRoot', 'C')
  const [suffix, setSuffix] = usePersist('chordSuffix', 'major')
  const [group, setGroup] = useState(() => CHORD_GROUPS.find(g => g.types.some(t => t.suffix === suffix))?.name ?? 'Basic')
  const [versionFilter, setVersionFilter] = useState<ChordVersionFilter>('all')
  const [sel, setSel] = useState(0)
  const [labels, setLabels] = usePersist<'notes' | 'intervals'>('chordLabels', 'intervals')
  const stripRef = useRef<HTMLDivElement>(null)
  const inst = useInstrument()
  const name = chordSymbol(root, suffix)
  const allVersions = useMemo(() => allChordVersions(name, inst, suffix), [name, inst, suffix])
  const versions = useMemo(() => filterChordVersions(allVersions, versionFilter), [allVersions, versionFilter])
  const safeSel = Math.max(0, Math.min(sel, Math.max(0, versions.length - 1)))
  const activeVer = versions[safeSel]
  const v = activeVer?.voicing
  const tonal = Chord.get(root + (TONAL_SUFFIX[suffix] ?? suffix))
  const notes = tonal.empty ? [] : tonal.notes.map(friendly)
  const r = pc(root)
  const pcs = new Set(notes.map(pc))
  const tuning = inst.midis
  const liveHand = useMemo(
    () => (activeVer ? voicingToLiveHand(name, activeVer.voicing, { inversion: activeVer.inversion, nStr: inst.strings }) : undefined),
    [name, activeVer, inst.strings],
  )
  useEffect(() => {
    const card = stripRef.current?.querySelector<HTMLElement>('[data-active="true"]')
    if (card && stripRef.current) {
      card.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
    }
  }, [safeSel, versionFilter, name])
  useEffect(() => {
    if (subTab !== 'library') return
    publishFloat('chords', {
      title: `Chords · ${name}`,
      chordNow: name,
      liveHand,
      keyName: `${root} ${/^m(?!aj)|^minor/.test(suffix) ? 'minor' : 'major'}`,
      keyPcs: [...pcs],
      tuning,
    })
  }, [subTab, name, liveHand, root, suffix, tuning])
  useEffect(() => () => clearFloat('chords'), [])
  useScreenInfo('chords', {
    label: `Tools → Chords: ${name}${activeVer ? ` (${activeVer.label})` : ''}`,
    summary: `In Tools → Chords looking at ${name} on ${inst.label.toLowerCase()} (${inst.tuning.name}). Notes: ${notes.join(' ') || '?'}. ${v ? `${activeVer!.label} (${safeSel + 1} of ${versions.length}): frets low to high string ${v.frets.map(f => (f < 0 ? 'x' : f)).join(' ')}${v.barres.length ? `, barre at fret ${v.barres.join(', ')}` : ''}.` : 'No shape for this chord on this instrument.'} Labels show ${labels}.`,
  })

  function play(i: number) {
    const idx = Math.max(0, Math.min(i, versions.length - 1))
    setSel(idx)
    const vv = versions[idx]?.voicing
    if (vv) strum(vv.frets.map((f, s) => (f < 0 ? -1 : tuning[s] + f)).filter(m => m > 0))
  }

  const openCount = allVersions.filter(x => x.category === 'open').length
  const barreCount = allVersions.filter(x => x.category === 'barre').length
  const triadCount = allVersions.filter(x => x.category.startsWith('triad-')).length

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <h1>Chords{inst.isUke ? <span className="muted small"> · {inst.label}</span> : null}</h1>
        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {strumState.playing && (
            <button className="strum-live-badge" onClick={() => openStrumGrid()} title="Jump to live Strum Grid">
              🎸 Now: {strumState.currentChord} → {strumState.nextChord}
            </button>
          )}
          <div className="seg" role="tablist" aria-label="Chords view">
            <button role="tab" aria-selected={subTab === 'library'} onClick={() => setSubTab('library')} data-testid="chords-tab-library">
              Chord Library
            </button>
            <button role="tab" aria-selected={subTab === 'flow'} onClick={() => setSubTab('flow')} data-testid="chords-tab-flow">
              🌀 Flow Coach
            </button>
          </div>
        </div>
      </div>

      {subTab === 'flow' ? (
        <HarmonicFlowCoach />
      ) : (
      <WinArea area="chords" className="win-cols">
      <Win id="pick" title="Pick a chord" className="panel" bodyClass="stack">
      <KeyPicker value={root} onChange={k => { setRoot(k); setSel(0) }} label="Root note" />
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <Chips
          label="Common chord types"
          items={[
            { id: 'major', label: 'Maj' },
            { id: 'minor', label: 'm' },
            { id: '7', label: '7' },
            { id: 'm7', label: 'm7' },
            { id: 'maj7', label: 'maj7' },
            { id: 'sus4', label: 'sus4' },
          ]}
          value={suffix}
          onChange={s => {
            setSuffix(s)
            setGroup(CHORD_GROUPS.find(g => g.types.some(t => t.suffix === s))?.name ?? group)
            setSel(0)
          }}
        />
        <select
          className="select sm"
          style={{ width: 'auto', minWidth: 150 }}
          value={suffix}
          aria-label="All chord types"
          data-testid="chords-type-select"
          onChange={e => {
            const s = e.target.value
            setSuffix(s)
            setGroup(CHORD_GROUPS.find(g => g.types.some(t => t.suffix === s))?.name ?? group)
            setSel(0)
          }}
        >
          {CHORD_GROUPS.map(g => (
            <optgroup key={g.name} label={g.name}>
              {g.types.map(t => <option key={t.suffix} value={t.suffix}>{t.label}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', paddingTop: 4 }}>
        <button
          className="btn sm"
          onClick={() => openFlowCoach({ tonic: root, minor: /^m(?!aj)|^minor/.test(suffix), startChord: name, targetTab: 'chords' })}
          data-testid="chords-explore-flow"
        >
          🌀 Explore {name} in Flow Coach →
        </button>
      </div>
      </Win>

        <Win id="shapes" title="All versions up the neck" className="panel">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
            <div className="row" style={{ alignItems: 'baseline', gap: 10 }}>
              <div className="readout" style={{ fontSize: 50 }}>{name}</div>
              {activeVer && (
                <span className="badge" data-testid="chords-active-version" style={{ fontSize: 12 }}>
                  {activeVer.label}
                </span>
              )}
            </div>
            <div className="small muted" style={{ textAlign: 'right' }}>
              <div>{SUFFIX_FORMULA[suffix] ?? ''}</div>
              <div>{notes.join(' ')}</div>
            </div>
          </div>

          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            <div className="row" style={{ gap: 4, flexWrap: 'wrap' }} role="group" aria-label="Filter chord versions" data-testid="chords-version-filter">
              {([
                { id: 'all', label: `All (${allVersions.length})` },
                ...(openCount > 0 ? [{ id: 'open' as const, label: `Open (${openCount})` }] : []),
                ...(barreCount > 0 ? [{ id: 'barre' as const, label: `Barres (${barreCount})` }] : []),
                ...(triadCount > 0 ? [{ id: 'triads' as const, label: `Triads (${triadCount})` }] : []),
              ] as { id: ChordVersionFilter; label: string }[]).map(f => (
                <button
                  key={f.id}
                  type="button"
                  className={`chip${versionFilter === f.id ? ' on' : ''}`}
                  aria-pressed={versionFilter === f.id}
                  onClick={() => { setVersionFilter(f.id); setSel(0) }}
                  data-testid={`chords-filter-${f.id}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="row" style={{ gap: 5, alignItems: 'center' }}>
              {versions.length > 1 && (
                <div className="row" style={{ gap: 3, alignItems: 'center' }}>
                  <button type="button" className="btn sm ghost" onClick={() => play((safeSel - 1 + versions.length) % versions.length)} aria-label="Previous chord version" data-testid="chords-prev-ver">◀</button>
                  <span className="small muted tabular" style={{ fontSize: 11 }}>{safeSel + 1}/{versions.length}</span>
                  <button type="button" className="btn sm ghost" onClick={() => play((safeSel + 1) % versions.length)} aria-label="Next chord version" data-testid="chords-next-ver">▶</button>
                </div>
              )}
              <button type="button" className="btn sm" onClick={() => play(safeSel)} title="Hear this shape" data-testid="chords-strum-btn">▶ Strum</button>
              <ChordFullHandControls />
            </div>
          </div>

          {v && <ChordFullHandPreview name={name} voicing={v} inst={inst} inversion={activeVer?.inversion} />}

          <div
            ref={stripRef}
            data-testid="chords-version-strip"
            style={{
              display: 'flex',
              gap: 8,
              overflowX: 'auto',
              padding: '4px 2px 8px',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {versions.map((ver, i) => {
              const isAct = i === safeSel
              return (
                <div
                  key={ver.id}
                  data-active={isAct ? 'true' : 'false'}
                  data-testid={`chord-ver-card-${i}`}
                  onClick={() => play(i)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(i) } }}
                  style={{
                    flex: '0 0 auto',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                    padding: '6px 6px 4px',
                    borderRadius: 10,
                    cursor: 'pointer',
                    border: `1.5px solid ${isAct ? 'var(--accent, #22d3ee)' : 'rgba(255,255,255,0.12)'}`,
                    background: isAct ? 'rgba(34,211,238,0.12)' : 'rgba(15,18,24,0.45)',
                    transition: 'border-color 140ms, background 140ms',
                  }}
                >
                  <span
                    className="small"
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      color: isAct ? '#7dd3fc' : 'var(--fg)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {ver.shortLabel}
                  </span>
                  <div style={{ pointerEvents: 'none' }}>
                    <ChordDiagram voicing={ver.voicing} active={false} size={0.78} />
                  </div>
                </div>
              )
            })}
            {versions.length === 0 && <p className="muted">No shapes for this chord yet.</p>}
          </div>
        </Win>
        <Win id="neck" title={`Every ${name} note on the neck`} className="panel">
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Chips label="Labels" items={[{ id: 'intervals', label: 'Intervals' }, { id: 'notes', label: 'Notes' }]} value={labels} onChange={setLabels} />
          </div>
          <p className="small muted" style={{ margin: '6px 0 10px' }}>Gold dots show the shape you picked. Red is the root.</p>
          <Fretboard
            tuning={inst.midis}
            markFor={(midi, s, f) => {
              const p = midi % 12
              if (!pcs.has(p)) return null
              const inShape = v && v.frets[s] === f
              const label = labels === 'notes' ? notes.find(n => pc(n) === p) ?? '' : INTERVAL_LABELS[(p - r + 12) % 12]
              if (inShape) return { label, role: p === r ? 'root' : 'chord' }
              return { label, role: p === r ? 'root' : 'ghost' }
            }}
            onTap={midi => strum([midi])}
          />
        </Win>
        <Win id="layers" title={`${name}: the 5-layer neck`} className="panel" hint="Pick a shape, then switch the layers on and off: the shape, the triads inside it, the pentatonic box around it, the two notes that make it a full mode, and the notes a free finger can add (the violet ones: tap one to hear the chord with that hammer-on).">
          <LayerNeck rootPc={r} minor={/^m(?!aj)|^minor|dim|m7b5/.test(suffix)} inst={inst} where="chords" noLinks={['chord']} />
        </Win>
        <Win id="voice" title={`Voice leading from ${name}`} className="panel" hint="Pick a chord to move to: the shapes are chosen so your hand barely moves. Gold rings = notes both chords share (keep that finger down); gold arrows = the 3rds and 7ths moving.">
          <VoiceFrom name={name} root={root} minor={/^m(?!aj)|^minor/.test(suffix)} tuning={inst.midis} flats={/b/.test(root)} />
        </Win>
      <ChordExtras root={root} suffix={suffix} voicing={v} />
      <Win id="courses" title="From your video courses" className="panel">
        <InYourCourses topics={['triads', 'chords', 'diatonic', 'caged', 'arpeggios']} title="Chord, triad & rhythm lessons" />
      </Win>
      </WinArea>
      )}
    </div>
  )
}

/** The usual next chords from this one (IV, V, vi, ii in its key; for minor: iv, v, bVI, bVII), as voice-led moves. */
function VoiceFrom({ name, root, minor, tuning, flats }: { name: string; root: string; minor: boolean; tuning: number[]; flats: boolean }) {
  const r = pc(root)
  const nm = (iv: number, q: string) => pcName((r + iv) % 12, flats) + q
  const nexts = minor ? [nm(5, 'm'), nm(7, ''), nm(8, ''), nm(10, ''), nm(7, '7')] : [nm(5, ''), nm(7, ''), nm(9, 'm'), nm(2, 'm'), nm(7, '7')]
  const [to, setTo] = useState(nexts[0])
  const target = nexts.includes(to) ? to : nexts[0]
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="chips" role="group" aria-label="Move to">
        {nexts.map(n => <button key={n} className="chip" aria-pressed={n === target} onClick={() => setTo(n)}>{name} → {n}</button>)}
      </div>
      <VoiceLeadNeck chords={[name, target]} tuning={tuning} where="chords" steppable={false} flats={flats} />
    </div>
  )
}

function ChordFullHandControls() {
  const { fullHand, setFullHand } = useFullHandPrefs()
  return (
    <div className="seg" role="group" aria-label="Chord hand display mode">
      <button
        type="button"
        className={`btn sm${fullHand ? ' primary' : ' ghost'}`}
        aria-pressed={fullHand}
        onClick={() => setFullHand(true)}
        data-testid="chords-toggle-full-hand"
      >
        3D Hand
      </button>
      <button
        type="button"
        className={`btn sm${!fullHand ? ' primary' : ' ghost'}`}
        aria-pressed={!fullHand}
        onClick={() => setFullHand(false)}
        data-testid="chords-toggle-original-hand"
      >
        Original
      </button>
    </div>
  )
}

function ChordFullHandPreview({
  name,
  voicing,
  inst,
  inversion,
}: {
  name: string
  voicing: { frets: number[]; fingers: number[]; barres: number[]; baseFret?: number }
  inst: ReturnType<typeof useInstrument>
  inversion?: string
}) {
  const { fullHand } = useFullHandPrefs()
  const data = useMemo(() => voicingToLiveHand(name, voicing, { inversion, nStr: inst.strings }), [name, voicing, inversion, inst.strings])
  const strNames = useMemo(
    () =>
      inst.tuning.notes.map((n, s) => {
        const p = n.replace(/\d+$/, '')
        return s === inst.strings - 1 && inst.tuning.notes.filter(x => x.replace(/\d+$/, '') === p).length > 1 ? p.toLowerCase() : p
      }),
    [inst],
  )
  return (
    <div style={{ margin: '10px 0 8px' }} data-testid="chords-full-hand-box">
      {fullHand ? (
        <Hand3DView
          group={data.group}
          activeNow={data.activeNow}
          nStr={inst.strings}
          chordLabel={name}
          mutedStrings={data.mutedStrings}
          cue={data.cue}
          height={300}
        />
      ) : (
        <FingerNeck
          group={data.group}
          next={null}
          shiftSoon={false}
          expected={[]}
          nowNotes={data.activeNow}
          cue={data.cue}
          nStr={inst.strings}
          stringNames={strNames}
          label={`${name} chord grip`}
          chordLabel={name}
          mutedStrings={data.mutedStrings}
          compact3d={false}
          height3d={290}
          hideModeRow
        />
      )}
    </div>
  )
}
