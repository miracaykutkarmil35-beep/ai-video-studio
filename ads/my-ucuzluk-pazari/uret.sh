#!/usr/bin/env bash
# Render the M&Y Ucuzluk Pazarı advert and its Reels cover.
#
#   bash ads/my-ucuzluk-pazari/uret.sh
#
# Needs the private inputs in ads/my-ucuzluk-pazari/ozel/ (see BENIOKU.md):
# props.json, and the narration as ads/my-ucuzluk-pazari/seslendirme.mp3.
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT=renders/my-ucuzluk-pazari
PROPS=ads/my-ucuzluk-pazari/ozel/props.json
mkdir -p "$OUT"
bash ads/my-ucuzluk-pazari/miks.sh
FILM=$(jq -c '. + {showSafeArea: false, mute: false}' "$PROPS")
COVER=$(jq -c '. + {showSafeArea: false, mute: true}' "$PROPS")
npx remotion render MYUcuzlukPazari "$OUT/my-ucuzluk-pazari-reklam.mp4" \
  --props="$FILM" --crf 17 --concurrency "${TABS:-4}" --log=error
npx remotion still MYUcuzlukKapak "$OUT/my-ucuzluk-pazari-kapak.jpg" \
  --props="$COVER" --image-format=jpeg --jpeg-quality=95 --log=error
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate \
  -of default=nw=1 "$OUT/my-ucuzluk-pazari-reklam.mp4"
