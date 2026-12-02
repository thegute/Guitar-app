// Per-Track Guitar Pedalboard FX Engine for the 4-Track Looper.
// Supports stackable live non-destructive Web Audio pedals on EVERY track (1–4) independently,
// plus offline pitch/instrument render descriptors (Octave Down, Octave Up, 5th Harmony, Synth/Strings/Piano/Organ/Choir)
// and 1-tap curated guitar/bass/ambient presets.
import { shiftSamples } from '../studio/pitchShift'
import { applyMicFx } from '../studio/micFx'
import { each, midOf, type Take } from './take'

export type TrackFxId =
  // Drive & Tone (real-time live Web Audio)
  | 'boost'
  | 'overdrive'
  | 'crunch'
  | 'fuzz'
  | 'acoustic'
  | 'autowah'
  | 'lofi'
  // Modulation (real-time live Web Audio)
  | 'chorus'
  | 'phaser'
  | 'flanger'
  | 'tremolo'
  | 'rotary'
  // Space & Time (tempo-synced real-time live Web Audio)
  | 'slapback'
  | 'delay8'
  | 'delayDot8'
  | 'delay4'
  | 'hall'
  | 'shimmer'
  // Pitch & Layer (cached per-track buffer transform)
  | 'octDown'
  | 'octUp'
  | 'fifth'
  | 'synthPad'

export type TrackFxGroup = 'drive' | 'mod' | 'space' | 'pitch'

export interface TrackFxDef {
  id: TrackFxId
  label: string
  short: string
  group: TrackFxGroup
  hint: string
  defaultAmt: number
  /** true = rendered into track audio buffer (pitch/synth), false = live real-time Web Audio node */
  bufferFx?: boolean
}

