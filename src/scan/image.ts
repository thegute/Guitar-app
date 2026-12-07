// Making small video tabs readable before the AI sees them (pure maths on grey pixels, so it's testable):
//   findStrips   where the tab staves are: groups of 4–7 long, evenly spaced horizontal lines
//   stretchContrast + sharpen   high-contrast grey with crisp digit edges (unsharp mask)
//   profile / shiftBetween      how far a scrolling tab moved between two frames (for stitching a panorama)
//   sameFrame                   skip frames where nothing changed
export interface Gray {
  w: number
  h: number
  px: Float32Array /* 0 black … 1 white */
  /** Per-column chromaticity (0..1, fraction of rows with RGB saturation) to catch colored playheads/cursors. */
  chroma?: Float32Array
  /** Per-pixel RGB chroma/saturation (max-min, 0..255) for staff-local colored playhead & glowing active-fret detection. */
  sat?: Uint8Array
}

export interface Strip { top: number; bottom: number; left: number; right: number; lines: number[] }

/** RGBA bytes → grey 0..1 (plus per-column chromaticity and per-pixel saturation for colored playhead / highlighted note detection). */
export function toGray(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Gray {
  const px = new Float32Array(w * h)
  const sat = new Uint8Array(w * h)
  const chroma = new Float32Array(w)
  const y0 = Math.floor(h * 0.12), y1 = Math.ceil(h * 0.85), span = Math.max(1, y1 - y0)
  for (let y = 0; y < h; y++) {
    const inBand = y >= y0 && y < y1
    for (let x = 0; x < w; x++) {
      const i = y * w + x, k = i * 4
      const r = rgba[k], g = rgba[k + 1], b = rgba[k + 2]
      px[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255
      const mx = r > g ? (r > b ? r : b) : (g > b ? g : b)
      const mn = r < g ? (r < b ? r : b) : (g < b ? g : b)
      const s = mx >= 55 ? mx - mn : 0
      sat[i] = s
      if (inBand && s >= 42) chroma[x] += 1 / span
    }
  }
  return { w, h, px, chroma, sat }
}

/** A photo taken a little crooked: the angle (as a slope, rise per pixel across) that lines the staff lines up with the
 *  rows best, and the picture sheared straight. Small angles only (±4°); a flat scan comes back as it was. */
export function deskew(g: Gray): { g: Gray; slope: number } {
  const { w, h, px } = g
  // dark pixels (a sample of them is enough to find the angle)
  const pts: number[] = []
  const step = Math.max(1, Math.round(Math.sqrt((w * h) / 250000)))
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (px[y * w + x] < 0.8) pts.push(x, y) // blurred thin lines are only grey
  const score = (slope: number) => {
    // rows binned as wide as the sampling step (else a level line wins just because only every step-th row has points)
    const rows = new Float32Array(Math.ceil(h / step) + 2)
    for (let i = 0; i < pts.length; i += 2) {
      const y = pts[i + 1] - pts[i] * slope
      if (y >= 0 && y < h) rows[Math.round(y / step)]++
    }
    let s2 = 0
    for (const r of rows) s2 += r * r
    return s2
  }
  let best = 0, bs = score(0)
  for (let a = -4; a <= 4; a += 0.25) { const sl = Math.tan((a * Math.PI) / 180); const v = score(sl); if (v > bs) { bs = v; best = sl } }
  const c = best
  for (let d = -0.2; d <= 0.2; d += 0.025) { const sl = Math.tan(Math.atan(c) + (d * Math.PI) / 180); const v = score(sl); if (v > bs) { bs = v; best = sl } }
  if (Math.abs(best) * w < 1) return { g, slope: 0 }
  // shear each column back so the lines run level
  const out = new Float32Array(w * h).fill(1)
  for (let x = 0; x < w; x++) {
    const dy = x * best
    for (let y = 0; y < h; y++) {
      const sy = y + dy
      const y0 = Math.floor(sy), f = sy - y0
      if (y0 < 0 || y0 + 1 >= h) continue
      out[y * w + x] = px[y0 * w + x] * (1 - f) + px[(y0 + 1) * w + x] * f
    }
  }
  return { g: { w, h, px: out, chroma: g.chroma }, slope: best }
}

/** Is the picture mostly dark (white lines on black, like many video tabs)? */
export function isDark(g: Gray) {
  let s = 0
  for (let i = 0; i < g.px.length; i += 7) s += g.px[i]
  return s / Math.ceil(g.px.length / 7) < 0.45
}

/**
 * Tab staves: rows where a long stretch differs from the rows just above and below in the same direction (a thin
 * line), grouped into 4–7 lines with even spacing. Returns each staff's box, with room above for chord names and
 * below for rhythm marks.
 */
export function findStrips(g: Gray, strings = [6, 4]): Strip[] {
  // a video frame is often mostly dark (the player, the room) with a white tab strip in it: try the other way round too
  const d = isDark(g)
  const first = stripsOf(g, strings, d)
  return first.length ? first : stripsOf(g, strings, !d)
}

/** The picture with its tab as dark ink on a light ground: turned round only when the tab itself is light on dark
 *  (a dark-mode screenshot), not when a dark video frame has a white tab strip in it. */
export function inkDark(g: Gray, strings = [6, 4]): Gray {
  if (stripsOf(g, strings, false).length) return g
  if (stripsOf(g, strings, true).length || isDark(g)) {
    return { w: g.w, h: g.h, px: g.px.map(v => 1 - v), chroma: g.chroma, sat: g.sat }
  }
  return g
}

function stripsOf(g: Gray, strings: number[], dark: boolean): Strip[] {
  const { w, h, px } = g
  // a pixel is "line" when it is darker (or lighter, on a dark picture) than 1–4 px above and below
  const lineRow = new Float32Array(h)
  const spanL = new Int32Array(h), spanR = new Int32Array(h)
  // Lower contrast floor (0.045 ≈ 11 gray levels) catches faint H.264/JPEG-compressed grey lines on white paper
  const lineAt = (x: number, y: number) => {
    const v = px[y * w + x]
    for (const d of [1, 2, 3, 4]) {
      if (y - d < 0 || y + d >= h) continue
      const a = px[(y - d) * w + x], b = px[(y + d) * w + x]
      if (dark ? v - Math.max(a, b) > 0.045 : Math.min(a, b) - v > 0.045) return true
    }
    return false
  }
  const bridgeMax = Math.max(6, Math.round(w * 0.045))
  const minSeg = Math.max(6, Math.round(w * 0.015))
  for (let y = 2; y < h - 2; y++) {
    let run = 0, runStart = -1, best = 0, bestEnd = 0, count = 0
    let firstX = -1, lastX = -1
    for (let x = 0; x < w; x++) {
      const on = lineAt(x, y)
      if (on) {
        if (run === 0) runStart = x
        run++
        count++
        if (run > best) { best = run; bestEnd = x }
        if (run >= minSeg) {
          if (firstX < 0) firstX = runStart
          lastX = x
        }
      } else if (run > 0 && x + 1 < w) {
        // a digit (with optional white knockout box) breaks the line: bridge gaps up to ~4.5% of width
        const look = Math.min(w - 1, x + bridgeMax)
        let gap = true
        for (let k = x + 1; k <= look; k++) if (lineAt(k, y)) { gap = false; break }
        if (gap) { run = 0; runStart = -1 }
      }
    }
    // a top line crowded with two-digit numbers ("—11—12—14—12—") breaks into short runs: total line pixels count too
    lineRow[y] = Math.max(best, count * 0.88) / w
    if (firstX >= 0 && lastX > firstX) {
      spanL[y] = firstX
      spanR[y] = lastX
    } else {
      spanL[y] = Math.max(0, bestEnd - best + 1)
      spanR[y] = bestEnd
    }
  }
  // candidate line rows: long runs, keep the strongest row of each thick line
  const cand: number[] = []
  for (let y = 2; y < h - 2; y++) {
    if (lineRow[y] < 0.24) continue
    if (cand.length && y - cand[cand.length - 1] <= 4) { if (lineRow[y] > lineRow[cand[cand.length - 1]]) cand[cand.length - 1] = y; continue }
    cand.push(y)
  }
  const out: Strip[] = []
  const used = new Set<number>()
  for (let i = 0; i < cand.length; i++) {
    if (used.has(i)) continue
    for (const n of strings) {
      // n lines from i with near-equal gaps
      if (i + n - 1 >= cand.length) continue
      const ys = cand.slice(i, i + n)
      const gaps = ys.slice(1).map((y, k) => y - ys[k])
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
      if (mean < 3 || gaps.some(d => Math.abs(d - mean) > Math.max(1.5, mean * 0.18))) continue
      // Verify midpoints between strings are clearly cleaner than the string lines (rules out solid UI blocks)
      const onMean = ys.reduce((a, y) => a + lineRow[y], 0) / n
      let offSum = 0
      for (let s = 0; s < n - 1; s++) offSum += lineRow[Math.round((ys[s] + ys[s + 1]) / 2)]
      const offMean = offSum / (n - 1)
      if (onMean - offMean < 0.12) continue
      // Use robust median/outer horizontal bounds so one stray noise pixel can't stretch or shrink the staff
      const ls = ys.map(y => spanL[y]).sort((a, b) => a - b)
      const rs = ys.map(y => spanR[y]).sort((a, b) => a - b)
      const left = ls[Math.min(1, ls.length - 1)]
      const right = rs[Math.max(0, rs.length - 2)]
      if (right - left < Math.max(24, w * 0.18)) continue
      out.push({ top: Math.max(0, Math.round(ys[0] - mean * 2.6)), bottom: Math.min(h - 1, Math.round(ys[n - 1] + mean * 1.8)), left: Math.max(0, left - Math.round(mean * 1.2)), right: Math.min(w - 1, right + Math.round(mean)), lines: ys })
      for (let k = i; k < i + n; k++) used.add(k)
      break
    }
  }
  if (out.length) return out

  // Comb-filter recovery for compressed video frames where 1–2 interior string lines faded below 0.24 (e.g. H.264 wash-out
  // on B/D strings in a Short or translucent tab overlay), while 4–5 lines sit on a strict even grid:
  const softCand: number[] = []
  for (let y = 2; y < h - 2; y++) {
    if (lineRow[y] < 0.12) continue
    if (softCand.length && y - softCand[softCand.length - 1] <= 2) {
      if (lineRow[y] > lineRow[softCand[softCand.length - 1]]) softCand[softCand.length - 1] = y
      continue
    }
    softCand.push(y)
  }
  if (softCand.length < 4) return out

  for (const n of strings) {
    if (n < 4) continue
    let bestComb: { score: number; ys: number[]; mean: number } | null = null
    for (let a = 0; a < softCand.length; a++) {
      for (let b = a + 1; b < softCand.length; b++) {
        const span = softCand[b] - softCand[a]
        for (let div = 1; div < n; div++) {
          const gap = span / div
          if (gap < 3 || gap > Math.min(64, (h - 4) / (n - 1))) continue
          const snapTol = gap >= 10 ? 2 : 1
          for (let s0 = 0; s0 < n - div; s0++) {
            const yTop = softCand[a] - s0 * gap
            const yBot = yTop + (n - 1) * gap
            if (yTop < 2 || yBot >= h - 2) continue
            const ys: number[] = []
            let strong = 0, faint = 0, onSum = 0
            for (let s = 0; s < n; s++) {
              const yEst = Math.round(yTop + s * gap)
              let by = yEst, bv = lineRow[yEst]
              for (let dy = -snapTol; dy <= snapTol; dy++) {
                const yy = yEst + dy
                if (yy >= 2 && yy < h - 2 && lineRow[yy] > bv) { bv = lineRow[yy]; by = yy }
              }
              ys.push(by)
              onSum += bv
              if (bv >= 0.22) strong++
              if (bv >= 0.07) faint++
            }
            if (strong < Math.max(4, n - 2) || faint < n - 1) continue
            const gaps = ys.slice(1).map((y, k) => y - ys[k])
            const mean = gaps.reduce((p, q) => p + q, 0) / gaps.length
            if (gaps.some(d => Math.abs(d - mean) > Math.max(1.5, mean * 0.18))) continue
            // Midpoints between strings must be clearly weaker than the string lines themselves (rules out solid textures)
            let offSum = 0
            for (let s = 0; s < n - 1; s++) {
              const my = Math.round((ys[s] + ys[s + 1]) / 2)
              offSum += lineRow[my]
            }
            const onMean = onSum / n, offMean = offSum / (n - 1)
            if (onMean < 0.22 || onMean - offMean < (mean < 4 ? 0.18 : 0.14)) continue
            // Don't match a 4-string subset inside a 6-string staff
            const yAbove = Math.round(ys[0] - mean), yBelow = Math.round(ys[n - 1] + mean)
            if ((yAbove >= 2 && lineRow[yAbove] > onMean * 0.75) || (yBelow < h - 2 && lineRow[yBelow] > onMean * 0.75)) continue
            const score = onMean - offMean * 0.6 + strong * 0.05
            if (!bestComb || score > bestComb.score) bestComb = { score, ys, mean }
          }
        }
      }
    }
    if (bestComb) {
      const { ys, mean } = bestComb
      const strongYs = ys.filter(y => lineRow[y] >= 0.18)
      const ls = (strongYs.length ? strongYs : ys).map(y => spanL[y]).sort((a, b) => a - b)
      const rs = (strongYs.length ? strongYs : ys).map(y => spanR[y]).sort((a, b) => a - b)
      const left = ls[Math.min(1, ls.length - 1)]
      const right = rs[Math.max(0, rs.length - 2)]
      out.push({
        top: Math.max(0, Math.round(ys[0] - mean * 2.6)),
        bottom: Math.min(h - 1, Math.round(ys[n - 1] + mean * 1.8)),
        left: Math.max(0, left - Math.round(mean * 1.2)),
        right: Math.min(w - 1, right + Math.round(mean)),
        lines: ys,
      })
      break
    }
  }
  return out
}

/**
 * Row-averaged horizontal ridge comb detector for tightly framed Aim Box crops where H.264/JPEG washed out
 * thin grey staff lines below per-pixel thresholds. Averaging across the horizontal strip boosts SNR ~20x,
 * pinpointing exact 6-string Y coordinates even at 3–4% line contrast!
 */
export function findAimBoxStaffLines(
  g: Gray,
  nStr = 6,
): { lines: number[]; left: number; right: number; dark: boolean } | null {
  const { w, h, px } = g
  if (w < 32 || h < nStr * 4) return null
  const x0 = Math.floor(w * 0.04)
  const x1 = Math.ceil(w * 0.96)
  const span = Math.max(1, x1 - x0)

  const ridgeDark = new Float32Array(h)
  const ridgeLight = new Float32Array(h)
  for (let y = 3; y < h - 3; y++) {
    let bestD = 0
    let bestL = 0
    for (const d of [1, 2, 3]) {
      let sd = 0
      let sl = 0
      for (let x = x0; x < x1; x++) {
        const v = px[y * w + x]
        const a = px[(y - d) * w + x]
        const b = px[(y + d) * w + x]
        const dd = Math.min(a, b) - v
        if (dd > 0.012) sd += dd
        const dl = v - Math.max(a, b)
        if (dl > 0.012) sl += dl
      }
      if (sd / span > bestD) bestD = sd / span
      if (sl / span > bestL) bestL = sl / span
    }
    ridgeDark[y] = bestD
    ridgeLight[y] = bestL
  }

  let best: { score: number; lines: number[]; dark: boolean } | null = null
  const minGap = Math.max(4, h / (nStr * 2.5))
  const maxGap = (h - 6) / Math.max(1, nStr - 1)

  for (const [ridge, dark] of [[ridgeDark, false], [ridgeLight, true]] as const) {
    for (let gap = minGap; gap <= maxGap; gap += 0.5) {
      const totalH = (nStr - 1) * gap
      const maxTop = h - 3 - totalH
      for (let yTop = 3; yTop <= maxTop; yTop += 1) {
        const ys: number[] = []
        let onSum = 0
        let hits = 0
        for (let s = 0; s < nStr; s++) {
          const est = Math.round(yTop + s * gap)
          let by = est
          let bv = ridge[est]
          const tol = gap >= 12 ? 2 : 1
          for (let dy = -tol; dy <= tol; dy++) {
            const yy = est + dy
            if (yy >= 2 && yy < h - 2 && ridge[yy] > bv) { bv = ridge[yy]; by = yy }
          }
          ys.push(by)
          onSum += bv
          if (bv >= 0.014) hits++
        }
        if (hits < nStr - 1) continue
        let offSum = 0
        for (let s = 0; s < nStr - 1; s++) {
          const my = Math.round((ys[s] + ys[s + 1]) / 2)
          offSum += ridge[my]
        }
        const onMean = onSum / nStr
        const offMean = offSum / Math.max(1, nStr - 1)
        if (onMean < 0.016 || onMean < offMean * 1.75) continue
        const score = onMean - offMean * 1.25
        if (!best || score > best.score) best = { score, lines: ys, dark }
      }
    }
  }
  if (!best) return null

  // Determine left..right horizontal extent where those lines actually carry energy
  let left = w - 1
  let right = 0
  for (let x = 0; x < w; x++) {
    let colHits = 0
    for (const y of best.lines) {
      if (y < 2 || y >= h - 2) continue
      const v = px[y * w + x]
      const a = px[(y - 2) * w + x]
      const b = px[(y + 2) * w + x]
      const diff = best.dark ? v - Math.max(a, b) : Math.min(a, b) - v
      if (diff > 0.025) colHits++
    }
    if (colHits >= Math.max(3, nStr - 2)) {
      if (x < left) left = x
      if (x > right) right = x
    }
  }
  if (right - left < w * 0.25) {
    left = 0
    right = w - 1
  }
  return { lines: best.lines, left: Math.max(0, left - 6), right: Math.min(w - 1, right + 6), dark: best.dark }
}

/** Stretch the grey levels so the 2nd percentile is black and the 98th white (dark pictures are flipped to black on white). */
/** `light`: true = the tab is drawn light on dark (turn it round), false = dark on light, left out = guess from the
 *  picture's overall brightness. */
export function stretchContrast(g: Gray, light?: boolean): Gray {
  const hist = new Uint32Array(256)
  for (let i = 0; i < g.px.length; i++) hist[Math.max(0, Math.min(255, Math.round(g.px[i] * 255)))]++
  const n = g.px.length
  let lo = 0, hi = 255, acc = 0
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= n * 0.02) { lo = i; break } }
  acc = 0
  for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= n * 0.02) { hi = i; break } }
  const span = Math.max(1, hi - lo) / 255, base = lo / 255
  const flip = light ?? isDark(g)
  const px = new Float32Array(n)
  for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(1, (g.px[i] - base) / span)); px[i] = flip ? 1 - v : v }
  return { w: g.w, h: g.h, px, chroma: g.chroma, sat: g.sat }
}

