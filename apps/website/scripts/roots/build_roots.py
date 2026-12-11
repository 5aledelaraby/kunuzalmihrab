#!/usr/bin/env python3
"""
Builds the root index for search by word root (public/data/roots.json) from the Quranic Arabic
Corpus morphology v0.4 (data/sources/quranic-corpus-morphology-0.4.txt, kept verbatim; GNU GPL,
(C) 2011 Kais Dukes, http://corpus.quran.com — the source must be named and linked wherever the
data is used). Roots are converted from the corpus's Buckwalter letters to Arabic.

Output: {"notice": ..., "ayahs": [...keys by number], "r": {root: [ayah numbers]},
         "f": {normalized simple word: root}}
Run: python3 scripts/roots/build_roots.py
"""
import json, re, sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
SRC = ROOT / "data/sources/quranic-corpus-morphology-0.4.txt"
AYAHS = ROOT / "data/quran/ayahs.json"
OUT = ROOT / "apps/website/public/data/roots.json"

BW = dict(zip("'|>&<}AbptvjHxd*rzs$SDTZEg_fqklmnhwYy{",
              "ءآأؤإئابةتثجحخدذرزسشصضطظعغـفقكلمنهوىيٱ"))
DIAC = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")

def norm(w: str) -> str:
    w = DIAC.sub("", w)
    w = re.sub("[أإآٱ]", "ا", w)
    return w.replace("ى", "ي").replace("ة", "ه")

def main():
    ayahs = json.loads(AYAHS.read_text("utf-8"))
    num = {a["key"]: i for i, a in enumerate(ayahs)}
    words = {a["key"]: a["textSimple"].split() for a in ayahs}
    roots = defaultdict(set)            # root -> ayah numbers
    word_root = {}                      # (s,a,w) -> root
    count = defaultdict(int)            # ayah -> words in the corpus
    for line in SRC.read_text("utf-8").splitlines():
        if not line.startswith("("):
            continue
        loc, _form, _tag, feats = line.split("\t")
        s, a, w, _seg = loc.strip("()").split(":")
        count[f"{s}:{a}"] = max(count[f"{s}:{a}"], int(w))
        m = re.search(r"ROOT:([^|]+)", feats)
        if not m:
            continue
        # In the corpus's roots "A" stands for the hamza (Amn = أمن, sAl = سأل).
        root = "".join("أ" if c == "A" else BW[c] for c in m.group(1))
        roots[root].add(num[f"{s}:{a}"])
        word_root[(f"{s}:{a}", int(w))] = root
    forms = defaultdict(Counter)
    for key, ws in words.items():
        # Word forms come from ayahs whose simple text splits into the corpus's words (the few
        # written differently, such as «يا أيها» / «يأيها», would shift the words).
        if len(ws) != count[key]:
            continue
        for i, w in enumerate(ws, start=1):
            r = word_root.get((key, i))
            if r:
                forms[norm(w)][r] += 1
    f = {form: c.most_common(1)[0][0] for form, c in forms.items()}
    out = {
        "notice": "Roots: Quranic Arabic Corpus (morphology v0.4), (C) 2011 Kais Dukes, GNU General Public License, http://corpus.quran.com",
        "ayahs": [a["key"] for a in ayahs],
        "r": {r: sorted(v) for r, v in sorted(roots.items())},
        "f": dict(sorted(f.items())),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(f"{len(roots)} roots, {len(f)} word forms, {OUT.stat().st_size // 1024} KB")
    for t in ["صبر", "رحم", "كتب", "سمو"]:
        print(t, len(roots.get(t, [])))
    for t in ["الصابرين", "واصبروا", "الرحمن", "يؤمنون"]:
        print(t, f.get(norm(t)))

if __name__ == "__main__":
    main()
