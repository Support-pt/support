#!/usr/bin/env bash
# ------------------------------------------------------------------
#  SUPPORT Physiotherapy Center (مركز الإسناد للعلاج الطبيعي)
#  Brand + compress exercise videos, in the same look as the center's posts:
#
#  Usage:
#     ./tools/watermark.sh  <input-folder>  [output-folder]
#
#  Example:
#     ./tools/watermark.sh ~/Desktop/raw-videos ~/Desktop/ready
#
#  - Soft white fade at the top with the full logo (icon + SUPPORT +
#    «مركز الإسناد للعلاج الطبيعي») in the top-left corner.
#  - Dark teal fade at the bottom (like the posts). No other text.
#  - Compresses for the web: H.264, CRF 28, shorter side max 720, +faststart.
#    Sound is removed by default (MUTE=0 keeps it).
#  - Works for portrait and landscape phone videos.
#  - Output files keep the same names (as .mp4). Originals are untouched.
#
#  The brand pictures live in tools/brand/ (logo-block.png, fade-top.png,
#  fade-bottom.png).
#
#  Optional settings (environment variables):
#     CRF=28  PRESET=veryfast  MAX_W=720  MUTE=1
# ------------------------------------------------------------------
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
IN_DIR="${1:-}"
OUT_DIR="${2:-${IN_DIR%/}-watermarked}"
BRAND="$SCRIPT_DIR/brand"
LOGO="$BRAND/logo-block.png"
FADE_TOP="$BRAND/fade-top.png"
FADE_BOTTOM="$BRAND/fade-bottom.png"

CRF="${CRF:-28}"
PRESET="${PRESET:-veryfast}"
MAX_W="${MAX_W:-720}"
MUTE="${MUTE:-1}"

if [[ -z "$IN_DIR" || ! -d "$IN_DIR" ]]; then
  echo "الاستخدام: $0 <مجلد الفيديوهات الأصلية> [مجلد النتيجة]"
  exit 1
fi
command -v ffmpeg >/dev/null || { echo "ffmpeg مش منزّل. شوف README.md"; exit 1; }
for f in "$LOGO" "$FADE_TOP" "$FADE_BOTTOM"; do
  [[ -f "$f" ]] || { echo "ناقص ملف: $f"; exit 1; }
done

mkdir -p "$OUT_DIR"
IN_ABS="$(cd "$IN_DIR" && pwd)"
OUT_ABS="$(cd "$OUT_DIR" && pwd)"
if [[ "$IN_ABS" == "$OUT_ABS" ]]; then
  echo "مجلد النتيجة لازم يكون غير مجلد الأصل."
  exit 1
fi

shopt -s nullglob nocaseglob
files=("$IN_DIR"/*.{mp4,mov,m4v,avi,mkv,webm,3gp})
shopt -u nocaseglob
if (( ${#files[@]} == 0 )); then
  echo "ما في فيديوهات بالمجلد: $IN_DIR"
  exit 0
fi

# Output size of a clip: its displayed size (after phone rotation), shorter side capped at MAX_W.
out_size() {
  local info w h rot ow oh
  info=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height:stream_side_data=rotation:stream_tags=rotate -of default=nw=1 "$1")
  w=$(echo "$info" | awk -F= '$1=="width"{print $2; exit}')
  h=$(echo "$info" | awk -F= '$1=="height"{print $2; exit}')
  rot=$(echo "$info" | awk -F= '$1=="rotation"||$1=="TAG:rotate"{gsub("-","",$2); print $2; exit}')
  if [[ "$rot" == "90" || "$rot" == "270" ]]; then local t=$w; w=$h; h=$t; fi
  # the shorter side is capped at MAX_W (720 → 720x1280 portrait, 1280x720 landscape)
  ow=$(awk -v w="$w" -v h="$h" -v m="$MAX_W" 'BEGIN{s=(w<h?w:h); o=(s>m? w*m/s : w); print int(o/2)*2}')
  oh=$(awk -v w="$w" -v h="$h" -v ow="$ow" 'BEGIN{v=int(h*ow/w/2+0.5)*2; print v}')
  echo "$ow $oh"
}

ok=0; fail=0
for f in "${files[@]}"; do
  name="$(basename "$f")"
  out="$OUT_DIR/${name%.*}.mp4"
  echo "▶ $name"
  audio=(-c:a aac -b:a 96k -ac 2)
  [[ "$MUTE" == "1" ]] && audio=(-an)
  read -r OW OH < <(out_size "$f")
  # logo: 26% of the width, but never taller than 20% of the height (landscape)
  read -r LW LH M TH BH < <(awk -v w="$OW" -v h="$OH" 'BEGIN{
      lw=w*0.26; if (lw*0.95 > h*0.20) lw=h*0.20/0.95; lw=int(lw/2)*2; lh=int(lw*0.95);
      m=int(w*0.035); th=h*0.24; if ((m+lh)*1.45 > th) th=(m+lh)*1.45; bh=h*0.17;
      printf "%d %d %d %d %d\n", lw, lh, m, int(th/2)*2, int(bh/2)*2 }')
  FILTER="[0:v]scale=${OW}:${OH}:flags=lanczos,setsar=1,format=rgba[v];"
  FILTER+="[2:v]scale=${OW}:${TH},format=rgba[ft];[3:v]scale=${OW}:${BH},format=rgba[fb];"
  FILTER+="[1:v]scale=${LW}:-1:flags=lanczos,format=rgba[lg];"
  FILTER+="[v][ft]overlay=0:0:format=auto[a];[a][fb]overlay=0:H-h:format=auto[b];"
  FILTER+="[b][lg]overlay=x=${M}:y=${M}:format=auto,format=yuv420p[out]"
  if ffmpeg -hide_banner -loglevel error -y \
      -i "$f" -i "$LOGO" -i "$FADE_TOP" -i "$FADE_BOTTOM" \
      -filter_complex "$FILTER" -map "[out]" -map "0:a?" \
      -c:v libx264 -preset "$PRESET" -crf "$CRF" -pix_fmt yuv420p -profile:v high \
      "${audio[@]}" -movflags +faststart \
      "$out" < /dev/null; then
    before=$(du -k "$f" | cut -f1); after=$(du -k "$out" | cut -f1)
    echo "  ✓ $out  (${before}KB → ${after}KB)"
    ok=$((ok+1))
  else
    echo "  ✗ فشل: $name"
    fail=$((fail+1))
  fi
done

echo
echo "خلصنا: $ok نجح، $fail فشل. النتيجة بـ: $OUT_DIR"
