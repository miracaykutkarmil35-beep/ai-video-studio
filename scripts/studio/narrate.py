#!/usr/bin/env python3
"""
Narration for a studio production, from its Master Film Plan.

One voice, one model, one set of settings for the whole film. Every line of
the plan is synthesised with Piper, listened to with Whisper and kept only
when it reads back as written; the lines are then laid on a single track of
the film's full length at the times the plan asks for. Nothing here knows
about render segments.

Outputs
  .cache/studio/<id>/narration.wav       mono, 48 kHz, exactly as long as the film
  studio/productions/<id>/narration.json line, page and word timings

Usage
  python scripts/studio/narrate.py <production-id> [--keep]

  --keep   reuse the takes chosen on the previous run (re-time only)

Free and local: Piper voice "tr_TR-fahrettin-medium" (trained on CC0 data),
Whisper small for the check. Models are fetched once into .cache/.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import tarfile
import urllib.request
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent.parent
CACHE = ROOT / ".cache"
SR = 48000
# Voice settings are shared by every film: one narrator for the whole series.
SETTINGS = json.loads((ROOT / "studio/config/voice.json").read_text(encoding="utf-8"))
MAX_TAKES = int(SETTINGS.get("maxTakes", 10))
MIN_GAP = float(SETTINGS.get("minGapSeconds", 0.2))
BASE_PACE = float(SETTINGS.get("pace", 1.0))
SENTENCE_SILENCE = float(SETTINGS.get("sentenceSilence", 0.12))

VOICE = "tr_TR-fahrettin-medium"
if SETTINGS.get("voice") != VOICE:
    raise SystemExit(
        f"voice.json asks for {SETTINGS.get('voice')!r}; only {VOICE!r} is installed and licence-checked."
    )
VOICE_URL = (
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/"
    "vits-piper-tr_TR-fahrettin-medium.tar.bz2"
)
WHISPER_URL = (
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/"
    "sherpa-onnx-whisper-small.tar.bz2"
)

# Broadcast-style voice chain: rumble out, chest and presence in, levelling.
VOICE_FILTER = ",".join(
    [
        "highpass=f=70",
        "equalizer=f=125:t=q:w=1.0:g=2.5",
        "equalizer=f=320:t=q:w=1.2:g=-1.5",
        "equalizer=f=4300:t=q:w=1.4:g=2.0",
        "acompressor=threshold=-22dB:ratio=3:attack=6:release=120:makeup=2",
        f"aresample={SR}",
    ]
)

VOWELS = set("aeıioöuüâîûAEIİOÖUÜ")

ONES = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"]
TENS = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"]


def number_words(n: int) -> str:
    """Turkish reading of a whole number below a billion."""
    if n == 0:
        return "sıfır"
    parts = []
    for value, name in ((1_000_000, "milyon"), (1000, "bin"), (1, "")):
        chunk = n // value % 1000
        if not chunk:
            continue
        words = []
        if chunk >= 100:
            if chunk // 100 > 1:
                words.append(ONES[chunk // 100])
            words.append("yüz")
        words.append(TENS[chunk // 10 % 10])
        words.append(ONES[chunk % 10])
        text = " ".join(w for w in words if w)
        if name == "bin" and chunk == 1:
            text = ""
        parts.append(" ".join(w for w in (text, name) if w))
    return " ".join(parts)


def normalise(text: str) -> str:
    """Canonical form for comparing what was written with what was heard."""
    text = text.replace("İ", "i").replace("I", "ı").lower().replace("i̇", "i")
    text = re.sub(r"(\d)\.(\d{3})", r"\1\2", text)
    text = re.sub(r"\d+", lambda m: " " + number_words(int(m.group())) + " ", text)
    text = text.replace("roche", "roş")
    text = re.sub(r"[^a-zçğıöşüâîû ]", "", text)
    return re.sub(r"\s+", "", text)


def edit_distance(a: str, b: str) -> int:
    row = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        previous, row[0] = row[0], i
        for j, cb in enumerate(b, 1):
            previous, row[j] = row[j], min(
                row[j] + 1, row[j - 1] + 1, previous + (ca != cb)
            )
    return row[-1]


def fetch(url: str, target: Path) -> None:
    if target.exists():
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    archive = target.parent / (target.name + ".tar.bz2")
    print(f"Downloading {url} ...")
    urllib.request.urlretrieve(url, archive)
    target.mkdir()
    with tarfile.open(archive) as tar:
        for member in tar.getmembers():
            member.name = "/".join(member.name.split("/")[1:])
            if member.name:
                tar.extract(member, target, filter="data")
    archive.unlink()


def read_wav(path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(path)) as w:
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
        if w.getnchannels() == 2:
            data = data.reshape(-1, 2).mean(axis=1)
        return data.astype(np.float32) / 32768, w.getframerate()


def write_wav(path: Path, samples: np.ndarray, rate: int) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(samples, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm.tobytes())


def make_recogniser():
    import sherpa_onnx

    model = CACHE / "whisper-small"
    fetch(WHISPER_URL, model)
    return sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=str(model / "small-encoder.int8.onnx"),
        decoder=str(model / "small-decoder.int8.onnx"),
        tokens=str(model / "small-tokens.txt"),
        language="tr",
        task="transcribe",
        num_threads=4,
    )


def transcribe(recogniser, samples: np.ndarray, rate: int) -> str:
    # Whisper drops the last syllable of clips that end without a pause.
    padding = np.zeros(int(rate * 0.5), dtype=np.float32)
    stream = recogniser.create_stream()
    stream.accept_waveform(rate, np.concatenate([padding, samples, padding]))
    recogniser.decode_stream(stream)
    return stream.result.text.strip()


def synthesise(text: str, pace: float, target: Path) -> None:
    model = CACHE / "piper-fahrettin" / f"{VOICE}.onnx"
    subprocess.run(
        [sys.executable, "-m", "piper", "-m", str(model), "-f", str(target),
         "--length-scale", str(round(pace * BASE_PACE, 3)),
         "--sentence-silence", str(SENTENCE_SILENCE)],
        input=text.encode(),
        check=True,
        capture_output=True,
    )


def polish(source: Path, target: Path) -> None:
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(source),
         "-af", VOICE_FILTER, "-ac", "1", str(target)],
        check=True,
    )


def levels(samples: np.ndarray, rate: int) -> np.ndarray:
    window = int(rate * 0.01)
    frames = len(samples) // window
    return np.sqrt((samples[: frames * window].reshape(frames, window) ** 2).mean(axis=1))


def trim(samples: np.ndarray, rate: int) -> np.ndarray:
    """Cut leading and trailing silence, keeping a few milliseconds of air."""
    window = int(rate * 0.01)
    voiced = np.nonzero(levels(samples, rate) > 0.012)[0]
    start = max(0, voiced[0] * window - int(rate * 0.02))
    end = min(len(samples), (voiced[-1] + 1) * window + int(rate * 0.06))
    return samples[start:end]


def pauses(samples: np.ndarray, rate: int, minimum: float = 0.08) -> list[tuple[float, float]]:
    """Silent stretches inside a line, as (start, end) seconds."""
    quiet = levels(samples, rate) < 0.02
    found, begin = [], None
    for i, q in enumerate(quiet):
        if q and begin is None:
            begin = i
        elif not q and begin is not None:
            if (i - begin) * 0.01 >= minimum and begin > 0:
                found.append((begin * 0.01, i * 0.01))
            begin = None
    return found


def weight(word: str) -> float:
    """Spoken length of a word. Turkish is syllable-timed: vowels carry it."""
    spoken = re.sub(r"\d+", lambda m: number_words(int(m.group())), word.replace(".", ""))
    syllables = sum(1 for c in spoken if c in VOWELS)
    consonants = sum(1 for c in spoken if c.isalpha() and c not in VOWELS)
    return max(1.0, syllables + 0.25 * consonants)


def spread(tokens: list[str], begin: float, end: float) -> list[dict]:
    total = sum(weight(t) for t in tokens)
    words, cursor = [], begin
    for token in tokens:
        length = (end - begin) * weight(token) / total
        words.append({"text": token, "start": cursor, "end": cursor + length})
        cursor += length
    return words


def refine_boundary(recogniser, samples, rate, guess: float, before: str, after: str) -> float:
    """Finds where one caption page ends and the next begins by listening:
    the line is cut at candidate times around the guess, both halves are
    transcribed, and the cut whose halves read most like the two texts wins."""
    scored = []
    for step in range(-5, 8):
        t = guess + step * 0.06
        if t < 0.15 or t > len(samples) / rate - 0.15:
            continue
        cut = int(t * rate)
        left = normalise(transcribe(recogniser, samples[:cut], rate))
        right = normalise(transcribe(recogniser, samples[cut:], rate))
        score = edit_distance(left, normalise(before)) + edit_distance(right, normalise(after))
        scored.append((score, t))
    if not scored:
        return guess
    best = min(score for score, _ in scored)
    winners = [t for score, t in scored if score == best]
    return winners[len(winners) // 2]


def align_pages(recogniser, pages: list[str], samples: np.ndarray, rate: int) -> list[dict]:
    """Start and end of every caption page inside a line, with word timings."""
    duration = len(samples) / rate
    words = spread(" ".join(pages).split(), 0.0, duration)
    gaps = pauses(samples, rate)

    starts, ends = [0.0], []
    cursor = 0
    for index in range(len(pages) - 1):
        cursor += len(pages[index].split())
        guess = words[cursor]["start"]
        punctuated = pages[index].rstrip()[-1] in ",;:."
        # Where the voice pauses at punctuation, the pause is the boundary.
        near = [g for g in gaps if abs((g[0] + g[1]) / 2 - guess) < 0.45]
        if punctuated and near:
            gap = max(near, key=lambda g: g[1] - g[0])
            ends.append(gap[0])
            starts.append(gap[1])
            continue
        t = refine_boundary(
            recogniser, samples, rate, guess,
            " ".join(pages[: index + 1]), " ".join(pages[index + 1 :]),
        )
        gap = next((g for g in gaps if g[0] - 0.1 <= t <= g[1] + 0.1), None)
        ends.append(gap[0] if gap else t)
        starts.append(gap[1] if gap else t)
    ends.append(duration)

    return [
        {"text": page, "start": begin, "end": end, "words": spread(page.split(), begin, end)}
        for page, begin, end in zip(pages, starts, ends)
    ]


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        raise SystemExit("Usage: narrate.py <production-id> [--keep]")
    production = args[0]
    keep = "--keep" in sys.argv
    plan = json.loads((ROOT / "studio" / "productions" / production / "plan.json").read_text())
    duration = float(plan["format"]["durationSeconds"])
    work = CACHE / "studio" / production
    takes_dir = work / "takes"
    takes_dir.mkdir(parents=True, exist_ok=True)

    fetch(VOICE_URL, CACHE / "piper-fahrettin")
    recogniser = make_recogniser()

    track = np.zeros(int(SR * duration), dtype=np.float32)
    lines_out, pages_out = [], []
    cursor = 0.0
    problems = []

    for line in plan["narration"]["lines"]:
        display = " ".join(line["pages"])
        spoken = line.get("spoken") or display
        wanted = normalise(spoken)
        tolerance = max(1, round(len(wanted) * 0.04))
        chosen = takes_dir / f"{line['id']}-raw.wav"
        meta = takes_dir / f"{line['id']}.json"
        pace = float(line.get("pace", 1.0))
        signature = {"spoken": spoken, "pace": pace}

        saved = json.loads(meta.read_text()) if chosen.exists() and meta.exists() else None
        if saved and saved.get("signature") != signature:
            saved = None
        # --keep reuses a previous take that read back exactly; anything less
        # gets another round, and only replaces the old take if it is better.
        if keep and saved and (saved["distance"] == 0 or "--keep-all" in sys.argv):
            heard, distance, takes = saved["heard"], saved["distance"], 0
        else:
            best = None
            for take in range(MAX_TAKES):
                raw = takes_dir / f"{line['id']}-take-{take + 1}.wav"
                synthesise(spoken, pace, raw)
                heard = transcribe(recogniser, *read_wav(raw))
                distance = edit_distance(normalise(heard), wanted)
                if best is None or distance < best[0]:
                    best = (distance, raw, heard)
                if distance == 0:
                    break
            distance, raw, heard = best
            takes = take + 1
            if keep and saved and saved["distance"] <= distance:
                heard, distance = saved["heard"], saved["distance"]
            else:
                chosen.write_bytes(raw.read_bytes())
                meta.write_text(json.dumps({"signature": signature, "heard": heard, "distance": distance}, ensure_ascii=False))
        verified = distance <= tolerance
        if not verified:
            problems.append(f"{line['id']}: heard \"{heard}\" ({distance} characters off)")

        polished = takes_dir / f"{line['id']}.wav"
        polish(chosen, polished)
        samples, rate = read_wav(polished)
        samples = trim(samples, rate)
        samples *= 0.1 / np.sqrt((samples**2).mean())  # equal loudness per line
        fade = int(rate * 0.012)
        samples[:fade] *= np.linspace(0, 1, fade)
        samples[-fade:] *= np.linspace(1, 0, fade)

        at = max(float(line["at"]), cursor)
        length = len(samples) / rate
        if at + length > duration - 0.1:
            problems.append(f"{line['id']}: runs past the end of the film ({at + length:.2f} s)")
            length = max(0.0, duration - at)
            samples = samples[: int(length * rate)]
        start = int(at * SR)
        track[start : start + len(samples)] += samples
        drift = at - float(line["at"])
        cursor = at + length + MIN_GAP
        status = "ok" if verified else "CHECK"
        print(
            f"{line['id']} {at:6.2f}-{at + length:6.2f} s"
            f"{f' (+{drift:.2f} late)' if drift > 0.01 else ''} [{status}, {takes} takes] {heard}"
        )

        lines_out.append(
            {
                "id": line["id"],
                "startMs": round(at * 1000),
                "endMs": round((at + length) * 1000),
                "verified": bool(verified),
                "heard": heard,
            }
        )
        for page in align_pages(recogniser, line["pages"], samples, rate):
            pages_out.append(
                {
                    "lineId": line["id"],
                    "text": page["text"],
                    "startMs": round((at + page["start"]) * 1000),
                    "endMs": round((at + page["end"]) * 1000),
                    "words": [
                        {
                            "text": w["text"],
                            "startMs": round((at + w["start"]) * 1000),
                            "endMs": round((at + w["end"]) * 1000),
                        }
                        for w in page["words"]
                    ],
                }
            )

    write_wav(work / "narration.wav", track, SR)
    out = ROOT / "studio" / "productions" / production / "narration.json"
    out.write_text(
        json.dumps(
            {
                "voice": f"piper:{VOICE}",
                "durationSeconds": duration,
                "lines": lines_out,
                "pages": pages_out,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n"
    )
    speech = sum(l["endMs"] - l["startMs"] for l in lines_out) / 1000
    print(f"Narration: {speech:.1f} s of speech in a {duration:.0f} s film -> {out.relative_to(ROOT)}")
    if problems:
        print("PROBLEMS:\n  " + "\n  ".join(problems))
        raise SystemExit(2)


if __name__ == "__main__":
    main()
