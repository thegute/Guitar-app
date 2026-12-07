// Tab Eye tracker: turns a stream of screen snapshots of a tab video into "the note sounding right now".
//
// Why: each snapshot alone is a weak witness (blurry 480p video, one misread digit, KGuitar's own box over part of it,
// only ~3 snapshots a second). So instead of re-reading every snapshot from scratch, the tracker:
//   1. MEMORY: keeps one growing copy of the tab in "tab coordinates". Scrolling is measured between snapshots, so the
//      same printed note seen in 20 snapshots is one note with 20 votes; a misread is outvoted.
//   2. NOW SPOT: finds where "now" is: a cursor line (moving, or fixed while the tab scrolls), a glowing note, or a
//      shaded bar. A fixed cursor's spot is learned once and kept.
//   3. CLOCK: fits how fast "now" moves (pixels per second) and PREDICTS between snapshots, so the hand changes on
//      time instead of lagging a snapshot behind and jumping.
//   4. NOTE STARTS (optional): the song's own note starts (from audio) pull the timing onto the beat.
// Pure code (no DOM): the app and the bench (tests/tab-video-bench.ts) run exactly the same thing.
import { coloredNoteX, cropGrayBox, matchAt, playheadX, profile, shadedBarRange, type Gray } from '../scan/image'
import { readOverlayTabFrameWithMl, type MlDigitBox, type OverlayTabStep, type StaffBounds } from './tabVision'
import { fitRhythmCost } from '../scan/tabRead'

export type TrackMode = 'searching' | 'line' | 'scroll-line' | 'glow' | 'bar' | 'still' | 'paused'

/** A region of the snapshot that KGuitar can't see through (its own floating boxes), in snapshot pixels. */
export interface MaskRect { x0: number; y0: number; x1: number; y1: number }

interface MemNote { votes: Map<number, number>; seen: number; tvotes: Map<number, number>; tseen: number; /** times read with a "T" (tapped) */ taps?: number }
interface MemStep { wx: number; wsum: number; seen: number; missed: number; notes: Map<number, MemNote>; page: number; tseen: number; tmissed: number }
interface CursorObs { t: number; wx: number }
interface BarObs { x0: number; x1: number; tStart: number }

export interface TrackerNow extends OverlayTabStep {
  /** index of this step in steps() */
  index: number
}

export interface TrackerStatus {
  mode: TrackMode
  /** how many notes the tracker trusts */
  notes: number
  /** 0..1: how sure the tracker is about "now" (fresh cursor + agreeing snapshots) */
  sure: number
  /** the staff in the last snapshot (for drawing on the preview) */
  bounds: StaffBounds | null
  lines: number[]
  /** where "now" is in the last snapshot (x pixel), if known */
  nowX: number | null
  /** the snapshot is partly hidden by KGuitar's own box over the tab */
  covered: boolean
}

export class TabEyeTracker {
  private readonly nStr: number
  private mem: MemStep[] = []
  private page = 0
  /** world x = snapshot x + offset */
  private offset = 0
  private prevGray: Gray | undefined
  private prevProf: Float32Array | null = null
  private prevMask: Uint8Array | null = null
  private curMask: Uint8Array | null = null
  private prevBand: { top: number; bottom: number } | null = null
  private lockBand: { top: number; bottom: number } | null = null
  private prevT = 0
  private vel = 0 // scroll speed, px per ms (tab moving left)
  private scrollVotes = 0
  private cursorObs: CursorObs[] = []
  private fixedCursor: number[] = [] // screen x of a cursor that stays put while the tab scrolls
  private fixedIsGlow = false
  private bars: BarObs[] = []
  private barDurs: number[] = []
  /** each bar change: it happened between lo and hi (ms), and it was the k-th bar change */
  private barChanges: { lo: number; hi: number; k: number }[] = []
  private barCount = 0
  private lastBarSeenAt = 0
  private onsets: number[] = []
  /** moments when "now" was at a known tab position (cursor sightings, or the first note of a newly shaded bar) */
  private anchors: { t: number; wx: number; page: number; sure: number; seg: number }[] = []
  /** goes up at every pause: timings from before a pause are never paired with timings after it */
  private seg = 0
  private mode: TrackMode = 'searching'
  private lastGood = 0
  private gap = 10
  private status: TrackerStatus = { mode: 'searching', notes: 0, sure: 0, bounds: null, lines: [], nowX: null, covered: false }
  private paused = false
  private pausedAt = 0
  private lastChange = 0
  private ver = 0
  private aim = true
  private lockBounds: StaffBounds | null = null
  private pageUnsure = false
  private unsureSince = 0
  private offsetHist: { t: number; offset: number; page: number }[] = []
  private pauseHold: TrackerNow | null = null

  /** true while the trained reader is working: then only notes it has confirmed are shown ("don't guess": on real
   *  videos the fast readers are wrong about half the time, the trained reader almost never) */
  trainedRules = false

  constructor(opts: { strings?: number; trainedRules?: boolean } = {}) {
    this.nStr = opts.strings ?? 6
    this.trainedRules = opts.trainedRules ?? false
  }

  reset() {
    this.mem = []
    this.ver++
    this.page = 0
    this.offset = 0
    this.prevGray = undefined
    this.prevProf = null
    this.prevBand = null
    this.lockBand = null
    this.vel = 0
    this.scrollVotes = 0
    this.cursorObs = []
    this.fixedCursor = []
    this.bars = []
    this.barDurs = []
    this.barChanges = []
    this.barCount = 0
    this.onsets = []
    this.anchors = []
    this.seg = 0
    this.mode = 'searching'
    this.paused = false
    this.pauseHold = null
    this.lockBounds = null
    this.pageUnsure = false
    this.offsetHist = []
    this.lastChange = 0
  }

  getStatus(): TrackerStatus { return this.status }

  /** Goes up whenever the remembered tab changes (so the screen only rebuilds its list when it must). */
  get version(): number { return this.ver }

  /** The trained reader should read THIS part of the snapshot first (snapshot x range), because the hand is about to
   *  need notes there that it hasn't confirmed yet (a new page, a jump). null = nothing urgent: read the whole thing. */
  needsRead(): { x0: number; x1: number } | null {
    if (!this.trainedRules || !this.lockBounds) return null
    const b = this.lockBounds
    const w = b.right - b.left
    const pageHasTrained = this.mem.some(m => m.page === this.page && m.tseen > 0)
    // where "now" is in the snapshot (a fresh page: from its start)
    let nowX = this.status.nowX
    if (!pageHasTrained || nowX === null) nowX = b.left
    // confirmed notes just ahead of "now"? then nothing is urgent
    const aheadW = nowX + this.offset, aheadTo = aheadW + w * 0.3
    const confirmed = this.mem.filter(m => m.page === this.page && m.tseen > 0 && m.wx >= aheadW - this.gap && m.wx <= aheadTo).length
    if (pageHasTrained && confirmed >= 2) return null
    const x0 = Math.max(b.left, Math.round(nowX - this.gap * 3))
    const x1 = Math.min(b.right, Math.round(x0 + w * 0.38))
    return x1 - x0 > this.gap * 6 ? { x0, x1 } : null
  }

