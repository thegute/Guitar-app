// Phone screenshots (Day Mode, 412 px wide) for the step-by-step parts of "How to use KGuitar" (guide.ts `steps`)
// and the manual PDF. Writes public/guide/<name>.jpg. Needs `vite preview` on :4173 and the fake mics from
// `python3 tests/browser/gen-voicein.py`.   node tools/make-guide-shots.cjs [name …]
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')
const ROOT = path.join(__dirname, '..')
const OUT = path.join(ROOT, 'public', 'guide')
const MICS = path.join(ROOT, 'tests', 'browser', 'out')
fs.mkdirSync(OUT, { recursive: true })
const only = process.argv.slice(2)
const VP = { width: 412, height: 915 }
const steps = on => Array.from({ length: 32 }, (_, i) => (on.includes(i) ? 0.9 : 0))
const BEAT = {
  name: 'Guide beat', bpm: 96, bars: 2, swing: 0, kit: 'acoustic', key: 'A', minor: true, drumVol: 0.9, tracks: [], part: 'A',
  rows: [{ voice: 'kick', steps: steps([0, 8, 10, 16, 24, 26]) }, { voice: 'snare', steps: steps([4, 12, 20, 28]) }, { voice: 'hat', steps: steps([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30]) }],
}
const BASE = { 'kg:welcomed': '1', 'kg:psyDefault': '1', 'kg:theme': '"day"', 'kg:getReady': '0', 'kg:tipsMode': '"off"', 'kg:askBubble': 'false', 'kg:looperBubble': 'false', 'kg:navHidden': '0' }
const DECK = { 'kg:tab2': '"progressions"', 'kg:sub:jam': '"beats"', 'kg:studioStage': '"deck"', 'kg:studioBeat': JSON.stringify(BEAT) }
const PLAY_BAND = { 'kg:tab2': '"play"', 'kg:floatCards:play': '[{"uid":"band","kind":"band"}]' }

async function shot(name, seed, act, o = {}) {
  if (only.length && !only.includes(name)) return
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', ...(o.mic ? ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${path.join(MICS, o.mic)}`] : [])] })
  const ctx = await browser.newContext({ viewport: o.vp ?? VP, deviceScaleFactor: 1.5, hasTouch: true, permissions: o.mic ? ['microphone'] : [] })
  const page = await ctx.newPage()
  await page.addInitScript(s => {
    window.__kgTest = true
    try { if (window.top !== window || sessionStorage.getItem('seeded')) return } catch { return }
    localStorage.clear()
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
    sessionStorage.setItem('seeded', '1')
  }, { ...BASE, ...seed })
  await page.goto('http://localhost:4173/')
  await page.waitForTimeout(1200)
  try { await act(page) } catch (e) { console.log(`  (${name}: ${e.message.split('\n')[0]})`) }
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 70, ...(o.clip ? { clip: await o.clip(page) } : {}) })
  console.log('  shot', name)
  await browser.close()
}
const box = async (page, sel, pad = 8, maxH = 700) => {
  const b = await page.locator(sel).first().boundingBox()
  return { x: 0, y: Math.max(0, b.y - pad), width: VP.width, height: Math.min(maxH, b.height + pad * 2) }
}
const openBand = async p => {
  await p.waitForTimeout(1500)
  if (!(await p.locator('[data-testid=fc-band]').count())) await p.locator('[data-testid=float-bubble-band]').click()
  await p.waitForSelector('[data-testid=fc-band]')
  await p.locator('.song-check button:has-text("Got it")').click({ timeout: 1500 }).catch(() => {})
}

;(async () => {
  await shot('bm-editbar', DECK, async p => { await p.waitForSelector('[data-testid=gb-editbar]') },
    { clip: p => box(p, '[data-testid=gb-editbar]', 60, 330) })
  await shot('bm-clear', DECK, async p => {
    await p.click('[data-testid=gb-clear]')
    await p.click('.gb-pad[data-voice="kick"]'); await p.click('.gb-pad[data-voice="hat"]')
    // the panel and the glowing pads together: put the panel at the top
    await p.evaluate(() => document.querySelector('[data-testid=gb-clear-panel]').scrollIntoView({ block: 'start' }))
  })
  await shot('bm-erase', DECK, async p => {
    await p.click('[data-testid=gb-erase]')
    await p.evaluate(() => document.querySelector('[data-testid=gb-erase-panel]').scrollIntoView({ block: 'start' }))
  })
  await shot('bm-tighten', DECK, async p => {
    await p.click('[data-testid=gb-rec-btn]'); await p.waitForTimeout(2500)
    await p.click('[data-testid=gb-rec-btn]')
    await p.click('[data-testid=gb-play-btn]').catch(() => {})
  }, { clip: p => box(p, '[data-testid=gb-editbar]', 60, 380) })
  await shot('bb-teach', DECK, async p => {
    await p.click('[data-testid=gb-beatbox]'); await p.waitForSelector('[data-testid=vin-teach]'); await p.waitForTimeout(2600)
  }, { mic: 'beatbox.wav', clip: p => box(p, '[data-testid=voice-in]', 6, 700) })
  await shot('bb-record', DECK, async p => {
    await p.click('[data-testid=gb-beatbox]'); await p.click('[data-testid=vin-skip-teach]').catch(() => {})
    await p.click('[data-testid=vin-rec]'); await p.waitForTimeout(4200)
  }, { mic: 'beatbox.wav', clip: p => box(p, '[data-testid=voice-in]', 6, 700) })
  await shot('bb-review', DECK, async p => {
    await p.click('[data-testid=gb-beatbox]'); await p.click('[data-testid=vin-skip-teach]').catch(() => {})
    await p.click('[data-testid=vin-rec]'); await p.waitForSelector('[data-testid=vin-review]', { timeout: 15000 })
  }, { mic: 'beatbox.wav', clip: p => box(p, '[data-testid=voice-in]', 6, 700) })
  await shot('hum-review', DECK, async p => {
    await p.click('[data-testid=gb-hum]'); await p.click('[data-testid=vin-rec]'); await p.waitForSelector('[data-testid=vin-review]', { timeout: 15000 })
    await p.locator('[data-testid=vin-note]').first().click()
  }, { mic: 'hum.wav', clip: p => box(p, '[data-testid=voice-in]', 6, 700) })
  await shot('band-card', PLAY_BAND, openBand)
  await shot('band-make', PLAY_BAND, async p => { await openBand(p); await p.click('[data-testid=band-more]'); await p.click('[data-testid=band-make]'); await p.fill('[data-testid=band-make-words]', 'slow bluesy shuffle in A') })
  await shot('band-menu', PLAY_BAND, async p => { await openBand(p); await p.click('[data-testid=band-more]') })
  await shot('band-bubble', PLAY_BAND, async p => {
    await openBand(p); await p.click('[data-testid=band-play]'); await p.waitForTimeout(3200)
    await p.locator('[data-testid=fc-band]').locator('xpath=ancestor::div[contains(@class,"float-card")]').locator('[aria-label="Shrink to a bubble"]').click()
  }, { clip: async p => { const b = await p.locator('[data-testid=float-bubble-group-band]').boundingBox(); return { x: 0, y: Math.max(0, b.y - 120), width: VP.width, height: 260 } } })
  const files = fs.readdirSync(OUT)
  console.log(files.length, 'pictures,', Math.round(files.reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0) / 1024), 'KB')
})()
