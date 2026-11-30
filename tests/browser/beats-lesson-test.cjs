// Making beats lessons + the floating beat maker (owner 2026-11-29: the beat maker opens as a floating window over the lesson).
// node tests/browser/beats-lesson-test.cjs [float] [tour] [tours [id …]]   (vite preview on :4173)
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

  // "Do it with me: Your first beat": every step done by really tapping, the guide moves on by itself, a wrong tap gets a hint
  if (want('tour')) for (const [w, h, n, theme] of [[412, 915, 'cover', 'psy'], [840, 757, 'inner', 'night']]) {
    const p = await page(b, w, h, theme)
    try {
      await openLesson(p, 'bt1-grid')
      for (let i = 0; i < await p.locator('.deep-rail-step').count(); i++) {
        await p.locator('.deep-rail-step').nth(i).click(); await p.waitForTimeout(120)
        if (await p.locator('[data-testid=tour-start-first-beat]').count()) break
      }
      await p.click('[data-testid=tour-start-first-beat] [data-testid=tour-go]')
      await p.waitForSelector('[data-testid=tour-card]'); await p.waitForSelector('[data-testid=fc-beats] [data-testid=gb-play-btn]', { timeout: 12000 })
      const say = async () => (await p.locator('[data-testid=tour-say]').innerText().catch(() => '')).slice(0, 60)
      await p.click('[data-testid=tour-next]')
      // a wrong tap first
      await p.locator('[data-testid=gb-menu-sounds]').first().click(); await p.waitForTimeout(300)
      if (!await p.locator('[data-testid=tour-hint]').count()) fail(`${n}: no hint after a wrong tap`)
      await p.locator('[data-testid=gb-menu-sounds]').first().click(); await p.waitForTimeout(200)
      for (let k = 0; k < 30; k++) {
        if (await p.locator('[data-testid=tour-finished]').count()) break
        const s = await say()
        let ring = null
        for (let k2 = 0; k2 < 12; k2++) { const a = await p.locator('[data-testid=tour-ring]').boundingBox().catch(() => null); await p.waitForTimeout(250); const b2 = await p.locator('[data-testid=tour-ring]').boundingBox().catch(() => null); if (a && b2 && Math.abs(a.y - b2.y) < 1 && Math.abs(a.x - b2.x) < 1) { ring = b2; break } }
        if (!ring) { fail(`${n}: no glowing ring at "${s}"`); await p.screenshot({ path: `tests/browser/out/tour-noring-${n}.png` }); break }
        if (await p.locator('[data-testid=tour-next]').count()) { await p.click('[data-testid=tour-next]'); continue }
        // tap the middle of the ring (what a person would do)
        await p.mouse.click(ring.x + ring.width / 2, ring.y + ring.height / 2)
        await p.waitForTimeout(/Play/.test(s) ? 1600 : 700)
        const moved = async () => { const r2 = await p.locator('[data-testid=tour-ring]').boundingBox().catch(() => null); return r2 && (Math.abs(r2.x - ring.x) > 2 || Math.abs(r2.y - ring.y) > 2) }
        if ((await say()) === s && !await p.locator('[data-testid=tour-finished]').count() && !await moved()) { await p.waitForTimeout(800); if ((await say()) === s && !await moved()) { fail(`${n}: stuck at "${s}"`); await p.screenshot({ path: `tests/browser/out/tour-stuck-${n}.png` }); break } }
      }
      if (!await p.locator('[data-testid=tour-finished]').count()) fail(`${n}: the tour didn't finish`)
      const beat = await p.evaluate(() => JSON.parse(localStorage.getItem('kg:studioBeat') || '{}'))
      const hits = v => (beat.rows || []).find(r => r.voice === v)?.steps.map((x, i) => (x > 0 ? i : -1)).filter(i => i >= 0) ?? []
      if (hits('kick').join() !== '0,8' || hits('snare').join() !== '4,12' || hits('hat').length !== 8) fail(`${n}: the beat isn't the rock beat: ${hits('kick')} / ${hits('snare')} / ${hits('hat')}`)
      if (!(await p.evaluate(() => JSON.parse(localStorage.getItem('kg:toursDone') || '{}')['first-beat']))) fail(`${n}: tour not marked done`)
      await p.screenshot({ path: `tests/browser/out/tour-done-${n}.png` })
      await p.click('[data-testid=tour-close]')
    } catch (e) { fail(`${n} tour: ${e.message.split('\n')[0]}`); await p.screenshot({ path: `tests/browser/out/tour-err-${n}.png` }) }
    if (p.errs.length) fail(`${n}: page errors ${p.errs.slice(0, 2).join(' | ')}`)
    await p.close()
  }

  // every tour, run start to finish by doing what it says (ring taps, holds, sliders, lists); tours that need the mic
  // (beatbox, hum) just open their window
  if (want('tours')) for (const [w, h, n, theme] of (process.env.SIZES === 'all' ? [[412, 915, 'cover', 'psy'], [1100, 820, 'tablet', 'day']] : process.env.SIZES === 'tablet' ? [[1100, 820, 'tablet', 'day']] : [[412, 915, 'cover', 'psy']])) {
    const p = await page(b, w, h, theme)
    await openLesson(p, 'bt1-grid')
    const ids = await p.evaluate(() => import('/src/tour/beatTours.ts').then(m => m.BEAT_TOURS.map(t => t.id)).catch(() => null))
    const list = ids ?? ['first-beat', 'loud-soft', 'tempo-key', 'edit-tools', 'record-pads', 'swing', 'time', 'pocket', 'rolls', 'bars-copy', 'scenes', 'song', 'bass-lane', 'tune-stack', 'sounds', 'mix', 'save-export', 'beatbox', 'hum']
    for (const id of list) {
      if (only.length > 1 && !only.includes(id)) continue
      try {
        await p.evaluate(id => window.__kgStartTour(id), id)
        await p.waitForSelector('[data-testid=tour-card]', { timeout: 5000 }); await p.waitForTimeout(1800)
        const say = async () => (await p.locator('[data-testid=tour-say]').innerText().catch(() => '')).slice(0, 70)
        let last = '', same = 0
        for (let k = 0; k < 40; k++) {
          if (await p.locator('[data-testid=tour-finished]').count()) break
          const s = await say()
          same = s === last ? same + 1 : 0; last = s
          if (same > 11) { fail(`${n} ${id}: stuck at "${s}"`); await p.screenshot({ path: `tests/browser/out/tours-${id}-${n}.png` }); break }
          if (await p.locator('[data-testid=tour-next]').count()) { await p.click('[data-testid=tour-next]'); await p.waitForTimeout(300); continue }
          // steps that need a real song or a guitar (YouTube grab, looping your playing): a test can only skip them
          if (/YouTube link|No guitar handy|Have your guitar ready/.test(s)) { await p.click('[data-testid=tour-skip]'); await p.waitForTimeout(400); continue }
          let ring = null
          for (let k2 = 0; k2 < 12; k2++) { const a = await p.locator('[data-testid=tour-ring]').boundingBox().catch(() => null); await p.waitForTimeout(200); const b2 = await p.locator('[data-testid=tour-ring]').boundingBox().catch(() => null); if (a && b2 && Math.abs(a.y - b2.y) < 1 && Math.abs(a.x - b2.x) < 1) { ring = b2; break } }
          if (!ring) { fail(`${n} ${id}: no ring at "${s}"`); await p.screenshot({ path: `tests/browser/out/tours-${id}-${n}.png` }); break }
          const x = ring.x + ring.width / 2, y = ring.y + ring.height / 2
          const el = await p.evaluateHandle(([x, y]) => document.elementsFromPoint(x, y).find(e => !e.closest('.tour-layer')), [x, y])
          const tag = await el.evaluate(e => e && (e.tagName + ':' + (e.getAttribute('type') || '')))
          if (/^SELECT/.test(tag)) {
            const want2 = /808/.test(s) ? '808' : /\bG\b/.test(s) ? 'G' : /Hi-hat/.test(s) ? 'hat' : /pick \*?\*?Kick|Pick \*?\*?Kick|Kick\*?\*? in/.test(s) ? 'kick' : /Snare\*?\*? in|pick \*?\*?Snare/i.test(s) ? 'snare' : /Clap/.test(s) ? 'clap' : /triplets/.test(s) ? '4/4t' : ''
            await el.evaluate((e, v) => { const vals = [...e.options].map(o => o.value); e.value = vals.includes(v) ? v : vals.find(o => o && o !== e.value); e.dispatchEvent(new Event('change', { bubbles: true })) }, want2)
          } else if (/range/.test(tag)) {
            await el.evaluate(e => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(e, String(Number(e.max) * 0.5)); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) })
          } else if (/\*\*Hold\*\*/.test(await p.locator('[data-testid=tour-say]').innerHTML().catch(() => '')) || /^\*?\*?Hold|hold the|\bHold\b/i.test(s)) {
            await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up()
          } else if (/Rec\*?\*?\. After 4 clicks|● Rec\*\*\. After/.test(s) || /After 4 clicks, tap/.test(s)) {
            await p.mouse.click(x, y); await p.waitForTimeout(3200)
            for (let q = 0; q < 6; q++) { await p.locator('.gb-pad[data-voice=kick]').first().dispatchEvent('pointerdown'); await p.waitForTimeout(300); await p.locator('.gb-pad[data-voice=snare]').first().dispatchEvent('pointerdown'); await p.waitForTimeout(300) }
          } else if (/\+\*\*|tap \*\*\+\*\*|Tap \*\*−\*\*|tap \*\*−\*\*/.test(await p.locator('[data-testid=tour-say]').innerHTML().catch(() => '')) || /Tap \+ until|tap − until/.test(s)) {
            for (let q = 0; q < 14; q++) { await p.mouse.click(x, y); await p.waitForTimeout(120) }
          } else {
            await p.mouse.click(x, y)
          }
          await p.waitForTimeout(/Play/.test(s) ? 3600 : 700)
        }
        if (!await p.locator('[data-testid=tour-finished]').count()) fail(`${n} ${id}: didn't finish`)
        else { await p.click('[data-testid=tour-close]'); console.log(`  ok ${n} ${id}`) }
        // tidy: close any tool window and dialogs, stop
        await p.locator('[data-testid=gb-tool-close]').first().click({ timeout: 800 }).catch(() => {})
        await p.locator('[data-testid=tour-stop]').first().click({ timeout: 300 }).catch(() => {})
        await p.keyboard.press('Escape').catch(() => {})
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail(`${n} ${id}: sideways scroll`)
      } catch (e) { fail(`${n} ${id}: ${e.message.split('\n')[0]}`); await p.screenshot({ path: `tests/browser/out/tours-${id}-${n}.png` }) }
    }
    if (p.errs.length) fail(`${n}: page errors ${p.errs.slice(0, 3).join(' | ')}`)
    await p.close()
  }
  await b.close()
  console.log(bad ? `beats lesson: ${bad} problem(s)` : 'beats lesson: all good')
  process.exit(bad ? 1 : 0)
})()
