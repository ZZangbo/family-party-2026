#!/bin/sh
# 각 줌 퍼즐의 5% 시작 화면을 잘라 한 장으로 모아 본다 (확인용)
set -e
cd "$(dirname "$0")/../img/zoom"
list="apple:50:45 banana:40:25 strawberry:50:50 watermelon:50:40 pizza:50:50 hamburger:50:50 icecream:50:40 dog:50:45 cat:40:63 bicycle:55:72 carrot:50:70 soccer:50:50"
i=0
rm -f _c*.png
for item in $list; do
  id=$(echo "$item" | cut -d: -f1)
  fx=$(echo "$item" | cut -d: -f2)
  fy=$(echo "$item" | cut -d: -f3)
  x=$(( 820 * fx / 100 - 21 ))
  y=$(( 820 * fy / 100 - 21 ))
  [ "$x" -lt 0 ] && x=0
  [ "$y" -lt 0 ] && y=0
  i=$((i + 1))
  ffmpeg -y -loglevel error -i "$id.jpg" -vf "crop=42:42:$x:$y,scale=200:200:flags=neighbor" "_c$i.png"
done
ffmpeg -y -loglevel error -i _c1.png -i _c2.png -i _c3.png -i _c4.png -i _c5.png -i _c6.png \
  -i _c7.png -i _c8.png -i _c9.png -i _c10.png -i _c11.png -i _c12.png \
  -filter_complex "[0:v][1:v][2:v][3:v][4:v][5:v][6:v][7:v][8:v][9:v][10:v][11:v]xstack=inputs=12:layout=0_0|200_0|400_0|600_0|800_0|1000_0|0_200|200_200|400_200|600_200|800_200|1000_200" \
  /workspace/tool-results/zoom5pct.png
rm -f _c*.png
echo done