export const TRACK_FX: TrackFxDef[] = [
  // Drive & Tone
  { id: 'boost', label: 'Clean Boost', short: 'Boost', group: 'drive', hint: 'Clean +6 dB punch & sparkle for solos', defaultAmt: 0.6 },
  { id: 'overdrive', label: 'Tube Overdrive', short: 'OD', group: 'drive', hint: 'Warm asymmetric tube breakup for blues & rock', defaultAmt: 0.55 },
  { id: 'crunch', label: 'Crunch Amp', short: 'Crunch', group: 'drive', hint: 'Tight mid-forward rock rhythm crunch + cab filter', defaultAmt: 0.65 },
  { id: 'fuzz', label: 'Vintage Fuzz', short: 'Fuzz', group: 'drive', hint: 'Thick, wooly sustaining fuzz wall', defaultAmt: 0.65 },
  { id: 'acoustic', label: 'Acoustic Body', short: 'Body', group: 'drive', hint: 'Scoops boominess & adds glossy string air', defaultAmt: 0.6 },
  { id: 'autowah', label: 'Auto-Wah', short: 'Wah', group: 'drive', hint: 'Funky sweeping resonant wah filter synced to groove', defaultAmt: 0.65 },
  { id: 'lofi', label: 'Lo-Fi Radio', short: 'Lo-Fi', group: 'drive', hint: 'Warm telephone/vinyl bandpass + subtle tape grit', defaultAmt: 0.6 },
  // Modulation
  { id: 'chorus', label: 'Stereo Chorus', short: 'Chorus', group: 'mod', hint: 'Lush wide 80s/indie clean shimmer', defaultAmt: 0.55 },
  { id: 'phaser', label: 'Analog Phaser', short: 'Phaser', group: 'mod', hint: 'Classic swirling 4-stage phase sweep', defaultAmt: 0.55 },
  { id: 'flanger', label: 'Jet Flanger', short: 'Flanger', group: 'mod', hint: 'Metallic sweeping comb modulation', defaultAmt: 0.5 },
  { id: 'tremolo', label: 'Tempo Tremolo', short: 'Trem', group: 'mod', hint: 'Rhythmic volume pulse locked to loop tempo (1/8ths)', defaultAmt: 0.6 },
  { id: 'rotary', label: 'Rotary / Vibrato', short: 'Rotary', group: 'mod', hint: 'Warm spinning speaker pitch/amp swirl', defaultAmt: 0.55 },
  // Space & Time
  { id: 'slapback', label: 'Slapback Echo', short: 'Slap', group: 'space', hint: 'Short 110 ms rockabilly / country slap echo', defaultAmt: 0.45 },
  { id: 'delay8', label: '1/8 Tempo Delay', short: '1/8 Dly', group: 'space', hint: 'Crisp eighth-note echo locked to your BPM', defaultAmt: 0.45 },
  { id: 'delayDot8', label: 'Dotted-8th Delay', short: 'Dot8 Dly', group: 'space', hint: 'Epic U2 / ambient dotted-eighth cascade locked to BPM', defaultAmt: 0.5 },
  { id: 'delay4', label: '1/4 Tape Delay', short: '1/4 Dly', group: 'space', hint: 'Warm quarter-note tape echo for lead solos', defaultAmt: 0.45 },
  { id: 'hall', label: 'Hall Reverb', short: 'Hall', group: 'space', hint: 'Lush concert hall ambient space', defaultAmt: 0.5 },
  { id: 'shimmer', label: 'Shimmer Reverb', short: 'Shimmer', group: 'space', hint: 'Huge bright angelic ambient reverb tail for swells', defaultAmt: 0.6 },
  // Pitch & Layer
  { id: 'octDown', label: 'Octave Down (Bass)', short: 'Oct −12', group: 'pitch', hint: 'Drops guitar an octave down with bass warmth', defaultAmt: 0.85, bufferFx: true },
  { id: 'octUp', label: 'Octave Up (12-Str)', short: 'Oct +12', group: 'pitch', hint: 'Blends octave-up shimmer like a 12-string or mandolin', defaultAmt: 0.55, bufferFx: true },
  { id: 'fifth', label: '5th Power Harmony', short: '+5th', group: 'pitch', hint: 'Adds a tight +7 semitone power-chord harmony layer', defaultAmt: 0.5, bufferFx: true },
  { id: 'synthPad', label: 'Synth Follower', short: 'Synth', group: 'pitch', hint: 'Turns your guitar notes into a rich analog synth layer', defaultAmt: 0.75, bufferFx: true },
]

export const FX_GROUP_LABEL: Record<TrackFxGroup, string> = {
  drive: 'Drive & Tone',
  mod: 'Modulation',
  space: 'Delay & Reverb',
  pitch: 'Pitch & Synth',
}

export interface TrackFxState {
  id: TrackFxId
  on: boolean
  /** 0.05..1 intensity / mix */
  amount: number
}

export interface TrackFxPreset {
  id: string
  label: string
  hint: string
  slots: TrackFxState[]
}

