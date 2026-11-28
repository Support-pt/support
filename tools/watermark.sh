#!/usr/bin/env bash
# ------------------------------------------------------------------
#  SUPPORT Physiotherapy Center – watermark + compress exercise videos
#
#  Usage:
#     ./tools/watermark.sh  <input-folder>  [output-folder]  [logo.png]
#
#  Example:
#     ./tools/watermark.sh ~/Desktop/raw-videos assets/videos
#
#  - Puts the transparent logo in the top-right corner (~15% of the
#    video width, ~85% opacity).
#  - Writes "SUPPORT Physiotherapy Center" on a semi-transparent bar
#    at the bottom.
#  - Compresses for the web: H.264, CRF 26, preset veryfast, max width
#    1080, +faststart. Audio is kept (AAC 96k) if the clip has any.
#  - Output files keep the same names (as .mp4). Originals are untouched.
#
#  Optional settings (environment variables):
#     CRF=26  PRESET=veryfast  MAX_W=1080  OPACITY=0.85  LOGO_RATIO=0.15
#     TEXT="SUPPORT Physiotherapy Center"   FONT=/path/to/font.ttf
#     MUTE=1   (remove the sound from the videos)
# ------------------------------------------------------------------
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
IN_DIR="${1:-}"
OUT_DIR="${2:-${IN_DIR%/}-watermarked}"
LOGO="${3:-$SCRIPT_DIR/../assets/logo.png}"

CRF="${CRF:-26}"
PRESET="${PRESET:-veryfast}"
MAX_W="${MAX_W:-1080}"
OPACITY="${OPACITY:-0.85}"
LOGO_RATIO="${LOGO_RATIO:-0.15}"
TEXT="${TEXT:-SUPPORT Physiotherapy Center}"
MUTE="${MUTE:-0}"

if [[ -z "$IN_DIR" || ! -d "$IN_DIR" ]]; then
  echo "الاستخدام: $0 <مجلد الفيديوهات الأصلية> [مجلد النتيجة] [ملف الشعار]"
  exit 1
fi
command -v ffmpeg >/dev/null || { echo "ffmpeg مش منزّل. شوف README.md"; exit 1; }
[[ -f "$LOGO" ]] || { echo "ما لقيت الشعار: $LOGO"; exit 1; }

# Pick a font for the text (drawtext needs a font file on some systems).
if [[ -z "${FONT:-}" ]]; then
  for f in \
    "$SCRIPT_DIR/../assets/fonts/watermark.ttf" \
    /System/Library/Fonts/Supplemental/Arial\ Bold.ttf \
    /System/Library/Fonts/Supplemental/Arial.ttf \
    /Library/Fonts/Arial.ttf \
    /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf \
    /usr/share/fonts/TTF/DejaVuSans-Bold.ttf \
    C:/Windows/Fonts/arialbd.ttf ; do
    if [[ -f "$f" ]]; then FONT="$f"; break; fi
  done
fi
FONT_OPT=""
if [[ -n "${FONT:-}" ]]; then
  # escape ":" for ffmpeg filter syntax (Windows drive letters)
  FONT_OPT="fontfile='${FONT//:/\\:}':"
fi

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

# Output width of a clip: its displayed width (after phone rotation), capped at MAX_W.
out_width() {
  local info w h rot
  info=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height:stream_side_data=rotation:stream_tags=rotate -of default=nw=1 "$1")
  w=$(echo "$info" | awk -F= '$1=="width"{print $2; exit}')
  h=$(echo "$info" | awk -F= '$1=="height"{print $2; exit}')
  rot=$(echo "$info" | awk -F= '$1=="rotation"||$1=="TAG:rotate"{gsub("-","",$2); print $2; exit}')
  if [[ "$rot" == "90" || "$rot" == "270" ]]; then w=$h; fi
  (( w > MAX_W )) && w=$MAX_W
  echo $(( w / 2 * 2 ))
}

ok=0; fail=0
for f in "${files[@]}"; do
  name="$(basename "$f")"
  out="$OUT_DIR/${name%.*}.mp4"
  echo "▶ $name"
  audio=(-c:a aac -b:a 96k -ac 2)
  [[ "$MUTE" == "1" ]] && audio=(-an)
  OW=$(out_width "$f")
  LW=$(awk -v w="$OW" -v r="$LOGO_RATIO" 'BEGIN{printf "%d", w*r/2*2}')
  M=$(( OW * 3 / 100 ))
  # video: scale -> bottom bar + text ; logo: scale + opacity ; overlay top-right
  FILTER="[0:v]scale=${OW}:-2:flags=lanczos,setsar=1,format=yuv420p,drawbox=x=0:y=ih-ih*0.075:w=iw:h=ih*0.075:color=black@0.38:t=fill,drawtext=${FONT_OPT}text='${TEXT}':fontcolor=white:fontsize='min(h*0.032\,w*0.045)':x=(w-text_w)/2:y=h-h*0.0375-text_h/2[v];[1:v]scale=${LW}:-1,format=rgba,colorchannelmixer=aa=${OPACITY}[lg];[v][lg]overlay=x=W-w-${M}:y=${M}:eof_action=repeat:format=auto[out]"
  if ffmpeg -hide_banner -loglevel error -y \
      -i "$f" -i "$LOGO" \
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
