#!/usr/bin/env python3
"""
The same 20-second documentary text in every voice of the catalogue, for the
panel's voice picker.

Each voice that can be synthesised here gets a sample; each one that cannot
is listed with the reason. Nothing is recorded as available unless its audio
file was really written, listened to with Whisper, and measured.

Outputs
  public/studio/voices/<id>.m4a     the sample (mono AAC, small enough for the repo)
  studio/config/voice-samples.json  what was measured, and what is missing

Usage
  python scripts/studio/voice-samples.py [--only <id>] [--force]
"""

from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime, timezone

from voicelib import (
    CACHE, CATALOGUE, ROOT, SETTINGS, VoiceUnavailable, availability,
    edit_distance, make_recogniser, median_pitch, normalise, pauses, polish,
    read_wav, synthesise, transcribe, trim, weight,
)

TEXT = (
    "Her gün, farkına bile varmadan, görünmez bir kalkanın altında yaşıyoruz. "
    "Dünya'nın manyetik alanı, Güneş'ten kopup gelen yüklü parçacıkları gezegenimizin çevresinden dolandırıyor. "
    "Kutuplarda gördüğümüz o büyüleyici ışıklar ise bu sessiz mücadelenin gökyüzündeki izi. "
    "Peki bu kalkan bir gün ortadan kalksaydı ne olurdu?"
)


def main() -> None:
    only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
    force = "--force" in sys.argv
    out_dir = ROOT / "public" / "studio" / "voices"
    out_dir.mkdir(parents=True, exist_ok=True)
    work = CACHE / "voices"
    work.mkdir(parents=True, exist_ok=True)
    manifest_path = ROOT / "studio" / "config" / "voice-samples.json"
    previous = {}
    if manifest_path.exists():
        previous = {s["id"]: s for s in json.loads(manifest_path.read_text())["samples"]}
    recogniser = make_recogniser()
    words = TEXT.split()
    syllables = sum(weight(w) for w in words)
    samples_out = []
    for voice in CATALOGUE:
        entry = {"id": voice["id"], "available": False}
        target = out_dir / f"{voice['id']}.m4a"
        signature = {"text": TEXT, "style": SETTINGS.get("style"), "model": voice["model"]}
        old = previous.get(voice["id"])
        if only and voice["id"] != only and old:
            samples_out.append(old)
            continue
        if old and old.get("available") and old.get("signature") == signature and target.exists() and not force:
            samples_out.append(old)
            continue
        if voice["engine"] == "supplied":
            # A recording the channel owner handed over: the sample is that
            # recording itself, only re-encoded for the panel's player.
            source = ROOT / voice.get("sampleFrom", "")
            if not voice.get("sampleFrom") or not source.exists():
                entry["reason"] = "kayıt dosyası depoda yok"
                samples_out.append(entry)
                continue
            decoded = work / f"{voice['id']}.wav"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(source), "-ac", "1", "-ar", "48000", str(decoded)], check=True)
            audio, rate = read_wav(decoded)
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", str(source), "-ac", "1", "-c:a", "aac", "-b:a", "128k",
                 "-movflags", "+faststart", str(target)],
                check=True,
            )
            entry.update(
                {
                    "available": True,
                    "file": f"studio/voices/{voice['id']}.m4a",
                    "signature": signature,
                    "seconds": round(len(audio) / rate, 2),
                    "medianPitchHz": round(median_pitch(audio, rate)),
                    "ownText": True,
                    "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                }
            )
            samples_out.append(entry)
            print(f"{voice['id']}: verilen kayıt, {entry['seconds']} s, {entry['medianPitchHz']} Hz")
            continue
        reason = availability(voice)
        if reason:
            entry["reason"] = reason
            samples_out.append(entry)
            print(f"{voice['id']}: örnek yok ({reason})")
            continue
        raw, clean = work / f"{voice['id']}-raw.wav", work / f"{voice['id']}.wav"
        try:
            synthesise(voice, TEXT, 1.0, raw)
        except VoiceUnavailable as error:
            entry["reason"] = str(error)
            samples_out.append(entry)
            print(f"{voice['id']}: örnek yok ({error})")
            continue
        polish(raw, clean)
        audio, rate = read_wav(clean)
        audio = trim(audio, rate)
        heard = transcribe(recogniser, audio, rate)
        seconds = len(audio) / rate
        gaps = [end - start for start, end in pauses(audio, rate, minimum=0.15)]
        speech = seconds - sum(gaps)
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(clean), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
             "-ac", "1", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(target)],
            check=True,
        )
        entry.update(
            {
                "available": True,
                "file": f"studio/voices/{voice['id']}.m4a",
                "signature": signature,
                "seconds": round(seconds, 2),
                "wordsPerMinute": round(len(words) / seconds * 60, 1),
                "syllablesPerSecond": round(syllables / speech, 2),
                "pauses": len(gaps),
                "longestPauseSeconds": round(max(gaps), 2) if gaps else 0,
                "medianPitchHz": round(median_pitch(audio, rate)),
                "readBackErrors": edit_distance(normalise(heard), normalise(TEXT)),
                "readBackOf": len(normalise(TEXT)),
                "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            }
        )
        samples_out.append(entry)
        print(f"{voice['id']}: {seconds:.1f} s, {entry['wordsPerMinute']} kelime/dk, {entry['medianPitchHz']} Hz, geri okuma hatası {entry['readBackErrors']}/{entry['readBackOf']}")
    manifest_path.write_text(
        json.dumps(
            {
                "text": TEXT,
                "note": "Ölçümler ses dosyasından alınır. Doğallık ve tını ölçülmez: bunu dinleyen kişi değerlendirir.",
                "samples": samples_out,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n"
    )
    ready = sum(1 for s in samples_out if s["available"])
    print(f"{ready}/{len(samples_out)} ses için örnek hazır -> {manifest_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