  /** Has a staff been found yet? */
  get locked(): boolean { return this.lockBounds !== null }

  /** A note start heard in the song's sound (ms, same clock as frame times). Optional: tightens the timing. */
  onset(tMs: number) {
    this.onsets.push(tMs)
    if (this.onsets.length > 64) this.onsets.shift()
  }

  /** The tab as read so far, in order (only notes seen often enough to trust). */
  steps(): OverlayTabStep[] {
    return this.trusted().map(m => this.toStep(m))
  }

  // ───────────────────────── snapshots ─────────────────────────

  /** One snapshot, read and used for motion at once (simple use, and the bench's "read every snapshot" mode). */
  frame(g: Gray, ml: MlDigitBox[], tMs: number, aim = true, masks: MaskRect[] = []) {
    this.read(g, ml, tMs, aim, masks, true)
  }

  /** A snapshot used for MOTION only (cheap, no reading): how far the tab moved and where "now" is.
   *  Needs one read() first (to know where the staff is). The phone sends these several times a second. */
  see(g: Gray, tMs: number, masks: MaskRect[] = []) {
    if (!this.lockBounds || tMs <= this.prevT) return
    const wasUnsure = this.pageUnsure
    this.motion(g, tMs, masks, null, this.lockBounds, this.status.lines)
    // the picture changed in a way motion can't follow (a page turn?): don't wait for Google's reader, read this
    // snapshot now with KGuitar's own reader and settle it
    if (this.pageUnsure && !wasUnsure) this.read(g, [], tMs, this.aim, masks)
  }

  /** The screen didn't change at all since the last snapshot (exactly the same pixels): with a moving cursor or a
   *  scrolling tab that means the video is paused, so the hand stops instead of running on. */
  unchanged(tMs: number) {
    if (this.paused) return
    const moving = this.mode === 'line' || this.mode === 'scroll-line' || this.mode === 'glow'
    if (moving && tMs - this.lastChange > 450) this.setPaused(tMs)
  }

  /** Read the notes in a snapshot taken at `tMs` (with Google's reader's digits for it) into the memory.
   *  `withMotion`: it is also the newest snapshot, so use it for motion too. A late read (Google's reader finishes
   *  after newer snapshots were already seen) puts its notes where the tab was at the moment it was taken. */
  read(g: Gray, ml: MlDigitBox[], tMs: number, aim = true, masks: MaskRect[] = [], withMotion = false) {
    this.aim = aim
    const mlSeen = masks.length ? ml.filter(d => !masks.some(m => d.x >= m.x0 && d.x <= m.x1 && d.y >= m.y0 && d.y <= m.y1)) : ml
    const r = readOverlayTabFrameWithMl(g, mlSeen, withMotion ? this.prevGray : undefined, this.nStr, aim)
    if (withMotion && r.pausedFade) {
      this.prevGray = g
      this.setPaused(tMs)
      return
    }
    if (!r.found || !r.staffBounds || !r.steps.length) {
      if (withMotion) this.prevGray = g
      this.status = { ...this.status, mode: this.mem.length ? this.mode : 'searching', sure: Math.max(0, this.status.sure - 0.25), covered: masks.length > 0 }
      return
    }
    this.absorb(g, r.steps, r.staffBounds, r.staffLines, tMs, masks, withMotion, 1)
  }

  /** Notes read by another reader (the trained one) for a snapshot taken at `tMs`; `weight`: how much its votes
   *  count compared with one ordinary read (the trained reader is far surer, so its votes count more). */
  readSteps(steps: OverlayTabStep[], bounds: StaffBounds, lines: number[], tMs: number, masks: MaskRect[] = [], weight = 3) {
    if (!steps.length || !this.lockBounds) return
    this.absorb(null, steps, bounds, lines, tMs, masks, false, weight)
  }

  private absorb(g: Gray | null, steps: OverlayTabStep[], bounds: StaffBounds, lines: number[], tMs: number, masks: MaskRect[], withMotion: boolean, weight: number) {
    if (lines.length >= 2) this.gap = Math.max(4, (lines[lines.length - 1] - lines[0]) / (lines.length - 1))
    const frameSteps = steps.filter(st => !this.maskedX(masks, bounds, st.x))
    if (g && (withMotion || !this.lockBounds)) {
      this.lockBounds = bounds
      this.motion(g, tMs, masks, frameSteps, bounds, lines)
      return
    }
    // a late read
    if (weight <= 1) this.lockBounds = bounds
    let off = this.offsetAt(tMs)
    if (off === null) return
    const pageThen = this.histAt(tMs)?.page ?? this.page
    if (pageThen !== this.page) {
      // taken before a page turn that has since been settled: its notes belong to that earlier page
      this.merge(frameSteps, bounds, masks, false, off, weight, pageThen)
      return
    }
    const pageMem = this.mem.filter(m => m.page === this.page && m.seen >= 2)
    if (this.pageUnsure && tMs < this.unsureSince - 0.5) {
      // taken before the picture changed: its notes belong to the old page, it can't settle the doubt
      this.merge(frameSteps, bounds, masks, false, off, weight)
      return
    }
    if (weight > 1 && this.pageUnsure) return // a slow expert read mustn't decide a page turn (it may be old)
    // the picture changed in a way motion can't explain; unless the notes clearly still match, it's a new page
    // (a scrolling tab almost never turns a page, only when the video jumps: then the notes must clearly disagree)
    const turnBelow = this.scrollVotes > 0 ? 0.3 : 0.7
    if (this.pageUnsure && pageMem.length >= 4 && this.agreement(frameSteps, off) < turnBelow) {
      // the picture changed in a way the motion couldn't follow, and the notes say it's a new page
      const lastWx = this.mem.length ? this.mem[this.mem.length - 1].wx : 0
      const delta = lastWx + this.gap * 8 - (frameSteps[0]?.x ?? 0) - off
      this.page++
      this.offset += delta
      for (const h of this.offsetHist) if (h.t >= tMs) h.offset += delta
      off += delta
      this.cursorObs = []
      this.vel = 0
      this.bars = this.bars.slice(-1)
    }
    const settledNow = this.pageUnsure && tMs >= this.prevT - 0.5
    this.pageUnsure = false
    this.merge(frameSteps, bounds, masks, false, off, weight)
    if (g && settledNow && this.prevGray === g) this.lookForNow(g, tMs, masks, bounds, lines, false)
  }

  private maskedX(masks: MaskRect[], b: StaffBounds, x: number): boolean {
    return masks.some(m => x >= m.x0 - 4 && x <= m.x1 + 4 && m.y1 >= b.top && m.y0 <= b.bottom)
  }

