// Settings → Sound → SoundFonts (from Liquid Looper, 2026-12-07): open a .sf2 file, try its presets, keep the ones you like
// as beat maker instruments (keyboard, piano roll, note and chord pads) or put a drum kit on your pads.
import { useMemo, useRef, useState } from 'react'
import { audio, route } from '../audio/engine'
import { Ico } from '../components/Icon'
import { parseSf2, sfGroup, zoneFor, type SfFile, type SfPreset } from './sf2'
import { dropSfInstr, fileTag, keepPreset, sfInstrs, sfVoice } from './sfInstr'
import { kitToPads } from './sfKit'

/** Play a preset straight from the open file (nothing saved): a short C major arpeggio, or kick-snare-hat for a kit. */
function tryPreset(f: SfFile, p: SfPreset) {
  const ctx = audio()
  void ctx.resume()
  const dest = route('any', 'keys')
  const notes = p.bank === 128 ? [36, 42, 38, 42] : [60, 64, 67, 72]
  notes.forEach((m, i) => {
    const z = zoneFor(p.zones, m, 100)
    if (!z) return
    const a = Math.max(0, z.start), e = Math.min(f.pcm.length, z.end)
    if (e - a < 16) return
    const buf = ctx.createBuffer(1, e - a, z.sr)
    const ch = buf.getChannelData(0)
    for (let k = a; k < e; k++) ch[k - a] = f.pcm[k] / 32768
    const h = sfVoice(ctx, z, buf, m, ctx.currentTime + 0.05 + i * 0.28, 0.85, dest)
    h.stop(ctx.currentTime + 0.05 + i * 0.28 + (p.bank === 128 ? 0.6 : 0.9))
  })
}

export function SoundFontPanel() {
  const [file, setFile] = useState<{ f: SfFile; tag: string; name: string } | null>(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [q, setQ] = useState('')
  const [kept, setKept] = useState(sfInstrs())
  const input = useRef<HTMLInputElement>(null)
  const open = async (fl: File | undefined) => {
    if (!fl) return
    setBusy('Reading the SoundFont…'); setMsg('')
    try {
      const f = parseSf2(await fl.arrayBuffer())
      setFile({ f, tag: fileTag(f, fl.name), name: fl.name })
      setMsg(`${f.presets.length} sounds in ${f.name || fl.name}. Try them, then keep the ones you like.`)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Couldn\'t read that file.')
    } finally { setBusy('') }
  }
  const shown = useMemo(() => {
    if (!file) return []
    const s = q.trim().toLowerCase()
    return file.f.presets.filter(p => !s || p.name.toLowerCase().includes(s) || sfGroup(p).toLowerCase().includes(s)).slice(0, 200)
  }, [file, q])
  const keptIds = new Set(kept.map(k => k.id))
  return (
    <div className="stack" style={{ gap: 8 }} data-testid="sf-panel">
      <p className="small muted" style={{ margin: 0 }}>A SoundFont (.sf2) is a file of recorded instruments: pianos, strings, horns, basses, drum kits. Keep the
        sounds you like and they show up in the beat maker's instrument lists (only the ones you keep are saved on the phone).</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn sm primary" onClick={() => input.current?.click()} disabled={!!busy} data-testid="sf-open"><Ico n="file" /> Open a SoundFont…</button>
        <input ref={input} type="file" accept=".sf2,*/*" style={{ display: 'none' }} onChange={e => { void open(e.target.files?.[0]); e.target.value = '' }} data-testid="sf-file" />
        {busy && <span className="small muted">{busy}</span>}
      </div>
      {msg && <p className="small" style={{ margin: 0 }} data-testid="sf-msg">{msg}</p>}
      {file && (
        <>
          <input className="input" placeholder="Search: piano, strings, drums…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search the SoundFont" />
          <div className="stack" style={{ gap: 4, maxHeight: 320, overflowY: 'auto' }} data-testid="sf-presets">
            {shown.map(p => {
              const g = sfGroup(p), id = `sf:${file.tag}-${p.bank}-${p.program}`
              return (
                <div key={`${p.bank}-${p.program}-${p.name}`} className="row small" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ flex: 1, minWidth: 120 }}><b>{p.name}</b> <span className="muted">{g}</span></span>
                  <button className="btn sm ghost" onClick={() => tryPreset(file.f, p)} data-testid="sf-try">Try</button>
                  {g === 'Drums'
                    ? <button className="btn sm" disabled={!!busy} data-testid="sf-kit" onClick={() => { setBusy('Putting the kit on your pads…'); void kitToPads(file.f, p).then(setMsg).finally(() => setBusy('')) }}>Put on my pads</button>
                    : keptIds.has(id)
                      ? <span className="small muted">Kept</span>
                      : <button className="btn sm" disabled={!!busy} data-testid="sf-keep" onClick={() => { setBusy('Saving…'); void keepPreset(file.f, p, file.tag).then(k => { setKept(sfInstrs()); setMsg(`${k.name} is in the beat maker under ${k.group}.`) }).finally(() => setBusy('')) }}>Keep</button>}
                </div>
              )
            })}
          </div>
        </>
      )}
      {kept.length > 0 && (
        <div className="stack" style={{ gap: 4 }}>
          <b className="small">Kept from SoundFonts</b>
          {kept.map(k => (
            <div key={k.id} className="row small" style={{ gap: 6, alignItems: 'center' }}>
              <span style={{ flex: 1 }}>{k.name} <span className="muted">{k.group}</span></span>
              <button className="btn sm ghost" onClick={() => void dropSfInstr(k.id).then(() => setKept(sfInstrs()))}>Remove</button>
            </div>
          ))}
        </div>
      )}
      <p className="small muted" style={{ margin: 0 }}>A good free one to start with: GeneralUser GS (about 30 MB, hundreds of instruments and drum kits), from its maker's website.</p>
    </div>
  )
}