/** Unsharp mask with a 3×3 kernel: crisp edges on the digits against the string lines. */
export function sharpen(g: Gray, amount = 1): Gray {
  const { w, h } = g
  const px = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { px[i] = g.px[i]; continue }
    const blur = (g.px[i - w - 1] + 2 * g.px[i - w] + g.px[i - w + 1] + 2 * g.px[i - 1] + 4 * g.px[i] + 2 * g.px[i + 1] + g.px[i + w - 1] + 2 * g.px[i + w] + g.px[i + w + 1]) / 16
    px[i] = Math.max(0, Math.min(1, g.px[i] + amount * (g.px[i] - blur)))
  }
  return { w, h, px, chroma: g.chroma, sat: g.sat }
}

/** Darkness per column (what scrolls sideways in a scrolling tab). */
export function profile(g: Gray): Float32Array {
  const p = new Float32Array(g.w)
  const ph = playheadX(g)
  for (let x = 0; x < g.w; x++) {
    let s = 0, dark = 0
    for (let y = 0; y < g.h; y++) { const v = g.px[y * g.w + x]; s += 1 - v; if (v < 0.5) dark++ }
    // a line from top to bottom of the box (or a colored playhead) stays put while the tab moves: leave it out
    const isPh = dark > g.h * 0.8 || (ph !== null && Math.abs(x - ph) <= 8) || (g.chroma ? g.chroma[x] > 0.3 : false)
    p[x] = isPh ? -1 : s / g.h
  }
  for (let x = 0; x < g.w; x++) if (p[x] < 0) { let a = x; while (a > 0 && p[a] < 0) a--; let b = x; while (b < g.w - 1 && p[b] < 0) b++; p[x] = Math.max(0, ((p[a] < 0 ? 0 : p[a]) + (p[b] < 0 ? 0 : p[b])) / 2) }
  // take away each column's average over a wide window, so only the notes are left (not the lines or the background)
  const out = new Float32Array(g.w)
  const r = 12
  for (let x = 0; x < g.w; x++) { let s = 0, k = 0; for (let j = Math.max(0, x - r); j <= Math.min(g.w - 1, x + r); j++) { s += p[j]; k++ } out[x] = p[x] - s / k }
  return out
}

