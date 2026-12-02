// Comprehensive logic test suite for the One-Stop-Shop 4-Track Looper, 60 Legendary Guitarist Licks,
// Away-From-Guitar Practice Kit, Smart Harmony + Auto-Bass + Synth Layers, 22-Pedal Track FX Rack,
// 4-Level 16-Lesson Layered Guitar Looping Mastery Course, and Guided Tour Chapter 8!
import assert from 'node:assert/strict'
import { levelTake, trimDeadTailSecs } from '../src/looper/take'
import { PlayTrigger } from '../src/looper/logic'
import { TRACK_FX, TRACK_FX_PRESETS, bufferFxSig, isBufferFx } from '../src/looper/fxChain'
import { analyzeLoopAudio, buildLoopBassNotes, buildLoopInstrumentLayer, randomSoloIdea, SOLO_IDEAS, suggestedLicksForLoop } from '../src/looper/harmonyDetect'
import { synthPracticeClip, type PracticeClipKind } from '../src/looper/practiceKit'
import { LOOP_DRILLS, drillById } from '../src/looper/loopDrills'
import { LEGENDS_LICKS } from '../src/licks/legendsLicks'
import { LICKS } from '../src/licks/library'
import { parseLick } from '../src/licks/notation'
import { LOOPING_COURSE, LOOP_LEVEL_NAMES, courseLesson, lessonsOf, lessonPlace } from '../src/course'
import { CARDS } from '../src/float/bus'
import { TOUR_CHAPTERS } from '../src/tour/chapters'

let passed = 0
const ok = (cond: boolean, msg: string) => { assert.ok(cond, msg); passed++ }

// 1. Punchy loop volume & bassWarmth leveling
{
  const sr = 44100
  const quiet = new Float32Array(sr)
  for (let i = 0; i < quiet.length; i++) quiet[i] = 0.02 * Math.sin(2 * Math.PI * 110 * i / sr)
  const boosted = levelTake({ l: quiet, r: null }, sr, { bassWarmth: true })
  let sum = 0, peak = 0
  for (let i = 0; i < boosted.l.length; i++) {
    sum += boosted.l[i] * boosted.l[i]
    peak = Math.max(peak, Math.abs(boosted.l[i]))
  }
  const rms = Math.sqrt(sum / boosted.l.length)
  ok(rms > 0.2, `Expected punchy boosted RMS > 0.2, got ${rms.toFixed(3)}`)
  ok(peak <= 0.97, `Soft-knee limiter kept peak <= 0.97, got ${peak.toFixed(3)}`)
}

// 2. Dead-tail trimmer snips trailing silence after a riff
{
  const sr = 22050
  const buf = new Float32Array(sr * 3) // 1.8 s audio + 1.2 s dead space
  for (let i = 0; i < Math.round(sr * 1.8); i++) buf[i] = 0.35 * Math.sin(2 * Math.PI * 165 * i / sr)
  const trimmed = trimDeadTailSecs({ l: buf, r: null }, sr, 0.1)
  ok(trimmed >= 1.75 && trimmed <= 2.1, `Expected trimmed length ~1.9 s, got ${trimmed.toFixed(2)} s`)
}

// 3. PlayTrigger ignores brief finger-placement clicks in Normal/Firm, fires on sustained strums
{
  const trig = new PlayTrigger('firm')
  let fired = false
  for (let i = 0; i < 6; i++) if (trig.feed(0.004)) fired = true
  // Single brief finger-touch click (0.09 for 1 frame, then quiet) should NOT trigger firm mode!
  if (trig.feed(0.09)) fired = true
  if (trig.feed(0.004)) fired = true
  ok(!fired, 'Firm PlayTrigger must ignore single brief finger-placement click')
  // Sustained real strum DOES trigger
  let strumFired = false
  for (let i = 0; i < 4; i++) if (trig.feed(0.11)) strumFired = true
  ok(strumFired, 'Firm PlayTrigger must trigger on sustained real strum')
}

// 4. 22-Pedal Track FX Rack & 9 Curated Presets
{
  ok(TRACK_FX.length === 22, `Expected 22 track FX pedals, got ${TRACK_FX.length}`)
  ok(TRACK_FX_PRESETS.length === 9, `Expected 9 track FX presets, got ${TRACK_FX_PRESETS.length}`)
  const ids = new Set(TRACK_FX.map(f => f.id))
  for (const p of TRACK_FX_PRESETS) {
    for (const s of p.slots) ok(ids.has(s.id), `Preset ${p.id} references unknown pedal ${s.id}`)
  }
  ok(isBufferFx('octDown') && isBufferFx('octUp') && isBufferFx('fifth') && isBufferFx('synthPad'), 'Pitch/synth buffer FX flagged')
  ok(!isBufferFx('overdrive') && !isBufferFx('shimmer'), 'Live Web Audio FX not marked bufferFx')
  const sigLive = bufferFxSig([{ id: 'overdrive', on: true, amount: 0.7 }, { id: 'shimmer', on: true, amount: 0.6 }])
  ok(sigLive === '', 'Tweaking live pedals produces empty bufferFxSig')
  const sigBuf = bufferFxSig([{ id: 'octUp', on: true, amount: 0.5 }])
  ok(sigBuf.includes('octUp:10'), `Expected bufferFxSig to include octUp:10, got ${sigBuf}`)
}