  private offsetAt(t: number): number | null {
    return this.histAt(t)?.offset ?? (this.offsetHist.length ? null : this.offset)
  }

  private histAt(t: number): { t: number; offset: number; page: number } | null {
    let best: { t: number; offset: number; page: number } | null = null
    for (const h of this.offsetHist) if (h.t <= t + 0.5) best = h
    return best
  }

  /** Motion from one snapshot: scroll / page change, then where "now" is. `frameSteps` = its notes when it was read. */
  private motion(g: Gray, tMs: number, masks: MaskRect[], frameSteps: OverlayTabStep[] | null, bounds: StaffBounds, lines: number[]) {
    const prevGray = this.prevGray
    this.prevGray = g
    const maskedX = (x: number) => this.maskedX(masks, bounds, x)

    // ── how far did the tab move since the last snapshot? (and did the page change?)
    // measured across the WHOLE width of the snapshot (the staff's own ends wobble from snapshot to snapshot), on the
    // staff's rows only, with light-on-dark tabs turned the right way round first
    const band = this.band(bounds)
    const prof = this.bandProfile(g, band.top, band.bottom)
    let mask: Uint8Array | null = null
    for (const m of masks) {
      if (m.y1 < band.top || m.y0 > band.bottom) continue
      mask ??= new Uint8Array(prof.length)
      for (let x = Math.max(0, Math.floor(m.x0) - 13); x <= Math.min(prof.length - 1, Math.ceil(m.x1) + 13); x++) { prof[x] = 0; mask[x] = 1 }
    }
    this.curMask = mask
    let changed = true
    if (this.prevProf && this.prevProf.length === prof.length) {
      let d = 0
      for (let x = 0; x < prof.length; x++) d += Math.abs(prof[x] - this.prevProf[x])
      changed = d / prof.length > 1e-4
    }
    if (changed) this.lastChange = tMs
    let dx = 0
    let newPage = false
    let unsure = false
    const dt = Math.max(1, tMs - this.prevT)
    if (this.prevProf && this.prevProf.length === prof.length && this.prevBand && Math.abs(this.prevBand.top - band.top) <= this.gap * 1.5) {
      const shift = this.bestShift(this.prevProf, prof, frameSteps, dt)
      if (shift === null) {
        if (frameSteps) newPage = true
        else unsure = true // a motion-only snapshot can't tell: the next read decides
      } else dx = shift
    } else if (this.prevProf) {
      // the staff moved up or down inside the box (a different line of tab came up): a new page
      if (frameSteps) newPage = this.mem.length > 0 && this.agreement(frameSteps, this.offset) < 0.4
      else unsure = true
    }
    this.prevBand = band
    this.prevProf = prof
    this.prevMask = mask

    if (newPage && frameSteps) {
      this.page++
      const lastWx = this.mem.length ? this.mem[this.mem.length - 1].wx : 0
      const firstX = frameSteps.length ? frameSteps[0].x : 0
      this.offset = lastWx + this.gap * 8 - firstX
      this.cursorObs = []
      this.vel = 0
      this.bars = this.bars.slice(-1)
      this.pageUnsure = false
    } else if (unsure) {
      if (!this.pageUnsure) this.unsureSince = tMs
      this.pageUnsure = true
    } else {
      this.offset += dx
      // fine-tune the offset so notes land exactly on the ones already in memory (stops drift from adding up)
      if (frameSteps) this.offset += this.residual(frameSteps, this.offset)
      if (this.prevT > 0) {
        const v = dx / dt
        this.vel = this.vel === 0 ? v : this.vel * 0.6 + v * 0.4
      }
      this.scrollVotes = dx >= 2 ? Math.min(6, this.scrollVotes + 1) : Math.max(-6, this.scrollVotes - 1)
      if (frameSteps) this.pageUnsure = false
    }
    this.offsetHist.push({ t: tMs, offset: this.offset, page: this.page })
    while (this.offsetHist.length > 2 && tMs - this.offsetHist[0].t > 6000) this.offsetHist.shift()
    const scrolling = this.scrollVotes > 0 && !newPage

    // ── add this snapshot's notes to the memory
    if (frameSteps) this.merge(frameSteps, bounds, masks, newPage, this.offset)

    // ── where is "now"? (not while the page is in doubt)
    if (this.pageUnsure) {
      this.prevT = tMs
      return
    }
    this.lookForNow(g, tMs, masks, bounds, lines, changed, prevGray, scrolling)
  }

  private lookForNow(g: Gray, tMs: number, masks: MaskRect[], bounds: StaffBounds, lines: number[], changed: boolean, prevGray?: Gray, scrolling = false) {
    const maskedX = (x: number) => this.maskedX(masks, bounds, x)
    const staff = cropGrayBox(g, bounds.left, bounds.top, bounds.right, bounds.bottom)
    const prevStaff = prevGray && prevGray.w === g.w && prevGray.h === g.h && !scrolling
      ? cropGrayBox(prevGray, bounds.left, bounds.top, bounds.right, bounds.bottom).crop
      : undefined
    let lineX = playheadX(staff.crop, prevStaff)
    let glowFromLine: number | null = null
    if (lineX !== null && !this.spansStaff(staff.crop, lineX)) {
      // a coloured mark on one string only: that's a glowing note, not a cursor line
      glowFromLine = lineX + staff.ox
      lineX = null
    }
    if (lineX !== null) lineX += staff.ox
    if (lineX !== null && maskedX(lineX)) lineX = null
    const shaded = lineX === null ? shadedBarRange(staff.crop) : null
    let glowX = glowFromLine ?? (lineX === null && !shaded ? coloredNoteX(staff.crop) : null)
    if (glowX !== null && glowFromLine === null) glowX += staff.ox
    if (glowX !== null && maskedX(glowX)) glowX = null

    let nowX: number | null = null
    if (scrolling) {
      // the tab slides under a "now" spot that stays put: learn where that spot is
      const seen = lineX ?? glowX
      if (seen !== null) {
        this.fixedCursor.push(seen)
        if (this.fixedCursor.length > 15) this.fixedCursor.shift()
        this.fixedIsGlow = lineX === null
      }
      // a line stays exactly put (take the middle); a glowing note lights up when it reaches "now" and keeps glowing
      // while it slides on to the left, so "now" is at the right-hand end of where glows are seen
      // (with only a few sightings so far, the right-most glow is the best guess already)
      const learned = this.fixedIsGlow
        ? (this.fixedCursor.length >= 8 ? this.quantile(this.fixedCursor, 0.95) : this.fixedCursor.length ? Math.max(...this.fixedCursor) : null)
        : this.median(this.fixedCursor)
      nowX = learned ?? bounds.left + (bounds.right - bounds.left) * 0.18
      this.mode = lineX !== null ? 'scroll-line' : glowX !== null ? 'glow' : learned !== null ? 'scroll-line' : 'searching'
      this.addCursor(tMs, nowX + this.offset)
    } else if (lineX !== null || glowX !== null) {
      nowX = (lineX ?? glowX) as number
      this.mode = lineX !== null ? 'line' : 'glow'
      this.addCursor(tMs, nowX + this.offset)
    } else if (shaded) {
      const x0 = shaded.x0 + staff.ox + this.offset, x1 = shaded.x1 + staff.ox + this.offset
      this.addBar(x0, x1, tMs)
      nowX = shaded.x0 + staff.ox
      this.mode = 'bar'
    } else {
      this.mode = this.mem.length ? 'still' : 'searching'
    }
    if (nowX !== null) this.lastGood = tMs
    if (changed) this.paused = false
    this.prevT = tMs

    const fresh = Math.max(0, 1 - (tMs - this.lastGood) / 2000)
    this.status = {
      mode: this.paused ? 'paused' : this.mode,
      notes: this.trusted().length,
      sure: Math.min(1, fresh * (this.cursorObs.length >= 2 || this.bars.length >= 2 ? 1 : 0.6)),
      bounds,
      lines,
      nowX,
      covered: masks.some(m => m.y1 >= bounds.top && m.y0 <= bounds.bottom && m.x1 >= bounds.left && m.x0 <= bounds.right),
    }
  }