/**
 * How many pixels the tab moved left from frame a to frame b (0 = didn't move; null = it changed some other way,
 * like a page turn). Matches b's columns against a's shifted by every amount up to maxShift.
 */
export function shiftBetween(a: Float32Array, b: Float32Array, maxShift = Math.round(a.length * 0.7)): { dx: number; match: number } | null {
  const n = Math.min(a.length, b.length)
  let best = { dx: 0, match: -Infinity }
  for (let dx = 0; dx <= maxShift; dx++) {
    const len = n - dx
    if (len < n * 0.25) break
    let s = 0, na = 0, nb = 0
    for (let x = 0; x < len; x++) { const va = a[x + dx], vb = b[x]; s += va * vb; na += va * va; nb += vb * vb }
    const m = s / Math.sqrt(na * nb + 1e-12)
    if (m > best.match + 1e-4) best = { dx, match: m }
  }
  return best.match > 0.6 ? best : null
}

/** A video's playhead in a tab frame:
 *  1) A narrow colored cursor/highlight bar (RGB chroma spike across the staff rows),
 *  2) A narrow dark vertical line from top to bottom of the box (or across the central staff band),
 *  3) When `prev` is given for a static card (`dx === 0`), a narrow vertical band that moved onto column x.
 */
export function playheadX(g: Gray, prev?: Gray): number | null {
  const maxW = Math.max(10, g.w * 0.012)
  // Sample background polarity once so dark-mode tabs can detect bright white vertical playheads on a single frame too
  let bgSum = 0, bgCnt = 0
  for (let i = 0; i < g.px.length; i += 19) { bgSum += g.px[i]; bgCnt++ }
  const isDarkBg = bgCnt > 0 && bgSum / bgCnt < 0.45

  // 1. Classic full-height vertical line (dark line on light tab, OR bright line on dark tab)
  const runs: [number, number][] = []
  let start = -1
  for (let x = 0; x <= g.w; x++) {
    let hit = 0
    if (x < g.w) {
      if (isDarkBg) {
        for (let y = 0; y < g.h; y++) if (g.px[y * g.w + x] > 0.72) hit++
      } else {
        for (let y = 0; y < g.h; y++) if (g.px[y * g.w + x] < 0.5) hit++
      }
    }
    // (taller than the staff with its stems: a bar line covers ~half the box, a playhead nearly all of it)
    const on = x < g.w && hit > g.h * 0.8
    if (on && start >= 0) { /* keep going */ }
    else if (on && start < 0) start = x
    else if (!on && start >= 0) { runs.push([start, x - 1]); start = -1 }
  }
  const narrow = runs.filter(([a, b]) => b - a < maxW)
  if (narrow.length === 1) return (narrow[0][0] + narrow[0][1]) / 2

  // 2. Colored playhead / highlight bar or glowing active note (Songsterr green/blue cursor, YouTube yellow/red/cyan highlight)
  if (g.chroma) {
    const sorted = Float32Array.from(g.chroma).sort()
    const med = sorted[g.w >> 1] ?? 0
    const thr = Math.max(0.11, med + 0.12)
    const cRuns: [number, number, number][] = []
    let cs = -1, cPeak = 0
    for (let x = 0; x <= g.w; x++) {
      const v = x < g.w ? g.chroma[x] : 0
      if (v >= thr) {
        if (cs < 0) { cs = x; cPeak = v } else if (v > cPeak) cPeak = v
      } else if (cs >= 0) {
        cRuns.push([cs, x - 1, cPeak])
        cs = -1; cPeak = 0
      }
    }
    const maxColorW = Math.max(30, g.w * 0.06)
    const validC = cRuns.filter(([a, b]) => b - a <= maxColorW)
    if (validC.length === 1) return (validC[0][0] + validC[0][1]) / 2
    if (validC.length > 1) {
      validC.sort((a, b) => b[2] - a[2])
      if (validC[0][2] > validC[1][2] * 1.35) return (validC[0][0] + validC[0][1]) / 2
    }
  }

  // 3. Polarity-aware frame-difference playhead on static cards (picks where the cursor ARRIVED on both light & dark YouTube tabs!)
  // Pause-proof: ignore uniform screen-wide dimming/brightening (e.g. YouTube's pause overlay fading in/out)!
  if (prev && prev.w === g.w && prev.h === g.h && !isUniformBrightnessFade(prev, g)) {
    const y0 = Math.floor(g.h * 0.08), y1 = Math.ceil(g.h * 0.92), bh = Math.max(1, y1 - y0)
    // Sample brightness polarity so dark-mode tabs look for newly brightened pixels & light-mode look for newly darkened pixels
    const darkBg = isDarkBg
    const dRuns: [number, number, number][] = []
    let ds = -1, dPeak = 0
    for (let x = 0; x <= g.w; x++) {
      let chg = 0
      if (x < g.w) {
        for (let y = y0; y < y1; y++) {
          const i = y * g.w + x
          const dv = darkBg ? (g.px[i] - prev.px[i]) : (prev.px[i] - g.px[i])
          if (dv > 0.13) chg++
        }
      }
      const frac = chg / bh
      const on = x < g.w && frac > 0.22
      if (on && ds < 0) { ds = x; dPeak = frac }
      else if (on && ds >= 0) { if (frac > dPeak) dPeak = frac }
      if (!on && ds >= 0) { dRuns.push([ds, x - 1, dPeak]); ds = -1; dPeak = 0 }
    }
    const maxDiffW = Math.max(32, g.w * 0.065)
    const validD = dRuns.filter(([a, b]) => b - a <= maxDiffW)
    if (validD.length === 1) return (validD[0][0] + validD[0][1]) / 2
    if (validD.length > 1) {
      validD.sort((a, b) => b[2] - a[2])
      if (validD[0][2] > validD[1][2] * 1.25) return (validD[0][0] + validD[0][1]) / 2
    }
  }

  return null
}