// 5. All 70 Legendary Guitarist Must-Know Licks parse cleanly in parseLick & live in LICKS
{
  ok(LEGENDS_LICKS.length >= 60, `Expected >= 60 LEGENDS_LICKS, got ${LEGENDS_LICKS.length}`)
  const seen = new Set<string>()
  for (const l of LEGENDS_LICKS) {
    ok(!seen.has(l.id), `Duplicate lick id ${l.id}`)
    seen.add(l.id)
    ok(!!l.must, `Legendary lick ${l.id} should be marked must: true`)
    const parsed = parseLick(l.tab)
    ok(parsed.events.length >= 2, `Lick ${l.id} parsed into >= 2 events`)
    ok(LICKS.some(x => x.id === l.id), `Lick ${l.id} registered inside LICKS`)
  }
}

// 6. Away-From-Guitar Practice Kit synthesizes all 8 clip kinds cleanly
{
  const kinds: PracticeClipKind[] = ['power-riff', 'acoustic-strum', 'funk-chops', 'fingerstyle-arp', 'body-perc', 'bass-groove', 'ambient-swell', 'lead-melody']
  for (const kind of kinds) {
    const clip = synthPracticeClip({ id: `t-${kind}`, label: kind, kind, track: 0, bars: 2, bpm: 100 }, 22050)
    let peak = 0
    for (let i = 0; i < clip.l.length; i++) peak = Math.max(peak, Math.abs(clip.l[i]))
    ok(clip.l.length > 22050 && peak > 0.05, `Practice clip ${kind} generated non-silent audio (peak=${peak.toFixed(3)})`)
  }
}

// 7. Smart Harmony Analysis, Suggested Licks, AI Auto-Bass & AI Instrument Layer
{
  const clip = synthPracticeClip({ id: 'hm', label: 'Em Riff', kind: 'power-riff', track: 0, bars: 2, bpm: 100, rootMidi: 40, minor: true }, 22050)
  const info = analyzeLoopAudio(clip.l, 22050, 2, 100)
  ok(info.chords.length === 2, `Expected 2 bar chords, got ${info.chords.length}`)
  const licks = suggestedLicksForLoop(info, 10)
  ok(licks.length === 10, `Expected 10 suggested licks, got ${licks.length}`)
  const bass = buildLoopBassNotes(['Em', 'G'], 'rock', 16)
  ok(bass.length === 16 && bass.every(n => n.l > 0), `Auto-Bass produced 16 valid PNotes with .l > 0`)
  const pad = buildLoopInstrumentLayer(['Em', 'G'], 'pad', 16)
  ok(pad.length === 8 && pad.every(n => n.l === 16), `AI Pad layer produced 8 sustained PNotes`)
  ok(SOLO_IDEAS.length >= 10 && randomSoloIdea(SOLO_IDEAS[0]) !== SOLO_IDEAS[0], 'Solo Idea dice returns fresh challenge')
}

// 8. Floating Drum Kit & Synths/Strings cards registered in Float Bus
{
  ok(CARDS.some(c => c.id === 'drumkit'), 'drumkit card registered in CARDS')
  ok(CARDS.some(c => c.id === 'synthkeys'), 'synthkeys card registered in CARDS')
}

// 9. 4-Level, 16-Lesson Layered Guitar Looping Mastery Course & 16 Interactive Guided Drills
{
  ok(LOOP_LEVEL_NAMES.length === 4, '4 looping mastery levels')
  ok(LOOPING_COURSE.length === 16, `Expected 16 looping course lessons, got ${LOOPING_COURSE.length}`)
  ok(LOOP_DRILLS.length === 16, `Expected 16 interactive guided loop drills, got ${LOOP_DRILLS.length}`)
  for (const lv of [1, 2, 3, 4]) {
    ok(LOOPING_COURSE.filter(l => l.level === lv).length === 4, `Level ${lv} has 4 lessons`)
  }
  for (const lesson of LOOPING_COURSE) {
    ok(lesson.track === 'looping', `${lesson.id} tagged track='looping'`)
    ok(courseLesson(lesson.id)?.id === lesson.id, `${lesson.id} resolvable via courseLesson()`)
    ok(lessonsOf(lesson).length === 16, `lessonsOf(${lesson.id}) returns full 16-lesson looping course`)
    ok(lessonPlace(lesson).startsWith('Layered Looping Mastery'), `lessonPlace(${lesson.id}) formats cleanly`)
    ok(!!lesson.loopPractice?.drillId && !!drillById(lesson.loopPractice.drillId), `${lesson.id} linked to valid guided drill`)
    const drill = drillById(lesson.loopPractice!.drillId)!
    ok(drill.steps.some(s => !!s.clip), `Drill ${drill.id} supports Away-From-Guitar Practice Kit clip`)
  }
}

// 10. Sulafat Guided Tour Chapter 8
{
  const ch8 = TOUR_CHAPTERS.find(c => c.id === 'looper-pro')
  ok(!!ch8 && ch8.steps.length === 5, `Guided Tour Chapter 8 exists with 5 spotlight steps`)
}

console.log(`looper-pro-course: ${passed} checks passed`)