  // ───────────────────────── "now" ─────────────────────────

  /** The step sounding at time `tMs` (predicted between snapshots), or null while nothing is locked. */
  now(tMs: number): TrackerNow | null {
    if (this.paused) return this.pauseHold
    const list = this.trusted()
    if (!list.length) return null
    let i = -1
    const rhythm = this.mode === 'bar' ? null : this.rhythmCursor(list, tMs)
    if (rhythm !== null) {
      const tol = this.gap * 0.25
      for (let k = 0; k < list.length; k++) if (list[k].wx <= rhythm + tol) i = k
      if (i < 0) i = 0
      if (this.mode === 'bar' && this.bars.length) {
        // never run ahead of the shaded bar by more than one bar (a missed bar change would otherwise run away)
        const bar = this.bars[this.bars.length - 1]
        const w = bar.x1 - bar.x0
        while (i > 0 && list[i].wx > bar.x1 + w) i--
      }
    } else if (this.mode === 'bar' && this.bars.length) {
      i = this.inBar(list, tMs)
    } else if (this.cursorObs.length) {
      const cw = this.cursorAt(tMs, list)
      const tol = this.gap * 0.25
      for (let k = 0; k < list.length; k++) if (list[k].wx <= cw + tol) i = k
      if (i < 0) i = 0
    } else {
      // nothing to time it by yet (a new page): its first note
      i = Math.max(0, list.findIndex(m => m.page === this.page))
    }
    i = this.snapToOnset(list, i, tMs)
    const st = this.toStep(list[i])
    return { ...st, index: i }
  }


  // ───────────────────────── rhythm ─────────────────────────
  // Tab videos give a note room on the page according to how long it lasts. Every pair of sightings of "now"
  // (t1 at x1, t2 at x2) says: the time between them = the sum of the note lengths passed. With notes grouped by how
  // much room they get, that's a small least-squares problem: how long does each kind of spacing last? Once known,
  // "now" can be walked forward note by note at the right speed for each note.

  private rhythmCursor(list: MemStep[], t: number): number | null {
    const anchors = this.anchors.filter(a => a.page === this.page)
    if (anchors.length < 4) return null
    const xs = list.filter(m => m.page === this.page).map(m => m.wx)
    const n = xs.length
    if (n < 4) return null
    const sp = xs.slice(0, -1).map((x, i) => xs[i + 1] - x)
    // group spacings that are within 12% of each other
    const order = sp.map((v, i) => i).sort((a, b) => sp[a] - sp[b])
    const binOf = new Int16Array(sp.length)
    const binSize: number[] = []
    let nb = -1, last = -1
    for (const i of order) {
      if (nb < 0 || sp[i] > last * 1.12) { nb++; binSize.push(sp[i]); last = sp[i] }
      binOf[i] = nb
    }
    const B = nb + 1
    const locate = (wx: number): [number, number] | null => {
      let i = -1
      for (let k = 0; k < n; k++) if (xs[k] <= wx + 0.01) i = k
      if (i < 0 || i >= n - 1) return null
      return [i, Math.max(0, Math.min(1, (wx - xs[i]) / sp[i]))]
    }
    // equations
    const A: number[][] = Array.from({ length: B }, () => new Array<number>(B).fill(0))
    const rhs = new Array<number>(B).fill(0)
    let eqs = 0, totX = 0, totT = 0
    const tNow = anchors[anchors.length - 1].t
    for (let j = 1; j < anchors.length; j++) {
      const a = anchors[j - 1], b = anchors[j]
      const dt = b.t - a.t
      if (a.seg !== b.seg || dt < 60 || dt > 4000 || b.wx < a.wx) continue
      const la = locate(a.wx), lb = locate(b.wx)
      if (!la || !lb) continue
      const c = new Array<number>(B).fill(0)
      if (la[0] === lb[0]) c[binOf[la[0]]] += lb[1] - la[1]
      else {
        c[binOf[la[0]]] += 1 - la[1]
        for (let k = la[0] + 1; k < lb[0]; k++) c[binOf[k]] += 1
        c[binOf[lb[0]]] += lb[1]
      }
      const w = Math.min(a.sure, b.sure) * Math.exp(-(tNow - b.t) / 8000)
      for (let p = 0; p < B; p++) {
        if (!c[p]) continue
        rhs[p] += w * c[p] * dt
        for (let q = 0; q < B; q++) A[p][q] += w * c[p] * c[q]
      }
      eqs++
      totX += b.wx - a.wx
      totT += dt
    }
    if (eqs < 3 || totX <= 0) return null
    // a gentle pull towards "even speed" keeps spacings we haven't timed yet sensible
    const v = totX / totT
    const lam = 0.02
    for (let p = 0; p < B; p++) { A[p][p] += lam; rhs[p] += lam * binSize[p] / v }
    const D = solve(A, rhs)
    if (!D) return null
    const dur = (i: number) => Math.max(25, D[binOf[i]])
    // where "now" is: walk forward from the most recent sighting
    const ref = anchors[anchors.length - 1]
    if (ref.seg !== this.seg) return null // nothing seen since the video was paused
    let loc = locate(ref.wx)
    if (!loc) return null
    let refT = ref.t
    if (ref.sure < 1) {
      // bar starts are only known to within a snapshot: average the timing of the last few
      const recent = anchors.filter(a => a.seg === this.seg).slice(-4)
      let sum = 0, cnt = 0
      for (const a of recent) {
        const la = locate(a.wx)
        if (!la) continue
        sum += a.t + this.timeBetween(la, loc, dur)
        cnt++
      }
      if (cnt) refT = sum / cnt
    }
    let [i, f] = loc
    let rem = t - refT
    if (rem < 0) {
      // the reference is ahead of t (only with averaged bar starts): stay at the reference
      return xs[i] + f * sp[i]
    }
    while (i < n - 1) {
      const left = (1 - f) * dur(i)
      if (rem <= left) return xs[i] + (f + rem / dur(i)) * sp[i]
      rem -= left
      i++
      f = 0
      if (i >= n - 1) break
    }
    return xs[n - 1]
  }

