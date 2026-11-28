// Plays a beat: drums, instrument tracks and recorded loops on one clock, looping. Schedules a little ahead on the
// audio clock (so timing is exact even when the screen is busy) and tells the screen where the playhead is.
import { liveSound, quietSound } from '../audio/stopAll'
import { audio, masterInput, setDelayTempo } from '../audio/engine'
import { playDrum, prepareKit, type Voice } from '../audio/drums'
import { playClick, scheduleCountIn } from '../audio/metronome'
import type { Handle } from '../audio/pluck'
import { STEPS_PER_BAR, allRows, beatInPart, curPart, partsMade, playOrder, totalSteps, type Beat, type PartId } from './beat'
import { instr, loadInstr, playInstr } from './sounds'
import { isPlain, isUserPad, type PadDef } from './pads'
import { playPad } from './padPlay'
import { loadSampleBuf } from './padSamples'
import { PerformFx } from './fx'
import { planCountIn, subscribeScheduler, updateClockState } from '../engine/clock'

/** Studio high-damped stereo wood-room / hall reverb IR (early reflections + warm high-frequency rolloff). */
function makeReverb(ctx: AudioContext) {
  const sr = ctx.sampleRate
  const len = Math.floor(sr * 2.2)
  const buf = ctx.createBuffer(2, len, sr)
  const earlyTaps: [number, number, number][] = [
    [0.011, 0.42, 0.34],
    [0.019, 0.31, 0.39],
    [0.029, 0.28, 0.25],
    [0.043, 0.22, 0.27],
    [0.061, 0.17, 0.14],
  ]
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (const [sec, gL, gR] of earlyTaps) {
      const idx = Math.floor(sec * sr)
      if (idx < len) d[idx] += (ch === 0 ? gL : gR) * (ch === 0 ? 1 : -1)
    }
    let lp1 = 0
    let lp2 = 0
    const preDelay = Math.floor(0.016 * sr)
    for (let i = preDelay; i < len; i++) {
      const p = (i - preDelay) / (len - preDelay)
      const env = Math.pow(1 - p, 2.8) * (1 - Math.exp(-(i - preDelay) / (0.018 * sr)))
      const white = Math.random() * 2 - 1
      // Progressive high-frequency air absorption (brighter early, darker warm tail)
      const alpha = 0.38 * (1 - p * 0.72)
      lp1 += alpha * (white - lp1)
      lp2 += alpha * 0.85 * (lp1 - lp2)
      d[i] += lp2 * env * 0.55
    }
  }
  const c = ctx.createConvolver()
  c.buffer = buf
  return c
}

export type LoopFx = 'none' | 'echo' | 'far' | 'space'
/** A recorded loop: volume, mute, and the looper extras: backwards, half speed, one effect. */
export interface LoopLayer { id: string; buf: AudioBuffer; vol: number; mute?: boolean; rev?: boolean; half?: boolean; fx?: LoopFx }
const revBufs = new WeakMap<AudioBuffer, AudioBuffer>()
function backwards(b: AudioBuffer) {
  let r = revBufs.get(b)
  if (!r) {
    r = audio().createBuffer(b.numberOfChannels, b.length, b.sampleRate)
    for (let c = 0; c < b.numberOfChannels; c++) { const s = b.getChannelData(c), d = r.getChannelData(c); for (let i = 0; i < s.length; i++) d[i] = s[s.length - 1 - i] }
    revBufs.set(b, r)
  }
  return r
}

