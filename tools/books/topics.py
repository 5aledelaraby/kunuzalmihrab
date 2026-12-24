"""Finds, in every imported book, the chapter that deals with each topic of the encyclopedia.

topics.tsv says what a chapter on a topic is called (as a pattern on the heading without vowels and
without «كتاب», «باب»...). The result, data/books/topics.json, has for each topic the chapter of every
book that has one, and the opening words of one or two of them, copied as they stand.

    python3 tools/books/topics.py            # writes data/books/topics.json
    python3 tools/books/topics.py --names X  # shows the headings found for topic X
"""

from __future__ import annotations

import csv
import gzip
import json
import re
import sys
from bisect import bisect_right
from pathlib import Path

from words import TABLE

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data/books"
PAGE = re.compile(r"⟦\d+:\d+⟧")
LEAD = re.compile(
    r"^(?:(?:كتاب|كتب|باب|ابواب|جماع ابواب|جماع|فصل|فصول|في|ذكر|ما جاء في|ما جاء|ما ورد في|القول في|"
    r"الكلام علي|الكلام في|مساله|مسايل|بيان|من كتاب|من|شرح|بقيه|تتمه|تابع|حرف \w+|"
    r"(?:الباب|الفصل|النوع) ال\w+(?: عشر| وال\w+ون)?)\s+)+"
)
#: Which books are looked at for the topics of a section.
WHERE = {
    "aqeedah": ["aqidah", "hadith", "hadith-commentary", "heart"],
    "akhirah": ["aqidah", "hadith", "hadith-commentary", "heart", "history"],
    "ulum": ["quran-sciences", "hadith", "hadith-commentary", "heart", "tafsir", "usul"],
    "hadith": ["hadith-sciences", "usul"],
    "seerah": ["seerah", "history", "hadith", "hadith-commentary"],
    "prophets": ["history", "seerah", "hadith", "hadith-commentary"],
    "adab": ["heart", "hadith", "hadith-commentary", "adab", "fiqh-general"],
    "dhikr": ["heart", "hadith", "hadith-commentary"],
    "usul": ["usul"],
    "arabic": ["language"],
}
LAW = ["hadith", "hadith-commentary", "heart", "fiqh"]
#: Books quoted on a topic's page, the first that has a chapter on it.
QUOTED = {
    "aqeedah": ["sharh-tahawiyya", "kitab-tawhid", "itiqad-bayhaqi", "riyad-salihin", "ihya"],
    "akhirah": ["tadhkira-qurtubi", "nihaya-fitan", "bath-nushur", "sharh-tahawiyya", "riyad-salihin", "ihya"],
    "ulum": ["itqan", "burhan-zarkashi", "tibyan", "tamhid-tajwid", "nashr"],
    "hadith": ["muqaddimat-ibn-salah", "taqrib-nawawi", "tadrib-rawi", "fath-mughith"],
    "seerah": ["sirat-ibn-hisham", "uyun-athar", "fusul-sira", "zad-maad", "shifa"],
    "prophets": ["qisas-anbiya", "bidaya-nihaya", "tarikh-tabari"],
    "adab": ["riyad-salihin", "ihya", "minhaj-qasidin", "adab-mufrad", "madarij-salikin"],
    "dhikr": ["adhkar", "riyad-salihin", "ihya", "wabil-sayyib"],
    "usul": ["rawdat-nazir", "irshad-fuhul", "mustasfa", "ihkam-amidi", "waraqat"],
    "arabic": ["sharh-ibn-aqil", "awdah-masalik", "idah-balagha", "mufassal", "ajurrumiyya"],
}
LAW_QUOTED = ["bidayat-mujtahid", "mughni", "hidaya", "ikhtiyar", "muhadhdhab", "kafi-ibn-abdulbarr"]
#: Other names the books give some surahs, besides the usual one (surah number: names).
SURAHS = {
    1: "فاتحه الكتاب|ام القران|الحمد|ام الكتاب", 9: "براءه", 17: "بني اسراييل|سبحان|الاسري", 32: "الم السجده|تنزيل السجده|المضاجع",
    35: "الملايكه", 40: "المومن|حم المومن|الطول", 41: "حم السجده|السجده فصلت", 42: "حم عسق|عسق", 45: "الشريعه", 47: "القتال|محمد صلي الله عليه وسلم",
    55: "الرحمن عز وجل", 58: "المجادله", 65: "النساء القصري", 67: "تبارك", 68: "ن|نون|ن والقلم|نون والقلم", 70: "سال سايل|سال", 72: "قل اوحي",
    76: "الدهر|هل اتي", 78: "عم|عم يتساءلون|النبا العظيم", 81: "كورت|اذا الشمس كورت", 82: "انفطرت|اذا السماء انفطرت", 83: "التطفيف|ويل للمطففين",
    84: "انشقت|اذا السماء انشقت", 86: "والسماء والطارق", 87: "سبح", 88: "هل اتاك", 89: "والفجر", 90: "لا اقسم", 91: "والشمس", 92: "والليل", 93: "والضحي",
    94: "الم نشرح|الانشراح", 95: "والتين", 96: "اقرا|القلم اقرا", 97: "انا انزلناه", 98: "لم يكن|القيمه|البريه", 99: "الزلزال|اذا زلزلت|زلزلت",
    100: "والعاديات", 102: "الهاكم", 103: "والعصر", 104: "ويل لكل همزه", 105: "الم تر", 106: "لايلاف|لايلاف قريش", 107: "ارايت|الدين", 108: "انا اعطيناك",
    109: "قل يا ايها الكافرون|الكافرين", 110: "الفتح اذا جاء نصر الله|اذا جاء نصر الله", 111: "تبت|المسد|ابي لهب|اللهب", 112: "الصمد|قل هو الله احد|التوحيد",
}