/**
 * Pause-Proof Guard: returns true when >55% of sampled pixels shifted brightness uniformly in the same direction
 * (e.g. YouTube's dark pause overlay fading in or out over a paused video!).
 */
export function isUniformBrightnessFade(prev: Gray, cur: Gray): boolean {
  if (prev.w !== cur.w || prev.h !== cur.h || !cur.px.length) return false
  let up = 0, down = 0, total = 0
  const step = Math.max(1, Math.floor(cur.px.length / 900))
  for (let i = 0; i < cur.px.length; i += step) {
    const d = cur.px[i] - prev.px[i]
    if (d > 0.04) up++
    else if (d < -0.04) down++
    total++
  }
  if (!total) return false
  const dominant = Math.max(up, down) / total
  const minor = Math.min(up, down) / total
  return dominant >= 0.55 && minor < 0.12
}

/** Vertically crop a Gray image to [y0..y1] and recompute staff-local chroma strictly inside the 6 tab lines! */
export function cropGrayY(g: Gray, y0: number, y1: number): Gray {
  const lo = Math.min(y0, y1)
  const hi = Math.max(y0, y1)
  const top = Math.max(0, Math.min(g.h - 2, Math.floor(lo)))
  const bot = Math.max(top + 2, Math.min(g.h, Math.ceil(hi)))
  const nh = bot - top
  const px = new Float32Array(g.w * nh)
  const sat = g.sat ? new Uint8Array(g.w * nh) : undefined
  const chroma = sat ? new Float32Array(g.w) : g.chroma
  for (let y = 0; y < nh; y++) {
    const srcOff = (top + y) * g.w
    const dstOff = y * g.w
    px.set(g.px.subarray(srcOff, srcOff + g.w), dstOff)
    if (sat && g.sat && chroma) {
      const row = g.sat.subarray(srcOff, srcOff + g.w)
      sat.set(row, dstOff)
      for (let x = 0; x < g.w; x++) {
        if (row[x] >= 42) chroma[x] += 1 / nh
      }
    }
  }
  return { w: g.w, h: nh, px, chroma, sat }
}

