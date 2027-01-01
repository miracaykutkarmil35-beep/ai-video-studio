#!/usr/bin/env python3
"""
Narration for a studio production, from its Master Film Plan.

One narrator for the whole film. The text is performed at the voice's own
natural pace and is never sped up or slowed down afterwards: when it does
not fit the film, this step fails and the text has to be edited.

  - A voice that can perform a whole script (Gemini) reads the film in one
    take; the take is cut at its own pauses into the plan's lines.
  - A voice that works sentence by sentence (Piper) reads each line; every
    take is listened to with Whisper and kept only when it reads back as
    written.

Lines are laid on one track of the film's full length. A line starts at its
`at` time or, when it has none, a natural pause after the line before it.
The measured timings are written to narration.json; the picture is then
conformed to them (conform.ts), not the other way round.

Outputs
  .cache/studio/<id>/narration.wav       mono, 48 kHz, exactly as long as the film
  studio/productions/<id>/narration.json line, page and word timings

Usage
  python scripts/studio/narrate.py <production-id> [--keep] [--voice <id>]
"""

from __future__ import annotations

import json
import sys

import numpy as np

from voicelib import (
    BASE_PACE, CACHE, MAX_TAKES, MIN_GAP, ROOT, SETTINGS, SR, VoiceUnavailable,
    align_pages, edit_distance, levels, make_recogniser, normalise, pauses,
    availability, polish, read_wav, synthesise, transcribe, trim, voice_by_id,
    weight, write_wav,
)

SENTENCE_PAUSE = float(SETTINGS.get("sentencePauseSeconds", 0.38))


def cut_take(recogniser, samples: np.ndarray, rate: int, texts: list[str]) -> list[np.ndarray] | None:
    """Cuts one continuous performance into the plan's lines at the pauses
    the narrator made. Returns None when the pauses do not line up."""
    if len(texts) == 1:
        return [samples]
    total = len(samples) / rate
    weights = [sum(weight(w) for w in t.split()) for t in texts]
    gaps = pauses(samples, rate, minimum=0.14)
    cuts, used, running = [], set(), 0.0
    for index in range(len(texts) - 1):
        running += weights[index]
        expected = total * running / sum(weights)
        candidates = [g for g in gaps if g not in used and (not cuts or g[0] > cuts[-1][1])]
        if not candidates:
            return None
        # The longest pause near where the sentence should end.
        best = max(candidates, key=lambda g: (g[1] - g[0]) - 0.35 * abs((g[0] + g[1]) / 2 - expected))
        if abs((best[0] + best[1]) / 2 - expected) > max(2.5, total * 0.08):
            return None
        used.add(best)
        cuts.append(best)
    edges = [0.0] + [c for cut in cuts for c in cut] + [total]
    return [samples[int(edges[i * 2] * rate) : int(edges[i * 2 + 1] * rate)] for i in range(len(texts))]


def plan_file(production: str):
    """The authoring plan when there is one (its times may still be cues),
    else the conformed plan. Narration needs only the text and the anchors."""
    folder = ROOT / "studio" / "productions" / production
    source = folder / "plan.src.json"
    return source if source.exists() else folder / "plan.json"


def option(name: str) -> str | None:
    flag = f"--{name}"
    return sys.argv[sys.argv.index(flag) + 1] if flag in sys.argv else None


def perform_lines(voice, lines, takes_dir, recogniser, keep):
    """Sentence-by-sentence voices: every line is its own verified take."""
    out = []
    for line in lines:
        spoken = line.get("spoken") or " ".join(line["pages"])
        wanted = normalise(spoken)
        chosen = takes_dir / f"{line['id']}-raw.wav"
        meta = takes_dir / f"{line['id']}.json"
        pace = float(line.get("pace", 1.0))
        signature = {"spoken": spoken, "pace": pace, "voice": voice["id"], "base": BASE_PACE, "style": SETTINGS.get("style")}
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
                synthesise(voice, spoken, pace, raw)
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
        polished = takes_dir / f"{line['id']}.wav"
        polish(chosen, polished)
        samples, rate = read_wav(polished)
        out.append({"samples": trim(samples, rate), "rate": rate, "heard": heard, "distance": distance, "takes": takes, "gap": SENTENCE_PAUSE})
    return out


