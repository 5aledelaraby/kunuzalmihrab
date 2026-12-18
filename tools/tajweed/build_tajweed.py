"""
Builds data/tajweed/matn.json (the two classic tajweed poems, public domain: Tuhfat al-Atfal by
Sulayman al-Jamzuri, 1198 AH, and al-Muqaddimah al-Jazariyyah by Ibn al-Jazari, d. 833 AH) and
data/tajweed/examples.json (where each tajweed rule occurs in the Quran: ayah key and word index
only, no Quran text), with the words split as scripts/tajweed-learn.ts splits them.

  python3 tools/tajweed/build_tajweed.py TAJWEED.json

Sources (in tools/tajweed/sources): Tuhfat al-Atfal from Arabic Wikisource (wikitext, vocalized);
al-Jazariyyah from al-Maktaba al-Shamela (book 12093, through OpenITI's OpenArabic mARkdown), which
is complete (Wikisource's copy misses a line in the makharij chapter). Copied as they are, without
the stretching letter (tatweel); the few typing slips fixed are listed in FIXES.
TAJWEED.json: Quran Foundation's /quran/verses/uthmani_tajweed.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data" / "tajweed"


def clean(s: str) -> str:
    s = s.replace("\u0640", "")
    return re.sub(r"\s+", " ", s).strip()


def verses(block: str):
    out = []
    for line in block.strip().split("\n"):
        if "\\\\" not in line:
            continue
        a, b = line.split("\\\\", 1)
        out.append([fix(a), fix(b)])
    return out


def tuhfa(w: str):
    parts = re.findall(r"\{\{وسط\|\{\{أكبر\|([^}]+)\}\}\}\}\s*\{\{أبيات\|(.*?)\}\}", w, re.S)
    return [{"t": clean(t), "v": verses(b)} for t, b in parts]


# Typing slips in the sources (checked against the other copy of the poem).
FIXES = {
    "عليا الثناياو الصفير مستكن": "عليا الثنايا والصفير مستكن",
    "إلارياضة امرئ بفكه": "إلا رياضة امرئ بفكه",
    "ووزنزهم كالوهم صل": "كالوهم أو وزنوهم صل",
    "وَّالثَالثُ": "وَالثَّالِثُ",
}


def fix(s: str) -> str:
    s = clean(s.replace('"', ""))
    for a, b in FIXES.items():
        s = s.replace(a, b)
    return s


def jazariyya(txt: str):
    secs, cur = [], None
    for line in txt.splitlines():
        line = re.sub(r"PageV\d+P\d+", "", line).strip()
        m = re.match(r"### (?:\||\$ \d+-)\s*(.*)", line)
        if m:
            cur = {"t": clean(m.group(1)), "v": []}
            secs.append(cur)
        elif line.startswith("# ") and "..." in line and cur:
            a, b = line[2:].split("...", 1)
            cur["v"].append([fix(a), fix(b)])
    return secs


def split_words(html: str):
    """The ayah's words, each a list of (text, rule or None). A rule's tag can span a space (its
    colour then covers the end of one word and the start of the next): it counts for both."""
    clean_ = re.sub(r"<span class=end>[^<]*</span>", "", html)
    words, cur = [], []
    for m in re.finditer(r"<(\w+) class=([a-z_]+)>(.*?)</\1>|([^<]+)", clean_):
        rule, text = (m.group(2), m.group(3)) if m.group(2) else (None, m.group(4))
        for part in re.split(r"(\s+)", text):
            if not part:
                continue
            if part.isspace():
                if cur:
                    words.append(cur)
                cur = []
            else:
                cur.append((part, rule))
    if cur:
        words.append(cur)
    return [w for w in words if re.sub(r"[\u06D6-\u06ED\s]", "", "".join(t for t, _ in w))]


def examples(tj_file: str):
    tj = {v["verse_key"]: v["text_uthmani_tajweed"] for v in json.load(open(tj_file))["verses"]}
    alias = {"ikhfa": "ikhafa", "ikhfa_shafawi": "ikhafa_shafawi"}
    occ = {}
    for k, h in tj.items():
        ws = split_words(h)
        for i, w in enumerate(ws):
            for r in {alias.get(r, r) for _, r in w if r}:
                occ.setdefault(r, []).append((k, i, len(ws)))
    # Izhar has no colour of its own: a nun or mim with sukun before a letter that keeps it clear.
    halq = "ءأإآهعحغخؤئ"
    marks = r"[\u0610-\u061A\u064E-\u0651\u0653-\u065F\u0670\u06D6-\u06ED]"
    for k, h in tj.items():
        ws = ["".join(t for t, _ in w) for w in split_words(h)]
        for i, w in enumerate(ws):
            base = re.sub(marks, "", w)
            nxt = ws[i + 1] if i + 1 < len(ws) else ""
            if re.search("ن\u0652[" + halq + "]", base) or (base.endswith("ن\u0652") and nxt[:1] in halq and nxt):
                occ.setdefault("izhar", []).append((k, i, len(ws)))
            elif re.search("[\u064B-\u064D]$", w.rstrip("\u0627\u0649")) and nxt and nxt[:1] in halq:
                occ.setdefault("izhar", []).append((k, i, len(ws)))
            if re.search("م\u0652[^مب\u0652]", base) or (base.endswith("م\u0652") and nxt and nxt[:1] not in "مبٱ"):
                occ.setdefault("izhar_shafawi", []).append((k, i, len(ws)))
    # Short ayahs from the last part of the Quran first (familiar to learners).
    score = lambda e: (0 if int(e[0].split(":")[0]) >= 78 else 1, e[2], -int(e[0].split(":")[0]))
    out = {}
    for r, lst in sorted(occ.items()):
        seen, pick = set(), []
        for k, i, _ in sorted(lst, key=score):
            if k in seen:
                continue
            seen.add(k)
            pick.append([k, i])
            if len(pick) >= 40:
                break
        out[r] = pick
    return out


if __name__ == "__main__":
    tjf = sys.argv[1]
    src = Path(__file__).resolve().parent / "sources"
    t, j = src / "tuhfa-wikisource.wiki", src / "jazariyya-shamela.txt"
    OUT.mkdir(parents=True, exist_ok=True)
    matn = {
        "tuhfa": {"ar": "تحفة الأطفال", "author": "سليمان الجمزوري", "sections": tuhfa(open(t).read())},
        "jazariyya": {"ar": "المقدمة الجزرية", "author": "ابن الجزري", "sections": jazariyya(open(j).read())},
    }
    (OUT / "matn.json").write_text(json.dumps(matn, ensure_ascii=False, indent=1) + "\n")
    (OUT / "examples.json").write_text(json.dumps(examples(tjf), separators=(",", ":")) + "\n")
    for k, m in matn.items():
        print(k, [(s["t"], len(s["v"])) for s in m["sections"]])