  /** time to go from tab position a to b (both [interval, fraction]) with the learned note lengths */
  private timeBetween(a: [number, number], b: [number, number], dur: (i: number) => number): number {
    if (a[0] === b[0]) return (b[1] - a[1]) * dur(a[0])
    if (a[0] > b[0]) return -this.timeBetween(b, a, dur)
    let t = (1 - a[1]) * dur(a[0])
    for (let k = a[0] + 1; k < b[0]; k++) t += dur(k)
    return t + b[1] * dur(b[0])
  }

  // ───────────────────────── internals ─────────────────────────

  private setPaused(tMs: number) {
    if (!this.paused) {
      // the video really stopped when the picture last changed (noticed a moment later): hold the note from then
      this.pauseHold = this.now(this.lastChange > 0 && this.lastChange < tMs ? this.lastChange : tMs)
      this.paused = true
      this.pausedAt = tMs
    }
    this.status = { ...this.status, mode: 'paused' }
    this.mode = 'paused'
    // after a pause the clock starts fresh when the video plays (the learned note lengths are kept: a pause doesn't
    // change the song)
    this.cursorObs = []
    this.seg++
    this.barChanges = []
    this.bars = this.bars.slice(-1)
    this.prevT = tMs
  }

  /** The staff's rows, kept steady (a snapshot whose staff is read a few pixels off doesn't move it). */
  private band(b: StaffBounds): { top: number; bottom: number } {
    const lb = this.lockBand
    if (lb && Math.abs(lb.top - b.top) <= this.gap * 1.2 && Math.abs(lb.bottom - b.bottom) <= this.gap * 1.2) {
      lb.top = Math.round(lb.top * 0.8 + b.top * 0.2)
      lb.bottom = Math.round(lb.bottom * 0.8 + b.bottom * 0.2)
      return { ...lb }
    }
    this.lockBand = { top: b.top, bottom: b.bottom }
    return { top: b.top, bottom: b.bottom }
  }

  /** Column profile of the staff rows across the whole snapshot (ink = notes, light-on-dark turned round). */
  private bandProfile(g: Gray, top: number, bottom: number): Float32Array {
    const { crop } = cropGrayBox(g, 0, top, g.w - 1, bottom)
    let sum = 0
    for (let i = 0; i < crop.px.length; i += 7) sum += crop.px[i]
    const darkBg = sum / Math.ceil(crop.px.length / 7) < 0.45
    return profile(darkBg ? { ...crop, px: crop.px.map(v => 1 - v) } : crop)
  }

  /** Does a mark at column x run down through most of the staff (a cursor line) rather than sit on one string? */
  private spansStaff(c: Gray, x: number): boolean {
    let bg = 0
    for (let i = 0; i < c.px.length; i += 11) bg += c.px[i]
    const darkBg = bg / Math.ceil(c.px.length / 11) < 0.45
    let on = 0
    const xs = [Math.round(x) - 1, Math.round(x), Math.round(x) + 1].filter(v => v >= 0 && v < c.w)
    for (let y = 0; y < c.h; y++) {
      let hit = false
      for (const xx of xs) {
        const i = y * c.w + xx
        if ((c.sat && c.sat[i] >= 60) || (darkBg ? c.px[i] > 0.7 : c.px[i] < 0.35)) { hit = true; break }
      }
      if (hit) on++
    }
    return on / c.h >= 0.55
  }

  private quantile(v: number[], q: number): number | null {
    if (v.length < 2) return null
    const s = [...v].sort((a, b) => a - b)
    return s[Math.min(s.length - 1, Math.floor(s.length * q))]
  }

  private median(v: number[]): number | null {
    if (v.length < 2) return null
    const s = [...v].sort((a, b) => a - b)
    return s[s.length >> 1]
  }

  /** Best scroll amount between two snapshots, checked against the notes already in memory. null = page changed. */
  private bestShift(a: Float32Array, b: Float32Array, frameSteps: OverlayTabStep[] | null, dt: number): number | null {
    const n = Math.min(a.length, b.length)
    const maxShift = Math.round(n * 0.45)
    const scores = new Float32Array(maxShift + 1)
    const ma = this.prevMask, mb = this.curMask
    for (let dx = 0; dx <= maxShift; dx++) scores[dx] = ma || mb ? maskedMatch(a, b, dx, ma, mb) : matchAt(a, b, dx)
    if (!frameSteps) {
      // a motion-only snapshot (no notes to check against): be strict, and when in doubt say so (null)
      const expect = this.vel * dt
      if (this.scrollVotes <= 0) {
        // not scrolling so far: the same picture (0), a clear scroll starting (a very strong match further along),
        // or something else (a page turn?) that the next read must decide
        let bd = 0
        for (let dx = 1; dx <= maxShift; dx++) if (scores[dx] > scores[bd]) bd = dx
        if (bd > 0 && scores[bd] >= 0.85 && scores[bd] > scores[0] + 0.04) return bd
        if (scores[0] >= 0.75) return 0
        // a highlight moving (a shaded bar) still leaves most of the picture as it was; a page turn leaves almost nothing
        if (scores[0] >= 0.4 && this.partChanged(a, b) < 0.3) return 0
        return null
      }
      // scrolling: the strongest clear match anywhere (the speed changes with the notes); when a repeated riff makes
      // two matches about as strong, the one closer to the expected amount wins
      const peaks: number[] = []
      for (let dx = 0; dx <= maxShift; dx++) {
        const v = scores[dx]
        if (v >= 0.8 && (dx === 0 || v >= scores[dx - 1]) && (dx === maxShift || v >= scores[dx + 1])) peaks.push(dx)
      }
      if (!peaks.length) {
        // no strong match: accept a fair one close to the expected scroll (a colour change can weaken the match)
        let bd = -1, bs = 0.55
        const win = Math.max(8, expect * 0.8)
        for (let dx = Math.max(0, Math.floor(expect - win)); dx <= Math.min(maxShift, Math.ceil(expect + win)); dx++) if (scores[dx] > bs) { bs = scores[dx]; bd = dx }
        return bd >= 0 ? bd : null
      }
      const top = Math.max(...peaks.map(d => scores[d]))
      const near = peaks.filter(d => scores[d] >= top - 0.03)
      let best = near[0]
      for (const d of near) if (Math.abs(d - expect) < Math.abs(best - expect)) best = d
      if (best > 0 && best < maxShift) {
        const l = scores[best - 1], c = scores[best], r = scores[best + 1]
        const den = l - 2 * c + r
        if (den < 0) return best + Math.max(-0.5, Math.min(0.5, 0.5 * (l - r) / den))
      }
      return best
    }
    // candidate shifts: the peaks of the match
    const cands: number[] = []
    for (let dx = 0; dx <= maxShift; dx++) {
      const v = scores[dx]
      if (v < 0.45) continue
      if ((dx === 0 || v >= scores[dx - 1]) && (dx === maxShift || v >= scores[dx + 1])) cands.push(dx)
    }
    if (!cands.length) {
      // nothing lines up: unless the notes still agree with memory, the page turned
      return this.mem.length && frameSteps && this.agreement(frameSteps, this.offset) >= 0.5 ? 0 : null
    }
    const expect = this.scrollVotes > 0 ? this.vel * dt : 0
    let best = cands[0], bestScore = -Infinity
    for (const dx of cands) {
      const content = this.mem.length && frameSteps ? this.agreement(frameSteps, this.offset + dx) : 0
      const prior = this.scrollVotes > 0 ? -Math.min(1, Math.abs(dx - expect) / Math.max(20, expect)) * 0.25 : 0
      const sc = scores[dx] + content * 0.8 + prior
      if (sc > bestScore) { bestScore = sc; best = dx }
    }
    // a "no move" whose notes disagree with memory is a page turn with a similar look
    if (frameSteps && best === 0 && this.mem.length >= 4 && this.agreement(frameSteps, this.offset) < 0.3 && scores[0] < 0.8) return null
    // sub-pixel: centre of the peak
    if (best > 0 && best < maxShift) {
      const l = scores[best - 1], c = scores[best], r = scores[best + 1]
      const den = l - 2 * c + r
      if (den < 0) return best + Math.max(-0.5, Math.min(0.5, 0.5 * (l - r) / den))
    }
    return best
  }