def perform_take(voice, lines, takes_dir, recogniser, keep):
    """Voices that can carry a whole script: one performance of the film,
    cut at the narrator's own pauses. The pauses between sentences are kept."""
    texts = [line.get("spoken") or " ".join(line["pages"]) for line in lines]
    script = ""
    for index, line in enumerate(lines):
        new_paragraph = index > 0 and line["at"] != lines[index - 1]["at"]
        script += ("\n\n" if new_paragraph else " " if index else "") + texts[index]
    signature = {"script": script, "voice": voice["id"], "base": BASE_PACE, "style": SETTINGS.get("style")}
    chosen, meta = takes_dir / "film-raw.wav", takes_dir / "film.json"
    saved = json.loads(meta.read_text()) if chosen.exists() and meta.exists() else None
    if not (keep and saved and saved.get("signature") == signature):
        best = None
        # A hosted voice has a daily quota: three performances at most.
        for take in range(min(MAX_TAKES, 3)):
            raw = takes_dir / f"film-take-{take + 1}.wav"
            synthesise(voice, script, 1.0, raw)
            samples, rate = read_wav(raw)
            pieces = cut_take(recogniser, trim(samples, rate), rate, texts)
            if pieces is None:
                continue
            total = sum(
                edit_distance(normalise(transcribe(recogniser, piece, rate)), normalise(text))
                for piece, text in zip(pieces, texts)
            )
            if best is None or total < best[0]:
                best = (total, raw)
            if total == 0:
                break
        if best is None:
            raise SystemExit("The performance could not be cut into the plan's lines; shorten or re-punctuate the text.")
        chosen.write_bytes(best[1].read_bytes())
        meta.write_text(json.dumps({"signature": signature}, ensure_ascii=False))
    polished = takes_dir / "film.wav"
    polish(chosen, polished)
    samples, rate = read_wav(polished)
    samples = trim(samples, rate)
    pieces = cut_take(recogniser, samples, rate, texts)
    if pieces is None:
        raise SystemExit("The performance could not be cut into the plan's lines.")
    out, consumed = [], 0
    for piece, text in zip(pieces, texts):
        # Where the piece sits in the take tells how long the narrator paused.
        position = consumed
        for offset in range(consumed, len(samples) - len(piece) + 1):
            if samples[offset] == piece[0] and np.array_equal(samples[offset : offset + 64], piece[:64]):
                position = offset
                break
        gap = (position - consumed) / rate
        consumed = position + len(piece)
        heard = transcribe(recogniser, piece, rate)
        out.append({"samples": trim(piece, rate), "rate": rate, "heard": heard,
                    "distance": edit_distance(normalise(heard), normalise(text)), "takes": 1,
                    "gap": float(min(0.9, max(0.18, gap)))})
    return out


