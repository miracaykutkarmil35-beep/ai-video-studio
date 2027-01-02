#!/usr/bin/env python3
"""
Measures the owner's narration recording for an episode.

The recording is the master: it is never sped up, slowed down or filtered.
This script only listens to it. It finds where each line of the plan is
spoken (at the narrator's own pauses), checks with speech recognition that
the recording says what the plan says, measures when every word starts, and
writes bolum-NN.ses.json. The picture and the subtitles are then fitted to
those times (conform.ts); the voice is not fitted to the picture.

  dizi/diziler/<dizi>/ses/bolum-NN.mp3   the recording (ElevenLabs export)
  dizi/diziler/<dizi>/bolum-NN.ses.json  line and word times, on the film's clock

Usage
  .venv/bin/python scripts/dizi/sesle.py <dizi> <bölüm> [recording] [--cikti=<file>]

--cikti writes the result somewhere else (used to test this script without
touching an episode).

Needs scripts/studio/requirements.txt (sherpa-onnx, numpy); CPU only.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "studio"))

from voicelib import (  # noqa: E402
    ROOT, SR, edit_distance, levels, listen_for_words, make_recogniser,
    normalise, pauses, read_wav, transcribe, weight,
)

# The first word lands this long after the film starts: the hook is spoken
# at once, but not on the very first frame.
LEAD = 0.35
# Picture kept after the last word (CLAUDE.md: at least 1.5 s).
TAIL = 2.4


def cut_points(samples: np.ndarray, rate: int, texts: list[str]):
    """Where the recording is cut into the plan's lines, at the narrator's own
    pauses: (first, cuts, last, gaps), each cut being the pause (start, end)
    between two lines. None when the pauses do not line up with the lines."""
    total = len(samples) / rate
    voiced = np.nonzero(levels(samples, rate) > 0.012)[0]
    first = max(0.0, voiced[0] * 0.01 - 0.02)
    last = min(total, voiced[-1] * 0.01 + 0.25)
    if len(texts) == 1:
        return first, [], last, []
    weights = [sum(weight(w) for w in t.split()) for t in texts]
    gaps = [g for g in pauses(samples, rate, minimum=0.14) if g[0] > first and g[1] < last]
    spoken = last - first
    cuts, running = [], 0.0
    for index in range(len(texts) - 1):
        running += weights[index]
        expected = first + spoken * running / sum(weights)
        candidates = [g for g in gaps if not cuts or g[0] > cuts[-1][1]]
        if not candidates:
            return None
        # The longest pause near where the sentence should end.
        best = max(candidates, key=lambda g: (g[1] - g[0]) - 0.35 * abs((g[0] + g[1]) / 2 - expected))
        if abs((best[0] + best[1]) / 2 - expected) > max(2.5, spoken * 0.08):
            return None
        cuts.append(best)
    return first, cuts, last, gaps


def spans(first: float, cuts: list, last: float) -> list[tuple[float, float]]:
    edges = [first] + [c for cut in cuts for c in cut] + [last]
    return [(edges[i * 2], edges[i * 2 + 1]) for i in range(len(cuts) + 1)]


def settle(recogniser, samples, rate, texts, first, cuts, last, gaps) -> list:
    """Moves a cut to the neighbouring pause when the words heard on its two
    sides fit the plan better there. A narrator may pause longer after a
    colon inside a line than between two lines; the first guess, which goes
    by the length of the pause, then cuts one pause too late or too early."""
    heard: dict[tuple[float, float], str] = {}

    def miss(index: int, span: tuple[float, float]) -> int:
        if span not in heard:
            piece = samples[int(span[0] * rate) : int(span[1] * rate)]
            heard[span] = transcribe(recogniser, piece, rate)
        return edit_distance(normalise(heard[span]), normalise(texts[index]))

    cuts = list(cuts)
    for index in range(len(cuts)):
        def cost(candidate) -> int:
            trial = cuts[:index] + [candidate] + cuts[index + 1 :]
            parts = spans(first, trial, last)
            return miss(index, parts[index]) + miss(index + 1, parts[index + 1])

        current = cost(cuts[index])
        if current <= 0.1 * len(normalise(texts[index] + texts[index + 1])):
            continue
        low = cuts[index - 1][1] if index else first
        high = cuts[index + 1][0] if index + 1 < len(cuts) else last
        place = gaps.index(cuts[index])
        for other in (place - 1, place + 1):
            if 0 <= other < len(gaps) and low < gaps[other][0] and gaps[other][1] < high:
                trial = cost(gaps[other])
                if trial < current:
                    current, cuts[index] = trial, gaps[other]
    return cuts


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2:
        raise SystemExit("Usage: sesle.py <dizi> <bölüm> [recording]")
    dizi, bolum = args[0], int(args[1])
    stem = f"bolum-{bolum:02d}"
    folder = ROOT / "dizi" / "diziler" / dizi
    plan = json.loads((folder / f"{stem}.src.json").read_text(encoding="utf-8"))
    recording = Path(args[2]).resolve() if len(args) > 2 else folder / "ses" / f"{stem}.mp3"
    if not recording.exists():
        raise SystemExit(f"Kayıt bulunamadı: {recording}. Başka bir sesle üretim yapılmadı.")

    work = ROOT / ".cache" / "dizi" / "work" / dizi / stem
    work.mkdir(parents=True, exist_ok=True)
    decoded = work / "kayit.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(recording), "-ac", "1", "-ar", str(SR), str(decoded)],
        check=True,
    )
    samples, rate = read_wav(decoded)
    lines = plan["anlatim"]
    texts = [line.get("spoken") or line["text"] for line in lines]
    found = cut_points(samples, rate, texts)
    if found is None:
        raise SystemExit(
            "Kayıttaki duraklamalar plandaki satırlarla eşleşmiyor. "
            "Plandaki metin, kayıtta söylenen metinle aynı olmalı."
        )

    recogniser = make_recogniser()
    first, between, last, gaps = found
    between = settle(recogniser, samples, rate, texts, first, between, last, gaps)
    cuts = spans(first, between, last)
    offset = LEAD - cuts[0][0]
    out, problems = [], []
    for line, text, (begin, end) in zip(lines, texts, cuts):
        piece = samples[int(begin * rate) : int(end * rate)]
        heard = transcribe(recogniser, piece, rate)
        distance = edit_distance(normalise(heard), normalise(text))
        share = distance / max(1, len(normalise(text)))
        if share > 0.3:
            problems.append(f"{line['id']}: duyulan “{heard}”, beklenen “{text}”")
        # Word times are measured on the spoken form, then laid on the words
        # the subtitles show (the two differ only where a number is spelled).
        shown = line["text"].split()
        said = text.split()
        timed = listen_for_words(recogniser, said, piece, rate, 0.0, len(piece) / rate)
        if len(shown) != len(said):
            # Spread the measured stretch over the shown words by their weight.
            total = sum(weight(w) for w in shown)
            cursor, length = 0.0, len(piece) / rate
            timed = []
            for word in shown:
                span = length * weight(word) / total
                timed.append({"start": cursor, "end": cursor + span})
                cursor += span
        out.append({
            **line,
            "start": round(begin + offset, 3),
            "end": round(end + offset, 3),
            "heard": heard,
            "words": [
                {"word": word, "start": round(begin + offset + t["start"], 3), "end": round(begin + offset + t["end"], 3)}
                for word, t in zip(shown, timed)
            ],
        })
        print(f"{line['id']}  {begin + offset:6.2f}-{end + offset:6.2f}  {heard}")

    if problems:
        raise SystemExit("Kayıt plandaki metni söylemiyor:\n  " + "\n  ".join(problems))

    film = out[-1]["end"] + TAIL
    result = {
        "source": str(recording.relative_to(ROOT)) if recording.is_relative_to(ROOT) else recording.name,
        "recordingSeconds": round(len(samples) / rate, 3),
        # Film time = recording time + offset.
        "offset": round(offset, 3),
        "filmSeconds": round(film, 3),
        "wordTiming": "listened",
        "lines": out,
    }
    custom = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--cikti=")), None)
    target = Path(custom).resolve() if custom else folder / f"{stem}.ses.json"
    target.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{target}: {len(out)} satır, film {film:.1f} sn")
    if film > 60 or film < 45:
        print(f"UYARI: film {film:.1f} sn olur; hedef 45-60 sn. Ses hızlandırılmaz: metin kısaltılmalı ya da uzatılmalı.")


if __name__ == "__main__":
    main()