export class StudioTransport {
  beat: Beat
  playing = false
  /** audio time of step 0 of the current pass */
  t0 = 0
  countInTotal = 0
  countInSwung = false
  click = false
  /** Fill held down: a roll plays over the beat */
  fillOn = false
  private crashNext = false
  private stepFns = new Set<(step: number) => void>()
  /** your own samples for some pads (phone only): played instead of the kit's sound */
  custom = new Map<Voice, AudioBuffer>()
  /** files from your phone chosen in a pad's settings, by uri (loaded by the screen) */
  files = new Map<string, AudioBuffer>()
  private unsub: (() => void) | null = null
  private raf = 0
  private next = 0
  private nextT = 0
  private queue: { t: number; s: number; part: PartId }[] = []
  /** the part playing now (patterns A–D) */
  playPart: PartId = 'A'
  private held: Handle[] = []
  private lastNote = new Map<string, number>()
  layers: LoopLayer[] = []
  private layerSrc: AudioBufferSourceNode[] = []
  readonly master: GainNode
  /** performance effects over everything (Effects pad) */
  readonly fx: PerformFx
  readonly drumBus: GainNode
  readonly loopBus: GainNode
  /** the beat itself (drums, instrument tracks, their reverb): the looper can switch it off and keep the loops */
  readonly beatBus: GainNode
  /** a part chosen live (the looper's A/B switch), from the step it starts on; overrides the song chain */
  livePart: { part: PartId; from: number } | null = null
  /** the looper keeps the beat going when you change page while it has loops (see stopAll) */
  keep: () => boolean = () => false
  get kind() { return 'beat' }
  private reverb: ConvolverNode
  private reverbIn: GainNode
  private trackBus = new Map<string, { g: GainNode; send: GainNode }>()

  constructor(beat: Beat) {
    this.beat = beat
    const ctx = audio()
    this.master = ctx.createGain()
    // the beat maker is its own mix (pads, keys, FX), so it goes to the master as one finished stem
    this.fx = new PerformFx(masterInput(), () => ({ stepDur: this.stepDur, t0: this.t0, playing: this.playing }))
    this.master.connect(this.fx.input)
    this.reverb = makeReverb(ctx)
    this.reverbIn = ctx.createGain()
    this.reverbIn.gain.value = 0.8
    this.beatBus = ctx.createGain()
    this.beatBus.connect(this.master)
    this.reverbIn.connect(this.reverb).connect(this.beatBus)
    this.drumBus = ctx.createGain()
    this.drumBus.connect(this.beatBus)
    this.loopBus = ctx.createGain()
    this.loopBus.connect(this.master)
    this.setBeat(beat)
  }

  get stepDur() { return 60 / this.beat.bpm / 4 }
  get loopDur() { return totalSteps(this.beat) * this.stepDur }
  get barDur() { return STEPS_PER_BAR * this.stepDur }

  /** A track's bus (volume + reverb send). */
  bus(trackId: string) {
    let b = this.trackBus.get(trackId)
    if (!b) {
      const ctx = audio()
      const g = ctx.createGain()
      const send = ctx.createGain()
      g.connect(this.beatBus)
      g.connect(send).connect(this.reverbIn)
      b = { g, send }
      this.trackBus.set(trackId, b)
    }
    return b
  }

  setBeat(beat: Beat) {
    const tempoChanged = this.playing && beat.bpm !== this.beat.bpm
    const pos = this.playing ? this.position() : 0
    this.beat = beat
    void prepareKit(beat.kit)
    for (const d of Object.values(beat.pads ?? {})) {
      if (d?.sample) void loadSampleBuf(d.sample)
      if (d?.inst) void loadInstr(d.inst)
    }
    const now = audio().currentTime
    this.drumBus.gain.setTargetAtTime(beat.drumVol, now, 0.02)
    // every part's instruments (the song plays them all)
    for (const p of partsMade(beat)) for (const t of beatInPart(beat, p).tracks) {
      if (!t.inst.startsWith('pad:')) void loadInstr(t.inst)
      const b = this.bus(t.id)
      b.g.gain.setTargetAtTime(t.mute ? 0 : t.vol, now, 0.02)
      b.send.gain.setTargetAtTime(t.space, now, 0.02)
    }
    if (!this.playing) this.playPart = curPart(beat)
    // a new tempo keeps the playhead where it is
    if (tempoChanged) {
      const ctx = audio()
      this.t0 = ctx.currentTime - pos * this.stepDur
      this.restartLayers()
      setDelayTempo(beat.bpm)
      updateClockState({ bpm: beat.bpm, swing: beat.swing })
    }
  }

  /** Where the playhead is, in steps (fractional), from the audio clock. */
  position(at = audio().currentTime) {
    const n = totalSteps(this.beat)
    const s = (at - this.t0) / this.stepDur
    return ((s % n) + n) % n
  }

