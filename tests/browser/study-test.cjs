// Study tools in Learn: review cards for a due lesson (flip, clip floats), the week plan, the skill map, and a course's
// "learn it with one teacher" playlist. Cover + inner, no sideways scroll, no errors. node tests/browser/study-test.cjs
const { chromium } = require('playwright')
let bad = 0; const fail = m => { bad++; console.log('  PROBLEM', m) }
;(async () => {
  const b = await chromium.launch()
  for (const [w, h, n, theme] of [[412, 915, 'cover', 'psy'], [840, 757, 'inner', 'night']]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true })
    const errs = []; p.on('pageerror', e => errs.push(e.message))
    await p.route(/youtube\.com|ytimg\.com/, r => r.fulfill({ status: 200, body: '' }))
    await p.addInitScript(t => {
      window.__kgTest = true
      if (sessionStorage.getItem('s')) return
      localStorage.clear()
      const day = 864e5, now = Date.now()
      const course = { 't1-grip': { steps: ['0', '1', '2'], reviews: [now - 3 * day], done: now - 4 * day }, 't1-alt1': { steps: ['0'], reviews: [] } }
      for (const [k, v] of Object.entries({ 'kg:welcomed': '1', 'kg:psyDefault': '1', 'kg:navHidden': '0', 'kg:getReady': '0', 'kg:askBubble': 'false', 'kg:looperBubble': 'false', 'kg:tipsMode': '"off"', 'kg:tab2': '"learn"', 'kg:theme': JSON.stringify(t), 'kg:course': JSON.stringify(course) })) localStorage.setItem(k, v)
      sessionStorage.setItem('s', '1')
    }, theme)
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(1500)
    await p.locator('nav button:has-text("Learn"), .rail button:has-text("Learn"), [data-tab=learn]').first().click().catch(() => {})
    await p.waitForTimeout(400)
    await p.locator('.subtabs [role=tab]:has-text("Explore")').first().click().catch(() => {})
    await p.locator('.tool:has-text("Theory")').first().click().catch(() => {})
    await p.waitForSelector('[data-testid=study-tools]', { timeout: 8000 })
    // review cards (open by default when something is due)
    const cards = p.locator('[data-testid=review-card]')
    if (!await cards.count()) fail(`${n}: no review card for the due lesson`)
    else {
      await cards.first().locator('.review-front').click(); await p.waitForTimeout(200)
      if (!await cards.first().locator('button:has-text("shows it")').count()) fail(`${n}: card didn't flip to the point + clip`)
      else { await cards.first().locator('button:has-text("shows it")').click(); await p.waitForTimeout(600); if (!await p.locator('[data-testid=watch-clip-float-body]').count()) fail(`${n}: clip didn't float`) }
    }
    // week plan and skill map
    for (const title of ['Your week', 'Your skill map']) {
      const head = p.locator('[data-testid=study-tools] .fold', { hasText: title }).first()
      await head.locator('button').first().click().catch(() => {}); await p.waitForTimeout(250)
    }
    const days = await p.locator('[data-testid=study-week] .week-day').count()
    if (days !== 7) fail(`${n}: week plan shows ${days} days`)
    if (!/Today/.test(await p.locator('[data-testid=study-week]').innerText().catch(() => ''))) fail(`${n}: no Today in the plan`)
    const units = await p.locator('[data-testid=skill-unit]').count()
    if (units < 60) fail(`${n}: skill map has only ${units} units`)
    // a course's teacher playlist
    const chip = p.locator('[data-testid=teacher-lists-bluegrass] [data-testid=teacher-chip]').first()
    if (!await chip.count()) fail(`${n}: no teacher playlist chips on bluegrass`)
    else { await chip.click(); await p.waitForTimeout(200); if ((await p.locator('[data-testid=teacher-list] li').count()) < 3) fail(`${n}: teacher playlist too short`) }
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail(`${n}: sideways scroll`)
    await p.locator('[data-testid=study-tools]').screenshot({ path: `tests/browser/out/study-${n}.png` }).catch(() => {})
    if (errs.length) fail(`${n}: page errors: ${errs.slice(0, 3).join(' | ')}`)
    console.log(`  ${n}: ${await cards.count()} cards, ${days} days, ${units} units`)
    await p.close()
  }
  await b.close()
  console.log(bad ? `${bad} problem(s)` : 'study tools: all good')
  process.exit(bad ? 1 : 0)
})()
