#!/usr/bin/env python3
"""
Ayah timing for a recitation the site hosts itself (apps/website/public/audio/<folder>/NNN.mp3).

Writes NNN.json next to the surah file: [{"ayah": 1, "start": ms, "end": ms}, ...], the same shape
the Worker serves for MP3Quran timing (apps/api/src/audio-proxy.ts).

How: an Arabic speech model (wav2vec2, CTC) gives, for every 20 ms of audio, how likely each
letter is; the surah's text (data/quran/ayahs.json, textSimple) is then lined up with the audio
letter by letter (Viterbi forced alignment), window by window. The recitation may open with the
isti'adha and the basmala; they are matched as a prefix and are not an ayah.

    python3 scripts/align-timing.py <folder> <surah> [--emissions file.npy]

Needs: pip install torch transformers numpy (CPU is enough; about a quarter of the audio's length).
The result is checked by ear before it is published; the per-ayah score report helps find the
places to listen to.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
MODEL = "jonatasgrosman/wav2vec2-large-xlsr-53-arabic"
SR = 16000
PREFIX = "اعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم"
LEAD_MS = 250  # an ayah starts this long before its first letter (breath, onset)


def emissions(mp3: Path) -> np.ndarray:
    import torch
    from transformers import Wav2Vec2ForCTC

    raw = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-i", str(mp3), "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"],
        check=True,
        capture_output=True,
    ).stdout
    a = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768
    model = Wav2Vec2ForCTC.from_pretrained(MODEL).eval()
    win, pad, out = 30 * SR, 3 * SR, []
    for s in range(0, len(a), win):
        lo, hi = max(0, s - pad), min(len(a), s + win + pad)
        x = a[lo:hi]
        x = (x - x.mean()) / (x.std() + 1e-7)
        with torch.inference_mode():
            lp = torch.log_softmax(model(torch.tensor(x)[None]).logits[0], -1).numpy()
        fps = lp.shape[0] / ((hi - lo) / SR)
        a0 = int(round((s - lo) / SR * fps))
        a1 = a0 + int(round((min(len(a), s + win) - s) / SR * fps))
        out.append(lp[a0:a1])
    return np.concatenate(out).astype(np.float32)


def vocab() -> dict:
    from transformers import Wav2Vec2CTCTokenizer

    return Wav2Vec2CTCTokenizer.from_pretrained(MODEL).get_vocab()


def letters_only(E: np.ndarray, voc: dict) -> np.ndarray:
    """Fold everything that is not a letter (diacritics, word gaps, specials) into the blank."""
    keep = [i for ch, i in voc.items() if len(ch) == 1 and "ء" <= ch <= "ي" and ch != "ـ"]
    rest = [i for i in range(E.shape[1]) if i not in keep]
    blank = np.logaddexp.reduce(E[:, rest], axis=1)
    return np.concatenate([blank[:, None], E[:, keep]], axis=1), {i: k + 1 for k, i in enumerate(keep)}


def viterbi_free_end(lp: np.ndarray, tokens: list[int], to_end: bool = False):
    """Best CTC path over all frames of lp from the text's start, ending anywhere in it (or at its end)."""
    T, L = lp.shape[0], len(tokens)
    S = 2 * L + 1
    lab = np.zeros(S, dtype=np.int64)
    lab[1::2] = tokens
    skip = np.zeros(S, dtype=bool)
    skip[3::2] = np.array(tokens[1:]) != np.array(tokens[:-1])
    NEG = -1e30
    score = np.full(S, NEG)
    score[0] = lp[0, 0]
    score[1] = lp[0, lab[1]]
    back = np.zeros((T, S), dtype=np.int8)
    for t in range(1, T):
        s1 = np.concatenate([[NEG], score[:-1]])
        s2 = np.where(skip, np.concatenate([[NEG, NEG], score[:-2]]), NEG)
        stack = np.stack([score, s1, s2])
        b = stack.argmax(0)
        score = stack[b, np.arange(S)] + lp[t, lab]
        back[t] = b
    s = (S - 2 + int(score[-1] > score[-2])) if to_end else int(score.argmax())
    path = np.empty(T, dtype=np.int64)
    for t in range(T - 1, -1, -1):
        path[t] = s
        s -= int(back[t, s])
    return path  # state per frame; odd state 2k+1 = token k


