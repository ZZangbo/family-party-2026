#!/bin/sh
set -e
cd "$(dirname "$0")/../img/zoom"
UA="family-party-2026/1.0 (family quiz; https://github.com/ZZangbo)"

crop() {
  f="$1"; out="$2"
  wh=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$f")
  w=$(echo "$wh" | cut -dx -f1)
  h=$(echo "$wh" | cut -dx -f2)
  if [ "$w" -lt "$h" ]; then side="$w"; else side="$h"; fi
  left=$(( (w - side) / 2 ))
  top=$(( (h - side) * 45 / 100 ))
  ffmpeg -y -loglevel error -i "$f" -vf "crop=$side:$side:$left:$top,scale=820:820:flags=lanczos" -q:v 3 -pix_fmt yuvj420p "$out"
}

curl -s -A "$UA" -o _t1.jpg "https://upload.wikimedia.org/wikipedia/commons/6/6e/Golde33443.jpg"
curl -s -A "$UA" -o _t2.jpg "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/01/A_Plate_of_Sliced_Watermelon.jpg/1920px-A_Plate_of_Sliced_Watermelon.jpg"
crop _t1.jpg dog.jpg
crop _t2.jpg watermelon.jpg
rm -f _t1.jpg _t2.jpg
ls -la dog.jpg watermelon.jpg
ffmpeg -y -loglevel error -i dog.jpg -i watermelon.jpg -i cat.jpg -filter_complex "[0:v]scale=320:320[a];[1:v]scale=320:320[b];[2:v]scale=320:320[c];[a][b][c]hstack=inputs=3" /workspace/tool-results/zoom_fix.jpg
