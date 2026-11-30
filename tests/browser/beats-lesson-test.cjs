// Making beats lessons + the floating beat maker (owner 2026-11-29: the beat maker opens as a floating window over the lesson).
// node tests/browser/beats-lesson-test.cjs [float]   (vite preview on :4173)
const { chromium } = require('playwright')
const only = process.argv.slice(2)
const want = k => !only.length || only.includes(k)
let bad = 0; const fail = m => { bad++; console.log('  PROBLEM', m) }
const SEED = { 'kg:welcomed': '1', 'kg:psyDefault': '1', 'kg:navHidden': '0', 'kg:getReady': '0', 'kg:askBubble': 'false', 'kg:looperBubble': 'false', 'kg:tipsMode': '"off"', 'kg:tab2': '"learn"' }

async function page(b, w, h, theme, extra = {}) {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true })
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message))
  await p.addInitScript(s => {
    window.__kgTest = true
    if (sessionStorage.getItem('s')) return
    localStorage.clear()
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
    sessionStorage.setItem('s', '1')
  }, { ...SEED, 'kg:theme': JSON.stringify(theme), ...extra })
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(1500)
  return p
}
async function openLesson(p, id) {
  if (!await p.locator('[data-testid=path-beats]').count()) {
    await p.locator('.subtabs [role=tab]:has-text("Explore")').first().click().catch(() => {})
    await p.waitForTimeout(300)
    await p.locator('.tool:has-text("Theory")').first().click().catch(() => {})
    await p.waitForTimeout(500)
  }
  await p.waitForSelector('[data-testid=path-beats]', { timeout: 8000 })
  const l = p.locator(`[data-testid=course-lesson-${id}]`).first()
  if (!await l.isVisible().catch(() => false)) await p.locator('[data-testid=path-beats] button:has-text("Unit")').first().click().catch(() => {})
  await l.click()
  await p.waitForSelector('[data-testid=deep-step]')
}

;(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
  if (want('float')) for (const [w, h, n, theme] of [[412, 915, 'cover', 'psy'], [840, 757, 'inner', 'day']]) {
    const p = await page(b, w, h, theme)
    try {
      await openLesson(p, 'bt1-grid')
      // the step with a beat: find the first Open in beat maker
      let found = false
      for (let i = 0; i < await p.locator('.deep-rail-step').count() && !found; i++) {
        await p.locator('.deep-rail-step').nth(i).click(); await p.waitForTimeout(150)
        const o = p.locator('[data-testid=beat-block-open]').first()
        if (await o.count()) { await o.click(); found = true }
      }
      if (!found) fail(`${n}: no Open in beat maker in bt1-grid`)
      await p.waitForSelector('[data-testid=fc-beats]', { timeout: 10000 })
      if (!await p.locator('[data-testid=deep-step]').count()) fail(`${n}: the lesson went away when the beat maker opened`)
      await p.waitForTimeout(1500)
      // the beat from the lesson is in it
      const bpm = await p.evaluate(() => JSON.parse(localStorage.getItem('kg:studioBeat') || '{}').bpm)
      if (!bpm) fail(`${n}: no beat saved`)
      const card = p.locator('.float-card:has([data-testid=fc-beats])').first()
      for (const lbl of ['Shrink to a bubble']) if (!await card.locator(`[aria-label="${lbl}"]`).count()) fail(`${n}: the floating beat maker has no "${lbl}"`)
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail(`${n}: sideways scroll`)
      await p.screenshot({ path: `tests/browser/out/beats-float-${n}.png` })
    } catch (e) { fail(`${n}: ${e.message.split('\n')[0]}`) }
    if (p.errs.length) fail(`${n}: page errors ${p.errs.slice(0, 2).join(' | ')}`)
    await p.close()
  }
  await b.close()
  console.log(bad ? `beats lesson: ${bad} problem(s)` : 'beats lesson: all good')
  process.exit(bad ? 1 : 0)
})()
