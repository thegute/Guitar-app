// CAGED explorer: the five shapes of any chord linked up the neck, and what lives inside each shape
// (its arpeggio, its pentatonic box, its scale and its triads).
import { useEffect, useMemo } from 'react'
import { Scale } from 'tonal'
import { TuningExplain } from '../components/TuningExplain'
import { Fretboard, type Mark } from '../components/Fretboard'
import { ChordDiagram } from '../components/ChordDiagram'
import { FingerNeck } from '../components/FingerBox'
import { ProgressionDiagrams, voicingFromFrets } from '../components/ProgressionDiagrams'
import { Chips, KeyPicker, usePersist } from '../components/Controls'
import { strum } from '../audio/pluck'
import { audio } from '../audio/engine'
import { pc, SHARPS } from '../theory/notes'
import type { Instrument } from '../instrument'
import { cagedShapes, shapeWindow } from './caged'
import { usePracticeTimer } from './progress'
import { Zoomable } from '../components/Zoomable'
import { Win, WinArea } from '../components/Win'
import { LayerNeck } from '../components/LayerNeck'
import { VoiceLeadNeck } from '../components/VoiceLeadNeck'
import { BooksWin } from '../books/BooksWin'
import { CagedWarmup } from './CagedWarmupView'
import { ArpeggioConnectView } from './ArpeggioConnectView'
import { voicingToLiveHand } from '../hand/voicingHand'
import { clearFloat, publishFloat } from '../float/bus'