def rows(name: str) -> list[dict[str, str]]:
    with open(ROOT / "tools/books" / name, encoding="utf8", newline="") as f:
        return list(csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE))


def fold(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\u0621-\u064a ]", " ", PAGE.sub("", text).translate(TABLE))).strip()


def name_of(heading: str) -> str:
    folded = fold(heading)
    return LEAD.sub("", folded).strip() or folded


class Library:
    def __init__(self) -> None:
        self.manifest = json.loads((DATA / "manifest.json").read_text("utf8"))
        self.books = [r for r in rows("books.tsv") if r["slug"] in self.manifest["books"]]
        self.toc: dict[str, list] = {}
        for s in self.manifest["segments"]:
            raw = (DATA / f"seg-{s['id']}/contents.bin").read_bytes()
            at = 0
            for size in s["shelves"]:
                self.toc.update({k: v["toc"] for k, v in json.loads(gzip.decompress(raw[at : at + size])).items()})
                at += size
        self.open: dict[tuple[str, int], list] = {}

    def page(self, gid: int) -> list[str]:
        """The blocks of one page of the library."""
        s = next(x for x in self.manifest["segments"] if x["base"] <= gid < x["base"] + x["parts"])
        i = bisect_right(s["packStarts"], gid) - 1
        key = (s["id"], i)
        if key not in self.open:
            at = sum(s["packs"][:i])
            k = 0
            while at >= (f := DATA / f"seg-{s['id']}/text-{k}.bin").stat().st_size:
                at -= f.stat().st_size
                k += 1
            with open(f, "rb") as h:
                h.seek(at)
                self.open[key] = json.loads(gzip.decompress(h.read(s["packs"][i])))
        return self.open[key][gid - s["packStarts"][i]]

    def opening(self, slug: str, part: int, block: int, want: int = 520) -> str:
        """The first words under a heading, whole sentences where it has them."""
        b = self.manifest["books"][slug]
        out = ""
        block += 1
        while part < b["parts"] and len(out) < want:
            blocks = self.page(b["base"] + part)
            for x in blocks[block:]:
                if x[0] in "12345":
                    if len(out) > 160:
                        return self.cut(out, want)
                    continue
                out += (" " if out else "") + re.sub(r"\s+", " ", PAGE.sub(" ", x[1:])).strip()
                if len(out) >= want:
                    break
            part, block = part + 1, 0
        return self.cut(out, want)

    @staticmethod
    def cut(text: str, want: int) -> str:
        if len(text) <= want + 60:
            return text
        end = max(text.rfind(c, int(want * 0.6), want) for c in ".؟!")
        if end > 0:
            return text[: end + 1]
        return text[: text.rfind(" ", 0, want)] + " …"