/** Strictly crop a Gray image to [x0..x1, y0..y1] so playhead/color/scroll checks NEVER see UI outside the 6 tab lines! */
export function cropGrayBox(g: Gray, x0: number, y0: number, x1: number, y1: number): { crop: Gray; ox: number; oy: number } {
  const lx = Math.max(0, Math.min(g.w - 4, Math.floor(Math.min(x0, x1))))
  const rx = Math.max(lx + 4, Math.min(g.w, Math.ceil(Math.max(x0, x1))))
  const ty = Math.max(0, Math.min(g.h - 2, Math.floor(Math.min(y0, y1))))
  const by = Math.max(ty + 2, Math.min(g.h, Math.ceil(Math.max(y0, y1))))
  const nw = rx - lx
  const nh = by - ty
  const px = new Float32Array(nw * nh)
  const sat = g.sat ? new Uint8Array(nw * nh) : undefined
  const chroma = sat ? new Float32Array(nw) : undefined
  for (let y = 0; y < nh; y++) {
    const srcOff = (ty + y) * g.w + lx
    const dstOff = y * nw
    px.set(g.px.subarray(srcOff, srcOff + nw), dstOff)
    if (sat && g.sat && chroma) {
      const row = g.sat.subarray(srcOff, srcOff + nw)
      sat.set(row, dstOff)
      for (let x = 0; x < nw; x++) {
        if (row[x] >= 42) chroma[x] += 1 / nh
      }
    }
  }
  return { crop: { w: nw, h: nh, px, chroma, sat }, ox: lx, oy: ty }
}