type Overlay = 'chord' | 'arp' | 'penta' | 'scale' | 'triads'
const IV = ['R', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7']

export function CagedExplorer({ inst, onExit, onQuiz }: { inst: Instrument; onExit: () => void; onQuiz: (id: string) => void }) {
  const [mode, setMode] = usePersist<'explore' | 'warmup' | 'connect'>('cagedMode', 'explore')
  const [root, setRoot] = usePersist('cagedRoot', 'C')
  const [minor, setMinor] = usePersist('cagedMinor', false)
  const [sel, setSel] = usePersist<string>('cagedShape', 'all')
  const [overlay, setOverlay] = usePersist<Overlay>('cagedOverlay', 'chord')
  usePracticeTimer('caged', true, false)
  const r = pc(root)
  const shapes = useMemo(() => cagedShapes(r, minor, inst), [r, minor, inst])
  const shape = shapes.find(s => s.letter === sel) ?? null
  const chordPcs = [r, (r + (minor ? 3 : 4)) % 12, (r + 7) % 12]
  const pentaPcs = Scale.get(`${SHARPS[r]} ${minor ? 'minor pentatonic' : 'major pentatonic'}`).notes.map(pc)
  const scalePcs = Scale.get(`${SHARPS[r]} ${minor ? 'aeolian' : 'major'}`).notes.map(pc)
  const sys = inst.shapeSystem.join('')

  const inShape = (s: number, f: number, sh = shape) => !!sh && sh.frets[s] === f
  const inWindow = (f: number, sh = shape) => { if (!sh) return false; const [a, b] = shapeWindow(sh); return f >= a && f <= b }
  const triadSpots = useMemo(() => {
    if (!shape) return new Set<string>()
    const set = new Set<string>()
    const [a, b] = shapeWindow(shape)
    for (let lo = 0; lo + 2 < inst.strings; lo++) {
      const strs = [lo, lo + 1, lo + 2]
      const opts = strs.map(s => { const fs: number[] = []; for (let f = a; f <= b; f++) if (chordPcs.includes((inst.midis[s] + f) % 12)) fs.push(f); return fs })
      for (const x of opts[0]) for (const y of opts[1]) for (const z of opts[2]) {
        const fr = [x, y, z]
        if (new Set(fr.map((f, i) => (inst.midis[strs[i]] + f) % 12)).size === 3 && Math.max(...fr) - Math.min(...fr) <= 4) fr.forEach((f, i) => set.add(`${strs[i]}-${f}`))
      }
    }
    return set
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, inst, r, minor])

  const markFor = (midi: number, s: number, f: number): Mark | null => {
    const p = midi % 12
    const label = IV[(p - r + 12) % 12]
    if (sel === 'all') {
      const owner = shapes.find(sh => sh.frets[s] === f)
      if (!owner) return null
      return { label: owner.letter, role: p === r ? 'root' : 'chord' }
    }
    if (!shape) return null
    if (overlay === 'chord') return inShape(s, f) ? { label, role: p === r ? 'root' : 'chord' } : chordPcs.includes(p) && inWindow(f) ? { label, role: 'ghost' } : null
    if (overlay === 'arp') return chordPcs.includes(p) && inWindow(f) ? { label, role: p === r ? 'root' : 'chord' } : null
    if (overlay === 'penta') return pentaPcs.includes(p) && inWindow(f) ? { label, role: p === r ? 'root' : chordPcs.includes(p) ? 'chord' : 'scale' } : null
    if (overlay === 'scale') return scalePcs.includes(p) && inWindow(f) ? { label, role: p === r ? 'root' : chordPcs.includes(p) ? 'chord' : 'scale' } : null
    return triadSpots.has(`${s}-${f}`) ? { label, role: p === r ? 'root' : 'chord' } : null
  }

  function hear(sh = shape) {
    if (!sh) return
    const ctx = audio()
    void ctx.resume()
    strum(sh.frets.map((f, s) => (f < 0 ? -1 : inst.midis[s] + f)).filter(m => m > 0), ctx.currentTime + 0.02)
  }
  const name = SHARPS[r] + (minor ? 'm' : '')
  const voicing = shape ? { frets: shape.frets, fingers: shape.frets.map(() => 0), barres: [], baseFret: Math.max(1, shape.lo), midi: [] } : null
  const activeCagedShape = shape ?? shapes[0] ?? null
  const cagedLiveHand = useMemo(() => {
    if (!activeCagedShape) return undefined
    const v = voicingFromFrets(activeCagedShape.frets, name, inst)
    return voicingToLiveHand(`${name} · ${activeCagedShape.letter}`, v, { nStr: inst.strings })
  }, [activeCagedShape, name, inst])
  const strNames = useMemo(
    () => inst.tuning.notes.map((n, s) => {
      const p = n.replace(/\d+$/, '')
      return s === inst.strings - 1 && inst.tuning.notes.filter(x => x.replace(/\d+$/, '') === p).length > 1 ? p.toLowerCase() : p
    }),
    [inst],
  )
  useEffect(() => {
    if (mode !== 'explore') return
    publishFloat('caged', {
      title: `CAGED · ${name}`,
      chordNow: name,
      liveHand: cagedLiveHand,
      keyName: `${root} ${minor ? 'minor' : 'major'}`,
      keyPcs: chordPcs,
      tuning: inst.midis,
    })
  }, [mode, name, cagedLiveHand, root, minor, inst.midis])
  useEffect(() => () => clearFloat('caged'), [])

  const SHAPE_TIPS: Record<string, string> = {
    C: `Comes from the open C chord. ${inst.id === 'tenor' ? 'Root on the A string.' : 'Root on the A string, under your ring finger, with another root on the B string.'}`,
    A: `Comes from the open A chord. ${inst.id === 'tenor' ? 'Root on the G string.' : 'Root on the A string; the A-shape barre chord.'}`,
    G: `Comes from the open G chord. ${inst.id === 'tenor' ? 'Root on the E string.' : 'Roots on both E strings; a big stretch, often played partially.'}`,
    E: 'Comes from the open E chord: the classic E-shape barre with the root on the low E.',
    F: 'Comes from the open F chord on ukulele, with the root on the E string.',
    D: `Comes from the open D chord. ${inst.id === 'tenor' ? 'Root on the C string.' : 'Root on the D string; great for high, bright voicings.'}`,
  }

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <button className="btn sm" onClick={onExit}>← Back</button>
        <div className="seg" role="tablist" aria-label="CAGED mode" style={{ flexWrap: 'wrap' }}>
          <button className="btn sm" role="tab" aria-selected={mode === 'explore'} aria-pressed={mode === 'explore'} onClick={() => setMode('explore')} data-testid="caged-tab-explore">
            🧭 Explore Shapes
          </button>
          <button className="btn sm" role="tab" aria-selected={mode === 'warmup'} aria-pressed={mode === 'warmup'} onClick={() => setMode('warmup')} data-testid="caged-tab-warmup">
            🔥 Daily Warmup
          </button>
          <button className="btn sm" role="tab" aria-selected={mode === 'connect'} aria-pressed={mode === 'connect'} onClick={() => setMode('connect')} data-testid="caged-tab-connect">
            🔗 Connect Arpeggios
          </button>
        </div>
        <button className="btn sm" onClick={() => onQuiz('caged-name')}>Quiz me</button>
      </div>
      <h2 style={{ margin: 0 }}>{sys} {mode === 'warmup' ? 'daily warmup' : mode === 'connect' ? 'arpeggio connector' : 'explorer'}</h2>
      {mode === 'warmup' ? (
        <CagedWarmup inst={inst} root={root} setRoot={setRoot} minor={minor} setMinor={setMinor} />
      ) : mode === 'connect' ? (
        <ArpeggioConnectView inst={inst} root={root} setRoot={setRoot} minor={minor} setMinor={setMinor} />
      ) : (
      <>
      <p className="small muted" style={{ margin: 0 }}>
        The five open-chord shapes ({inst.shapeSystem.join(', ')}) can be moved up the neck to play any chord. Placed one after another they cover the
        whole fretboard, always in the order {sys}, and each one hands over to the next on shared notes. Learn the shapes and you can play any chord
        (and its scale and arpeggio) anywhere on the neck.
      </p>
      <WinArea area="caged">
      <Win id="shapes" title="The shapes on the neck" bodyClass="stack">
        <KeyPicker value={root} onChange={setRoot} label="Chord root" />
        <Chips label="Quality" items={[{ id: 'maj', label: 'Major' }, { id: 'min', label: 'Minor' }]} value={minor ? 'min' : 'maj'} onChange={v => setMinor(v === 'min')} />
        <Chips label="Shape" items={[{ id: 'all', label: 'All five' }, ...shapes.map(s => ({ id: s.letter, label: `${s.letter} shape · fret ${s.lo}` }))]} value={sel} onChange={setSel} />
        {!inst.isUke && <TuningExplain midis={inst.midis} />}
        {sel === 'all' ? (
          <Fretboard tuning={inst.midis} fromFret={0} toFret={16} markFor={markFor} onTap={m => { const ctx = audio(); strum([m], ctx.currentTime + 0.01) }} />
        ) : shape && (
          // one shape: the 5-layer stack (shape, triads, pentatonic, mode notes, free fingers)
          <LayerNeck rootPc={r} minor={minor} inst={inst} where="caged" shape={shape.letter} noLinks={['caged']} />
        )}
        {sel === 'all' ? (
          <div className="stack" style={{ gap: 8 }}>
            <ProgressionDiagrams
              items={shapes.map(sh => ({
                name: `${name} · ${sh.letter}`,
                voicing: voicingFromFrets(sh.frets, name, inst),
              }))}
              size={0.72}
              onSelect={(_, idx) => { const picked = shapes[idx]; if (picked) setSel(picked.letter) }}
              label={`All ${sys} shapes for ${name}`}
            />
            <p className="small muted" style={{ margin: 0 }}>
              Each dot is labelled with its shape. Red dots are the root ({name}). Tap any chord box above to hear it and inspect its 5 layers.
            </p>
          </div>
        ) : shape && (
          <div className="stack" style={{ gap: 10 }}>
            {cagedLiveHand && (
              <FingerNeck
                group={cagedLiveHand.group}
                next={null}
                shiftSoon={false}
                expected={[]}
                nowNotes={cagedLiveHand.activeNow}
                cue={cagedLiveHand.cue}
                nStr={inst.strings}
                stringNames={strNames}
                label={`${name} · ${shape.letter} shape`}
                chordLabel={`${name} · ${shape.letter}`}
                mutedStrings={cagedLiveHand.mutedStrings}
                compact3d={false}
                height3d={270}
              />
            )}
            <div className="caged-detail">
              {voicing && <Zoomable id="cagedChord" max={2.2}><ChordDiagram name={`${name} · ${shape.letter} shape`} voicing={voicing} onClick={() => hear()} size={0.95} /></Zoomable>}
              <div className="stack" style={{ gap: 6 }}>
                <p className="small" style={{ margin: 0 }}><b>{shape.letter} shape, frets {shape.lo}–{shape.hi}.</b> {SHAPE_TIPS[shape.letter]}</p>
                <p className="small muted" style={{ margin: 0 }}>Switch the layers on one at a time: the shape, the triads inside it, the pentatonic box around it, the two notes that make it a full mode, and the notes a free finger can add. They all live under the same hand.</p>
                <div className="row">
                  <button className="btn sm" onClick={() => hear()}>▶ Hear it</button>
                  <button className="btn sm" onClick={() => setSel(shapes[(shapes.indexOf(shape) + 1) % shapes.length].letter)}>Next shape up →</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Win>
      <Win id="voice" title="Voice leading: move between chords" bodyClass="stack" hint="A progression in this key with shapes that barely move: gold rings are shared notes (hold them), gold arrows are 3rds and 7ths moving. Practise the changes opens it in Play.">
        <CagedVoice root={r} minor={minor} inst={inst} />
      </Win>
      <Win id="practise-it" title="Practise it" bodyClass="stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          <button className="btn primary" onClick={() => setMode('warmup')}>🔥 Open 5-Step Daily Warmup</button>
          <button className="btn" onClick={() => setMode('connect')}>🔗 Connect Arpeggios Lab</button>
          <button className="btn" onClick={() => onQuiz('caged-name')}>Which shape is this?</button>
          <button className="btn" onClick={() => onQuiz('caged-where')}>Play it with this shape</button>
          <button className="btn" onClick={() => onQuiz('caged-order')}>The order up the neck</button>
        </div>
        <p className="small muted" style={{ margin: 0 }}>Try this on your {inst.noun}: play {name} in all five shapes going up the neck, then back down. Then do it with a different chord every day.</p>
      </Win>
      <BooksWin topics={['caged', 'triads', 'fretboard-notes']} />
      </WinArea>
      </>
      )}
    </div>
  )
}

const PRESETS: Record<'maj' | 'min', { id: string; label: string; ivs: [number, string][] }[]> = {
  maj: [
    { id: 'I-IV-V', label: 'I – IV – V', ivs: [[0, ''], [5, ''], [7, '']] },
    { id: 'I-vi-IV-V', label: 'I – vi – IV – V', ivs: [[0, ''], [9, 'm'], [5, ''], [7, '']] },
    { id: 'ii-V-I', label: 'ii7 – V7 – Imaj7', ivs: [[2, 'm7'], [7, '7'], [0, 'maj7']] },
    { id: 'I-V-vi-IV', label: 'I – V – vi – IV', ivs: [[0, ''], [7, ''], [9, 'm'], [5, '']] },
  ],
  min: [
    { id: 'i-iv-v', label: 'i – iv – V', ivs: [[0, 'm'], [5, 'm'], [7, '']] },
    { id: 'i-VI-III-VII', label: 'i – VI – III – VII', ivs: [[0, 'm'], [8, ''], [3, ''], [10, '']] },
    { id: 'ii-V-i', label: 'iiø – V7 – i', ivs: [[2, 'm7b5'], [7, '7'], [0, 'm7']] },
  ],
}
function CagedVoice({ root, minor, inst }: { root: number; minor: boolean; inst: Instrument }) {
  const list = PRESETS[minor ? 'min' : 'maj']
  const [id, setId] = usePersist('cagedVoice', list[0].id)
  const pre = list.find(p => p.id === id) ?? list[0]
  const chords = pre.ivs.map(([iv, q]) => SHARPS[(root + iv) % 12] + q)
  return (
    <>
      <Chips label="Progression" items={list.map(p => ({ id: p.id, label: p.label }))} value={pre.id} onChange={setId} wrap />
      <VoiceLeadNeck chords={chords} tuning={inst.midis} where="caged" />
    </>
  )
}
