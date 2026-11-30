// Course video notes, run on the Mac with nothing installed (macOS's own JavaScript for Automation + curl).
// The same job as run.mjs: Gemini watches each course video (jobs.json) and writes notes against its lesson.
// Resumable: notes already in notes.json are skipped. The key never leaves gemini-key.txt except in the request header.
//   cd ~/Documents/KGuitar/tools/video-notes && caffeinate -i osascript -l JavaScript run-mac.js ~/Documents/KGuitar
// Options after the folder: --model gemini-3.1-flash-lite-preview  --only c5-  --retry-failed  --max-dollars 4.50  --delay 8
// Creator mode: --videos <file> (one video per line: a YouTube link or id, optionally a tab and its title) matches each
// video against the whole course instead, saving video-notes/match-<file name>.json.
// Paid-course mode: --paid <paid-jobs.json> (made by make-paid-jobs.py from his course maps; lives only on his Mac). Each video
// is read from his Google Drive folder KGuitar-Courses (Google Drive for Desktop; --root <folder> to point elsewhere), uploaded
// to Gemini's Files API for this one question, then deleted from Google straight away. Notes: video-notes/paid-courses.json.
ObjC.import('Foundation')
const app = Application.currentApplication()
app.includeStandardAdditions = true

const readText = p => { const s = $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null); return s.isNil() ? null : s.js }
const writeText = (p, t) => $(t).writeToFileAtomicallyEncodingError(p, true, $.NSUTF8StringEncoding, null)
const exists = p => $.NSFileManager.defaultManager.fileExistsAtPath(p)
const q = s => `'${String(s).replace(/'/g, `'\\''`)}'`
const sh = cmd => app.doShellScript(cmd)

function run(argv) {
  const folder = (argv.find(a => !a.startsWith('--')) || '.').replace(/^~/, $.NSHomeDirectory().js)
  const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d }
  // each model has its own free allowance (about 20 videos a day): when one is used up, the next one carries on
  const MODELS = argv.includes('--grids') ? [...new Set([opt('--model', 'gemini-3-pro-preview'), 'gemini-3-pro-preview', 'gemini-2.5-pro', 'gemini-3-flash-preview'])] : [...new Set([opt('--model', 'gemini-3-flash-preview'), 'gemini-3-flash-preview', 'gemini-3.1-flash-lite-preview', 'gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite'])]
  const only = opt('--only', '')
  const retryFailed = argv.includes('--retry-failed')
  const maxDollars = Math.max(0, Number(opt('--max-dollars', '0')) || 0)
  const waitSec = Math.max(1, Number(opt('--delay', '8')) || 8)
  const here = $.NSFileManager.defaultManager.currentDirectoryPath.js

  const keyFile = `${folder}/gemini-key.txt`
  if (!exists(keyFile)) return `No gemini-key.txt in ${folder}. Put your Gemini key in it (one line) and run again.`
  const out = `${folder}/video-notes`
  sh(`mkdir -p ${q(out)}`)
  const videosArg = opt('--videos', '')
  const videosFile = videosArg ? videosArg.replace(/^~/, $.NSHomeDirectory().js) : ''
  const base = videosFile ? videosFile.split('/').pop().replace(/\.[a-z]+$/i, '') : ''
  // --review: each line is a candidate video for a course lesson (id, title, seconds, lesson id, lesson title). Gemini judges
  // the teaching and writes down every drill with its times and the tab shown on screen, so Claude can pick the best videos
  // and build the lesson's practice from them.
  const review = argv.includes('--review') || argv.includes('--beats')
  // --beats: the review is for the Making beats course (owner 2026-11-29): drum grooves instead of guitar tabs, with where each
  // groove is shown or played so --grids can write it out exactly.
  const beatsMode = argv.includes('--beats')
  // --grids <review-beats file>: for every groove a --beats review found, Gemini's strongest model writes the groove as a
  // 16-step grid from just that clip, --tries times (default 3), so Claude keeps only the hits the tries agree on.
  const gridsArg = opt('--grids', '')
  const gridsFile = gridsArg ? gridsArg.replace(/^~/, $.NSHomeDirectory().js) : ''
  const tries = Math.max(1, Math.min(5, Number(opt('--tries', '3')) || 3))
  const paidArg = opt('--paid', '')
  const paidFile = paidArg ? paidArg.replace(/^~/, $.NSHomeDirectory().js) : ''
  const notesFile = gridsFile ? `${out}/grids-${gridsFile.split('/').pop().replace(/^review-/, '').replace(/\.[a-z]+$/i, '')}.json` : paidFile ? `${out}/paid-courses.json` : videosFile ? `${out}/${review ? 'review' : 'match'}-${base}.json` : `${out}/notes.json`, logFile = `${out}/log.txt`, tmp = `${out}/.tmp`
  sh(`mkdir -p ${q(tmp)}`)
  const log = m => { const line = `${new Date().toISOString()} ${m}`; console.log(line); sh(`printf '%s\\n' ${q(line)} >> ${q(logFile)}`) }
  const reviewPrompt = (lessonTitle, course) => `You are helping a guitar teacher build a lesson called "${lessonTitle}" for a ${course || 'guitar technique'} course for one student: a late-beginner / early-intermediate guitarist (open chords, barre chords, minor pentatonic) who wants to get really good. The lesson will be built AROUND the best YouTube videos on the topic, using the drills the videos teach. Watch this video and judge it as a candidate.

