#!/usr/bin/env bash
# Downloads what the character builder needs. Only needed to build a NEW
# character: the finished models in public/dizi/characters/ are committed, so
# producing episodes needs none of this.
#
#   - MakeHuman "system assets" pack (skins, hair, clothes, eyes). Licence: CC0.
#     https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/
#   - MPFB2, the Blender add-on that assembles a human from them. GPL-3.0 code,
#     used as a build tool only; none of it is shipped with the films.
#   - MakeHuman, for its CC0 targets and face pose units.
#   - Blender as a Python module (bpy) in its own virtual environment.
#
# Usage: scripts/dizi/blender/fetch_assets.sh
set -euo pipefail
root="$(cd "$(dirname "$0")/../../.." && pwd)"
cache="$root/.cache/dizi"
mkdir -p "$cache"

if [ ! -d "$cache/mh-assets/skins" ]; then
  curl -fL --retry 3 -o "$cache/system-assets.zip" \
    "https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip"
  mkdir -p "$cache/mh-assets"
  unzip -q -o "$cache/system-assets.zip" -d "$cache/mh-assets"
  rm "$cache/system-assets.zip"
fi

[ -d "$cache/mpfb2" ] || git clone --depth 1 https://github.com/makehumancommunity/mpfb2 "$cache/mpfb2"
[ -d "$cache/makehuman" ] || git clone --depth 1 https://github.com/makehumancommunity/makehuman "$cache/makehuman"

if [ ! -x "$cache/bl/bin/python" ]; then
  python3 -m venv "$cache/bl"
  "$cache/bl/bin/pip" install -q bpy pillow
fi

echo "Hazır. Karakter üretmek için:"
echo "  $cache/bl/bin/python scripts/dizi/blender/build_character.py dizi/kutuphane/karakterler/<id>.json"
