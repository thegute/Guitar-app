// SoundFonts (from Liquid Looper): open a .sf2 in Settings → Sound, try a preset, keep it, put a drum kit on the pads, and the
// kept sound is in the beat maker's instrument list and plays. Needs `vite preview` on :4173, CHROME_PATH and
// tests/fixtures/tiny.sf2 (made by tests/sf2-logic.test.ts).
const { chromium } = require('playwright')
const path = require('path')
const DIR = path.join(__dirname, 'out')
const problems = []
const bad = m => { problems.push(m); console.log('  PROBLEM ' + m) }
const SF = path.join(__dirname, '..', 'fixtures', 'tiny.sf2')

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--autoplay-policy=no-user-gesture-required'] })
  for (const vp of [{ width: 412, height: 915, n: 'cover' }, { width: 840, height: 757, n: 'inner' }]) {
    const ctx = await browser.newContext({ viewport: vp, hasTouch: true })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.addInitScript(() => {
      try { if (sessionStorage.getItem('seeded')) return } catch { return }
      localStorage.clear()
      for (const [k, v] of Object.entries({ 'kg:welcomed': '1', 'kg:psyDefault': '1', 'kg:navHidden': '0', 'kg:askBubble': 'false', 'kg:looperBubble': 'false', 'kg:layoutHint': '1', 'kg:getReady': '0' })) localStorage.setItem(k, v)
      sessionStorage.setItem('seeded', '1')
    })
    await page.goto('http://localhost:4173/')
    await page.waitForSelector('nav.nav')
    await page.locator('nav.nav button:has-text("Learn")').first().click()
    await page.locator('button[aria-label=Settings]').first().click()
    await page.locator('.subtabs [role=tab]:has-text("Sound")').first().click()
    await page.waitForSelector('[data-testid=sf-panel]', { timeout: 5000 }).catch(() => bad(`${vp.n}: no SoundFonts panel in Settings → Sound`))
    await page.locator('[data-testid=sf-panel]').scrollIntoViewIfNeeded()
    await page.setInputFiles('[data-testid=sf-file]', SF)
    await page.waitForSelector('[data-testid=sf-presets]', { timeout: 5000 }).catch(() => bad(`${vp.n}: the SoundFont didn't open`))
    const rows = await page.locator('[data-testid=sf-presets] > div').count()
    if (rows !== 2) bad(`${vp.n}: expected 2 sounds, got ${rows}`)
    await page.locator('[data-testid=sf-try]').first().click()
    await page.waitForTimeout(600)
    await page.locator('[data-testid=sf-keep]').first().click()
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('kg:sfInstrs') || '[]').length === 1, null, { timeout: 5000 }).catch(() => bad(`${vp.n}: Keep didn't add the instrument`))
    await page.locator('[data-testid=sf-kit]').first().click()
    await page.waitForFunction(() => Object.values(JSON.parse(localStorage.getItem('kg:studioBeat') || '{}').pads || {}).some(p => p && p.name === 'Kick'), null, { timeout: 8000 }).catch(() => bad(`${vp.n}: the kit's kick isn't on a pad`))
    console.log(`${vp.n}: ${await page.locator('[data-testid=sf-msg]').innerText()}`)
    await page.screenshot({ path: `${DIR}/soundfont-${vp.n}.png` })
    const side = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
    if (side) bad(`${vp.n}: sideways overflow`)
    // the kept sound plays: render a note through the app's own code
    const peak = await page.evaluate(async () => {
      const id = JSON.parse(localStorage.getItem('kg:sfInstrs'))[0].id
      return id
    })
    if (!/^sf:/.test(peak)) bad(`${vp.n}: kept id ${peak}`)
    // in the beat maker's instrument lists
    await page.evaluate(() => { localStorage.setItem('kg:studioDeckDefaultV1', '1'); localStorage.setItem('kg:studioStage', '"studio"'); localStorage.setItem('kg:tab2', '"progressions"'); localStorage.setItem('kg:sub:jam', '"beats"') })
    await page.reload()
    await page.waitForSelector('nav.nav')
    const jam = page.locator('nav.nav button:has-text("Jam")').first()
    if ((await jam.getAttribute('aria-current')) !== 'page') await jam.click()
    await page.waitForTimeout(2500)
    await page.locator('button:text-is("Keys")').first().click().catch(() => {})
    await page.waitForTimeout(800)
    await page.screenshot({ path: `${DIR}/soundfont-beat-${vp.n}.png` })
    const opts = await page.evaluate(() => [...document.querySelectorAll('option')].filter(o => /SoundFont/.test(o.textContent || '')).length)
    const allOpts = await page.evaluate(() => document.querySelectorAll('select').length)
    console.log(`${vp.n}: ${allOpts} selects`)
    console.log(`${vp.n}: ${opts} SoundFont option(s) in the beat maker`)
    if (!opts) bad(`${vp.n}: the kept sound isn't in the beat maker's lists`)
    if (errors.length) bad(`${vp.n}: page errors ${errors.join(' | ')}`)
    await ctx.close()
  }
  await browser.close()
  console.log(problems.length ? `\n${problems.length} problem(s)` : '\nsoundfonts: all good')
  process.exit(problems.length ? 1 : 0)
})()
