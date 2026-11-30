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
  // A beat for my song (floating card on Play)
  {
    const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] })
    const ctx = await br.newContext({ viewport: { width: 840, height: 757 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    page.errors = []
    page.on('pageerror', e => page.errors.push(e.message))
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return
      localStorage.clear()
      for (const [k, v] of Object.entries({ 'kg:welcomed': '1', 'kg:psyDefault': '1', 'kg:navHidden': '0', 'kg:askBubble': 'false', 'kg:looperBubble': 'false', 'kg:getReady': '0', 'kg:tab2': '"play"', 'kg:floatCards:play': '[{"uid":"songbeat","kind":"songbeat"}]' })) localStorage.setItem(k, v)
      sessionStorage.setItem('seeded', '1')
    })
    await page.goto('http://localhost:4173/')
    await page.waitForSelector('[data-testid=fc-songbeat]', { timeout: 15000 }).catch(() => {})
    if (!(await page.locator('[data-testid=fc-songbeat]').count())) {
      // a shrunk bubble on first show: open it
      await page.locator('.float-bubble').first().click().catch(() => {})
      await page.waitForSelector('[data-testid=fc-songbeat]', { timeout: 5000 }).catch(() => bad('song beat card did not open'))
    }
    if (await page.locator('[data-testid=fc-songbeat]').count()) {
      const chords = await page.locator('[data-testid=sb-chords] .chip').allTextContents()
      if (chords.length < 2) bad(`song beat: no chords (${chords})`)
      const g0 = await page.locator('[data-testid=sb-groove]').textContent()
      await page.click('[data-testid=sb-busier]')
      await page.click('[data-testid=sb-different]')
      const g1 = await page.locator('[data-testid=sb-groove]').textContent()
      if (g0 === g1) bad('song beat: Busier / Different beat did not change the groove')
      await page.selectOption('[data-testid=sb-source]', { index: (await page.locator('[data-testid=sb-source] option').count()) - 1 })
      await page.fill('[data-testid=sb-own]', 'Am F C G')
      const own = await page.locator('[data-testid=sb-chords] .chip').allTextContents()
      if (own.join(' ') !== 'Am F C G') bad(`song beat: own chords not used (${own})`)
      await page.click('[data-testid=sb-play]')
      await page.waitForTimeout(300)
      const lbl = await page.locator('[data-testid=sb-play]').textContent()
      if (!/…/.test(lbl)) bad(`song beat: no count-in shown (${lbl})`)
      await page.waitForTimeout(3500)
      if (!/Stop/.test(await page.locator('[data-testid=sb-play]').textContent())) bad('song beat: did not start after the count-in')
      await page.screenshot({ path: path.join(OUT, 'songbeat-card.png') })
      await page.click('[data-testid=sb-play]')
      if (!(await page.locator('[data-testid=fc-opacity-btn-songbeat]').count())) bad('song beat card has no opacity control')
      await page.click('[data-testid=sb-open-beatmaker]')
      await page.waitForTimeout(1500)
      const b = await page.evaluate(() => JSON.parse(localStorage.getItem('kg:studioBeat') || '{}'))
      if (!b.rows?.length || b.key !== 'A' || !b.minor) bad(`song beat: beat maker got ${JSON.stringify({ rows: b.rows?.length, key: b.key, minor: b.minor })}`)
    }
    if (page.errors.length) bad(`song beat page errors: ${page.errors.join(' | ')}`)
    await br.close()
  }
  console.log(problems.length ? `deck-edit: ${problems.length} problem(s)` : 'deck-edit: all good')
  process.exit(problems.length ? 1 : 0)
})()
