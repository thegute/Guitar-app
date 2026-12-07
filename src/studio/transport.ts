// Plays a beat: drums, instrument tracks and recorded loops on one clock, looping. Schedules a little ahead on the
// audio clock (so timing is exact even when the screen is busy) and tells the screen where the playhead is.
import { liveSound, quietSound } from '../audio/stopAll'
import { audio, masterInput, setDelayTempo } from '../audio/engine'
import { kitBuffer, playDrum, prepareKit, type Voice } from '../audio/drums'
import { playClick, scheduleCountIn } from '../audio/metronome'
import type { Handle } from '../audio/pluck'
import { allRows, stepsPerBar, timeOf, stripIsFlat, beatInPart, curPart, partsMade, playOrder, totalSteps, type Beat, type PartId } from './beat'
import { instr, loadInstr, playInstr } from './sounds'
import { isPlain, isUserPad, type PadDef } from './pads'
import { padBuffer, playPad } from './padPlay'
import { fastHit, fastPadsOn } from './fastPads'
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
  /** when each part's last note ends (808 glides only between overlapping notes) */
  private lastEnd = new Map<string, number>()
  layers: LoopLayer[] = []
  private layerSrc: AudioBufferSourceNode[] = []
  readonly master: GainNode
  /** performance effects over everything (Effects pad) */
  readonly fx: PerformFx
  readonly drumBus: GainNode
  /** the bass, chords and other parts pass through here: it dips on each kick when Duck to the kick is on */
  readonly duckNode: GainNode
  /** each drum's own mix strip (pan, tone, punch), made when it's first used */
  private strips = new Map<string, { input: GainNode; low: BiquadFilterNode; mid: BiquadFilterNode; high: BiquadFilterNode; comp: DynamicsCompressorNode; makeup: GainNode; pan: StereoPannerNode }>()
  readonly loopBus: GainNode
  /** the beat itself (drums, instrument tracks, their reverb): the looper can switch it off and keep the loops */
  readonly beatBus: GainNode
  /** song timeline moves (fade, filter build, drop) */
  readonly autoGain: GainNode
  readonly autoFilt: BiquadFilterNode
  /** the next section of the song, swapped in exactly at the end of this loop */
  private queued: { beat: Beat; onStart?: (t: number) => void } | null = null
  /** a part chosen live (the looper's A/B switch), from the step it starts on; overrides the song chain */
  livePart: { part: PartId; from: number } | null = null
  /** the looper keeps the beat going when you change page while it has loops (see stopAll) */
  keep: () => boolean = () => false
  get kind() { return 'beat' }
  private reverb: ConvolverNode
  private reverbIn: GainNode
  private delayNode: DelayNode
  private delayFb: GainNode
  private delayIn: GainNode
  private drumFilt: BiquadFilterNode
  private drumDelaySend: GainNode
  private drumRevSend: GainNode
  private trackBus = new Map<string, { g: GainNode; filt: BiquadFilterNode; send: GainNode; dSend: GainNode }>()
  private perfRec: { mr: MediaRecorder; dest: MediaStreamAudioDestinationNode; chunks: Blob[] } | null = null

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
    // song automation (the timeline's moves): a volume and a filter on the whole beat
    this.autoGain = ctx.createGain()
    this.autoFilt = ctx.createBiquadFilter()
    this.autoFilt.type = 'lowpass'
    this.autoFilt.frequency.value = 20000
    this.autoFilt.Q.value = 0.8
    this.beatBus.connect(this.autoGain).connect(this.autoFilt).connect(this.master)
    this.reverbIn.connect(this.reverb).connect(this.beatBus)

    // Tempo-synced stereo-friendly echo bus for synth lanes & drums
    this.delayIn = ctx.createGain()
    this.delayNode = ctx.createDelay(2)
    this.delayNode.delayTime.value = Math.min(1.5, (60 / Math.max(40, beat.bpm)) * 0.75)
    this.delayFb = ctx.createGain()
    this.delayFb.gain.value = 0.36
    const delayTone = ctx.createBiquadFilter()
    delayTone.type = 'lowpass'
    delayTone.frequency.value = 4200
    this.delayIn.connect(this.delayNode)
    this.delayNode.connect(delayTone).connect(this.delayFb).connect(this.delayNode)
    delayTone.connect(this.beatBus)

    this.drumBus = ctx.createGain()
    this.drumFilt = ctx.createBiquadFilter()
    this.drumFilt.type = 'lowpass'
    this.drumFilt.frequency.value = 18000
    this.drumFilt.Q.value = 0.7
    this.drumDelaySend = ctx.createGain()
    this.drumDelaySend.gain.value = 0
    this.drumRevSend = ctx.createGain()
    this.drumRevSend.gain.value = 0.06
    this.drumBus.connect(this.drumFilt)
    this.drumFilt.connect(this.beatBus)
    this.drumFilt.connect(this.drumDelaySend).connect(this.delayIn)
    this.drumFilt.connect(this.drumRevSend).connect(this.reverbIn)

    this.duckNode = ctx.createGain()
    this.duckNode.connect(this.beatBus)

    this.loopBus = ctx.createGain()
    this.loopBus.connect(this.master)
    this.setBeat(beat)
  }

  get stepDur() { return 60 / this.beat.bpm / timeOf(this.beat).perBeat }
  get loopDur() { return totalSteps(this.beat) * this.stepDur }
  get barDur() { return stepsPerBar(this.beat) * this.stepDur }

  /** A track's bus (volume + real-time lowpass filter + delay send + reverb send). */
  bus(trackId: string) {
    let b = this.trackBus.get(trackId)
    if (!b) {
      const ctx = audio()
      const g = ctx.createGain()
      const filt = ctx.createBiquadFilter()
      filt.type = 'lowpass'
      filt.frequency.value = 18000
      filt.Q.value = 0.7
      const send = ctx.createGain()
      const dSend = ctx.createGain()
      dSend.gain.value = 0
      g.connect(filt)
      filt.connect(this.duckNode)
      filt.connect(send).connect(this.reverbIn)
      filt.connect(dSend).connect(this.delayIn)
      b = { g, filt, send, dSend }
      this.trackBus.set(trackId, b)
    }
    return b
  }

  /** Sculpt a synth/instrument track's filter, resonance, delay & reverb live. */
  setTrackTone(trackId: string, tone: { cutoff?: number; res?: number; delay?: number; space?: number }) {
    const b = this.bus(trackId)
    const now = audio().currentTime
    if (tone.cutoff !== undefined) b.filt.frequency.setTargetAtTime(Math.max(160, Math.min(18000, tone.cutoff)), now, 0.02)
    if (tone.res !== undefined) b.filt.Q.setTargetAtTime(Math.max(0.5, Math.min(16, tone.res)), now, 0.02)
    if (tone.delay !== undefined) b.dSend.gain.setTargetAtTime(Math.max(0, Math.min(0.85, tone.delay)), now, 0.02)
    if (tone.space !== undefined) b.send.gain.setTargetAtTime(Math.max(0, Math.min(0.95, tone.space)), now, 0.02)
  }

  /** Sculpt the drums bus filter, delay & reverb live. */
  setDrumTone(tone: { cutoff?: number; res?: number; delay?: number; space?: number }) {
    const now = audio().currentTime
    if (tone.cutoff !== undefined) this.drumFilt.frequency.setTargetAtTime(Math.max(180, Math.min(18000, tone.cutoff)), now, 0.02)
    if (tone.res !== undefined) this.drumFilt.Q.setTargetAtTime(Math.max(0.5, Math.min(14, tone.res)), now, 0.02)
    if (tone.delay !== undefined) this.drumDelaySend.gain.setTargetAtTime(Math.max(0, Math.min(0.75, tone.delay)), now, 0.02)
    if (tone.space !== undefined) this.drumRevSend.gain.setTargetAtTime(Math.max(0, Math.min(0.85, tone.space)), now, 0.02)
  }

  /** Start recording the live performance mix (all scenes, pads, FX, and loops) to an audio Blob. */
  startLivePerfRecord(): boolean {
    if (this.perfRec) return true
    if (typeof MediaRecorder === 'undefined') return false
    const ctx = audio()
    if (!ctx.createMediaStreamDestination) return false
    try {
      const dest = ctx.createMediaStreamDestination()
      this.fx.output.connect(dest)
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : ''
      const mr = mime ? new MediaRecorder(dest.stream, { mimeType: mime }) : new MediaRecorder(dest.stream)
      const chunks: Blob[] = []
      mr.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data) }
      mr.start(250)
      this.perfRec = { mr, dest, chunks }
      return true
    } catch {
      return false
    }
  }

  /** Stop live performance recording and resolve with the captured audio Blob. */
  stopLivePerfRecord(): Promise<Blob | null> {
    const rec = this.perfRec
    this.perfRec = null
    if (!rec) return Promise.resolve(null)
    return new Promise(resolve => {
      rec.mr.onstop = () => {
        try { this.fx.output.disconnect(rec.dest) } catch { /* noop */ }
        resolve(rec.chunks.length ? new Blob(rec.chunks, { type: rec.mr.mimeType || 'audio/webm' }) : null)
      }
      try { rec.mr.stop() } catch { resolve(null) }
    })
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
    this.strips.forEach((_, v) => this.applyStrip(v))
    if (!(beat.duck ?? 0)) this.duckNode.gain.setTargetAtTime(1, now, 0.02)
    this.delayNode.delayTime.setTargetAtTime(Math.min(1.5, (60 / Math.max(40, beat.bpm)) * 0.75), now, 0.04)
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

  private swingOff(step: number) { return step % 2 === 1 && timeOf(this.beat).perBeat === 4 ? this.beat.swing * this.stepDur : 0 }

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

  /** Play this beat from the next time round (a song section): exactly on the loop line, counting starts again there. */
  queueAtLoop(beat: Beat, onStart?: (t: number) => void) {
    if (!this.playing) { this.setBeat(beat); onStart?.(audio().currentTime); return }
    this.queued = { beat, onStart }
  }
  clearQueue() { this.queued = null }

  private schedule(horizon = audio().currentTime + 0.25) {
    let n = totalSteps(this.beat)
    while (this.nextT < horizon) {
      if (this.queued && this.next > 0 && this.next % n === 0) {
        const q = this.queued
        this.queued = null
        this.t0 = this.nextT
        this.next = 0
        this.setBeat(q.beat)
        n = totalSteps(this.beat)
        q.onStart?.(this.nextT)
      }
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
        // push / pull: this drum a few ms early or late (never before now)
        const nd = Math.max(-0.06, Math.min(0.06, (this.beat.nudge?.[r.voice] ?? 0) / 1000))
        const tv = Math.max(audio().currentTime + 0.005, t + nd)
        for (let j = 0; j < k; j++) this.drum(r.voice, tv + (j * this.stepDur) / k, Math.min(1.5, v * r.gain * (j ? 0.82 : 1)))
      }
      // Fill (held): a snare roll rising into toms over the last beat; let go and the next bar starts with a crash
      if (this.fillOn) {
        const spb = stepsPerBar(b), q = s % spb, tail = Math.min(4, spb)
        const voice = q < spb - tail ? 'snare' : (['tom1', 'tom1', 'tom2', 'tom3'] as const)[Math.min(3, q - (spb - tail))]
        this.drum(voice, t, 0.45 + 0.5 * (q / Math.max(1, spb - 1)))
        this.crashNext = true
      } else if (this.crashNext && s % stepsPerBar(b) === 0) { this.drum('crash', t, 0.95); this.crashNext = false }
      for (const tr of b.tracks) {
        if (tr.mute) continue
        const ts = tr.len && tr.len > 0 && tr.len < n ? this.next % tr.len : s
        for (const note of tr.notes) {
          if (note.s !== ts) continue
          // a slide from the last note only when the notes overlap (legato), the way 808 glides are written
          const legato = (this.lastEnd.get(tr.id) ?? -1) >= t - 0.012
          const from = tr.inst === 'sub808' || tr.inst.includes('808') ? (legato ? this.lastNote.get(tr.id) : undefined) : this.lastNote.get(tr.id)
          const dur = note.l * this.stepDur * 0.98
          this.lastEnd.set(tr.id, t + note.l * this.stepDur * (note.l > 1 ? 1.02 : 0.98))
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
      // the click on every counted beat (the groups of the time signature; the old waltz rows of 12 count in 3)
      const ts = timeOf(b)
      const waltzRows = !b.time && b.rows.length > 0 && b.rows.every(r => r.len === b.bars * 12)
      const spbC = waltzRows ? 12 : ts.steps, inBar = s % spbC
      const onBeat = waltzRows ? inBar % 4 === 0 : ts.groups.includes(inBar)
      if (this.click && onBeat) playClick(t, 'wood', inBar === 0 ? 'accent' : 'beat', 0.6)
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
    if (!isPlain(def)) return playPad(def!, voice, when, vel, { kit: this.beat.kit, files: this.files, stepDur: this.stepDur, dest: this.voiceOut(voice) }, seq)
    if (isUserPad(voice)) return null
    const buf = this.custom.get(voice as Voice)
    if (!buf) {
      playDrum(voice as Voice, when, Math.min(1, vel), this.voiceOut(voice), { kit: this.beat.kit, semis: this.beat.tune?.[voice] ?? 0 }, Math.max(1, vel))
      // stacked sounds play with it (each through its own strip)
      for (const extra of this.beat.stack?.[voice] ?? []) if (extra !== voice) playDrum(extra as Voice, when, Math.min(1, vel * 0.85), this.voiceOut(extra), { kit: this.beat.kit, semis: this.beat.tune?.[extra] ?? 0 }, Math.max(1, vel))
      this.duckFor(voice, when)
      return null
    }
    const ctx = audio()
    const src = ctx.createBufferSource()
    src.buffer = buf
    const g = ctx.createGain()
    g.gain.value = 0.9 * vel * vel
    src.connect(g).connect(this.voiceOut(voice))
    src.start(Math.max(when, ctx.currentTime))
    this.duckFor(voice, when)
    return null
  }

  /** where a drum plays into: its own strip when it has settings, else straight into the drums */
  private voiceOut(voice: string): AudioNode {
    const st = this.beat.strip?.[voice]
    if (stripIsFlat(st)) return this.drumBus
    let c = this.strips.get(voice)
    if (!c) {
      const ctx = audio()
      const input = ctx.createGain()
      const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 120
      const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 0.9
      const high = ctx.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 6000
      const comp = ctx.createDynamicsCompressor()
      const makeup = ctx.createGain()
      const pan = ctx.createStereoPanner()
      input.connect(low).connect(mid).connect(high).connect(comp).connect(makeup).connect(pan).connect(this.drumBus)
      c = { input, low, mid, high, comp, makeup, pan }
      this.strips.set(voice, c)
    }
    this.applyStrip(voice)
    return c.input
  }
  private applyStrip(voice: string) {
    const c = this.strips.get(voice)
    if (!c) return
    const st = this.beat.strip?.[voice] ?? {}
    const now = audio().currentTime
    c.low.gain.setTargetAtTime(st.low ?? 0, now, 0.02)
    c.mid.gain.setTargetAtTime(st.mid ?? 0, now, 0.02)
    c.high.gain.setTargetAtTime(st.high ?? 0, now, 0.02)
    c.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, st.pan ?? 0)), now, 0.02)
    // punch: a fast-ish compressor that lets the attack through and evens the body, with make-up gain
    const p = Math.max(0, Math.min(1, st.punch ?? 0))
    c.comp.threshold.setTargetAtTime(-6 - 24 * p, now, 0.02)
    c.comp.ratio.setTargetAtTime(1 + 5 * p, now, 0.02)
    c.comp.attack.setTargetAtTime(0.012, now, 0.02)
    c.comp.release.setTargetAtTime(0.12, now, 0.02)
    c.makeup.gain.setTargetAtTime(1 + 0.9 * p, now, 0.02)
  }
  /** Duck to the kick: the other parts dip for a moment on every kick */
  private duckFor(voice: string, when: number) {
    const a = Math.max(0, Math.min(1, this.beat.duck ?? 0))
    if (!a || voice !== 'kick') return
    const g = this.duckNode.gain
    const t = Math.max(when, audio().currentTime)
    g.setTargetAtTime(1 - 0.75 * a, t, 0.004)
    g.setTargetAtTime(1, t + 0.03, 0.06 + 0.1 * a)
  }

  /** Cut the notes that are ringing or already on their way (Clear all while it plays: nothing left hanging). */
  hush() {
    const now = audio().currentTime
    this.held.forEach(h => h.stop(now))
    this.held = []
    this.lastNote.clear()
    this.lastEnd.clear()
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
    const v = Math.min(1.5, vel * (this.beat.voiceVol?.[voice] ?? 1))
    const fast = this.fastHit(voice, v)
    if (fast) { this.duckFor(voice, now); return fast }
    return this.drum(voice, now, v, false)
  }
  private fastOpen: Handle | null = null
  /** Fast pads (fastPads.ts): the tap straight through Android when nothing needs it inside the mix. */
  private fastHit(voice: string, v: number): Handle | null {
    if (!fastPadsOn()) return null
    const def: PadDef | undefined = this.beat.pads?.[voice]
    const ownStrip = !stripIsFlat(this.beat.strip?.[voice])
    const effectOn = this.fx.kind !== null
    let pb: { buf: AudioBuffer; start: number; end: number } | null = null
    let rate = 1, reverse = false, oneshot = true
    if (isPlain(def)) {
      if (isUserPad(voice) || this.custom.get(voice as Voice) || (this.beat.stack?.[voice]?.length ?? 0) > 0) return null
      const k = kitBuffer(voice as Voice, this.beat.kit)
      if (!k) return null
      pb = { buf: k.buf, start: k.off, end: k.buf.duration }
      rate = Math.pow(2, (this.beat.tune?.[voice] ?? 0) / 12)
    } else {
      const d = def!
      if (d.src === 'note' || d.src === 'chord' || d.choke || d.fadeIn || (d.pitchMode === 'keep' && Math.abs(d.pitch ?? 0) > 0.005)) return null
      pb = padBuffer(d, voice, this.beat.kit, this.files)
      if (!pb) return null
      oneshot = (d.mode ?? 'oneshot') === 'oneshot'
      rate = Math.pow(2, ((d.pitch ?? 0) + (d.keyShift ?? 0)) / 12)
      reverse = !!d.reverse
      v *= d.vol ?? 1
    }
    const h = fastHit({ buf: pb.buf, start: pb.start, end: pb.end, reverse, vol: 0.9 * v * v * (this.beat.drumVol ?? 1), rate, oneshot, ownStrip, effectOn })
    if (!h) return null
    // the hi-hats cut each other off, like the kit does
    if (voice === 'hat' || voice === 'pedal') { this.fastOpen?.stop(); this.fastOpen = null }
    if (voice === 'open') { this.fastOpen?.stop(); this.fastOpen = h }
    return h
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
