// Beat maker (build 32) browser checks with a synthesized guitar as the fake mic: Sample mode (hold a pad = record,
// tap = settings), the pad editor (trim, instrument note/chord, settings), Your pads, chop a riff, keys mode, perform
// effects, patterns + song chain, bounce, export, redo, looper extras. Needs `vite preview` on :4173 and CHROME_PATH.
// Usage: node tests/browser/beatmaker-test.cjs [part,part]
const { chromium } = require('playwright')
const path = require('path')
const OUT = path.join(__dirname, 'out')
const only = process.argv[2] ? process.argv[2].split(',') : null
const want = p => !only || only.includes(p)
const problems = []
const bad = m => { problems.push(m); console.log('  PROBLEM', m) }

async function newPage(browser, viewport = { width: 412, height: 915 }, seed = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1.5, hasTouch: true, permissions: ['microphone'] })
  const page = await ctx.newPage()
  page.errors = []
  page.on('pageerror', e => page.errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error' && !/youtube|ytimg|ERR_|net::|Failed to load resource/i.test(m.text())) page.errors.push('console: ' + m.text()) })
  await page.addInitScript(s => {
    try { if (window.top !== window || sessionStorage.getItem('seeded')) return } catch { return }
    localStorage.clear()
    localStorage.setItem('kg:welcomed', '1'); localStorage.setItem('kg:psyDefault', '1'); localStorage.setItem('kg:navHidden', '0'); localStorage.setItem('kg:askBubble', 'false'); localStorage.setItem('kg:looperBubble', 'false'); localStorage.setItem('kg:getReady', '0')
    localStorage.setItem('kg:tab2', '"progressions"'); localStorage.setItem('kg:sub:jam', '"beats"'); localStorage.setItem('kg:studioCockpit', 'false'); localStorage.setItem('kg:studioDeckDefaultV1', '1'); localStorage.setItem('kg:studioStage', '"studio"')
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v))
    sessionStorage.setItem('seeded', '1')
  }, seed)
  await page.goto('http://localhost:4173/')
  await page.waitForSelector('.st-pads', { timeout: 10000 })
  return page
}
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
const errs = (page, where) => { if (page.errors.length) bad(`${where} page errors: ${page.errors.join(' | ')}`); page.errors = [] }
const beat = async page => { await page.waitForTimeout(450); return page.evaluate(() => JSON.parse(localStorage.getItem('kg:studioBeat') || '{}')) }
async function hold(page, sel, ms) {
  await page.locator(sel).first().evaluate(e => e.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(250)
  const b = await page.locator(sel).first().boundingBox()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(ms)
  await page.mouse.up()
}

;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${OUT}/ode.wav`, '--autoplay-policy=no-user-gesture-required'],
  })

  if (want('sample')) for (const vp of [{ width: 412, height: 915 }, { width: 840, height: 757 }]) {
    const page = await newPage(browser, vp)
    await page.locator('[data-testid=sample-mode]').click()
    await page.waitForTimeout(1200)
    if (!(await page.locator('.st-pads.sampling').count())) bad('Sample mode did not light the pads')
    // hold the kick pad: records onto it
    await page.screenshot({ path: path.join(OUT, `bm-before-${vp.width}.png`) })
    await hold(page, '.st-pad[data-voice="kick"]', 1300)
    await page.waitForTimeout(1500)
    let b = await beat(page)
    const k = b.pads?.kick
    console.log(`${vp.width}px sample: kick = ${k ? `${k.src} ${(k.end - k.start).toFixed(2)} s, root ${k.root ?? '–'}` : 'nothing'} · "${(await page.locator('.st-sample-bar').innerText()).slice(0, 70)}"`)
    if (!k || k.src !== 'rec' || !k.sample) bad('holding a pad in Sample mode did not record onto it')
    if (k && !(k.end > k.start)) bad('recording has no length after trimming')
    // a quick tap in Sample mode never records over it (and doesn't open anything)
    await page.locator('.st-pad[data-voice="kick"]').click()
    await page.waitForTimeout(600)
    if (JSON.stringify((await beat(page)).pads?.kick) !== JSON.stringify(k)) bad('a quick tap in Sample mode changed the pad')
    if (await page.locator('[data-testid=pad-editor]').count()) bad('a quick tap in Sample mode opened the settings')
    // Edit pads: a tap opens the settings (and leaves Sample mode)
    await page.locator('[data-testid=edit-pads]').click()
    if (await page.locator('.st-pads.sampling').count()) bad('Edit pads did not leave Sample mode')
    await page.locator('.st-pad[data-voice="kick"]').click()
    await page.waitForSelector('[data-testid=pad-editor]', { timeout: 3000 }).catch(() => bad('tapping a pad in Edit pads did not open its settings'))
    if (await page.locator('[data-testid=pad-wave]').count()) {
      // drag the start handle right
      const w = await page.locator('[data-testid=pad-wave]').boundingBox()
      await page.mouse.move(w.x + 2, w.y + w.height / 2); await page.mouse.down(); await page.mouse.move(w.x + w.width * 0.2, w.y + w.height / 2, { steps: 4 }); await page.mouse.up()
      await page.waitForTimeout(300)
      const k2 = (await beat(page)).pads.kick
      if (!(k2.start > k.start)) bad(`dragging the start handle did not trim (${k.start} → ${k2.start})`)
    } else bad('no wave in the pad editor')
    // pitch and reverse
    // the pitch dial: five steps down with the keys
    const knob = page.locator('[data-testid=pitch-dial] [role=slider]')
    await knob.focus()
    for (let i = 0; i < 5; i++) await knob.press('ArrowDown')
    await page.locator('.pad-editor label:has-text("Reverse") input').check()
    await page.locator('[data-testid=pad-hear]').click()
    b = await beat(page)
    if (b.pads?.kick?.pitch !== -5 || !b.pads.kick.reverse) bad(`pitch/reverse not saved: ${JSON.stringify(b.pads.kick)}`)
    if (await sideways(page)) bad(`pad editor scrolls sideways at ${vp.width}`)
    await page.screenshot({ path: path.join(OUT, `bm-editor-${vp.width}.png`) })
    // an instrument chord on the snare
    await page.locator('.pad-editor .sheet-head button:has-text("Done")').click()
    await page.locator('.st-pad[data-voice="snare"]').click()
    await page.locator('.pad-src button:has-text("Instrument chord")').click()
    await page.locator('.pad-keychords .chip').nth(3).click()
    b = await beat(page)
    const sn = b.pads?.snare
    console.log(`${vp.width}px chord pad: ${sn?.src} ${sn?.inst} midi ${sn?.midi} ivs ${JSON.stringify(sn?.ivs)}`)
    if (!sn || sn.src !== 'chord' || !sn.ivs?.length) bad('chord pad not set')
    await page.locator('.pad-editor .sheet-head button:has-text("Done")').click()
    // undo brings the snare back
    await page.locator('.st-edit-bar button:has-text("Undo")').click()
    await page.waitForTimeout(200)
    b = await beat(page)
    if (b.pads?.snare?.ivs && JSON.stringify(b.pads.snare.ivs) === JSON.stringify(sn.ivs) && b.pads.snare.midi === sn.midi) bad('Undo did not take back the last pad change')
    // Your pads page: back to Sample mode, hold an empty pad
    await page.locator('[data-testid=sample-mode]').click()
    if (await page.locator('.st-pads.editing').count()) bad('Sample did not leave Edit pads')
    await page.locator('.st-padpanel .seg button:has-text("Your pads")').click()
    await hold(page, '.st-pad[data-voice="u1"]', 900)
    await page.waitForTimeout(1200)
    b = await beat(page)
    if (b.pads?.u1?.src !== 'rec') bad('recording onto Your pads → Pad 1 failed')
    // leave Sample mode: pads play again
    await page.locator('[data-testid=sample-mode]').click()
    await page.locator('.st-pad[data-voice="u1"]').click()
    await page.locator('.st-padpanel .seg button:has-text("Drums")').click()
    await page.locator('.st-pad[data-voice="kick"]').click()
    if (await page.locator('.st-pads.sampling').count()) bad('Sample mode did not turn off')
    await page.screenshot({ path: path.join(OUT, `bm-pads-${vp.width}.png`) })
    if (await sideways(page)) bad(`beat maker scrolls sideways at ${vp.width}`)
    errs(page, `sample ${vp.width}`)
    await page.context().close()
  }

  // ---- chop a riff onto Your pads, then play one up and down the keyboard
  if (want('chop')) {
    const page = await newPage(browser, { width: 412, height: 915 })
    await page.locator('.st-padpanel .seg button:has-text("Your pads")').click()
    await page.locator('[data-testid=chop-open]').click()
    await page.waitForTimeout(1200)
    await page.locator('[data-testid=chop-rec]').click()
    await page.waitForTimeout(4500)
    await page.locator('[data-testid=chop-rec]').click()
    await page.waitForSelector('[data-testid=chop-put]', { timeout: 5000 }).catch(() => bad('chop: no slices step'))
    const found = await page.locator('.chop-mark').count()
    console.log(`chop: ${found} notes found in 4.5 s of the fake guitar`)
    if (found < 3) bad(`chop found only ${found} notes`)
    await page.screenshot({ path: path.join(OUT, 'bm-chop.png') })
    await page.locator('[data-testid=chop-put]').click()
    await page.waitForSelector('[data-testid=chop]', { state: 'detached', timeout: 5000 }).catch(() => bad('chop sheet did not close'))
    const b = await beat(page)
    const n = Object.keys(b.pads || {}).filter(k => /^u\d+$/.test(k)).length
    if (n !== found) bad(`chop put ${n} pads, found ${found}`)
    // the keyboard plays Riff 1 up and down
    await page.evaluate(() => document.querySelector('.st-keypanel')?.scrollIntoView({ block: 'center' }))
    const sel = page.locator('.st-keypanel select').first()
    const opts = await sel.locator('option').allTextContents()
    if (!opts.some(o => /Riff 1/.test(o))) bad('Keyboard sound list has no Your pads')
    else {
      await sel.selectOption({ label: 'Riff 1' })
      const key = page.locator('.st-key.white').nth(3)
      await key.click()
      await page.waitForTimeout(300)
    }
    if (await sideways(page)) bad('chop scrolls sideways')
    errs(page, 'chop')
    await page.context().close()
  }

  // ---- effects pad: every effect, dragged while the beat plays
  if (want('fx')) for (const vp of [{ width: 412, height: 915 }, { width: 840, height: 757 }]) {
    const page = await newPage(browser, vp)
    await page.locator('.st-play').first().click()
    const pad = page.locator('[data-testid=fx-pad]')
    await pad.evaluate(e => e.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(300)
    for (const k of ['Filter', 'Echo', 'Reverb', 'Stutter', 'Crush', 'Gate', 'Dub', 'Tape stop']) {
      await page.locator(`.st-fx-kinds button:has-text("${k}")`).click()
      const b = await pad.boundingBox()
      await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.7)
      await page.mouse.down()
      await page.mouse.move(b.x + b.width * 0.8, b.y + b.height * 0.2, { steps: 6 })
      if (!(await page.locator('.st-xy.on .st-xy-dot').count())) bad(`${k}: no dot while dragging`)
      await page.waitForTimeout(400)
      await page.mouse.up()
      if (await page.locator('.st-xy.on').count()) bad(`${k}: still on after letting go`)
    }
    // record my moves: one time round the loop, kept and played back
    {
      await page.locator('[data-testid=fx-rec-moves]').click()
      await page.locator('.st-fx-kinds button:has-text("Filter")').click().catch(() => {})
      const b = await pad.boundingBox()
      await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.5)
      await page.mouse.down()
      await page.mouse.move(b.x + b.width * 0.8, b.y + b.height * 0.5, { steps: 10 })
      await page.waitForTimeout(300)
      await page.mouse.up()
      const loopMs = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('kg:studioBeat') || '{}'); return (60 / (b.bpm || 90)) * 4 * (b.bars || 1) * 1000 })
      await page.waitForTimeout(loopMs + 600)
      const n = await page.evaluate(() => (JSON.parse(localStorage.getItem('kg:studioFxMoves') || '[]')).length)
      console.log(`fx ${vp.width}: recorded ${n} moves`)
      if (n < 3) bad(`recorded moves: only ${n}`)
      // played back: the effect comes on by itself during the next time round
      let seen = false
      for (let k = 0; k < Math.ceil(loopMs / 100) + 5 && !seen; k++) { await page.waitForTimeout(100); seen = (await page.locator('.st-xy.on').count()) > 0 }
      if (!seen) bad('recorded moves never played back')
      await page.locator('[data-testid=fx-moves-clear]').click()
      await page.waitForTimeout(200)
    }
    // latch keeps it on
    await page.locator('label:has-text("Latch") input').check()
    const b = await pad.boundingBox()
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    if (!(await page.locator('.st-xy.on').count())) bad('latch did not keep the effect on')
    await page.locator('button:has-text("Effect off")').click()
    await page.screenshot({ path: path.join(OUT, `bm-fx-${vp.width}.png`) })
    if (await sideways(page)) bad(`effects scroll sideways at ${vp.width}`)
    await page.locator('.st-play').first().click()
    errs(page, `fx ${vp.width}`)
    await page.context().close()
  }

  // ---- parts A–D and the song chain
  if (want('song')) for (const vp of [{ width: 412, height: 915 }, { width: 840, height: 757 }]) {
    const page = await newPage(browser, vp)
    await page.locator('button:has-text("Key, bars, save")').click()
    await page.locator('.st-bars button:has-text("1")').click()
    await page.locator('[data-testid=part-B]').click()
    let b = await beat(page)
    if (b.part !== 'B' || !b.parts?.A) bad('making part B failed')
    await page.locator('[data-testid=song-open]').click()
    await page.locator('[data-testid=chain-add-A]').click()
    await page.locator('[data-testid=chain-add-B]').click()
    await page.locator('[data-testid=chain-on]').check()
    b = await beat(page)
    if (JSON.stringify(b.chain) !== '["A","B"]' || !b.chainOn) bad(`song not saved: ${JSON.stringify(b.chain)} ${b.chainOn}`)
    await page.locator('.st-play').first().click()
    const seen = new Set()
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(250)
      const p = await page.locator('.st-part.playing').textContent().catch(() => '')
      if (p) seen.add(p.trim())
    }
    await page.locator('.st-play').first().click()
    console.log(`${vp.width}px song: parts heard ${[...seen].join(' ')}`)
    if (!(seen.has('A') && seen.has('B'))) bad(`song did not play both parts (${[...seen].join(',')})`)
    await page.screenshot({ path: path.join(OUT, `bm-song-${vp.width}.png`) })
    if (await sideways(page)) bad(`song bar scrolls sideways at ${vp.width}`)
    errs(page, `song ${vp.width}`)
    await page.context().close()
  }

  // ---- bounce into a loop / onto a pad, save as WAV
  if (want('bounce')) {
    const page = await newPage(browser, { width: 840, height: 757 })
    await page.locator('button:has-text("Key, bars, save")').click()
    await page.locator('.st-bars button:has-text("1")').click()
    const btn = page.locator('[data-testid=bounce-loop]')
    await btn.evaluate(e => e.scrollIntoView({ block: 'center' }))
    await btn.click()
    await page.waitForSelector('[data-testid=bounce-msg]', { timeout: 15000 }).catch(() => bad('bounce into a loop never finished'))
    const sess = () => page.evaluate(() => JSON.parse(localStorage.getItem('kg:looper') || 'null'))
    const n = s => (s?.tracks ?? []).filter(t => t.parts?.A?.takes?.length).length
    let L = await sess()
    let b = await beat(page)
    console.log(`bounce: ${n(L)} looper track(s), rows muted ${b.rows.every(r => r.mute)}, parts muted ${b.tracks.every(x => x.mute)}`)
    if (n(L) < 1) bad('bounce made no looper track')
    const peak = await page.evaluate(() => new Promise(res => { const r = indexedDB.open('kg-looper', 1); r.onsuccess = () => { const g = r.result.transaction('takes').objectStore('takes').getAll(); g.onsuccess = () => { let m = 0; for (const l of g.result) for (let i = 0; i < l.data.length; i += 7) m = Math.max(m, Math.abs(l.data[i])); res(m) } } }))
    console.log(`bounced loop peak ${peak.toFixed(3)}`)
    if (!(peak > 0.02)) bad('the bounced loop is silent')
    if (!b.rows.every(r => r.mute) || !b.tracks.every(x => x.mute)) bad('bounce did not mute what it came from')
    await page.locator('button:has-text("Undo the bounce")').click()
    await page.waitForTimeout(400)
    b = await beat(page)
    L = await sess()
    if (b.rows.some(r => r.mute) || n(L) !== 0) bad('undo the bounce did not bring it back')
    await page.locator('[data-testid=bounce-pad]').click()
    await page.waitForFunction(() => /pad A 1/.test(document.querySelector('[data-testid=bounce-msg]')?.textContent || ''), null, { timeout: 15000 }).catch(() => bad('bounce onto a pad never finished'))
    b = await beat(page)
    if (b.pads?.u1?.src !== 'rec') bad('bounce onto a pad did not fill Pad 1')
    // save as audio, with stems
    await page.locator('label:has-text("stems") input').check()
    const dls = []
    page.on('download', d => dls.push(d.suggestedFilename()))
    await page.locator('[data-testid=export]').click()
    await page.waitForFunction(() => /Saved \d+ file/.test(document.querySelector('[data-testid=bounce-msg]')?.textContent || ''), null, { timeout: 20000 }).catch(() => bad('save as audio never finished'))
    await page.waitForTimeout(1500)
    console.log(`save: ${dls.join(' | ')}`)
    if (!dls.some(n => /mix\.wav$/.test(n)) || !dls.some(n => /drums\.wav$/.test(n))) bad(`save as audio files: ${dls.join(', ')}`)
    errs(page, 'bounce')
    await page.context().close()
  }

  // ---- undo and redo
  if (want('redo')) {
    const page = await newPage(browser, { width: 412, height: 915 })
    const before = (await beat(page)).bpm
    await page.locator('button[aria-label^="Faster"]').click()
    await page.locator('button[aria-label^="Faster"]').click()
    const up = (await beat(page)).bpm
    await page.locator('button[aria-label="Undo"]').click()
    const u1 = (await beat(page)).bpm
    await page.locator('button[aria-label="Redo"]').click()
    const r1 = (await beat(page)).bpm
    console.log(`redo: ${before} → ${up}, undo ${u1}, redo ${r1}`)
    if (!(u1 < up) || r1 !== up) bad(`undo/redo of the tempo: ${before} ${up} ${u1} ${r1}`)
    errs(page, 'redo')
    await page.context().close()
  }

  // ---- looper extras: backwards, half speed, an effect per loop
  if (want('loopx')) for (const vp of [{ width: 360, height: 760 }, { width: 840, height: 757 }]) {
    const page = await newPage(browser, vp)
    // the beat maker's looper window: the strip and the way into the 4-track looper
    const strip = page.locator('[data-win="loops"] [data-testid=looper-bar]')
    await strip.evaluate(e => e.scrollIntoView({ block: 'center' }))
    if ((await strip.locator('.lb-track').count()) !== 4) bad('beat maker: the looper strip has no 4 tracks')
    await strip.locator('[data-testid=lb-track-0]').click()
    await page.waitForTimeout(600)
    const cls = await strip.locator('[data-testid=lb-track-0]').getAttribute('class')
    if (!/s-(armed|rec)/.test(cls)) bad(`beat maker: tapping track 1 didn't arm it (${cls})`)
    // Auto length: tap again to close it (about one bar in)
    await page.waitForFunction(() => / s-rec/.test(document.querySelector('[data-testid=lb-track-0]')?.className || ''), null, { timeout: 15000 }).catch(() => bad('the strip never showed recording'))
    await page.waitForTimeout(1500)
    await strip.locator('[data-testid=lb-track-0]').click()
    await page.locator('[data-testid=open-looper]').click()
    await page.waitForSelector('[data-testid=looper]', { timeout: 8000 }).catch(() => bad('Open the 4-track looper did not open it'))
    await page.waitForFunction(() => / s-loop/.test(document.querySelector('[data-testid=lp-track-0]')?.className || ''), null, { timeout: 40000 }).catch(() => bad('the loop started from the beat maker never closed'))
    await page.locator('[data-testid=lp-more-0]').click()
    await page.locator('[data-testid=lp-track-0] .lp-more button:has-text("Backwards")').click()
    await page.locator('[data-testid=lp-track-0] .lp-more button:has-text("Half speed")').click()
    await page.waitForTimeout(800)
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('kg:looper')).tracks[0])
    console.log(`${vp.width}px loop extras saved: rev ${st.rev} half ${st.half}`)
    if (!st.rev || !st.half) bad('loop extras not saved')
    await page.waitForTimeout(2500)
    if (await sideways(page)) bad(`looper scrolls sideways at ${vp.width}`)
    await page.screenshot({ path: path.join(OUT, `bm-loopx-${vp.width}.png`) })
    errs(page, `loopx ${vp.width}`)
    await page.context().close()
  }

  await browser.close()
  console.log(problems.length ? `\n${problems.length} problem(s)` : '\nbeat maker: all good')
  process.exit(problems.length ? 1 : 0)
})()