def perform_supplied(recording, lines, takes_dir, recogniser):
    """A finished recording supplied by the channel owner. It is decoded and
    nothing else: no filter, no levelling per line, no change of speed. The
    only edit is where it is cut, and that is inside the narrator's pauses."""
    import subprocess

    if not recording.exists():
        raise SystemExit(f"Recording not found: {recording.relative_to(ROOT)}. Nothing was produced with another voice.")
    decoded = takes_dir / "recording.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(recording), "-ac", "1", "-ar", str(SR), str(decoded)],
        check=True,
    )
    samples, rate = read_wav(decoded)
    # Only silence before the first word is dropped; the last word keeps its
    # whole decay.
    voiced = np.nonzero(levels(samples, rate) > 0.012)[0]
    dropped = max(0, voiced[0] * int(rate * 0.01) - int(rate * 0.02))
    samples = samples[dropped:]
    texts = [line.get("spoken") or " ".join(line["pages"]) for line in lines]
    pieces = cut_take(recogniser, samples, rate, texts)
    if pieces is None:
        raise SystemExit("The recording's pauses do not match the plan's lines; the text in the plan must follow what was recorded.")
    # One gain for the whole recording keeps the narrator's own dynamics.
    gain = float(0.1 / np.sqrt((np.concatenate(pieces) ** 2).mean()))
    out, cursor = [], 0
    for piece, text in zip(pieces, texts):
        # Where the piece sits in the recording: its pauses and breaths stay
        # with it when a paragraph is laid into the film as one stretch.
        position = cursor
        for offset in range(cursor, len(samples) - len(piece) + 1):
            if np.array_equal(samples[offset : offset + 256], piece[:256]):
                position = offset
                break
        gap = (position - cursor) / rate
        cursor = position + len(piece)
        heard = transcribe(recogniser, piece, rate)
        out.append({"samples": piece * gain, "rate": rate, "heard": heard, "position": position,
                    "source": (dropped + position) / rate,
                    "distance": edit_distance(normalise(heard), normalise(text)), "takes": 1,
                    "gap": float(max(0.12, gap))})
    out[0]["recording"] = samples * gain
    return out


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        raise SystemExit("Usage: narrate.py <production-id> [--keep] [--voice <id>]")
    production = args[0]
    if option("voice") in args:
        args.remove(option("voice"))
    keep = "--keep" in sys.argv
    plan = json.loads(plan_file(production).read_text())
    duration = float(plan["format"]["durationSeconds"])
    lines = plan["narration"]["lines"]
    voice = voice_by_id(option("voice") or plan["narration"]["voice"])
    if not voice["commercial"]:
        raise SystemExit(f"{voice['id']}: licence does not allow use in a film ({voice['licence']}).")
    reason = availability(voice)
    if reason:
        raise SystemExit(f"{voice['id']} cannot be used here: {reason}. Nothing was synthesised.")
    work = CACHE / "studio" / production
    takes_dir = work / "takes" / voice["id"]
    takes_dir.mkdir(parents=True, exist_ok=True)
    whole = voice["engine"] == "gemini"
    supplied = voice["engine"] == "supplied"
    out = ROOT / "studio" / "productions" / production / "narration.json"
    stamp = takes_dir / "placed.json"
    signature = None
    if supplied and plan["narration"].get("recording") and (ROOT / plan["narration"]["recording"]).exists():
        import hashlib

        signature = {
            "recording": hashlib.sha256((ROOT / plan["narration"]["recording"]).read_bytes()).hexdigest(),
            "lines": [[l["id"], l["at"], l["pages"], l.get("spoken")] for l in lines],
            "duration": duration,
        }
        # A supplied recording never changes between runs: with --keep, the
        # placement measured last time is used again.
        if keep and stamp.exists() and json.loads(stamp.read_text()) == signature and out.exists() and (work / "narration.wav").exists():
            print(f"Narration ({voice['id']}): kept the placement of the supplied recording -> {out.relative_to(ROOT)}")
            return
    recogniser = make_recogniser()
    try:
        if supplied:
            if not plan["narration"].get("recording"):
                raise SystemExit(f"{voice['id']} is a supplied recording: the plan's narration needs a 'recording' file.")
            performed = perform_supplied(ROOT / plan["narration"]["recording"], lines, takes_dir, recogniser)
        else:
            performed = (perform_take if whole else perform_lines)(voice, lines, takes_dir, recogniser, keep)
    except VoiceUnavailable as error:
        raise SystemExit(f"{voice['id']}: {error}. Nothing was produced with another voice instead.")

    track = np.zeros(int(SR * duration), dtype=np.float32)
    lines_out, pages_out, problems = [], [], []
    paragraph_at, paragraph_position, previous_cut = 0.0, 0, 0
    previous_end = None
    for line, take in zip(lines, performed):
        samples, rate = take["samples"], take["rate"]
        wanted = normalise(line.get("spoken") or " ".join(line["pages"]))
        # A person's recording is not re-taken; allow the recogniser a little
        # more slack on it than on a synthetic take that can be repeated.
        slack = 0.08 if supplied else 0.04
        verified = take["distance"] <= max(1, round(len(wanted) * slack))
        if not verified:
            problems.append(f"{line['id']}: heard \"{take['heard']}\" ({take['distance']} characters off)")
        if not supplied:
            samples = samples * (0.1 / np.sqrt((samples**2).mean()))  # equal loudness per line
        samples = samples.copy()
        fade = int(rate * 0.012)
        samples[:fade] *= np.linspace(0, 1, fade)
        samples[-fade:] *= np.linspace(1, 0, fade)

        # A line starts at its anchor, or after a natural pause when the line
        # before it is still being spoken. Speech itself is never compressed.
        at = float(line["at"]) if previous_end is None else max(float(line["at"]), previous_end + max(MIN_GAP, take["gap"]))
        index = len(lines_out)
        continues = supplied and index > 0 and line["at"] == lines[index - 1]["at"]
        if continues:
            # Inside a paragraph a supplied recording keeps its own spacing
            # to the sample: the pause before this line is the narrator's.
            at = paragraph_at + (take["position"] - paragraph_position) / rate
        elif supplied:
            paragraph_at, paragraph_position = at, take["position"]
        length = len(samples) / rate
        if at + length > duration - 0.1:
            problems.append(f"{line['id']}: runs past the end of the film ({at + length:.2f} s); shorten the text")
            length = max(0.0, duration - at)
            samples = samples[: int(length * rate)]
        start = int(at * SR)
        if not supplied:
            track[start : start + len(samples)] += samples
        elif index + 1 == len(lines) or lines[index + 1]["at"] != line["at"]:
            # The paragraph is complete: lay it in as one untouched stretch
            # of the recording, with a little of the pause on either side.
            recording = performed[0]["recording"]
            first = int(paragraph_position)
            last = int(take["position"]) + len(take["samples"])
            lead = min(int(0.12 * rate), first - (0 if first == int(performed[0]["position"]) else previous_cut))
            tail_room = (int(performed[index + 1]["position"]) - last) // 2 if index + 1 < len(lines) else len(recording) - last
            tail = max(0, min(int(0.3 * rate), tail_room))
            lead = max(0, lead)
            stretch = recording[first - lead : last + tail].copy()
            edge = int(rate * 0.012)
            stretch[:edge] *= np.linspace(0, 1, edge)
            stretch[-edge:] *= np.linspace(1, 0, edge)
            begin = int(paragraph_at * SR) - lead
            track[begin : begin + len(stretch)] += stretch[: len(track) - begin]
            previous_cut = last + tail
        drift = at - float(line["at"])
        previous_end = at + length
        print(
            f"{line['id']} {at:6.2f}-{at + length:6.2f} s"
            f"{f' (+{drift:.2f} after anchor)' if drift > 0.01 else ''}"
            f" [{'ok' if verified else 'CHECK'}, {take['takes']} takes] {take['heard']}"
        )
        lines_out.append({"id": line["id"], "startMs": round(at * 1000), "endMs": round((at + length) * 1000),
                          "verified": bool(verified), "heard": take["heard"]})
        if supplied:
            # Where this line sits in the supplied file, for the check that
            # the film carries the recording unchanged.
            lines_out[-1]["sourceMs"] = round(take["source"] * 1000, 3)
            lines_out[-1]["startMs"] = round(at * 1000, 3)
        for page in align_pages(recogniser, line["pages"], samples, rate, listen=supplied or whole):
            pages_out.append(
                {
                    "lineId": line["id"],
                    "text": page["text"],
                    "startMs": round((at + page["start"]) * 1000),
                    "endMs": round((at + page["end"]) * 1000),
                    "words": [
                        {"text": w["text"], "startMs": round((at + w["start"]) * 1000), "endMs": round((at + w["end"]) * 1000)}
                        for w in page["words"]
                    ],
                }
            )

    write_wav(work / "narration.wav", track, SR)
    speech = sum(l["endMs"] - l["startMs"] for l in lines_out) / 1000
    words = sum(len((line.get("spoken") or " ".join(line["pages"])).split()) for line in lines)
    syllables = sum(weight(w) for line in lines for w in (line.get("spoken") or " ".join(line["pages"])).split())
    out.write_text(
        json.dumps(
            {
                "voice": voice["id"],
                "durationSeconds": duration,
                "stats": {
                    "mode": "supplied" if supplied else "take" if whole else "lines",
                    "words": words,
                    "speechSeconds": round(speech, 2),
                    "wordsPerMinute": round(words / speech * 60, 1),
                    "syllablesPerSecond": round(syllables / speech, 2),
                    "endsAtSeconds": round(lines_out[-1]["endMs"] / 1000, 2),
                    "timeStretch": 1,
                    "wordTiming": "listened" if supplied or whole else "estimated",
                },
                "lines": lines_out,
                "pages": pages_out,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n"
    )
    print(f"Narration ({voice['id']}): {words} words, {speech:.1f} s of speech, ends at {lines_out[-1]['endMs'] / 1000:.2f} s of {duration:.0f} s -> {out.relative_to(ROOT)}")
    if problems:
        print("PROBLEMS:\n  " + "\n  ".join(problems))
        raise SystemExit(2)
    if signature:
        stamp.write_text(json.dumps(signature, ensure_ascii=False))


if __name__ == "__main__":
    main()
