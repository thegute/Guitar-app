// Beat maker edit row (owner 2026-11-29): Undo keeps undoing + Redo, Clear (pick pads → Clear these / Clear all,
// this loop vs whole song), Erase (tap a pad), Count-in + Click, Tighten after tapping a beat in, hold-for-help tips.
// Needs `vite preview` on :4173. Usage: node tests/browser/deck-edit-test.cjs
const { chromium } = require('playwright')
const path = require('path')
const OUT = path.join(__dirname, 'out')
const problems = []
const bad = m => { problems.push(m); console.log('  PROBLEM', m) }
const steps = on => Array.from({ length: 32 }, (_, i) => (on.includes(i) ? 0.9 : 0))
const SEED_BEAT = {
  name: 't', bpm: 100, bars: 2, swing: 0, kit: 'acoustic', key: 'A', minor: true, drumVol: 0.9, tracks: [],
  rows: [{ voice: 'kick', steps: steps([0, 8, 16, 24]) }, { voice: 'snare', steps: steps([4, 12, 20, 28]) }, { voice: 'hat', steps: steps([0, 2, 4, 6, 8, 10]) }],
  part: 'A', parts: { B: { rows: [{ voice: 'kick', steps: steps([0]) }], tracks: [] } },
}

async function newPage(browser, viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: true, permissions: ['microphone'] })
  const page = await ctx.newPage()
  page.errors = []
  page.on('pageerror', e => page.errors.push(e.message))
  await page.addInitScript(b => {
    try { if (window.top !== window || sessionStorage.getItem('seeded')) return } catch { return }
    localStorage.clear()
    localStorage.setItem('kg:welcomed', '1'); localStorage.setItem('kg:psyDefault', '1'); localStorage.setItem('kg:navHidden', '0'); localStorage.setItem('kg:askBubble', 'false'); localStorage.setItem('kg:looperBubble', 'false'); localStorage.setItem('kg:getReady', '0')
    localStorage.setItem('kg:tab2', '"progressions"'); localStorage.setItem('kg:sub:jam', '"beats"'); localStorage.setItem('kg:studioStage', '"deck"')
    localStorage.setItem('kg:studioBeat', JSON.stringify(b))
    sessionStorage.setItem('seeded', '1')
  }, SEED_BEAT)
  await page.goto('http://localhost:4173/')
  await page.waitForSelector('[data-testid=gb-editbar]', { timeout: 12000 })
  return page
}
const beat = async page => { await page.waitForTimeout(500); return page.evaluate(() => JSON.parse(localStorage.getItem('kg:studioBeat') || '{}')) }
const hits = (b, v) => (b.rows || []).filter(r => r.voice === v).reduce((n, r) => n + r.steps.filter(s => s > 0).length, 0)
const tap = (page, sel) => page.locator(sel).first().click()

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] })
  for (const vp of [{ width: 412, height: 915 }, { width: 840, height: 757 }, { width: 360, height: 780 }]) {
    const page = await newPage(browser, vp)
    const tag = `@${vp.width}`
    if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad(`sideways scroll ${tag}`)
    if (!(await page.locator('[data-testid=gb-undo]').isDisabled())) bad(`undo should start disabled ${tag}`)
    // Clear: pick kick + hat, clear this loop
    await tap(page, '[data-testid=gb-clear]')
    await tap(page, '.gb-pad[data-voice="kick"]')
    await tap(page, '.gb-pad[data-voice="hat"]')
    if ((await page.locator('.gb-pad.sel').count()) !== 2) bad(`two pads should glow ${tag}`)
    await page.screenshot({ path: path.join(OUT, `deck-clear-${vp.width}.png`) })
    await tap(page, '[data-testid=gb-clear-these]')
    let b = await beat(page)
    if (hits(b, 'kick') || hits(b, 'hat') || hits(b, 'snare') !== 4) bad(`clear these wrong ${tag}: kick ${hits(b, 'kick')} hat ${hits(b, 'hat')} snare ${hits(b, 'snare')}`)
    if (b.parts?.B?.rows?.[0]?.steps?.[0] !== 0.9) bad(`this loop must leave part B ${tag}`)
    // Clear all, whole song
    await tap(page, '[data-testid=gb-scope-song]')
    await tap(page, '[data-testid=gb-clear-all]')
    b = await beat(page)
    if (hits(b, 'snare') || b.parts?.B?.rows?.[0]?.steps?.[0] !== 0) bad(`clear all whole song wrong ${tag}`)
    await tap(page, '[data-testid=gb-clear-done]')
    // Undo twice brings everything back, Redo once re-clears the first
    await tap(page, '[data-testid=gb-undo]')
    await tap(page, '[data-testid=gb-undo]')
    b = await beat(page)
    if (hits(b, 'kick') !== 4 || hits(b, 'hat') !== 6) bad(`undo x2 did not restore ${tag}: kick ${hits(b, 'kick')} hat ${hits(b, 'hat')}`)
    await tap(page, '[data-testid=gb-redo]')
    b = await beat(page)
    if (hits(b, 'kick') !== 0 || hits(b, 'snare') !== 4) bad(`redo wrong ${tag}`)
    await tap(page, '[data-testid=gb-undo]')
    // Erase: tap the snare pad
    await tap(page, '[data-testid=gb-erase]')
    await page.locator('.gb-pad[data-voice="snare"]').first().dispatchEvent('pointerdown')
    await page.evaluate(() => dispatchEvent(new PointerEvent('pointerup')))
    b = await beat(page)
    if (hits(b, 'snare') !== 0 || hits(b, 'kick') !== 4) bad(`erase tap wrong ${tag}: snare ${hits(b, 'snare')}`)
    await page.locator('[data-testid=gb-erase-panel] button').click()
    // Count-in + click remembered
    await page.selectOption('[data-testid=gb-countin]', '8')
    await tap(page, '[data-testid=gb-click]')
    const st = await page.evaluate(() => [localStorage.getItem('kg:deckCountIn'), localStorage.getItem('kg:deckClick')])
    if (st[0] !== '8' || st[1] !== 'true') bad(`count-in/click not saved ${tag}: ${st}`)
    // Tap it in: Rec shows Tighten; Human sets a little swing
    await tap(page, '[data-testid=gb-rec-btn]')
    await page.waitForTimeout(400)
    if (!(await page.locator('[data-testid=gb-tighten]').count())) bad(`tighten row missing while recording ${tag}`)
    await tap(page, '[data-testid=gb-rec-btn]')
    await tap(page, '[data-testid=gb-play-btn]').catch(() => {})
    await page.locator('[data-testid=gb-tighten-human]').click()
    b = await beat(page)
    if (!(b.swing > 0)) bad(`human feel did not set swing ${tag}`)
    // Hold for help
    const box = await page.locator('[data-testid=gb-clear]').boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up()
    if (!(await page.locator('[data-testid=gb-holdtip]').count())) bad(`hold tip missing ${tag}`)
    if (await page.locator('[data-testid=gb-clear-panel]').count()) bad(`a hold should not count as a tap ${tag}`)
    await page.screenshot({ path: path.join(OUT, `deck-tip-${vp.width}.png`) })
    if (page.errors.length) bad(`page errors ${tag}: ${page.errors.join(' | ')}`)
    await page.context().close()
  }
  await browser.close()

  // Beatbox it in + Hum a bass line, each with its own fake mic
  for (const [kind, wav] of [['beatbox', 'beatbox.wav'], ['hum', 'hum.wav']]) {
    const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined,
      args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${OUT}/${wav}`] })
    const page = await newPage(br, { width: 412, height: 915 })
    await tap(page, kind === 'beatbox' ? '[data-testid=gb-beatbox]' : '[data-testid=gb-hum]')
    await page.waitForSelector('[data-testid=voice-in]')
    for (const sel of [`[data-testid=fc-opacity-btn-voicein-${kind}]`, '[data-testid=voice-in] .fc-size'])
      if (!(await page.locator(sel).count())) bad(`${kind} window is missing ${sel} (move / resize / opacity like the other windows)`)
    if (kind === 'beatbox') {
      if (!(await page.locator('[data-testid=vin-teach]').count())) bad('beatbox should start by teaching the voice')
      // the fake mic plays Boom / Ka / Tss: teaching fills up on its own
      await page.waitForSelector('[data-testid=vin-record]', { timeout: 20000 }).catch(() => bad('teaching did not finish from the fake mic'))
      const prof = await page.evaluate(() => JSON.parse(localStorage.getItem('kg:voiceStudioProfile') || '{}'))
      if (!prof.triggers?.kick || !prof.triggers?.snare || !prof.triggers?.hat) bad('teaching should save Boom, Ka and Tss')
    }
    await page.screenshot({ path: path.join(OUT, `vin-${kind}-ready.png`) })
    await tap(page, '[data-testid=vin-rec]')
    await page.waitForSelector('[data-testid=vin-count]', { timeout: 3000 }).catch(() => bad(`${kind}: no count-in shown`))
    await page.waitForTimeout(1500)
    await page.screenshot({ path: path.join(OUT, `vin-${kind}-rec.png`) })
    await page.waitForSelector('[data-testid=vin-review]', { timeout: 12000 }).catch(() => bad(`${kind}: the take did not finish by itself`))
    await page.screenshot({ path: path.join(OUT, `vin-${kind}-review.png`) })
    if (kind === 'beatbox') {
      const n = await page.locator('[data-testid=vin-hit]').count()
      if (n < 8) bad(`beatbox: only ${n} hits heard`)
      const kinds = await page.evaluate(() => [...document.querySelectorAll('[data-testid=vin-hit]')].map(e => e.className.match(/v-(\w+)/)?.[1]))
      if (new Set(kinds).size < 2) bad(`beatbox: every hit came out the same (${[...new Set(kinds)]})`)
      // fix a hit: tapping changes it
      const before = await page.locator('[data-testid=vin-hit]').first().getAttribute('aria-label')
      await page.locator('[data-testid=vin-hit]').first().click()
      const after = await page.locator('[data-testid=vin-hit]').first().getAttribute('aria-label')
      if (before === after) bad('beatbox: tapping a hit did not change it')
      await tap(page, '[data-testid=vin-hear-both]')
      await tap(page, '[data-testid=vin-keep-replace]')
      const b = await beat(page)
      const total = (b.rows || []).reduce((k, r) => k + r.steps.filter(x => x > 0).length, 0)
      if (total < 6 || total > 40) bad(`beatbox: replace gave ${total} hits`)
      if (await page.locator('[data-testid=voice-in]').count()) bad('beatbox: sheet should close after Keep')
      await tap(page, '[data-testid=gb-undo]')
      const u = await beat(page)
      if (hits(u, 'kick') !== 4) bad('beatbox: undo should bring the old drums back')
    } else {
      const n = await page.locator('[data-testid=vin-note]').count()
      if (n < 3) bad(`hum: only ${n} notes heard`)
      const names = await page.locator('[data-testid=vin-note]').allTextContents()
      if (!names.some(x => /^(A|C|E|D)\d/.test(x))) bad(`hum: notes not in the key (${names})`)
      await page.locator('[data-testid=vin-note]').first().click()
      await page.getByRole('button', { name: /Up/ }).click()
      await tap(page, '[data-testid=vin-keep-bass]')
      const b = await beat(page)
      const bass = (b.tracks || []).find(x => x.id === 'gb-bass')
      if (!bass || bass.notes.length < 3) bad('hum: bass lane not filled')
      else if (bass.notes.some(x => x.m < 28 || x.m > 64)) bad('hum: notes outside bass range')
    }
    if (page.errors.length) bad(`${kind} page errors: ${page.errors.join(' | ')}`)
    await br.close()
  }
  // Pocket Band as the backing track (floating card on Play): follows the song, count-in, App / Google AI, Make me a
  // backing track + quick changes, More menu, bubble keeps playing with Play/Stop, Open in beat maker, Save with the song
  {
    const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] })
    for (const vp of [{ width: 840, height: 757 }, { width: 412, height: 915 }]) {
      const tag = `@${vp.width}`
      const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 1 })
      const page = await ctx.newPage()
      page.errors = []
      page.on('pageerror', e => page.errors.push(e.message))
      await page.addInitScript(() => {
        if (sessionStorage.getItem('seeded')) return
        localStorage.clear()
        for (const [k, v] of Object.entries({ 'kg:welcomed': '1', 'kg:psyDefault': '1', 'kg:navHidden': '0', 'kg:askBubble': 'false', 'kg:looperBubble': 'false', 'kg:getReady': '0', 'kg:tab2': '"play"', 'kg:floatCards:play': '[{"uid":"band","kind":"band"}]' })) localStorage.setItem(k, v)
        sessionStorage.setItem('seeded', '1')
      })
      await page.goto('http://localhost:4173/')
      await page.waitForTimeout(2500)
      if (!(await page.locator('[data-testid=fc-band]').count())) await page.locator('[data-testid=float-bubble-band]').click().catch(() => {})
      await page.waitForSelector('[data-testid=fc-band]', { timeout: 8000 }).catch(() => bad(`band card did not open ${tag}`))
      if (!(await page.locator('[data-testid=fc-band]').count())) { await ctx.close(); continue }
      // follows the song (Ode to Joy: C and G)
      const chips = await page.locator('[data-testid=fc-band] .chip b').allTextContents()
      if (!chips.includes('C') || !chips.includes('G')) bad(`band does not follow the song's chords ${tag} (${chips})`)
      const wide = await page.evaluate(() => { const c = document.querySelector('[data-testid=fc-band]')?.closest('.float-card'); return c ? c.scrollWidth - c.clientWidth : 0 })
      if (wide > 2) bad(`band card content wider than the card ${tag} (${wide}px)`)
      if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad(`sideways scroll ${tag}`)
      await page.screenshot({ path: path.join(OUT, `band-${vp.width}.png`) })
      // More menu
      await page.click('[data-testid=band-more]')
      for (const t of ['band-make', 'band-follow', 'band-countin', 'band-open-beatmaker', 'band-save']) if (!(await page.locator(`[data-testid=${t}]`).count())) bad(`More menu misses ${t} ${tag}`)
      await page.screenshot({ path: path.join(OUT, `band-menu-${vp.width}.png`) })
      await page.click('[data-testid=band-make]')
      await page.waitForSelector('[data-testid=band-make-box]')
      // Make me a backing track: count-in, then it plays
      await page.click('[data-testid=band-make-go]')
      await page.waitForTimeout(250)
      const lbl = await page.locator('[data-testid=band-play]').textContent()
      if (!/…/.test(lbl)) bad(`no count-in on the Play button ${tag} (${lbl})`)
      await page.waitForTimeout(3500)
      if (!/Stop/.test(await page.locator('[data-testid=band-play]').textContent())) bad(`band did not start ${tag}`)
      const before = await page.evaluate(() => document.querySelector('[data-testid=fc-band]')?.textContent)
      await page.click('[data-testid=band-tweak-style]')
      await page.waitForTimeout(200)
      await page.screenshot({ path: path.join(OUT, `band-make-${vp.width}.png`) })
      // shrink to the bubble: still playing, and the bubble stops it
      await page.locator('[data-testid=fc-band]').locator('xpath=ancestor::div[contains(@class,"float-card")]').locator('[aria-label="Shrink to a bubble"]').click()
      await page.waitForSelector('[data-testid=band-bubble-play]', { timeout: 3000 }).catch(() => bad(`bubble has no Play/Stop ${tag}`))
      if (await page.locator('[data-testid=band-bubble-play]').count()) {
        if (!/Stop/.test(await page.locator('[data-testid=band-bubble-play]').textContent())) bad(`band stopped when shrunk ${tag}`)
        await page.screenshot({ path: path.join(OUT, `band-bubble-${vp.width}.png`) })
        await page.click('[data-testid=band-bubble-play]')
        await page.waitForTimeout(200)
        if (!/Play/.test(await page.locator('[data-testid=band-bubble-play]').textContent())) bad(`bubble did not stop it ${tag}`)
        // switch to Google AI on the bubble, then open the window: the Google box shows
        await page.selectOption('[data-testid=band-src-bubble]', 'google')
        await page.click('[data-testid=float-bubble-band]')
        await page.waitForSelector('[data-testid=band-google]', { timeout: 3000 }).catch(() => bad(`Google AI box missing ${tag}`))
        await page.screenshot({ path: path.join(OUT, `band-google-${vp.width}.png`) })
        await page.selectOption('[data-testid=band-src]', 'app')
      }
      // Save with the song, Open in beat maker
      await page.click('[data-testid=band-more]'); await page.click('[data-testid=band-save]')
      const saved = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('kg:bandBySong') || '{}')).length)
      if (!saved) bad(`Save with the song did nothing ${tag}`)
      await page.click('[data-testid=band-more]'); await page.click('[data-testid=band-open-beatmaker]')
      await page.waitForTimeout(1500)
      const b = await page.evaluate(() => JSON.parse(localStorage.getItem('kg:studioBeat') || '{}'))
      if (!b.rows?.length || b.key !== 'C') bad(`beat maker got ${JSON.stringify({ rows: b.rows?.length, key: b.key })} ${tag}`)
      if (page.errors.length) bad(`band page errors ${tag}: ${page.errors.join(' | ')}`)
      await ctx.close()
    }
    await br.close()
  }
  console.log(problems.length ? `deck-edit: ${problems.length} problem(s)` : 'deck-edit: all good')
  process.exit(problems.length ? 1 : 0)
})()