export const TRACK_FX_PRESETS: TrackFxPreset[] = [
  { id: 'clean', label: 'Clean & Clear', hint: 'Zero pedals (dry)', slots: [] },
  { id: 'rock', label: 'Rock Rhythm', hint: 'Tight Crunch + subtle slapback', slots: [{ id: 'crunch', on: true, amount: 0.6 }, { id: 'slapback', on: true, amount: 0.25 }] },
  { id: 'bass', label: 'Punchy Bass', hint: 'Octave Down + warm boost', slots: [{ id: 'octDown', on: true, amount: 0.9 }, { id: 'boost', on: true, amount: 0.5 }] },
  { id: 'acoustic', label: 'Warm Acoustic', hint: 'Acoustic Body + Chorus + Hall', slots: [{ id: 'acoustic', on: true, amount: 0.65 }, { id: 'chorus', on: true, amount: 0.35 }, { id: 'hall', on: true, amount: 0.35 }] },
  { id: 'funk', label: 'Funk Auto-Wah', hint: 'Auto-Wah + Clean Boost', slots: [{ id: 'autowah', on: true, amount: 0.7 }, { id: 'boost', on: true, amount: 0.45 }] },
  { id: 'shimmer', label: 'Ambient Shimmer', hint: 'Chorus + Dotted-8th + Shimmer Reverb', slots: [{ id: 'chorus', on: true, amount: 0.55 }, { id: 'delayDot8', on: true, amount: 0.5 }, { id: 'shimmer', on: true, amount: 0.7 }] },
  { id: 'lead', label: 'Soaring Lead', hint: 'Tube Overdrive + 1/4 Delay + Hall', slots: [{ id: 'overdrive', on: true, amount: 0.6 }, { id: 'delay4', on: true, amount: 0.4 }, { id: 'hall', on: true, amount: 0.35 }] },
  { id: 'lofi', label: 'Lo-Fi Tape', hint: 'Lo-Fi Radio + Rotary + Hall', slots: [{ id: 'lofi', on: true, amount: 0.65 }, { id: 'rotary', on: true, amount: 0.4 }, { id: 'hall', on: true, amount: 0.4 }] },
  { id: '12str', label: '12-String Sparkle', hint: 'Octave Up blend + Stereo Chorus', slots: [{ id: 'octUp', on: true, amount: 0.45 }, { id: 'chorus', on: true, amount: 0.5 }] },
]

export const isBufferFx = (id: TrackFxId): boolean => !!TRACK_FX.find(f => f.id === id)?.bufferFx

/** Signature of only the buffer-rendered FX slots on a track (so tweaking live Web Audio pedals never re-renders buffers). */
export function bufferFxSig(slots: TrackFxState[] | undefined): string {
  if (!slots?.length) return ''
  return slots
    .filter(s => s.on && isBufferFx(s.id))
    .map(s => `${s.id}:${Math.round(s.amount * 20)}`)
    .sort()
    .join(',')
}

/** Toggle or add a pedal slot in a track's FX array (pure helper). */
export function toggleTrackFxSlot(slots: TrackFxState[] | undefined, id: TrackFxId): TrackFxState[] {
  const list = [...(slots ?? [])]
  const idx = list.findIndex(s => s.id === id)
  if (idx >= 0) {
    list[idx] = { ...list[idx], on: !list[idx].on }
    return list
  }
  const def = TRACK_FX.find(f => f.id === id)
  return [...list, { id, on: true, amount: def?.defaultAmt ?? 0.55 }]
}

/** Update amount (0.05..1) of an existing pedal slot (pure helper). */
export function setTrackFxAmount(slots: TrackFxState[] | undefined, id: TrackFxId, amount: number): TrackFxState[] {
  const clamped = Math.max(0.05, Math.min(1, amount))
  const list = [...(slots ?? [])]
  const idx = list.findIndex(s => s.id === id)
  if (idx >= 0) { list[idx] = { ...list[idx], amount: clamped, on: true }; return list }
  return [...list, { id, on: true, amount: clamped }]
}

/** Apply buffer-level Pitch / Synth FX to a Take (called inside LoopStation's cached track render). */
export async function applyBufferTrackFx(take: Take, sr: number, slots: TrackFxState[] | undefined): Promise<Take> {
  const active = (slots ?? []).filter(s => s.on && isBufferFx(s.id))
  if (!active.length) return take
  let cur = take
  for (const s of active) {
    const wet = Math.max(0.1, Math.min(1, s.amount))
    const dry = s.id === 'octDown' || s.id === 'synthPad' ? Math.max(0, 1 - wet * 0.85) : 1
    if (s.id === 'octDown') {
      const shifted = await shiftSamples(midOf(cur), sr, -12)
      cur = blendMono(cur, shifted, dry, wet * 1.15, true)
    } else if (s.id === 'octUp') {
      const shifted = await shiftSamples(midOf(cur), sr, 12)
      cur = blendMono(cur, shifted, 1, wet * 0.65, false)
    } else if (s.id === 'fifth') {
      const shifted = await shiftSamples(midOf(cur), sr, 7)
      cur = blendMono(cur, shifted, 1, wet * 0.55, false)
    } else if (s.id === 'synthPad') {
      const syn = await applyMicFx(midOf(cur), sr, 'synth', { keepLength: true })
      cur = blendMono(cur, syn, dry, wet, false)
    }
  }
  return cur
}