/**
 * Detect a soft pastel tinted OR neutral grey/luminance-shaded active measure / beat box inside a cropped tab staff
 * (e.g. Easy Guitar Tabs Tutorial's pale yellow wash, Songsterr's blue/grey beat shade, or dark-mode lifted bar!).
 */
export function shadedBarRange(g: Gray): { x0: number; x1: number; cx: number } | null {
  if (g.w < 40 || g.h < 10) return null
  const minW = Math.max(14, g.w * 0.03)
  // a bar can be most of the box (a last line with only 2 bars, or a zoomed-in video)
  const maxW = g.w * 0.8

  // Pass 1: Colored / pastel saturation tint (pale yellow, blue, green, amber wash)
  if (g.sat) {
    const colSat = new Float32Array(g.w)
    for (let x = 0; x < g.w; x++) {
      let sum = 0
      for (let y = 0; y < g.h; y++) sum += g.sat[y * g.w + x]
      colSat[x] = sum / g.h
    }
    // the page's own colour from its plainest fifth of columns (the median is the bar itself when the bar is wide)
    const sorted = Float32Array.from(colSat).sort()
    const med = sorted[Math.floor(g.w * 0.2)] ?? 0
    const thr = Math.max(18, med + 15)
    const runs: { x0: number; x1: number; strength: number }[] = []
    let s = -1, sumS = 0
    for (let x = 0; x <= g.w; x++) {
      const on = x < g.w && colSat[x] >= thr
      if (on) {
        if (s < 0) { s = x; sumS = colSat[x] } else sumS += colSat[x]
      } else if (s >= 0) {
        const len = x - s
        runs.push({ x0: s, x1: x - 1, strength: sumS / len })
        s = -1; sumS = 0
      }
    }
    const valid = runs.filter(r => {
      const w = r.x1 - r.x0 + 1
      return w >= minW && w <= maxW
    })
    if (valid.length) {
      valid.sort((a, b) => b.strength * (b.x1 - b.x0 + 1) - a.strength * (a.x1 - a.x0 + 1))
      const top = valid[0]
      return { x0: top.x0, x1: top.x1, cx: (top.x0 + top.x1) / 2 }
    }
  }

  // Pass 2: Neutral grey / brightness-shaded active measure box (uses per-column paper median so digits/lines don't skew it!)
  const colMed = new Float32Array(g.w)
  const rowStep = Math.max(1, Math.floor(g.h / 18))
  const sampleBuf: number[] = []
  for (let x = 0; x < g.w; x++) {
    sampleBuf.length = 0
    for (let y = 0; y < g.h; y += rowStep) sampleBuf.push(g.px[y * g.w + x])
    sampleBuf.sort((a, b) => a - b)
    colMed[x] = sampleBuf[sampleBuf.length >> 1] ?? 0.5
  }
  // the page's brightness from the columns most like it (a wide shaded bar must not become "the page")
  const allMed = Float32Array.from(colMed).sort()
  const bgMed = isDark(g) ? (allMed[Math.floor(g.w * 0.2)] ?? 0.5) : (allMed[Math.floor(g.w * 0.8)] ?? 0.5)
  const lumRuns: { x0: number; x1: number; strength: number }[] = []
  let ls = -1, sumD = 0
  for (let x = 0; x <= g.w; x++) {
    const dev = x < g.w ? Math.abs(colMed[x] - bgMed) : 0
    const on = x < g.w && dev >= 0.048
    if (on) {
      if (ls < 0) { ls = x; sumD = dev } else sumD += dev
    } else if (ls >= 0) {
      const len = x - ls
      lumRuns.push({ x0: ls, x1: x - 1, strength: sumD / len })
      ls = -1; sumD = 0
    }
  }
  const validL = lumRuns.filter(r => {
    const w = r.x1 - r.x0 + 1
    return w >= minW && w <= maxW
  })
  if (validL.length === 1) {
    const top = validL[0]
    return { x0: top.x0, x1: top.x1, cx: (top.x0 + top.x1) / 2 }
  }
  return null
}

