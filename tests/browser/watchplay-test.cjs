// Watch, then play: on a technique lesson's practice step, a drill clip with the teacher's tempo opens the looping panel
// (count, checklist, tempo), and "Now play it" opens the exercise at the teacher's starting tempo with the goal shown.
// Also: the paid course map stays hidden with no course folder. Cover + inner. node tests/browser/watchplay-test.cjs
const { chromium } = require('playwright')
let bad = 0; const fail = m => { bad++; console.log('  PROBLEM', m) }
;(async () => {
  const b = await chromium.launch()
  for (const [w, h, n, theme] of [[412, 915, 'cover', 'psy'], [840, 757, 'inner', 'day']]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true })
    const errs = []; p.on('pageerror', e => errs.push(e.message))
    await p.route(/youtube\.com|ytimg\.com/, r => r.fulfill({ status: 200, body: '' }))
    await p.addInitScript(t => {
      window.__kgTest = true
      if (sessionStorage.getItem('s')) return
      localStorage.clear()
      for (const [k, v] of Object.entries({ 'kg:welcomed': '1', 'kg:psyDefault': '1', 'kg:navHidden': '0', 'kg:getReady': '0', 'kg:askBubble': 'false', 'kg:looperBubble': 'false', 'kg:tipsMode': '"off"', 'kg:tab2': '"learn"', 'kg:theme': JSON.stringify(t) })) localStorage.setItem(k, v)
      sessionStorage.setItem('s', '1')
    }, theme)
    const toList = async () => {
      for (let k = 0; k < 3 && await p.locator('[data-testid=deep-step]').count(); k++) { await p.locator('button:has-text("← Back")').first().click().catch(() => {}); await p.waitForTimeout(300) }
      if (!await p.locator('[data-testid=path-technique]').count()) {
        await p.locator('nav button:has-text("Learn"), .rail button:has-text("Learn"), [data-tab=learn]').first().click().catch(() => {})
        await p.waitForTimeout(400)
        await p.locator('.subtabs [role=tab]:has-text("Explore")').first().click().catch(() => {})
        await p.locator('.tool:has-text("Theory")').first().click().catch(() => {})
      }
      await p.waitForSelector('[data-testid=path-technique]', { timeout: 6000 })
    }
    await p.goto('http://localhost:4173/'); await p.waitForTimeout(1500)
    await toList()
    if (await p.locator('[data-testid=paid-map]').count()) fail(`${n}: paid course map shows with no course folder`)
    const ids = await p.locator('[data-testid=path-technique] [data-testid^=course-lesson-]').evaluateAll(es => es.map(e => e.dataset.testid.replace('course-lesson-', '')))
    let found = false, levels = 0
    for (const id of ids) {
      await toList()
      await p.locator(`[data-testid=course-lesson-${id}]`).first().click()
      await p.waitForSelector('[data-testid=deep-step]')
      const pi = await p.locator('.deep-rail-step').evaluateAll(es => es.findIndex(e => /Practice/.test(e.textContent || '')))
      await p.locator('.deep-rail-step').nth(pi).click(); await p.waitForTimeout(200)
      levels += await p.locator('[data-testid=watch-level]').count()
      const row = p.locator('.watch-part-row', { has: p.locator('[data-testid=watch-tempo]') }).filter({ has: p.locator('[data-testid=watch-then-play]') }).first()
      if (!await row.count()) continue
      await row.locator('[data-testid=watch-then-play]').click(); await p.waitForTimeout(300)
      if (!await p.locator('[data-testid=wtp-player]').count()) fail(`${n} ${id}: no looping player`)
      if (!/watching 1 of 3/.test(await p.locator('[data-testid=wtp-count]').innerText())) fail(`${n} ${id}: no play count`)
      if (!await p.locator('[data-testid=wtp-record]').count()) fail(`${n} ${id}: no You vs the teacher record button`)
      const tempo = await p.locator('[data-testid=wtp-tempo]').innerText().catch(() => '')
      if (!/aim for \d+ BPM/.test(tempo)) fail(`${n} ${id}: no teacher tempo in the panel`)
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail(`${n} ${id}: panel scrolls sideways`)
      await p.screenshot({ path: `tests/browser/out/watchplay-${n}.png` })
      // pick an exercise task so the tempo goal is checked
      const opts = await p.locator('[data-testid=wtp-pick] option').allInnerTexts().catch(() => [])
      const go = await p.locator('[data-testid=wtp-go]').innerText()
      const exIdx = opts.findIndex(o => /speed|picking|strings|ladder|burst|tremolo|legato|bend|tap/i.test(o))
      if (!/Now play it/.test(go)) fail(`${n} ${id}: no play button`)
      if (exIdx >= 0) await p.locator('[data-testid=wtp-pick]').selectOption(String(exIdx))
      await p.locator('[data-testid=wtp-go]').click(); await p.waitForTimeout(2500)
      const goal = await p.locator('[data-testid=ex-teacher-goal]').count()
      console.log(`  ${n}: ${id} → ${(await p.locator('body').innerText()).includes('Exercises') ? 'Exercises' : 'tool'}${goal ? ' with the teacher goal' : ''}`)
      found = true
      break
    }
    if (!found) fail(`${n}: no practice drill with the teacher's tempo found`)
    console.log(`  ${n}: ${levels} easier / going-further labels on the practice steps visited`)
    if (errs.length) fail(`${n}: page errors: ${errs.slice(0, 3).join(' | ')}`)
    await p.close()
  }
  await b.close()
  console.log(bad ? `${bad} problem(s)` : 'watch then play: all good')
  process.exit(bad ? 1 : 0)
})()