def align(E: np.ndarray, units: list[tuple[int, list[int]]], fps: float):
    """units: (ayah or 0 for the prefix, tokens). Returns {ayah: (first_frame, last_frame, score)}."""
    WIN = int(150 * fps)
    pos, u, done = 0, 0, {}
    while u < len(units):
        end = min(E.shape[0], pos + WIN)
        last_window = end == E.shape[0]
        # text for well over the window (murattal: under 12 letters a second)
        toks, owner, k = [], [], u
        while k < len(units) and (len(toks) < (end - pos) / fps * 14 or k == u):
            toks += units[k][1]
            owner += [k] * len(units[k][1])
            k += 1
        path = viterbi_free_end(E[pos:end], toks, to_end=last_window and k == len(units))
        tok_frames: dict[int, list[int]] = {}
        for t, st in enumerate(path):
            if st % 2 == 1:
                tok_frames.setdefault(st // 2, []).append(t)
        reached = max(tok_frames) if tok_frames else -1
        accepted = []
        for j in range(u, k):
            idx = [i for i, o in enumerate(owner) if o == j]
            if idx[-1] > reached:
                break
            f0, f1 = tok_frames[idx[0]][0], tok_frames[idx[-1]][-1]
            if not last_window and f1 > (end - pos) - 15 * fps:
                break  # too close to the window's end to trust
            frames = [t for i in idx for t in tok_frames[i]]
            sc = float(np.mean([E[pos + t, toks[path[t] // 2]] for t in frames]))
            accepted.append((j, pos + f0, pos + f1, sc))
        if not accepted:
            if last_window:
                raise SystemExit(f"could not place unit {u} near frame {pos}")
            WIN = int(WIN * 1.5)
            continue
        for j, f0, f1, sc in accepted:
            done[units[j][0]] = (f0, f1, sc)
        u = accepted[-1][0] + 1
        pos = accepted[-1][2] + 1
        WIN = int(150 * fps)
        print(f"  up to ayah {units[u - 1][0]} at {pos / fps:7.1f}s", flush=True)
    return done


def main():
    folder, surah = sys.argv[1], int(sys.argv[2])
    mp3 = ROOT / "apps/website/public/audio" / folder / f"{surah:03d}.mp3"
    em = sys.argv[sys.argv.index("--emissions") + 1] if "--emissions" in sys.argv else None
    E0 = np.load(em) if em else emissions(mp3)
    voc = vocab()
    E, remap = letters_only(E0, voc)
    dur = float(
        subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)],
            capture_output=True,
            text=True,
        ).stdout
    )
    fps = E.shape[0] / dur

    def toks(text):
        return [remap[voc[c]] for c in text if c in voc and voc[c] in remap]

    ayahs = [a for a in json.loads((ROOT / "data/quran/ayahs.json").read_text()) if a["surah"] == surah]
    units = [(0, toks(PREFIX))] + [(a["ayah"], toks(a["textSimple"])) for a in ayahs]
    done = align(E, units, fps)

    n = len(ayahs)
    starts = []
    for a in range(1, n + 1):
        f0, _, _ = done[a]
        prev_end = done[a - 1][1] if (a - 1) in done else 0
        starts.append(max(prev_end + 1, f0 - LEAD_MS / 1000 * fps) / fps)
    # the recording may end in silence: the last ayah ends at the last letter heard (+0.6 s)
    speech = np.nonzero(E.argmax(1) != 0)[0]
    last_end = min(done[n][1], int(speech[-1]) if len(speech) else done[n][1])
    out = []
    for i, a in enumerate(range(1, n + 1)):
        start = round(starts[i] * 1000)
        end = round(starts[i + 1] * 1000) if i + 1 < n else round((last_end + 1) / fps * 1000 + 600)
        out.append({"ayah": a, "start": start, "end": min(end, round(dur * 1000))})
    dest = mp3.with_suffix(".json")
    dest.write_text(json.dumps(out, separators=(",", ":")) + "\n")
    scores = sorted((done[a][2], a) for a in range(1, n + 1))
    print(f"wrote {dest.relative_to(ROOT)}: {n} ayahs")
    print("lowest scores (listen to these first):", [(a, round(s, 2)) for s, a in scores[:12]])


if __name__ == "__main__":
    main()