  private swingOff(step: number) { return step % 2 === 1 ? this.beat.swing * this.stepDur : 0 }

  /** Start playing (after `countIn` beats of click). Returns the audio time of the first beat. */
  start(countIn = 0): number {
    liveSound(this, 'Beat / looper')
    this.stop()
    const ctx = audio()
    void ctx.resume()
    this.playing = true
    const t = ctx.currentTime + 0.08
    const plan = planCountIn({ beats: countIn, bpm: this.beat.bpm, meter: 4, swing: this.beat.swing })
    this.countInTotal = plan.totalBeats
    this.countInSwung = plan.swung
    if (plan.totalBeats > 0) scheduleCountIn(t, plan, 'wood', 1)
    this.t0 = t + plan.durationSec
    this.next = 0
    this.nextT = this.t0
    this.restartLayers()
    setDelayTempo(this.beat.bpm)
    updateClockState({ bpm: this.beat.bpm, swing: this.beat.swing, meter: 4, playing: true, source: 'beat' })
    this.unsub = subscribeScheduler((_now, horizon) => this.schedule(horizon))
    const frame = () => {
      const now = ctx.currentTime
      let last = -1
      while (this.queue.length && this.queue[0].t <= now) { const q = this.queue.shift()!; last = q.s; this.playPart = q.part }
      if (last >= 0) { this.step = last; this.stepFns.forEach(f => f(last)) }
      this.raf = requestAnimationFrame(frame)
    }
    this.raf = requestAnimationFrame(frame)
    return this.t0
  }

  /**
   * Start with step 0 at `t0`, which may already be past (the looper's first free loop: the beat joins in where the
   * loop has got to). Nothing before now is played.
   */
  startFrom(t0: number) {
    liveSound(this, 'Beat / looper')
    this.stop()
    const ctx = audio()
    void ctx.resume()
    this.playing = true
    this.t0 = t0
    this.countInTotal = 0
    this.countInSwung = false
    this.next = Math.max(0, Math.ceil((ctx.currentTime + 0.02 - t0) / this.stepDur))
    this.nextT = this.t0 + this.next * this.stepDur
    this.restartLayers()
    setDelayTempo(this.beat.bpm)
    updateClockState({ bpm: this.beat.bpm, swing: this.beat.swing, meter: 4, playing: true, source: 'beat' })
    this.unsub = subscribeScheduler((_now, horizon) => this.schedule(horizon))
    const frame = () => {
      const now = ctx.currentTime
      let last = -1
      while (this.queue.length && this.queue[0].t <= now) { const q = this.queue.shift()!; last = q.s; this.playPart = q.part }
      if (last >= 0) { this.step = last; this.stepFns.forEach(f => f(last)) }
      this.raf = requestAnimationFrame(frame)
    }
    this.raf = requestAnimationFrame(frame)
  }
  /** The absolute step (counting from the start) at audio time `t`. */
  stepAt(t: number) { return (t - this.t0) / this.stepDur }

