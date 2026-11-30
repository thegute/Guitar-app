// Beat ear training: every game makes good rounds for many seeds, the right answer is always among the choices, scoring.
import './test-env'
import { BEAT_GAMES, gridScore, makeRound, playableStyles, scoreRound } from '../src/learn/beatEar'

let checks = 0, failed = 0
const ok = (c: boolean, m: string) => { checks++; if (!c) { failed++; console.log('FAIL', m) } }
ok(playableStyles().length >= 6, `enough styles to ask (${playableStyles().map(s => s.label).join(', ')})`)
for (const g of BEAT_GAMES) {
  for (let seed = 1; seed <= 60; seed++) {
    const r = makeRound(g.id, seed)
    ok(!!r.a && r.a.rows.length > 0, `${g.id} ${seed}: a beat`)
    if (r.choices) ok(typeof r.answer === 'string' && r.choices.includes(r.answer), `${g.id} ${seed}: answer among choices`)
    if (r.choices) ok(new Set(r.choices).size === r.choices.length, `${g.id} ${seed}: no repeated choices`)
    if (g.id === 'kick') ok(Array.isArray(r.answer) && r.answer.length >= 2, `${g.id} ${seed}: kicks to find`)
    if (g.id === 'change') ok(JSON.stringify(r.a.rows) !== JSON.stringify(r.b!.rows), `${g.id} ${seed}: B really differs`)
    ok(scoreRound(r, r.answer) === 1, `${g.id} ${seed}: the answer scores 1`)
  }
}
ok(gridScore([0, 8], [0, 8]) === 1 && gridScore([0, 8], [0]) === 0.5 && gridScore([0, 8], [0, 8, 4]) === 0.75 && gridScore([0, 8], []) === 0, 'grid scoring')
console.log(`beat ear: ${checks - failed}/${checks}`)
if (failed) process.exit(1)