function blendMono(base: Take, add: Float32Array, dry: number, wet: number, bassWarm: boolean): Take {
  return each(base, x => {
    const out = new Float32Array(x.length)
    for (let i = 0; i < x.length; i++) {
      let a = add[i] ?? 0
      if (bassWarm) a = a + 0.16 * Math.tanh(a * 2.4)
      const v = x[i] * dry + a * wet
      out[i] = Math.abs(v) > 0.85 ? Math.sign(v) * (0.85 + 0.12 * Math.tanh((Math.abs(v) - 0.85) / 0.25)) : v
    }
    return out
  })
}

// ───────── Real-time per-track Web Audio Pedalboard Graph ─────────

function makeDriveCurve(amount: number, kind: 'od' | 'crunch' | 'fuzz'): Float32Array<ArrayBuffer> {
  const n = 2048
  const curve = new Float32Array(new ArrayBuffer(n * 4))
  const k = kind === 'fuzz' ? 28 + amount * 90 : kind === 'crunch' ? 10 + amount * 35 : 4 + amount * 18
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1
    if (kind === 'od') {
      // Asymmetric warm tube saturation
      curve[i] = x >= 0 ? Math.tanh(x * (1 + k * 0.35)) : Math.tanh(x * (1 + k * 0.22)) * 0.94
    } else if (kind === 'fuzz') {
      curve[i] = Math.tanh(x * k) * 0.88
    } else {
      curve[i] = ((1 + k * 0.5) * x) / (1 + k * 0.5 * Math.abs(x))
    }
  }
  return curve
}

function makeImpulse(ctx: AudioContext, seconds: number, decay: number, bright: boolean): AudioBuffer {
  const len = Math.max(1024, Math.floor(ctx.sampleRate * seconds))
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay)
      const white = (Math.random() * 2 - 1) * env
      if (bright) {
        // Airy shimmer tail: emphasize upper harmonics & stereo sparkle
        const high = white - lp * 0.45
        lp = lp * 0.45 + white * 0.55
        d[i] = high * 0.7 + white * 0.35
      } else {
        lp = lp * 0.55 + white * 0.45
        d[i] = lp * 0.85
      }
    }
  }
  return buf
}

let sharedHallIr: AudioBuffer | null = null
let sharedShimmerIr: AudioBuffer | null = null
let sharedIrCtx: AudioContext | null = null

function getIrs(ctx: AudioContext) {
  if (sharedIrCtx !== ctx || !sharedHallIr || !sharedShimmerIr) {
    sharedIrCtx = ctx
    sharedHallIr = makeImpulse(ctx, 2.2, 2.4, false)
    sharedShimmerIr = makeImpulse(ctx, 3.4, 1.8, true)
  }
  return { hall: sharedHallIr, shimmer: sharedShimmerIr }
}

/**
 * Live real-time Web Audio pedalboard rack inserted per track in LoopStation.
 * Zero latency, glitch-free live toggling & parameter smoothing, synced to BPM!
 */
