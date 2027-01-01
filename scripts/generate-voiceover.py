#!/usr/bin/env python3
"""
Synthesizes the Turkish narration for "Ya Şöyle Olsaydı? - Bölüm 01" and
writes the caption timing that the film reads.

Everything runs locally and for free:
  - Voice: Piper "tr_TR-fahrettin-medium". Its training data is CC0, so the
    generated audio carries no licensing obligations.
  - Check: every take is transcribed with Whisper (small) and compared with
    the script; the first take that comes back word for word is kept. Piper
    is not deterministic, which is why the chosen takes are committed.

Outputs
  public/audio/what-if-200/voiceover.wav       35 s mono track, lines in place
  src/films/what-if-200/narration.generated.ts caption pages with timings

Usage:
    python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements.txt
    .venv/bin/python scripts/generate-voiceover.py          # new takes
    .venv/bin/python scripts/generate-voiceover.py --keep   # re-time only

Models are fetched once into .cache/ (voice 63 MB, Whisper small 610 MB).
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

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache"
OUT_WAV = ROOT / "public" / "audio" / "what-if-200" / "voiceover.wav"
OUT_TS = ROOT / "src" / "films" / "what-if-200" / "narration.generated.ts"
WORK = CACHE / "voiceover-takes"

SR = 48000
DURATION = 35.0
MAX_TAKES = 10

VOICE = "tr_TR-fahrettin-medium"
VOICE_URL = (
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/"
    "vits-piper-tr_TR-fahrettin-medium.tar.bz2"
)
WHISPER_URL = (
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/"
    "sherpa-onnx-whisper-small.tar.bz2"
)

# `at`: when the line starts in the film (seconds). `pace`: Piper length
# scale, above 1 is slower. `pages`: how the line is split into captions.
LINES = [
    {
        "at": 1.5,
        "pace": 1.1,
        "pages": ["Ya insanlar iki yüz yıl", "yaşayabilseydi?"],
    },
    {
        "at": 5.7,
        "pace": 1.12,
        "pages": ["Seksen yaş,", "hayatın yarısı bile olmazdı."],
    },
    {
        "at": 9.7,
        "pace": 1.1,
        "pages": [
            "Bir ömre birden fazla kariyer,",
            "sayısız deneyim",
            "ve yeni başlangıçlar sığabilirdi.",
        ],
    },
    {
        "at": 16.1,
        "pace": 1.14,
        "pages": ["Belki de torunlarımızın", "torunlarını tanırdık."],
    },
    {
        "at": 21.5,
        "pace": 1.08,
        "pages": [
            "Ama daha uzun yaşam,",
            "nüfus, doğal kaynaklar",
            "ve emeklilik konusunda",
            "yeni sorunlar da yaratabilirdi.",
        ],
    },
    {
        "at": 28.5,
        "pace": 1.1,
        "pages": ["Peki, daha uzun yaşamak", "gerçekten daha iyi yaşamak", "mı demek?"],
    },
    {
        "at": 32.45,
        "pace": 1.06,
        "pages": ["Sen iki yüz yıl", "yaşamak ister miydin?"],
    },
]

# Broadcast-style voice chain: rumble out, chest and presence in, gentle
# levelling.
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
NUMBER_WORDS = {"iki yüz": "200", "seksen": "80"}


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
            # Strip the archive's top-level folder.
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


def normalise(text: str) -> str:
    text = text.lower().replace("i̇", "i")
    for words, digits in NUMBER_WORDS.items():
        text = text.replace(words, digits)
    return re.sub(r"[^0-9a-zçğıöşüâîû ]", "", text).strip()


def edit_distance(a: str, b: str) -> int:
    row = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        previous, row[0] = row[0], i
        for j, cb in enumerate(b, 1):
            previous, row[j] = row[j], min(
                row[j] + 1, row[j - 1] + 1, previous + (ca != cb)
            )
    return row[-1]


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
         "--length-scale", str(pace), "--sentence-silence", "0"],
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


def trim(samples: np.ndarray, rate: int) -> np.ndarray:
    """Cut leading and trailing silence, keeping a few milliseconds of air."""
    window = int(rate * 0.01)
    frames = len(samples) // window
    level = np.sqrt(
        (samples[: frames * window].reshape(frames, window) ** 2).mean(axis=1)
    )
    voiced = np.nonzero(level > 0.012)[0]
    start = max(0, voiced[0] * window - int(rate * 0.02))
    end = min(len(samples), (voiced[-1] + 1) * window + int(rate * 0.06))
    return samples[start:end]


def pauses(samples: np.ndarray, rate: int, minimum: float = 0.09) -> list[tuple[float, float]]:
    """Silent stretches inside a line, as (start, end) seconds."""
    window = int(rate * 0.01)
    frames = len(samples) // window
    level = np.sqrt(
        (samples[: frames * window].reshape(frames, window) ** 2).mean(axis=1)
    )
    quiet = level < 0.02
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
    """Spoken length of a word. Turkish is syllable-timed, so vowels carry
    most of it."""
    syllables = sum(1 for c in word if c in VOWELS)
    consonants = sum(1 for c in word if c.isalpha() and c not in VOWELS)
    return max(1.0, syllables + 0.25 * consonants)


def estimate_words(text: str, samples: np.ndarray, rate: int) -> list[dict]:
    """First guess at word timings: phrases are anchored on the pauses the
    voice makes at commas, words are spread over each phrase by syllables."""
    duration = len(samples) / rate
    phrases = [p.strip() for p in re.split(r"(?<=,)\s", text)]
    gaps = sorted(pauses(samples, rate), key=lambda g: g[1] - g[0], reverse=True)
    gaps = sorted(gaps[: len(phrases) - 1])

    if len(gaps) == len(phrases) - 1:
        bounds = [0.0]
        for a, b in gaps:
            bounds += [a, b]
        bounds.append(duration)
        spans = [(bounds[2 * i], bounds[2 * i + 1]) for i in range(len(phrases))]
    else:
        # No clean pauses: fall back to one span for the whole line.
        phrases, spans = [text], [(0.0, duration)]

    words = []
    for phrase, (begin, end) in zip(phrases, spans):
        words += spread(phrase.split(), begin, end)
    return words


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
    for step in range(-6, 10):
        t = guess + step * 0.05
        if t < 0.15 or t > len(samples) / rate - 0.15:
            continue
        cut = int(t * rate)
        left = normalise(transcribe(recogniser, samples[:cut], rate))
        right = normalise(transcribe(recogniser, samples[cut:], rate))
        score = edit_distance(left, normalise(before)) + edit_distance(
            right, normalise(after)
        )
        scored.append((score, t))
    best = min(score for score, _ in scored)
    winners = [t for score, t in scored if score == best]
    # Several neighbouring cuts usually tie; take the one in the middle.
    return winners[len(winners) // 2]


def align_pages(recogniser, pages: list[str], samples: np.ndarray, rate: int) -> list[dict]:
    """Start and end of every caption page inside a line, with word timings."""
    text = " ".join(pages)
    duration = len(samples) / rate
    words = estimate_words(text, samples, rate)
    gaps = pauses(samples, rate)

    starts, ends = [0.0], []
    cursor = 0
    for index in range(len(pages) - 1):
        cursor += len(pages[index].split())
        t = refine_boundary(
            recogniser,
            samples,
            rate,
            words[cursor]["start"],
            " ".join(pages[: index + 1]),
            " ".join(pages[index + 1 :]),
        )
        # A boundary next to a pause snaps to it: the page ends when the
        # voice stops and the next one starts when it resumes.
        gap = next((g for g in gaps if g[0] - 0.12 <= t <= g[1] + 0.12), None)
        ends.append(gap[0] if gap else t)
        starts.append(gap[1] if gap else t)
    ends.append(duration)

    return [
        {"text": page, "start": begin, "end": end, "words": spread(page.split(), begin, end)}
        for page, begin, end in zip(pages, starts, ends)
    ]


def main() -> None:
    keep = "--keep" in sys.argv
    fetch(VOICE_URL, CACHE / "piper-fahrettin")
    WORK.mkdir(parents=True, exist_ok=True)
    recogniser = make_recogniser()

    track = np.zeros(int(SR * DURATION), dtype=np.float32)
    narration = []

    for index, line in enumerate(LINES):
        text = " ".join(line["pages"])
        wanted = normalise(text)
        chosen = WORK / f"line-{index + 1}-raw.wav"
        if keep and chosen.exists():
            heard = transcribe(recogniser, *read_wav(chosen))
            distance = edit_distance(normalise(heard), wanted)
            takes = 0
        else:
            best = None
            for take in range(MAX_TAKES):
                raw = WORK / f"line-{index + 1}-take-{take + 1}.wav"
                synthesise(text, line["pace"], raw)
                heard = transcribe(recogniser, *read_wav(raw))
                distance = edit_distance(normalise(heard), wanted)
                if best is None or distance < best[0]:
                    best = (distance, raw, heard)
                if distance == 0:
                    break
            distance, raw, heard = best
            takes = take + 1
            chosen.write_bytes(raw.read_bytes())
        status = "exact" if distance == 0 else f"{distance} characters off"
        print(f'Line {index + 1}: {status} ({takes} new takes) - "{heard}"')

        polished = WORK / f"line-{index + 1}.wav"
        polish(chosen, polished)
        samples, rate = read_wav(polished)
        samples = trim(samples, rate)
        samples *= 0.5 / np.sqrt((samples**2).mean()) * 0.2  # equal loudness
        fade = int(rate * 0.012)
        samples[:fade] *= np.linspace(0, 1, fade)
        samples[-fade:] *= np.linspace(1, 0, fade)

        start = int(line["at"] * SR)
        end = start + len(samples)
        if end > len(track):
            raise SystemExit(f"Line {index + 1} runs past the end of the film")
        track[start:end] += samples

        at = line["at"]
        pages = [
            {
                "text": page["text"],
                "start": round(at + page["start"], 3),
                "end": round(at + page["end"], 3),
                "words": [
                    {
                        "text": w["text"],
                        "start": round(at + w["start"], 3),
                        "end": round(at + w["end"], 3),
                    }
                    for w in page["words"]
                ],
            }
            for page in align_pages(recogniser, line["pages"], samples, rate)
        ]
        narration.append(
            {
                "text": text,
                "start": round(line["at"], 3),
                "end": round(line["at"] + len(samples) / rate, 3),
                "verified": distance == 0,
                "pages": pages,
            }
        )
        print(f"         {narration[-1]['start']:.2f} - {narration[-1]['end']:.2f} s")

    for a, b in zip(narration, narration[1:]):
        if a["end"] > b["start"] - 0.1:
            raise SystemExit(f"\"{a['text']}\" overlaps the next line")

    peak = float(np.abs(track).max())
    track *= 0.7 / peak  # -3 dBFS
    write_wav(OUT_WAV, track, SR)

    OUT_TS.parent.mkdir(parents=True, exist_ok=True)
    OUT_TS.write_text(
        "// Generated by scripts/generate-voiceover.py - do not edit by hand.\n"
        "// Times are seconds from the start of the film.\n"
        f"export const NARRATION = {json.dumps(narration, indent=2, ensure_ascii=False)} as const;\n"
    )
    print(f"Wrote {OUT_WAV.relative_to(ROOT)} and {OUT_TS.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