def find(lib: Library, topic: dict[str, str], names: dict[str, list]) -> list[tuple]:
    yes = re.compile(topic["names"])
    no = re.compile(topic["not"]) if topic["not"] else None
    where = WHERE.get(topic["section"], LAW)
    out = []
    for b in lib.books:
        subject = b["subject"]
        if not (subject in where or ("fiqh" in where and subject.startswith("fiqh"))):
            continue
        best = None
        for level, title, part, block, name in names[b["slug"]]:
            if len(name) > 64 or not yes.fullmatch(name) or (no and no.fullmatch(name)):
                continue
            rank = (level, len(name))
            if best is None or rank < best[0]:
                best = (rank, title, part, block, name)
        if best:
            out.append((b["slug"], best[1], best[2], best[3], best[4]))
    return out


def surahs(lib: Library) -> dict[int, list]:
    """Where every surah is in the books of tafsir and of the sciences of the Quran."""
    data = json.loads((ROOT / "data/quran/surahs.json").read_text("utf8"))
    usual = {}
    for s in data["surahs"] if isinstance(data, dict) else data:
        for n in [s["nameArabic"], *SURAHS.get(s["number"], "").split("|")]:
            if n:
                usual[re.sub(r"^سوره ", "", fold(n))] = s["number"]
    out: dict[int, list] = {n: [] for n in range(1, 115)}
    for b in lib.books:
        if b["subject"] not in ("tafsir", "quran-sciences"):
            continue
        toc = lib.toc[b["slug"]]
        found: dict[int, list] = {}
        for h in toc:
            name = fold(h[1])
            m = re.match(r"^(?:.{0,24}\b)?(?:سوره|تفسير سوره|ومن سوره|من سوره) (.+)$", name)
            if not m:
                continue
            words = m[1].split()
            for k in range(min(4, len(words)), 0, -1):
                n = usual.get(" ".join(words[:k]))
                if n:
                    found.setdefault(n, [b["slug"], h[2], h[3]])
                    break
        # A book that goes through the surahs, not one that names a few.
        if len(found) >= 60:
            for n, place in found.items():
                out[n].append(place)
    return out


def main() -> None:
    lib = Library()
    names = {
        slug: [(h[0], h[1], h[2], h[3], n) for h in toc if 1 < len(n := name_of(h[1])) < 100]
        for slug, toc in lib.toc.items()
    }
    topics = rows("topics.tsv")
    if "--names" in sys.argv:
        only = sys.argv[sys.argv.index("--names") + 1].split(",")
        for t in topics:
            if t["slug"] in only or t["section"] in only or only == ["all"]:
                seen: dict[str, int] = {}
                for f in find(lib, t, names):
                    seen[f[4]] = seen.get(f[4], 0) + 1
                print(t["slug"], sum(seen.values()), "¦", " ¦ ".join(f"{k[:50]}" for k in sorted(seen, key=len, reverse=True)))
        return
    out = {}
    for t in topics:
        found = find(lib, t, names)
        by = {f[0]: f for f in found}
        quotes = []
        for slug in [*QUOTED.get(t["section"], LAW_QUOTED), *[f[0] for f in found]]:
            if slug in by and len(quotes) < 1:
                text = lib.opening(slug, by[slug][2], by[slug][3])
                if len(text) > 160:
                    quotes.append([slug, by[slug][2], by[slug][3], text])
        out[t["slug"]] = {"chapters": [[s, re.sub(r"\s+", " ", PAGE.sub("", title)).strip(), p, k] for s, title, p, k, _ in found], "quotes": quotes}
    by_surah = surahs(lib)
    (DATA / "topics.json").write_text(json.dumps({"topics": out, "surahs": by_surah}, ensure_ascii=False, separators=(",", ":")) + "\n", "utf8")
    print(len(out), "topics,", sum(len(x["chapters"]) for x in out.values()), "chapters;", sum(map(len, by_surah.values())), "places of surahs in", len({p[0] for v in by_surah.values() for p in v}), "books")


if __name__ == "__main__":
    main()