  /** Share of columns that changed clearly between two profiles (a page turn changes most of them). */
  private partChanged(a: Float32Array, b: Float32Array): number {
    let sq = 0
    for (let x = 0; x < a.length; x++) sq += a[x] * a[x]
    const thr = Math.max(1e-4, Math.sqrt(sq / a.length) * 0.8)
    let ch = 0, n = 0
    for (let x = 0; x < a.length; x++) {
      if ((this.prevMask && this.prevMask[x]) || (this.curMask && this.curMask[x])) continue
      n++
      if (Math.abs(a[x] - b[x]) > thr) ch++
    }
    return n ? ch / n : 1
  }

  /** Share of this snapshot's notes that match a remembered note at the same tab position (given an offset). */
  private agreement(frameSteps: OverlayTabStep[], offset: number): number {
    const mem = this.mem.filter(m => m.seen >= 2 && m.page === this.page)
    if (!mem.length || !frameSteps.length) return 0
    const tol = Math.max(4, this.gap * 0.6)
    let hit = 0, tot = 0
    for (const st of frameSteps) {
      const wx = st.x + offset
      const m = this.nearest(mem, wx, tol)
      for (const nt of st.notes) {
        tot++
        if (m && this.topFret(m.notes.get(nt.string)) === nt.fret) hit++
      }
    }
    return tot ? hit / tot : 0
  }

  /** Median left-over gap between this snapshot's notes and memory: corrects the offset a little. */
  private residual(frameSteps: OverlayTabStep[], offset: number): number {
    const mem = this.mem.filter(m => m.seen >= 2 && m.page === this.page)
    if (mem.length < 3) return 0
    const tol = Math.max(4, this.gap * 0.6)
    const d: number[] = []
    for (const st of frameSteps) {
      const m = this.nearest(mem, st.x + offset, tol)
      if (m && st.notes.some(nt => this.topFret(m.notes.get(nt.string)) === nt.fret)) d.push(m.wx - (st.x + offset))
    }
    if (d.length < 3) return 0
    d.sort((a, b) => a - b)
    return Math.max(-3, Math.min(3, d[d.length >> 1]))
  }

  private nearest(list: MemStep[], wx: number, tol: number): MemStep | null {
    let best: MemStep | null = null, bd = tol
    for (const m of list) {
      const d = Math.abs(m.wx - wx)
      if (d <= bd) { bd = d; best = m }
    }
    return best
  }

  private topFret(n: MemNote | undefined): number | null {
    if (!n) return null
    let bf = -1, bv = -1
    for (const [f, v] of n.votes) if (v > bv) { bv = v; bf = f }
    return bf < 0 ? null : bf
  }

  private merge(frameSteps: OverlayTabStep[], bounds: StaffBounds, masks: MaskRect[], newPage: boolean, offset: number, weight = 1, page = this.page) {
    const tol = Math.max(4, this.gap * 0.6)
    this.ver++
    const pageMem = this.mem.filter(m => m.page === page)
    const matched = new Set<MemStep>()
    for (const st of frameSteps) {
      const wx = st.x + offset
      let m = newPage ? null : this.nearest(pageMem.filter(q => !matched.has(q)), wx, tol)
      if (!m) {
        m = { wx, wsum: 0, seen: 0, missed: 0, notes: new Map(), page, tseen: 0, tmissed: 0 }
        this.mem.push(m)
        pageMem.push(m)
      }
      matched.add(m)
      // running average of where it sits
      const w = 1
      m.wx = (m.wx * m.wsum + wx * w) / (m.wsum + w)
      m.wsum += w
      const expert = weight > 1
      m.seen++
      if (expert) m.tseen++
      for (const nt of st.notes) {
        let mn = m.notes.get(nt.string)
        if (!mn) { mn = { votes: new Map(), seen: 0, tvotes: new Map(), tseen: 0 }; m.notes.set(nt.string, mn) }
        mn.seen++
        if (nt.tech === 'T') mn.taps = (mn.taps ?? 0) + 1
        const w = Math.max(0.3, Math.min(1, nt.sure ?? 0.7)) * weight
        mn.votes.set(nt.fret, (mn.votes.get(nt.fret) ?? 0) + w)
        if (expert) {
          mn.tseen++
          mn.tvotes.set(nt.fret, (mn.tvotes.get(nt.fret) ?? 0) + w)
        }
      }
    }
    // remembered notes that should be visible but weren't read count against them (phantoms fade away)
    const left = bounds.left + offset + this.gap * 1.5
    const right = bounds.right + offset - this.gap * 1.5
    for (const m of pageMem) {
      if (matched.has(m) || m.wx < left || m.wx > right) continue
      const sx = m.wx - offset
      if (masks.some(r => sx >= r.x0 - 4 && sx <= r.x1 + 4)) continue
      m.missed++
      if (weight > 1) m.tmissed++
    }
    this.mem.sort((a, b) => a.wx - b.wx)
    // keep memory a sensible size (a whole song is a few hundred steps)
    if (this.mem.length > 1200) this.mem.splice(0, this.mem.length - 1200)
    // merge neighbours that ended up on top of each other
    for (let i = 1; i < this.mem.length; i++) {
      const a = this.mem[i - 1], b = this.mem[i]
      if (a.page === b.page && Math.abs(a.wx - b.wx) < tol * 0.6) {
        const keep = a.seen >= b.seen ? a : b, drop = keep === a ? b : a
        for (const [s, n] of drop.notes) {
          const k = keep.notes.get(s)
          if (!k) keep.notes.set(s, n)
          else {
            k.seen += n.seen
            k.tseen += n.tseen
            k.taps = (k.taps ?? 0) + (n.taps ?? 0)
            for (const [f, v] of n.votes) k.votes.set(f, (k.votes.get(f) ?? 0) + v)
            for (const [f, v] of n.tvotes) k.tvotes.set(f, (k.tvotes.get(f) ?? 0) + v)
          }
        }
        keep.seen += drop.seen
        keep.tseen += drop.tseen
        keep.tmissed += drop.tmissed
        this.mem.splice(this.mem.indexOf(drop), 1)
        i--
      }
    }
  }

