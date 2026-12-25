#!/usr/bin/env python3
"""3대 가족 게임쇼 · 줌아웃 퀴즈용 사물 사진을 위키백과 대표 이미지에서 받아 정사각 JPEG 로 저장.

7세 아이도 바로 알아보는 사물·동물·음식·자연 위주로 고른다.
ffmpeg/ffprobe 로 자르고 줄인다 (PIL 없이 동작).
결과: family/img/zoom/<id>.jpg, family/img/zoom/SOURCES.md (기존 파일은 SOURCES.md 에 덧붙임)
"""
import json
import os
import subprocess
import sys
import time
import urllib.parse
import urllib.request

UA = "family-party-2026/1.0 (family quiz app; https://github.com/ZZangbo)"
API = "https://en.wikipedia.org/w/api.php"
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "img", "zoom"))
SIZE = 1400

TARGETS = [
    ("elephant", "Elephant"),
    ("train", "Train"),
    ("rainbow", "Rainbow"),
    ("sunflower", "Common sunflower"),
    ("airplane", "Airplane"),
    ("bus", "Bus"),
    ("panda", "Giant panda"),
    ("penguin", "Penguin"),
    ("giraffe", "Giraffe"),
    ("pig", "Pig"),
    ("balloon", "Balloon"),
    ("teddy", "Teddy bear"),
    ("puppy", "Puppy"),
    ("kitten", "Kitten"),
]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def lead_image(title):
    q = urllib.parse.urlencode({
        "action": "query", "format": "json", "titles": title, "redirects": 1,
        "prop": "pageimages", "piprop": "original|thumbnail", "pithumbsize": 1800,
    })
    d = json.loads(get(API + "?" + q))
    page = list(d["query"]["pages"].values())[0]
    return page.get("thumbnail", {}).get("source") or page.get("original", {}).get("source"), page.get("title")


def dims(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", path],
        capture_output=True, text=True, check=True).stdout.strip()
    w, h = out.split("x")[:2]
    return int(w), int(h)


def crop_square(src, dst):
    w, h = dims(src)
    side = min(w, h)
    left = (w - side) // 2
    top = max(0, int((h - side) * 0.45))
    vf = "crop=%d:%d:%d:%d,scale=%d:%d:flags=lanczos" % (side, side, left, top, SIZE, SIZE)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-vf", vf,
                    "-q:v", "3", "-pix_fmt", "yuvj420p", dst], check=True)


def main():
    out = OUT
    if len(sys.argv) > 2 and sys.argv[1] == "--out":
        out = os.path.abspath(sys.argv[2])
    os.makedirs(out, exist_ok=True)
    for pid, title in TARGETS:
        ok = False
        for _ in range(3):
            try:
                url, real_title = lead_image(title)
                if not url:
                    raise RuntimeError("no lead image")
                tmp = os.path.join(out, "_tmp.jpg")
                with open(tmp, "wb") as f:
                    f.write(get(url))
                crop_square(tmp, os.path.join(out, pid + ".jpg"))
                os.remove(tmp)
                with open(os.path.join(out, "_sources_" + pid + ".txt"), "w", encoding="utf-8") as f:
                    f.write("- `%s.jpg` — %s (%s)\n" % (pid, real_title, url.split("?")[0]))
                print("OK", pid, real_title)
                ok = True
                break
            except Exception as e:  # noqa: BLE001
                print("RETRY", pid, e)
                time.sleep(3)
        if not ok:
            print("FAIL", pid)
        time.sleep(1.2)


if __name__ == "__main__":
    main()