export class TrackFxRack {
  readonly input: GainNode
  readonly output: GainNode
  private ctx: AudioContext
  // Drive / Tone stage
  private driveIn: GainNode
  private shaper: WaveShaperNode
  private driveCab: BiquadFilterNode
  private driveWet: GainNode
  private driveDry: GainNode
  private toneEq: BiquadFilterNode
  private boostGain: GainNode
  // Auto-Wah / Phaser / Filter stage
  private wahFilt: BiquadFilterNode
  private wahLfo: OscillatorNode
  private wahLfoGain: GainNode
  // Modulation stage (Chorus / Flanger / Rotary)
  private modDelay: DelayNode
  private modLfo: OscillatorNode
  private modLfoGain: GainNode
  private modWet: GainNode
  private modDry: GainNode
  private modFb: GainNode
  // Tremolo stage
  private tremGain: GainNode
  private tremLfo: OscillatorNode
  private tremLfoGain: GainNode
  // Tempo Delay stage
  private dlyNode: DelayNode
  private dlyFb: GainNode
  private dlyTone: BiquadFilterNode
  private dlyWet: GainNode
  // Reverb / Shimmer stage
  private hallConv: ConvolverNode
  private hallWet: GainNode
  private shimConv: ConvolverNode
  private shimHp: BiquadFilterNode
  private shimWet: GainNode

  constructor(ctx: AudioContext) {
    this.ctx = ctx
    this.input = ctx.createGain()
    this.output = ctx.createGain()

    // 1. Drive & Tone
    this.driveIn = ctx.createGain()
    this.shaper = ctx.createWaveShaper()
    this.shaper.oversample = '2x'
    this.driveCab = ctx.createBiquadFilter()
    this.driveCab.type = 'lowpass'
    this.driveCab.frequency.value = 18000
    this.driveWet = ctx.createGain(); this.driveWet.gain.value = 0
    this.driveDry = ctx.createGain(); this.driveDry.gain.value = 1
    this.toneEq = ctx.createBiquadFilter(); this.toneEq.type = 'peaking'; this.toneEq.frequency.value = 2200; this.toneEq.gain.value = 0
    this.boostGain = ctx.createGain(); this.boostGain.gain.value = 1

    const afterDrive = ctx.createGain()
    this.input.connect(this.driveDry).connect(afterDrive)
    this.input.connect(this.driveIn).connect(this.shaper).connect(this.driveCab).connect(this.driveWet).connect(afterDrive)
    afterDrive.connect(this.toneEq).connect(this.boostGain)

    // 2. Auto-Wah / Phaser / Lo-Fi Filter
    this.wahFilt = ctx.createBiquadFilter()
    this.wahFilt.type = 'allpass'
    this.wahFilt.frequency.value = 1200
    this.wahFilt.Q.value = 1
    this.wahLfo = ctx.createOscillator(); this.wahLfo.frequency.value = 1.6
    this.wahLfoGain = ctx.createGain(); this.wahLfoGain.gain.value = 0
    this.wahLfo.connect(this.wahLfoGain).connect(this.wahFilt.frequency)
    this.wahLfo.start()
    this.boostGain.connect(this.wahFilt)

    // 3. Modulation (Chorus / Flanger / Rotary)
    this.modDelay = ctx.createDelay(0.08); this.modDelay.delayTime.value = 0.018
    this.modLfo = ctx.createOscillator(); this.modLfo.frequency.value = 1.4
    this.modLfoGain = ctx.createGain(); this.modLfoGain.gain.value = 0
    this.modLfo.connect(this.modLfoGain).connect(this.modDelay.delayTime)
    this.modLfo.start()
    this.modFb = ctx.createGain(); this.modFb.gain.value = 0
    this.modDelay.connect(this.modFb).connect(this.modDelay)
    this.modWet = ctx.createGain(); this.modWet.gain.value = 0
    this.modDry = ctx.createGain(); this.modDry.gain.value = 1
    const afterMod = ctx.createGain()
    this.wahFilt.connect(this.modDry).connect(afterMod)
    this.wahFilt.connect(this.modDelay).connect(this.modWet).connect(afterMod)

    // 4. Tremolo
    this.tremGain = ctx.createGain(); this.tremGain.gain.value = 1
    this.tremLfo = ctx.createOscillator(); this.tremLfo.frequency.value = 4
    this.tremLfoGain = ctx.createGain(); this.tremLfoGain.gain.value = 0
    this.tremLfo.connect(this.tremLfoGain).connect(this.tremGain.gain)
    this.tremLfo.start()
    afterMod.connect(this.tremGain)

    // 5. Dry through + Tempo Delay + Hall & Shimmer Reverb sends -> output
    this.tremGain.connect(this.output)

    this.dlyNode = ctx.createDelay(2.0); this.dlyNode.delayTime.value = 0.25
    this.dlyFb = ctx.createGain(); this.dlyFb.gain.value = 0.35
    this.dlyTone = ctx.createBiquadFilter(); this.dlyTone.type = 'lowpass'; this.dlyTone.frequency.value = 4200
    this.dlyWet = ctx.createGain(); this.dlyWet.gain.value = 0
    this.tremGain.connect(this.dlyNode)
    this.dlyNode.connect(this.dlyTone).connect(this.dlyFb).connect(this.dlyNode)
    this.dlyTone.connect(this.dlyWet).connect(this.output)

    const irs = getIrs(ctx)
    this.hallConv = ctx.createConvolver(); this.hallConv.buffer = irs.hall
    this.hallWet = ctx.createGain(); this.hallWet.gain.value = 0
    this.tremGain.connect(this.hallConv).connect(this.hallWet).connect(this.output)

    this.shimConv = ctx.createConvolver(); this.shimConv.buffer = irs.shimmer
    this.shimHp = ctx.createBiquadFilter(); this.shimHp.type = 'highpass'; this.shimHp.frequency.value = 900
    this.shimWet = ctx.createGain(); this.shimWet.gain.value = 0
    this.tremGain.connect(this.shimHp).connect(this.shimConv).connect(this.shimWet).connect(this.output)
  }

