#!/usr/bin/env python3
"""The Making-beats course's videos and the teachers' beats, from what Gemini wrote on the Mac (run-mac.js --beats / --grids).

  python3 beats-to-ts.py videos <review-review-7-beats.json> <video_lessons.md> src/course/watchBeats.ts   (applies beats-edits.json)
  python3 beats-to-ts.py grids  <grids-7-beats.json> <review-review-7-beats.json> <video_lessons.md> src/course/teacherBeatsData.ts

videos: 2-3 videos per lesson (best fit + teaching), each with its best part on the lesson's first Learn step and its
before/after moments on the "Hear it" step. Teacher = the channel name from the research notes (checked with YouTube
oEmbed when the list was made), else Gemini's.

grids: Gemini wrote each groove out 3 times from the clip alone. A hit is kept only when at least 2 of the tries agree;
its loudness is the one most tries used. Then the beat is checked against the kick / snare times Gemini heard: the hits,
spaced at the tempo, have to land on the voted grid. Beats that disagree, are unsure, or are named after a record are
left out (printed, so they can be looked at). Nothing here copies a record: these are the teachers' own teaching grooves."""
import json
import math
import re
import sys
from collections import Counter

sys.path.insert(0, __file__.rsplit('/', 1)[0])
from importlib import import_module  # noqa: E402
plain = import_module('review-to-ts').plain


def secs(t):
    if t is None:
        return None
    if isinstance(t, (int, float)):
        return float(t)
    p = re.findall(r'\d+(?:\.\d+)?', str(t))
    if not p or len(p) > 3:
        return None
    s = 0.0
    for x in p:
        s = s * 60 + float(x)
    return s


def teachers(md):
    """'"Title" by Channel.' … [id](url) lines in the research notes -> {id: channel}"""
    out = {}
    for line in open(md, encoding='utf-8'):
        m = re.search(r'"(.+?)" by (.+?)\.\s.*\[([\w-]{11})\]', line)
        if m:
            out[m.group(3)] = (m.group(2).strip(), m.group(1).strip())
    return out


def notes_of(path):
    return json.load(open(path, encoding='utf-8')).get('notes', {})


# ---------------------------------------------------------------------------------------------------------------- videos
def pick_videos(review, chan):
    by = {}
    for r in review.values():
        n = r.get('note')
        if isinstance(n, dict):
            by.setdefault(r['lessonId'], []).append((r, n))
    out = {}
    for lesson, cands in sorted(by.items()):
        if lesson == 'beatbox':
            continue
        good = [c for c in cands if c[1].get('fit', 0) >= 4 and c[1].get('teaching', 0) >= 4] or \
               [c for c in cands if c[1].get('fit', 0) >= 3 and c[1].get('teaching', 0) >= 3]
        good.sort(key=lambda c: -(c[1].get('fit', 0) * 2 + c[1].get('teaching', 0) + c[1].get('practice', 0) + c[1].get('dawFree', 3) * 0.5))
        vids = []
        for r, n in good:
            if len(vids) >= 3:
                break
            if any(v['id'] == r['id'] for v in vids):
                continue
            who = (chan.get(r['id']) or ('',))[0] or (n.get('teacher') or '').strip() or 'A teacher'
            if sum(v['teacher'] == who for v in vids) >= 2:
                continue
            L = float(n.get('lengthSec') or 0) or 1e9
            parts = []
            bp = n.get('bestPart') or {}
            a, b = secs(bp.get('from')), secs(bp.get('to'))
            if a is not None and b and 20 <= b - a and b <= L + 2:
                parts.append({'step': '', 'from': int(a), 'to': int(b), 'what': plain(bp.get('why'))})
            if not parts:  # no usable best part: the longest part that teaches something
                ps = [(secs(p.get('from')), secs(p.get('to')), p.get('what')) for p in n.get('parts') or []]
                ps = [p for p in ps if p[0] is not None and p[1] and 30 <= p[1] - p[0] <= 300 and p[1] <= L + 2 and p[0] > 5]
                if ps:
                    a, b, w = max(ps, key=lambda p: p[1] - p[0])
                    parts.append({'step': '', 'from': int(a), 'to': int(b), 'what': plain(w)})
            for ba in (n.get('beforeAfter') or [])[:2]:
                a, b = secs(ba.get('before')), secs(ba.get('after'))
                if a is None or b is None or b <= a or b - a > 120 or b > L:
                    continue
                a2, b2 = max(0, a - 2), min(L, b + 10)
                if any(min(b2, p['to']) - max(a2, p['from']) > 0.5 * (b2 - a2) for p in parts):
                    continue
                parts.append({'step': 'Hear it', 'from': int(max(0, a - 2)), 'to': int(min(L, b + 10)), 'what': 'Before and after: ' + plain(ba.get('what')).rstrip('.') + '.'})
            if not parts:
                continue
            vids.append({'id': r['id'], 'title': (chan.get(r['id']) or ('', ''))[1] or r['title'] or n.get('videoTitle'), 'teacher': who, 'parts': parts})
        if vids:
            out[lesson] = vids
    return out


