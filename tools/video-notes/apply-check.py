#!/usr/bin/env python3
"""Apply the strict video check (run-mac.js --check, owner 2026-12-06: a 'find your range' video was only a course intro).
Usage: apply-check.py <verdicts.tsv>   (lesson key, video id, from, to, keep|drop, kind, teaches, shows, missing, betterPart)
Takes every dropped part out of the generated watch files and the singing course, drops videos left with no part, and
records the drops in tools/video-notes/check-drops.json so a later re-generation can drop them again (apply-check.py --again)."""
import json, re, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
FILES = {'theory': 'src/course/watch.ts', 'tech': 'src/course/watchTechnique.ts', 'paths': 'src/course/watchPaths.ts', 'beats': 'src/course/watchBeats.ts'}
DROPS = os.path.join(HERE, 'check-drops.json')

def load_drops(arg):
    if arg == '--again':
        return json.load(open(DROPS))
    drops = {}
    for line in open(arg):
        c = line.rstrip('\n').split('\t')
        if len(c) > 4 and c[4] == 'drop':
            drops.setdefault(c[0], []).append(f'{c[1]}|{c[2]}')
    # keep the drops made before (a re-check only adds to them)
    if os.path.exists(DROPS):
        for k, v in json.load(open(DROPS)).items():
            drops[k] = sorted(set(drops.get(k, [])) | set(v))
    json.dump(drops, open(DROPS, 'w'), indent=1, sort_keys=True)
    return drops

def main():
    drops = load_drops(sys.argv[1])
    gone_parts = gone_videos = 0
    for src, rel in FILES.items():
        p = os.path.join(ROOT, rel); s = open(p).read()
        i = s.index('= {') + 2
        data = json.loads(s[i:])
        for lid, vids in data.items():
            bad = set(drops.get(f'{src}:{lid}', []))
            if not bad: continue
            keep = []
            for v in vids:
                n0 = len(v['parts'])
                v['parts'] = [pt for pt in v['parts'] if f"{v['id']}|{pt['from']}" not in bad]
                gone_parts += n0 - len(v['parts'])
                if v['parts']: keep.append(v)
                else: gone_videos += 1
            data[lid] = keep
        data = {k: v for k, v in data.items() if v}
        open(p, 'w').write(s[:i] + json.dumps(data, indent=1, ensure_ascii=False) + '\n')
    # the singing course: whole videos (one line each), per lesson
    p = os.path.join(ROOT, 'src/sing/course.ts'); out = []; lesson = None
    for line in open(p):
        m = re.search(r"\bid: '([a-z0-9-]+)'", line)
        if m and 'youtubeId' not in line: lesson = m.group(1)
        y = re.search(r"youtubeId: '([\w-]{11})'", line)
        if y and lesson and f"{y.group(1)}|" in drops.get(f'sing:{lesson}', []):
            gone_videos += 1; continue
        out.append(line)
    open(p, 'w').write(''.join(out))
    print(f'dropped {gone_parts} parts, {gone_videos} videos')

main()