  /** Apply the track's active pedalboard slots and current BPM cleanly with smooth ramps. */
  apply(slots: TrackFxState[] | undefined, bpm: number) {
    const now = this.ctx.currentTime
    const active = new Map<TrackFxId, number>()
    for (const s of slots ?? []) if (s.on) active.set(s.id, Math.max(0.05, Math.min(1, s.amount)))

    // --- 1. Drive & Tone ---
    const fuzz = active.get('fuzz')
    const crunch = active.get('crunch')
    const od = active.get('overdrive')
    if (fuzz !== undefined) {
      this.shaper.curve = makeDriveCurve(fuzz, 'fuzz')
      this.driveIn.gain.setTargetAtTime(1.8 + fuzz * 3.5, now, 0.02)
      this.driveCab.frequency.setTargetAtTime(3400 - fuzz * 700, now, 0.02)
      this.driveWet.gain.setTargetAtTime(0.85, now, 0.02)
      this.driveDry.gain.setTargetAtTime(0.15, now, 0.02)
    } else if (crunch !== undefined) {
      this.shaper.curve = makeDriveCurve(crunch, 'crunch')
      this.driveIn.gain.setTargetAtTime(1.5 + crunch * 2.6, now, 0.02)
      this.driveCab.frequency.setTargetAtTime(4200, now, 0.02)
      this.driveWet.gain.setTargetAtTime(0.9, now, 0.02)
      this.driveDry.gain.setTargetAtTime(0.12, now, 0.02)
    } else if (od !== undefined) {
      this.shaper.curve = makeDriveCurve(od, 'od')
      this.driveIn.gain.setTargetAtTime(1.3 + od * 2.0, now, 0.02)
      this.driveCab.frequency.setTargetAtTime(5200, now, 0.02)
      this.driveWet.gain.setTargetAtTime(0.75 + od * 0.2, now, 0.02)
      this.driveDry.gain.setTargetAtTime(0.28 - od * 0.15, now, 0.02)
    } else {
      this.driveWet.gain.setTargetAtTime(0, now, 0.02)
      this.driveDry.gain.setTargetAtTime(1, now, 0.02)
    }

    const acoustic = active.get('acoustic')
    const boost = active.get('boost')
    if (acoustic !== undefined) {
      this.toneEq.type = 'highshelf'
      this.toneEq.frequency.setTargetAtTime(3200, now, 0.02)
      this.toneEq.gain.setTargetAtTime(3 + acoustic * 5.5, now, 0.02)
    } else {
      this.toneEq.type = 'peaking'
      this.toneEq.gain.setTargetAtTime(0, now, 0.02)
    }
    this.boostGain.gain.setTargetAtTime(boost !== undefined ? 1 + boost * 0.9 : 1, now, 0.02)

    // --- 2. Auto-Wah / Phaser / Lo-Fi ---
    const wah = active.get('autowah')
    const phaser = active.get('phaser')
    const lofi = active.get('lofi')
    const beatHz = Math.max(0.5, bpm / 60)
    if (wah !== undefined) {
      this.wahFilt.type = 'bandpass'
      this.wahFilt.Q.setTargetAtTime(2.6 + wah * 3.5, now, 0.02)
      this.wahFilt.frequency.setTargetAtTime(950, now, 0.02)
      this.wahLfo.frequency.setTargetAtTime(beatHz, now, 0.03)
      this.wahLfoGain.gain.setTargetAtTime(500 + wah * 700, now, 0.02)
    } else if (phaser !== undefined) {
      this.wahFilt.type = 'notch'
      this.wahFilt.Q.setTargetAtTime(1.5 + phaser * 3, now, 0.02)
      this.wahFilt.frequency.setTargetAtTime(1100, now, 0.02)
      this.wahLfo.frequency.setTargetAtTime(0.35 + phaser * 1.1, now, 0.03)
      this.wahLfoGain.gain.setTargetAtTime(450 + phaser * 650, now, 0.02)
    } else if (lofi !== undefined) {
      this.wahFilt.type = 'bandpass'
      this.wahFilt.Q.setTargetAtTime(0.8 + lofi * 0.9, now, 0.02)
      this.wahFilt.frequency.setTargetAtTime(1450 - lofi * 350, now, 0.02)
      this.wahLfoGain.gain.setTargetAtTime(0, now, 0.02)
    } else {
      this.wahFilt.type = 'allpass'
      this.wahLfoGain.gain.setTargetAtTime(0, now, 0.02)
    }

    // --- 3. Modulation (Chorus / Flanger / Rotary) ---
    const flanger = active.get('flanger')
    const chorus = active.get('chorus')
    const rotary = active.get('rotary')
    if (flanger !== undefined) {
      this.modDelay.delayTime.setTargetAtTime(0.005, now, 0.02)
      this.modLfo.frequency.setTargetAtTime(0.35 + flanger * 0.8, now, 0.02)
      this.modLfoGain.gain.setTargetAtTime(0.003 * flanger, now, 0.02)
      this.modFb.gain.setTargetAtTime(0.35 + flanger * 0.35, now, 0.02)
      this.modWet.gain.setTargetAtTime(0.55 * flanger, now, 0.02)
      this.modDry.gain.setTargetAtTime(0.85, now, 0.02)
    } else if (chorus !== undefined) {
      this.modDelay.delayTime.setTargetAtTime(0.019, now, 0.02)
      this.modLfo.frequency.setTargetAtTime(0.8 + chorus * 0.9, now, 0.02)
      this.modLfoGain.gain.setTargetAtTime(0.0045 * chorus, now, 0.02)
      this.modFb.gain.setTargetAtTime(0.08, now, 0.02)
      this.modWet.gain.setTargetAtTime(0.6 * chorus, now, 0.02)
      this.modDry.gain.setTargetAtTime(0.9, now, 0.02)
    } else if (rotary !== undefined) {
      this.modDelay.delayTime.setTargetAtTime(0.012, now, 0.02)
      this.modLfo.frequency.setTargetAtTime(3.2 + rotary * 3.4, now, 0.02)
      this.modLfoGain.gain.setTargetAtTime(0.0028 * rotary, now, 0.02)
      this.modFb.gain.setTargetAtTime(0.05, now, 0.02)
      this.modWet.gain.setTargetAtTime(0.75 * rotary, now, 0.02)
      this.modDry.gain.setTargetAtTime(0.6, now, 0.02)
    } else {
      this.modLfoGain.gain.setTargetAtTime(0, now, 0.02)
      this.modFb.gain.setTargetAtTime(0, now, 0.02)
      this.modWet.gain.setTargetAtTime(0, now, 0.02)
      this.modDry.gain.setTargetAtTime(1, now, 0.02)
    }

    // --- 4. Tempo-Synced Tremolo ---
    const trem = active.get('tremolo')
    if (trem !== undefined) {
      this.tremLfo.frequency.setTargetAtTime(beatHz * 2, now, 0.03)
      this.tremGain.gain.setTargetAtTime(1 - trem * 0.38, now, 0.02)
      this.tremLfoGain.gain.setTargetAtTime(trem * 0.38, now, 0.02)
    } else {
      this.tremGain.gain.setTargetAtTime(1, now, 0.02)
      this.tremLfoGain.gain.setTargetAtTime(0, now, 0.02)
    }

    // --- 5. Tempo Delay ---
    const beatSec = 60 / Math.max(40, Math.min(240, bpm))
    const dot8 = active.get('delayDot8')
    const d4 = active.get('delay4')
    const d8 = active.get('delay8')
    const slap = active.get('slapback')
    if (dot8 !== undefined) {
      this.dlyNode.delayTime.setTargetAtTime(Math.min(1.8, beatSec * 0.75), now, 0.03)
      this.dlyFb.gain.setTargetAtTime(0.32 + dot8 * 0.36, now, 0.03)
      this.dlyTone.frequency.setTargetAtTime(4800, now, 0.03)
      this.dlyWet.gain.setTargetAtTime(0.22 + dot8 * 0.55, now, 0.03)
    } else if (d4 !== undefined) {
      this.dlyNode.delayTime.setTargetAtTime(Math.min(1.8, beatSec), now, 0.03)
      this.dlyFb.gain.setTargetAtTime(0.28 + d4 * 0.36, now, 0.03)
      this.dlyTone.frequency.setTargetAtTime(3400, now, 0.03)
      this.dlyWet.gain.setTargetAtTime(0.22 + d4 * 0.5, now, 0.03)
    } else if (d8 !== undefined) {
      this.dlyNode.delayTime.setTargetAtTime(Math.min(1.8, beatSec * 0.5), now, 0.03)
      this.dlyFb.gain.setTargetAtTime(0.26 + d8 * 0.35, now, 0.03)
      this.dlyTone.frequency.setTargetAtTime(4500, now, 0.03)
      this.dlyWet.gain.setTargetAtTime(0.22 + d8 * 0.48, now, 0.03)
    } else if (slap !== undefined) {
      this.dlyNode.delayTime.setTargetAtTime(0.11, now, 0.02)
      this.dlyFb.gain.setTargetAtTime(0.12, now, 0.02)
      this.dlyTone.frequency.setTargetAtTime(3600, now, 0.02)
      this.dlyWet.gain.setTargetAtTime(0.2 + slap * 0.45, now, 0.02)
    } else {
      this.dlyFb.gain.setTargetAtTime(0, now, 0.03)
      this.dlyWet.gain.setTargetAtTime(0, now, 0.03)
    }

    // --- 6. Hall & Shimmer Reverb ---
    const hall = active.get('hall')
    const shim = active.get('shimmer')
    this.hallWet.gain.setTargetAtTime(hall !== undefined ? 0.18 + hall * 0.65 : 0, now, 0.04)
    this.shimWet.gain.setTargetAtTime(shim !== undefined ? 0.25 + shim * 0.85 : 0, now, 0.04)
  }

  dispose() {
    try { this.wahLfo.stop() } catch { /* noop */ }
    try { this.modLfo.stop() } catch { /* noop */ }
    try { this.tremLfo.stop() } catch { /* noop */ }
  }
}