# ---------------------------------------------------------------------------------------------------------------- grids
ROW = {'kick': 'kick', 'snare': 'snare', 'hat': 'hat', 'open': 'open', 'clap': 'clap', 'rim': 'rim', 'ride': 'ride',
       'crash': 'crash', 'tom1': 'tom1', 'tom2': 'tom2', 'tom3': 'tom3', 'shaker': 'shaker', 'perc': 'conga'}
CH = set('.xXo23')
SWING = {'straight': 0, 'light': 0.08, 'medium': 0.16, 'triplet': 0.33}
# words a generic groove name is made of: anything else (a song, a band, a drummer) and the groove is left out
GENERIC = set('''basic simple standard classic main first second third full four floor on the a an and with of in to
 rock pop funk funky house techno disco trap drill boom bap hip hop lofi lo-fi reggae one drop steppers rockers ska dub
 latin bossa nova samba son rumba clave metal blast gallop double kick blues shuffle country train jazz swing swung
 straight half time double-time half-time halftime beat beats groove grooves pattern patterns loop backbeat back
 8th 16th 32nd eighth sixteenth quarter note notes triplet triplets hat hats hi-hat hihat hi open closed ride snare
 kicks snares clap claps ghost ghosts accent accents accented velocity syncopation syncopated offbeat off-beat off
 fill fills roll rolls variation variations version simple busy sparse dembow afro afrobeat edm dnb drum bass
 breakbeat break jungle garage uk 2-step two-step step neo soul rnb r&b gospel latin-rock linear tom toms
 build buildup drop intro verse chorus outro bar bars two one-bar two-bar 4-bar push pull laid-back pocket
 human humanized quantized programmed realistic real live example exercise demo final new old school'''.split())


# a groove named after a record, a famous break or a person's signature beat is left out (owner rule: no copyrighted songs);
# style names ("boom bap", "Dilla-style swing" as a feel) are fine, a song or a band is not
RECORDS = ['amen', 'rosanna', 'immigrant song', 'levee', 'superstition', 'purdie shuffle', 'bonham', 'billie jean',
           'funky drummer', 'apache', 'impeach', 'cissy strut', 'cold sweat', 'walk this way', 'we will rock you', 'back in black',
           'seven nation', 'pearl jam', 'zeppelin', 'toto', 'beatles', 'stones', 'nirvana', 'sabbath', 'metallica', 'in the air tonight',
           'hendrix', 'james brown', 'stubblefield', 'the meters', 'think break', 'when the levee', 'sing sing sing']


def generic(name):
    n = (name or '').strip()
    if re.search(r'["“”‘’]', n) or re.search(r"\w'\w", n.replace("'s ", ' ')):
        return False
    low = ' ' + re.sub(r'[^a-z0-9 ]+', ' ', n.lower()) + ' '
    if any(f' {r} ' in low for r in RECORDS):
        return False
    # "<Something> Style" where Something is a proper name
    m = re.search(r'([A-Z][a-z]+)\s+[Ss]tyle', n)
    if m and m.group(1).lower() not in GENERIC:
        return False
    return True


def kit_for(style):
    s = (style or '').lower()
    for k, kit in (('trap', '808'), ('drill', '808'), ('808', '808'), ('house', '909'), ('techno', '909'), ('edm', '909'),
                   ('disco', 'studio'), ('lo-fi', 'lofi'), ('lofi', 'lofi'), ('boom', 'lofi'), ('hip', 'lofi'),
                   ('metal', 'metal'), ('jazz', 'jazz'), ('swing', 'jazz'), ('country', 'jazz'), ('rock', 'rock'),
                   ('punk', 'rock'), ('reggae', 'vintage'), ('soul', 'vintage'), ('funk', 'studio')):
        if k in s:
            return kit
    return 'studio'