  private trusted(): MemStep[] {
    // a note must be seen twice to be trusted, except on a page that has only been read once so far (a fresh page:
    // its notes are needed right away)
    const maxSeen = new Map<number, number>()
    for (const m of this.mem) maxSeen.set(m.page, Math.max(maxSeen.get(m.page) ?? 0, m.seen))
    return this.mem.filter(m => {
      if (this.trainedRules) {
        // only what the trained reader has read here (and keeps reading here) counts
        return m.tseen >= 1 && m.tseen >= (m.tseen + m.tmissed) * 0.5 && this.notesOf(m).length > 0
      }
      const need = (maxSeen.get(m.page) ?? 0) < 2 ? 1 : 2
      return m.seen >= need && m.seen >= (m.seen + m.missed) * 0.34 && this.notesOf(m).length > 0
    })
  }

  private notesOf(m: MemStep): { string: number; fret: number; tech?: string }[] {
    const out: { string: number; fret: number; tech?: string }[] = []
    // a note read with a "T" above it (tapped) in a fair share of the reads keeps the mark
    const tapped = (n: MemNote, reads: number) => (n.taps ?? 0) >= Math.max(1, reads * 0.34)
    // the trained reader's word is final where it has read: the fast readers' votes don't count there
    const byTrained = m.tseen > 0
    for (const [s, n] of m.notes) {
      if (byTrained) {
        if (n.tseen < Math.max(1, m.tseen * 0.4)) continue
        let bf = -1, bv = -1
        for (const [f, v] of n.tvotes) if (v > bv) { bv = v; bf = f }
        if (bf >= 0) out.push(tapped(n, n.tseen) ? { string: s, fret: bf, tech: 'T' } : { string: s, fret: bf })
        continue
      }
      if (n.seen < Math.max(1, m.seen * 0.4)) continue
      const f = this.topFret(n)
      if (f !== null) out.push(tapped(n, n.seen) ? { string: s, fret: f, tech: 'T' } : { string: s, fret: f })
    }
    return out.sort((a, b) => a.string - b.string)
  }

  private toStep(m: MemStep): OverlayTabStep {
    return { x: Math.round(m.wx), notes: this.notesOf(m), dur: 0.5, barIdx: m.page }
  }

  private addAnchor(t: number, wx: number, sure: number) {
    this.anchors.push({ t, wx, page: this.page, sure, seg: this.seg })
    while (this.anchors.length > 60 || (this.anchors.length > 2 && t - this.anchors[0].t > 20000)) this.anchors.shift()
  }

  private addCursor(t: number, wx: number) {
    this.addAnchor(t, wx, 1)
    const last = this.cursorObs[this.cursorObs.length - 1]
    // the cursor jumped back: a new line / page (or a loop in the video): start the clock again
    if (last && wx < last.wx - this.gap * 3) this.cursorObs = []
    this.cursorObs.push({ t, wx })
    while (this.cursorObs.length > 2 && t - this.cursorObs[0].t > 1600) this.cursorObs.shift()
  }

  /** Where "now" is at time t: a straight-line fit through the latest cursor sightings, carried forward. */
  private cursorAt(t: number, list?: MemStep[]): number {
    const obs = this.cursorObs
    const last = obs[obs.length - 1]
    if (obs.length < 2) return last.wx
    const general = this.cursorFit(t)
    if (!list || list.length < 2) return general
    // the cursor glides at an even speed from one note to the next, but that speed changes from note to note:
    // when two sightings fall in the space of the same note, their own speed is the best guess until the next note
    let k = -1
    for (let j = 0; j < list.length; j++) if (list[j].wx <= last.wx) k = j
    if (k < 0 || k + 1 >= list.length) return general
    const a = list[k].wx, b = list[k + 1].wx
    const inside = obs.filter(o => o.wx >= a - 0.5 && o.wx < b && last.t - o.t < 1200)
    if (inside.length < 2) return general
    const o0 = inside[0]
    const dtl = last.t - o0.t, dxl = last.wx - o0.wx
    if (dtl < 60 || dxl < 1.5) return general
    const v = dxl / dtl
    const reach = last.t + (b - last.wx) / v // when it gets to the next note
    if (t <= reach) return last.wx + v * (t - last.t)
    // past the next note: carry on at the general speed from there
    const gv = Math.max(0, (general - last.wx) / Math.max(1, t - last.t))
    return b + gv * (t - reach)
  }

  /** straight-line fit through the latest cursor sightings, carried forward */
  private cursorFit(t: number): number {
    const obs = this.cursorObs
    const last = obs[obs.length - 1]
    let sw = 0, st = 0, sx = 0, stt = 0, stx = 0
    for (const o of obs) {
      const w = 1 + (o.t - obs[0].t) / 400 // newer sightings count more
      const tt = o.t - last.t
      sw += w; st += w * tt; sx += w * o.wx; stt += w * tt * tt; stx += w * tt * o.wx
    }
    const den = sw * stt - st * st
    let slope = den > 1e-6 ? (sw * stx - st * sx) / den : 0
    slope = Math.max(0, slope)
    const icpt = (sx - slope * st) / sw
    const ahead = Math.min(900, Math.max(0, t - last.t))
    // the fit's line at the last sighting, nudged to the sighting itself (the newest is the most reliable)
    const base = icpt * 0.4 + last.wx * 0.6
    return base + slope * ahead
  }

