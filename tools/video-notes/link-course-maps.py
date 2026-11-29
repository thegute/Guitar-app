#!/usr/bin/env python3
"""Add Gemini's paid-course matches to the owner's course maps as timed clips, so each KGuitar course lesson can open the exact
minutes of his own video course lessons.

  python3 link-course-maps.py <kguitar-all-courses.json> <video-notes/paid-courses.json> <out kguitar-all-courses-linked.json>

Runs on his Mac (the maps and notes are his and never go in the repo). For every match with fit >= 4 the course lesson gets:
  topics += [<KGuitar lesson id>]   (so the app's course index finds it for that lesson)
  clips  += {label, startSec, endSec, topics: [<KGuitar lesson id>]}
The output is a normal kguitar-course-bundle: on the phone, Video lessons → Sync maps from Drive → pick the -linked file.
"""
import json
import re
import sys


def secs(t):
    p = [int(x) for x in re.findall(r'\d+', str(t or ''))]
    if not p or len(p) > 3:
        return None
    s = 0
    for x in p:
        s = s * 60 + x
    return s


def main():
    maps_path, notes_path, out_path = sys.argv[1:4]
    bundle = json.load(open(maps_path))
    notes = json.load(open(notes_path)).get('notes', {})
    by_id = {}
    for m in bundle['maps']:
        for ch in m['chapters']:
            for ls in ch['lessons']:
                by_id[ls['id']] = ls
    added = linked = 0
    for v in notes.values():
        n = v.get('note')
        ls = by_id.get(v.get('lessonId'))
        if not isinstance(n, dict) or not ls:
            continue
        clips = [c for c in ls.get('clips', []) if not any(re.match(r'^[tba]\d+-|^c\d+-', t) for t in c.get('topics', []))]
        topics = [t for t in ls.get('topics', []) if not re.match(r'^[tba]\d+-|^c\d+-', t)]
        got = False
        ms = n.get('matches') or []
        # owner: a paid course is followed in full, so every video gets linked; when nothing fits well (4+), keep its best match
        best = max([m.get('fit') or 0 for m in ms] or [0])
        floor = 4 if best >= 4 else best
        for mt in ms:
            lid, fit = mt.get('lessonId') or '', mt.get('fit') or 0
            a, b = secs(mt.get('from')), secs(mt.get('to'))
            if fit < max(floor, 1) or not lid or a is None or not b or b <= a:
                continue
            if v.get('secs') and b > v['secs'] + 5:
                continue
            clips.append({'label': (mt.get('what') or '').strip()[:140], 'startSec': a, 'endSec': b, 'topics': [lid]})
            if lid not in topics:
                topics.append(lid)
            added += 1
            got = True
        ls['clips'] = clips
        ls['topics'] = topics
        linked += got
    bundle['updatedAt'] = bundle.get('updatedAt', 0) + 1
    json.dump(bundle, open(out_path, 'w'), ensure_ascii=False)
    print(f'{linked} course lessons linked, {added} clips -> {out_path}')


if __name__ == '__main__':
    main()
