"""Local, free voice: Kokoro-82M (Apache-2.0) through kokoro-onnx.

Synthesises sentence by sentence, trims each sentence's own silence and joins them
with short, even gaps, so the read is tight like a posted reel (no dead air).

usage: kokoro_tts.py --text-file tts.txt --out voice.wav [--voice am_michael] [--speed 1.12]
                     [--gap 0.09] [--para-gap 0.2] [--models DIR]
"""
import argparse
import os
import re
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro


def split_sentences(text):
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    out = []
    for pi, p in enumerate(paras):
        p = re.sub(r"\s+", " ", p)
        parts = re.split(r"(?<=[.?!])[\"”']?\s+(?=[A-Z0-9\"“'])", p)
        for si, s in enumerate(parts):
            if s.strip():
                out.append((s.strip(), si == len(parts) - 1 and pi < len(paras) - 1))
    return out


def trim(x, sr, thresh=0.012, pad=0.02):
    a = np.abs(x)
    idx = np.where(a > thresh)[0]
    if len(idx) == 0:
        return x
    s = max(0, idx[0] - int(pad * sr))
    e = min(len(x), idx[-1] + int(pad * 1.5 * sr))
    return x[s:e]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--text-file", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--voice", default="am_michael")
    ap.add_argument("--speed", type=float, default=1.12)
    ap.add_argument("--gap", type=float, default=0.09)
    ap.add_argument("--para-gap", type=float, default=0.2)
    ap.add_argument("--lead", type=float, default=0.12)
    ap.add_argument("--models", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "models"))
    ap.add_argument("--lang", default="en-us")
    args = ap.parse_args()

    text = open(args.text_file, encoding="utf-8").read()
    k = Kokoro(os.path.join(args.models, "kokoro-v1.0.onnx"), os.path.join(args.models, "voices-v1.0.bin"))
    chunks = []
    spans = []
    sr = 24000
    sents = split_sentences(text)
    cursor = args.lead
    for i, (s, para_end) in enumerate(sents):
        samples, sr = k.create(s, voice=args.voice, speed=args.speed, lang=args.lang)
        samples = trim(np.asarray(samples, dtype=np.float32), sr)
        chunks.append(samples)
        dur = len(samples) / sr
        spans.append({"i": i, "text": s, "t0": round(cursor, 4), "t1": round(cursor + dur, 4)})
        cursor += dur
        if i < len(sents) - 1:
            g = args.para_gap if para_end else args.gap
            chunks.append(np.zeros(int(g * sr), dtype=np.float32))
            cursor += int(g * sr) / sr
        print(f"  [{i + 1}/{len(sents)}] {s[:70]}", file=sys.stderr)
    audio = np.concatenate([np.zeros(int(args.lead * sr), dtype=np.float32)] + chunks + [np.zeros(int(0.25 * sr), dtype=np.float32)])
    peak = float(np.max(np.abs(audio))) or 1.0
    audio = audio / peak * 0.89
    sf.write(args.out, audio, sr, subtype="PCM_16")
    import json
    with open(os.path.splitext(args.out)[0] + ".spans.json", "w") as f:
        json.dump({"sampleRate": sr, "lead": args.lead, "sentences": spans}, f, indent=1)
    print(f"wrote {args.out}  {len(audio) / sr:.2f}s  voice={args.voice} speed={args.speed}", file=sys.stderr)


if __name__ == "__main__":
    main()
