# Pick 2-3 reviewed videos per lesson from the Mac's review JSON (run ON THE MAC, it checks each with YouTube oEmbed):
#   cd ~/Documents/KGuitar/.tmpcheck && python3 pick-review-videos.py t1-grip,t1-alt1,...  (reads ../video-notes/review-review-1-technique.json)
# then in the repo: python3 tools/video-notes/review-to-ts.py watch-tech.json src/course/watchTechnique.ts WATCH_TECH tools/video-notes/watch-tech-edits.json
import json, re, subprocess, sys
d = json.load(open('../video-notes/review-review-1-technique.json'))['notes']
want = sys.argv[1].split(',')
def secs(t):
    if not t: return None
    p = [int(x) for x in re.findall(r'\d+', str(t))]
    if not p or len(p) > 3: return None
    s = 0
    for x in p: s = s * 60 + x
    return s
def short(t, n=170):
    t = re.sub(r'\s+', ' ', t or '').strip()
    if len(t) <= n: return t
    cut = t[:n]; i = max(cut.rfind('. '), cut.rfind('; '))
    return (cut[:i + 1] if i > 60 else cut.rsplit(' ', 1)[0] + '…').strip()
oe = {}
def oembed(i):
    if i in oe: return oe[i]
    try:
        r = subprocess.run(['curl', '-s', '-m', '15', f'https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={i}&format=json'], capture_output=True, text=True)
        oe[i] = json.loads(r.stdout)
    except Exception: oe[i] = None
    return oe[i]
out = {}
for l in want:
    cands = [(v, v['note']) for v in d.values() if v['lessonId'] == l and isinstance(v.get('note'), dict)]
    cands = [c for c in cands if c[1].get('fit', 0) >= 4 and c[1].get('teaching', 0) >= 4]
    cands.sort(key=lambda c: -(c[1]['fit'] * 2 + c[1].get('teaching', 0) + c[1].get('practice', 0)))
    vids, seen = [], set()
    for v, n in cands:
        if v['id'] in seen or len(vids) >= 3: continue
        o = oembed(v['id'])
        if not o or not o.get('author_name'): continue
        if sum(x['teacher'] == o['author_name'] for x in vids) >= 2 and len(cands) > 3: continue
        L = v.get('secs') or 0
        parts = []
        bp = n.get('bestPart') or {}
        a, b = secs(bp.get('from')), secs(bp.get('to'))
        if a is not None and b and b - a >= 25 and b <= L + 2:
            parts.append({'step': '', 'from': a, 'to': b, 'what': short(bp.get('why'))})
        for dr in (n.get('drills') or []):
            a, b = secs(dr.get('from')), secs(dr.get('to'))
            if a is None or not b or b - a < 15 or b > L + 2: continue
            if any(abs(p['from'] - a) < 10 for p in parts): continue
            parts.append({'step': 'Practice goals', 'from': a, 'to': b, 'what': short(f"{dr.get('name','').strip()}: {dr.get('what','')}")})
            if sum(p['step'] == 'Practice goals' for p in parts) >= 3: break
        if not parts: continue
        seen.add(v['id'])
        vids.append({'id': v['id'], 'title': o.get('title') or v['title'], 'teacher': o['author_name'], 'parts': parts})
    out[l] = vids
json.dump(out, open('watch-tech.json', 'w'), ensure_ascii=False)
for l, vs in out.items():
    print(l, len(vs), [(x['teacher'], len(x['parts'])) for x in vs])
