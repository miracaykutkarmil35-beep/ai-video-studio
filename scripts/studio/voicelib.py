#!/usr/bin/env python3
"""
Shared voice tools: synthesis providers, listening back, timing.

Used by narrate.py (a film's narration) and voice-samples.py (the samples
the panel plays). Original header of the narration step follows.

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

import base64
import json
import os
import re
import subprocess
import sys
import tarfile
import urllib.error
import urllib.request
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent.parent
CACHE = ROOT / ".cache"
SR = 48000
# Voice settings are shared by every film: one narrator for the whole series.
SETTINGS = json.loads((ROOT / "studio/config/voice.json").read_text(encoding="utf-8"))
CATALOGUE = json.loads((ROOT / "studio/config/voices.json").read_text(encoding="utf-8"))["voices"]
MAX_TAKES = int(SETTINGS.get("maxTakes", 10))
MIN_GAP = float(SETTINGS.get("minGapSeconds", 0.2))
BASE_PACE = float(SETTINGS.get("pace", 1.0))
SENTENCE_SILENCE = float(SETTINGS.get("sentenceSilence", 0.12))
STYLE = SETTINGS.get("styles", {}).get(SETTINGS.get("style", ""), {})
PIPER_URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-{model}.tar.bz2"
GEMINI_HOST = "https://generativelanguage.googleapis.com/v1beta"
# Names a plan written before the catalogue may carry.
LEGACY_VOICES = {"piper:tr_TR-fahrettin-medium": "piper-fahrettin"}


class VoiceUnavailable(Exception):
    """The voice cannot be used here; the message says what is missing."""


def voice_by_id(voice_id: str) -> dict:
    voice_id = LEGACY_VOICES.get(voice_id, voice_id)
    for voice in CATALOGUE:
        if voice["id"] == voice_id:
            return voice
    raise SystemExit(f"Unknown voice {voice_id!r}; see studio/config/voices.json")


def availability(voice: dict) -> str | None:
    """None when the voice can be synthesised here, else the reason."""
    if voice["engine"] == "gemini" and not os.environ.get("GEMINI_API_KEY"):
        return "GEMINI_API_KEY tanımlı değil"
    if voice["engine"] == "supplied":
        return None  # the recording itself is checked when a film asks for it
    if voice["engine"] not in ("piper", "gemini"):
        return f"{voice['engine']} motoru bu hatta kurulu değil"
    return None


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


def synthesise(voice: dict, text: str, pace: float, target: Path) -> None:
    """One utterance in the given voice. Pace is applied by the model while
    it speaks (above 1 is slower); audio is never time-stretched afterwards."""
    reason = availability(voice)
    if reason:
        raise VoiceUnavailable(reason)
    if voice["engine"] == "piper":
        folder = CACHE / f"piper-{voice['model'].split('-')[1]}"
        fetch(PIPER_URL.format(model=voice["model"]), folder)
        subprocess.run(
            [sys.executable, "-m", "piper", "-m", str(folder / f"{voice['model']}.onnx"),
             "-f", str(target),
             "--length-scale", str(round(pace * BASE_PACE * float(STYLE.get("piperPace", 1.0)), 3)),
             "--sentence-silence", str(SENTENCE_SILENCE)],
            input=text.encode(),
            check=True,
            capture_output=True,
        )
        return
    synthesise_gemini(voice, text, pace, target)


def count_request(voice_id: str) -> None:
    """Hosted voices have a daily free limit; every request is put on record
    so the panel can show how much of it is used."""
    from datetime import datetime, timezone

    ledger = ROOT / "studio" / "state" / "tts-usage.json"
    usage = json.loads(ledger.read_text()) if ledger.exists() else {}
    day = usage.setdefault(datetime.now(timezone.utc).strftime("%Y-%m-%d"), {})
    day[voice_id] = day.get(voice_id, 0) + 1
    ledger.write_text(json.dumps(usage, indent=2) + "\n")


def synthesise_gemini(voice: dict, text: str, pace: float, target: Path) -> None:
    """Gemini API speech generation: the whole text in one performance."""
    tempo = pace * BASE_PACE
    direction = STYLE.get("direction", "Sakin ve güven veren bir belgesel anlatıcısı gibi oku.")
    if tempo > 1.04:
        direction += " Tempoyu biraz ağır tut."
    elif tempo < 0.96:
        direction += " Tempoyu biraz canlı tut."
    body = {
        "contents": [{"parts": [{"text": f"{direction}\n\n{text}"}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice["voice"]}}},
        },
    }
    request = urllib.request.Request(
        f"{GEMINI_HOST}/models/{voice['model']}:generateContent",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]},
    )
    count_request(voice["id"])
    try:
        with urllib.request.urlopen(request, timeout=300) as response:
            reply = json.loads(response.read())
    except urllib.error.HTTPError as error:
        detail = error.read().decode(errors="replace")[:400]
        if error.code == 429:
            raise VoiceUnavailable(f"Gemini kotası doldu (429): {detail}") from error
        raise VoiceUnavailable(f"Gemini isteği reddedildi ({error.code}): {detail}") from error
    part = reply["candidates"][0]["content"]["parts"][0]["inlineData"]
    rate = int(re.search(r"rate=(\d+)", part.get("mimeType", "")).group(1)) if "rate=" in part.get("mimeType", "") else 24000
    pcm = np.frombuffer(base64.b64decode(part["data"]), dtype=np.int16).astype(np.float32) / 32768
    write_wav(target, pcm, rate)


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


def listen_for_words(recogniser, tokens: list[str], samples: np.ndarray, rate: int, begin: float, end: float) -> list[dict]:
    """Word timings inside one caption page, measured by listening. Each
    boundary starts from the syllable estimate; the page is then cut at a few
    times around it and the cut whose beginning reads most like the words
    before the boundary wins. A boundary never moves more than 0.18 s from
    its estimate, so a mishearing cannot throw the captions off."""
    words = spread(tokens, begin, end)
    floor = begin
    for index in range(1, len(tokens)):
        estimate = words[index]["start"]
        wanted = normalise(" ".join(tokens[:index]))
        scored = []
        for step in range(-3, 4):
            t = estimate + step * 0.06
            if t < floor + 0.1 or t > end - 0.1:
                continue
            heard = normalise(transcribe(recogniser, samples[int(begin * rate) : int(t * rate)], rate))
            scored.append((edit_distance(heard, wanted), t))
        if scored:
            best = min(score for score, _ in scored)
            winners = [t for score, t in scored if score == best]
            estimate = winners[len(winners) // 2]
        estimate = min(max(estimate, floor + 0.1), end - 0.1) if end - floor > 0.25 else estimate
        words[index - 1]["end"] = words[index]["start"] = estimate
        floor = estimate
    return words


def align_pages(recogniser, pages: list[str], samples: np.ndarray, rate: int, listen: bool = False) -> list[dict]:
    """Start and end of every caption page inside a line, with word timings.
    With `listen`, the word timings are measured (slower); otherwise they are
    spread over the page by syllable weight."""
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
        {
            "text": page, "start": begin, "end": end,
            "words": listen_for_words(recogniser, page.split(), samples, rate, begin, end)
            if listen else spread(page.split(), begin, end),
        }
        for page, begin, end in zip(pages, starts, ends)
    ]




def median_pitch(samples: np.ndarray, rate: int) -> float:
    """Median fundamental frequency of the voiced parts, in Hz."""
    step = int(rate * 0.02)
    size = int(rate * 0.04)
    found = []
    for start in range(0, len(samples) - size, step):
        frame = samples[start : start + size]
        if np.sqrt((frame**2).mean()) < 0.03:
            continue
        frame = frame - frame.mean()
        corr = np.correlate(frame, frame, "full")[size - 1 :]
        low, high = int(rate / 320), int(rate / 60)
        lag = low + int(np.argmax(corr[low:high]))
        if corr[lag] > 0.45 * corr[0]:
            found.append(rate / lag)
    return float(np.median(found)) if found else 0.0
