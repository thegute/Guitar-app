// Floating Synths, Piano, Strings, Organ & Choir Card:
//   - Pick from 12 rich instruments already in KGuitar (Grand Piano, Electric Piano, Wurlitzer, Lo-Fi Keys,
//     Tonewheel Organ, Strings, Cellos, Choir, Juno 106 Pad, Prophet Brass, Shimmer Pad, Moog Bass)
//   - Tab 1 ("Chord & Scale Pads"): 8 Diatonic Chord Pads + 8 Scale-Locked Melody Pads locked to your loop's key!
//     Includes Arpeggiator + ● Record directly into the synced Beat Maker instrument layer.
//   - Tab 2 ("AI Layer + Convert"): 1-tap "AI Follow My Chords" (Pad / Piano / Arp / Stabs) AND non-destructive
//     "Convert Guitar Track → Synth/Strings/Piano" for any recorded Track 1–4!
import { useEffect, useRef, useState } from 'react'
import { audio } from '../audio/engine'
import { haptic } from '../audio/tapFeel'
import { SHARPS, pc } from '../theory/notes'
import { playInstr } from '../studio/sounds'
import { stepsPerBar, type Beat, type PNote } from '../studio/beat'
import { station } from '../looper/station'

const LOOP_INSTRUMENTS: { id: string; label: string; group: string }[] = [
  { id: 'grand', label: 'Grand Piano', group: 'Keys' },
  { id: 'epiano', label: 'Electric Piano', group: 'Keys' },
  { id: 'wurli', label: 'Wurlitzer EP', group: 'Keys' },
  { id: 'lofikeys', label: 'Lo-Fi Keys', group: 'Keys' },
  { id: 'organ', label: 'Hammond Organ', group: 'Keys' },
  { id: 'strings', label: 'String Section', group: 'Strings' },
  { id: 'cellos', label: 'Warm Cellos', group: 'Strings' },
  { id: 'choir', label: 'Choir "Aah"', group: 'Voices' },
  { id: 'juno', label: 'Juno 106 Pad', group: 'Synths' },
  { id: 'prophet', label: 'Prophet Brass', group: 'Synths' },
  { id: 'shimmer', label: 'Shimmer Pad', group: 'Synths' },
  { id: 'moogbass', label: 'Moog Synth Bass', group: 'Bass' },
]

interface DiatonicPad {
  roman: string
  name: string
  notes: number[]
}

function buildDiatonicPads(key: string, minor: boolean): DiatonicPad[] {
  const rootPc = pc(key)
  const base = 48 + rootPc // C3..B3
  const degs = minor
    ? [
        { semi: 0, ivs: [0, 3, 7, 12], roman: 'i', suf: 'm' },
        { semi: 2, ivs: [0, 3, 6, 10], roman: 'ii°', suf: 'm7b5' },
        { semi: 3, ivs: [0, 4, 7, 12], roman: 'III', suf: '' },
        { semi: 5, ivs: [0, 3, 7, 12], roman: 'iv', suf: 'm' },
        { semi: 7, ivs: [0, 3, 7, 10], roman: 'v', suf: 'm7' },
        { semi: 8, ivs: [0, 4, 7, 11], roman: 'VI', suf: 'maj7' },
        { semi: 10, ivs: [0, 4, 7, 12], roman: 'VII', suf: '' },
        { semi: 7, ivs: [0, 4, 7, 10], roman: 'V7', suf: '7' },
      ]
    : [
        { semi: 0, ivs: [0, 4, 7, 12], roman: 'I', suf: '' },
        { semi: 2, ivs: [0, 3, 7, 10], roman: 'ii', suf: 'm7' },
        { semi: 4, ivs: [0, 3, 7, 10], roman: 'iii', suf: 'm7' },
        { semi: 5, ivs: [0, 4, 7, 11], roman: 'IV', suf: 'maj7' },
        { semi: 7, ivs: [0, 4, 7, 10], roman: 'V7', suf: '7' },
        { semi: 9, ivs: [0, 3, 7, 10], roman: 'vi', suf: 'm7' },
        { semi: 10, ivs: [0, 4, 7, 12], roman: '♭VII', suf: '' },
        { semi: 0, ivs: [0, 4, 7, 14], roman: 'Iadd9', suf: 'add9' },
      ]
  return degs.map(d => {
    const noteName = SHARPS[(rootPc + d.semi) % 12]
    return {
      roman: d.roman,
      name: `${noteName}${d.suf}`,
      notes: d.ivs.map(v => base + d.semi + v),
    }
  })
}