/**
 * Find a localized colored/glowing active fret highlight inside a cropped tab staff
 * (catches YouTube tabs where the current fret digit glows yellow/green/red/orange/cyan on just 1–2 strings!).
 */
export function coloredNoteX(g: Gray, left = 0, right = g.w - 1): number | null {
  if (!g.sat || g.w < 16 || g.h < 6) return null
  const x0 = Math.max(0, Math.floor(left))
  const x1 = Math.min(g.w - 1, Math.ceil(right))
  if (x1 - x0 < 12) return null

  const colEnergy = new Float32Array(g.w)
  let nonZeroCols = 0
  for (let x = x0; x <= x1; x++) {
    let sum = 0
    for (let y = 0; y < g.h; y++) {
      const s = g.sat[y * g.w + x]
      if (s >= 65) sum += s
    }
    colEnergy[x] = sum / (g.h * 255)
    if (colEnergy[x] > 0.025) nonZeroCols++
  }

  // If >35% of the whole staff is colored, it's a colorful background, not a single highlighted note!
  if (nonZeroCols === 0 || nonZeroCols > (x1 - x0 + 1) * 0.35) return null

  // Smooth over a 9px window (typical fret-number box width) and pick the clearest peak
  const win = Math.max(3, Math.min(11, Math.round(g.w * 0.014)))
  let bestX = -1, bestV = 0, secondV = 0
  const smoothed = new Float32Array(g.w)
  for (let x = x0; x <= x1; x++) {
    let acc = 0, cnt = 0
    for (let dx = -win; dx <= win; dx++) {
      const xx = x + dx
      if (xx >= x0 && xx <= x1) { acc += colEnergy[xx]; cnt++ }
    }
    const v = cnt ? acc / cnt : 0
    smoothed[x] = v
    if (v > bestV) { bestV = v; bestX = x }
  }
  if (bestX < 0 || bestV < 0.018) return null
  // Ensure there isn't an equally strong colored blob far away (which would be ambiguous)
  for (let x = x0; x <= x1; x++) {
    if (Math.abs(x - bestX) > Math.max(24, g.w * 0.08) && smoothed[x] > secondV) {
      secondV = smoothed[x]
    }
  }
  if (secondV > bestV * 0.82) return null
  return bestX
}

