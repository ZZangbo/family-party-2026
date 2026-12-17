#!/usr/bin/env python3
"""각 줌 퍼즐 사진에서 '5%로 보여줄 때 가장 색·질감이 살아 있는' 초점을 골라 준다.

ffmpeg 로 후보 지점의 42x42 조각을 raw RGB 로 뽑아 분산·색 다양성을 계산한다.
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, "..", "img", "zoom")
SIZE = 820
CROP = 42

PUZZLES = ["apple", "banana", "strawberry", "watermelon", "pizza", "hamburger",
           "icecream", "dog", "cat", "bicycle", "carrot", "soccer"]


def sample(path, x, y):
    x = max(0, min(SIZE - CROP, x))
    y = max(0, min(SIZE - CROP, y))
    out = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-vf", "crop=%d:%d:%d:%d" % (CROP, CROP, x, y),
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        capture_output=True).stdout
    if not out:
        return None
    n = len(out) // 3
    rs = out[0::3]
    gs = out[1::3]
    bs = out[2::3]
    mr = sum(rs) / n
    mg = sum(gs) / n
    mb = sum(bs) / n
    var = sum((r - mr) ** 2 + (g - mg) ** 2 + (b - mb) ** 2 for r, g, b in zip(rs, gs, bs)) / n
    # 색이 살아 있는지(채도) + 밝기(너무 어두운 곳 회피)
    sat = max(rs) - min(rs), max(gs) - min(gs), max(bs) - min(bs)
    brightness = (mr + mg + mb) / 3
    return {"var": var, "sat": max(sat), "bright": brightness,
            "score": var ** 0.5 * (1 + max(sat) / 160.0) * (0.4 + min(brightness, 200) / 200.0)}


def main():
    for p in PUZZLES:
        path = os.path.join(IMG, p + ".jpg")
        if not os.path.exists(path):
            print("MISS", p, file=sys.stderr)
            continue
        best = None
        for fy in range(10, 96, 5):
            for fx in range(10, 96, 5):
                x = int(SIZE * fx / 100 - CROP / 2)
                y = int(SIZE * fy / 100 - CROP / 2)
                s = sample(path, x, y)
                if not s:
                    continue
                if best is None or s["score"] > best[0]["score"]:
                    best = (s, fx, fy)
        if not best:
            continue
        s, fx, fy = best
        print("  { id: '%s', focus: [%d, %d] }, // 점수 %.0f 밝기 %.0f" % (p, fx, fy, s["score"], s["bright"]))


if __name__ == "__main__":
    main()
