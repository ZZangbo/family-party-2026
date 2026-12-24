#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""data.js 의 SONGS(노래 맞추기) 곡 목록을 YouTube oEmbed 로 검증한다.

- HTTP 200 : 영상이 공개 상태이고 iframe 임베드를 허용함 (제목·채널 출력)
- HTTP 401 : 존재하지만 임베드 불가 → 쓰면 안 됨
- HTTP 404 : 영상 없음/비공개

사용: python3 tools/yt_oembed_check.py
"""
import json
import re
import subprocess
import sys
import time
import urllib.parse
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'js', 'data.js')
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36")


def check(vid):
    url = ('https://www.youtube.com/oembed?url=' +
           urllib.parse.quote('https://www.youtube.com/watch?v=' + vid) + '&format=json')
    r = subprocess.run(['curl', '-s', '-m', '20', '-w', '\n%{http_code}', '-A', UA, url],
                       capture_output=True, text=True)
    body, _, code = r.stdout.rpartition('\n')
    title = author = None
    try:
        j = json.loads(body)
        title, author = j.get('title'), j.get('author_name')
    except Exception:
        pass
    return code.strip(), title, author


def main():
    src = open(DATA, encoding='utf-8').read()
    songs = re.findall(r"\{\s*t:\s*'((?:[^'\\]|\\.)*)',\s*a:\s*'((?:[^'\\]|\\.)*)',\s*era:\s*'([^']+)',\s*yt:\s*'([A-Za-z0-9_-]{11})'\s*\}", src)
    print('SONGS:', len(songs))
    bad = []
    seen = {}
    for t, a, era, yt in songs:
        if yt in seen:
            bad.append((t, yt, '중복 ID'))
            continue
        seen[yt] = True
        code, title, author = check(yt)
        ok = code == '200'
        if not ok:
            bad.append((t, yt, code))
        print('%s %-12s %-28s | %-26s | %s' % ('OK ' if ok else 'BAD', yt, (title or '')[:28], (author or '')[:26], code))
        time.sleep(0.25)
    print('RESULT', len(songs) - len(bad), '/', len(songs), 'OK')
    if bad:
        print('BAD:', bad)
        sys.exit(1)


if __name__ == '__main__':
    main()
