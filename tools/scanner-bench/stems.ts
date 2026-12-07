// Rhythm stems must not read as fret 1s: the trained reader on a made-up page (tests/fixtures/stems/synthetic.png: chords
// with stems down to beams, plus real 1s, 11s and 17s on the strings the stems cross). Needs onnxruntime-node:
//   python3 -c "from PIL import Image; im=Image.open('tests/fixtures/stems/synthetic.png').convert('RGBA'); open('/tmp/claude-0/synth.rgba','wb').write(im.tobytes())"
//   ORT_NODE=/tmp/claude-0/ort npx tsx tools/scanner-bench/stems.ts /tmp/claude-0/synth.rgba
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { toGray } from '../../src/scan/image'
import { readTabCrnn, type CrnnRun } from '../../src/scan/crnnRead'
const ort = createRequire(join(process.env.ORT_NODE ?? '/tmp/claude-0/ort', 'x.js'))('onnxruntime-node')
const g = toGray(new Uint8Array(readFileSync(process.argv[2])), 1400, 340)
const truth: Record<string, number>[] = JSON.parse(readFileSync('tests/fixtures/stems/synthetic.json', 'utf8'))
const s = await ort.InferenceSession.create('public/models/tab-crnn/tab_crnn.onnx')
const run: CrnnRun = async (strip, W) => { const r = await s.run({ strip: new ort.Tensor('float32', strip, [1, 1, 160, W]) }); const f = (k: string) => r[k].data as Float32Array; return { T: W / 4, heat: f('heat'), off: f('off'), frets: f('frets'), dur: f('dur'), dots: f('dots'), tup: f('tup'), grace: f('grace'), stroke: f('stroke') } }
const r = await readTabCrnn(g, run)
const got = r.systems.flatMap(sy => sy.bars.flatMap(b => b.steps)).filter(st => st.notes.length).map(st => Object.fromEntries(st.notes.map(n => [n.string, n.fret])))
let ok = 0, miss = 0, extra = 0
truth.forEach((t, i) => { const gg = got[i] ?? {}; for (const [k, v] of Object.entries(t)) gg[k] === v ? ok++ : miss++; for (const k of Object.keys(gg)) if (!(k in t)) extra++ })
console.log(`stems bench: steps ${got.length}/${truth.length}, right ${ok}, missed ${miss}, phantom ${extra}`)
