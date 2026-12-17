#!/usr/bin/env python3
"""유튜브 검색으로 곡 후보 videoId/제목/채널을 뽑아 출력한다 (선별용)."""
import json
import re
import sys
import time
import urllib.parse
import urllib.request

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")

QUERIES = sys.argv[1:]

VID = re.compile(r'"videoId":"([A-Za-z0-9_-]{11})"')


def search(q, limit=6):
    url = "https://www.youtube.com/results?search_query=" + urllib.parse.quote(q) + "&hl=ko&gl=KR"
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9"})
    with urllib.request.urlopen(req, timeout=40) as r:
        html = r.read().decode("utf-8", "replace")
    # 영상 렌더러 블록에서 title / ownerText / lengthText 를 순서대로 뽑는다
    out = []
    for m in re.finditer(r'"videoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})"', html):
        vid = m.group(1)
        chunk = html[m.start():m.start() + 4000]
        t = re.search(r'"title":\{"runs":\[\{"text":"(.*?)"\}\]', chunk)
        o = re.search(r'"ownerText":\{"runs":\[\{"text":"(.*?)"', chunk)
        ln = re.search(r'"lengthText":\{"accessibility".*?"simpleText":"([0-9:]+)"', chunk)
        out.append((vid, t.group(1) if t else "?", o.group(1) if o else "?",
                    ln.group(1) if ln else "?"))
        if len(out) >= limit:
            break
    seen, uniq = set(), []
    for row in out:
        if row[0] in seen:
            continue
        seen.add(row[0])
        uniq.append(row)
    return uniq


for q in QUERIES:
    print("=== " + q)
    try:
        for vid, t, ch, ln in search(q):
            print("  %s | %-9s | %-22s | %s" % (vid, ln, ch[:22], t[:70]))
    except Exception as e:  # noqa: BLE001
        print("  ERR", e)
    time.sleep(1.6)
