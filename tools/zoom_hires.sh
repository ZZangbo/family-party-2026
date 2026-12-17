#!/bin/sh
# 줌 퀴즈 사진을 더 큰 해상도(1400x1400)로 다시 만들어 5% 확대 화면을 선명하게 한다.
set -e
cd "$(dirname "$0")/../img/zoom"
UA="family-party-2026/1.0 (family quiz; https://github.com/ZZangbo)"
SIZE=1400

crop() {
  f="$1"; out="$2"
  wh=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$f")
  w=$(echo "$wh" | cut -dx -f1)
  h=$(echo "$wh" | cut -dx -f2)
  if [ "$w" -lt "$h" ]; then side="$w"; else side="$h"; fi
  left=$(( (w - side) / 2 ))
  top=$(( (h - side) * 45 / 100 ))
  ffmpeg -y -loglevel error -i "$f" -vf "crop=$side:$side:$left:$top,scale=$SIZE:$SIZE:flags=lanczos" -q:v 4 -pix_fmt yuvj420p "$out"
}

get() { curl -s -A "$UA" -o "$2" "$1"; sleep 1; }

get "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Pink_lady_and_cross_section.jpg/1920px-Pink_lady_and_cross_section.jpg" _a.jpg
crop _a.jpg apple.jpg
get "https://upload.wikimedia.org/wikipedia/commons/d/de/Bananavarieties.jpg" _b.jpg
crop _b.jpg banana.jpg
get "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Garden_strawberry_%28Fragaria_%C3%97_ananassa%29_single2.jpg/1920px-Garden_strawberry_%28Fragaria_%C3%97_ananassa%29_single2.jpg" _c.jpg
crop _c.jpg strawberry.jpg
get "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Taiwan_2009_Tainan_City_Organic_Farm_Watermelon_FRD_7962.jpg/1920px-Taiwan_2009_Tainan_City_Organic_Farm_Watermelon_FRD_7962.jpg" _d.jpg
crop _d.jpg watermelon.jpg
get "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Pizza-3007395.jpg/1920px-Pizza-3007395.jpg" _e.jpg
crop _e.jpg pizza.jpg
get "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/RedDot_Burger.jpg/1920px-RedDot_Burger.jpg" _f.jpg
crop _f.jpg hamburger.jpg
get "https://upload.wikimedia.org/wikipedia/commons/d/da/Strawberry_ice_cream_cone_%285076899310%29.jpg" _g.jpg
crop _g.jpg icecream.jpg
get "https://upload.wikimedia.org/wikipedia/commons/0/05/Lengthy_body_Kanni.jpg" _h.jpg
crop _h.jpg dog.jpg
get "https://upload.wikimedia.org/wikipedia/commons/2/25/Siam_lilacpoint.jpg" _i.jpg
crop _i.jpg cat.jpg
get "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/Left_side_of_Flying_Pigeon.jpg/1920px-Left_side_of_Flying_Pigeon.jpg" _j.jpg
crop _j.jpg bicycle.jpg
get "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Vegetable-Carrot-Bundle-wStalks.jpg/1920px-Vegetable-Carrot-Bundle-wStalks.jpg" _k.jpg
crop _k.jpg carrot.jpg
get "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Adidas_Trionda_ball.jpg/1920px-Adidas_Trionda_ball.jpg" _l.jpg
crop _l.jpg soccer.jpg
rm -f _*.jpg
ls -la *.jpg | awk '{print $5, $9}'
du -sh .