  private schedule(horizon = audio().currentTime + 0.25) {
    const n = totalSteps(this.beat)
    while (this.nextT < horizon) {
      const s = this.next % n
      const t = this.nextT + this.swingOff(s)
      // which part plays this time round (the song chain), else the one you're editing
      const order = playOrder(this.beat)
      const part = this.livePart && this.next >= this.livePart.from ? this.livePart.part : order[Math.floor(this.next / n) % order.length]
      const b = beatInPart(this.beat, part)
      for (const r of allRows(b)) {
        // a row with its own length cycles on its own (polyrhythm)
        const i = r.len && r.len > 0 && r.len < n ? this.next % r.len : s
        const v = r.steps[i]
        if (!(v > 0)) continue
        const chance = r.prob?.[i]
        if (chance !== undefined && chance < 1 && Math.random() >= chance) continue
        const k = Math.max(1, Math.min(4, Math.round(r.rat?.[i] ?? 1)))
        for (let j = 0; j < k; j++) this.drum(r.voice, t + (j * this.stepDur) / k, Math.min(1.5, v * r.gain * (j ? 0.82 : 1)))
      }
      // Fill (held): a snare roll rising into toms over the last beat; let go and the next bar starts with a crash
      if (this.fillOn) {
        const q = s % 16
        const voice = q < 12 ? 'snare' : (['tom1', 'tom1', 'tom2', 'tom3'] as const)[q - 12]
        this.drum(voice, t, 0.45 + 0.5 * (q / 15))
        this.crashNext = true
      } else if (this.crashNext && s % 16 === 0) { this.drum('crash', t, 0.95); this.crashNext = false }
      for (const tr of b.tracks) {
        if (tr.mute) continue
        const ts = tr.len && tr.len > 0 && tr.len < n ? this.next % tr.len : s
        for (const note of tr.notes) {
          if (note.s !== ts) continue
          const from = this.lastNote.get(tr.id)
          const dur = note.l * this.stepDur * 0.98
          if (tr.inst.startsWith('pad:')) { const h = this.padNote(tr.inst.slice(4), note.m, t, note.v, this.bus(tr.id).g, note.l); if (h) this.held.push(h) }
          else {
            let dest: AudioNode = this.bus(tr.id).g
            if (typeof note.f === 'number' && note.f >= 200 && note.f <= 8000) {
              const flt = audio().createBiquadFilter()
              flt.type = 'lowpass'
              flt.frequency.setValueAtTime(note.f, t)
              flt.Q.setValueAtTime(2.5, t)
              flt.connect(dest)
              dest = flt
            }
            this.held.push(playInstr(tr.inst, note.m, t, note.v, { dest, dur, from }))
          }
          this.lastNote.set(tr.id, note.m)
        }
      }
      const clickBar = b.rows.length > 0 && b.rows.every(r => r.len === b.bars * 12) ? 12 : 16
      if (this.click && this.next % 4 === 0) playClick(t, 'wood', this.next % clickBar === 0 ? 'accent' : 'beat', 0.6)
      // the loop layers restart at the top of each pass
      if (s === 0 && this.next > 0) this.restartLayers(this.nextT)
      this.queue.push({ t, s, part })
      this.next++
      this.nextT = this.t0 + this.next * this.stepDur
      if (this.held.length > 300) this.held.splice(0, 150)
    }
  }

  /** (Re)start the recorded loops so their first sample lands on step 0. */
  private restartLayers(at?: number) {
    const ctx = audio()
    const when = at ?? this.t0
    if (at === undefined) { this.layerSrc.forEach(s => { try { s.stop() } catch { /* noop */ } }); this.layerSrc = [] }
    if (!this.playing) return
    for (const L of this.layers) {
      if (L.mute) continue
      const src = ctx.createBufferSource()
      src.buffer = L.rev ? backwards(L.buf) : L.buf
      const g = ctx.createGain()
      g.gain.value = L.vol
      src.connect(g)
      this.layerFx(g, L.fx ?? 'none')
      // started late (tempo change, or added while playing): join in at the right point
      const late = Math.max(0, ctx.currentTime - when)
      if (L.half) {
        // half speed: the loop lasts two times round; this pass plays the first or second half of it
        src.playbackRate.value = 0.5
        const pass = Math.round((when - this.t0) / this.loopDur)
        const from = (((pass % 2) + 2) % 2) * (L.buf.duration / 2) + late * 0.5
        if (from < L.buf.duration) { src.start(Math.max(when, ctx.currentTime), from); src.stop(when + this.loopDur + 0.01) }
      } else if (late < L.buf.duration) src.start(Math.max(when, ctx.currentTime), late)
      this.layerSrc.push(src)
    }
    if (this.layerSrc.length > 64) this.layerSrc.splice(0, 32)
  }
  /** A loop's one effect: echo (in time), far away (thin, like an old radio), or space (big reverb). */
  private layerFx(g: GainNode, fx: LoopFx) {
    const ctx = audio()
    if (fx === 'far') {
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600
      g.connect(hp).connect(lp).connect(this.loopBus)
      return
    }
    g.connect(this.loopBus)
    if (fx === 'echo') {
      const d = ctx.createDelay(2); d.delayTime.value = this.stepDur * 3
      const fb = ctx.createGain(); fb.gain.value = 0.38
      const wet = ctx.createGain(); wet.gain.value = 0.5
      g.connect(wet).connect(d); d.connect(fb).connect(d); d.connect(this.loopBus)
    } else if (fx === 'space') {
      const send = ctx.createGain(); send.gain.value = 0.9
      g.connect(send).connect(this.reverbIn)
    }
  }
  /** Loops changed (added, muted, volume): rejoin them where the playhead is. */
  refreshLayers() {
    if (!this.playing) return
    const ctx = audio()
    this.layerSrc.forEach(s => { try { s.stop() } catch { /* noop */ } })
    this.layerSrc = []
    const passStart = this.t0 + Math.floor((ctx.currentTime - this.t0) / this.loopDur) * this.loopDur
    this.restartLayers(passStart)
  }

