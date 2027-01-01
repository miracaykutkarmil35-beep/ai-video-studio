"""Stills for the M&Y Ucuzluk Pazarı advert that are not depth plates.

    python ads/my-ucuzluk-pazari/hazirla.py [tabela] [fiyat] [sahip]

Both are cut from photographs the shop supplied; nothing is generated and
nothing is added. Written to public/ads/my-ucuzluk-pazari/:

  tabela.png       the real shop sign, straightened (the brand mark as it is)
  renkler.json     brand colours measured from the sign
  (fiyat)          blurs the price figure on the one price card the street
                   plate shows (public/studio/plates/my-sokak.jpg); run it
                   after that plate is built
  ozel/sahip.png   the shop owner cut out of his photograph (alpha matte).
                   Enlarged twice with Lanczos only: no face model, no
                   generative upscaling, nothing about him is altered.
                   Private: neither the photograph nor the cut-out is in
                   the repository.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(__file__).resolve().parent / "kaynak"
# The owner's portrait is private material and is not in the repository.
PRIVATE = Path(__file__).resolve().parent / "ozel"
OUT = ROOT / "public" / "ads" / "my-ucuzluk-pazari"

def sign() -> None:
    photo = cv2.imread(str(SRC / "s2-05-karsidan-gunesli-cephe.jpg"))
    x0, y0 = 300, 0
    area = photo[y0:200, x0:1430]
    hsv = cv2.cvtColor(area, cv2.COLOR_BGR2HSV)
    # The board: white ground, plus the yellow and blue of the mark on it.
    white = (hsv[:, :, 2] > 165) & (hsv[:, :, 1] < 70)
    mask = cv2.morphologyEx(white.astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    board = max(contours, key=cv2.contourArea)
    hull = cv2.convexHull(board)
    quad = cv2.approxPolyDP(hull, 0.02 * cv2.arcLength(hull, True), True).reshape(-1, 2).astype(np.float32)
    if len(quad) != 4:
        quad = cv2.boxPoints(cv2.minAreaRect(board)).astype(np.float32)
    # Order: top-left, top-right, bottom-right, bottom-left.
    s, d = quad.sum(axis=1), quad[:, 0] - quad[:, 1]
    tl, br, tr, bl = quad[s.argmin()], quad[s.argmax()], quad[d.argmax()], quad[d.argmin()]
    width = int(round((np.linalg.norm(tr - tl) + np.linalg.norm(br - bl)) / 2))
    height = int(round((np.linalg.norm(bl - tl) + np.linalg.norm(br - tr)) / 2))
    scale = 2
    target = np.float32([[0, 0], [width * scale, 0], [width * scale, height * scale], [0, height * scale]])
    flat = cv2.warpPerspective(area, cv2.getPerspectiveTransform(np.float32([tl, tr, br, bl]), target),
                               (width * scale, height * scale), flags=cv2.INTER_LANCZOS4)
    # The board's outline is hidden by the awning at one corner, so the first
    # pass leaves the lettering on a slope that closes towards the right. The
    # top and bottom edges of the M&Y mark and of the lettering were read off
    # the straightened picture by hand; each column is slid and stretched
    # vertically until both lines are level. Widths are left alone.
    if flat.shape[:2] == (398, 2258):
        xs = np.arange(flat.shape[1], dtype=np.float32)
        top = 33 + 0.047 * (xs - 137)
        bottom = 300 + 0.0174 * (xs - 142)
        rows = np.arange(flat.shape[0], dtype=np.float32)[:, None]
        map_y = top[None, :] + (rows - 40) / 262 * (bottom - top)[None, :]
        map_x = np.repeat(xs[None, :], flat.shape[0], axis=0)
        flat = cv2.remap(flat, map_x, map_y.astype(np.float32), cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    cv2.imwrite(str(OUT / "tabela.png"), flat)
    # Brand colours: the medians of the saturated yellow and blue of the mark.
    mark = cv2.cvtColor(flat[:, : int(flat.shape[1] * 0.34)], cv2.COLOR_BGR2HSV).reshape(-1, 3)
    bgr = flat[:, : int(flat.shape[1] * 0.34)].reshape(-1, 3)
    yellow = bgr[(mark[:, 0] > 18) & (mark[:, 0] < 34) & (mark[:, 1] > 150) & (mark[:, 2] > 150)]
    blue = bgr[(mark[:, 0] > 105) & (mark[:, 0] < 130) & (mark[:, 1] > 110)]
    hexa = lambda px: "#%02x%02x%02x" % tuple(int(v) for v in np.median(px, axis=0)[::-1])
    colours = dict(yellow=hexa(yellow), blue=hexa(blue), sign=[flat.shape[1], flat.shape[0]])
    (OUT / "renkler.json").write_text(json.dumps(colours, indent=2) + "\n")
    print("tabela", flat.shape[1], flat.shape[0], colours)


def price() -> None:
    """Soften the one price that the street plate shows.

    The photographs are not dated, so a price in them may no longer hold.
    Every other shot is framed to leave price cards out; the street view
    cannot be, so the figure on its card is blurred. The card itself, the
    product name on it and everything around it stay as photographed.
    """
    path = ROOT / "public" / "studio" / "plates" / "my-sokak.jpg"
    plate = cv2.imread(str(path))
    x0, y0, x1, y1 = 604, 1024, 658, 1042
    soft = cv2.GaussianBlur(plate, (0, 0), 5.0)
    mask = np.zeros(plate.shape[:2], np.float32)
    mask[y0:y1, x0:x1] = 1.0
    mask = cv2.GaussianBlur(mask, (0, 0), 2.0)[..., None]
    out = plate * (1 - mask) + soft * mask
    cv2.imwrite(str(path), out.astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 96])
    print(f"price figure softened in {path.name}")


def owner() -> None:
    from rembg import new_session, remove

    photo = cv2.imread(str(PRIVATE / "magaza-sahibi.png"))[:, 200:720]
    big = cv2.resize(photo, None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4)
    matte = remove(cv2.cvtColor(big, cv2.COLOR_BGR2RGB), session=new_session("u2net_human_seg"),
                   alpha_matting=True, alpha_matting_foreground_threshold=240,
                   alpha_matting_background_threshold=15, alpha_matting_erode_size=6)[:, :, 3]
    ys, xs = np.where(matte > 8)
    x0, x1, y0 = xs.min(), xs.max() + 1, ys.min()
    cut = np.dstack([big, matte])[y0:, x0:x1]
    (OUT / "ozel").mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(OUT / "ozel" / "sahip.png"), cut)
    print("sahip", cut.shape[1], cut.shape[0])


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    steps = {"tabela": sign, "fiyat": price, "sahip": owner}
    for name in sys.argv[1:] or steps:
        steps[name]()