export function SynthKeysFloatBody() {
  const st = station()
  const [, bump] = useState(0)
  useEffect(() => st.on(() => bump(n => n + 1)), [st])

  const [tab, setTab] = useState<'play' | 'ai'>('play')
  const [instId, setInstId] = useState('juno')
  const [padMode, setPadMode] = useState<'chords' | 'scale'>('chords')
  const [arp, setArp] = useState(false)
  const [rec, setRec] = useState(false)
  const [activePad, setActivePad] = useState<number | null>(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const handlesRef = useRef<{ stop: (at?: number) => void }[]>([])

  const key = st.s.detected?.key ?? st.beat.key ?? 'E'
  const minor = st.s.detected?.minor ?? st.beat.minor ?? true
  const chordPads = buildDiatonicPads(key, minor)
  const scaleIvs = minor ? [0, 2, 3, 5, 7, 8, 10, 12] : [0, 2, 4, 5, 7, 9, 11, 12]
  const scaleRoot = 60 + pc(key) // C4..B4

  const stopVoices = () => {
    const now = audio().currentTime
    for (const h of handlesRef.current) { try { h.stop(now + 0.04) } catch { /* done */ } }
    handlesRef.current = []
  }

  const recordNotesToBeat = (midis: number[], durSteps: number) => {
    const beat: Beat = { ...st.beat }
    const spb = stepsPerBar(beat)
    const total = beat.bars * spb
    const stepF = (audio().currentTime - st.transport.t0) / st.transport.stepDur
    const step = ((Math.round(stepF) % total) + total) % total
    const trackId = `loop-keys-${instId}`
    const existing = beat.tracks.find(t => t.id === trackId)
    const added: PNote[] = midis.map((m, k) => ({
      s: (step + (arp ? k * 2 : 0)) % total,
      l: Math.max(1, arp ? 2 : durSteps),
      m,
      v: 0.72,
    }))
    const tracks = existing
      ? beat.tracks.map(t => (t.id === trackId ? { ...t, inst: instId, notes: [...t.notes, ...added] } : t))
      : [...beat.tracks, { id: trackId, inst: instId, notes: added, vol: 0.8, space: 0.35 }]
    st.useBeat({ ...beat, tracks })
    if (!st.s.beatOn) st.set({ beatOn: true })
  }

  const triggerNotes = (midis: number[], padIndex: number, durSteps = 8) => {
    stopVoices()
    const ctx = audio()
    void ctx.resume()
    const now = ctx.currentTime
    const stepSec = st.transport.stepDur || 0.125
    const nextHandles: { stop: (at?: number) => void }[] = []
    midis.forEach((m, k) => {
      const when = arp ? now + k * stepSec * 1.5 : now + k * 0.014
      const h = playInstr(instId, m, when, 0.76, { dest: st.transport.beatBus, dur: arp ? stepSec * 2 : 1.1 })
      nextHandles.push(h)
    })
    handlesRef.current = nextHandles
    setActivePad(padIndex)
    haptic('light')
    setTimeout(() => setActivePad(cur => (cur === padIndex ? null : cur)), 240)
    if (rec) {
      if (!st.playing) st.start(0)
      recordNotesToBeat(midis, durSteps)
    }
  }

  const clearSynthLayers = () => {
    const next = st.beat.tracks.filter(t => !t.id.startsWith('loop-keys-') && !t.id.startsWith('loop-layer-'))
    st.useBeat({ ...st.beat, tracks: next })
    setStatus('Cleared recorded synth/piano/strings layers.')
  }

  const convertTrack = async (trackIdx: number, targetInst: string | null) => {
    setBusy(true)
    try {
      const msg = await st.convertTrackToInstrument(trackIdx, targetInst)
      setStatus(msg)
    } finally {
      setBusy(false)
    }
  }

  const activeLayers = st.beat.tracks.filter(t => t.id.startsWith('loop-keys-') || t.id.startsWith('loop-layer-'))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="synthkeys-float">
      <div className="row" style={{ gap: 4, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div className="row" style={{ gap: 4 }}>
          <button className={`chip${tab === 'play' ? ' on' : ''}`} onClick={() => setTab('play')} data-testid="sk-tab-play">🎹 Play Pads</button>
          <button className={`chip${tab === 'ai' ? ' on' : ''}`} onClick={() => setTab('ai')} data-testid="sk-tab-ai">✨ AI & Convert</button>
        </div>
        <span className="chip" style={{ fontSize: 11, padding: '2px 7px' }}>Key: {key}{minor ? 'm' : ''}</span>
      </div>

      <div className="row" style={{ gap: 6, alignItems: 'center' }}>
        <select
          className="select"
          style={{ flex: 1, fontSize: 12, padding: '5px 8px' }}
          value={instId}
          onChange={e => setInstId(e.target.value)}
          aria-label="Synth or keyboard instrument"
          data-testid="sk-inst-select"
        >
          {LOOP_INSTRUMENTS.map(i => (
            <option key={i.id} value={i.id}>{i.label} ({i.group})</option>
          ))}
        </select>
        {tab === 'play' && (
          <div className="seg" role="group" aria-label="Pad mode">
            <button className={padMode === 'chords' ? 'on' : ''} style={{ padding: '4px 7px', fontSize: 11 }} onClick={() => setPadMode('chords')}>Chords</button>
            <button className={padMode === 'scale' ? 'on' : ''} style={{ padding: '4px 7px', fontSize: 11 }} onClick={() => setPadMode('scale')}>Scale</button>
          </div>
        )}
      </div>

      {tab === 'play' ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
            {padMode === 'chords'
              ? chordPads.map((p, idx) => (
                  <button
                    key={p.roman + p.name}
                    onPointerDown={e => { e.preventDefault(); triggerNotes(p.notes, idx, 8) }}
                    style={{
                      minHeight: 50,
                      borderRadius: 10,
                      border: '1.5px solid var(--accent)',
                      background: activePad === idx ? 'var(--accent)' : 'rgba(255,255,255,0.04)',
                      color: activePad === idx ? '#09090b' : 'var(--ink)',
                      fontWeight: 700,
                      fontSize: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      touchAction: 'manipulation',
                    }}
                    data-testid={`sk-chord-${idx}`}
                  >
                    <span>{p.name}</span>
                    <span style={{ fontSize: 10, opacity: 0.7 }}>{p.roman}</span>
                  </button>
                ))
              : scaleIvs.map((semi, idx) => {
                  const midi = scaleRoot + semi
                  const label = SHARPS[midi % 12]
                  return (
                    <button
                      key={semi}
                      onPointerDown={e => { e.preventDefault(); triggerNotes([midi], idx, 2) }}
                      style={{
                        minHeight: 50,
                        borderRadius: 10,
                        border: '1.5px solid #38bdf8',
                        background: activePad === idx ? '#38bdf8' : 'rgba(56,189,248,0.08)',
                        color: activePad === idx ? '#09090b' : 'var(--ink)',
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: 'pointer',
                        touchAction: 'manipulation',
                      }}
                      data-testid={`sk-note-${idx}`}
                    >
                      {label}
                    </button>
                  )
                })}
          </div>

          <div className="row" style={{ gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              className={`btn ${rec ? 'danger' : 'primary'}`}
              style={{ padding: '6px 10px', fontSize: 12 }}
              onClick={() => {
                if (!rec && !st.playing) st.start(0)
                setRec(r => !r)
                setStatus(rec ? 'Recorded keys saved to loop.' : 'Tap chords or scale notes in time — recorded right into your loop!')
              }}
              data-testid="sk-rec-btn"
            >
              {rec ? '⏹ Stop Rec' : '● Record Layer'}
            </button>
            <button className={`chip${arp ? ' on' : ''}`} style={{ fontSize: 11 }} onClick={() => setArp(a => !a)}>
              Arp {arp ? 'ON' : 'Off'}
            </button>
            {activeLayers.length > 0 && (
              <button className="btn ghost" style={{ fontSize: 11, padding: '4px 8px' }} onClick={clearSynthLayers}>
                Clear ({activeLayers.length})
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="small muted">1-Tap AI Follow My Loop Chords ({st.s.detected?.chords?.join(' – ') || `${key}${minor ? 'm' : ''}`}):</span>
            <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
              {([
                ['pad', '✨ Lush Pad'],
                ['piano', '🎹 Piano Comp'],
                ['arp', '🌊 8th Arp'],
                ['stabs', '⚡ Funk Stabs'],
              ] as const).map(([style, label]) => (
                <button
                  key={style}
                  className="btn primary"
                  style={{ padding: '5px 9px', fontSize: 12 }}
                  onClick={() => {
                    const msg = st.addAiInstrumentLayer(instId, style)
                    setStatus(msg)
                    if (!st.playing && st.hasAudio()) st.start(0)
                  }}
                  data-testid={`sk-ai-${style}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 6, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span className="small muted">Convert Recorded Guitar Track → {LOOP_INSTRUMENTS.find(x => x.id === instId)?.label}:</span>
            <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
              {[0, 1, 2, 3].map(idx => {
                const has = !!st.loopOf(idx)
                const cur = st.s.tracks[idx].convertInst
                return (
                  <button
                    key={idx}
                    disabled={!has || busy}
                    className={`chip${cur ? ' on' : ''}`}
                    style={{ fontSize: 11, padding: '4px 8px' }}
                    onClick={() => void convertTrack(idx, cur === instId ? null : instId)}
                    data-testid={`sk-convert-t${idx + 1}`}
                  >
                    T{idx + 1}{cur ? ` (${cur})` : has ? ' → Convert' : ' (empty)'}
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}

      {status && <p className="small muted" style={{ margin: 0 }}>{status}</p>}
    </div>
  )
}