  /** The step being heard now (-1 when stopped); `onStep` tells you each time it moves. */
  step = -1
  onStep(f: (step: number) => void) { this.stepFns.add(f); return () => { this.stepFns.delete(f) } }

  private drum(voice: string, when: number, vel: number, seq = true): Handle | null {
    // a pad with its own sound or settings
    const def: PadDef | undefined = this.beat.pads?.[voice]
    if (!isPlain(def)) return playPad(def!, voice, when, vel, { kit: this.beat.kit, files: this.files, stepDur: this.stepDur, dest: this.drumBus }, seq)
    if (isUserPad(voice)) return null
    const buf = this.custom.get(voice as Voice)
    if (!buf) { playDrum(voice as Voice, when, Math.min(1, vel), this.drumBus, { kit: this.beat.kit }, Math.max(1, vel)); return null }
    const ctx = audio()
    const src = ctx.createBufferSource()
    src.buffer = buf
    const g = ctx.createGain()
    g.gain.value = 0.9 * vel * vel
    src.connect(g).connect(this.drumBus)
    src.start(Math.max(when, ctx.currentTime))
    return null
  }

  stop() {
    quietSound(this)
    if (this.unsub) { this.unsub(); this.unsub = null }
    cancelAnimationFrame(this.raf)
    const now = audio().currentTime
    this.held.forEach(h => h.stop(now))
    this.held = []
    this.layerSrc.forEach(s => { try { s.stop() } catch { /* noop */ } })
    this.layerSrc = []
    this.queue = []
    this.lastNote.clear()
    this.playing = false
    this.step = -1
    this.stepFns.forEach(f => f(-1))
  }

  /** Keys mode: one of your pads played as an instrument, pitched from its own note (C4 if it has none). */
  padNote(pad: string, midi: number, when: number, vel: number, dest: AudioNode, steps?: number): Handle | null {
    const def = this.beat.pads?.[pad]
    if (!def) return null
    const root = def.src === 'note' || def.src === 'chord' ? def.midi ?? 60 : def.root ?? 60
    const d: PadDef = { ...def, keyShift: midi - root, mode: def.mode === 'loop' ? 'loop' : 'hold', choke: 0, ...(steps ? { len: steps } : {}) }
    return playPad(d, pad, when, vel, { kit: this.beat.kit, files: this.files, stepDur: this.stepDur, dest }, !!steps)
  }
  /** Hit a pad now (finger drumming): plays at once, on the beat's kit. */
  hit(voice: string, vel = 0.9): Handle | null {
    const ctx = audio()
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime
    this.beatBus.gain.setTargetAtTime(1, now, 0.01)
    return this.drum(voice, now, Math.min(1.5, vel * (this.beat.voiceVol?.[voice] ?? 1)), false)
  }
  /** Press a key now; returns the note so it can be released. */
  press(trackId: string, inst: string, midi: number, vel = 0.8): Handle {
    const ctx = audio()
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime
    this.beatBus.gain.setTargetAtTime(1, now, 0.01)
    if (inst.startsWith('pad:')) return this.padNote(inst.slice(4), midi, now, vel, this.bus(trackId).g) ?? { stop: () => {} }
    const from = this.lastNote.get(trackId)
    this.lastNote.set(trackId, midi)
    return playInstr(inst, midi, now, vel, { dest: this.bus(trackId).g, from: instr(inst).slide || instr(inst).synth === 'sub808' ? from : undefined })
  }
}
