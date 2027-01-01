#!/usr/bin/env bash
# Mix for the M&Y Ucuzluk Pazarı advert.
#
#   bash ads/my-ucuzluk-pazari/miks.sh
#
# The narration is the shop's own recording and is used as it is: no speed,
# pitch, filter or per-phrase level change, only one fixed gain for the whole
# file. The music steps back while she speaks (side-chain) and the finished
# mix gets one more fixed gain to land near -14 LUFS, with a true-peak ceiling.
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT=public/ads/my-ucuzluk-pazari
OFFSET_MS=600     # timeline.ts VOICE_OFFSET
VOICE_DB=${VOICE_DB:-2.0}
MUSIC_DB=${MUSIC_DB:--1.5}
node ads/my-ucuzluk-pazari/muzik.mjs "$OUT/muzik.wav"
mix() { # $1 = final gain in dB, $2 = output
  ffmpeg -v error -y -i ads/my-ucuzluk-pazari/seslendirme.mp3 -i "$OUT/muzik.wav" -filter_complex "
    [0:a]aresample=48000,aformat=channel_layouts=stereo,volume=${VOICE_DB}dB,adelay=${OFFSET_MS}:all=1,apad=whole_dur=32.5,asplit=2[v][key];
    [1:a]volume=${MUSIC_DB}dB[m];
    [m][key]sidechaincompress=threshold=0.045:ratio=3:attack=12:release=420:makeup=1[duck];
    [v][duck]amix=inputs=2:normalize=0:duration=longest,volume=$1dB,alimiter=limit=0.84:attack=3:release=60:level=disabled,atrim=0:32.5[out]" \
    -map "[out]" -ar 48000 -c:a pcm_s16le "$2"
}
TMP=$(mktemp --suffix=.wav)
mix 0 "$TMP"
LUFS=$(ffmpeg -v info -i "$TMP" -af ebur128 -f null - 2>&1 | awk '/^ +I:/{v=$2} END{print v}')
GAIN=$(awk -v l="$LUFS" 'BEGIN{printf "%.2f", -14.0 - l}')
mix "$GAIN" "$OUT/miks.wav"
rm -f "$TMP"
ffmpeg -v info -i "$OUT/miks.wav" -af ebur128=peak=true -f null - 2>&1 | awk '/^ +I:|Peak:/{print}' | tail -2
echo "pre-gain loudness $LUFS LUFS, final gain $GAIN dB"