/** Columns tainted by a playhead line or colored cursor bar in `g` (1 = tainted, 0 = clean); null when none found. */
export function playheadCols(g: Gray, prev?: Gray): Uint8Array | null {
  const px = playheadX(g, prev)
  const hasChroma = g.chroma ? g.chroma.some(v => v >= 0.26) : false
  if (px === null && !hasChroma) return null
  const mask = new Uint8Array(g.w)
  let any = false
  if (px !== null) {
    const pad = Math.max(6, Math.round(g.w * 0.01))
    const a = Math.max(0, Math.floor(px - pad)), b = Math.min(g.w - 1, Math.ceil(px + pad))
    for (let x = a; x <= b; x++) { mask[x] = 1; any = true }
  }
  if (g.chroma) {
    for (let x = 0; x < g.w; x++) {
      if (g.chroma[x] >= 0.26) {
        for (let d = -3; d <= 3; d++) if (x + d >= 0 && x + d < g.w) mask[x + d] = 1
        any = true
      }
    }
  }
  return any ? mask : null
}

/** How well frame b matches frame a moved left by dx (the same measure shiftBetween uses). */
export function matchAt(a: Float32Array, b: Float32Array, dx: number): number {
  const n = Math.min(a.length, b.length), len = n - dx
  if (dx < 0 || len < n * 0.25) return 0
  let s = 0, na = 0, nb = 0
  for (let x = 0; x < len; x++) { const va = a[x + dx], vb = b[x]; s += va * vb; na += va * va; nb += vb * vb }
  return s / Math.sqrt(na * nb + 1e-12)
}

/** Nothing changed between two frames (same size): mean absolute difference under 2%. */
export function sameFrame(a: Gray, b: Gray): boolean {
  if (a.w !== b.w || a.h !== b.h) return false
  let d = 0
  const step = 3
  for (let i = 0; i < a.px.length; i += step) d += Math.abs(a.px[i] - b.px[i])
  return d / Math.ceil(a.px.length / step) < 0.02
}