def norm_row(g, bars):
    g = ''.join(c if c in CH else ('x' if c.lower() == 'x' else '.') for c in re.sub(r'[\s|]', '', str(g or '')))
    n = 16 * bars
    if not g:
        return None
    if len(g) < 16:
        g = g.ljust(16, '.')
    if len(g) not in (16, 32):
        g = g[:32] if len(g) > 32 else g[:16]
    return (g * (n // len(g)))[:n] if len(g) < n else g[:n]


# Claude's renames for teacher grooves (beats-edits.json "_names": id -> name), e.g. a name that quotes a song
try:
    NAMES = json.load(open(__file__.rsplit('/', 1)[0] + '/beats-edits.json')).get('_names') or {}
except Exception:
    NAMES = {}

def grids_of(t, voices, bars):
    out = {}
    for v in voices:
        raw = next((g for k, g in (t.get('rows') or {}).items() if ROW.get(k) == v), None)
        out[v] = norm_row(raw, bars) or '.' * 16 * bars
    return out


def same_cells(a, b, voices):
    """how many lit boxes two tries share (by row)"""
    return sum(1 for v in voices for x, y in zip(a[v], b[v]) if x != '.' and y != '.')


def vote(tries):
    """tries: Gemini's grid notes for one clip -> (rows {voice: grid}, bars, agree 0-1). A try that wrote the bar starting
    on a different 16th (or a two-bar groove whose bars are the same) is lined up with the others first."""
    bars = Counter(int(t.get('bars') or 1) if str(t.get('bars')) in ('1', '2') else 1 for t in tries).most_common(1)[0][0]
    need = 2 if len(tries) >= 2 else 1
    rows, agree_cells, any_cells = {}, 0, 0
    voices = sorted({ROW[k] for t in tries for k in (t.get('rows') or {}) if k in ROW})
    n = 16 * bars
    G = [grids_of(t, voices, bars) for t in tries]
    # the reference: the try that agrees most with the others (ties: one with a kick on 1)
    def score(i):
        return sum(same_cells(G[i], G[j], voices) for j in range(len(G)) if j != i) + (0.5 if G[i].get('kick', '.')[0] != '.' else 0)
    ref = max(range(len(G)), key=score) if G else 0
    for i in range(len(G)):
        if i == ref:
            continue
        best_k, best = 0, same_cells(G[ref], G[i], voices)
        for k in range(1, n):
            rot = {v: G[i][v][k:] + G[i][v][:k] for v in voices}
            sc = same_cells(G[ref], rot, voices)
            if sc > best + 1:  # only when it clearly lines up better
                best_k, best = k, sc
        if best_k:
            G[i] = {v: G[i][v][best_k:] + G[i][v][:best_k] for v in voices}
    # how sure: the two tries that agree most (a wild third try is out-voted anyway): shared lit boxes / all their lit boxes
    def lit(g):
        return {(v, i) for v in voices for i, c in enumerate(g[v]) if c != '.'}
    pair = 0.0
    for i in range(len(G)):
        for j in range(i + 1, len(G)):
            a, b = lit(G[i]), lit(G[j])
            if a | b:
                pair = max(pair, len(a & b) / len(a | b))
    for v in voices:
        gs = [g[v] for g in G]
        out = []
        for i in range(16 * bars):
            cs = [g[i] for g in gs]
            hits = [c for c in cs if c != '.']
            if hits:
                any_cells += 1
                if len(hits) == len(cs):
                    agree_cells += 1
            if len(hits) >= need:
                out.append(Counter(hits).most_common(1)[0][0])
            else:
                out.append('.')
        g = ''.join(out)
        if g.strip('.'):
            # a two-bar row whose bars match is written once
            rows[v] = g[:16] if bars == 2 and g[:16] == g[16:] else g
    return rows, bars, pair if len(G) >= 2 else (agree_cells / any_cells if any_cells else 0.0)


def hits_check(tries, rows, bars, bpm):
    """the kick/snare times Gemini heard, spaced at the tempo, against the voted grid: the share that lands on a hit (None = no times)"""
    n = 16 * bars
    step = 60.0 / bpm / 4
    best = None
    for t in tries:
        hs = [(secs(h.get('t')), {'clap': 'snare'}.get(h.get('drum'), h.get('drum'))) for h in (t.get('hits') or []) if isinstance(h, dict)]
        hs = [h for h in hs if h[0] is not None and h[1] in ('kick', 'snare')]
        if len(hs) < 3:
            continue
        t0 = min(h[0] for h in hs)
        grid = {v: (rows.get(v) or rows.get('clap' if v == 'snare' else '') or '').ljust(n, '.') for v in ('kick', 'snare')}
        for v in grid:
            g = grid[v]
            grid[v] = (g * (n // len(g)))[:n] if len(g) < n else g
        score = 0.0
        for shift in range(n):
            ok = 0
            for when, drum in hs:
                pos = (when - t0) / step
                k = round(pos)
                if abs(pos - k) > 0.4:
                    continue
                if grid[drum][(k + shift) % n] != '.':
                    ok += 1
            score = max(score, ok / len(hs))
        best = score if best is None else max(best, score)
    return best


def teacher_beats(grids, review, chan):
    # the review note for each video (lesson, teacher, groove names)
    rv = {}
    for r in review.values():
        if isinstance(r.get('note'), dict):
            rv[r['id']] = r
    clips = {}
    for k, r in grids.items():
        if not isinstance(r.get('note'), dict) or not k.startswith('grid|'):
            continue
        _, vid, a, _t = k.split('|')
        clips.setdefault((vid, int(a)), {'rec': r, 'tries': []})['tries'].append(r['note'])
    out, dropped = [], []
    for (vid, a), c in sorted(clips.items()):
        r, tries = c['rec'], c['tries']
        g = r.get('groove') or {}
        name = (g.get('name') or 'groove').strip()
        why = None
        if not generic(name):
            why = 'named after a record or a person'
        tries = [t for t in tries if isinstance(t.get('rows'), dict)]
        if not why and len(tries) < 2:
            why = f'only {len(tries)} good try'
        if why:
            dropped.append((vid, a, name, why))
            continue
        rows, bars, agree = vote(tries)
        bpms = sorted(float(t['bpm']) for t in tries if isinstance(t.get('bpm'), (int, float)) and 40 <= t['bpm'] <= 220)
        bpm = bpms[len(bpms) // 2] if bpms else float(g.get('bpm') or 0) or 100.0
        bpm = round(bpm)
        sure = sorted(int(t.get('sure') or 0) for t in tries)[len(tries) // 2]
        hit = hits_check(tries, rows, bars, bpm)
        if sum(g.count(c) for g in rows.values() for c in 'xXo234') < 3:
            why = 'almost empty'
        elif agree < 0.75:
            why = f'tries disagree ({agree:.0%} the same)'
        elif sure < 3:
            why = f'Gemini unsure ({sure}/5)'
        elif hit is not None and hit < 0.7:
            why = f'grid does not match the hits it heard ({hit:.0%})'
        if why:
            dropped.append((vid, a, name, why))
            continue
        sw = Counter(t.get('swing') for t in tries if t.get('swing') in SWING).most_common(1)
        swing = SWING[sw[0][0]] if sw else SWING.get(g.get('swing'), 0)
        lesson = r.get('lessonId') or (rv.get(vid) or {}).get('lessonId')
        if lesson == 'beatbox':
            lesson = 'bt1-backbeat'  # the lesson with the Beatbox it tour
        teacher = (chan.get(vid) or ('',))[0] or ((rv.get(vid) or {}).get('note') or {}).get('teacher') or 'A teacher'
        title = (chan.get(vid) or ('', ''))[1] or (rv.get(vid) or {}).get('title') or ''
        gfrom, gto = secs(g.get('from')), secs(g.get('to'))
        nice = name[:1].upper() + name[1:]
        nice = NAMES.get(f'tb-{vid}-{a}', nice)
        out.append({
            'id': f'tb-{vid}-{a}', 'name': nice, 'bpm': bpm, 'swing': swing, 'kit': kit_for(g.get('style') or name),
            'bars': bars, 'rows': [{'v': v, 'g': rows[v]} for v in sorted(rows, key=lambda v: list(ROW.values()).index(v))],
            'lesson': lesson, 'video': vid, 'videoTitle': title, 'teacher': teacher,
            'from': int(gfrom if gfrom is not None else a), 'to': int(gto if gto is not None else a + 10),
            'style': g.get('style') or '', 'source': Counter(t.get('source') for t in tries).most_common(1)[0][0] or g.get('source') or '',
            'agree': round(agree, 2), 'sure': sure, 'checked': None if hit is None else round(hit, 2), 'tries': len(tries),
        })
    return out, dropped


def write_ts(path, header, decl, data):
    with open(path, 'w', encoding='utf-8') as f:
        f.write(header)
        f.write(decl + json.dumps(data, ensure_ascii=False, indent=1) + '\n')


def main():
    mode = sys.argv[1]
    if mode == 'videos':
        review, md, out = sys.argv[2:5]
        data = pick_videos(notes_of(review), teachers(md))
        # Claude's review: beats-edits.json beside this script ('lesson|video|from' -> null = leave out, or a better line)
        try:
            edits = json.load(open(__file__.rsplit('/', 1)[0] + '/beats-edits.json'))
        except OSError:
            edits = {}
        for lesson in list(data):
            vids = []
            for v in data[lesson]:
                parts = []
                for p in v['parts']:
                    k = f"{lesson}|{v['id']}|{p['from']}"
                    if k in edits and edits[k] is None:
                        continue
                    parts.append({**p, 'what': edits[k]} if k in edits else p)
                if parts:
                    vids.append({**v, 'parts': parts})
            if vids:
                data[lesson] = vids
            else:
                del data[lesson]
        # lessons still short of 2 videos: whole videos from beats-videos-extra.tsv (checked with oEmbed, not yet watched by
        # Gemini: its billing limit stopped that run). Replace with watched parts when the extra review runs.
        for w in edits.get('_whole') or []:
            if len(data.get(w['lesson'], [])) < 2 and not any(x['id'] == w['id'] for x in data.get(w['lesson'], [])):
                data.setdefault(w['lesson'], []).append({'id': w['id'], 'title': w['title'], 'teacher': w['teacher'],
                                                         'parts': [{'step': '', 'from': 0, 'to': w['to'], 'what': w['what']}]})
        # a video another lesson also needs (the Start here lesson borrows lesson 1's first-beat videos)
        for lesson, refs in (edits.get('_copy') or {}).items():
            for ref in refs:
                src, vid = ref.split('|')
                v = next((x for x in data.get(src, []) if x['id'] == vid), None)
                if v and not any(x['id'] == vid for x in data.get(lesson, [])):
                    data.setdefault(lesson, []).append({**v, 'parts': [{**pp, 'step': ''} for pp in v['parts'] if pp['step'] == ''] or [{**v['parts'][0], 'step': ''}]})
        write_ts(out, '// GENERATED by tools/video-notes/beats-to-ts.py from the Mac\'s reviewed beat-making videos (Gemini watched them;\n'
                      '// 2-3 per lesson by fit and teaching; ids from the research list, checked embeddable with YouTube oEmbed). Do not edit by hand.\n'
                      "import type { WatchVideo } from './watch'\n\n", 'export const WATCH_BEATS: Record<string, WatchVideo[]> = ', data)
        print(sum(len(v) for v in data.values()), 'videos,', sum(len(x['parts']) for v in data.values() for x in v), 'parts in', len(data), 'lessons ->', out)
    elif mode == 'grids':
        grids, review, md, out = sys.argv[2:6]
        data, dropped = teacher_beats(notes_of(grids), notes_of(review), teachers(md))
        write_ts(out, '// GENERATED by tools/video-notes/beats-to-ts.py: the grooves the teachers show in the Making-beats videos, written out by\n'
                      '// Gemini 3 times from the clip alone and kept only where the tries agree and match the hits it heard. Do not edit by hand.\n'
                      "import type { TeacherBeat } from './teacherBeat'\n\n", 'export const TEACHER_BEATS: TeacherBeat[] = ', data)
        print(len(data), 'teacher beats kept ->', out)
        for d in dropped:
            print('  left out', d[0], d[1], repr(d[2]), '-', d[3])
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main()
