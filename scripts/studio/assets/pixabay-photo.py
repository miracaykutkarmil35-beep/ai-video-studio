"""Fetch the Pixabay photograph a plate is made from.

    PIXABAY_KEY=... python scripts/studio/assets/pixabay-photo.py studio/assets/plates/maas-*.json

Plates made from Pixabay photographs are not kept in the repository (the
Pixabay Content Licence does not allow passing the files on by themselves), and
neither are their sources. This script puts the source back where the plate
config expects it, so build-plate.py can rebuild the plate.

The config names the photograph (`pixabayId`). With a `window` the 9:16 window
at that horizontal `centre` is cut from the 1280 px copy and brought to `size`;
without one the 1280 px copy is used as it is and build-plate.py crops it.
The key is read from the environment and never written anywhere.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

import cv2

ROOT = Path(__file__).resolve().parents[3]


def curl(*args: str) -> bytes:
    # Pixabay refuses Python's own HTTP client; curl with its default agent works.
    return subprocess.run(["curl", "-sf", "-m", "90", *args], check=True, capture_output=True).stdout


def main() -> None:
    key = os.environ.get("PIXABAY_KEY")
    if not key:
        raise SystemExit("PIXABAY_KEY is not set")
    for name in sys.argv[1:]:
        config = json.loads(Path(name).read_text())
        if "pixabayId" not in config:
            print(f"{config['id']}: not a Pixabay photograph, skipped")
            continue
        target = ROOT / config["source"]
        target.parent.mkdir(parents=True, exist_ok=True)
        full = target.parent / f"{config['pixabayId']}-full.jpg"
        if not full.exists():
            hit = json.loads(curl(f"https://pixabay.com/api/?key={key}&id={config['pixabayId']}"))["hits"][0]
            if hit.get("isAiGenerated"):
                raise SystemExit(f"{config['id']}: marked as AI generated on Pixabay; not used")
            full.write_bytes(curl(hit["largeImageURL"]))
        window = config.get("window")
        if window:
            image = cv2.imread(str(full))
            height, width = image.shape[:2]
            w = round(height * 9 / 16)
            x0 = round((width - w) * float(window["centre"]))
            cut = cv2.resize(image[:, x0 : x0 + w], tuple(window["size"]), interpolation=cv2.INTER_AREA)
            cv2.imwrite(str(target), cut, [cv2.IMWRITE_JPEG_QUALITY, 96])
        print(f"{config['id']}: {target.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