  private addBar(x0: number, x1: number, t: number) {
    const cur = this.bars[this.bars.length - 1]
    if (cur && Math.abs(cur.x0 - x0) <= this.gap * 1.5) {
      cur.x1 = Math.max(cur.x1, x1)
      this.lastBarSeenAt = t
      return
    }
    // the bar changed somewhere between the last snapshot that saw the old bar and this one
    const tStart = cur && this.lastBarSeenAt > 0 ? (this.lastBarSeenAt + t) / 2 : t
    if (cur && this.lastBarSeenAt > 0 && t - this.lastBarSeenAt < 1500) {
      this.barCount++
      this.barChanges.push({ lo: this.lastBarSeenAt, hi: t, k: this.barCount })
      if (this.barChanges.length > 10) this.barChanges.shift()
    } else this.barCount++
    if (cur && x0 > cur.x0) {
      const d = tStart - cur.tStart
      if (d > 400 && d < 8000) {
        this.barDurs.push(d)
        if (this.barDurs.length > 6) this.barDurs.shift()
      }
    }
    this.bars.push({ x0, x1, tStart })
    if (this.bars.length > 8) this.bars.shift()
    this.lastBarSeenAt = t
    const firstNote = this.trusted().find(m => m.page === this.page && m.wx >= x0 - this.gap * 0.5 && m.wx <= x1)
    // only a bar change we saw happen (the old bar in the snapshot before) has a usable start time
    if (firstNote && cur) this.addAnchor(tStart, firstNote.wx, 0.35)
  }

  /** The bar grid: the song keeps a steady beat, so bar k starts at t0 + k·T. Every bar change we saw happen
   *  between two snapshots narrows t0 and T down; after a few bars they're known to a few hundredths of a second. */
  private barGrid(): { t0: number; T: number } | null {
    const ch = this.barChanges
    if (ch.length < 2) return null
    const mids = ch.map(c => (c.lo + c.hi) / 2)
    const per: number[] = []
    for (let j = 1; j < ch.length; j++) if (ch[j].k > ch[j - 1].k) per.push((mids[j] - mids[j - 1]) / (ch[j].k - ch[j - 1].k))
    const guess = this.median(per) ?? per[0]
    if (!guess || guess < 300) return null
    // the bar length that leaves the most room for every bar change to fall inside its own window (= fits best)
    let best: { T: number; slack: number; lo: number; hi: number } | null = null
    const fits: { T: number; slack: number }[] = []
    for (let T = guess * 0.88; T <= guess * 1.12; T += 1) {
      let lo = -Infinity, hi = Infinity
      for (const c of ch) { lo = Math.max(lo, c.lo - c.k * T); hi = Math.min(hi, c.hi - c.k * T) }
      const slack = hi - lo
      fits.push({ T, slack })
      if (!best || slack > best.slack) best = { T, slack, lo, hi }
    }
    if (!best) return null
    // several lengths can fit equally well: take the middle of the best ones
    const good = fits.filter(f => f.slack >= best!.slack - 4)
    const T = good.reduce((a, f) => a + f.T, 0) / good.length
    let lo = -Infinity, hi = Infinity
    for (const c of ch) { lo = Math.max(lo, c.lo - c.k * T); hi = Math.min(hi, c.hi - c.k * T) }
    return { t0: (lo + hi) / 2, T }
  }

  /** When each note of a bar starts, as a fraction of the bar: from the spacing, snapped to real note lengths. */
  private barFractions(xs: number[], barEnd: number): number[] {
    if (xs.length === 1) return [0]
    const gaps = xs.map((x, i) => (i + 1 < xs.length ? xs[i + 1] : barEnd) - x).map(g => Math.max(1, g))
    let best = fitRhythmCost(gaps, 4)
    const three = fitRhythmCost(gaps, 3)
    if (three.cost < best.cost - 0.15) best = three
    const tot = best.durs.reduce((a, b) => a + b, 0) || 1
    const out: number[] = []
    let acc = 0
    for (const d of best.durs) { out.push(acc / tot); acc += d }
    return out
  }

  /** Inside a shaded bar: which note is sounding, from the bar grid and the bar's own rhythm. */
  private inBar(list: MemStep[], t: number): number {
    const bar = this.bars[this.bars.length - 1]
    const grid = this.barGrid()
    const dur = grid?.T ?? this.median(this.barDurs) ?? (this.barDurs[0] ?? 2400)
    const start = grid ? grid.t0 + this.barCount * grid.T : bar.tStart
    let x0 = bar.x0, x1 = bar.x1
    let elapsed = t - start
    // past the end of this bar: carry on into the next one (same width) until a snapshot shows it
    if (elapsed > dur && elapsed < dur * 2.2) {
      const w = x1 - x0
      x0 = x1
      x1 = x1 + w
      elapsed -= dur
    }
    const inside = list.map((m, k) => ({ m, k })).filter(o => o.m.page === this.page && o.m.wx >= x0 - this.gap * 0.5 && o.m.wx <= x1 + this.gap * 0.5)
    if (!inside.length) {
      let k = 0
      for (let j = 0; j < list.length; j++) if (list[j].wx <= x0) k = j
      return k
    }
    const fr = this.barFractions(inside.map(o => o.m.wx), x1)
    const frac = Math.max(0, Math.min(1, elapsed / dur))
    let pick = inside[0].k
    inside.forEach((o, j) => { if (fr[j] <= frac + 0.005) pick = o.k })
    return pick
  }

  /** A note start heard close to when the next step is due moves the hand there right on the beat. */
  private snapToOnset(list: MemStep[], i: number, t: number): number {
    if (!this.onsets.length || i + 1 >= list.length) return i
    const last = this.onsets[this.onsets.length - 1]
    if (t - last > 160 || t < last) return i
    // only step one note forward, and only when the visual clock says the next note is close
    if (this.cursorObs.length >= 2) {
      const cw = this.cursorAt(last + 220)
      if (cw >= list[i + 1].wx - this.gap * 0.25) return i + 1
    }
    return i
  }
}

/** Small linear system A x = b (Gaussian elimination with pivoting); null when it can't be solved. */
function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    if (Math.abs(M[p][c]) < 1e-9) return null
    ;[M[c], M[p]] = [M[p], M[c]]
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const k = M[r][c] / M[c][c]
      if (k) for (let q = c; q <= n; q++) M[r][q] -= k * M[c][q]
    }
  }
  return M.map((row, i) => row[n] / row[i])
}

/** Like matchAt, but leaving out columns hidden by KGuitar's own boxes (in either snapshot). */
function maskedMatch(a: Float32Array, b: Float32Array, dx: number, ma: Uint8Array | null, mb: Uint8Array | null): number {
  const n = Math.min(a.length, b.length), len = n - dx
  if (dx < 0 || len < n * 0.25) return 0
  let s = 0, na = 0, nb = 0, used = 0
  for (let x = 0; x < len; x++) {
    if ((ma && ma[x + dx]) || (mb && mb[x])) continue
    const va = a[x + dx], vb = b[x]
    s += va * vb; na += va * va; nb += vb * vb
    used++
  }
  if (used < n * 0.2) return 0
  return s / Math.sqrt(na * nb + 1e-12)
}