Answer with ONE JSON object only, no other text:
{
 "videoTitle": "...", "teacher": "channel or person", "lengthSec": 0,
 "fit": 1-5 (how well it teaches exactly this lesson's topic),
 "teaching": 1-5 (clarity: explains WHY and HOW, shows the hands up close, slow demonstrations),
 "practice": 1-5 (gives concrete drills the student can practise, with tempos or steps),
 "level": "beginner" | "intermediate" | "advanced",
 "tabOnScreen": true/false,
 "summary": "2-3 sentences: what it teaches and how",
 "keyPoints": ["the technique points it stresses (hand position, motion, timing...)"],
 "mistakes": ["common mistakes it warns about"],
 "drills": [
  { "name": "short name", "from": "m:ss", "to": "m:ss", "what": "what to play and how to practise it (steps, tempo, repeats)",
    "tempo": "start/target BPM or speed advice if given, else null",
    "tab": "the exercise as ASCII guitar tab (6 lines e|B|G|D|A|E, standard tuning unless the video says otherwise) ONLY if a tab or the exact notes are clearly shown or played slowly enough to be sure; otherwise null",
    "tabSure": 1-5 }
 ],
 "bestPart": { "from": "m:ss", "to": "m:ss", "why": "the part a student should watch if they watch only one part" },
 "skip": "parts that are off-topic (ads, gear talk, intros) as m:ss-m:ss ranges, or null",
 "verdict": "one sentence: use it as the main video, a second video, only for one part, or skip it, and why"
}
Rules: every time must be a real time in this video. Never guess a tab: when you can't read or hear the exact notes, set "tab" to null. Copy tabs exactly as shown on screen.`
  const beatsPrompt = (lessonTitle) => `You are helping build a beat-making (drum programming) course inside a guitarist's practice app. The app has a 16-step drum grid (16 steps per 4/4 bar, counted 1 e & a 2 e & a 3 e & a 4 e & a), pads, per-hit loudness (accent / normal / soft), swing (straight to full triplet), hi-hat rolls (2–4 hits in one step), the chance a hit plays, parts A–D chained into a song, fills, bass and chord lanes, Clear / Erase / Undo, Count-in, and a beatbox input (Boom = kick, Ka = snare, Tss = hi-hat). This video is a candidate for the lesson "${lessonTitle}". The student is a guitarist and a beginner at beat making.

Answer with ONE JSON object only, no other text:
{
 "videoTitle": "...", "teacher": "channel or person", "lengthSec": 0,
 "fit": 1-5 (how well it teaches this lesson's topic), "teaching": 1-5 (clear WHY and HOW, slow demonstrations), "practice": 1-5 (things the student can do right after),
 "level": "beginner" | "intermediate" | "advanced",
 "daw": "the software shown (FL Studio, Ableton, drum kit, none …)", "dawFree": 1-5 (5 = the ideas work in any beat maker, 1 = only button presses in one program),
 "summary": "2-3 sentences: what it teaches and how",
 "keyPoints": ["the 3-6 most important ideas, each one short sentence in plain words"],
 "mistakes": ["mistakes it warns about"],
 "parts": [ { "from": "m:ss", "to": "m:ss", "what": "what this part teaches, one short sentence" } ],
 "grooves": [ { "from": "m:ss", "to": "m:ss", "name": "short name, e.g. 'basic boom bap'", "source": "screen" (a step grid / piano roll / drum chart is clearly visible) | "played" (a drummer plays it slowly and clearly) | "heard" (only heard in a mix), "bpm": number or null, "swing": "straight" | "light" | "medium" | "triplet" | null, "style": "rock, house, trap …" } ],
 "beforeAfter": [ { "before": "m:ss", "after": "m:ss", "what": "what changes, e.g. 'flat hats vs varied velocity'" } ],
 "tools": ["which app tools the tips use, from: velocity, ghost notes, swing, rolls, chance, open/closed hat, choke, parts, fills, song form, layering, tuning, bass lane, mix, effects, beatbox, sampling"],
 "challenge": "one short 'try this' task the student can do in the app after watching, or null",
 "bestPart": { "from": "m:ss", "to": "m:ss", "why": "the part to watch if only one" },
 "skip": "off-topic parts as m:ss-m:ss ranges, or null",
 "verdict": "one sentence: main video, second video, one part only, or skip, and why"
}
Rules: every time must be a real time in this video. List a groove only when it is shown or played clearly enough to write out; do not write the grid here.`
  const gridPrompt = g => `Watch only this clip. It shows or plays a drum groove ("${g.name || 'groove'}"${g.style ? `, ${g.style}` : ''}). Write it out exactly as a 16-step grid per 4/4 bar (steps counted 1 e & a 2 e & a 3 e & a 4 e & a).

Answer with ONE JSON object only:
{
 "source": "screen" | "played" | "heard",
 "bpm": number or null, "swing": "straight" | "light" | "medium" | "triplet",
 "bars": 1 or 2,
 "rows": { "kick": "16 or 32 characters", "snare": "...", "hat": "...", "open": "...", "clap": "...", "rim": "...", "ride": "...", "crash": "...", "tom1": "...", "tom2": "...", "tom3": "...", "shaker": "...", "perc": "..." },
 "hits": [ { "t": "m:ss.s", "drum": "kick" | "snare" | "clap" } ],
 "sure": 1-5,
 "notes": "anything unclear"
}
Grid characters: "." rest, "x" normal hit, "X" accent, "o" soft or ghost, "2"/"3" a roll of that many hits inside one step. Leave out rows that are empty. In "hits" list the exact time in the video of every kick and snare/clap in the first bar you wrote (used to check the grid against the sound). Rules: write only what you can clearly see or hear; if a row is unclear set sure lower and say so in notes. Never copy a famous record's beat from memory: write what this clip shows.`
  const pack = JSON.parse(readText(`${here}/jobs.json`))
  let jobs = pack.jobs
  // paid courses: find the KGuitar-Courses folder in Google Drive, then each course's own folder in it
  let root = ''
  if (paidFile) {
    const p = readText(paidFile)
    if (!p) return `Couldn't read ${paidFile}.`
    const paid = JSON.parse(p)
    const home = $.NSHomeDirectory().js
    root = (opt('--root', '') || '').replace(/^~/, home)
    if (!root) {
      try { root = sh(`ls -d ${q(home + '/Library/CloudStorage')}/GoogleDrive-*/*/KGuitar-Courses 2>/dev/null | head -1`).trim() } catch (e) { root = '' }
    }
    if (!root) {
      try { root = sh(`find ${q(home + '/Library/CloudStorage')} -maxdepth 4 -type d -name KGuitar-Courses 2>/dev/null | head -1`).trim() } catch (e) { root = '' }
    }
    if (!root || !exists(root)) return 'No courses folder: couldn\'t find the KGuitar-Courses folder in Google Drive. Is Google Drive for Desktop running and signed in? (If the Mac asked whether Terminal may open Google Drive files, click Allow.)'
    let dirs = []
    try { dirs = sh(`ls -1 ${q(root)}`).split(/\r?\n|\r/).filter(Boolean) } catch (e) { dirs = [] }
    const missing = new Set()
    jobs = paid.jobs.map(j => {
      const dir = dirs.find(d => d.toLowerCase().indexOf(j.folderKey.toLowerCase()) >= 0)
      if (!dir) { missing.add(j.course); return null }
      return Object.assign({}, j, { where: 'paid', dir: `${root}/${dir}`, prompt: paid.prompt.replace('{COURSE}', j.course).replace('{INSTRUCTOR}', j.instructor).replace('{CHAPTER}', j.chapter || '').replace('{TITLE}', j.title) })
    }).filter(Boolean)
    if (missing.size) console.log(`No folder found in ${root} for: ${[...missing].join(', ')}`)
  }
  if (videosFile) {
    const text = readText(videosFile)
    if (!text) return `Couldn't read ${videosFile}.`
    jobs = text.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const [first, ...rest] = l.split('\t')
      const m = /(?:v=|youtu\.be\/|shorts\/|^)([A-Za-z0-9_-]{11})(?:[^A-Za-z0-9_-]|$)/.exec(first)
      const secs = Number(rest[1]) || 0
      if (!m) return null
      const one = review
        ? { key: `review|${rest[2] || base}|${m[1]}`, id: m[1], title: rest[0] || m[1], secs, lessonId: rest[2] || base, where: 'review', prompt: beatsMode ? beatsPrompt(rest[3] || rest[2] || '') : reviewPrompt(rest[3] || rest[2] || '', rest[4] || '') }
        : { key: `match|${m[1]}`, id: m[1], title: rest[0] || m[1], secs, lessonId: base, where: 'creator', prompt: pack.matchPrompt }
      // longer than 50 minutes: watched in 40-minute parts (times in the answers stay times in the whole video)
      if (secs <= 3000) return [one]
      const parts = []
      for (let from = 0, k = 1; from < secs; from += 2400, k++) {
        const to = Math.min(secs, from + 2400)
        const mm = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
        parts.push(Object.assign({}, one, { key: `match|${m[1]}|${k}`, secs: to - from, from, to, prompt: one.prompt + `\n\nWatch only the part from ${mm(from)} to ${mm(to)} of this long video (part ${k}). Give every time as a time in the whole video.` }))
      }
      return parts
    }).filter(Boolean).reduce((a, b) => a.concat(b), [])
  }
  if (gridsFile) {
    const rv = JSON.parse(readText(gridsFile) || '{"notes":{}}')
    const secsOf = t => { const p = String(t || '').split(':').map(Number); return p.some(isNaN) ? null : p.reduce((a, b) => a * 60 + b, 0) }
    jobs = []
    for (const r of Object.values(rv.notes || {})) {
      const n = r.note
      if (!n || !Array.isArray(n.grooves) || (n.fit || 0) < 3) continue
      n.grooves.filter(g => g.source !== 'heard').slice(0, 3).forEach(g => {
        const from = secsOf(g.from), to = secsOf(g.to)
        if (from === null || to === null || to <= from) return
        const a = Math.max(0, Math.floor(from) - 2), b = Math.min(Math.ceil(to) + 2, a + 90)
        for (let t = 1; t <= tries; t++) jobs.push({ key: `grid|${r.id}|${a}|${t}`, id: r.id, title: `${r.title} · ${g.name || 'groove'} (try ${t})`, secs: b - a, from: a, to: b, lessonId: r.lessonId, where: 'grid', groove: g, prompt: gridPrompt(g) })
      })
    }
  }
  const state = exists(notesFile) ? JSON.parse(readText(notesFile)) : { notes: {}, failed: {} }
  const save = () => writeText(notesFile, JSON.stringify(state, null, 1))

  // the answer is one object, or sometimes a list of them (one per topic): a list is merged into one note
  const merge = list => {
    const objs = list.filter(o => o && typeof o === 'object')
    if (!objs.length) return null
    const out = Object.assign({}, objs[0])
    for (const k of ['matches', 'parts']) if (objs.some(o => Array.isArray(o[k]))) out[k] = objs.reduce((a, o) => a.concat(o[k] || []), [])
    const nc = objs.map(o => o.notCourse).filter(Boolean)
    if (nc.length > 1) out.notCourse = nc.join(' ')
    return out
  }
  const tryJSON = t => { try { const v = JSON.parse(t); return Array.isArray(v) ? merge(v) : v } catch (e) { return null } }
  const parse = text => {
    const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
    const whole = tryJSON(t)
    if (whole) return whole
    const a = t.indexOf('{'), b = t.lastIndexOf('}')
    if (a < 0 || b <= a) return null
    return tryJSON(t.slice(a, b + 1)) || tryJSON(`[${t.slice(a, b + 1)}]`)
  }

  // keep thinking light so paid runs don't burn extra output tokens (falls back cleanly if a model refuses thinkingConfig)
  const noThink = {}
  const thinkingFor = model => {
    if (noThink[model]) return {}
    if (/gemini-2\.5-flash/.test(model)) return { thinkingConfig: { thinkingBudget: 0 } }
    if (/gemini-[3-9]|-latest$/.test(model)) return { thinkingConfig: { thinkingLevel: 'low' } }
    return {}
  }
  // rough paid-tier rates ($ per 1M input / output+thinking tokens) for progress logging and --max-dollars safety brake
  const rateFor = model => {
    if (/-pro/i.test(model)) return [2.00, 12.00]
    if (/2\.5-flash-lite/i.test(model)) return [0.10, 0.40]
    if (/3\.1-flash-lite/i.test(model)) return [0.25, 1.50]
    if (/3\.5-flash-lite/i.test(model)) return [0.30, 1.50]
    if (/2\.5-flash/i.test(model)) return [0.30, 2.50]
    if (/3\.6-flash|3\.8-flash/i.test(model)) return [0.75, 3.75]
    return [0.50, 3.00]
  }
  const estCost = (model, u) => {
    if (!u) return 0
    const [inR, outR] = rateFor(model)
    const inp = u.promptTokenCount || 0
    const out = (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)
    return (inp * inR + out * outR) / 1e6
  }

  // ---- paid-course videos: upload to Gemini's Files API (resumable), wait until it's ready, delete when the job is done
  const keyHdr = `-H "x-goog-api-key: $(tr -d ' \\n\\r' < ${q(keyFile)})"`
  const API = 'https://generativelanguage.googleapis.com'
  const MIME = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mpg: 'video/mpeg', mpeg: 'video/mpeg', avi: 'video/x-msvideo', wmv: 'video/x-ms-wmv', flv: 'video/x-flv', '3gp': 'video/3gpp' }
  const findVideo = job => {
    const p = `${job.dir}/${job.video}`
    if (exists(p)) return p
    // the folder inside the course may be named a little differently: look for the file by name
    const name = job.video.split('/').pop()
    try { const f = sh(`find ${q(job.dir)} -type f -name ${q(name)} 2>/dev/null | head -1`).trim(); if (f) return f } catch (e) { /* none */ }
    // a second copy of the course elsewhere in his Drive (e.g. "Guitar Courses / Roy Ziv Guitar Speed Builder "): any folder up to
    // two levels below My Drive whose name has the course's key, checked once per course
    // file names can differ a little in a copy (e.g. "Lesson.mp4.mp4" after a download): also try the name with anything after it
    const stem = name.replace(/\.[^.]+$/, '')
    for (const d of [job.dir, ...otherDirs(job)]) {
      if (d !== job.dir && exists(`${d}/${job.video}`)) return `${d}/${job.video}`
      for (const pat of [name, `${stem}*.mp4`, `${stem}*.mov`, `${stem}*.m4v`]) {
        try { const f = sh(`find ${q(d)} -type f -name ${q(pat)} 2>/dev/null | head -1`).trim(); if (f) return f } catch (e) { /* none */ }
      }
    }
    // last try: compare tidied names (curly vs straight apostrophes, &#39;, double spaces, [brackets], repeated .mp4)
    const norm = s => String(s).split('/').pop().toLowerCase().replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/[\u2018\u2019`\u00b4]/g, "'").replace(/(\.(mp4|mov|m4v))+$/i, '').replace(/\s+/g, ' ').trim()
    const want = norm(name)
    for (const d of [job.dir, ...otherDirs(job)]) {
      try {
        const all = sh(`find ${q(d)} -type f \\( -iname '*.mp4' -o -iname '*.mov' -o -iname '*.m4v' \\) 2>/dev/null`).split(/[\r\n]+/).filter(Boolean)  // do shell script hands back \r line ends
        const f = all.find(x => norm(x) === want)
        if (f) return f
      } catch (e) { /* none */ }
    }
    return ''
  }
  const altDirs = {}
  const otherDirs = job => {
    if (altDirs[job.folderKey]) return altDirs[job.folderKey]
    const drive = root.replace(/\/[^/]*$/, '')
    let ds = []
    try { ds = sh(`find ${q(drive)} -maxdepth 2 -type d -iname ${q('*' + job.folderKey + '*')} 2>/dev/null`).split(/\r?\n|\r/).filter(d => d && d !== job.dir) } catch (e) { ds = [] }
    return (altDirs[job.folderKey] = ds)
  }
  const upload = job => {
    const path = findVideo(job)
    if (!path) return { status: -1, error: `video file not found: ${job.video}` }
    const ext = (path.split('.').pop() || '').toLowerCase()
    const mime = MIME[ext]
    if (!mime) return { status: -1, error: `not a video Gemini reads: ${ext}` }
    let size = 0
    try { size = Number(sh(`stat -f%z ${q(path)}`).trim()) } catch (e) { size = 0 }
    if (!size) return { status: -1, error: `couldn't read the size of ${path}` }
    writeText(`${tmp}/meta.json`, JSON.stringify({ file: { display_name: `kg-${job.lessonId}` } }))
    const t0 = Date.now()
    let code
    try {
      code = sh(`curl -s --max-time 120 -D ${q(tmp + '/hdr.txt')} -o ${q(tmp + '/start.json')} -w '%{http_code}' ${keyHdr} -H 'X-Goog-Upload-Protocol: resumable' -H 'X-Goog-Upload-Command: start' -H 'X-Goog-Upload-Header-Content-Length: ${size}' -H 'X-Goog-Upload-Header-Content-Type: ${mime}' -H 'Content-Type: application/json' --data @${q(tmp + '/meta.json')} ${q(API + '/upload/v1beta/files')}`)
    } catch (e) { return { status: 0, error: String(e), fast: Date.now() - t0 < 20000 } }
    if (Number(code) !== 200) return { status: Number(code), error: (readText(`${tmp}/start.json`) || '').slice(0, 4000) }
    const m = /x-goog-upload-url:\s*(\S+)/i.exec(readText(`${tmp}/hdr.txt`) || '')
    if (!m) return { status: -1, error: 'Google gave no upload address' }
    log(`  uploading ${(size / 1048576).toFixed(0)} MB from Google Drive...`)
    try {
      code = sh(`curl -s --max-time 5400 -o ${q(tmp + '/up.json')} -w '%{http_code}' -g -X POST -H 'Content-Length: ${size}' -H 'X-Goog-Upload-Offset: 0' -H 'X-Goog-Upload-Command: upload, finalize' -T ${q(path)} ${q(m[1])}`)
    } catch (e) { return { status: 0, error: String(e) } }
    let f = {}
    try { f = (JSON.parse(readText(`${tmp}/up.json`) || '{}').file) || {} } catch (e) { f = {} }
    if (Number(code) !== 200 || !f.name) return { status: Number(code) || -1, error: (readText(`${tmp}/up.json`) || '').slice(0, 4000) }
    job.fileName = f.name; job.fileUri = f.uri; job.mime = mime
    // Google prepares the video before it can be watched
    for (let i = 0; i < 120 && f.state !== 'ACTIVE'; i++) {
      if (f.state === 'FAILED') return { status: -1, error: 'Google could not read this video file' }
      delay(10)
      try { sh(`curl -s --max-time 60 -o ${q(tmp + '/state.json')} ${keyHdr} ${q(API + '/v1beta/' + f.name)}`); f = JSON.parse(readText(`${tmp}/state.json`) || '{}') } catch (e) { /* try again */ }
    }
    if (f.state !== 'ACTIVE') return { status: -1, error: 'Google took too long to prepare the video' }
    const d = f.videoMetadata && /([\d.]+)s/.exec(f.videoMetadata.videoDuration || '')
    job.secs = d ? Math.round(Number(d[1])) : (job.secs || 0)
    return { status: 200 }
  }
  const drop = job => {
    if (!job.fileName) return
    try { sh(`curl -s --max-time 60 -X DELETE -o /dev/null ${keyHdr} ${q(API + '/v1beta/' + job.fileName)}`) } catch (e) { /* it expires by itself after 48 hours */ }
    delete job.fileName; delete job.fileUri
  }

  const watch = (job, model) => {
    if (job.where === 'paid' && !job.fileUri) { const u = upload(job); if (u.status !== 200) return u }
    const video = job.where === 'paid' ? { file_data: { mime_type: job.mime, file_uri: job.fileUri } } : { file_data: { file_uri: `https://www.youtube.com/watch?v=${job.id}` } }
    const body = {
      // low resolution (and fewer frames for long ones) keeps every video ~3x cheaper and inside free limits
      contents: [{ role: 'user', parts: [Object.assign(video, (job.secs > 1500 || job.from !== undefined) ? { video_metadata: Object.assign(job.secs > 1500 ? { fps: job.secs > 3000 ? 0.25 : 0.5 } : {}, job.from !== undefined ? { start_offset: `${job.from}s`, end_offset: `${job.to}s` } : {}) } : {}), { text: job.prompt }] }],
      // grids: a sharper picture to read the step grid on screen, a little randomness so the tries are independent, full thinking
      generationConfig: job.where === 'grid'
        ? { maxOutputTokens: 12000, responseMimeType: 'application/json', temperature: 0.6, mediaResolution: 'MEDIA_RESOLUTION_MEDIUM' }
        : Object.assign({ maxOutputTokens: (videosFile || paidFile) ? 24000 : 8000, responseMimeType: 'application/json', temperature: 0.2, mediaResolution: 'MEDIA_RESOLUTION_LOW' }, thinkingFor(model)),
    }
    writeText(`${tmp}/body.json`, JSON.stringify(body))
    let code = '0'
    const t0 = Date.now()
    try {
      code = sh(`curl -s --max-time 360 -o ${q(tmp + '/resp.json')} -w '%{http_code}' -H 'content-type: application/json' -H "x-goog-api-key: $(tr -d ' \\n\\r' < ${q(keyFile)})" --data @${q(tmp + '/body.json')} ${q(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`)}`)
    } catch (e) { return { status: 0, error: String(e), fast: Date.now() - t0 < 20000 } }
    const status = Number(code)
    const raw = readText(`${tmp}/resp.json`) || ''
    let data = {}
    try { data = JSON.parse(raw) } catch (e) { /* not JSON */ }
    // keep up to 4000 chars so Google's quotaId (e.g. PerDay) and spend-cap details aren't cut off
    if (status !== 200) return { status, error: raw.slice(0, 4000) }
    const c = data.candidates && data.candidates[0]
    const text = c && c.content && c.content.parts ? c.content.parts.filter(p => !p.thought).map(p => p.text || '').join('') : ''
    return { status, text, usage: data.usageMetadata }
  }

  // answers kept as text are read again with the better reader first; only ones still unreadable are watched again
  let fixed = 0
  for (const k of Object.keys(state.notes)) { const r = state.notes[k]; if (!r.note && r.raw) { const n = parse(r.raw); if (n) { r.note = n; delete r.raw; fixed++ } } }
  if (fixed) { save(); log(`read ${fixed} earlier answer(s) again`) }
  // videos that failed only because the Mac was offline (status 0) or hit an earlier 402/spend-cap stop are tried again
  let cleared = 0
  for (const k of Object.keys(state.failed)) if (/^(?:0|402) |spend cap|payment required/i.test(state.failed[k])) { delete state.failed[k]; cleared++ }
  if (cleared) { save(); log(`${cleared} video(s) cleared from earlier offline/billing stops: trying them again`) }
  // when --max-dollars is set, track estimated paid spend for the whole calendar month across all queue items & restarts
  const monthKey = new Date().toISOString().slice(0, 7)
  const spendFile = `${out}/spend-${monthKey}.json`
  const spend = (maxDollars > 0 && exists(spendFile)) ? JSON.parse(readText(spendFile)) : { month: monthKey, dollars: 0, videos: 0 }
  const saveSpend = () => { if (maxDollars > 0) writeText(spendFile, JSON.stringify(spend, null, 1)) }
  const todo = jobs.filter(j => (!only || String(j.lessonId).indexOf(only) === 0) && !(state.notes[j.key] && state.notes[j.key].note) && (retryFailed || !state.failed[j.key]))
  log(`${todo.length} videos to watch (${Object.keys(state.notes).length} done already, ${jobs.length} in the course)${maxDollars > 0 ? ` [monthly safety brake: $${spend.dollars.toFixed(2)} / $${maxDollars.toFixed(2)}]` : ''}`)
  let mi = 0, limitHits = 0, netWaits = 0, runCost = 0
  for (const job of todo) {
    if (maxDollars > 0 && spend.dollars >= maxDollars) {
      log(`STOPPED: reached local --max-dollars monthly safety limit ($${spend.dollars.toFixed(2)} / $${maxDollars.toFixed(2)}).`)
      save(); return 'Stopped at the billing limit.'
    }
    let retried = false
    for (;;) {
      const model = MODELS[mi]
      log(`watching ${job.id} for ${job.lessonId} (${job.where}) with ${model}: ${job.title}`)
      const r = watch(job, model)
      if (r.status === 200) {
        netWaits = 0
        const note = parse(r.text)
        const cost = estCost(model, r.usage)
        runCost += cost
        if (maxDollars > 0) { spend.dollars += cost; spend.videos++; saveSpend() }
        const rec = Object.assign({}, job, { prompt: undefined, note, model, tokens: r.usage ? r.usage.promptTokenCount : null, at: new Date().toISOString() })
        if (!note) rec.raw = r.text.slice(0, 8000)
        state.notes[job.key] = rec
        delete state.failed[job.key]; save(); limitHits = 0
        const tokInfo = r.usage ? `, ${r.usage.promptTokenCount} tokens (est. $${cost.toFixed(3)}, ${maxDollars > 0 ? `month ~$${spend.dollars.toFixed(2)}/$${maxDollars.toFixed(2)}` : `run ~$${runCost.toFixed(2)}`})` : ''
        log(`  done${note ? (gridsFile ? `: grid sure ${note.sure}/5 (${note.source})` : paidFile ? `: ${(note.matches || []).length} matches, ${(note.drills || []).length} drills` : review ? `: fit ${note.fit}/5, teaching ${note.teaching}/5, ${(note.drills || []).length} drills` : videosFile ? `: ${(note.matches || []).length} matches` : `: fit ${note.fit}/5, ${(note.parts || []).length} parts`) : ' (answer was not JSON, kept as text)'}${tokInfo}`)
        delay(waitSec)
        break
      }
      const err = r.error || ''
      // paid-tier Prepay balance empty (HTTP 402) or AI Studio monthly spend cap reached: stop immediately without marking failed
      if (r.status === 402 || /spend cap|monthly spend|payment required|credit balance|billing.*paused|service has been paused/i.test(err)) {
        log(`STOPPED: billing limit or prepaid balance reached (HTTP ${r.status}). No videos marked failed; add credits or raise the cap to continue.`)
        drop(job); save(); return 'Stopped at the billing limit.'
      }
      // if a model doesn't accept thinkingConfig, remember it and retry right away without it
      if (r.status === 400 && /thinking/i.test(err) && !noThink[model]) {
        noThink[model] = true
        log(`  ${model} didn't accept thinking setting: retrying without it`)
        continue
      }
      if ((r.status === 429 && /PerDay|per day|GenerateRequestsPerDay/i.test(err)) || ((r.status === 503 || /high demand|UNAVAILABLE/i.test(err)) && retried)) {
        if (mi < MODELS.length - 1) { log(`  ${model} is ${r.status === 429 ? 'used up for today' : 'busy'}: switching to ${MODELS[mi + 1]}`); mi++; retried = false; limitHits = 0; continue }
        log('STOPPED: every model\'s free allowance is used up for today. Run the same command again tomorrow; it carries on.')
        drop(job); save(); return 'Stopped at the free limit.'
      }
      if (r.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(err)) {
        if (limitHits++ < 2) { log('  rate limit hit: waiting 70 s and trying again'); delay(70); continue }
        if (mi < MODELS.length - 1) { log(`  ${model} hit quota: switching to ${MODELS[mi + 1]}`); mi++; retried = false; limitHits = 0; continue }
        log('STOPPED: Google\'s free limit is used up for now (about 8 hours of YouTube video a day). Run the same command again later or tomorrow; it carries on.')
        drop(job); save(); return 'Stopped at the free limit.'
      }
      if (r.status === 404 && mi < MODELS.length - 1) { log(`  no model ${model}: trying ${MODELS[mi + 1]}`); mi++; continue }
      if ((r.status === 400 || r.status === 403) && /API key|API_KEY/i.test(err)) { drop(job); log('STOPPED: Google didn\'t accept the key in gemini-key.txt.'); return 'Key not accepted.' }
      // no internet (the Mac's Wi-Fi asleep or down): wait for it instead of failing the whole list
      if (r.status === 0 && r.fast) {
        if (netWaits++ < 30) { log(`  no internet: waiting 2 minutes (${netWaits}/30)`); delay(120); continue }
        log('STOPPED: no internet for an hour. Check the Mac\'s Wi-Fi; it carries on when you run it again.')
        drop(job); save(); return 'Stopped: no internet.'
      }
      if ((r.status >= 500 || r.status === 0) && !retried) { retried = true; log(`  error ${r.status}, trying once more in 30 s`); delay(30); continue }
      if (r.status === 503 && mi < MODELS.length - 1) { log(`  ${model} still busy: switching to ${MODELS[mi + 1]}`); mi++; retried = false; continue }
      state.failed[job.key] = `${r.status} ${err.slice(0, 300)}`; save()
      log(`  FAILED (${r.status}): ${err.slice(0, 200)}`)
      break
    }
    drop(job)
  }
  log(`finished: ${Object.keys(state.notes).length} notes, ${Object.keys(state.failed).length} failed${runCost > 0 ? ` (est. run ~$${runCost.toFixed(2)})` : ''}`)
  return 'Done.'
}
