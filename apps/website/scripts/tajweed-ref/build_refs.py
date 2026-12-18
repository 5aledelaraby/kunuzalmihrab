"""
Reference phonetic scripts for «correct your recitation» (scripts/tajweed-check.ts): for every ayah,
what a correct Hafs recitation sounds like in the Quran phonetic script, for every stretch the
reciter may read in one breath (between the mushaf's pause marks), with the tajweed rules to listen
for (madd, qalqalah, ghunnah, ikhfa, iqlab, idgham, shadda).

Built with HisnLabs' rule engine (imam.expected, Apache-2.0) and the quran-transcript phonetizer
(MIT): pip install quran-transcript levenshtein; IMAM=path/to/HisnLabs/tajweed (folder of imam.py).

  python3 apps/website/scripts/tajweed-ref/build_refs.py UTHMANI.json [first_surah last_surah]

UTHMANI.json: Quran Foundation's /quran/verses/uthmani (only used for where the pause marks are).
Writes apps/website/public/data/tajweed-ref/{surah}.json.
"""
import json, os, sys, time
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, os.environ.get("IMAM", "."))
import imam  # noqa: E402
from quran_transcript import Aya  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "public" / "data" / "tajweed-ref"
PAUSE = set("ۖۗۘۙۚۛ")
KINDS = ["madd", "qalqalah", "ikhfa", "iqlab", "ghunnah", "idgham_ghunnah", "idgham", "shadda"]
RULES = list(imam.MADD.keys())
MAX_SPAN = 6  # a breath covers at most this many pause-to-pause stretches (long ayahs)


def pauses(text: str) -> list[int]:
    """indices of the words followed by a pause mark"""
    out, k = [], -1
    for tok in text.split(" "):
        letters = [c for c in tok if c not in PAUSE]
        if letters and any("\u0621" <= c <= "\u064a" or c in "ٱ" for c in letters):
            k += 1
        if any(c in PAUSE for c in tok) and k >= 0:
            out.append(k)
    return sorted(set(out))


def tag_madd(r: "imam.Ref") -> None:
    """The phonetizer release on PyPI no longer tags madd and qalqalah on its mappings, so they are read from the
    script itself: a long vowel written n times (2 natural, 4 joined / separated / before a stop, 6 necessary), and
    the qalqalah mark. The lengths written follow the reference moshaf (imam.default_moshaf: 4 for munfasil,
    muttasil and ʿarid)."""
    ph, spans = r.phonemes, r.spans
    word_at = lambda i: next((k for k, (a, b) in enumerate(spans) if a <= i < b), len(spans) - 1)
    last = len(r.words) - 1
    units, i = [], 0
    while i < len(ph):
        c, j = ph[i], i
        while j < len(ph) and ph[j] == c:
            j += 1
        if c in imam.LONG:
            n, w = j - i, word_at(i)
            nxt = ph[j] if j < len(ph) else ""
            if n <= 3:
                rule = "NormalMaddRule"
            elif n >= 6:
                rule = "LazemMaddRule"
            elif nxt == "ء":
                rule = "MottaselMaddRule" if word_at(j) == w else "MonfaselMaddRule"
            elif w == last and len(ph) - j <= 2:
                rule = "AaredMaddRule"
            else:
                rule = "LazemMaddRule" if n >= 6 else "MonfaselMaddRule"
            units.append(imam.Unit(i, j, "madd", w, golden=n, allowed=imam.MADD[rule][0], rule=rule, char=c))
        elif c == "ڇ":
            units.append(imam.Unit(i, i + 1, "qalqalah", word_at(i), char="ڇ"))
        i = j
    r.units = sorted(r.units + units, key=lambda u: u.s)


def pack(r: "imam.Ref"):
    units = []
    for u in r.units:
        mask = sum(1 << n for n in u.allowed)
        units.append([u.s, u.e, KINDS.index(u.kind), u.word, u.golden, mask, RULES.index(u.rule) if u.rule else -1, u.char])
    return [r.phonemes, [x for s in r.spans for x in s], units]


def ayah(args):
    s, a, text = args
    words = Aya(s, a).get().uthmani.split(" ")
    ps = [p for p in pauses(text) if p < len(words) - 1]
    starts = [0] + [p + 1 for p in ps]
    bounds = starts + [len(words)]
    refs = {}
    for i in range(len(starts)):
        for j in range(i, min(len(starts), i + MAX_SPAN)):
            r = imam.expected(words[bounds[i] : bounds[j + 1]])
            tag_madd(r)
            refs[f"{i}-{j}"] = pack(r)
    return a, {"w": words, "seg": starts, "r": refs}


if __name__ == "__main__":
    verses = json.load(open(sys.argv[1]))["verses"]
    first, last = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (1, 114)
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {"kinds": KINDS, "rules": RULES}
    (OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False) + "\n")
    with Pool(2) as pool:
        for surah in range(first, last + 1):
            t = time.time()
            jobs = [(surah, int(v["verse_key"].split(":")[1]), v["text_uthmani"]) for v in verses if v["verse_key"].startswith(f"{surah}:")]
            out = dict(pool.map(ayah, jobs))
            (OUT / f"{surah}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
            print(surah, len(jobs), f"{time.time() - t:.1f}s", flush=True)
